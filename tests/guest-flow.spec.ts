import { expect, test } from '@playwright/test'
import { openGuest } from './helpers'

/**
 * Der eigene Bestand muss bei abgeschaltetem Abgleich vollständig benutzbar
 * sein: Profil anlegen, Test erfassen, Ergebnis wiederfinden und Daten löschen.
 * Die Test-Fixture nutzt dafür eine synthetische Anmeldung.
 */

test.describe('Gastmodus', () => {
  test('kompletter Durchlauf: Profil, Test, Verlauf, Löschen', async ({ page }) => {
    await openGuest(page)

    // Heute bietet bei leerem Bestand einen begründeten Einstieg in die Diagnostik.
    await expect(page.getByTestId('today-primary')).toHaveAttribute('href', /^\/tests\/[^/]+\/details$/)
    await expect(page.getByText('Hier erscheint dein erster Messwert.')).toBeVisible()

    // 1. Profil anlegen — für Relativkraft und Perzentile nötig
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByLabel('Vorname').fill('Testperson')
    await page.getByRole('radio', { name: 'Männlich' }).click()
    await page.getByLabel('Geburtsdatum').fill('1994-03-11')
    await page.getByLabel('Körpergrösse').fill('181')

    // 2. Körpergewicht als Zeitreihe
    await page.getByLabel('Körpergewicht', { exact: true }).last().fill('83.2')
    await page.getByRole('button', { name: 'Gewicht speichern' }).click()
    await expect(page.getByText('83.2 kg')).toBeVisible()

    // 3. Einen eigenen Test im Katalog wählen und vom Protokoll aus starten.
    await page.goto('/tests', { waitUntil: 'domcontentloaded' })
    await page.getByRole('searchbox', { name: 'Tests durchsuchen' }).fill('back_squat_1rm')
    await page.getByRole('link', { name: /Kniebeuge \(Back Squat\) 1RM/ }).click()
    await expect(page).toHaveURL(/\/tests\/back_squat_1rm\/details$/)
    await page.getByRole('link', { name: 'Test durchführen', exact: true }).click()
    await expect(page).toHaveURL(/\/tests\/back_squat_1rm$/)
    await page.getByLabel(/^Gewicht/).fill('165')
    await page.getByLabel(/^Wiederholungen/).fill('1')

    // Die abgeleiteten Werte erscheinen noch vor dem Speichern.
    await expect(page.getByText('Relativkraft', { exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await page.waitForURL('**/ergebnis/**')

    // 4. Die Auswertung steht — mit dem Wert
    await expect(page.getByText('Kniebeuge (Back Squat) 1RM').first()).toBeVisible()
    await expect(page.getByText('Dein Wert')).toBeVisible()

    // 5. Und in der Übersicht entsteht ein Profil
    await page.goto('/uebersicht', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('Testperson')).toBeVisible()
    // Das Leistungsprofil steht als Orb da — seit dem Umbau auf «Performance
    // OS» ist die Form die Aussage, nicht mehr eine Balkenliste.
    await expect(page.getByRole('img', { name: /Leistungsprofil als Form/ })).toBeVisible()

    // 6. Daten überleben einen Reload — sie liegen lokal
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByText('Testperson')).toBeVisible()

    // 7. Und lassen sich vollständig löschen
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Alle Daten löschen' }).click()
    await page.getByRole('button', { name: 'Ja, löschen' }).click()
    // Ein leerer Bestand führt ehrlich wieder durch den Einstieg.
    await expect(page.getByText('Schritt 1 von 9')).toBeVisible()
  })

  test('es werden keine Netzwerkanfragen an Fremdziele gestellt', async ({ page }) => {
    const external: string[] = []
    page.on('request', (request) => {
      const url = new URL(request.url())
      const ownHost = url.hostname === '127.0.0.1' || url.hostname === 'localhost'
      const isFont = url.hostname.includes('fonts.g')
      // Der eigene Dienst (Anmeldung) ist kein Dritter. Daten gehen dorthin
      // nur über den Abgleich — und der ist im Prüflauf aus (helpers.ts).
      const ownService = url.hostname.endsWith('.supabase.co') && url.pathname.startsWith('/auth/')
      if (!ownHost && !isFont && !ownService) external.push(request.url())
    })

    await openGuest(page)
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/^Distanz/).fill('3200')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await page.waitForURL('**/ergebnis/**')

    // Kein Dritter bekommt etwas, und ohne Abgleich auch der eigene Dienst keine Messwerte.
    expect(external, 'keine Übertragung an Dritte').toEqual([])
  })
})
