import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent, hasConsent, withdrawConsent } from '../src/domain/health'
import { decryptJson, deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import type { StoredAthlete, StoredData, StoredLabEntry } from '../src/lib/store/localStore'
import { exportAthlete, importAthlete } from '../src/lib/store/handover'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { antworte, inhalt, liegtAufGeraet } from './zusageHilfen'

/**
 * Fremdprüfung zu G9 (gelöschte Person, `lib/supabase/healthPerson.ts`):
 * was `gesundheit-person.spec.ts` nicht abdeckt. Verfall der Marken nach 90
 * Tagen, Geräte ohne Phrase, Sicherung und Athletendatei, Zurückholen und
 * nochmals löschen.
 *
 * Gegen den nachgestellten Server; nur synthetische Daten.
 */

const AT = '2026-12-01T08:00:00.000Z'
type Health = StoredAthlete['health']
const now = () => new Date().toISOString()
const pause = () => new Promise((r) => setTimeout(r, 8))
const lab = (id: string, at = AT): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: inhalt(id), createdAt: at, updatedAt: at })
const bea = (): StoredAthlete => {
  const b = person('b2', 'Bea')
  return { ...b, health: { ...grantConsent(b.health, 'lab', AT), labs: [lab('l1'), lab('l2')], updatedAt: AT } }
}
const start = (): StoredData => ({ ...storeOf(person('athlete-1', 'Ada'), bea()), role: 'coach' })

let key: HealthKeys
test.beforeAll(async () => {
  key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))!
})
test.beforeEach(() => { test.setTimeout(120_000) })

const docs = async (g: Geraet) => expect(await g.sync()).toMatchObject({ reason: null, ok: true })
const health = async (g: Geraet) => expect(await g.syncHealth(key)).toMatchObject({ ok: true })
const both = async (g: Geraet) => {
  await docs(g)
  await health(g)
}
const change = (g: Geraet, fn: (h: Health) => Health) => g.edit('b2', (a) => ({ health: changeHealth(a.health, fn, now()) }))
const withdraw = (g: Geraet) => change(g, (h) => withdrawConsent(h, 'lab', now()))
const labsOf = (g: Geraet, id = 'b2') => (g.athlete(id)?.health.labs ?? []).map((l) => l.id).sort()
const allowed = (g: Geraet) => hasConsent(g.athlete('b2')!.health, 'lab')
/** Eine Sicherung von vor dem Widerruf, mit einem Befund, den der Server nie hatte: für ihn steht dort kein Löschvermerk. */
function sicherung(g: Geraet): StoredAthlete {
  const saved = structuredClone(g.athlete('b2')!)
  saved.health.labs.push(lab('l0'))
  return saved
}
/** Lesbare Laborwerte auf dem Server, von wem auch immer. */
async function labsThere(server: KernServer) {
  const out: string[] = []
  for (const r of server.health) {
    const klar = (await decryptJson(key, String(r.payload))) as { d?: { id?: string; marker?: string } } | null
    if (klar?.d?.marker) out.push(String(klar.d.id))
  }
  return out.sort()
}
async function geraet(server: KernServer, data: StoredData | null, ohnePhrase = false) {
  const g = await Geraet.neu(server, data)
  if (!ohnePhrase) g.fenster.__schluessel = key
  return g
}
async function pair() {
  const server = new KernServer()
  const a = await geraet(server, start())
  await both(a)
  const b = await geraet(server, null)
  await both(b)
  expect(labsOf(b)).toEqual(['l1', 'l2'])
  return { server, a, b }
}
/** Was `purge_expired()` nach 90 Tagen tut: Löschvermerke und Grabsteine verschwinden vom Server. */
function verfall(server: KernServer) {
  server.documents = server.documents.filter((r) => !r.deleted_at)
  server.series = server.series.filter((r) => !r.deleted_at)
  server.health = server.health.filter((r) => !r.deleted_at)
  server.purgedThrough = server.revision
}

for (const zuerst of ['die Dokumente', 'die Gesundheitsschicht'] as const) {
  test(`P1 B war über 90 Tage aus und gleicht zuerst ${zuerst} ab: von der gelöschten Person bleibt nichts im Konto`, async () => {
    const { server, a, b } = await pair()
    a.removeAthlete('b2')
    await both(a)
    verfall(server)
    b.lagAus(91)
    const spaet = await b.neuGeladen()
    if (zuerst === 'die Gesundheitsschicht') await health(spaet)
    await docs(spaet)
    await docs(await a.neuGeladen())
    expect(await labsThere(server)).toEqual([])
  })
}

for (const frist of ['nach einer Woche', 'nach über 90 Tagen'] as const) {
  test(`P2 Laborwerte widerrufen, Person gelöscht, ${frist} auf einem neuen Gerät aus alter Sicherung geholt: Widerrufenes bleibt weg`, async () => {
    const { server, a } = await pair()
    const saved = sicherung(a)
    withdraw(a)
    await both(a)
    a.removeAthlete('b2')
    await both(a)
    if (frist !== 'nach einer Woche') verfall(server)
    const c = await geraet(server, null)
    await docs(c)
    c.bringBack(saved)
    // A weiss vom Widerruf und gleicht mit ab.
    for (const g of [c, a, c, a]) await both(g)
    for (const g of [a, c]) {
      expect.soft(allowed(g), 'die widerrufene Einwilligung gilt wieder').toBe(false)
      expect.soft(labsOf(g)).toEqual([])
    }
    expect(await labsThere(server)).toEqual([])
  })
}

test('P3 Laborwerte widerrufen, ein Gerät ohne Phrase löscht die Person und holt sie aus alter Sicherung zurück: Widerrufenes bleibt weg', async () => {
  const { server, a } = await pair()
  const saved = sicherung(a)
  withdraw(a)
  await both(a)
  const c = await geraet(server, null, true)
  await docs(c)
  c.removeAthlete('b2')
  await docs(c)
  c.bringBack(saved)
  await docs(c)
  // Erst jetzt gibt der Mensch die Phrase ein. A bleibt aus.
  c.fenster.__schluessel = key
  await both(c)
  await both(c)
  expect.soft(allowed(c), 'die widerrufene Einwilligung gilt wieder').toBe(false)
  expect.soft(labsOf(c)).toEqual([])
  expect.soft(await labsThere(server)).toEqual([])
  // Und wenn das Gerät, das widerrufen hat, wieder dabei ist, ist es sicher geheilt.
  for (const g of [a, c, a]) await both(g)
  expect(allowed(c), 'auch nachdem A abgeglichen hat').toBe(false)
  expect(await labsThere(server)).toEqual([])
})

test('P4 zurückgeholt und nochmals gelöscht: ihre Zeilen gehen auch beim zweiten Mal', async () => {
  for (const abgeglichen of [true, false]) {
    const { server, a, b } = await pair()
    const saved = structuredClone(a.athlete('b2')!)
    a.removeAthlete('b2')
    await both(a)
    a.bringBack(saved)
    if (abgeglichen) for (const g of [a, b]) await both(g)
    a.removeAthlete('b2')
    for (const g of [a, b, a]) await docs(g)
    expect(a.athlete('b2'), `abgeglichen: ${abgeglichen}`).toBeUndefined()
    expect(await labsThere(server), `abgeglichen: ${abgeglichen}`).toEqual([])
  }
})

test('P5 zurückgeholt, dann widerrufen, nochmals gelöscht und nochmals zurückgeholt: Widerrufenes bleibt weg', async () => {
  const { server, a, b } = await pair()
  const saved = sicherung(a)
  a.removeAthlete('b2')
  await both(a)
  a.bringBack(saved)
  await both(a)
  await pause()
  withdraw(a)
  await both(a)
  a.removeAthlete('b2')
  await both(a)
  a.bringBack(saved)
  for (const g of [a, b, a]) await both(g)
  for (const g of [a, b]) {
    expect.soft(allowed(g)).toBe(false)
    expect.soft(labsOf(g)).toEqual([])
  }
  expect(await labsThere(server)).toEqual([])
})

test('P6 dieselbe Person neu angelegt oder aus ihrer Athletendatei aufgenommen: die neuen Angaben bleiben, die alten sind weg', async () => {
  for (const wie of ['neu angelegt', 'Athletendatei'] as const) {
    const { server, a, b } = await pair()
    const datei = exportAthlete(a.data, 'b2')!
    a.removeAthlete('b2')
    await both(a)
    let id = 'b2-neu'
    if (wie === 'neu angelegt') a.act((d) => ({ ...d, athletes: [...d.athletes, { ...bea(), id, createdAt: now(), health: { ...bea().health, labs: [lab('n1', now())] } }] }))
    else {
      const r = importAthlete(datei, a.data)
      expect(r.ok).toBe(true)
      id = r.athleteId!
      a.act(() => r.data!)
      // Seit U4: eine Zusage aus einer Datei gilt nie ohne Nachfrage. Vorher geht nichts hinaus, danach alles.
      await both(a)
      expect(await labsThere(server)).toEqual([])
      expect(labsOf(a, id)).toEqual(['l1', 'l2'])
      await antworte(a, id, 'lab', true)
    }
    expect(id).not.toBe('b2')
    const da = labsOf(a, id)
    for (const g of [a, b, await a.neuGeladen(), b]) await both(g)
    expect(labsOf(b, id), wie).toEqual(da)
    expect(server.health.filter((r) => r.athlete_id === 'b2' && !r.deleted_at).length, wie).toBe(0)
  }
})

test('P7 A löscht die Person, B hat einen nie abgeglichenen Laborwert von ihr: er ist auf B nicht verloren', async () => {
  const { server, a, b } = await pair()
  change(b, (h) => ({ ...h, labs: [...h.labs, lab('nur-b', now())] }))
  a.removeAthlete('b2')
  await both(a)
  await b.sync()
  await b.syncHealth(key)
  expect.soft(await labsThere(server)).toEqual([])
  expect(liegtAufGeraet(b, 'nur-b')).toBe(true)
})

test('P8 eine ältere App schreibt die Zeilen der gelöschten Person noch einmal: As nächster Start räumt sie', async () => {
  const { server, a } = await pair()
  const rows = structuredClone(server.health)
  a.removeAthlete('b2')
  await both(a)
  server.health = [...server.health.filter((r) => r.athlete_id !== 'b2'), ...rows.filter((r) => r.athlete_id === 'b2')]
  await docs(await a.neuGeladen())
  expect(await labsThere(server)).toEqual([])
})

test('P9 Laborwerte widerrufen, Person gelöscht, die alte Athletendatei auf einem neuen Gerät aufgenommen, bevor es abgleicht: Widerrufenes geht nicht ins Konto', async () => {
  const { server, a } = await pair()
  const datei = exportAthlete(a.data, 'b2')!
  withdraw(a)
  await both(a)
  a.removeAthlete('b2')
  await both(a)
  const c = await geraet(server, null)
  const r = importAthlete(datei, c.data)
  expect(r.ok).toBe(true)
  c.act(() => r.data!)
  await c.sync()
  await c.syncHealth(key)
  expect(await labsThere(server)).toEqual([])
})

for (const migration of [false, true]) {
  test(`P10 A widerruft, B hat die Phrase, weiss davon aber noch nichts, löscht die Person und holt sie zurück${migration ? ', mit Migration' : ''}: Widerrufenes bleibt weg`, async () => {
    const { server, a, b } = await pair()
    server.clearsHealth = migration
    const saved = sicherung(b)
    withdraw(a)
    await both(a)
    b.removeAthlete('b2')
    await docs(b)
    b.bringBack(saved)
    await both(b)
    await both(b)
    expect.soft(allowed(b), 'die widerrufene Einwilligung gilt wieder').toBe(false)
    expect.soft(labsOf(b)).toEqual([])
    expect.soft(await labsThere(server)).toEqual([])
    // Und wenn A wieder dabei ist, ist es sicher geheilt.
    for (const g of [a, b, a]) await both(g)
    expect(allowed(b), 'auch nachdem A abgeglichen hat').toBe(false)
    expect(await labsThere(server), 'auch nachdem A abgeglichen hat').toEqual([])
  })
}
