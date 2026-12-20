import { expect, test } from '@playwright/test'
import { existsSync } from 'node:fs'
import { openDemo } from './helpers'

/**
 * R12.7: Kalibrierung in der Oberfläche — erreichbar aus dem Kamera-
 * Schnellstart, überspringbar, mit Chromiums künstlicher Kamera (Testbild,
 * keine Person): die Qualitätsprüfung nennt das Problem, es entsteht kein
 * Datensatz, Abbrechen führt zurück. Eigene Datei, weil die Startoptionen
 * des Browsers nur für die ganze Datei gesetzt werden können.
 */
const preinstalled = '/opt/pw-browsers/chromium'
test.use({
  permissions: ['camera'],
  launchOptions: {
    ...(existsSync(preinstalled) ? { executablePath: preinstalled } : {}),
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  },
})

test('Kalibrierung: aus dem Schnellstart erreichbar und überspringbar', async ({ page }) => {
  await openDemo(page)
  await page.goto('/plan/kamera', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('calib-link')).toContainText('Kamera kalibrieren (freiwillig)')
  await page.getByTestId('calib-link').click()
  await expect(page.getByTestId('calib-screen')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kalibrieren')
  await expect(page.getByTestId('calib-saved')).toContainText('Noch keine Kalibrierung.')
  await expect(page.getByRole('radio', { name: 'Seitlich' })).toBeChecked()
  await page.getByTestId('calib-skip').click()
  await expect(page).toHaveURL(/\/plan\/kamera$/)
  await expect(page.getByTestId('camera-start')).toBeVisible()
})

test('Kalibrierung ohne Person im Bild: Hinweis statt Datensatz, Abbrechen führt zurück', async ({ page }) => {
  test.setTimeout(90_000)
  await openDemo(page)
  await page.goto('/plan/kamera/kalibrierung', { waitUntil: 'domcontentloaded' })
  await page.getByRole('radio', { name: 'Von vorn' }).click()
  await page.getByTestId('calib-start').click()
  await expect(page.getByTestId('calib-camera')).toBeVisible()
  await expect(page.getByTestId('calib-stand')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('calib-stand')).toContainText('Gesicht zur Kamera')
  await expect(page.getByTestId('calib-issue')).toHaveText('Noch kein Körper im Bild.')
  await page.waitForTimeout(3500)
  await expect(page.getByTestId('calib-done')).toHaveCount(0)
  await page.getByTestId('calib-close').click()
  await expect(page.getByTestId('calib-screen')).toBeVisible()
  await expect(page.getByTestId('calib-saved')).toContainText('Noch keine Kalibrierung.')
  // Kamera ist wieder frei: kein Videoelement mehr mit laufender Spur.
  await expect(page.locator('video')).toHaveCount(0)
})
