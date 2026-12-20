import { expect, test } from '@playwright/test'
import { existsSync } from 'node:fs'
import { openDemo } from './helpers'

/**
 * R11.9: Kamerazähler mit Chromiums künstlicher Kamera (Testbild, keine
 * Person). Bricht die Kamera ab (Berechtigung entzogen, anderes Programm),
 * sagt der Zähler das, statt still einzufrieren. Eigene Datei, weil die
 * Startoptionen des Browsers nur für die ganze Datei gesetzt werden können.
 */
const preinstalled = '/opt/pw-browsers/chromium'
test.use({
  permissions: ['camera'],
  launchOptions: {
    ...(existsSync(preinstalled) ? { executablePath: preinstalled } : {}),
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  },
})

test('Kamera bricht ab: Hinweis statt Standbild, zurück zum Satz', async ({ page }) => {
  test.setTimeout(90_000)
  await openDemo(page)
  await page.goto('/plan/kamera', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('camera-search').fill('Hampel')
  await page.getByTestId('camera-ex-CAM_jumping_jack').click()
  await expect(page.getByTestId('camera-counter')).toBeVisible()
  // Testbild ohne Person: die Aufstellhilfe wartet auf den Körper.
  await expect(page.getByTestId('camera-setup')).toBeVisible({ timeout: 60_000 })
  // Bis zur ersten Erkennung steht «Körper sichtbar …»; unter Last kann das länger als 5 s dauern.
  await expect(page.getByTestId('camera-check-body')).toContainText('Nicht im Bild', { timeout: 30_000 })
  // Ende der Kameraspur, wie es der Browser beim Entzug meldet.
  await page.evaluate(() => {
    const v = document.querySelector('[data-testid="camera-counter"] video') as HTMLVideoElement
    ;(v.srcObject as MediaStream).getVideoTracks().forEach((tr) => tr.dispatchEvent(new Event('ended')))
  })
  await expect(page.getByTestId('camera-unavailable')).toContainText('Die Kamera wurde unterbrochen.')
  await expect(page.getByTestId('camera-lost-done')).toHaveCount(0)
  await page.getByTestId('camera-unavailable').getByRole('button').click()
  await expect(page.getByTestId('setlog-focus')).toBeVisible()
})
