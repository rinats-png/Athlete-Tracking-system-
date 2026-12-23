import { expect, test, type Page } from '@playwright/test'
import type { StoredData, StoredTestDay } from '../src/lib/store/localStore'
import { openStore, trainerDemo } from './trainerDemo'

/**
 * Verschwindet der Testtag, auf dem man steht (anderes Fenster, Abgleich), springt nichts
 * still auf einen anderen: Gerät und Werte gehören immer zum selben Entwurf.
 */

const TODAY = new Date().toISOString().slice(0, 10)
const EARLIER = '2026-03-01'
const SLUG = 'countermovement_jump'

const day = (id: string, title: string, plannedOn = TODAY, slug = SLUG): StoredTestDay => ({
  id, title, plannedOn, batterySlug: null, testSlugs: [slug], athleteIds: ['kader-tim', 'kader-ole', 'kader-mira'], absentIds: [], skipped: [],
  stationMinutes: 20, startTime: null, breakMinutes: 0,
  conditions: { surface: '', temperatureC: null, equipment: '' }, createdAt: '2026-01-01T00:00:00.000Z', completedAt: null,
})
const two = (slug = SLUG): StoredData => ({ ...trainerDemo(), testDays: [day('d1', 'Halle A', TODAY, slug), day('d2', 'Halle B', TODAY, slug)] })
const at = (testDayId?: string, tag = TODAY, slug = SLUG) => `/trainer/gruppentest?test=${slug}&tag=${tag}${testDayId ? `&testtag=${testDayId}` : ''}`
const go = (page: Page, url: string) => page.goto(url, { waitUntil: 'domcontentloaded' })
async function open(page: Page, url = at('d1'), s = two()) {
  await openStore(page, s)
  await go(page, url)
}
const method = (page: Page) => page.getByTestId('method-field').locator('select')
const select = (page: Page, id: string) => page.getByTestId('testday-select').selectOption(id)
const lost = (page: Page) => page.getByTestId('testday-lost')
const save = (page: Page) => page.getByTestId('group-save-card').getByRole('button', { name: /speichern/i })
const note = (page: Page) => page.getByRole('status').filter({ hasText: 'ungespeicherte' })
const results = (page: Page) =>
  page.evaluate(([slug, today]) => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!) as { athletes: { id: string; results: { testSlug: string; performedAt: string; values: Record<string, number>; protocol?: { method?: string | null } }[] }[] }
    return data.athletes.flatMap((a) => a.results.filter((r) => r.testSlug === slug && r.performedAt.slice(0, 10) === today).map((r) => `${a.id}:${Object.values(r.values)[0]}:${r.protocol?.method}`)).sort()
  }, [SLUG, TODAY])
const session = (page: Page, key: string) =>
  page.evaluate((k) => JSON.parse(sessionStorage.getItem(`kydon.draft.group.${k}`) ?? '{}') as Record<string, unknown>, key)

/** Ein zweites Fenster ändert die Testtage. */
async function elsewhere(page: Page, change: 'delete' | 'move' | 'station') {
  const other = await page.context().newPage()
  await go(other, '/trainer')
  await other.evaluate(([how, earlier]) => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!) as { testDays: { id: string; plannedOn: string; testSlugs: string[] }[] }
    const testDays = data.testDays.flatMap((d) => (d.id !== 'd1' ? [d] : how === 'delete' ? [] : [how === 'move' ? { ...d, plannedOn: earlier } : { ...d, testSlugs: ['grip_strength'] }]))
    localStorage.setItem('kydon.data.v1', JSON.stringify({ ...data, testDays }))
  }, [change, EARLIER])
  await other.close()
}

/** d2: Tim 33, Ole 35 mit Kontaktmatte; d1: Mira 44 mit Kraftmessplatte, dort steht man. */
async function prepare(page: Page) {
  await open(page, at('d2'))
  await method(page).selectOption('contact_mat')
  await page.getByLabel('Tim Berger').fill('33')
  await page.getByLabel('Ole Brandt').fill('35')
  await select(page, 'd1')
  await method(page).selectOption('force_plate')
  await page.getByLabel('Mira Kaya').fill('44')
}

for (const change of ['delete', 'move', 'station'] as const)
  test(`Testtag verschwunden (${change}): Meldung mit den offenen Werten, kein Sprung, nichts speicherbar`, async ({ page }) => {
    await prepare(page)
    await elsewhere(page, change)
    await expect(lost(page)).toBeVisible()
    await expect(lost(page)).toContainText(change === 'delete' ? 'gelöscht' : 'nicht mehr')
    await expect(lost(page)).toContainText('Mira Kaya')
    await expect(lost(page)).toContainText('44')
    await expect(lost(page)).toContainText('Kraftmessplatte')
    await expect(page.getByLabel('Tim Berger')).toHaveCount(0)
    await expect(page.getByTestId('group-save-card')).toHaveCount(0)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(lost(page)).toContainText('Mira Kaya')
    expect(await results(page)).toEqual([])
    expect(await session(page, `${SLUG}|${TODAY}|d1`)).toEqual({ 'kader-mira': 44 })
    expect(await session(page, `${SLUG}|${TODAY}|d2`)).toEqual({ 'kader-tim': 33, 'kader-ole': 35 })
  })

test('den anderen Testtag wählen: dessen Werte mit dessen Gerät, der offene bleibt erreichbar', async ({ page }) => {
  await prepare(page)
  await elsewhere(page, 'delete')
  await lost(page).getByRole('button', { name: 'Zu «Halle B»' }).click()
  await expect(method(page)).toHaveValue('contact_mat')
  await expect(page.getByLabel('Tim Berger')).toHaveValue('33')
  await expect(note(page)).toContainText('1')
  await save(page).click()
  await expect.poll(() => results(page)).toEqual(['kader-ole:35:contact_mat', 'kader-tim:33:contact_mat'])
  expect(await session(page, `${SLUG}|${TODAY}|d1`)).toEqual({ 'kader-mira': 44 })
})

test('ohne Testtag übernehmen nimmt Gerät und Werte zusammen mit', async ({ page }) => {
  await prepare(page)
  await elsewhere(page, 'delete')
  await lost(page).getByRole('button', { name: 'Ohne Testtag übernehmen' }).click()
  await expect(lost(page)).toHaveCount(0)
  await expect(method(page)).toHaveValue('force_plate')
  await expect(page.getByLabel('Mira Kaya')).toHaveValue('44')
  await expect(page.getByLabel('Tim Berger')).toHaveValue('')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByLabel('Mira Kaya')).toHaveValue('44')
  await save(page).click()
  await expect.poll(() => results(page)).toEqual(['kader-mira:44:force_plate'])
})

test('verworfen wird nur nach Rückfrage', async ({ page }) => {
  await prepare(page)
  await elsewhere(page, 'delete')
  page.once('dialog', (d) => void d.dismiss())
  await lost(page).getByRole('button', { name: 'Eingaben verwerfen' }).click()
  await expect(lost(page)).toContainText('Mira Kaya')
  page.once('dialog', (d) => void d.accept())
  await lost(page).getByRole('button', { name: 'Eingaben verwerfen' }).click()
  await expect(lost(page)).toHaveCount(0)
  expect(await session(page, `${SLUG}|${TODAY}|d1`)).toEqual({})
  expect(await session(page, `${SLUG}|${TODAY}|d2`)).toEqual({ 'kader-tim': 33, 'kader-ole': 35 })
})

test('Kiosk: nach dem Löschen wird nicht mit fremdem Gerät gespeichert; ohne Testtag bleiben Versuch und Gerät', async ({ page }) => {
  const url = `/trainer/kiosk?test=${SLUG}&tag=${TODAY}&testtag=d1`
  await open(page, url)
  await method(page).selectOption('force_plate')
  await page.getByTestId('kiosk-athlete-kader-mira').click()
  await page.getByTestId('kiosk-input-1').fill('44')
  await elsewhere(page, 'delete')
  await expect(lost(page)).toContainText('Mira Kaya')
  await expect(lost(page)).toContainText('44')
  await expect(page.getByTestId('kiosk-save')).toHaveCount(0)
  await lost(page).getByRole('button', { name: 'Ohne Testtag übernehmen' }).click()
  await expect(page.getByTestId('kiosk-input-1')).toHaveValue('44')
  await page.getByTestId('kiosk-save').click()
  await expect.poll(() => results(page)).toEqual(['kader-mira:44:force_plate'])
})

test('die Hinweiszeile reicht über das Datum: jüngster Entwurf mit Datum, weitere gezählt', async ({ page }) => {
  await open(page, at(undefined, EARLIER))
  await method(page).selectOption('force_plate')
  await page.getByLabel('Mira Kaya').fill('44')
  await go(page, at(undefined, '2026-02-01'))
  await page.getByLabel('Ole Brandt').fill('20')
  await go(page, at('d1'))
  await expect(note(page)).toContainText('01. März 2026')
  await expect(note(page)).toContainText('weiterer Entwurf')
  // Neben «dorthin» steht «hierher übernehmen»: hier ist der Weg dorthin gemeint.
  await note(page).getByRole('button', { name: /^Zu / }).click()
  await expect(page.locator('input[type="date"]')).toHaveValue(EARLIER)
  await expect(page.getByLabel('Mira Kaya')).toHaveValue('44')
  await expect(method(page)).toHaveValue('force_plate')
  await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).toMatch(/INPUT|H2/)
})

test('die Hinweiszeile bleibt, auch wenn anderswo derselbe Wert gesichert ist', async ({ page }) => {
  await open(page, at('d2'))
  await page.getByLabel('Tim Berger').fill('33')
  await select(page, 'd1')
  await page.getByLabel('Tim Berger').fill('33')
  await save(page).click()
  await expect(note(page)).toContainText('«Halle B»')
  await note(page).getByRole('button', { name: /^Zu / }).click()
  await expect(page.getByLabel('Tim Berger')).toHaveValue('33')
  await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).toMatch(/INPUT|H2/)
})
