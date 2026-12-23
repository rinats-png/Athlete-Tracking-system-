import { expect, test, type Page } from '@playwright/test'
import { openDemo, readDict } from './helpers'

/**
 * Keine zusammengefassten Kunstzahlen in der Anzeige (Produktdoktrin §9, §10, §14).
 * Was statt einer Zahl steht, ist abzählbar: benannte Lücken und Anzahlen.
 */

const SPRACHEN = ['de', 'en', 'es', 'fr', 'nl', 'da', 'sv', 'nb']

async function alsTrainer(page: Page) {
  await openDemo(page)
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    d.role = 'coach'
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  })
}

test.describe('Trainernachweis ohne Median über Tests', () => {
  test('die Kennzahlen nennen nur Anzahlen', async ({ page }) => {
    await alsTrainer(page)
    await page.goto('/trainer/nachweis', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('proof-stats')).toBeVisible()
    await expect(page.getByTestId('proof-stats')).not.toContainText(/Median|%/)
  })
})

test('der tote Text «Kydon-Index» ist in keiner Sprache mehr', () => {
  for (const sprache of SPRACHEN) expect.soft(readDict(sprache).body?.index, sprache).toBeUndefined()
})
