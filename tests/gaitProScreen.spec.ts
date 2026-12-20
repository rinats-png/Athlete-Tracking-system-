import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'

/**
 * Laufanalyse R12.10, Bildschirm: im Demo-Modus läuft der künstliche Läufer
 * durch dieselbe Kette wie ein Video (Zeitbasis, Perspektive, Messkette,
 * Fehlerband mit Kinematik, Profil). So lässt sich die Ergebnisansicht ohne
 * Kamera und ohne Posenmodell prüfen. Kein Speichern für künstliche Läufer.
 */

test.describe('Laufanalyse: Ergebnis (künstlicher Läufer im Demo-Modus)', () => {
  test.setTimeout(120_000)

  test('Seitenansicht: Zeiten, Winkel mit Band, Kurven, Abschnitte, Zeitbasis; Perspektive umstellen', async ({ page }) => {
    await openDemo(page)
    await page.goto('/training/laufanalyse')
    await expect(page.getByTestId('run-analysis')).toBeVisible()
    await page.getByTestId('gait-demo').click()
    await expect(page.getByTestId('gait-result')).toBeVisible({ timeout: 90_000 })

    // klar als künstlich markiert, nicht speicherbar
    await expect(page.getByTestId('gait-synthetic')).toBeVisible()
    await expect(page.getByTestId('gait-save')).toHaveCount(0)

    // Perspektive erkannt, Umgebung aus der Bewegung (Kamera zieht mit → bleibt im Bild)
    await expect(page.getByTestId('gait-view')).toContainText('seitlich')
    await expect(page.getByTestId('gait-view').getByRole('radio', { name: 'Laufband' })).toHaveAttribute('aria-checked', 'true')

    // 120 Bilder/s: Kontakt- und Flugzeit gezeigt, mit ± Band
    await expect(page.getByTestId('gait-row-cadence')).toContainText('±')
    await expect(page.getByTestId('gait-row-contact')).toContainText('ms')
    await expect(page.getByTestId('gait-row-flight')).toContainText('±')
    // Schrittlänge nur mit Geschwindigkeit
    await expect(page.getByTestId('gait-row-step')).toContainText('Nur mit Geschwindigkeit')

    // Winkel über den Schrittzyklus, je mit Band, und die Kurve
    const kin = page.getByTestId('gait-kin')
    await expect(kin.getByTestId('gait-row-kneeSwingMax')).toContainText('°')
    await expect(kin.getByTestId('gait-row-thighBackMax')).toContainText('±')
    await expect(kin.getByTestId('gait-row-trunkMean')).toContainText('±')
    await expect(kin.getByTestId('gait-row-pelvisRangeRel')).toContainText('%')
    await expect(page.getByTestId('gait-curve-chart').locator('svg')).toBeVisible()
    await expect(page.getByTestId('gait-curve-chart').locator('svg')).toHaveAttribute('aria-label', /Knie/)
    await page.getByTestId('gait-curves').getByRole('radio', { name: 'Rumpf' }).click()
    await expect(page.getByTestId('gait-curve-chart').locator('svg')).toHaveAttribute('aria-label', /Rumpf/)

    // Seiten und Gleichmäßigkeit: Urteil nur gegen die Messunsicherheit
    await expect(page.getByTestId('gait-row-stepAsym')).toContainText(/Messunsicherheit/)
    await expect(page.getByTestId('gait-row-stepSd')).toContainText('Messgrenze')

    // Anfang/Ende: der Läufer neigt den Rumpf im Lauf zunehmend (0,6°/s)
    await expect(page.getByTestId('gait-section-trunkMean')).toContainText('größer als die Messunsicherheit')
    await expect(page.getByTestId('gait-section-cadence')).toContainText('im Bereich der Messunsicherheit')

    // Zeitbasis und Zuverlässigkeit
    await expect(page.getByTestId('gait-time-effective')).toContainText('120')
    await expect(page.getByTestId('gait-time-missing')).toContainText('0')
    await expect(page.getByTestId('gait-time-slow')).toContainText('keine')

    // Perspektive von Hand auf «von hinten»: Winkel nicht bestimmbar, Becken
    // trotz Wahl nicht (Hüften liegen im Bild übereinander)
    await page.getByTestId('gait-view').getByRole('radio', { name: 'von hinten' }).click()
    await expect(page.getByTestId('gait-result')).toBeVisible({ timeout: 60_000 })
    await expect(page.getByTestId('gait-kin')).toContainText('nicht bestimmbar')
    await expect(page.getByTestId('gait-row-pelvicObliquity')).toContainText('nicht bestimmbar')
    await expect(page.getByTestId('gait-row-contact')).toContainText('nicht bestimmbar')
    await expect(page.getByTestId('gait-row-cadence')).toContainText('±')
  })

  test('Neues Video: zurück zum Start, kein Vergleich mit einem künstlichen Läufer', async ({ page }) => {
    await openDemo(page)
    await page.goto('/training/laufanalyse')
    await page.getByTestId('gait-demo').click()
    await expect(page.getByTestId('gait-result')).toBeVisible({ timeout: 90_000 })
    await page.getByTestId('gait-again').click()
    await expect(page.getByTestId('gait-hints')).toContainText('Von vorn oder hinten')
    await page.getByTestId('gait-demo').click()
    await expect(page.getByTestId('gait-result')).toBeVisible({ timeout: 90_000 })
    await expect(page.getByTestId('gait-compare')).toHaveCount(0)
  })
})
