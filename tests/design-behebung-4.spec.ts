import { expect, test, type Page } from '@playwright/test'
import { openDemo, PLAN_ON, PLAN_OFF_REASON } from './helpers'

/** Behebungen zu docs/design/NACHPRUEFUNG-DESIGN-2.md (N3, V1, V2). */

async function kniebeugeFrei(page: Page) {
  await openDemo(page)
  await page.evaluate(() => localStorage.setItem('kydon.workout.startCard', 'on'))
  await page.goto('/plan/frei/neu')
  await page.getByTestId('free-search').fill('Kniebeuge (Back Squat)')
  await page.locator('[data-testid^="free-add-"]:not([data-testid="free-add-own"])').first().click()
  await page.getByTestId('free-build-start').click()
  await expect(page.getByTestId('setlog-focus-weightKg')).toBeVisible()
}

/** Zehnmal Tab: der Fokus bleibt im Dialog. */
async function fokusBleibt(page: Page, testId: string) {
  const drin = () => page.evaluate((id) => !!document.activeElement?.closest(`[data-testid="${id}"], [role="dialog"]`)?.querySelector(`[data-testid="${id}"]`) || !!document.activeElement?.closest(`[data-testid="${id}"]`), testId)
  await expect.poll(drin).toBe(true)
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press(i < 20 ? 'Tab' : 'Shift+Tab')
    expect(await drin()).toBe(true)
  }
}

test.describe('Behebung 4', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)
  test.use({ permissions: ['camera'] })

  test('N3: bei 200 % Schrift deckt die klebende Taste das Gewichtsfeld nicht', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await kniebeugeFrei(page)
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%'
      window.dispatchEvent(new Event('resize'))
    })
    const unten = async () => {
      const feld = (await page.locator('[data-zahlfeld]').first().boundingBox())!
      const taste = (await page.getByTestId('setlog-done-set').boundingBox())!
      return Math.min(feld.y + feld.height, 844) - Math.max(feld.y, taste.y)
    }
    await expect.poll(unten).toBeLessThanOrEqual(8)
  })

  test('V1: Kamerablatt hält den Fokus und schliesst mit Escape', async ({ page }) => {
    await kniebeugeFrei(page)
    await page.getByTestId('setlog-camera').press('Enter')
    await expect(page.getByTestId('camera-counter')).toBeVisible()
    await fokusBleibt(page, 'camera-counter')
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('camera-counter')).toHaveCount(0)
    await expect(page.getByTestId('setlog-camera')).toBeFocused()
  })

  test('V2: Abschlussblatt nimmt den Fokus, gibt ihn zurück und behält die Eingaben', async ({ page }) => {
    await openDemo(page)
    await page.goto('/plan/uhr')
    await page.getByTestId('clock-start').click()
    await page.getByTestId('clock-finish-hold').press('Enter')
    await fokusBleibt(page, 'finish-sheet')
    await page.getByTestId('finish-rpe-7').click()
    await page.getByTestId('finish-note').fill('zäh')
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('clock-finish')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('finish-note')).toHaveValue('zäh')
    await expect(page.getByTestId('finish-rpe-7')).toHaveAttribute('aria-checked', 'true')
  })
})
