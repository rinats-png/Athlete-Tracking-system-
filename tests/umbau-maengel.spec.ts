import { expect, test, type Page } from '@playwright/test'
import { getTest } from '../src/data/testCatalog'
import { isDay, validateTestInput } from '../src/domain/validation'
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
