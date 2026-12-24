import { expect, test } from '@playwright/test'
import { openGuest } from './helpers'
import { ergebnisse, messen, profilAngaben, tag, ueberMehr } from './r12-ablauf-helfer'

/**
 * R12.1b – Messen und Auswerten über die Oberfläche: Ausrüstungsfilter (M24),
 * Veränderung gegen den eigenen Messfehler (E03), Verlauf (V02), Analyse (V06),
 * Zusammenfassung (E05) und Datenlage (E11).
 */

test.describe('Ausrüstungsfilter im Katalog (M24)', () => {
  test('Ausrüstung wählen verengt den Katalog, die Auswahl überlebt das Neuladen, Zurücksetzen füllt ihn wieder', async ({ page }) => {
    await openGuest(page)
    await ueberMehr(page, 'Testkatalog')
    await expect(page.getByRole('heading', { level: 1 }).first()).toContainText('Test')
    await page.getByTestId('catalog-show-all').click()
    const anzahl = async () => {
      const text = await page.getByText(/^\d+ Tests$|^\d+ davon mit deiner Ausrüstung$/).first().innerText()
      return Number(text.match(/\d+/)![0])
    }
    const alle = await anzahl()
    expect(alle).toBeGreaterThan(20)

    await page.getByTestId('catalog-filter-open').click()
    await page.getByRole('button', { name: 'Ausrüstung wählen' }).click()
    await page.getByRole('checkbox', { name: 'Stoppuhr' }).check()
    await expect(page.getByText('1 von', { exact: false })).toBeVisible()
    await expect(page.getByText(/davon mit deiner Ausrüstung/)).toBeVisible()
    const mitStoppuhr = await anzahl()
    expect(mitStoppuhr).toBeLessThan(alle)

    // Tests, für die etwas fehlt, verschwinden aus dem allgemeinen Katalog — die Rückfrage «fehlt:» entfällt dort.
    await page.getByRole('checkbox', { name: 'Langhantel' }).check()
    expect(await anzahl()).toBeGreaterThan(mitStoppuhr)

    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByTestId('catalog-filter-open').click()
    await page.getByRole('button', { name: 'Ausrüstung wählen' }).click()
    await expect(page.getByRole('checkbox', { name: 'Stoppuhr' })).toBeChecked()
    await expect(page.getByRole('checkbox', { name: 'Langhantel' })).toBeChecked()

    await page.getByRole('button', { name: 'Auswahl zurücksetzen' }).click()
    expect(await anzahl()).toBe(alle)
  })
})

test.describe('Veränderung gegen den eigenen Messfehler, Verlauf und Analyse (E03, V02, V06)', () => {
  test('eine Messreihe aufbauen: zuerst der Ausgangswert, dann Veränderung im Rauschen, dann eine belegte Veränderung — im Ergebnis, im Verlauf und in der Analyse', async ({ page }) => {
    await openGuest(page)
    await profilAngaben(page, 'Männlich', '1995-03-02')

    // Erste Messung: es gibt noch keine Veränderung.
    await messen(page, 'countermovement_jump', [40], tag(-90))
    await expect(page.getByTestId('development-baseline')).toContainText('Das ist dein Ausgangswert')

    // Weitere Messungen mit üblicher Tagesschwankung.
    await messen(page, 'countermovement_jump', [41], tag(-75))
    await messen(page, 'countermovement_jump', [40], tag(-60))
    await messen(page, 'countermovement_jump', [41], tag(-45))
    // Ein Wert im Rauschen: der Verlauf nennt keine Veränderung.
    await messen(page, 'countermovement_jump', [41.5], tag(-30))
    await expect(page.getByTestId('change-certainty')).toHaveText('Innerhalb der üblichen Schwankung')

    // Navigation: Mehr → Verlauf.
    await ueberMehr(page, 'Verlauf')
    await expect(page.getByRole('heading', { name: 'Countermovement Jump' })).toBeVisible()
    await expect(page.getByTestId('history-verdict')).toHaveAttribute('data-verdict', 'withinNoise')
    await expect(page.getByTestId('history-error')).toContainText('mehr als deine übliche Schwankung')

    // Danach ein deutlich anderer Wert: jetzt ist die Veränderung belegt.
    await messen(page, 'countermovement_jump', [52], tag(0))
    await expect(page.getByTestId('change-certainty')).toHaveText('Besser, mehr als die übliche Schwankung')
    await ueberMehr(page, 'Verlauf')
    await expect(page.getByTestId('history-verdict')).toHaveAttribute('data-verdict', 'improved')
    // Zeitraum wechseln: «1 Monat» zeigt noch die letzte Messung, die erste (vor 90 Tagen) fällt heraus.
    await page.getByRole('radio', { name: '1 Monat' }).click()
    await expect(page.locator('main').getByText('Letzte', { exact: true }).locator('xpath=following-sibling::*[1]')).toContainText('52')

    // Analyse: dieselbe Aussage gegen denselben Messfehler.
    await ueberMehr(page, 'Analyse')
    const zelle = page.getByTestId('analysis-change-countermovement_jump')
    await zelle.scrollIntoViewIfNeeded()
    await expect(zelle).toContainText('%')
    await expect(page.getByTestId('analysis-noise-countermovement_jump')).toContainText(/über|Schwankung|Messfehler|Rauschen/)

    // Nach dem Neuladen unverändert.
    await page.reload({ waitUntil: 'domcontentloaded' })
    expect(await ergebnisse(page)).toHaveLength(6)
  })

  test('ungültige Eingabe: ein Wert ausserhalb des Bereichs wird nicht gespeichert', async ({ page }) => {
    await openGuest(page)
    await page.goto('/tests/countermovement_jump', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/Sprunghöhe/).fill('999')
    await expect(page.getByRole('button', { name: 'Ergebnis speichern' })).toBeDisabled()
    expect(await ergebnisse(page)).toHaveLength(0)
  })
})

test.describe('Kein Gesamtwert (E05) und Datenlage (E11)', () => {
  test('Leistung: ohne Messung «unzureichend», mit gemessenen Tests wächst die Abdeckung, eine Gesamtzahl gibt es nicht', async ({ page }) => {
    await openGuest(page)
    await profilAngaben(page, 'Männlich', '1995-03-02')
    const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
    await nav.getByRole('button', { name: 'Leistung' }).click()
    await expect(page.getByTestId('perf-confidence')).toContainText(/Datenlage: (0 von \d+ Kerntests in den letzten 18 Monaten|0 Tests) gemessen/)
    await expect(page.getByText('0 von 6 Dimensionen')).toBeVisible()

    // Messen in drei verschiedenen Dimensionen.
    await messen(page, 'cooper_12min', [2800])
    await messen(page, 'countermovement_jump', [40])
    await messen(page, 'sprint_30m', [4.3])

    await nav.getByRole('button', { name: 'Leistung' }).click()
    await expect(page.getByTestId('perf-confidence')).not.toContainText(/Datenlage: 0 /)

    // Übersicht: kein Gesamtwert, und nichts verspricht ihn für weitere Messungen.
    await page.getByRole('link', { name: 'Ausführliche Übersicht' }).click()
    await expect(page.getByTestId('overview-profile')).toBeVisible()
    await expect(page.getByTestId('overview-profile')).not.toContainText(/fehlen noch \d+ Achsen|Zusammenfassung/)

    // Datenlage und Abdeckung der Kerntests auch in der Analyse.
    await ueberMehr(page, 'Analyse')
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
  })
})

/**
 * Gespeichert wird «12 Uhr» des Messtags. Wer vorher misst, darf in der
 * Datenlage trotzdem sofort zählen (Kalendertag, nicht Uhrzeit).
 */
test.describe('Datenlage zählt die heutige Messung zu jeder Uhrzeit (E11)', () => {
  test.use({ timezoneId: 'UTC' })
  for (const uhr of ['00:30', '08:00', '13:00'])
    test(`Messung um ${uhr} steht sofort in der Datenlage`, async ({ page }) => {
      await page.clock.install({ time: new Date(`${new Date().toISOString().slice(0, 10)}T${uhr}:00Z`) })
      await page.clock.resume()
      await openGuest(page)
      await messen(page, 'countermovement_jump', [40])
      await page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name: 'Leistung' }).click()
      await expect(page.getByTestId('perf-confidence')).toContainText(/Datenlage: 1 Tests? gemessen/)
    })
})
