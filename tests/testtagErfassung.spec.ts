import { expect, test, type Page } from '@playwright/test'
import { emptyAthlete } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData, StoredTestDay } from '../src/lib/store/localStore'
import { openStore, trainerDemo } from './trainerDemo'

/**
 * Erfassen in der Ansicht des Testtags (/trainer/testtag/:id): der Wert darf nie
 * bei der falschen Person landen, nichts Getipptes darf verschwinden, und
 * zusammen mit dem Gruppentest entsteht kein Ergebnis doppelt.
 */

const TODAY = new Date().toISOString().slice(0, 10)
const DETAIL = '/trainer/testtag/d1'
const GROUP = `/trainer/gruppentest?test=grip_strength&tag=${TODAY}&testtag=d1`

/** Teilnehmende in Meldereihenfolge; Ole steht im Team, nimmt aber nicht teil; Lina ist gesperrt. */
function store(athleteIds = ['kader-tim', 'kader-jonas', 'minor', 'kader-mira']): StoredData {
  const s = trainerDemo()
  // Nur Messungen vor dem Testtag, sonst wäre an der Station schon jemand fertig.
  const minor = emptyAthlete('minor') as unknown as StoredAthlete
  minor.name = 'Lina Wolf'
  minor.profile = { ...minor.profile, firstName: 'Lina', lastName: 'Wolf', birthDate: '2012-05-01', onboardingCompletedAt: '2026-01-01T00:00:00.000Z' }
  s.athletes.push(minor)
  const day: StoredTestDay = {
    id: 'd1', title: 'Testtag', plannedOn: TODAY, batterySlug: null,
    testSlugs: ['grip_strength', 'countermovement_jump'], athleteIds, absentIds: [], skipped: [],
    stationMinutes: 20, startTime: null, breakMinutes: 0,
    conditions: { surface: '', temperatureC: null, equipment: '' }, createdAt: '2026-01-01T00:00:00.000Z', completedAt: null,
  }
  s.testDays = [day]
  return s
}

const card = (page: Page) => page.getByTestId('station-entry')
const who = (page: Page) => page.getByTestId('station-entry-name')
const field = (page: Page) => card(page).getByRole('spinbutton')
const row = (page: Page, name: string) => page.getByTestId('station-results-grip_strength').getByRole('listitem').filter({ hasText: name })
const enter = (page: Page, name: string) => row(page, name).getByRole('button', { name: 'Erfassen' }).click()
const todays = (page: Page) =>
  page.evaluate((day) => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!) as { athletes: { id: string; results: { testSlug: string; performedAt: string }[] }[] }
    return s.athletes.flatMap((a) => a.results.filter((r) => r.performedAt.slice(0, 10) === day).map((r) => `${a.id} ${r.testSlug}`)).sort()
  }, TODAY)

async function open(page: Page, s = store()) {
  await openStore(page, s)
  await page.goto(DETAIL, { waitUntil: 'domcontentloaded' })
  await expect(card(page)).toBeVisible()
}

async function save(page: Page, value: string) {
  await field(page).fill(value)
  await page.getByTestId('station-entry-save').click()
}

test.describe('Testtag: Erfassen', () => {
  test('nur Teilnehmende stehen in der Stationsliste, «Erfassen» öffnet genau diese Person', async ({ page }) => {
    await open(page)
    await expect(row(page, 'Ole Brandt')).toHaveCount(0)
    await expect(row(page, 'Alex Roth')).toHaveCount(0)
    await enter(page, 'Mira Kaya')
    await expect(who(page)).toHaveText('Mira Kaya')
  })

  test('nach «Erfassen» liegt der Name nicht unter der Kopfzeile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await open(page)
    await enter(page, 'Mira Kaya')
    await expect(who(page)).toHaveText('Mira Kaya')
    await expect
      .poll(() => page.evaluate(() => {
        const name = document.querySelector('[data-testid="station-entry-name"]')!.getBoundingClientRect()
        const header = document.querySelector('.sticky.top-0')!.getBoundingClientRect()
        return name.top >= header.bottom && name.bottom <= innerHeight
      }))
      .toBe(true)
  })

  test('die Station bleibt stehen, wenn niemand mehr offen ist', async ({ page }) => {
    await open(page, store(['kader-tim', 'kader-jonas']))
    await save(page, '40')
    await expect(who(page)).toHaveText('Jonas Weber')
    await save(page, '41')
    await expect(page.getByTestId('station-entry-done')).toBeVisible()
    await expect(page.getByTestId('station-card').getByRole('heading')).toContainText('Station 1')
  })

  test('Gruppentest und Testtag teilen den Entwurf; nichts entsteht doppelt', async ({ page }) => {
    await openStore(page, store(['kader-jonas', 'kader-mira']))
    await page.goto(GROUP, { waitUntil: 'domcontentloaded' })
    await page.getByLabel('Jonas Weber').fill('50')
    await page.goto(DETAIL, { waitUntil: 'domcontentloaded' })
    await expect(who(page)).toHaveText('Jonas Weber')
    await expect(field(page)).toHaveValue('50')
    await save(page, '52')
    await expect(who(page)).toHaveText('Mira Kaya')
    await page.goto(GROUP, { waitUntil: 'domcontentloaded' })
    await expect(page.getByLabel('Jonas Weber')).toHaveValue('')
    await expect(page.getByRole('button', { name: /Werte? speichern/ })).toBeDisabled()
    expect(await todays(page)).toEqual(['kader-jonas grip_strength'])
  })

  test('Getipptes bleibt über Personenwechsel, Stationswechsel und Verlassen erhalten', async ({ page }) => {
    await open(page)
    await field(page).fill('33')
    await enter(page, 'Mira Kaya')
    await expect(field(page)).toHaveValue('')
    await enter(page, 'Tim Berger')
    await expect(field(page)).toHaveValue('33')
    await page.getByTestId('station-toggle-countermovement_jump').click()
    await expect(field(page)).toHaveValue('')
    await page.getByTestId('station-toggle-grip_strength').click()
    await expect(field(page)).toHaveValue('33')
    await page.goto('/trainer', { waitUntil: 'domcontentloaded' })
    await page.goto(DETAIL, { waitUntil: 'domcontentloaded' })
    await expect(field(page)).toHaveValue('33')
    await page.goto(GROUP, { waitUntil: 'domcontentloaded' })
    await expect(page.getByLabel('Tim Berger')).toHaveValue('33')
  })

  test('keine Nummer, die sich mit der Anwesenheit verschiebt', async ({ page }) => {
    await open(page)
    await expect(card(page)).not.toContainText(/#\d/)
    await expect(page.getByTestId('station-results-grip_strength')).not.toContainText(/#\d/)
  })

  test('gesperrte Person: beim Weiterspringen ausgelassen, sonst mit Grund und Weg zur Einwilligung', async ({ page }) => {
    await open(page)
    await save(page, '40')
    await expect(who(page)).toHaveText('Jonas Weber')
    await save(page, '41')
    await expect(who(page)).toHaveText('Mira Kaya')
    await enter(page, 'Lina Wolf')
    await expect(who(page)).toHaveText('Lina Wolf')
    await expect(card(page)).toContainText('Keine Einwilligung erfasst')
    await expect(field(page)).toBeDisabled()
    await card(page).getByRole('button', { name: 'Einwilligung erfassen' }).click()
    await page.waitForURL('**/profil')
  })

  test('Reihenfolge der Meldeliste, Fokus nach dem Speichern im neuen Wertfeld', async ({ page }) => {
    await open(page)
    await expect(who(page)).toHaveText('Tim Berger')
    await expect(page.getByTestId('station-results-grip_strength').getByRole('listitem')).toContainText(['Tim Berger', 'Jonas Weber', 'Lina Wolf', 'Mira Kaya'])
    await field(page).fill('40')
    await field(page).press('Enter')
    await expect(who(page)).toHaveText('Jonas Weber')
    await expect(field(page)).toBeFocused()
  })
})

test('Testtag und Gruppentest teilen auch das Messverfahren', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'An dieser Station erfassen' }).nth(1).click()
  await card(page).getByText('Messmethode').first().click()
  const method = card(page).getByRole('combobox', { name: 'Messmethode' })
  const value = await method.locator('option').nth(1).getAttribute('value')
  await method.selectOption(value!)
  await page.goto(`/trainer/gruppentest?test=countermovement_jump&tag=${TODAY}&testtag=d1`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('combobox', { name: 'Messmethode' })).toHaveValue(value!)
})
