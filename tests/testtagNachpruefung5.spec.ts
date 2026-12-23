import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import type { StoredData, StoredTestDay } from '../src/lib/store/localStore'
import { openStore, trainerDemo } from './trainerDemo'

/** Fünfte Nachprüfung: jeder Entwurf bleibt bei seinem Testtag; unter dem Finger wird nichts erledigt. */

const TODAY = new Date().toISOString().slice(0, 10)
const DETAIL = '/trainer/testtag/d1'

const day = (id: string, athleteIds = ['kader-tim', 'kader-jonas', 'kader-mira']): StoredTestDay => ({
  id, title: id, plannedOn: TODAY, batterySlug: null, testSlugs: ['grip_strength'], athleteIds, absentIds: [], skipped: [],
  stationMinutes: 20, startTime: null, breakMinutes: 0,
  conditions: { surface: '', temperatureC: null, equipment: '' }, createdAt: '2026-01-01T00:00:00.000Z', completedAt: null,
})
function store(days = [day('d1')], saved?: number): StoredData {
  const s = trainerDemo()
  s.testDays = days
  if (saved != null) {
    const tim = s.athletes.find((a) => a.id === 'kader-tim')!
    tim.results.push({ ...s.athletes.flatMap((a) => a.results)[0], id: 'frueher', testSlug: 'grip_strength', performedAt: `${TODAY}T08:00:00.000Z`, values: { gripKg: saved }, metrics: {}, score: saved })
  }
  return s
}

const card = (page: Page) => page.getByTestId('station-entry')
const who = (page: Page) => page.getByTestId('station-entry-name')
const field = (page: Page) => card(page).getByRole('spinbutton')
const save = (page: Page) => page.getByTestId('station-entry-save')
const rowOf = (page: Page, name: string) => page.getByTestId('station-results-grip_strength').getByRole('listitem').filter({ hasText: name })

async function open(page: Page, url = DETAIL, s = store()) {
  await openStore(page, s)
  await page.goto(url, { waitUntil: 'domcontentloaded' })
}
const go = (page: Page, url: string) => page.goto(url, { waitUntil: 'domcontentloaded' })
const device = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!) as { athletes: { id: string; results: { testSlug: string; performedAt: string; values: Record<string, number> }[] }[]; testDays: { id: string; skipped: { athleteId: string }[] }[] })
const values = async (page: Page, id = 'kader-tim') =>
  (await device(page)).athletes.find((a) => a.id === id)!.results.filter((r) => r.testSlug === 'grip_strength' && r.performedAt.slice(0, 10) === TODAY).map((r) => r.values.gripKg)

const of = (slug: string, id: string, plannedOn = TODAY): StoredTestDay => ({ ...day(id), plannedOn, testSlugs: [slug] })
const at = (slug: string, testDayId?: string, tag = TODAY) => `/trainer/gruppentest?test=${slug}&tag=${tag}${testDayId ? `&testtag=${testDayId}` : ''}`
const select = (page: Page, id: string) => page.getByTestId('testday-select').selectOption(id)
const methodOf = (page: Page) => page.getByTestId('method-field').locator('select')
const session = (page: Page, key: string) =>
  page.evaluate((k) => JSON.parse(sessionStorage.getItem(`kydon.draft.group.${k}`) ?? '{}') as Record<string, unknown>, key)
const rows = (page: Page, id = 'kader-tim') => page.getByTestId(`group-row-${id}`).locator('input')
const EARLIER = '2026-03-01'

test('zwischen zwei Testtagen wandert nichts: Werte und Gerät bleiben, wo sie getippt wurden', async ({ page }) => {
  const slug = 'countermovement_jump'
  await open(page, at(slug, 'd1'), store([of(slug, 'd1'), of(slug, 'd2')]))
  await methodOf(page).selectOption('force_plate')
  await page.getByLabel('Mira Kaya').fill('44')
  await select(page, 'd2')
  await expect(page.getByLabel('Mira Kaya')).toHaveValue('')
  await methodOf(page).selectOption('contact_mat')
  await page.getByLabel('Tim Berger').fill('33')
  await select(page, 'd1')
  await expect(page.getByLabel('Tim Berger')).toHaveValue('')
  await expect(page.getByLabel('Mira Kaya')).toHaveValue('44')
  await expect(methodOf(page)).toHaveValue('force_plate')
  await select(page, 'd2')
  await expect(page.getByLabel('Tim Berger')).toHaveValue('33')
  await expect(methodOf(page)).toHaveValue('contact_mat')
  expect(await session(page, `${slug}|${TODAY}|d1`)).toEqual({ 'kader-mira': 44 })
  expect(await session(page, `${slug}|${TODAY}|d2`)).toEqual({ 'kader-tim': 33 })
})

test('Rohwerte einer Person werden nicht auf zwei Testtage verteilt', async ({ page }) => {
  const slug = 'back_squat_1rm'
  await open(page, at(slug, 'd1'), store([of(slug, 'd1'), of(slug, 'd2')]))
  await rows(page).nth(0).fill('100')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await rows(page).nth(1).fill('3')
  await select(page, 'd2')
  await expect(rows(page).nth(1)).toHaveValue('')
  expect(await session(page, `${slug}|${TODAY}|d1`)).toEqual({ 'kader-tim|loadKg': 100, 'kader-tim|reps': 3 })
  expect(await session(page, `${slug}|${TODAY}|d2`)).toEqual({})
})

test('ein Datumswechsel aus einem Testtag heraus lässt den Entwurf dort', async ({ page }) => {
  const slug = 'grip_strength'
  await open(page, at(slug, 'd1'))
  const date = page.locator('input[type="date"]')
  await page.getByLabel('Tim Berger').fill('40')
  await date.fill(EARLIER)
  await expect(page.getByLabel('Tim Berger')).toHaveValue('')
  await date.fill(TODAY)
  await expect(page.getByLabel('Tim Berger')).toHaveValue('40')
})

/** Die Regel: beim Datum geht nichts von selbst mit; «hierher übernehmen» fragt und holt es. */
async function takeHere(page: Page) {
  page.once('dialog', (d) => void d.accept())
  await page.getByTestId('group-take-here').click()
}

test('von keinem Testtag zu einem Testtag geht jede Person als Ganzes mit, erst auf Tastendruck', async ({ page }) => {
  const slug = 'back_squat_1rm'
  await open(page, at(slug, undefined, EARLIER), store([of(slug, 'd1')]))
  await rows(page).nth(0).fill('100')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await rows(page).nth(1).fill('3')
  await page.locator('input[type="date"]').fill(TODAY)
  await expect(rows(page).nth(0)).toHaveValue('')
  expect(await session(page, `${slug}|${EARLIER}`)).toEqual({ 'kader-tim|loadKg': 100, 'kader-tim|reps': 3 })
  await takeHere(page)
  await expect(rows(page).nth(0)).toHaveValue('100')
  await expect(rows(page).nth(1)).toHaveValue('3')
  expect(await session(page, `${slug}|${EARLIER}`)).toEqual({})
  expect(await session(page, `${slug}|${TODAY}|d1`)).toEqual({ 'kader-tim|loadKg': 100, 'kader-tim|reps': 3 })
})

test('wer nicht im Zieltag steht, bleibt beim Datum ohne Testtag', async ({ page }) => {
  const slug = 'grip_strength'
  await open(page, at(slug, undefined, EARLIER), store([{ ...of(slug, 'd1'), athleteIds: ['kader-jonas'] }]))
  await page.getByLabel('Tim Berger').fill('40')
  await page.getByLabel('Jonas Weber').fill('50')
  await page.locator('input[type="date"]').fill(TODAY)
  await expect(page.getByLabel('Jonas Weber')).toHaveValue('')
  expect(await session(page, `${slug}|${EARLIER}`)).toEqual({ 'kader-tim': 40, 'kader-jonas': 50 })
  await takeHere(page)
  await expect(page.getByLabel('Jonas Weber')).toHaveValue('50')
  expect(await session(page, `${slug}|${EARLIER}`)).toEqual({ 'kader-tim': 40 })
  expect(await session(page, `${slug}|${TODAY}|d1`)).toEqual({ 'kader-jonas': 50 })
})

test.describe('der Zieltag hat schon ein anderes Gerät gewählt', () => {
  const slug = 'countermovement_jump'
  const meta = '{"method":"contact_mat","variant":{}}'

  test('dann bleibt das Getippte beim Datum ohne Testtag', async ({ page }) => {
    await open(page, at(slug, undefined, EARLIER), store([of(slug, 'd1')]))
    await page.evaluate(([k, v]) => sessionStorage.setItem(k, v), [`kydon.draft.group.${slug}|${TODAY}|d1#meta`, meta])
    await methodOf(page).selectOption('force_plate')
    await page.getByLabel('Mira Kaya').fill('44')
    await page.locator('input[type="date"]').fill(TODAY)
    await expect(page.getByLabel('Mira Kaya')).toHaveValue('')
    await expect(methodOf(page)).toHaveValue('contact_mat')
    await page.locator('input[type="date"]').fill(EARLIER)
    await expect(page.getByLabel('Mira Kaya')).toHaveValue('44')
    await expect(methodOf(page)).toHaveValue('force_plate')
  })

  test('auch ein früher getippter Entwurf ohne Testtag wird dort nicht übernommen', async ({ page }) => {
    await open(page, '/trainer', store([of(slug, 'd1')]))
    await page.evaluate(
      ([key, m]) => {
        sessionStorage.setItem(key, '{"kader-mira":44}')
        sessionStorage.setItem(`${key}#meta`, '{"method":"force_plate","variant":{}}')
        sessionStorage.setItem(`${key}|d1#meta`, m)
      },
      [`kydon.draft.group.${slug}|${TODAY}`, meta],
    )
    await go(page, at(slug, 'd1'))
    await expect(methodOf(page)).toHaveValue('contact_mat')
    await expect(page.getByLabel('Mira Kaya')).toHaveValue('')
    expect(await session(page, `${slug}|${TODAY}`)).toEqual({ 'kader-mira': 44 })
  })
})

test.describe('«40» auf dem Weg zu «40,5»', () => {
  /** Tim steht in der Karte, ein zweites Fenster sichert 40; dann wird hier getippt. */
  async function typing(page: Page, context: BrowserContext) {
    await open(page)
    await expect(who(page)).toHaveText('Tim Berger')
    const other = await context.newPage()
    await go(other, DETAIL)
    await field(other).fill('40')
    await save(other).click()
    await expect(page.getByTestId('station-entry-existing')).toContainText('40')
    await field(page).click()
    await field(page).pressSequentially('40')
    await expect(who(other)).toHaveText('Jonas Weber')
    await field(other).fill('55')
    await save(other).click()
    await expect.poll(() => values(other, 'kader-jonas')).toEqual([55])
    await expect(rowOf(page, 'Jonas Weber')).toContainText('55')
  }

  test('solange das Feld den Fokus hat, bleibt alles stehen', async ({ page, context }) => {
    await typing(page, context)
    await expect(who(page)).toHaveText('Tim Berger')
    await field(page).pressSequentially('.5')
    await save(page).click()
    await expect.poll(async () => (await values(page)).sort()).toEqual([40, 40.5])
  })

  test('beim Verlassen des Felds gilt der gleiche Wert als erledigt', async ({ page, context }) => {
    await typing(page, context)
    await expect(who(page)).toHaveText('Tim Berger')
    await field(page).blur()
    await expect(who(page)).toHaveText('Mira Kaya')
    expect(await values(page)).toEqual([40])
  })
})

test('der Hinweis nennt die liegengebliebenen Eingaben und führt zurück', async ({ page }) => {
  const slug = 'grip_strength'
  await page.setViewportSize({ width: 320, height: 700 })
  await open(page, at(slug, 'd1'), store([{ ...of(slug, 'd1'), title: 'Halle A' }, { ...of(slug, 'd2'), title: 'Halle B' }]))
  const note = page.getByRole('status').filter({ hasText: 'ungespeicherte' })
  await page.getByLabel('Tim Berger').fill('40')
  await expect(note).toHaveCount(0)
  await select(page, 'd2')
  await expect(note).toContainText('In «Halle A» liegt noch 1 ungespeicherte Eingabe.')
  await select(page, 'd1')
  await page.getByLabel('Jonas Weber').fill('50')
  await select(page, 'd2')
  await expect(note).toContainText('In «Halle A» liegen noch 2 ungespeicherte Eingaben.')
  await page.reload({ waitUntil: 'domcontentloaded' })
  const back = note.getByRole('button', { name: 'Zu «Halle A»' })
  const box = (await back.boundingBox())!
  expect(box.height).toBeGreaterThanOrEqual(44)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  await back.click()
  await expect(page.getByLabel('Jonas Weber')).toHaveValue('50')
  await expect(note).toHaveCount(0)
  await page.getByLabel('Tim Berger').fill('')
  await page.getByLabel('Jonas Weber').fill('')
  await select(page, 'd2')
  await expect(note).toHaveCount(0)
})
