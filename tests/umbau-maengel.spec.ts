import { expect, test, type Page } from '@playwright/test'
import { getTest } from '../src/data/testCatalog'
import { isDay, validateTestInput, valueIssues } from '../src/domain/validation'
import { kioskResult } from '../src/domain/kiosk'
import { openGuest } from './helpers'

/** Mängel der unabhängigen Abnahme vom 22.12.2026, je Mangel ein Regressionsfall. Fiktive Daten. */

const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))

test.describe('M2: leeres Messdatum', () => {
  test('ein geleertes Datum ist ein Fehler, kein Datum', () => {
    expect(['', '2026', '0002-01-01', '2026-13-01', '2026-05-01'].map(isDay)).toEqual([false, false, false, false, true])
    const issues = validateTestInput(getTest('cooper_12min')!, { distanceM: 2800 }, { performedOn: '' })
    expect(issues).toContainEqual(expect.objectContaining({ field: 'performedOn', severity: 'error', messageKey: 'validation.date' }))
  })

  test('das Formular meldet das leere Datum und speichert nach der Korrektur', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await openGuest(page)
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/^Distanz/).fill('2800')
    await page.locator('#messdatum').fill('')
    const save = page.getByRole('button', { name: 'Ergebnis speichern' })
    await expect(page.locator('#messdatum-fehler')).toHaveText('Bitte ein gültiges Datum eintragen')
    await expect(save).toBeDisabled()
    await page.locator('#messdatum').fill('2026-05-01')
    await save.click()
    await page.waitForURL('**/ergebnis/**')
    expect((await stored(page)).athletes[0].results[0].performedAt).toContain('2026-05-01')
    expect(errors).toEqual([])
  })

  test('auch Beobachtung und Termin nehmen kein leeres Datum an', async ({ page }) => {
    await openGuest(page)
    for (const path of ['/beobachtung', '/diagnostik/neu']) {
      await page.goto(path, { waitUntil: 'domcontentloaded' })
      await page.locator('input[type="date"]').first().fill('')
      await expect(page.getByText('Bitte ein gültiges Datum eintragen'), path).toBeVisible()
    }
  })
})

/** Coachbestand: Eigenprofil plus eine Person. */
async function coach(page: Page) {
  await openGuest(page)
  await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const own = store.athletes[0]
    store.role = 'coach'
    store.athletes = [own, { ...own, id: 'p-1', name: 'Ida', results: [], audit: [] }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
}
const valuesOf = async (page: Page, index = 1) =>
  (await stored(page)).athletes[index].results.map((r: { values: Record<string, number> }) => Object.values(r.values)[0])

test.describe('M11: unmögliche Werte', () => {
  test('Kiosk: ein gewerteter Versuch ausserhalb der Katalogspanne ergibt kein Ergebnis', () => {
    expect(kioskResult('grip_strength', [{ value: 4000, valid: true }])).toBeNull()
    expect(kioskResult('grip_strength', [{ value: 40, valid: true }, { value: 4000, valid: true }])).toBeNull()
    // Als ungültig markiert bleibt der Rohwert stehen und zählt nicht.
    expect(kioskResult('grip_strength', [{ value: 40, valid: true }, { value: 4000, valid: false }])?.values).toEqual({ gripKg: 40 })
    expect(valueIssues(getTest('grip_strength')!, 'gripKg', 4000)[0].messageKey).toBe('validation.max')
  })

  test('Kiosk: 4000 kg werden gemeldet und nicht gespeichert', async ({ page }) => {
    await coach(page)
    await page.goto('/trainer/kiosk?test=grip_strength&tag=2026-05-01', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('kiosk-athlete-p-1').click()
    await page.getByTestId('kiosk-input-1').fill('4000')
    await expect(page.getByTestId('kiosk-attempt-1').getByRole('alert')).toHaveText('Höchstens 120 kg')
    await expect(page.getByTestId('kiosk-save')).toBeDisabled()
    await page.getByTestId('kiosk-input-1').fill('40')
    await page.getByTestId('kiosk-save').click()
    await expect(page.getByTestId('kiosk-all-done')).toBeVisible()
    expect(await valuesOf(page)).toEqual([40])
  })

  test('Gruppentest: 4000 kg und ein leeres Datum sperren das Speichern', async ({ page }) => {
    await coach(page)
    await page.goto('/trainer/gruppentest?test=grip_strength&tag=2026-05-01', { waitUntil: 'domcontentloaded' })
    const save = page.getByRole('button', { name: /Werte speichern/ })
    await page.getByLabel('Ida').fill('4000')
    await expect(page.getByRole('alert')).toHaveText('Höchstens 120 kg')
    await expect(save).toBeDisabled()
    await page.getByLabel('Ida').fill('40')
    await page.locator('input[type="date"]').fill('')
    await expect(page.getByRole('alert')).toHaveText('Bitte ein gültiges Datum eintragen')
    await expect(save).toBeDisabled()
    await page.locator('input[type="date"]').fill('2026-05-01')
    await save.click()
    await expect(page.getByText('1 von 1')).toBeVisible()
    expect(await valuesOf(page)).toEqual([40])
  })

  test('die nachträgliche Korrektur umgeht die Grenzen nicht', async ({ page }) => {
    await openGuest(page)
    await page.goto('/tests/grip_strength', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/^Griffkraft/).first().fill('40')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await page.waitForURL('**/ergebnis/**')
    await page.getByRole('button', { name: 'Wert korrigieren' }).click()
    const form = page.locator('form').filter({ has: page.locator('input[type="date"]') })
    await form.locator('input[inputmode="decimal"]').first().fill('4000')
    await expect(form.getByRole('alert')).toHaveText('Höchstens 120 kg')
    await expect(form.locator('button[type="submit"]')).toBeDisabled()
    await form.locator('input[inputmode="decimal"]').first().fill('41')
    await form.locator('button[type="submit"]').click()
    await expect.poll(() => valuesOf(page, 0)).toEqual([41])
  })
})
