import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent } from '../src/domain/health'
import { sharePayload } from '../src/lib/health/share'
import { differs } from '../src/lib/health/shareNotes'
import { deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import { openPayload, openSealedKey } from '../src/lib/health/envelope'
import type { StoredAthlete, StoredData, StoredLabEntry } from '../src/lib/store/localStore'
import { FakeServer, TRAINER, USER, device, type Row } from './syncServer'
import { Geraet, KernServer, person, storeOf, type Fehler } from './syncKern'
import { stubSession } from './helpers'

/**
 * Fremdprüfung: ein gelöschter Eintrag geht aus der Abschrift beim Trainer
 * (docs/sprint/FREMDPRUEFUNG-P0.md). Rennen mit einer neuen Freigabe, zwei
 * Trainer, Kontowechsel, Abbruch. Nur synthetische Daten, nachgestellter Server.
 */

const AT = '2026-12-01T08:00:00.000Z'
const ZWEITER = '99999999-9999-4999-8999-999999999999'
const ANDERER = '88888888-8888-4888-8888-888888888888'
type Health = StoredAthlete['health']
const lab = (id: string, value: number): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: AT, updatedAt: AT })
const start = (): StoredData => {
  const a = person('athlete-1', 'Ada')
  return storeOf({ ...a, profile: { ...a.profile, birthDate: '1998-04-02', onboardingCompletedAt: AT }, health: { ...grantConsent(a.health, 'lab', AT), labs: [lab('l1', 11), lab('l2', 22), lab('l3', 33)] } })
}
const now = () => new Date().toISOString()
const warte = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

let key: HealthKeys
let coach: { publicKeyB64: string; privateKey: CryptoKey }
test.beforeAll(async () => {
  key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))!
  coach = (await (await Geraet.neu(new KernServer(), start())).k.nebenwege.generateEnvelopeKeys())!
})
test.beforeEach(() => { test.setTimeout(170_000) })

const adresse = (input: string | { url: string }) => String(typeof input === 'string' ? input : input.url)
class MitTrainern extends KernServer {
  /** Vor jeder Anfrage; für Rennen. */
  vor: ((method: string, url: string) => Promise<void> | void) | null = null
  /** Nach jeder beantworteten Anfrage. */
  nach: (() => void) | null = null
  async request(user: string, input: string | { url: string }, init: RequestInit = {}) {
    await this.vor?.(init.method ?? 'GET', adresse(input))
    const answer = adresse(input).includes('envelope_public_of')
      ? new Response(JSON.stringify(coach.publicKeyB64), { headers: { 'content-type': 'application/json' } })
      : await super.request(user, input, init)
    this.nach?.()
    return answer
  }
}
const eigen = (g: Geraet) => {
  g.k.openTabFor(g.user)
  g.k.claimStore(g.user)
  return g
}
const health = (g: Geraet) => g.athlete('athlete-1')!.health
const change = (g: Geraet, fn: (h: Health) => Health) => {
  const before = health(g)
  g.edit('athlete-1', (a) => ({ health: changeHealth(a.health, fn, now()) }))
  g.k.nebenwege.noteHealthChange('athlete-1', before, health(g))
}
const remove = (g: Geraet, ...ids: string[]) => change(g, (h) => ({ ...h, labs: h.labs.filter((l) => !ids.includes(l.id)) }))
const give = (g: Geraet, to = TRAINER, h = health(g)) => g.k.nebenwege.shareCategory('athlete-1', 'lab', h, to)
const look = (g: Geraet) => g.k.nebenwege.retractShares(() => g.data)
const sync = async (g: Geraet) => expect((await g.syncHealth(key)).ok).toBe(true)
const wieder = async (g: Geraet) => {
  const again = await g.neuGeladen()
  again.k.openTabFor(g.user)
  return again
}
/** Was dieser Trainer liest. `null`: keine Freigabe. */
async function liest(server: FakeServer, wer = TRAINER, owner = USER) {
  const row = server.shares.find((s) => s.owner_id === owner && s.coach_id === wer)
  if (!row) return null
  const p = (await openPayload((await openSealedKey(coach.privateKey, String(row.envelope)))!, String(row.payload))) as { takenAt: string; entries: StoredLabEntry[] }
  return { takenAt: p.takenAt, entries: p.entries.map((e) => `${e.id}=${e.value}`).sort() }
}
async function geteilt(...trainer: string[]) {
  const server = new MitTrainern()
  const a = eigen(await Geraet.neu(server, start()))
  await sync(a)
  for (const t of trainer) expect(await give(a, t)).toEqual({ ok: true })
  return { server, a, was: await Promise.all(trainer.map((t) => liest(server, t))) }
}
const zufall = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

test('S1 «Auffrischen» ist unterwegs, da wird der Eintrag gelöscht: er bleibt nicht beim Trainer, solange die App offen ist', async () => {
  const { server, a } = await geteilt(TRAINER)
  let los = () => {}
  let da = () => {}
  const angekommen = new Promise<void>((r) => { da = r })
  const frei = new Promise<void>((r) => { los = r })
  server.vor = (method, url) => {
    if (method !== 'POST' || !url.includes('health_shares')) return
    da()
    return frei
  }
  const unterwegs = give(a)
  await angekommen
  remove(a, 'l1')
  // Der Bildschirm sieht nach, sobald sich am Bestand etwas ändert, und danach nicht mehr von selbst.
  const gesehen = await look(a)
  los()
  await unterwegs
  // Meldete der Durchgang «erledigt», kommt bis zum nächsten Start keiner mehr (useShareRetraction).
  if (!gesehen) await look(a)
  const sofort = (await liest(server))?.entries
  server.vor = null
  await look(await wieder(a))
  expect((await liest(server))?.entries ?? [], 'nach dem nächsten Start').not.toContain('l1=11')
  expect(sofort ?? [], 'solange die App offen ist').not.toContain('l1=11')
})

test('S2 Kürzen und eine neue Freigabe zugleich, 40 zufällige Abfolgen: Gelöschtes ist weg, die Freigabe steht, nichts bleibt vorgemerkt', async () => {
  for (let lauf = 1; lauf <= 40; lauf++) {
    const r = zufall(lauf)
    const { server, a } = await geteilt(TRAINER)
    remove(a, 'l1')
    server.vor = () => warte(r() * 12)
    const [, neu] = await Promise.all([look(a), warte(r() * 40).then(() => give(a))])
    server.vor = null
    expect(await look(a), `Lauf ${lauf}`).toBe(true)
    expect(neu, `Lauf ${lauf}`).toEqual({ ok: true })
    expect((await liest(server))?.entries, `Lauf ${lauf}`).toEqual(['l2=22', 'l3=33'])
    expect(a.k.nebenwege.endedShares(), `Lauf ${lauf}`).toEqual([])
  }
})

for (const was of ['lost', 'stopAfter', 'offline', 500] as Fehler[]) {
  test(`S3 zwei Trainer, Abbruch an jeder Anfrage (${was}): nach dem nächsten Start sind beide gekürzt, mit altem Datum`, async () => {
    const probe = await geteilt(TRAINER, ZWEITER)
    remove(probe.a, 'l1')
    probe.a.n = 0
    probe.a.plan = () => undefined
    await look(probe.a)
    const anfragen = probe.a.n
    expect(anfragen).toBeGreaterThan(8)
    for (let n = 0; n < anfragen; n++) {
      const { server, a, was: vorher } = await geteilt(TRAINER, ZWEITER)
      remove(a, 'l1')
      a.n = 0
      a.plan = (i) => (i === n ? was : undefined)
      // Der nächste Start kommt, wenn der abgebrochene Durchgang zu Ende ist, bei «stopAfter» steht er dann still. Vorher
      // liefen zwei zugleich; das prüft der nächste Fall.
      const beantwortet = new Promise<void>((r) => { server.nach = () => { if (a.n > n) r() } })
      await (was === 'stopAfter' ? Promise.race([look(a), beantwortet]) : look(a))
      a.plan = null
      const b = await wieder(a)
      expect(await look(b), `Anfrage ${n + 1}`).toBe(true)
      for (const [i, t] of [TRAINER, ZWEITER].entries()) expect(await liest(server, t), `Anfrage ${n + 1}, Trainer ${i + 1}`).toEqual({ takenAt: vorher[i]!.takenAt, entries: ['l2=22', 'l3=33'] })
      expect(b.k.nebenwege.endedShares()).toEqual([])
    }
  })
}

for (const was of ['lost', 'offline', 500] as Fehler[]) {
  test(`S3 der nächste Start beginnt, während der abgebrochene Durchgang noch arbeitet (${was}): «erledigt» stimmt, und was offen blieb, holt der nächste nach`, async () => {
    let offen = 0
    for (let n = 0; n < 24; n++) {
      const { server, a, was: vorher } = await geteilt(TRAINER, ZWEITER)
      const gekuerzt = async (wann: string) => {
        for (const [i, t] of [TRAINER, ZWEITER].entries()) expect(await liest(server, t), `Abbruch ${n + 1}, ${wann}, Trainer ${i + 1}`).toEqual({ takenAt: vorher[i]!.takenAt, entries: ['l2=22', 'l3=33'] })
      }
      remove(a, 'l1')
      server.vor = () => warte(3)
      a.n = 0
      a.plan = (i) => (i === n ? was : undefined)
      const alter = look(a)
      await warte((n * 5) % 40)
      const b = await wieder(a)
      if (await look(b)) await gekuerzt('erledigt gemeldet')
      else offen++
      await alter
      expect(await look(b), `Abbruch ${n + 1}, zweiter Durchgang`).toBe(true)
      await gekuerzt('am Ende')
      expect(b.k.nebenwege.endedShares(), `Abbruch ${n + 1}`).toEqual([])
    }
    // Sonst liefen die beiden nie ineinander, und der Fall prüfte nichts.
    expect(offen).toBeGreaterThan(0)
  })
}

test('S4 zwei Geräte löschen zugleich Verschiedenes, zwei Trainer, 30 zufällige Abfolgen: beides ist bei beiden weg', async () => {
  for (let lauf = 1; lauf <= 30; lauf++) {
    const r = zufall(lauf)
    const { server, a } = await geteilt(TRAINER, ZWEITER)
    const b = eigen(await Geraet.neu(server, storeOf(person('athlete-1', 'Ada'))))
    await sync(b)
    remove(a, 'l1')
    remove(b, 'l2')
    server.vor = () => warte(r() * 10)
    await Promise.all([look(a), look(b)])
    server.vor = null
    for (const g of [a, b]) expect(await look(g), `Lauf ${lauf}`).toBe(true)
    for (const t of [TRAINER, ZWEITER]) expect((await liest(server, t))?.entries, `Lauf ${lauf}`).toEqual(['l3=33'])
  }
})

test('S5 Kontowechsel an jeder Stelle des Kürzens: am anderen Konto ändert sich nichts, und das erste holt es nach', async () => {
  const probe = await geteilt(TRAINER)
  remove(probe.a, 'l1')
  probe.a.n = 0
  probe.a.plan = () => undefined
  await look(probe.a)
  const anfragen = probe.a.n
  expect(anfragen).toBeGreaterThan(5)
  for (let n = 0; n < anfragen; n++) {
    const { server, a, was } = await geteilt(TRAINER)
    // Das andere Konto hat eine Person derselben Kennung und eine Freigabe derselben Art.
    const fremd = eigen(await Geraet.neu(server, start(), ANDERER))
    await sync(fremd)
    expect(await give(fremd)).toEqual({ ok: true })
    remove(a, 'l1')
    const vorher = JSON.stringify([server.shares, server.health].map((t) => t.filter((x) => x.owner_id === ANDERER)))
    const danach: string[] = []
    a.n = 0
    a.plan = (i, method, url) => {
      if (i === n) a.speicher.setItem('kydon.auth', JSON.stringify(stubSession(undefined, ANDERER)))
      if (i > n && method !== 'GET' && !url.includes('/rpc/')) danach.push(`${method} ${new URL(url).pathname}`)
      return undefined
    }
    await look(a)
    a.plan = null
    expect(danach, `Anfrage ${n + 1}: nach dem Wechsel geschrieben`).toEqual([])
    // Das andere Konto arbeitet an diesem Gerät weiter.
    const b = await Geraet.neu(server, null, ANDERER, a)
    b.k.openTabFor(ANDERER)
    await look(b)
    expect(b.k.nebenwege.endedShares(), 'kein Hinweis beim falschen Menschen').toEqual([])
    expect(JSON.stringify([server.shares, server.health].map((t) => t.filter((x) => x.owner_id === ANDERER))), `Anfrage ${n + 1}`).toBe(vorher)
    const zurueck = await Geraet.neu(server, null, USER, a)
    zurueck.k.openTabFor(USER)
    zurueck.fenster.__schluessel = key
    expect(await look(zurueck), `Anfrage ${n + 1}`).toBe(true)
    expect(await liest(server), `Anfrage ${n + 1}`).toEqual({ takenAt: was[0]!.takenAt, entries: ['l2=22', 'l3=33'] })
  }
})

test('S6 das Kürzen scheitert dreimal am Server, dann geht es: die Freigabe wird gekürzt und nicht beendet', async () => {
  const { server, a, was } = await geteilt(TRAINER)
  remove(a, 'l1')
  a.plan = (_, method, url) => (method === 'PATCH' && url.includes('health_shares') ? 500 : undefined)
  for (let i = 1; i <= 3; i++) console.log(`S6 Versuch ${i}: erledigt ${await look(a)}, Freigaben ${server.shares.length}`)
  a.plan = null
  expect(await look(a)).toBe(true)
  console.log(`S6 Hinweis: ${JSON.stringify(a.k.nebenwege.endedShares().map((e) => e.why ?? 'unklar'))}`)
  expect(await liest(server)).toEqual({ takenAt: was[0]!.takenAt, entries: ['l2=22', 'l3=33'] })
})

test('S10 «Auffrischen» scheitert zweimal, danach wird ein Eintrag gelöscht: die laufende Freigabe wird gekürzt und nicht beendet', async () => {
  const { server, a, was } = await geteilt(TRAINER)
  a.plan = (_, method, url) => (method === 'POST' && url.includes('health_shares') ? 500 : undefined)
  for (let i = 0; i < 2; i++) expect((await give(a)).ok).toBe(false)
  a.plan = null
  expect(await liest(server), 'die alte läuft weiter').toEqual(was[0])
  remove(a, 'l1')
  expect(await look(a)).toBe(true)
  expect(await liest(server)).toEqual({ takenAt: was[0]!.takenAt, entries: ['l2=22', 'l3=33'] })
})

test('S7 ein Eintrag geändert, der daneben gelöscht: die alte Fassung geht mit, die neue nicht hinaus, und die App weiss, dass etwas fehlt', async () => {
  const { server, a } = await geteilt(TRAINER)
  change(a, (h) => ({ ...h, labs: h.labs.map((l) => (l.id === 'l2' ? { ...l, value: 99, updatedAt: now() } : l)) }))
  remove(a, 'l1')
  expect(await look(a)).toBe(true)
  expect((await liest(server))?.entries).toEqual(['l3=33'])
  const memory = JSON.parse([...Array(a.speicher.length).keys()].map((i) => a.speicher.key(i)!).filter((k) => k.startsWith('kydon.health.memory')).map((k) => a.speicher.getItem(k)!)[0]) as Record<string, { shares: { n: number }[] }>
  const note = memory['athlete-1'].shares.sort((x, y) => y.n - x.n)[0] as Parameters<typeof differs>[0]
  expect(differs(note, sharePayload(health(a), 'lab', '').entries), '«seitdem geändert»').toBe(true)
  expect(await give(a)).toEqual({ ok: true })
  expect((await liest(server))?.entries).toEqual(['l2=99', 'l3=33'])
})

test('S8 eine Freigabe von vorher, gelöscht auf einem Gerät mit nachgehender Uhr, das nicht mehr dazu kam: das nächste Gerät beendet sie', async () => {
  const { server, a } = await geteilt()
  const b = eigen(await Geraet.neu(server, storeOf(person('athlete-1', 'Ada'))))
  await sync(b)
  server.shares = [{ owner_id: USER, coach_id: TRAINER, athlete_id: 'athlete-1', category: 'lab', envelope: 'alt', payload: 'v1.x', updated_at: now() } as Row]
  await warte(5)
  // Eine Stunde zu früh: so stünde die Löschmarke da, ginge die Uhr von A nach.
  remove(a, 'l1')
  a.edit('athlete-1', (x) => ({ deletions: x.deletions.map((m) => ({ ...m, at: new Date(Date.parse(m.at) - 3_600_000).toISOString() })) }))
  await sync(a)
  await sync(b)
  expect(health(b).labs.map((l) => l.id), 'B kennt die Löschung').not.toContain('l1')
  await look(b)
  expect(server.shares, 'die Abschrift enthält den gelöschten Eintrag').toEqual([])
})

test('S9 der Hinweis steht bei der Person, die er meint, und nur bei ihrem Konto', async ({ browser }) => {
  const server = new FakeServer()
  const store = start()
  store.role = 'coach'
  const bea = structuredClone(store.athletes[0])
  store.athletes.push({ ...bea, id: 'b2', name: 'Bea', isSelf: false })
  const { page } = await device(browser, server, store)
  await page.route(/\/rest\/v1\/rpc\/my_coaches/, (route) => route.fulfill({ json: [{ coach_id: TRAINER, display_name: 'Trainer', has_envelope: true }] }))
  const vermerk = (konto: string, liste: unknown[]) => page.evaluate(([k, l]) => localStorage.setItem(`kydon.health.ended.v1:${k}`, l), [konto, JSON.stringify(liste)] as const)
  await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('health-share')).toBeVisible({ timeout: 20_000 })
  const hinweis = page.getByTestId('share-ended-lab')
  await vermerk(ANDERER, [{ athleteId: 'athlete-1', category: 'lab', coachId: TRAINER, why: 'entry' }])
  await vermerk(USER, [{ athleteId: 'b2', category: 'lab', coachId: TRAINER, why: 'entry' }])
  await page.reload()
  await expect(page.getByTestId('health-share')).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(1_500)
  await expect(hinweis, 'Ada ist gewählt; gemeint ist Bea, und ein anderes Konto').toHaveCount(0)
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    localStorage.setItem('kydon.data.v1', JSON.stringify({ ...d, activeAthleteId: 'b2' }))
  })
  await page.reload()
  await expect(hinweis).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(1_500)
  console.log(`S9 Text: ${(await hinweis.innerText()).replace(/\n+/g, ' | ')}`)
  await hinweis.getByRole('button').click()
  await expect(hinweis).toHaveCount(0)
})
