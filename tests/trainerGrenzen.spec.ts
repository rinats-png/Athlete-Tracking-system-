import { expect, test, type Page } from '@playwright/test'
import { emptyAthlete, emptyData, parseStoredData } from '../src/lib/store/schema'
import { openGuest } from './helpers'
import { ENTWURF } from './trainerDemo'

/**
 * Funde der Gegenprüfung im Trainer-Alltag: Was angelegt oder eingetippt ist,
 * muss das Neuladen überstehen.
 */

const DAY = '2026-05-01'

async function seed(page: Page, testDays: unknown[] = []) {
  await openGuest(page)
  const own = emptyAthlete()
  own.profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
  const people = [0, 1].map((i) => {
    const a = emptyAthlete(`p-${i}`)
    return { ...a, isSelf: false, name: `Person ${i}`, profile: { ...a.profile, birthDate: '1995-03-01', sex: 'male', onboardingCompletedAt: '2026-01-01T00:00:00.000Z' } }
  })
  const parsed = parseStoredData(JSON.parse(JSON.stringify({ ...emptyData(), role: 'coach', athletes: [own, ...people], activeAthleteId: 'p-0', testDays })))
  expect(parsed.report.rejected).toEqual([])
  await page.evaluate((s) => localStorage.setItem('kydon.data.v1', s), JSON.stringify(parsed.data))
}
const go = (page: Page, path: string) => page.goto(path, { waitUntil: 'domcontentloaded' })
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))

test('Testtag: was der Speicher nicht annimmt, lässt sich nicht anlegen', async ({ page }) => {
  await seed(page)
  await go(page, '/trainer/testtag')
  await page.getByRole('button', { name: 'Testtag anlegen' }).first().click()
  await page.getByTestId('testday-add-station').selectOption('grip_strength')
  const create = page.getByRole('button', { name: 'Anlegen', exact: true })
  const station = page.getByTestId('testday-station-minutes')
  for (const value of ['3', '2.5', '121']) {
    await station.fill(value)
    await expect(create).toBeDisabled()
  }
  await station.fill('20')
  for (const value of ['2.5', '61']) {
    await page.getByTestId('testday-break').fill(value)
    await expect(create).toBeDisabled()
  }
  await page.getByTestId('testday-break').fill('5')
  await page.getByLabel('Bezeichnung').fill('x'.repeat(130))
  await create.click()
  await page.reload({ waitUntil: 'domcontentloaded' })
  expect((await stored(page)).testDays.map((d: { title: string }) => d.title.length)).toEqual([120])
})

test('Gruppentest: das Messverfahren übersteht das Neuladen mit den Werten', async ({ page }) => {
  await seed(page)
  await go(page, `/trainer/gruppentest?test=sprint_10m&tag=${DAY}`)
  await page.getByTestId('method-field').locator('select').selectOption('light_gate')
  await page.getByLabel('Person 0', { exact: true }).fill('1.8')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('method-field').locator('select')).toHaveValue('light_gate')
  await page.getByRole('button', { name: /Werte? speichern/ }).click()
  await expect
    .poll(async () => (await stored(page)).athletes.flatMap((a: { results: { protocol?: { method?: string } }[] }) => a.results.map((r) => r.protocol?.method ?? null)))
    .toEqual(['light_gate'])
})

/**
 * Jeder Entwurf bleibt bei seinem Testtag, samt Gerät und Variante: wanderte er
 * mit, stünde er leicht unter dem falschen Verfahren. Gelöscht wird dabei nichts.
 */
test('Gruppentest: der Wechsel des Testtags löscht keine eingetippten Werte', async ({ page }) => {
  const day = (id: string, title: string) => ({ id, title, plannedOn: DAY, testSlugs: ['grip_strength'], athleteIds: ['p-0', 'p-1'], createdAt: `${DAY}T08:00:00.000Z` })
  await seed(page, [day('a', 'Halle A'), day('b', 'Halle B')])
  await go(page, `/trainer/gruppentest?test=grip_strength&tag=${DAY}&testtag=a`)
  const field = page.getByLabel('Person 0', { exact: true })
  const session = () =>
    page.evaluate((p) => ['a', 'a#meta', 'b'].map((k) => sessionStorage.getItem(p + k)), `${ENTWURF}grip_strength|${DAY}|`)
  await field.fill('40')
  const before = await session()
  expect(JSON.parse(before[0]!)).toEqual({ 'p-0': 40 })
  await page.getByTestId('testday-select').selectOption('b')
  await expect(field).toHaveValue('')
  expect(await session()).toEqual([before[0], before[1], null])
  await page.getByTestId('testday-select').selectOption('a')
  await expect(field).toHaveValue('40')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(field).toHaveValue('40')
  expect(await session()).toEqual([before[0], before[1], null])
})

test('Gruppentest: beim Datumswechsel gehört das Messverfahren zu den Werten des Tages', async ({ page }) => {
  await seed(page)
  const day = page.locator('input[type="date"]')
  const method = page.getByTestId('method-field').locator('select')
  const person = page.getByLabel('Person 0', { exact: true })
  await go(page, '/trainer/gruppentest?test=sprint_10m&tag=2026-05-02')
  await method.selectOption('hand_stopwatch')
  await person.fill('1.9')
  await go(page, `/trainer/gruppentest?test=sprint_10m&tag=${DAY}`)
  await method.selectOption('light_gate')
  // Zum Tag mit eigenem Entwurf: dessen Verfahren.
  await day.fill('2026-05-02')
  await expect(person).toHaveValue('1,9')
  await expect(method).toHaveValue('hand_stopwatch')
  // Zu einem leeren Tag geht nichts von selbst mit, auch nicht das Verfahren (strengere Regel).
  await day.fill('2026-05-03')
  await expect(person).toHaveValue('')
  await expect(method).toHaveValue('')
  await method.selectOption('hand_stopwatch')
  await person.fill('1.8')
  await go(page, '/trainer/gruppentest?test=sprint_10m&tag=2026-05-03')
  await expect(method).toHaveValue('hand_stopwatch')
})
