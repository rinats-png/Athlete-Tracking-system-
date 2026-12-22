import { expect, test } from '@playwright/test'
import { grantConsent } from '../src/domain/health'
import { decryptJson, deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import type { StoredAthlete, StoredData, StoredLabEntry } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'

/**
 * Einzeln gelöschte Gesundheitseinträge im verschlüsselten Abgleich: weg heisst
 * weg, auf dem Server und auf jedem Gerät. Zwei Geräte ohne Browser
 * (`syncKern.ts`), nachgestellter Server.
 */
const AT = '2026-12-01T08:00:00.000Z'
const lab = (id: string, value = 48, updatedAt = AT): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: AT, updatedAt })
const entry = <T>(id: string) => ({ id, day: '2026-12-01', note: '', createdAt: AT, updatedAt: AT }) as T
type Health = StoredAthlete['health']

function store(labs = [lab('l1'), lab('l2')]): StoredData {
  const a = person('athlete-1', 'Ada')
  const health = { ...grantConsent(a.health, 'lab', AT), labs }
  return storeOf({ ...a, health })
}

let key: HealthKeys
test.beforeAll(async () => {
  key = (await deriveKey('ABCD-EFGH-JKLM-NPQR-STUV-WXYZ', newSalt()))!
})

/** Was auf dem Server lesbar steht, für den, der die Phrase hat: Kennung und Inhalt, auch aus gelöschten Zeilen. */
async function onServer(server: KernServer) {
  const out = new Map<string, { data: unknown; deleted: boolean }>()
  for (const row of server.health) {
    const { e, d } = (await decryptJson(key, String(row.payload))) as { e: string; d: unknown }
    out.set(e, { data: d ?? null, deleted: row.deleted_at != null })
  }
  return out
}
const labsOf = (g: Geraet) => g.athlete('athlete-1')!.health.labs.map((l) => l.id).sort()
const change = (g: Geraet, fn: (h: Health) => Health) => g.edit('athlete-1', (a) => ({ health: fn(a.health) }))
const drop = (g: Geraet, id: string) => change(g, (h) => ({ ...h, labs: h.labs.filter((l) => l.id !== id) }))
const ok = async (g: Geraet) => expect((await g.syncHealth(key)).ok).toBe(true)

/** Zwei Geräte desselben Kontos mit gleichem Bestand. */
async function pair(first = store()) {
  const server = new KernServer()
  const a = await Geraet.neu(server, first)
  await ok(a)
  const b = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada')))
  await ok(b)
  expect(labsOf(b)).toEqual(labsOf(a))
  await ok(a)
  await ok(b)
  return { server, a, b }
}

async function gone(server: KernServer, a: Geraet, b: Geraet, id = 'l1') {
  for (let i = 0; i < 2; i++) {
    await ok(b)
    await ok(a)
  }
  expect(labsOf(a)).not.toContain(id)
  expect(labsOf(b), 'auf dem anderen Gerät').not.toContain(id)
  const row = (await onServer(server)).get(`lab:${id}`)!
  expect(row, 'auf dem Server gelöscht, ohne Inhalt').toEqual({ data: null, deleted: true })
}

test('gelöscht auf einem Gerät: auf dem Server ohne Inhalt, und das andere Gerät bringt es nicht zurück', async () => {
  const { server, a, b } = await pair()
  drop(a, 'l1')
  await ok(a)
  expect((await onServer(server)).get('lab:l1')).toEqual({ data: null, deleted: true })
  // Das andere Gerät schreibt weiter, bevor es davon weiss.
  change(b, (h) => ({ ...h, labs: [...h.labs, lab('l3', 50, new Date().toISOString())] }))
  await gone(server, a, b)
  expect(labsOf(a)).toEqual(['l2', 'l3'])
  expect(labsOf(b)).toEqual(['l2', 'l3'])
})

test('jede Art: Befund, Symptom, Zyklus, Körperbild, Supplement, Foto, Peak Week', async () => {
  const first = store()
  const p = first.athletes[0]
  p.health = { ...p.health, symptoms: [entry('s1')], cycle: [entry('c1')], selfImage: [entry('b1')], meds: [entry('m1')], photos: [entry('f1')] }
  p.peakWeeks = [entry('w1')]
  const server = new KernServer()
  const k = (await Geraet.neu(server)).k
  // Ohne Prüfung des Schemas: hier zählt nur, welche Liste zu welcher Kennung gehört.
  let mine = first
  const run = () => k.syncHealthOnce(mine, key, () => 0)
  expect((await run()).ok).toBe(true)
  const ids = ['lab:l1', 'lab:l2', 'symptom:s1', 'cycle:c1', 'self:b1', 'med:m1', 'photo:f1', 'peak:w1']
  expect([...(await onServer(server)).keys()].sort()).toEqual([...ids, 'meta'].sort())
  const empty = structuredClone(mine)
  Object.assign(empty.athletes[0].health, { labs: [], symptoms: [], cycle: [], selfImage: [], meds: [], photos: [] })
  empty.athletes[0].peakWeeks = []
  mine = k.markDeletions(mine, empty)
  expect((await run()).ok).toBe(true)
  const after = await onServer(server)
  for (const id of ids) expect.soft(after.get(id), id).toEqual({ data: null, deleted: true })
  expect(after.get('meta')!.deleted).toBe(false)
})

for (const order of ['zuerst das ändernde Gerät', 'zuerst das löschende Gerät']) {
  test(`gelöscht hier, inzwischen dort geändert, ${order}: die Löschung gilt`, async () => {
    const { server, a, b } = await pair()
    drop(a, 'l1')
    change(b, (h) => ({ ...h, labs: h.labs.map((l) => (l.id === 'l1' ? lab('l1', 99, new Date().toISOString()) : l)) }))
    await ok(order.includes('ändernde') ? b : a)
    await ok(order.includes('ändernde') ? a : b)
    await gone(server, a, b)
  })
}

test('fehlt ein Eintrag nur, ohne gelöscht zu sein, bleibt er auf dem Server', async () => {
  const { server, a, b } = await pair()
  // Ein anderer Stand am selben Ort, etwa eine ältere Zweitschrift: nichts daran ist eine Löschung.
  a.speicher.setItem('kydon.data.v1', JSON.stringify(store([lab('l2')])))
  await ok(a)
  await ok(b)
  expect((await onServer(server)).get('lab:l1')).toMatchObject({ deleted: false, data: { value: 48 } })
  expect(labsOf(b)).toEqual(['l1', 'l2'])
})

test('gelöscht und auf dem anderen Gerät ausdrücklich zurückgeholt: er bleibt da', async () => {
  const { server, a, b } = await pair()
  drop(a, 'l1')
  await ok(a)
  await ok(b)
  expect(labsOf(b)).toEqual(['l2'])
  change(b, (h) => ({ ...h, labs: [...h.labs, lab('l1')] }))
  for (let i = 0; i < 2; i++) {
    await ok(b)
    await ok(a)
  }
  expect(labsOf(a)).toEqual(['l1', 'l2'])
  expect(labsOf(b)).toEqual(['l1', 'l2'])
  expect((await onServer(server)).get('lab:l1')).toMatchObject({ deleted: false, data: { value: 48 } })
})

test('gelöscht, überall angekommen, auf demselben Gerät zurückgeholt: das andere räumt ihn nicht wieder weg', async () => {
  const { server, a, b } = await pair()
  drop(a, 'l1')
  await ok(a)
  await ok(b)
  change(a, (h) => ({ ...h, labs: [...h.labs, lab('l1')] }))
  await ok(a)
  await ok(b)
  await ok(a)
  expect(labsOf(a)).toEqual(['l1', 'l2'])
  expect(labsOf(b)).toEqual(['l1', 'l2'])
  expect((await onServer(server)).get('lab:l1')).toMatchObject({ deleted: false, data: { value: 48 } })
})

test('die Uhr des Geräts geht eine Stunde nach: die Löschung und die Änderung kommen trotzdem an', async () => {
  const server = new KernServer()
  Object.assign(server, { clock: Date.now() + 3_600_000 })
  const a = await Geraet.neu(server, store())
  await ok(a)
  const b = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada')))
  await ok(b)
  await ok(a)
  drop(a, 'l1')
  change(a, (h) => ({ ...h, labs: h.labs.map((l) => (l.id === 'l2' ? lab('l2', 77, new Date().toISOString()) : l)) }))
  await ok(a)
  await gone(server, a, b)
  expect(b.athlete('athlete-1')!.health.labs[0].value).toBe(77)
})

test('ein Stand von vor dieser Fassung: was schon gelöscht war, wird nachgeholt', async () => {
  const { server, a, b } = await pair()
  const state = JSON.parse(a.speicher.getItem('kydon.health.sync.v1')!) as { at: string }
  drop(a, 'l1')
  a.speicher.setItem('kydon.health.sync.v1', JSON.stringify({ at: new Date(Date.parse(state.at) + 60_000).toISOString() }))
  Object.assign(server, { clock: Date.now() + 120_000 })
  await ok(a)
  await gone(server, a, b)
})

test('mehr Zeilen, als der Server auf einmal gibt: nichts fehlt, und gelöscht wird nur das Gelöschte', async () => {
  const many = Array.from({ length: 45 }, (_, i) => lab(`x${i}`))
  const server = new KernServer()
  server.maxRows = 20
  const a = await Geraet.neu(server, store(many))
  await ok(a)
  const b = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada')))
  await ok(b)
  expect(labsOf(b)).toEqual(many.map((l) => l.id).sort())
  drop(a, 'x7')
  await ok(a)
  await gone(server, a, b, 'x7')
  expect(labsOf(b)).toHaveLength(44)
})

test('zwei Geräte ohne eigenen Abgleich des Dokuments sehen einander', async () => {
  const { a, b } = await pair()
  expect(a.speicher.getItem('kydon.device')).toBeTruthy()
  expect(b.speicher.getItem('kydon.device')).not.toBe(a.speicher.getItem('kydon.device'))
})

test('schreibt das andere Gerät, während dieses abgleicht, kommt es beim nächsten Mal an', async () => {
  const { server, a, b } = await pair()
  change(b, (h) => ({ ...h, labs: [...h.labs, lab('l9', 51, new Date().toISOString())] }))
  drop(a, 'l1')
  const request = server.request.bind(server)
  let between = false
  server.request = async (user, input, init) => {
    const write = (init?.method ?? 'GET') !== 'GET'
    if (write && !between) {
      between = true
      await ok(b)
    }
    return request(user, input, init)
  }
  await ok(a)
  expect(between).toBe(true)
  server.request = request
  await gone(server, a, b)
  expect(labsOf(a)).toEqual(['l2', 'l9'])
  expect(labsOf(b)).toEqual(['l2', 'l9'])
})

test('bricht der Lauf an irgendeiner Anfrage ab, holt der nächste die Löschung nach', async () => {
  const whole = await pair()
  drop(whole.a, 'l1')
  whole.a.n = 0
  whole.a.plan = () => undefined
  await ok(whole.a)
  const asked = whole.a.n
  expect(asked).toBeGreaterThan(2)
  for (let n = 0; n < asked; n++) {
    for (const what of ['offline', 'lost', 500] as const) {
      const { server, a, b } = await pair()
      drop(a, 'l1')
      a.n = 0
      a.plan = (i) => (i === n ? what : undefined)
      await a.syncHealth(key).catch(() => undefined)
      a.plan = null
      await ok(a)
      await gone(server, a, b)
      expect(labsOf(b)).toEqual(['l2'])
    }
  }
})
