import { expect, test, type Page } from '@playwright/test'
import { grantConsent, withdrawConsent } from '../src/domain/health'
import type { HealthCategory } from '../src/lib/store/schema'
import type { StoredData, StoredLabEntry } from '../src/lib/store/localStore'
import { TRAINER, FakeServer, USER, device, syncRun, type Row } from './syncServer'
import { Geraet, KernServer, person, storeOf } from './syncKern'

/**
 * Freigabe an den Trainer nach einem Widerruf (`lib/supabase/shareRetraction.ts`):
 * sie geht mit, auch wenn das Netz fehlte, und trifft nur, was sie treffen soll.
 *
 * Gegen den nachgestellten Server; nur synthetische Daten.
 */

const AT = '2026-12-01T08:00:00.000Z'
const lab = (id: string): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: AT, updatedAt: AT })
const share = (category: HealthCategory, extra: Row = {}): Row => ({ owner_id: USER, coach_id: TRAINER, athlete_id: 'athlete-1', category, envelope: 'x', payload: 'v1.x', updated_at: '2026-12-02T08:00:00.000Z', ...extra })
const start = (): StoredData => {
  const a = person('athlete-1', 'Ada')
  a.profile = { ...a.profile, birthDate: '1998-04-02', onboardingCompletedAt: AT }
  return storeOf({ ...a, health: { ...grantConsent(grantConsent(a.health, 'lab', AT), 'symptoms', AT), labs: [lab('l1')] } })
}
const now = () => new Date().toISOString()
const left = (server: FakeServer) => server.shares.map((s) => `${s.owner_id === USER ? 'A' : 'B'} ${s.athlete_id} ${s.category}`).sort()

async function mitFreigaben() {
  const server = new KernServer()
  server.shares = [share('lab'), share('lab', { coach_id: 'zweiter' }), share('symptoms'), share('lab', { athlete_id: 'b2' }), share('lab', { owner_id: TRAINER, coach_id: USER })]
  const a = await Geraet.neu(server, start())
  a.k.openTabFor(USER)
  a.k.claimStore(USER)
  return { server, a }
}
/** Wie der Knopf im Gesundheitsprofil. */
const withdraw = (g: Geraet) => {
  g.edit('athlete-1', (a) => ({ health: { ...withdrawConsent(a.health, 'lab', now()), updatedAt: now() } }))
  g.k.nebenwege.noteRetraction('athlete-1', 'lab')
}
const retract = (g: Geraet) => g.k.nebenwege.retractShares(() => g.data)
const OHNE_LAB = ['A athlete-1 symptoms', 'A b2 lab', 'B athlete-1 lab']

test('der Widerruf nimmt die Freigabe an jeden Trainer mit, und nur diese Kategorie dieser Person', async () => {
  const { server, a } = await mitFreigaben()
  withdraw(a)
  expect(await retract(a)).toBe(true)
  expect(left(server)).toEqual(OHNE_LAB)
  expect(a.k.nebenwege.retractionPending('athlete-1', 'lab')).toBe(false)
})

test('ohne Netz vorgemerkt: unter einem anderen Konto geschieht nichts, danach wird er nachgeholt', async () => {
  const { server, a } = await mitFreigaben()
  withdraw(a)
  a.plan = () => 'offline'
  expect(await retract(a)).toBe(false)
  a.plan = null
  expect(server.shares.length).toBe(5)

  const b = await Geraet.neu(server, null, TRAINER, a)
  b.k.openTabFor(TRAINER)
  await retract(b)
  // B beginnt seinen eigenen Bestand: As Bestand ist nicht mehr auf dem Gerät, die Vormerkung schon.
  b.k.releaseStore([])
  b.speicher.setItem('kydon.data.v1', JSON.stringify(start()))
  b.k.claimStore(TRAINER)
  await retract(b)
  expect(server.shares.length, 'B hat nichts widerrufen').toBe(5)

  const again = await Geraet.neu(server, null, USER, a)
  again.k.openTabFor(USER)
  expect(await retract(again)).toBe(true)
  expect(left(server)).toEqual(OHNE_LAB)
})

for (const what of ['lost', 500] as const) {
  test(`Fehler an irgendeiner Anfrage (${what}): der nächste Versuch holt es nach`, async () => {
    const probe = await mitFreigaben()
    withdraw(probe.a)
    probe.a.n = 0
    await retract(probe.a)
    for (let n = 0; n < probe.a.n; n++) {
      const { server, a } = await mitFreigaben()
      withdraw(a)
      a.n = 0
      a.plan = (i) => (i === n ? what : undefined)
      await retract(a)
      a.plan = null
      const again = await a.neuGeladen()
      again.k.openTabFor(USER)
      expect(await retract(again), `Anfrage ${n + 1}`).toBe(true)
      expect(left(server), `Anfrage ${n + 1}`).toEqual(OHNE_LAB)
    }
  })
}

test('neu eingewilligt, bevor der Entzug ankam: freigeben geht erst danach, und die neue Freigabe bleibt', async () => {
  const { server, a } = await mitFreigaben()
  const paar = (await a.k.nebenwege.generateEnvelopeKeys())!
  const request = server.request.bind(server)
  server.request = (user, input, init) => (String(typeof input === 'string' ? input : input.url).includes('envelope_public_of') ? Promise.resolve(new Response(JSON.stringify(paar.publicKeyB64), { headers: { 'content-type': 'application/json' } })) : request(user, input, init))
  withdraw(a)
  a.edit('athlete-1', (x) => ({ health: { ...grantConsent(x.health, 'lab', now()), labs: [lab('l9')], updatedAt: now() } }))
  const give = () => a.k.nebenwege.shareCategory('athlete-1', 'lab', a.athlete('athlete-1')!.health, TRAINER)
  expect((await give()).ok).toBe(false)
  expect(await retract(a)).toBe(true)
  expect(left(server)).toEqual(OHNE_LAB)
  await new Promise((r) => setTimeout(r, 5))
  expect((await give()).ok).toBe(true)
  expect(await retract(a)).toBe(true)
  const again = await a.neuGeladen()
  again.k.openTabFor(USER)
  expect(await retract(again)).toBe(true)
  expect(left(server)).toEqual(['A athlete-1 lab', ...OHNE_LAB])
})

test('auf einem anderen Gerät widerrufen: dieses zieht zurück, sobald es davon weiss, aber nicht vor fremdem Bestand', async () => {
  const { server, a } = await mitFreigaben()
  // Der Stand, wie der Abgleich ihn bringt: widerrufen, ohne Vormerkung auf diesem Gerät.
  a.edit('athlete-1', (x) => ({ health: { ...withdrawConsent(x.health, 'lab', now()), updatedAt: now() } }))
  server.shares.push(share('lab', { owner_id: TRAINER, coach_id: 'dritter' }))
  const b = await Geraet.neu(server, null, TRAINER, a)
  b.k.openTabFor(TRAINER)
  await retract(b)
  expect(server.shares.length, 'der Bestand von A sagt nichts über die Freigaben von B').toBe(6)
  const again = await Geraet.neu(server, null, USER, a)
  again.k.openTabFor(USER)
  expect(await retract(again)).toBe(true)
  expect(left(server)).toEqual([...OHNE_LAB, 'B athlete-1 lab'])
})

test('wird die Freigabe zwischen Nachsehen und Entzug erneuert, trifft er die neue nicht', async () => {
  const { server, a } = await mitFreigaben()
  a.edit('athlete-1', (x) => ({ health: { ...withdrawConsent(x.health, 'lab', now()), updatedAt: now() } }))
  const request = server.request.bind(server)
  server.request = async (user, input, init) => {
    if (init?.method === 'DELETE') for (const s of server.shares) if (s.owner_id === USER) server.stamp(s)
    return request(user, input, init)
  }
  await retract(a)
  expect(server.shares.length).toBe(5)
})

test('eine gelöschte Person hat keine Freigaben mehr, eine zurückgeholte behält ihre', async () => {
  const { server, a } = await mitFreigaben()
  server.shares.push(share('meds', { athlete_id: 'c3' }))
  a.act((d) => ({ ...d, athletes: [...d.athletes, person('b2', 'Bea'), person('c3', 'Cem')] }))
  a.removeAthlete('b2')
  a.removeAthlete('c3')
  a.act((d) => ({ ...d, athletes: [...d.athletes, person('c3', 'Cem')], deletions: d.deletions.map((m) => (m.id === 'c3' ? { ...m, gone: false } : m)) }))
  expect(await retract(a)).toBe(true)
  expect(left(server)).toEqual(['A athlete-1 lab', 'A athlete-1 lab', 'A athlete-1 symptoms', 'A c3 meds', 'B athlete-1 lab'])
})

test('die Zyklusphase am Laborbefund geht mit der Freigabe der Laborwerte nicht mit', async () => {
  const { a } = await mitFreigaben()
  const health = a.athlete('athlete-1')!.health
  const { entries } = a.k.sharePayload({ ...health, labs: [{ ...lab('l1'), cyclePhase: 'luteal' }] }, 'lab', AT)
  expect(entries).toEqual([lab('l1')])
})

// --- In der App -----------------------------------------------------------------

async function inTheApp(page: Page) {
  await page.route(/\/rest\/v1\/rpc\/my_coaches/, (route) => route.fulfill({ json: [{ coach_id: TRAINER, display_name: 'Trainer', has_envelope: true }] }))
  await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
}

test('ohne Netz widerrufen: die Freigabe geht, sobald das Netz zurück ist', async ({ browser }) => {
  const server = new FakeServer()
  server.shares = [share('lab'), share('symptoms')]
  const { page } = await device(browser, server, start())
  let offline = false
  await page.route(/\/rest\/v1\/health_shares/, (route) => (offline ? route.abort() : route.fallback()))
  await inTheApp(page)
  offline = true
  await page.getByRole('button', { name: 'Widerrufen', exact: true }).first().click()
  await page.getByRole('button', { name: 'Widerrufen und löschen' }).click()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].health.labs.length)).toBe(0)
  await page.waitForTimeout(1_500)
  expect(server.shares.length).toBe(2)
  offline = false
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect.poll(() => server.shares.map((s) => s.category)).toEqual(['symptoms'])
})

test('das Zurückziehen wird nachgeladen: kommt es beim Start nicht an, geht die Freigabe, sobald die App wieder vorn ist', async ({ browser }) => {
  const server = new FakeServer()
  server.shares = [share('lab'), share('symptoms')]
  const store = start()
  const { context, page } = await device(browser, server, { ...store, athletes: store.athletes.map((a) => ({ ...a, health: withdrawConsent(a.health, 'lab', '2026-12-03T08:00:00.000Z') })) })
  let missing = true
  let asked = 0
  await context.route(/\/assets\/shareRetraction-[^/]+\.js/, (route) => {
    asked++
    return missing ? route.abort() : route.fallback()
  })
  await syncRun(page)
  await expect.poll(() => asked).toBeGreaterThan(0)
  await page.waitForTimeout(1_500)
  expect(server.shares.length).toBe(2)
  missing = false
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect.poll(() => server.shares.map((s) => s.category)).toEqual(['symptoms'])
})

test('ohne Phrase und ohne Verbindung zum Trainer: eine laufende Freigabe steht da und lässt sich zurückziehen', async ({ browser }) => {
  const server = new FakeServer()
  server.shares = [share('lab', { coach_id: 'nicht-mehr-verbunden' }), share('meds')]
  const { page } = await device(browser, server, start())
  await inTheApp(page)
  await expect(page.getByTestId('share-row-lab')).toBeVisible()
  await expect(page.getByTestId('share-row-meds'), 'ohne Einwilligung').toBeVisible()
  await expect(page.getByTestId('share-row-symptoms'), 'nicht freigegeben').toHaveCount(0)
  const row = page.getByTestId('share-row-meds')
  await expect(row.getByRole('button')).toHaveCount(1)
  await row.getByRole('button').click()
  await row.getByRole('alert').getByRole('button').first().click()
  await expect.poll(() => server.shares.map((s) => s.category)).toEqual(['lab'])
  await expect(row).toHaveCount(0)
})
