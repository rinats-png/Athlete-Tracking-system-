import { expect, test, type Page } from '@playwright/test'
import { openDemo, PLAN_ON, PLAN_OFF_REASON } from './helpers'
import { openStore, trainerDemo } from './trainerDemo'

/**
 * Unabhängige Prüfung der Gestaltungsrunde 2 (Trainer-Start, Uhr, Satzerfassung).
 * Jeder Fall beschreibt einen Mangel aus docs/design/PRUEFUNG-DESIGN-2.md und
 * ist rot, solange der Mangel besteht.
 */

async function freiAusKatalog(page: Page, plan: string, session: number) {
  await openDemo(page)
  await page.evaluate(() => localStorage.setItem('kydon.workout.startCard', 'on'))
  await page.goto('/plan/frei/katalog')
  await page.getByTestId(`free-plan-${plan}`).click()
  await page.getByTestId(`free-session-${session}`).click()
  await expect(page.getByTestId('free-player')).toBeVisible()
}

async function kniebeugeFrei(page: Page) {
  await openDemo(page)
  await page.evaluate(() => localStorage.setItem('kydon.workout.startCard', 'on'))
  await page.goto('/plan/frei/neu')
  await page.getByTestId('free-search').fill('Kniebeuge (Back Squat)')
  await page.locator('[data-testid^="free-add-"]:not([data-testid="free-add-own"])').first().click()
  await page.getByTestId('free-build-start').click()
  await expect(page.getByTestId('setlog-focus-weightKg')).toBeVisible()
}

test.describe('Satzerfassung', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)

  test('M1: Einheit ohne Satz-Übung behält Überschrift, Schliessen und Laufzeit', async ({ page }) => {
    await freiAusKatalog(page, 'PLN_RUN5K_BASE_8W', 0)
    await expect(page.locator('h1')).toBeVisible()
    await expect(page.getByTestId('player-elapsed')).toBeVisible()
    await expect(page.getByTestId('free-player').locator('a[href="/plan/start"]')).toBeVisible()
  })

  test('M2: in gemischten Einheiten steht die Überschrift vor den Ausdauerblöcken', async ({ page }) => {
    await freiAusKatalog(page, 'PLN_COMBAT_STRIKING_COND_8W', 0)
    const h1 = (await page.locator('h1').boundingBox())!
    const block = (await page.getByTestId('free-player').getByText(/90 s locker/).boundingBox())!
    expect(h1.y).toBeLessThan(block.y)
  })

  test('M3: sehr grosses Gewicht baut keine endlose Scheibenzeile', async ({ page }) => {
    await kniebeugeFrei(page)
    await page.getByTestId('setlog-focus-weightKg').fill('100000')
    expect((await page.getByTestId('free-player').innerText()).length).toBeLessThan(5000)
  })

  test('M5: die Taste nennt keine Dosis, die nicht gespeichert würde', async ({ page }) => {
    await kniebeugeFrei(page)
    await page.getByTestId('setlog-focus-weightKg').fill('1500')
    await page.getByTestId('setlog-focus-reps').fill('8')
    await expect(page.getByTestId('setlog-done-set')).not.toContainText('1.500')
  })
})

test('M6: ein künftiger Testtag ist als nächster Testtag benannt', async ({ page }) => {
  const store = trainerDemo()
  const morgen = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10)
  store.testDays = [{ ...structuredClone(TESTTAG), plannedOn: morgen, athleteIds: [store.athletes[1].id] }]
  await openStore(page, store)
  await page.goto('/')
  await expect(page.getByTestId('today-testday')).toContainText('Herbsttest')
  await expect(page.getByTestId('today-testday')).toContainText('Nächster Testtag')
})

const TESTTAG = {
  id: 't1', title: 'Herbsttest', plannedOn: '', batterySlug: null, testSlugs: ['grip_strength'], athleteIds: [] as string[],
  absentIds: [], skipped: [], stationMinutes: 10, startTime: null, breakMinutes: 0,
  conditions: { surface: '', temperatureC: null, equipment: '' }, createdAt: '2026-01-01T00:00:00.000Z', completedAt: null,
}
