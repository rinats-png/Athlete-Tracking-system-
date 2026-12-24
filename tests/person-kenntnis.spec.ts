import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent } from '../src/domain/health'
import { decryptJson, deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import type { StoredAthlete, StoredData, StoredLabEntry } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { USER, workout } from './syncServer'

/**
 * Wer eine Person löscht, löscht nur, was dieses Gerät von ihr kannte: Dokument,
 * Trainingszeilen und verschlüsselte Einträge (`healthKnown.ts`). Steht dort mehr,
 * wird gefragt; und wer eine Löschung empfängt, die seine Einträge nicht kannte,
 * fragt auch. Nachgestellt nach P10 der Prüfung an der echten Datenbank.
 */
const AT = '2026-12-01T08:00:00.000Z'
const lab = (id: string, at = AT): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: at, updatedAt: at })
const bea = (): StoredAthlete => {
  const b = person('b2', 'Bea')
  return { ...b, health: { ...grantConsent(b.health, 'lab', AT), labs: [lab('l1')], updatedAt: AT } }
}
const start = (): StoredData => ({ ...storeOf(person('athlete-1', 'Ada'), bea()), role: 'coach' })

let key: HealthKeys
test.beforeAll(async () => {
  key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))!
})
test.beforeEach(() => { test.setTimeout(120_000) })

const health = async (g: Geraet) => expect(await g.syncHealth(key)).toMatchObject({ ok: true })
async function pair(ohnePhrase = false) {
  const server = new KernServer()
  server.consentOf(USER, true)
  const a = await Geraet.neu(server, start())
  await a.sync()
  await health(a)
  const b = await Geraet.neu(server)
  await b.sync()
  if (!ohnePhrase) await health(b)
  return { server, a, b }
}
/** Ein neuer Befund für Bea; gesendet wird er erst mit {@link health}. */
const befund = (g: Geraet, id: string) => {
  const at = new Date().toISOString()
  g.edit('b2', (a) => ({ health: changeHealth(a.health, (h) => ({ ...h, labs: [...h.labs, lab(id, at)] }), at) }))
}
const labsOf = (g: Geraet) => (g.athlete('b2')?.health.labs ?? []).map((l) => l.id).sort()
async function labsThere(server: KernServer) {
  const out: string[] = []
  for (const r of server.health) {
    const klar = (await decryptJson(key, String(r.payload))) as { d?: { id?: string; marker?: string } } | null
    if (klar?.d?.marker && !r.deleted_at) out.push(String(klar.d.id))
  }
  return out.sort()
}
const lebt = (server: KernServer) => server.documents.some((r) => r.athlete_id === 'b2' && !r.deleted_at)
const frage = { area: 'person', athleteId: 'b2' }

for (const antwort of ['theirs', 'mine'] as const) {
  test(`P10 B hat einen Befund abgeglichen, A kennt ihn nicht und löscht Bea: A fragt, auch beim nächsten Lauf noch, und die Antwort (${antwort}) gilt überall`, async () => {
    const { server, a, b } = await pair()
    befund(b, 'l9')
    await health(b)
    a.removeAthlete('b2')
    for (let i = 0; i < 3; i++) {
      await a.sync()
      expect(a.conflicts, `Lauf ${i + 1}`).toMatchObject([frage])
      expect(await labsThere(server)).toEqual(['l1', 'l9'])
    }
    await a.decide(a.conflicts[0], antwort)
    for (const g of [a, b, a, b]) {
      await g.sync()
      await health(g)
    }
    expect([a, b].flatMap((g) => g.conflicts)).toEqual([])
    expect(await labsThere(server)).toEqual(antwort === 'theirs' ? ['l1', 'l9'] : [])
    expect([a, b].map(labsOf)).toEqual(antwort === 'theirs' ? [['l1', 'l9'], ['l1', 'l9']] : [[], []])
    expect(lebt(server)).toBe(antwort === 'theirs')
  })

  test(`P10b der Befund kommt an, während A's Löschung unterwegs ist: niemand verliert ihn ohne Frage (${antwort})`, async () => {
    const { server, a, b } = await pair()
    // Der Weg, solange der Server `delete_person` nicht kennt. Mit der Funktion geht die Löschung gar nicht erst durch: `person-loeschen-server`.
    server.personRpc = false
    a.removeAthlete('b2')
    befund(b, 'l9')
    let einmal = true
    a.vor = async (method, url) => {
      if (method !== 'PATCH' || !url.includes('athlete_documents') || !einmal) return
      einmal = false
      await health(b)
    }
    await a.sync()
    a.vor = null
    expect(einmal, 'die Löschung ging hinaus').toBe(false)
    await a.sync()
    await b.sync()
    expect(b.conflicts).toMatchObject([frage])
    expect(labsOf(b)).toEqual(['l1', 'l9'])
    await b.decide(b.conflicts[0], antwort)
    for (const g of [b, a, b, a]) {
      await g.sync()
      await health(g)
    }
    // Hier ist «mine» das Behalten: B führt Bea noch.
    expect([a, b].flatMap((g) => g.conflicts)).toEqual([])
    expect([a, b].map(labsOf)).toEqual(antwort === 'mine' ? [['l1', 'l9'], ['l1', 'l9']] : [[], []])
    expect(await labsThere(server)).toEqual(antwort === 'mine' ? ['l1', 'l9'] : [])
  })
}

test('ein Befund, den B noch gar nicht gesendet hat: A löscht Bea, und bevor sie auf B geht, liegt er in einer Sicherung', async () => {
  const { server, a, b } = await pair()
  befund(b, 'l9')
  a.removeAthlete('b2')
  await a.sync()
  await a.sync()
  await b.sync()
  expect(lebt(server)).toBe(false)
  expect(b.athlete('b2')).toBeUndefined()
  expect(JSON.stringify([...b.ablage.values()])).toContain('"id":"l9"')
})

test('ein Gerät ohne Phrase kennt die Einträge nicht: es fragt, bevor es sie löscht; nach der Antwort nicht noch einmal', async () => {
  const { server, b } = await pair(true)
  b.removeAthlete('b2')
  await b.sync()
  expect(b.conflicts).toMatchObject([frage])
  await b.decide(b.conflicts[0], 'mine')
  await b.sync()
  await b.sync()
  expect(b.conflicts).toEqual([])
  expect(lebt(server)).toBe(false)
  expect(await labsThere(server)).toEqual([])
})

test('beantwortet, und danach kommt noch ein Befund: es wird noch einmal gefragt', async () => {
  const { server, a, b } = await pair()
  befund(b, 'l8')
  await health(b)
  a.removeAthlete('b2')
  await a.sync()
  await a.decide(a.conflicts[0], 'mine')
  befund(b, 'l9')
  await health(b)
  await a.sync()
  expect(a.conflicts).toMatchObject([frage])
  expect(await labsThere(server)).toEqual(['l1', 'l8', 'l9'])
})

for (const was of ['alles bekannt', 'nur die Einwilligungszeile neu geschrieben'] as const) {
  test(`${was}: gelöscht wird ohne Frage`, async () => {
    const { server, a, b } = await pair()
    if (was !== 'alles bekannt') {
      b.edit('b2', (x) => ({ health: changeHealth(x.health, (h) => ({ ...h, trainingKcalPerDay: 700 }), new Date().toISOString()) }))
      await health(b)
    }
    a.removeAthlete('b2')
    await a.sync()
    await a.sync()
    expect(a.conflicts).toEqual([])
    expect(lebt(server)).toBe(false)
    await b.sync()
    expect(b.conflicts).toEqual([])
    expect(b.athlete('b2')).toBeUndefined()
  })
}

test('dasselbe für ein Training: A kennt es nicht, fragt in jedem Lauf, und löscht nichts von selbst', async () => {
  const { server, a, b } = await pair()
  b.edit('b2', (x) => ({ workouts: [...x.workouts, workout('w9', 'Neu')] }))
  await b.sync()
  a.removeAthlete('b2')
  for (let i = 0; i < 3; i++) {
    await a.sync()
    expect(a.conflicts).toMatchObject([frage])
  }
  expect(server.series.filter((r) => r.athlete_id === 'b2' && !r.deleted_at)).toHaveLength(1)
})
