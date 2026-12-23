import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent, withdrawConsent } from '../src/domain/health'
import { deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import { openPayload, openSealedKey } from '../src/lib/health/envelope'
import type { StoredAthlete, StoredData, StoredLabEntry } from '../src/lib/store/localStore'
import { TRAINER, FakeServer, USER, device, type Row } from './syncServer'
import { Geraet, KernServer, person, storeOf, type Fehler } from './syncKern'

/**
 * Ein einzeln gelöschter Gesundheitseintrag verschwindet auch aus der Abschrift
 * beim Trainer (`lib/supabase/shareRetraction.ts`). Und nur er: Neues und
 * Geändertes geht dabei nicht mit hinaus.
 *
 * Gegen den nachgestellten Server; nur synthetische Daten.
 */

const AT = '2026-12-01T08:00:00.000Z'
type Health = StoredAthlete['health']
const lab = (id: string, value = 48): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: AT, updatedAt: AT })
const start = (): StoredData => {
  const a = person('athlete-1', 'Ada')
  return storeOf({ ...a, profile: { ...a.profile, birthDate: '1998-04-02', onboardingCompletedAt: AT }, health: { ...grantConsent(a.health, 'lab', AT), labs: [lab('l1', 11), lab('l2', 22), lab('l3', 33)] } })
}
const now = () => new Date().toISOString()

let key: HealthKeys
let coach: { publicKeyB64: string; privateKey: CryptoKey }
test.beforeAll(async () => {
  key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))!
  const probe = await Geraet.neu(new KernServer(), start())
  coach = (await probe.k.nebenwege.generateEnvelopeKeys())!
})

/** Ein Server, an dem der Trainer einen Schlüssel hat. */
class MitTrainer extends KernServer {
  coachKey: string | null = coach.publicKeyB64
  async request(user: string, input: string | { url: string }, init: RequestInit = {}) {
    if (String(typeof input === 'string' ? input : input.url).includes('envelope_public_of')) return new Response(JSON.stringify(this.coachKey), { headers: { 'content-type': 'application/json' } })
    return super.request(user, input, init)
  }
}
const ownTab = (g: Geraet) => {
  g.k.openTabFor(g.user)
  g.k.claimStore(g.user)
  return g
}
const healthOf = (g: Geraet) => g.athlete('athlete-1')!.health
/** Wie `updateHealth` in der App. */
const change = (g: Geraet, fn: (h: Health) => Health) => {
  const before = healthOf(g)
  g.edit('athlete-1', (a) => ({ health: changeHealth(a.health, fn, now()) }))
  g.k.nebenwege.noteHealthChange('athlete-1', before, healthOf(g))
}
const remove = (g: Geraet, ...ids: string[]) => change(g, (h) => ({ ...h, labs: h.labs.filter((l) => !ids.includes(l.id)) }))
const give = async (g: Geraet) => expect(await g.k.nebenwege.shareCategory('athlete-1', 'lab', healthOf(g), TRAINER)).toEqual({ ok: true })
const look = (g: Geraet) => g.k.nebenwege.retractShares(() => g.data)
const sync = async (g: Geraet) => expect((await g.syncHealth(key)).ok).toBe(true)

/** Was der Trainer liest: Kennung und Wert, dazu das Datum der Abschrift. `null`: keine Freigabe. */
async function read(server: FakeServer) {
  const row = server.shares.find((s) => s.owner_id === USER && s.coach_id === TRAINER && s.athlete_id === 'athlete-1' && s.category === 'lab')
  if (!row) return null
  const open = (await openPayload((await openSealedKey(coach.privateKey, String(row.envelope)))!, String(row.payload))) as { takenAt: string; entries: StoredLabEntry[] }
  return { takenAt: open.takenAt, entries: open.entries.map((e) => `${e.id}=${e.value}`).sort() }
}
const entries = async (server: FakeServer) => (await read(server))?.entries ?? null

async function shared(phrase = true) {
  const server = new MitTrainer()
  const a = ownTab(await Geraet.neu(server, start()))
  if (phrase) await sync(a)
  await give(a)
  return { server, a, was: (await read(server))! }
}

test('der gelöschte Eintrag geht aus der Abschrift, der Rest bleibt mit seinem Datum', async () => {
  const { server, a, was } = await shared()
  expect(was.entries).toEqual(['l1=11', 'l2=22', 'l3=33'])
  remove(a, 'l1')
  expect(await look(a)).toBe(true)
  expect(await read(server)).toEqual({ takenAt: was.takenAt, entries: ['l2=22', 'l3=33'] })
  // Auch der letzte: die Freigabe hat der Mensch erteilt, sie bleibt, leer.
  remove(a, 'l2', 'l3')
  expect(await look(a)).toBe(true)
  expect(await read(server)).toEqual({ takenAt: was.takenAt, entries: [] })
  expect(a.k.nebenwege.endedShares()).toEqual([])
})

test('Neues und Geändertes geht beim Kürzen nicht mit hinaus', async () => {
  const { server, a } = await shared()
  change(a, (h) => ({ ...h, labs: [...h.labs.map((l) => (l.id === 'l2' ? { ...l, value: 99, updatedAt: now() } : l)), lab('l4', 44)] }))
  expect(await look(a)).toBe(true)
  expect(await entries(server), 'ohne Löschung geschieht nichts').toEqual(['l1=11', 'l2=22', 'l3=33'])
  remove(a, 'l1')
  expect(await look(a)).toBe(true)
  expect(await entries(server)).toEqual(['l3=33'])
})

test('ein Eintrag, der nie in der Abschrift stand, ändert an ihr nichts', async () => {
  const { server, a } = await shared()
  const row = structuredClone(server.shares[0])
  change(a, (h) => ({ ...h, labs: [...h.labs, lab('l4', 44)] }))
  remove(a, 'l4')
  expect(await look(a)).toBe(true)
  expect(server.shares).toEqual([row])
})

test('ohne Netz vorgemerkt: unter einem anderen Konto geschieht nichts, danach wird es nachgeholt', async () => {
  const { server, a, was } = await shared()
  a.plan = () => 'offline'
  remove(a, 'l1')
  expect(await look(a)).toBe(false)
  a.plan = null
  const b = await Geraet.neu(server, null, TRAINER, a)
  b.k.openTabFor(TRAINER)
  await look(b)
  expect(await read(server)).toEqual(was)
  const again = await Geraet.neu(server, null, USER, a)
  again.k.openTabFor(USER)
  expect(await look(again)).toBe(true)
  expect(await read(server)).toEqual({ takenAt: was.takenAt, entries: ['l2=22', 'l3=33'] })
})

test('trägt das Gerät inzwischen einen anderen Bestand, endet die Freigabe, und die App sagt warum', async () => {
  const { server, a } = await shared()
  remove(a, 'l1')
  a.k.releaseStore([])
  a.speicher.setItem('kydon.data.v1', JSON.stringify(start()))
  const other = ownTab(await Geraet.neu(server, null, TRAINER, a))
  expect(other.speicher.getItem('kydon.sync.user')).toBe(TRAINER)
  const again = await Geraet.neu(server, null, USER, a)
  again.k.openTabFor(USER)
  expect(await look(again)).toBe(true)
  expect(server.shares).toEqual([])
  expect(again.k.nebenwege.endedShares()).toEqual([{ athleteId: 'athlete-1', category: 'lab', coachId: TRAINER, why: 'entry' }])
})

/** Unter derselben Kennung steht jetzt ein leerer Anfang, wie nach dem Wechsel in ein Team. */
const leererAnfang = (g: Geraet) => g.edit('athlete-1', () => ({ health: person('athlete-1', '').health, deletions: [] }))

test('unter derselben Kennung steht inzwischen ein leerer Anfang ohne Einwilligung: die Freigabe endet, und die App sagt warum', async () => {
  const { server, a } = await shared()
  remove(a, 'l1')
  leererAnfang(a)
  expect(await look(a)).toBe(true)
  expect(server.shares).toEqual([])
  expect(a.k.nebenwege.endedShares()).toEqual([{ athleteId: 'athlete-1', category: 'lab', coachId: TRAINER, why: 'entry' }])
})

test('ein leerer Anfang, aber hier wurde nichts gelöscht: die Freigabe bleibt, wie sie ist', async () => {
  const { server, a, was } = await shared()
  leererAnfang(a)
  await look(a)
  expect(await read(server)).toEqual(was)
  expect(a.k.nebenwege.endedShares()).toEqual([])
})

test('auf einem anderen Gerät gelöscht, das die Freigabe nicht erteilt hat', async () => {
  const { server, a, was } = await shared()
  const b = ownTab(await Geraet.neu(server, storeOf(person('athlete-1', 'Ada'))))
  await sync(b)
  remove(b, 'l2')
  expect(await look(b)).toBe(true)
  expect(await read(server)).toEqual({ takenAt: was.takenAt, entries: ['l1=11', 'l3=33'] })
  await sync(b)
  await sync(a)
  expect(await look(a)).toBe(true)
  expect(await entries(server)).toEqual(['l1=11', 'l3=33'])
})

test('das löschende Gerät kam nicht dazu: das nächste, das davon erfährt, kürzt', async () => {
  const { server, a } = await shared()
  const b = ownTab(await Geraet.neu(server, storeOf(person('athlete-1', 'Ada'))))
  await sync(b)
  remove(b, 'l2')
  await sync(b)
  await sync(a)
  expect(await look(a)).toBe(true)
  expect(await entries(server)).toEqual(['l1=11', 'l3=33'])
})

test('ein Gerät, das die Löschung nicht kennt, frischt auf: danach verschwindet der Eintrag wieder', async () => {
  const { server, a } = await shared()
  const b = ownTab(await Geraet.neu(server, storeOf(person('athlete-1', 'Ada'))))
  await sync(b)
  remove(a, 'l1')
  expect(await look(a)).toBe(true)
  await give(b)
  expect(await entries(server)).toEqual(['l1=11', 'l2=22', 'l3=33'])
  expect(await look(a)).toBe(true)
  expect(await entries(server)).toEqual(['l2=22', 'l3=33'])
})

test('aus der Sicherung zurückgeholt, bevor gekürzt wurde: er bleibt', async () => {
  const { server, a, was } = await shared()
  const l1 = healthOf(a).labs[0]
  remove(a, 'l1')
  change(a, (h) => ({ ...h, labs: [...h.labs, l1] }))
  expect(await look(a)).toBe(true)
  expect(await read(server)).toEqual(was)
})

test('gelöscht und dann widerrufen: die Freigabe geht ganz, und niemand muss es erklären', async () => {
  const { server, a } = await shared()
  remove(a, 'l1')
  change(a, (h) => withdrawConsent(h, 'lab', now()))
  expect(await look(a)).toBe(true)
  expect(server.shares).toEqual([])
  expect(a.k.nebenwege.endedShares()).toEqual([])
})

test.describe('eine Freigabe ohne Vermerk, von einer älteren App', () => {
  const old = (extra: Row = {}): Row => ({ owner_id: USER, coach_id: TRAINER, athlete_id: 'athlete-1', category: 'lab', envelope: 'alt', payload: 'v1.x', updated_at: '2026-12-02T08:00:00.000Z', ...extra })
  test('was darin steht, weiss niemand: sie endet mit der Löschung, die anderen bleiben', async () => {
    const server = new MitTrainer()
    const others = [old({ category: 'symptoms' }), old({ athlete_id: 'b2' }), old({ owner_id: TRAINER, coach_id: USER })]
    server.shares = [old(), ...structuredClone(others)]
    const a = ownTab(await Geraet.neu(server, start()))
    expect(await look(a)).toBe(true)
    expect(server.shares.length).toBe(4)
    remove(a, 'l1')
    expect(await look(a)).toBe(true)
    expect(server.shares).toEqual(others)
    expect(a.k.nebenwege.endedShares().map((e) => e.why)).toEqual(['entry'])
  })
  test('eine Löschung, die sie nicht mehr enthalten kann, beendet sie nicht', async () => {
    const server = new MitTrainer()
    const a = ownTab(await Geraet.neu(server, start()))
    await sync(a)
    remove(a, 'l1')
    expect(await look(a)).toBe(true)
    server.shares = [old({ updated_at: new Date(Date.now() + 60_000).toISOString() })]
    expect(await look(a)).toBe(true)
    expect(server.shares.length).toBe(1)
  })
  test('ohne Phrase entscheidet nur, was dieses Gerät eben gelöscht hat, und nur einmal', async () => {
    const { server, a } = await shared(false)
    const b = ownTab(await Geraet.neu(server, start()))
    remove(b, 'l1')
    expect(await look(b)).toBe(true)
    expect(server.shares).toEqual([])
    await give(a)
    expect(await look(await b.neuGeladen().then((g) => (g.k.openTabFor(USER), g)))).toBe(true)
    expect(server.shares.length, 'die neue Freigabe des anderen Geräts bleibt').toBe(1)
  })
})

test('der Trainer hat keinen Schlüssel mehr: kürzen geht nicht, die Freigabe endet', async () => {
  const { server, a } = await shared()
  server.coachKey = null
  remove(a, 'l1')
  expect(await look(a)).toBe(true)
  expect(server.shares).toEqual([])
  expect(a.k.nebenwege.endedShares().map((e) => e.why)).toEqual(['entry'])
})

test('zwischen Nachsehen und Kürzen zurückgezogen oder aufgefrischt: das gilt, nicht das Gekürzte', async () => {
  for (const what of ['zurückgezogen', 'aufgefrischt'] as const) {
    const { server, a } = await shared()
    remove(a, 'l1')
    const request = server.request.bind(server)
    let fresh: Row | null = null
    server.request = async (user, input, init) => {
      if (init?.method === 'PATCH' && String(typeof input === 'string' ? input : input.url).includes('health_shares') && !fresh) {
        fresh = structuredClone(server.shares[0])
        if (what === 'zurückgezogen') server.shares = []
        else server.stamp(server.shares[0])
      }
      return request(user, input, init)
    }
    await look(a)
    expect(fresh, 'gekürzt wird in der Zeile').not.toBeNull()
    if (what === 'zurückgezogen') expect(server.shares).toEqual([])
    else expect(server.shares[0].envelope).toBe(fresh!.envelope)
    expect(await look(a)).toBe(true)
    expect(await entries(server)).toEqual(what === 'zurückgezogen' ? null : ['l2=22', 'l3=33'])
  }
})

for (const what of ['lost', 'stopAfter', 500] as Fehler[]) {
  test(`Fehler an irgendeiner Anfrage (${what}): der nächste Versuch holt es nach`, async () => {
    test.setTimeout(240_000)
    const probe = await shared()
    remove(probe.a, 'l1')
    probe.a.n = 0
    // Gezählt wird nur mit einem Plan.
    probe.a.plan = () => undefined
    await look(probe.a)
    expect(probe.a.n).toBeGreaterThan(5)
    for (let n = 0; n < probe.a.n; n++) {
      const { server, a, was } = await shared()
      remove(a, 'l1')
      a.n = 0
      a.plan = (i) => (i === n ? what : undefined)
      await Promise.race([look(a), new Promise((r) => setTimeout(r, 1_500))])
      a.plan = null
      const again = await a.neuGeladen()
      again.k.openTabFor(USER)
      expect(await look(again), `Anfrage ${n + 1}`).toBe(true)
      const seen = await read(server)
      // Mit Phrase und Bestand gelingt das Kürzen; zu lesen ist der Eintrag in keinem Fall mehr.
      expect(seen, `Anfrage ${n + 1}`).toEqual({ takenAt: was.takenAt, entries: ['l2=22', 'l3=33'] })
    }
  })
}

test('App: ein Eintrag wird gelöscht, die Freigabe daneben geht mit, und der Bildschirm sagt warum', async ({ browser }) => {
  const server = new FakeServer()
  const row = (category: string): Row => ({ owner_id: USER, coach_id: TRAINER, athlete_id: 'athlete-1', category, envelope: 'alt', payload: 'v1.x', updated_at: '2026-12-02T08:00:00.000Z' })
  server.shares = [row('meds'), row('lab')]
  const store = start()
  const a = store.athletes[0]
  a.health = { ...grantConsent(a.health, 'meds', AT), meds: [{ id: 'm1', kind: 'supplement', name: 'Kreatin', dose: '5 g', from: '2026-11-01', to: null, note: '', createdAt: AT, updatedAt: AT }] }
  const { page } = await device(browser, server, store)
  await page.route(/\/rest\/v1\/rpc\/my_coaches/, (route) => route.fulfill({ json: [{ coach_id: TRAINER, display_name: 'Trainer', has_envelope: true }] }))
  await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('share-row-meds')).toBeVisible()
  await page.getByTestId('meds-panel').getByRole('button', { name: 'Löschen', exact: true }).click()
  await expect.poll(() => server.shares.map((s) => s.category)).toEqual(['lab'])
  await expect(page.getByTestId('share-ended-meds')).toContainText('Du hast einen Eintrag gelöscht')
  await expect(page.getByTestId('share-row-meds')).toHaveCount(0)
})

test.describe('die App beendet eine Freigabe, und dabei bricht etwas ab', () => {
  const alt = (extra: Row = {}): Row => ({ owner_id: USER, coach_id: TRAINER, athlete_id: 'athlete-1', category: 'lab', envelope: 'alt', payload: 'v1.x', updated_at: '2026-12-02T08:00:00.000Z', ...extra })
  const HINWEIS = [{ athleteId: 'athlete-1', category: 'lab', coachId: TRAINER, why: 'entry' }]
  /** Der Entzug läuft los, und mit seiner Anfrage geschieht `was`. Danach ist die Seite neu geladen. */
  async function abgebrochen(was: Fehler) {
    const server = new MitTrainer()
    server.shares = [alt()]
    const a = ownTab(await Geraet.neu(server, start()))
    remove(a, 'l1')
    a.plan = (_, method, url) => (method === 'DELETE' && url.includes('/health_shares') ? was : undefined)
    // Eine geschlossene Seite antwortet nie.
    await Promise.race([look(a), new Promise((r) => setTimeout(r, 1500))])
    a.plan = null
    const again = await a.neuGeladen()
    again.k.openTabFor(USER)
    return { server, a, again }
  }
  for (const was of ['lost', 'stopAfter'] as const)
    test(`angekommen, aber die Antwort fehlt (${was}): nach dem Neuladen steht da, dass sie nicht mehr läuft, aber nicht, wer es war`, async () => {
      const { server, a, again } = await abgebrochen(was)
      expect(server.shares, 'Ausgangslage: am Server beendet').toEqual([])
      expect(a.k.nebenwege.endedShares(), 'vorher nichts behaupten').toEqual([])
      expect(await look(again)).toBe(true)
      expect(again.k.nebenwege.goneShares()).toEqual([{ ...HINWEIS[0], unsure: true }])
      expect(again.k.nebenwege.endedShares()).toEqual([])
      again.k.nebenwege.dismissEnded('athlete-1', 'lab', TRAINER)
      expect(await look(again)).toBe(true)
      expect(again.k.nebenwege.goneShares(), 'gesehen ist gesehen').toEqual([])
    })
  for (const was of ['offline', 'stop', 500] as const)
    test(`nicht angekommen (${was}): kein Hinweis, solange sie läuft; der nächste Versuch beendet sie und sagt es`, async () => {
      const { server, a, again } = await abgebrochen(was)
      expect(server.shares.length).toBe(1)
      expect(a.k.nebenwege.endedShares()).toEqual([])
      expect(await look(again)).toBe(true)
      expect(server.shares).toEqual([])
      expect(again.k.nebenwege.endedShares()).toEqual(HINWEIS)
    })
  test('von einem früheren Abbruch steht noch ein Vermerk zu einer anderen Fassung: die laufende bleibt, ohne Hinweis', async () => {
    const { server, a } = await shared()
    a.speicher.setItem(`kydon.health.ending.v1:${USER}`, JSON.stringify([{ ...HINWEIS[0], at: '2026-12-02T08:00:00.000Z' }]))
    expect(await look(a)).toBe(true)
    expect(server.shares.length).toBe(1)
    expect(a.k.nebenwege.endedShares()).toEqual([])
    expect(a.speicher.getItem(`kydon.health.ending.v1:${USER}`)).toBeNull()
  })
  test('nicht angekommen, dann zieht der Mensch sie selbst zurück: die App behauptet nicht, sie sei es gewesen', async () => {
    const { server, again } = await abgebrochen('offline')
    expect(await again.k.nebenwege.revokeShare('athlete-1', 'lab', TRAINER)).toBe(true)
    expect(server.shares).toEqual([])
    expect(await look(again)).toBe(true)
    expect(again.k.nebenwege.endedShares()).toEqual([])
  })
  test('inzwischen neu freigegeben: der alte Entzug sagt nichts über die neue', async () => {
    const { server, again } = await abgebrochen('stopAfter')
    await give(again)
    expect(await look(again)).toBe(true)
    expect(server.shares.length).toBe(1)
    expect(again.k.nebenwege.endedShares()).toEqual([])
  })
})
