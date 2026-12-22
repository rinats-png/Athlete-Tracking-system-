import { expect, test } from '@playwright/test'
import { existsSync } from 'node:fs'
import { openDemo } from './helpers'

/**
 * R12.8: Technik-Rückmeldung im Kamerazähler mit Chromiums künstlicher
 * Kamera (Testbild, keine Person — es wird nichts gezählt, die Zahl kommt
 * über +1). Geprüft wird die Oberfläche: Markierungen abschaltbar, Ton und
 * Sprache von Haus aus aus, Zusammenfassung nach dem Satz und Übernahme ins
 * Satz-Log. Eigene Datei, weil die Startoptionen des Browsers nur für die
 * ganze Datei gesetzt werden können (wie cameraFake.spec.ts).
 */
const preinstalled = '/opt/pw-browsers/chromium'
test.use({
  permissions: ['camera'],
  launchOptions: {
    ...(existsSync(preinstalled) ? { executablePath: preinstalled } : {}),
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  },
})

async function startCounting(page: import('@playwright/test').Page) {
  await openDemo(page)
  await page.goto('/plan/kamera', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('camera-search').fill('Hampel')
  await page.getByTestId('camera-ex-CAM_jumping_jack').click()
  await expect(page.getByTestId('camera-counter')).toBeVisible()
  await expect(page.getByTestId('camera-setup')).toBeVisible({ timeout: 60_000 })
  await page.getByTestId('camera-start-anyway').click()
  await expect(page.getByTestId('camera-count')).toBeVisible()
}

test('Rückmeldung: Markierungen abschaltbar, Ton und Sprache aus, Zusammenfassung nach dem Satz', async ({ page }) => {
  test.setTimeout(90_000)
  await startCounting(page)
  await expect(page.getByTestId('feedback-overlay')).toHaveCount(1)

  await page.getByTestId('feedback-settings').click()
  await expect(page.getByTestId('feedback-panel')).toBeVisible()
  await expect(page.getByTestId('feedback-toggle-overlay')).toBeChecked()
  await expect(page.getByTestId('feedback-toggle-angles')).not.toBeChecked()
  await expect(page.getByTestId('feedback-toggle-tone')).not.toBeChecked()
  await expect(page.getByTestId('feedback-toggle-speech')).not.toBeChecked()
  await expect(page.getByTestId('feedback-toggle-summary')).toBeChecked()
  // Hampelmann ist Körpergewicht: kein Hinweis auf die schwere Übung.
  await expect(page.getByTestId('feedback-heavy')).toHaveCount(0)

  // Markierungen aus: die Fläche verschwindet, die Wahl bleibt auf dem Gerät.
  await page.getByTestId('feedback-toggle-overlay').uncheck()
  await expect(page.getByTestId('feedback-overlay')).toHaveCount(0)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.feedback.v1') ?? '{}'))).toMatchObject({ overlay: false, tone: false, speech: false, summary: true })
  await page.getByTestId('feedback-toggle-overlay').check()
  await expect(page.getByTestId('feedback-overlay')).toHaveCount(1)
  await page.getByTestId('feedback-settings').click()
  await expect(page.getByTestId('feedback-panel')).toHaveCount(0)

  // Satz fertig: erst die Zusammenfassung, dann ins Satz-Log.
  await expect(page.getByTestId('setlog-count')).toContainText('0')
  await page.getByRole('button', { name: '+1' }).click()
  await page.getByTestId('camera-done').click()
  const sum = page.getByTestId('feedback-summary')
  await expect(sum).toBeVisible()
  await expect(sum).toContainText('Satz im Überblick')
  await expect(sum).toContainText('Schätzung aus dem Kamerabild')
  await expect(page.getByTestId('feedback-summary-done')).toContainText('1')
  // Von Hand +1: Zeile und Knopf widersprechen sich nicht (Kamera 0, übernommen 1).
  await expect(page.getByTestId('feedback-summary-count')).toHaveText('Kamera: 0 gezählt · von Hand auf 1 geändert')
  await expect(page.getByTestId('feedback-summary-rulenote')).toContainText('KYDON-Regel, nicht wissenschaftlich geprüft')
  await page.getByTestId('feedback-summary-done').click()
  await expect(page.getByTestId('camera-counter')).toHaveCount(0)
  await expect(page.getByTestId('setlog-count')).toContainText('1')
})

test('Zusammenfassung abgeschaltet: «Satz fertig» übernimmt direkt', async ({ page }) => {
  test.setTimeout(90_000)
  await startCounting(page)
  await page.getByTestId('feedback-settings').click()
  await page.getByTestId('feedback-toggle-summary').uncheck()
  await page.getByTestId('feedback-settings').click()
  await page.getByRole('button', { name: '+1' }).click()
  await page.getByTestId('camera-done').click()
  await expect(page.getByTestId('feedback-summary')).toHaveCount(0)
  await expect(page.getByTestId('camera-counter')).toHaveCount(0)
  await expect(page.getByTestId('setlog-count')).toContainText('1')
})
