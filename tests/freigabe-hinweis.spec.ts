import { expect, test, type Browser, type Page, type Route } from '@playwright/test'
import { grantConsent } from '../src/domain/health'
import type { StoredData } from '../src/lib/store/localStore'
import { person, storeOf } from './syncKern'
import { FakeServer, TRAINER, USER, device } from './syncServer'

/**
 * Hat die App eine Freigabe von sich aus beendet, steht der Hinweis da, bis der
 * Mensch ihn gesehen hat: auch ohne Netz und auch, wenn der Gesundheitsbereich
 * zu ist. «Trainerkonto ohne Namen» sagt er nur, wenn die Antwort da ist und
 * keiner darin steht. Am echten Stack: `tests/real/freigabe-hinweis.real.ts`.
 *
 * Gegen den nachgestellten Server; nur synthetische Daten.
 */
test.beforeEach(() => { test.setTimeout(90_000) })

const AT = '2026-12-01T08:00:00.000Z'
const MINE = `kydon.health.ended.v1:${USER}`
const COACHES = /\/rest\/v1\/rpc\/my_coaches/
const billing = (paid: boolean) => ({ 'kydon.billing.mode': 'on', 'kydon.billing.v1': JSON.stringify({ entitlements: paid ? [{ product: 'athlete_elite', status: 'active', currentPeriodEnd: null }] : [], coachGrant: false, checkedAt: null }) })

function start(birthDate: string | null = '1998-04-02'): StoredData {
  const a = person('athlete-1', 'Ada')
  return storeOf({ ...a, profile: { ...a.profile, birthDate, onboardingCompletedAt: AT }, health: grantConsent(a.health, 'lab', AT) })
}

/** Der Vermerk liegt schon auf dem Gerät; dass die Freigabe endet, prüft `zusage.spec.ts`. */
async function open(browser: Browser, { store = start(), paid = true, coaches = (r: Route) => r.fulfill({ json: [{ coach_id: TRAINER, display_name: 'Trainer', has_envelope: true }] }) }: { store?: StoredData; paid?: boolean; coaches?: (r: Route) => Promise<void> } = {}) {
  const { page } = await device(browser, new FakeServer(), store, { ...billing(paid), [MINE]: JSON.stringify([{ athleteId: 'athlete-1', category: 'lab', coachId: TRAINER }]) })
  await page.route(/\/rest\/v1\/entitlements/, (r) => r.fulfill({ json: paid ? [{ product: 'athlete_elite', status: 'active', current_period_end: null }] : [] }))
  await page.route(COACHES, coaches)
  await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  return page
}
const note = (page: Page) => page.getByTestId('share-ended-lab')
const NAMELESS = 'Trainerkonto ohne Namen'

test('H1 ohne Netz neu geladen: der Hinweis steht noch da und lässt sich wegnehmen; mit Netz kommt der Name', async ({ browser }) => {
  const page = await open(browser)
  await expect(note(page)).toContainText('Laborwerte an Trainer: Die App hat diese Freigabe zurückgezogen')
  const net = /supabase\.co\//
  await page.route(net, (r) => r.abort('internetdisconnected'))
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('consent-lab')).toBeVisible({ timeout: 20_000 })
  await expect(note(page)).toContainText('Laborwerte an ein Trainerkonto: Die App hat diese Freigabe zurückgezogen')
  await page.waitForTimeout(2_000)
  await expect(note(page)).toBeVisible()

  await page.unroute(net)
  await page.evaluate(() => { dispatchEvent(new Event('online')) })
  await expect(note(page)).toContainText('Laborwerte an Trainer:')
  await page.route(net, (r) => r.abort('internetdisconnected'))
  await page.reload({ waitUntil: 'domcontentloaded' })
  await note(page).getByRole('button').click()
  await expect(note(page)).toHaveCount(0)
  expect(await page.evaluate((k) => localStorage.getItem(k), MINE)).toBeNull()
})

test('H2 der Name ist noch unterwegs: «ein Trainerkonto», dann steht er da', async ({ browser }) => {
  let free = () => {}
  const wait = new Promise<void>((r) => { free = r })
  const page = await open(browser, { coaches: async (r) => { await wait; await r.fulfill({ json: [{ coach_id: TRAINER, display_name: 'Trainer', has_envelope: true }] }) } })
  await expect(note(page)).toContainText('Laborwerte an ein Trainerkonto:')
  free()
  await expect(note(page)).toContainText('Laborwerte an Trainer:')
  expect(await page.evaluate((k) => localStorage.getItem(k), MINE), 'der Name wird nicht dazu gespeichert').not.toContain('Trainer"')
})

test('H2 die Antwort ist da und nennt keinen Namen: erst dann «ohne Namen»', async ({ browser }) => {
  const page = await open(browser, { coaches: (r) => r.fulfill({ json: [{ coach_id: TRAINER, display_name: null, has_envelope: true }] }) })
  await expect(note(page)).toContainText(NAMELESS)
})

test('H2 die Antwort scheitert oder kennt ihn nicht mehr: kein «ohne Namen», und nicht «kein Trainerkonto verknüpft»', async ({ browser }) => {
  let fail = true
  const page = await open(browser, { coaches: (r) => (fail ? r.fulfill({ status: 500, json: { message: 'nein' } }) : r.fulfill({ json: [] })) })
  await expect(note(page)).toContainText('an ein Trainerkonto:')
  await page.waitForTimeout(2_000)
  await expect(page.getByTestId('share-no-coach')).toHaveCount(0)
  fail = false
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(note(page)).toContainText('an ein Trainerkonto:')
  await expect(page.getByTestId('health-share')).not.toContainText(NAMELESS)
})

for (const why of ['Alter', 'Stufe'] as const) {
  test(`H3 der Bereich ist zu (${why}): der Hinweis steht bei den eigenen Angaben und lädt nicht zum Freigeben ein`, async ({ browser }) => {
    const page = await open(browser, why === 'Alter' ? { store: start('2014-05-01') } : { paid: false })
    await expect(page.getByTestId('health-own')).toBeVisible({ timeout: 20_000 })
    await expect(note(page)).toContainText('Laborwerte an Trainer: Die App hat diese Freigabe zurückgezogen')
    await expect(note(page)).not.toContainText('neu freigeben')
    await note(page).getByRole('button').click()
    await expect(page.getByTestId('health-share')).toHaveCount(0)
  })
}

test('H4 nicht belegt, wer sie beendet hat: der Hinweis sagt nur, dass sie nicht mehr läuft', async ({ browser }) => {
  const page = await open(browser)
  await page.evaluate(([k, c]) => localStorage.setItem(k, JSON.stringify([{ athleteId: 'athlete-1', category: 'lab', coachId: c, unsure: true }])), [MINE, TRAINER])
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(note(page)).toContainText('Laborwerte an Trainer: Diese Freigabe läuft nicht mehr.')
  await expect(note(page)).not.toContainText('Die App hat')
  await note(page).getByRole('button').click()
  await expect(note(page)).toHaveCount(0)
})
