import { expect, test, type Page } from '@playwright/test'
import { openDemo } from './helpers'

/**
 * Befund E-10 (`docs/sprint/FORMELBEFUNDE-NEUN-BEREICHE.md`): Im Gruppentest
 * fehlten bei 23 Tests die Pflichtangaben neben dem Hauptwert. Zwei Lasten
 * galten dann als dieselbe Messung, der Koppeltest hatte keine Radzeit.
 */

async function group(page: Page, slug: string) {
  await page.goto(`/trainer/gruppentest?test=${slug}`, { waitUntil: 'domcontentloaded' })
  const row = page.locator('[data-testid^="group-row-"]').first()
  await expect(row).toBeVisible()
  return row
}

test.beforeEach(async ({ page }) => {
  await openDemo(page)
  await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    store.role = 'coach'
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
})

test('Schlitten schieben: ohne Last wird nicht gespeichert, mit Last steht sie am Ergebnis', async ({ page }) => {
  const row = await group(page, 'sled_push')
  const save = page.getByRole('button', { name: /speichern/i }).last()
  await row.getByLabel('Zeit').fill('0')
  await row.getByPlaceholder('sek').fill('18')
  await expect(row.getByTestId(/^group-open-/)).toHaveText(/Pflichtfeld/)
  await expect(save).toBeDisabled()
  await row.getByLabel(/Last|Gewicht/).fill('102')
  await row.getByLabel(/Distanz|Strecke/).fill('20')
  await expect(save).toBeEnabled()
  await save.click()
  await expect.poll(() => page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    return store.athletes.flatMap((a: any) => a.results).filter((r: any) => r.testSlug === 'sled_push').map((r: any) => [r.values.durationSeconds, r.values.loadKg])
  })).toContainEqual([18, 102])
})

test('Koppeltest: Gesamtzeit, Radzeit und Strecke, mit Hinweis bei blosser Laufzeit', async ({ page }) => {
  const row = await group(page, 'brick_bike_run')
  await row.getByLabel('Gesamtzeit (Rad und Lauf)').fill('25')
  await row.getByLabel('Radzeit').fill('20')
  await row.getByLabel('Laufdistanz').fill('5000')
  await expect(row.getByText('Nach Abzug der Radzeit bleibt keine mögliche Laufzeit')).toBeVisible()
})

test('Tests mit nur einem Pflichtwert bleiben eine Zeile je Person', async ({ page }) => {
  await page.goto('/trainer/gruppentest?test=pull_up_max_reps', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('main ul li').first().locator('input')).toHaveCount(1)
})
