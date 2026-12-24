import { expect, test, type Page } from '@playwright/test'
import { openDemo } from './helpers'

/**
 * Laufende Uhr: «Zum Beenden halten». Ein kurzer Druck beendet nichts, Halten
 * führt in den Abschluss. Ohne Halten (Tastatur, Vorleser) führt derselbe Weg
 * in den Abschluss, der sich abbrechen lässt.
 */
async function laeuft(page: Page) {
  await openDemo(page)
  await page.goto('/plan/uhr', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('clock-start').click()
  await expect(page.getByTestId('clock-run')).toBeVisible()
}

test('kurzer Druck beendet nicht, Halten schon', async ({ page }) => {
  await laeuft(page)
  const halten = page.getByTestId('clock-finish-hold')
  await halten.click()
  await expect(page.getByTestId('finish-sheet')).toHaveCount(0)
  await expect(page.getByTestId('clock-run')).toHaveAttribute('data-paused', 'false')
  const box = (await halten.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await expect(page.getByTestId('finish-sheet')).toBeVisible()
  await page.mouse.up()
})

test('Tastatur: Eingabetaste öffnet den Abschluss, der sich abbrechen lässt; der Weg ist beschrieben', async ({ page }) => {
  await laeuft(page)
  const halten = page.getByTestId('clock-finish-hold')
  await expect(halten).toHaveAccessibleDescription(/Eingabetaste/)
  await halten.press('Enter')
  await expect(page.getByTestId('finish-sheet')).toBeVisible()
  await page.getByTestId('finish-continue').click()
  await expect(page.getByTestId('finish-sheet')).toHaveCount(0)
  await expect(page.getByTestId('clock-run')).toBeVisible()
})

test('Escape schliesst das Abschlussblatt und beendet nichts', async ({ page }) => {
  await laeuft(page)
  await page.getByTestId('clock-finish-hold').press('Enter')
  await expect(page.getByTestId('finish-sheet')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('finish-sheet')).toHaveCount(0)
  await expect(page.getByTestId('clock-run')).toBeVisible()
})
