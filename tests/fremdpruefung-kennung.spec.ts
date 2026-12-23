import { expect, test, type Browser, type Page } from '@playwright/test'
import { CURRENT_SCHEMA_VERSION, emptyAthlete, emptyData } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'
import { AT, FakeServer, USER, device, syncState } from './syncServer'

/**
 * Fremdprüfung der Behebung U1 (`9f021e4f`, Stand `e850eea8`): eigene Gegenbeispiele. Der Abgleich gibt «athlete-1»
 * eine neue Kennung, während auf Bildschirmen gearbeitet wird, die `neue-kennung.spec.ts` nicht prüft.
 * Gegen den nachgestellten Server; nur synthetische Daten. G1, G1b und G5 sind offene Befunde und schlagen dort fehl.
 */
test.beforeEach(() => { test.setTimeout(100_000) })

const person = (id: string, name: string): StoredAthlete => {
  const a = emptyAthlete(id)
  return { ...a, name, isSelf: false, createdAt: AT, profile: { ...a.profile, sex: 'female', birthDate: '1998-04-02', onboardingCompletedAt: AT }, consent: { grantedAt: AT, grantedBy: name, forMinor: false, withdrawnAt: null } }
}
const coach = (more: Partial<StoredData> = {}): StoredData => ({ ...emptyData(), role: 'coach', athletes: [person('athlete-1', 'Ada'), person('bea', 'Bea')], activeAthleteId: 'athlete-1', ...more })
const storeOf = (page: Page): Promise<StoredData> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))
const ada = async (page: Page) => (await storeOf(page)).athletes.find((a) => a.createdAt === '2026-12-01T10:00:00.000Z' && a.id !== 'bea')!

async function opened(browser: Browser, path: string, store = coach()) {
  const server = new FakeServer()
  server.documents.push({ owner_id: USER, athlete_id: 'athlete-1', schema_version: CURRENT_SCHEMA_VERSION, document: {}, device_id: 'fremd', deleted_at: '2026-11-01T10:00:00.000Z' } as never)
  const { page } = await device(browser, server, store)
  const holding = server.hold((m, url) => m === 'GET' && url.includes('athlete_documents'))
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  const rename = async () => {
    await holding.reached
    holding.release()
    await expect.poll(async () => (await syncState(page)).lastSyncedAt, { timeout: 40_000 }).not.toBeNull()
    const id = (await ada(page)).id
    expect(id, 'die neue Kennung').not.toBe('athlete-1')
    await page.waitForTimeout(1_000)
    return id
  }
  return { page, rename }
}
const notGone = (page: Page) => expect.soft(page.getByTestId('gone-person'), 'Hinweis «nicht mehr in deinem Bestand»').toHaveCount(0)

test('G1: Testtag wird geplant: Ada bleibt angekreuzt und steht genau einmal darin', async ({ browser }) => {
  const { page, rename } = await opened(browser, '/trainer/testtag')
  await page.getByRole('button', { name: 'Neuer Testtag' }).or(page.locator('main button').filter({ hasText: /Testtag/ })).first().click()
  const box = page.locator('main label').filter({ hasText: 'Ada' }).locator('input[type=checkbox]')
  await expect(box).toBeChecked()
  await page.getByTestId('testday-add-station').selectOption('grip_strength')
  const id = await rename()
  await expect.soft(box, 'Ada noch angekreuzt').toBeChecked()
  if (!(await box.isChecked())) await box.click()
  await page.getByRole('button', { name: /anlegen|erstellen|speichern/i }).last().click()
  await expect.poll(async () => (await storeOf(page)).testDays.length).toBe(1)
  expect.soft([...(await storeOf(page)).testDays[0].athleteIds].sort()).toEqual([id, 'bea'].sort())
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2_000)
  expect.soft((await storeOf(page)).testDays[0]?.athleteIds.length, 'nach dem Neuladen').toBe(2)
  await expect(page.locator('main')).toContainText(/Teilnehm\w*: 2/)
})

test('G1b: abgewählt heisst nicht dabei: was der Bildschirm zeigt, wird gespeichert', async ({ browser }) => {
  const { page, rename } = await opened(browser, '/trainer/testtag')
  await page.locator('main button').filter({ hasText: /Testtag/ }).first().click()
  const box = page.locator('main label').filter({ hasText: 'Ada' }).locator('input[type=checkbox]')
  await page.getByTestId('testday-add-station').selectOption('grip_strength')
  const id = await rename()
  const shown = await box.isChecked()
  await page.getByRole('button', { name: /anlegen|erstellen|speichern/i }).last().click()
  await expect.poll(async () => (await storeOf(page)).testDays.length).toBe(1)
  expect((await storeOf(page)).testDays[0].athleteIds.includes(id)).toBe(shown)
})

test('G2: Tagebuch: eine Einheit ist halb eingegeben, sie bleibt stehen und kommt bei Ada an', async ({ browser }) => {
  const { page, rename } = await opened(browser, '/tagebuch')
  await page.getByLabel('Schlaf', { exact: true }).fill('7.5')
  await page.getByRole('button', { name: 'Einheit hinzufügen' }).click()
  await page.getByRole('radio', { name: 'Anstrengung (RPE 1–10): 7' }).click()
  const id = await rename()
  await notGone(page)
  await page.getByRole('button', { name: 'Einheit eintragen' }).click()
  await expect.poll(async () => (await ada(page)).diary.map((d) => [d.sleepHours, d.sessions.length])).toEqual([[7.5, 1]])
  expect((await storeOf(page)).athletes.find((a) => a.id === 'bea')!.diary).toEqual([])
  expect((await ada(page)).id).toBe(id)
})

test('G3: Ada wird in demselben Augenblick umbenannt: sie gilt nicht als verschwunden', async ({ browser }) => {
  const { page, rename } = await opened(browser, '/tests/cooper_12min')
  await page.getByLabel(/^Distanz/).fill('3210')
  // Ein zweites Fenster ändert den Namen im Bestand, bevor der Abgleich weitergeht.
  const other = await page.context().newPage()
  await other.goto('/datenschutz', { waitUntil: 'domcontentloaded' })
  await other.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    s.athletes = s.athletes.map((a: { id: string }) => (a.id === 'athlete-1' ? { ...a, name: 'Ada Neu' } : a))
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  })
  await other.close()
  await rename()
  await notGone(page)
  await expect(page.getByLabel(/^Distanz/)).toHaveValue('3210')
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await expect.poll(async () => (await ada(page)).results.map((r) => r.score)).toEqual([3210])
})

test('G4: Testtag im Gang (Einzelansicht): Anwesenheit von Ada lässt sich danach noch ändern', async ({ browser }) => {
  const day = { id: 'tag-1', title: 'Halle', plannedOn: '2026-12-23', batterySlug: null, testSlugs: ['grip_strength'], athleteIds: ['athlete-1', 'bea'], absentIds: [], skipped: [], stationMinutes: 20, startTime: null, breakMinutes: 0, conditions: { surface: '', temperatureC: null, equipment: '' }, createdAt: AT, completedAt: null }
  const { page, rename } = await opened(browser, '/trainer/testtag/tag-1', coach({ testDays: [day] as never }))
  const box = page.locator('main label, main button').filter({ hasText: 'Ada' }).first()
  await expect(box).toBeVisible()
  const id = await rename()
  expect((await storeOf(page)).testDays[0].athleteIds.slice().sort()).toEqual([id, 'bea'].sort())
  await expect(page.locator('main').getByText('Ada').first()).toBeVisible()
  await notGone(page)
})

test('G5: Vergleich: Ada ist ausgewählt und bleibt es', async ({ browser }) => {
  const { page, rename } = await opened(browser, '/trainer/vergleich')
  await page.waitForTimeout(1_500)
  const before = await page.locator('main').innerText()
  await rename()
  expect(await page.locator('main').innerText()).toBe(before)
})
