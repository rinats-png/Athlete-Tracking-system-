import { expect, test } from '@playwright/test'
import { answerConsent, changeHealth, grantConsent, hasConsent, openConsents, withdrawConsent, withoutHeld } from '../src/domain/health'
import { applyRestore, planRestore } from '../src/domain/restore'
import { decryptJson, deriveKey, makeVerifier, newSalt, opaqueId, type HealthKeys } from '../src/lib/health/crypto'
import { HEALTH_CATEGORIES } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData, StoredLabEntry } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { TRAINER, USER } from './syncServer'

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
/** Wie `updateHealth` in der App: jede Änderung trägt den Zeitpunkt und die Zusage. */
const change = (g: Geraet, fn: (h: Health) => Health) => g.edit('athlete-1', (a) => ({ health: changeHealth(a.health, fn, new Date().toISOString()) }))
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

test('Konto halb gelöscht, vorher oder während des Laufs: keine Zeile geht hinauf (KL-1)', async () => {
  for (const waehrend of [false, true]) {
    const server = new KernServer()
    server.ohneB = true
    const a = await Geraet.neu(server, store())
    if (waehrend) a.vor = (method, url) => void (method === 'GET' && url.includes('/health_entries') && (server.halfDeleted = true))
    else server.halfDeleted = true
    expect((await a.syncHealth(key)).ok).toBe(false)
    expect(server.health).toEqual([])
    expect(labsOf(a), 'das Gerät behält alles').toEqual(['l1', 'l2'])
  }
})

test('jede Art: Befund, Symptom, Zyklus, Körperbild, Supplement, Foto, Peak Week', async () => {
  const first = store()
  const p = first.athletes[0]
  // Einträge ohne Einwilligungszeile bleiben auf dem Gerät, bis jemand sie bestätigt.
  for (const c of HEALTH_CATEGORIES) p.health = grantConsent(p.health, c, AT)
  p.health = { ...p.health, symptoms: [entry('s1')], cycle: [entry('c1')], selfImage: [entry('b1')], meds: [entry('m1')], photos: [entry('f1')] }
  p.peakWeeks = [entry('w1')]
  const server = new KernServer()
  const k = (await Geraet.neu(server)).k
  // Ohne Prüfung des Schemas: hier zählt nur, welche Liste zu welcher Kennung gehört.
  let mine = first
  const run = () => k.syncHealthOnce(() => mine, key, () => 0)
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
  test(`gelöscht hier, inzwischen dort geändert, ${order}: die Änderung bleibt, denn wer löschte, kannte sie nicht`, async () => {
    const { server, a, b } = await pair()
    drop(a, 'l1')
    change(b, (h) => ({ ...h, labs: h.labs.map((l) => (l.id === 'l1' ? lab('l1', 99, new Date().toISOString()) : l)) }))
    await ok(order.includes('ändernde') ? b : a)
    await ok(order.includes('ändernde') ? a : b)
    await ok(a)
    await ok(b)
    for (const g of [a, b]) expect(g.athlete('athlete-1')!.health.labs.find((l) => l.id === 'l1')?.value).toBe(99)
    expect((await onServer(server)).get('lab:l1')).toMatchObject({ deleted: false, data: { value: 99 } })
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
  drop(a, 'l1')
  // Der damalige Stand kannte nur einen Zeitpunkt; die Löschung liegt davor und galt damit als erledigt.
  a.speicher.setItem('kydon.health.sync.v1', JSON.stringify({ at: new Date(Date.now() + 60_000).toISOString() }))
  await ok(a)
  await gone(server, a, b)
})

// Der Gesundheitsabgleich läuft auf Knopfdruck: zwischen Löschen und Abgleich kann der Bestand das Gerät verlassen haben.
for (const [weg, verlassen] of [
  ['ein anderes Konto beginnt am Gerät seinen eigenen Bestand', async (a: Geraet) => {
    const b = await Geraet.neu(a.server, null, TRAINER, a)
    b.k.openTabFor(TRAINER)
    b.beginOwn()
    expect((await b.sync()).ok).toBe(true)
    b.beginOwn()
    const back = await Geraet.neu(a.server, null, USER, a)
    back.k.openTabFor(USER)
    return back
  }],
  ['sie arbeitet eine Zeit lang in einem Team', async (a: Geraet) => {
    a.server.pools[USER] = TRAINER
    expect((await a.sync()).poolSwitched).toBe(true)
    a.server.pools[USER] = USER
    return a
  }],
] as [string, (a: Geraet) => Promise<Geraet>][])
  test(`gelöscht, noch nicht abgeglichen, und ${weg}: der Eintrag kommt nicht zurück und verliert auf dem Server den Inhalt`, async () => {
    const { server, a, b } = await pair()
    expect((await a.sync()).ok).toBe(true)
    drop(a, 'l1')
    const again = await verlassen(a)
    expect(again.athlete('athlete-1')?.health.labs ?? []).toEqual([])
    expect((await again.sync()).ok).toBe(true)
    await ok(again)
    expect(labsOf(again)).toEqual(['l2'])
    await gone(server, again, b)
    expect(again.speicher.getItem(`kydon.sync.deleted.v1:${USER}`), 'die Vormerkung ist eingelöst').toBeNull()
  })

test('mehr Zeilen, als der Server auf einmal gibt: nichts fehlt, und gelöscht wird nur das Gelöschte', async () => {
  const many = Array.from({ length: 1050 }, (_, i) => lab(`x${i}`))
  const server = new KernServer()
  const a = await Geraet.neu(server, store(many))
  await ok(a)
  const b = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada')))
  await ok(b)
  expect(labsOf(b)).toEqual(many.map((l) => l.id).sort())
  drop(a, 'x7')
  await ok(a)
  await gone(server, a, b, 'x7')
  expect(labsOf(b)).toHaveLength(1049)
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

// --- Widerruf je Kategorie, während andere Geräte schreiben --------------------

const now = () => new Date().toISOString()
const withdraw = (g: Geraet, at = now()) => change(g, (h) => withdrawConsent(h, 'lab', at))
const grant = (g: Geraet, at = now()) => change(g, (h) => grantConsent(h, 'lab', at))
const add = (g: Geraet, ...labs: StoredLabEntry[]) => change(g, (h) => ({ ...h, labs: [...h.labs, ...labs] }))
/** Ein Eintrag, der jetzt erfasst wird, für welchen Tag auch immer. */
const fresh = (id: string, day = '2026-12-02'): StoredLabEntry => ({ ...lab(id), day, createdAt: now(), updatedAt: now() })
const allowed = (g: Geraet) => hasConsent(g.athlete('athlete-1')!.health, 'lab')
const pause = () => new Promise((r) => setTimeout(r, 5))

/** `other` läuft genau dann, wenn `g` gelesen hat und das erste Mal schreiben will. */
async function between(server: KernServer, g: Geraet, other: () => Promise<void>) {
  const request = server.request.bind(server)
  let done = false
  server.request = async (user, input, init) => {
    if (!done && (init?.method ?? 'GET') !== 'GET') {
      done = true
      server.request = request
      await other()
    }
    return request(user, input, init)
  }
  const report = await g.syncHealth(key)
  server.request = request
  expect(done, 'das Gerät hat geschrieben').toBe(true)
  return report
}

/** Alle Geräte gleichen ab, dazu ein neues: überall derselbe Stand, und auf dem Server steht sonst nichts. */
async function settled(server: KernServer, devices: Geraet[], labs: string[], consent: boolean) {
  for (let i = 0; i < 2; i++) for (const g of devices) await ok(g)
  const fresh = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada')))
  await ok(fresh)
  for (const [i, g] of [...devices, fresh].entries()) {
    const who = i < devices.length ? `Gerät ${i + 1}` : 'neues Gerät'
    expect.soft(labsOf(g), who).toEqual(labs)
    expect.soft(allowed(g), `Einwilligung, ${who}`).toBe(consent)
  }
  const rows = [...(await onServer(server))].filter(([e]) => e.startsWith('lab:'))
  expect.soft(rows.filter(([, r]) => !r.deleted).map(([e]) => e.slice(4)).sort(), 'auf dem Server').toEqual(labs)
  expect.soft(rows.filter(([, r]) => r.deleted && r.data != null).map(([e]) => e), 'gelöscht, aber mit Inhalt').toEqual([])
}

/**
 * Ob die Einwilligung hinter diesen Einträgen noch gilt, weiss niemand: sie liegen auf `g`, sind dort nicht zu sehen und
 * stehen nirgends sonst. Dann antwortet der Mensch.
 */
async function held(server: KernServer, g: Geraet, others: Geraet[], labs: string[], keeps: boolean) {
  for (let i = 0; i < 2; i++) for (const x of [g, ...others]) await ok(x)
  const health = g.athlete('athlete-1')!.health
  expect.soft(labsOf(g), 'liegt noch auf dem Gerät').toEqual(labs)
  expect.soft(withoutHeld(health).labs, 'nicht zu sehen').toEqual([])
  expect.soft(openConsents(health), 'gefragt wird mit der Zahl').toEqual([{ category: 'lab', count: labs.length }])
  for (const x of others) expect.soft(labsOf(x), 'auf anderen Geräten').toEqual([])
  const there = await onServer(server)
  for (const id of labs) expect.soft(there.get(`lab:${id}`)?.data ?? null, 'ohne Rückfrage gesendet').toBeNull()
  await pause()
  change(g, (h) => answerConsent(h, 'lab', keeps, now()))
}

test('Widerruf auf A, während B zwischen Lesen und Schreiben ist: er gilt überall', async () => {
  const { server, a, b } = await pair()
  change(b, (h) => ({ ...h, trainingKcalPerDay: 500 }))
  add(b, fresh('l3'))
  await between(server, b, async () => {
    withdraw(a)
    await ok(a)
  })
  await settled(server, [b, a], [], false)
  expect(a.athlete('athlete-1')!.health.trainingKcalPerDay).toBe(500)
})

test('Widerruf auf A, während B nur Einträge schreibt', async () => {
  const { server, a, b } = await pair()
  // Ohne Zeitstempel an der Gesundheit: nur der Eintrag gilt als geändert.
  b.edit('athlete-1', (x) => ({ health: { ...x.health, labs: [...x.health.labs, fresh('l3')] } }))
  await between(server, b, async () => {
    withdraw(a)
    await ok(a)
  })
  await settled(server, [b, a], [], false)
})

test('widerrufen und vor dem Abgleich neu eingewilligt: was vorher erfasst war, ist überall weg', async () => {
  const { server, a, b } = await pair()
  add(b, fresh('l9'))
  await ok(b)
  await pause()
  withdraw(a)
  await pause()
  grant(a)
  // Nachgetragen, für einen Tag lange vor dem Widerruf: neu erfasst, also bleibt es.
  add(a, fresh('l5', '2026-06-01'))
  await settled(server, [a, b], ['l5'], true)
})

test('neu eingewilligt, und B war so lange ohne Netz: Altes geht, danach unter der alten Zusage Erfasstes bleibt auf B, bis der Mensch es bestätigt', async () => {
  const { server, a, b } = await pair()
  add(b, fresh('l8'))
  await pause()
  withdraw(a)
  await pause()
  grant(a)
  await ok(a)
  await pause()
  add(b, fresh('l7'))
  await held(server, b, [a], ['l7'], true)
  await settled(server, [b, a], ['l7'], true)
})

test('nach neuer Einwilligung aus einer Sicherung zurückgeholt: der Eintrag bleibt', async () => {
  const { server, a, b } = await pair()
  const backup = structuredClone(a.data)
  withdraw(a)
  await pause()
  grant(a)
  await ok(a)
  await pause()
  a.act((d) => {
    const plan = planRestore(d, backup, { createdAt: AT })
    const keys = plan.items.filter((i) => i.area === 'labs' && i.id === 'l1').map((i) => i.key)
    expect(keys).toHaveLength(1)
    return applyRestore(d, backup, plan, new Set(keys), now()).data
  })
  expect(labsOf(a)).toEqual(['l1'])
  await settled(server, [a, b], ['l1'], true)
})

test('Widerruf, während dasselbe Gerät abgleicht: auch die Einwilligung auf dem Server ist weg', async () => {
  const { server, a, b } = await pair()
  add(a, fresh('l3'))
  await between(server, a, async () => withdraw(a))
  await settled(server, [a, b], [], false)
})

/** Alles darin geschieht nach einer Uhr, die um `minutes` falsch geht. */
async function atClock<T>(minutes: number, fn: () => Promise<T> | T): Promise<T> {
  const Real = Date
  const shifted = () => Real.now() + minutes * 60_000
  globalThis.Date = class extends Real {
    constructor(...args: [] | [string | number | Date]) {
      if (args.length === 0) super(shifted())
      else super(args[0])
    }
    static override now() {
      return shifted()
    }
  } as DateConstructor
  try {
    return await fn()
  } finally {
    globalThis.Date = Real
  }
}

for (const [name, minutes] of [['vor', 60], ['nach', -60]] as const) {
  test(`die Uhr von A geht eine Stunde ${name}: Änderung, Löschung und Widerruf kommen an`, async () => {
    const { server, a, b } = await pair(store([lab('l1'), lab('l2'), lab('l4')]))
    await atClock(minutes, async () => {
      change(a, (h) => ({ ...h, labs: h.labs.filter((l) => l.id !== 'l1').map((l) => (l.id === 'l2' ? { ...l, value: 77, updatedAt: now() } : l)) }))
      await ok(a)
    })
    await ok(b)
    expect(labsOf(b)).toEqual(['l2', 'l4'])
    expect(b.athlete('athlete-1')!.health.labs.find((l) => l.id === 'l2')!.value).toBe(77)
    await atClock(minutes, async () => {
      withdraw(a)
      await ok(a)
    })
    await settled(server, [a, b], [], false)
  })
}

test('eine vorgehende Uhr überstimmt keinen Widerruf, der nach ihrer Einwilligung eintraf', async () => {
  const { server, a, b } = await pair()
  // B willigt nach einer Textänderung neu ein, seine Uhr geht eine Stunde vor. A weiss davon nichts.
  grant(b, new Date(Date.now() + 3_600_000).toISOString())
  await ok(b)
  withdraw(a)
  await settled(server, [a, b], [], false)
})

test('B hatte schon widerrufen und neu eingewilligt, A widerruft, ohne es zu wissen: widerrufen', async () => {
  const { server, a, b } = await pair()
  const ahead = (ms: number) => new Date(Date.now() + 3_600_000 + ms).toISOString()
  withdraw(b, ahead(0))
  grant(b, ahead(10))
  await ok(b)
  withdraw(a)
  await settled(server, [a, b], [], false)
})

test('neues Gerät willigt neu ein und kennt den alten Widerruf nicht: seine Angaben bleiben bei ihm, bis der Mensch es bestätigt', async () => {
  const { server, a, b } = await pair()
  withdraw(a)
  await ok(a)
  await ok(b)
  await pause()
  const c = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada')))
  grant(c)
  add(c, fresh('l6'))
  await held(server, c, [a, b], ['l6'], true)
  await settled(server, [c, a, b], ['l6'], true)
})

/** Ein neues Gerät hat nach dem Widerruf eingewilligt und etwas erfasst, noch ohne Abgleich. */
async function regranted(server: KernServer) {
  await pause()
  const c = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada')))
  grant(c)
  add(c, fresh('l6'))
  await pause()
  return c
}

test('andere Geräte ändern nach dem Widerruf etwas anderes: die neue Zusage bleibt unklar, bis der Mensch sie bestätigt, und gilt dann überall', async () => {
  const { server, a, b } = await pair()
  withdraw(a)
  await ok(a)
  const c = await regranted(server)
  // Drei Schreibvorgänge an derselben Zeile: Trainingsverbrauch von A und B, eine andere Kategorie von B.
  change(a, (h) => ({ ...h, trainingKcalPerDay: 500 }))
  await ok(a)
  await ok(b)
  change(b, (h) => ({ ...h, trainingKcalPerDay: 600 }))
  await ok(b)
  change(b, (h) => grantConsent(h, 'symptoms', now()))
  await ok(b)
  await pause()
  await held(server, c, [a, b], ['l6'], true)
  await settled(server, [c, a, b], ['l6'], true)
  expect(c.athlete('athlete-1')!.health.trainingKcalPerDay).toBe(600)
})

test('ein zweiter Widerruf, der von der Zusage des dritten Geräts nichts wusste: deren Einträge warten auf die Antwort, und «nein» räumt sie überall', async () => {
  const { server, a, b } = await pair()
  withdraw(a)
  await ok(a)
  await ok(b)
  const c = await regranted(server)
  grant(b)
  await ok(b)
  await pause()
  withdraw(b)
  await ok(b)
  await pause()
  change(a, (h) => ({ ...h, trainingKcalPerDay: 500 }))
  await held(server, c, [a, b], ['l6'], false)
  await settled(server, [a, c, b], [], false)
})

test('ein Widerruf von einem Gerät ohne Stand gilt, auch wenn danach jemand anderes an der Zeile schrieb', async () => {
  const { server, a, b } = await pair()
  // Die Einwilligung auf dem Server kam von einer Uhr, die eine Stunde vorgeht; A hat sie noch nicht gesehen.
  grant(b, new Date(Date.now() + 3_600_000).toISOString())
  await ok(b)
  await pause()
  withdraw(a)
  a.speicher.removeItem('kydon.health.sync.v1')
  await pause()
  change(b, (h) => ({ ...h, trainingKcalPerDay: 500 }))
  await ok(b)
  await settled(server, [a, b], [], false)
})

test('schreibt ständig ein anderes Gerät dazwischen, endet der Lauf mit Fehler, nicht still', async () => {
  const { server, a, b } = await pair()
  const request = server.request.bind(server)
  const meta = async () => server.health.find((r) => r.entry_id === metaId)!
  const metaId = (await opaqueId(key, 'meta'))!
  let writes = 0
  server.request = async (user, input, init) => {
    if ((init?.method ?? 'GET') !== 'GET' && writes++ < 50) server.stamp(await meta())
    return request(user, input, init)
  }
  withdraw(a)
  const report = await a.syncHealth(key)
  expect(report).toMatchObject({ ok: false, reason: 'failed' })
  expect(writes).toBeLessThan(20)
  server.request = request
  await settled(server, [a, b], [], false)
})

test('eben eingewilligt, dann geht die Uhr eine Stunde nach: der Widerruf liegt «davor» und gilt trotzdem', async () => {
  const server = new KernServer()
  const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada')))
  grant(a)
  add(a, fresh('l1'))
  await ok(a)
  await atClock(-60, async () => {
    withdraw(a)
    expect(allowed(a)).toBe(false)
    await ok(a)
    await ok(a)
  })
  await settled(server, [a], [], false)
})

/** Wie viele Anfragen ein ungestörter Lauf stellt. */
async function requestsOf(g: Geraet) {
  g.n = 0
  g.plan = () => undefined
  await ok(g)
  g.plan = null
  expect(g.n).toBeGreaterThan(5)
  return g.n
}

for (const again of [false, true]) {
  test(`A widerruft${again ? ' und willigt neu ein' : ''}, während B an irgendeiner Stelle seines Laufs steht: überall derselbe Stand`, async () => {
    test.setTimeout(120_000)
    const ready = async () => {
      const two = await pair()
      add(two.b, fresh('l3'))
      change(two.b, (h) => ({ ...h, labs: h.labs.map((l) => (l.id === 'l2' ? { ...l, value: 77, updatedAt: now() } : l)) }))
      await pause()
      return two
    }
    const asked = await requestsOf((await ready()).b)
    for (let at = 0; at < asked; at++) {
      const { server, a, b } = await ready()
      const request = server.request.bind(server)
      let n = 0
      server.request = async (user, input, init) => {
        if (n++ === at) {
          withdraw(a)
          await pause()
          if (again) {
            grant(a)
            add(a, fresh('l6'))
          }
          server.request = request
          await ok(a)
        }
        return request(user, input, init)
      }
      await ok(b)
      expect(n, 'A kam dazwischen').toBe(at + 1)
      await settled(server, [b, a], again ? ['l6'] : [], again)
      expect(test.info().errors, `Anfrage ${at + 1}`).toEqual([])
    }
  })
}

test('bricht der Lauf mit einem Widerruf an irgendeiner Anfrage ab, holt der nächste ihn nach', async () => {
  test.setTimeout(120_000)
  const ready = async () => {
    const two = await pair()
    withdraw(two.a)
    await pause()
    grant(two.a)
    add(two.a, fresh('l6'))
    return two
  }
  const asked = await requestsOf((await ready()).a)
  for (let at = 0; at < asked; at++) {
    for (const what of ['offline', 'lost', 500] as const) {
      const { server, a, b } = await ready()
      a.n = 0
      a.plan = (i) => (i === at ? what : undefined)
      await a.syncHealth(key).catch(() => undefined)
      a.plan = null
      await settled(server, [b, a], ['l6'], true)
      expect(test.info().errors, `Anfrage ${at + 1}, ${what}`).toEqual([])
    }
  }
})

test('eine Zeile, die der Server erst nach dem Lauf sichtbar macht, aber mit früherem Zeitpunkt: sie kommt an', async () => {
  const { server, a, b } = await pair()
  add(b, fresh('l9'))
  await ok(b)
  // Eine lange Buchung auf dem Server: der Zeitpunkt ist ihr Beginn, sichtbar wird sie nach ihrem Ende.
  const id = await opaqueId(key, 'lab:l9')
  server.health.find((r) => r.entry_id === id)!.updated_at = '2026-12-01T09:00:00.000Z'
  await ok(a)
  expect(labsOf(a)).toEqual(['l1', 'l2', 'l9'])
})

test('nimmt der Bestand das Geholte nicht an, geht der alte Stand nicht hinaus, und der Lauf meldet Fehler', async () => {
  const { server, a, b } = await pair()
  change(b, (h) => ({ ...h, labs: h.labs.flatMap((l) => (l.id === 'l1' ? [] : [{ ...l, value: 77, updatedAt: now() }])) }))
  await ok(b)
  const before = await onServer(server)
  expect(await a.k.syncHealthOnce(() => a.data, key, () => 0)).toMatchObject({ ok: false, reason: 'failed' })
  expect(await onServer(server)).toEqual(before)
  await settled(server, [a, b], ['l2'], true)
  expect(a.athlete('athlete-1')!.health.labs[0].value).toBe(77)
})

test('am Konto gilt inzwischen ein anderer Schlüssel oder keiner: dieses Gerät schreibt nichts mehr', async () => {
  const { server, a } = await pair()
  add(a, fresh('l3'))
  const rows = structuredClone(server.health)
  const request = server.request.bind(server)
  const other = await makeVerifier((await deriveKey('ZZZZ-EFGH-JKLM-NPQR-STUV-WXYZ', newSalt()))!)
  for (const verifier of [other, null]) {
    server.request = async (user, input, init) =>
      String(typeof input === 'string' ? input : input.url).includes('/accounts') ? new Response(JSON.stringify([{ health_verifier: verifier }]), { status: 200, headers: { 'content-type': 'application/json' } }) : request(user, input, init)
    expect(await a.syncHealth(key)).toMatchObject({ ok: false, reason: 'locked' })
  }
  expect(server.health).toEqual(rows)
})

test('ohne Gerätespeicher: die Kennung des Geräts ist nie leer', async () => {
  const { server, a } = await pair()
  const get = a.speicher.getItem.bind(a.speicher)
  a.speicher.getItem = (k) => {
    if (k === 'kydon.device') throw new Error('gesperrt')
    return get(k)
  }
  add(a, fresh('l3'), fresh('l4'))
  await ok(a)
  const made = server.health.filter((r) => String(r.updated_at) > '2026-12-02').map((r) => String(r.device_id))
  expect(new Set(made.slice(-2)).size, 'in einer Sitzung dieselbe').toBe(1)
  for (const id of made) expect(id).not.toBe('')
})
