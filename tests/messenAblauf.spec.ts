import { expect, test, type Page } from '@playwright/test'
import { openGuest } from './helpers'
import { getTest } from '../src/data/testCatalog'

/**
 * Messen über die Oberfläche (R11.0): mehrere Versuche mit Wertung (M04),
 * Messbedingungen und Protokollangaben bis zum Ergebnis (M15) und die
 * Plausibilitätsprüfung, die einen Tippfehler am Speichern hindert (M16).
 * Bisher waren diese Regeln nur als Fachlogik geprüft.
 */

const stored = async (page: Page) =>
  JSON.parse((await page.evaluate(() => localStorage.getItem('kydon.data.v1'))) ?? '{}').athletes[0].results

async function dreiVersuche(page: Page, werte: string[]) {
  await page.goto('/tests/five_bound_test', { waitUntil: 'domcontentloaded' })
  for (let i = 0; i < werte.length; i++) await page.getByRole('button', { name: 'Versuch', exact: true }).click()
  for (const [i, w] of werte.entries()) await page.getByLabel(`Versuch ${i + 1}`, { exact: true }).fill(w)
}

const speichern = async (page: Page) => {
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await page.waitForURL('**/ergebnis/**')
}

/** Das gerade gespeicherte Ergebnis — das, dessen Auswertung offen ist. */
const gespeichert = async (page: Page) => {
  const id = new URL(page.url()).pathname.split('/').pop()
  return (await stored(page)).find((r: { id: string }) => r.id === id)
}

test.describe('Mehrere Versuche mit Wertung (M04)', () => {
  test('ungültiger Versuch bleibt stehen, zählt nicht und bleibt als ungültig gespeichert; Mittelwert der gültigen', async ({ page }) => {
    await openGuest(page)
    await dreiVersuche(page, ['11.2', '12.0', '11.5'])
    // Der weiteste Versuch hat die Linie verfehlt.
    await page.getByLabel('Gültigkeit Versuch 2').selectOption({ label: 'Ungültig: Linie verfehlt' })
    const wertung = page.getByRole('radiogroup', { name: 'Wertung' })
    await expect(wertung.getByRole('radio', { name: 'Bester' })).toHaveAttribute('aria-checked', 'true')
    await wertung.getByRole('radio', { name: 'Mittelwert' }).click()
    await expect(page.getByText('Der Leistungswert wird gemittelt.', { exact: false })).toBeVisible()
    await speichern(page)

    const r = await gespeichert(page)
    expect(r.testSlug).toBe('five_bound_test')
    // (11,2 + 11,5) / 2 = 11,35 — der ungültige 12,0 zählt nicht mit.
    expect(r.values.distanceM).toBeCloseTo(11.35, 2)
    expect(r.attemptSelection).toBe('mean')
    expect(r.attempts.map((a: { distanceM: number }) => a.distanceM)).toEqual([11.2, 12, 11.5])
    // Die Markierung geht auch ohne dokumentiertes Protokoll nicht verloren.
    expect(r.protocol.invalidAttempts).toEqual([{ index: 1, reason: 'line_missed' }])
    await expect(page.getByTestId('result-protocol')).toContainText('1 ungültiger Versuch, nicht gewertet')
    // Heute gemessen, Test ohne dokumentiertes Protokoll: kein «gemessen vor Einführung».
    await expect(page.getByTestId('result-protocol')).toContainText('Für diesen Test ist noch kein Protokoll dokumentiert.')
    await expect(page.getByTestId('result-protocol')).not.toContainText('vor Einführung')
  })

  test('die Wertung lässt sich umstellen: Median und Schlechtester', async ({ page }) => {
    await openGuest(page)
    await dreiVersuche(page, ['11.2', '12.0', '10.1'])
    const wertung = page.getByRole('radiogroup', { name: 'Wertung' })
    await wertung.getByRole('radio', { name: 'Median' }).click()
    await expect(page.getByText('Der mittlere Versuch wird gewertet.', { exact: false })).toBeVisible()
    await speichern(page)
    let r = await gespeichert(page)
    expect(r.values.distanceM).toBe(11.2)
    expect(r.attemptSelection).toBe('median')

    await dreiVersuche(page, ['11.2', '12.0', '10.1'])
    await page.getByRole('radiogroup', { name: 'Wertung' }).getByRole('radio', { name: 'Schlechtester' }).click()
    await speichern(page)
    r = await gespeichert(page)
    expect(r.values.distanceM).toBe(10.1)
    expect(r.attemptSelection).toBe('worst')
    expect(r.protocol.invalidAttempts).toEqual([])
  })
})

test.describe('Messbedingungen und Protokollangaben (M15)', () => {
  test('Bedingungen im Einzeltest stehen im Bestand und am Ergebnis', async ({ page }) => {
    await openGuest(page)
    await page.goto('/tests/countermovement_jump', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/Sprunghöhe/).first().fill('40')
    await page.getByRole('button', { name: /Bedingungen/ }).click()
    await page.getByLabel('Untergrund').fill('Hallenboden')
    await page.getByLabel('Temperatur (°C)').fill('18.5')
    await page.getByLabel('Uhrzeit').fill('07:30')
    await page.getByLabel('Ausrüstung / Schuhe').fill('Sprungmatte')
    await page.getByLabel('Trainingsstand').fill('ausgeruht')
    await speichern(page)

    const r = await gespeichert(page)
    expect(r.context).toMatchObject({ surface: 'Hallenboden', temperatureC: 18.5, timeOfDay: '07:30', equipment: 'Sprungmatte', trainingStatus: 'ausgeruht' })
    const line = page.getByTestId('result-context')
    await expect(line).toContainText('Bedingungen')
    await expect(line).toContainText('Untergrund: Hallenboden')
    await expect(line).toContainText('Temperatur (°C): 18,5')
    await expect(line).toContainText('Uhrzeit: 07:30')
    await expect(line).toContainText('Ausrüstung / Schuhe: Sprungmatte')
    await expect(line).toContainText('Trainingsstand: ausgeruht')
    // Nach dem Neuladen unverändert.
    await page.reload()
    await expect(page.getByTestId('result-context')).toContainText('Untergrund: Hallenboden')
  })

  test('ohne Bedingungen keine leere Zeile', async ({ page }) => {
    await openGuest(page)
    await page.goto('/tests/countermovement_jump', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/Sprunghöhe/).first().fill('40')
    await speichern(page)
    await expect(page.getByTestId('result-context')).toHaveCount(0)
  })

  test('Protokollangaben: Methode, Testleiter, Abweichung und Abbruchgrund am Ergebnis', async ({ page }) => {
    await openGuest(page)
    await page.goto('/tests/back_squat_1rm', { waitUntil: 'domcontentloaded' })
    const fields = page.getByTestId('protocol-fields')
    await page.getByLabel(/^Gewicht/).fill('120')
    await page.getByLabel(/^Wiederholungen/).fill('3')
    await fields.getByLabel('Messmethode').selectOption('estimated_e1rm')
    await fields.getByLabel('Testleiter').fill('B. Beispiel')
    await fields.getByLabel('Abweichung vom Protokoll').fill('ohne Sicherheitsablage')
    await fields.getByLabel('Abbruchgrund').fill('Rücken zieht')
    await speichern(page)

    const r = await gespeichert(page)
    expect(r.protocol).toMatchObject({ version: '1.0', method: 'estimated_e1rm', tester: 'B. Beispiel', deviation: 'ohne Sicherheitsablage', abortReason: 'Rücken zieht' })
    const line = page.getByTestId('result-protocol')
    await expect(line).toContainText('Protokoll v1.0')
    await expect(line).toContainText('Geschätztes 1RM (Epley)')
    await expect(line).toContainText('Testleiter: B. Beispiel')
    await expect(line).toContainText('Abweichung vom Protokoll: ohne Sicherheitsablage')
    await expect(line).toContainText('Abbruchgrund: Rücken zieht')
  })
})

test.describe('Plausibilitätsprüfung der Eingaben (M16)', () => {
  const max = getTest('back_squat_1rm')!.fields.find((f) => f.key === 'loadKg')!.max!

  test('ein Tippfehler jenseits der Feldgrenze sperrt das Speichern, die Korrektur gibt es frei', async ({ page }) => {
    await openGuest(page)
    await page.goto('/tests/back_squat_1rm', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/^Wiederholungen/).fill('1')
    await page.getByLabel(/^Gewicht/).fill('1650')
    await expect(page.getByText(`Höchstens ${max} kg`)).toBeVisible()
    const save = page.getByRole('button', { name: 'Ergebnis speichern' })
    await expect(save).toBeDisabled()
    await expect(page.getByText('Bitte die markierten Felder korrigieren')).toBeVisible()
    // Nichts ist gespeichert.
    expect(await stored(page)).toHaveLength(0)

    await page.getByLabel(/^Gewicht/).fill('165')
    await expect(page.getByText(`Höchstens ${max} kg`)).toHaveCount(0)
    await expect(save).toBeEnabled()
    await speichern(page)
    const r = await gespeichert(page)
    expect(r.values.loadKg).toBe(165)
  })

  test('ein Pflichtfeld fehlt: Speichern bleibt gesperrt und das Feld ist benannt', async ({ page }) => {
    await openGuest(page)
    await page.goto('/tests/back_squat_1rm', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/^Wiederholungen/).fill('1')
    await expect(page.getByText('Pflichtfeld').first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Ergebnis speichern' })).toBeDisabled()
  })

  test('Wiederholungen mit Komma werden abgewiesen', async ({ page }) => {
    await openGuest(page)
    await page.goto('/tests/back_squat_1rm', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/^Gewicht/).fill('120')
    await page.getByLabel(/^Wiederholungen/).fill('2.5')
    await expect(page.getByText('Nur ganze Zahlen')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Ergebnis speichern' })).toBeDisabled()
  })
})
