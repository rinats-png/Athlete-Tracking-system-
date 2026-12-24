import { expect, test, type Page } from '@playwright/test'
import { openDemo } from './helpers'

/**
 * Vollbild der Satzerfassung mit unlesbarem Gewicht: die Bühne hat kein
 * Textfeld und macht die Seite dahinter `inert`. Plus und «Satz fertig»
 * müssen sie darum zuerst schliessen und dann im Feld landen; vorher ging der
 * Sprung verloren und man stand ohne Eingabestelle da.
 */
async function buehneMitUnlesbarem(page: Page) {
  await openDemo(page)
  await page.addInitScript(() => localStorage.setItem('kydon.workout.startCard', 'on'))
  await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('free-name').fill('Probe')
  await page.getByTestId('free-search').fill('Kniebeuge')
  await page.locator('[data-testid^="free-add-EX_"]').first().click()
  await page.getByTestId('free-build-start').click()
  await expect(page.getByTestId('free-player')).toBeVisible()
  const zu = page.getByTestId('setlog-stage-close').first()
  if (await zu.isVisible().catch(() => false)) await zu.click()
  await page.getByTestId('setlog-0-0-reps').fill('5')
  await page.getByTestId('setlog-0-0-weightKg').fill('90kg')
  await page.getByTestId('setlog-stage-open').click()
  await expect(page.getByTestId('setlog-stage-weightKg')).toContainText('90kg')
}

test('Plus im Vollbild springt ans unlesbare Gewicht, der Text bleibt stehen', async ({ page }) => {
  await buehneMitUnlesbarem(page)
  await page.getByTestId('setlog-stage-weightKg').click()
  await page.getByTestId('setlog-stage-plus-weightKg').click()
  await expect(page.getByTestId('setlog-stage')).toHaveCount(0)
  await expect(page.getByTestId('setlog-focus-weightKg')).toBeFocused()
  await expect(page.getByTestId('setlog-focus-weightKg')).toHaveValue('90kg')
})

test('«Satz fertig» im Vollbild hakt Unlesbares nicht ab und springt ans Feld', async ({ page }) => {
  await buehneMitUnlesbarem(page)
  await page.getByTestId('setlog-stage-done').click()
  await expect(page.getByTestId('setlog-stage')).toHaveCount(0)
  await expect(page.getByTestId('setlog-tick-0-0')).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('[data-testid="setlog-0-0-weightKg"]:focus, [data-testid="setlog-focus-weightKg"]:focus')).toHaveCount(1)
})
