import { expect, test } from '@playwright/test'
import { openGuest } from './helpers'
import { bestand, messen, tagebuchEintrag, tag, ueberMehr } from './r12-ablauf-helfer'

/**
 * R12.1b – Tagebuch, Belastung und Ermüdungsresistenz über die Oberfläche:
 * Belastung 7/28/90 Tage und Monotonie (D06), Tageskontext gegen die eigene
 * Bandbreite (D08), Ermüdungsresistenz aus Tests (E13).
 */

test.describe('Tagebuch → Belastung und Tageskontext (D06, D08)', () => {
  test('zehn Tage eintragen: Tageskontext bekommt eine Bandbreite und meldet einen abweichenden Tag; die Belastung rechnet Summen, Monotonie und Strain aus den Einheiten; alles überlebt das Neuladen', async ({ page }) => {
    test.setTimeout(120_000)
    await openGuest(page)
    await ueberMehr(page, 'Tagebuch')
    // Davor: keine Bandbreite, nichts erfunden.
    await expect(page.getByText('Noch keine Bandbreite — dafür braucht es mindestens 7 Einträge in 28 Tagen.')).toBeVisible()

    // Neun Tage zurückgehen und von dort vorwärts eintragen.
    for (let i = 0; i < 9; i++) await page.getByRole('button', { name: 'Vortag' }).click()
    for (let i = 0; i < 9; i++) {
      await tagebuchEintrag(page, {
        energie: 3,
        schlaf: '7',
        einheit: i % 2 === 0 ? { art: 'Kraft', dauer: '60', rpe: 7 } : undefined,
      })
      // Ein Tag nur mit Check-in ist nicht dokumentiert: erst der Ruhetag macht ihn zum Datenpunkt.
      if (i % 2 === 1) await page.getByRole('button', { name: 'Ruhetag', exact: true }).click()
      await page.getByRole('button', { name: 'Nächster Tag' }).click()
    }
    // Heute: deutlich schlechter als üblich.
    await tagebuchEintrag(page, { energie: 1, schlaf: '3.5' })
    await page.getByRole('button', { name: 'Ruhetag', exact: true }).click()

    await expect(page.getByText('2 von 2 Angaben ausserhalb deiner üblichen Bandbreite.')).toBeVisible()
    await expect(page.getByText('üblich 7,0 h')).toBeVisible()
    await expect(page.getByText(/darunter/).first()).toBeVisible()
    // Der Hinweis bleibt beschreibend: keine Trainingsfreigabe, keine Bewertung.
    await expect(page.getByText(/keine Trainingsfreigabe und keine gesundheitliche Bewertung/)).toBeVisible()

    // Gespeichert (Bestand) …
    const tage = (await bestand(page)).athletes[0].diary as Array<{ day: string; sessions: unknown[] }>
    expect(tage).toHaveLength(10)
    expect(tage.filter((d) => d.sessions.length > 0)).toHaveLength(5)

    // … und in der Belastung wiederzufinden: 3 Einheiten à 60 min × RPE 7 in den letzten 7 Tagen.
    await ueberMehr(page, 'Belastung')
    const summen = page.getByTestId('load-sums')
    await expect(summen).toContainText('1.260 AU')
    await expect(summen).toContainText('2.100 AU')
    await expect(page.getByText('Monotonie', { exact: true })).toBeVisible()
    await expect(page.getByText('Strain', { exact: true })).toBeVisible()
    // Ohne 90-Tage-Basis kein Wert statt einer erfundenen Zahl.
    await expect(summen).toContainText('noch kein Wert')
    // Keine Ampel, kein Verletzungsrisiko.
    await expect(page.getByText(/Keine Ampel, kein Verletzungsrisiko/)).toBeVisible()

    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('load-sums')).toContainText('1.260 AU')
  })

  test('ungültige Eingabe im Tagebuch (Regression): Schlaf über 24 h und Gewicht über 400 kg werden markiert und nicht gespeichert; ein gültiger Wert danach schon', async ({ page }) => {
    await openGuest(page)
    await ueberMehr(page, 'Tagebuch')
    const schlaf = page.getByLabel('Schlaf', { exact: true })
    await schlaf.fill('30')
    await expect(page.getByRole('alert').filter({ hasText: 'Höchstens 24 h' })).toBeVisible()
    await page.getByLabel('Gewicht', { exact: true }).fill('500')
    await expect(page.getByRole('alert').filter({ hasText: 'Höchstens 400 kg' })).toBeVisible()
    await page.waitForTimeout(400)
    const leer = (await bestand(page)).athletes[0].diary as Array<{ sleepHours: number | null; weightKg: number | null }>
    expect(leer.every((d) => d.sleepHours == null && d.weightKg == null)).toBe(true)

    await schlaf.fill('7.5')
    await expect(page.getByRole('alert').filter({ hasText: 'Höchstens 24 h' })).toHaveCount(0)
    await expect.poll(async () => ((await bestand(page)).athletes[0].diary as Array<{ sleepHours: number | null }>)[0]?.sleepHours).toBe(7.5)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByLabel('Schlaf', { exact: true })).toHaveValue('7,5')
  })
})

test.describe('Ermüdungsresistenz aus Tests (E13)', () => {
  test('Belastung ohne Test erklärt, welche Tests die Zahl liefern; mit einer Messreihe steht der Erhalt in Prozent und das Urteil gegen die eigene Streuung da', async ({ page }) => {
    test.setTimeout(120_000)
    await openGuest(page)
    await ueberMehr(page, 'Belastung')
    await expect(page.getByTestId('durability')).toContainText('Die Zahl kommt aus Tests')
    // Der Hinweis führt in den Test.
    await page.getByTestId('durability').getByRole('link', { name: 'Ermüdungszirkel 4 × 30 s' }).click()
    await expect(page.getByRole('heading', { name: 'Ermüdungszirkel 4 × 30 s' })).toBeVisible()
    // Pflichtfelder: ohne Satz 4 geht nichts durch.
    await page.getByLabel(/Satz 1/).fill('30')
    await expect(page.getByRole('button', { name: 'Ergebnis speichern' })).toBeDisabled()

    // Messreihe: vier ähnliche Messungen (Satz 4 ≈ 80 % von Satz 1), dann zwei deutlich schwächere.
    const reihe: Array<[number, number[]]> = [
      [-90, [30, 28, 26, 24]],
      [-75, [30, 29, 27, 25]],
      [-60, [30, 28, 26, 24]],
      [-45, [30, 29, 27, 25]],
      [-14, [30, 25, 21, 18]],
      [0, [30, 24, 20, 17]],
    ]
    for (const [offset, saetze] of reihe) await messen(page, 'fatigue_circuit_4x30s', saetze, tag(offset))

    await ueberMehr(page, 'Belastung')
    const zeile = page.getByTestId('durability').locator('li[data-source="fatigue_circuit_4x30s"]')
    await expect(zeile).toBeVisible()
    await expect(zeile).toContainText('56,7')
    await expect(zeile).toHaveAttribute('data-verdict', 'worsened')

    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('durability').locator('li[data-source="fatigue_circuit_4x30s"]')).toHaveAttribute('data-verdict', 'worsened')
  })
})
