import { expect, test, type Browser, type Page } from '@playwright/test'
import { emptyAthlete, emptyData } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'
import { nextSeat, type Seat } from '../src/routes/screenKey'
import { AT, FakeServer, blankStore, device, syncRun, storeOf } from './syncServer'

/**
 * Neues Gerät: Jemand trägt schon etwas ein, dann kommt der Bestand vom Konto an.
 * Weicht dabei nur der leere Platzhalter, bleibt der Bildschirm samt Eingabe
 * stehen. Kam eine Person an, gilt die Eingabe ihr; kamen mehrere, erst nach
 * «Weiter» der gewählten. Bei einem echten Personenwechsel beginnt er neu.
 *
 * Gegen den gefälschten Server aus `syncServer.ts`. Nur synthetische Daten.
 */
test.beforeEach(() => { test.setTimeout(120_000) })

const person = (id: string, name: string): StoredAthlete => {
  const a = emptyAthlete(id)
  return { ...a, name, isSelf: false, createdAt: AT, profile: { ...a.profile, sex: 'female', birthDate: '1998-04-02', onboardingCompletedAt: AT }, consent: { grantedAt: AT, grantedBy: name, forMinor: false, withdrawnAt: null } }
}
const [ada, bea] = [person('ada', 'Ada'), person('bea', 'Bea')]
const ids = async (page: Page) => (await storeOf(page)).athletes.map((a) => a.id)
const scores = async (page: Page) => Object.fromEntries((await storeOf(page)).athletes.map((a) => [a.id, a.results.map((r) => r.score)]))
const active = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.workout.active.v1') ?? 'null') as { athleteId?: string } | null)
const field = (page: Page) => page.getByLabel(/^Distanz/)
const save = (page: Page) => page.getByRole('button', { name: 'Ergebnis speichern' })
const chosen = (page: Page) => page.locator('header button[aria-haspopup=listbox]')
async function choose(page: Page, name: string) {
  await chosen(page).click()
  await page.getByTestId('athlete-sheet').getByRole('option', { name: new RegExp(name) }).click()
  await expect(chosen(page)).toContainText(name)
}

/** Trainergerät ohne Bestand; auf dem Server liegen `people`. Sie kommen erst mit `arrive`. */
async function fresh(browser: Browser, path: string, people: StoredAthlete[], start: Partial<StoredData> = { role: 'coach' }) {
  const server = new FakeServer()
  await syncRun((await device(browser, server, { ...emptyData(), role: 'coach', athletes: people, activeAthleteId: people[0].id })).page)
  const { page } = await device(browser, server, { ...blankStore(), ...start })
  const holding = server.hold((m, url) => m === 'GET' && url.includes('athlete_documents'))
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  const arrive = async () => {
    await holding.reached
    holding.release()
    await expect.poll(() => ids(page), { timeout: 20_000 }).toEqual(people.map((p) => p.id))
    await page.waitForTimeout(1_000)
  }
  return { server, page, arrive }
}

test('eine Person kommt an: was getippt ist, wird bei ihr gespeichert', async ({ browser }) => {
  const { page, arrive } = await fresh(browser, '/tests/cooper_12min', [bea])
  await field(page).fill('2222')
  await arrive()
  await expect(field(page)).toHaveValue('2222')
  await save(page).click()
  await expect.poll(() => scores(page)).toEqual({ bea: [2222] })
})

test('zwei kommen an: der Wert steht noch da; wer gewählt ist, bekommt ihn erst nach «Weiter»', async ({ browser }) => {
  const { page, arrive } = await fresh(browser, '/tests/cooper_12min', [ada, bea])
  await field(page).fill('2222')
  await arrive()
  await expect(field(page)).toHaveValue('2222')
  await save(page).click()
  await expect(page.getByTestId('gone-refused')).toBeVisible()
  expect(await scores(page)).toEqual({ ada: [], bea: [] })
  await page.getByTestId('gone-next').click()
  await save(page).click()
  await expect.poll(() => scores(page)).toEqual({ ada: [2222], bea: [] })
})

test('neu geladen, bevor eine Person ankommt, und noch einmal danach: der Entwurf zieht mit ihr', async ({ browser }) => {
  const { page, arrive } = await fresh(browser, '/tests/cooper_12min', [bea])
  await field(page).fill('2222')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(field(page)).toHaveValue('2222')
  // Seit dem Neuladen hat niemand etwas angetippt: der Bildschirm beginnt neu und findet den Entwurf.
  await arrive()
  await expect(field(page)).toHaveValue('2222')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(field(page)).toHaveValue('2222')
  await save(page).click()
  await expect.poll(() => scores(page)).toEqual({ bea: [2222] })
})

test('neu geladen, dann kommen zwei an: der Entwurf bleibt sichtbar und gehört erst nach «Weiter» der gewählten Person', async ({ browser }) => {
  const { page, arrive } = await fresh(browser, '/tests/cooper_12min', [ada, bea])
  await field(page).fill('2222')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(field(page)).toHaveValue('2222')
  await arrive()
  await expect(field(page)).toHaveValue('2222')
  await save(page).click()
  await expect(page.getByTestId('gone-refused')).toBeVisible()
  expect(await scores(page)).toEqual({ ada: [], bea: [] })
  await page.getByTestId('gone-next').click()
  await save(page).click()
  await expect.poll(() => scores(page)).toEqual({ ada: [2222], bea: [] })
})

test('danach jemand anderen gewählt: der Bildschirm beginnt neu, der Wert steht nicht bei der anderen Person', async ({ browser }) => {
  const { page, arrive } = await fresh(browser, '/tests/cooper_12min', [ada, bea])
  await field(page).fill('2222')
  await arrive()
  await expect(field(page)).toHaveValue('2222')
  await choose(page, 'Bea')
  await expect(field(page)).toHaveValue('')
  await field(page).fill('2300')
  await choose(page, 'Ada')
  await expect(field(page)).toHaveValue('')
})

test('das freie Training ist zusammengestellt, eine Person kommt an: die Übung steht noch da', async ({ browser }) => {
  const { page, arrive } = await fresh(browser, '/plan/frei/neu', [bea])
  await page.getByTestId('free-search').fill('Kniebeuge')
  await page.getByTestId('free-add-EX_STR_BAR_001_KNIEBEUGE').click()
  await expect(page.getByTestId('free-build-start')).toBeEnabled()
  await arrive()
  await expect(page.getByTestId('free-build-start')).toBeEnabled()
  await page.getByTestId('free-build-start').click()
  await expect.poll(async () => (await active(page))?.athleteId).toBe('bea')
})

test('die Uhr läuft, zwei kommen an: sie läuft sichtbar weiter, auch nach einem Umweg; gespeichert wird sie nach «Weiter» für die gewählte Person', async ({ browser }) => {
  const { page, arrive } = await fresh(browser, '/plan/uhr', [ada, bea])
  await page.getByTestId('clock-preset-tabata').click()
  await page.getByTestId('clock-start').click()
  await expect(page.getByTestId('clock-run')).toBeVisible()
  await arrive()
  await expect(page.getByTestId('clock-run')).toBeVisible()
  await page.evaluate(() => { history.pushState(null, '', '/verlauf'); dispatchEvent(new PopStateEvent('popstate')) })
  await choose(page, 'Bea')
  await page.getByTestId('active-workout-back').click()
  await expect(page.getByTestId('clock-run')).toBeVisible()
  const finish = async () => {
    await page.getByTestId('clock-pause').click()
    await page.getByTestId('clock-finish').click()
    await page.getByTestId('finish-rpe-6').click()
    await page.getByTestId('finish-save').click()
  }
  await finish()
  const units = async () => Object.fromEntries((await storeOf(page)).athletes.map((a) => [a.id, a.diary.flatMap((d) => d.sessions).length]))
  await expect(page.getByTestId('gone-refused')).toBeAttached()
  expect(await units()).toEqual({ ada: 0, bea: 0 })
  expect(await active(page)).not.toBeNull()
  await page.getByTestId('finish-sheet').getByTestId('gone-next').click()
  await page.getByTestId('finish-save').click()
  await expect.poll(units).toEqual({ ada: 0, bea: 1 })
  expect(await active(page)).toBeNull()
})

test.describe('Rechenregel (routes/screenKey)', () => {
  const at = { pathname: '/tests/x', role: 'coach' as const, person: 'athlete-1', yielded: null, touched: false }
  const seat: Seat = { pathname: '/tests/x', person: 'athlete-1', key: 'athlete-1' }

  test('weicht der Platzhalter, bleibt nur der berührte Bildschirm stehen', () => {
    expect(nextSeat(null, at)).toEqual(seat)
    expect(nextSeat(seat, at)).toBe(seat)
    expect(nextSeat(seat, { ...at, person: 'bea', yielded: 'athlete-1', touched: true })).toEqual({ ...seat, person: 'bea' })
    expect(nextSeat(seat, { ...at, person: 'bea', yielded: 'athlete-1' }).key).toBe('bea')
  })
  test('ein echter Wechsel beginnt immer neu, auch danach', () => {
    expect(nextSeat(seat, { ...at, person: 'bea', touched: true }).key).toBe('bea')
    const kept = nextSeat(seat, { ...at, person: 'ada', yielded: 'athlete-1', touched: true })
    expect(nextSeat(kept, { ...at, person: 'bea', yielded: 'athlete-1', touched: true }).key).toBe('bea')
    expect(nextSeat({ ...kept, key: 'bea' }, { ...at, person: 'bea', yielded: 'athlete-1', touched: true }).key).not.toBe('bea')
  })
  test('auf einem anderen Bildschirm gilt wieder die Person selbst', () => {
    const kept = nextSeat(seat, { ...at, person: 'ada', yielded: 'athlete-1', touched: true })
    expect(nextSeat(kept, { ...at, pathname: '/tests/y', person: 'ada', yielded: 'athlete-1', touched: true })).toEqual({ pathname: '/tests/y', person: 'ada', key: 'ada' })
    expect(nextSeat(seat, { ...at, pathname: '/trainer', person: 'ada', touched: true }).key).toBe('mehrere')
  })
})
