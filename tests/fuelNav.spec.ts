import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'
import { NAV_ITEMS, navKeyForPath } from '../src/features/dashboard/BottomNav'

/** Fuel und Ernährung liegen unter Mehr. */

test('Fuel und Ernährung gehören zu Mehr', () => {
  expect(NAV_ITEMS.map((i) => i.key)).not.toContain('fuel')
  expect(navKeyForPath('/fuel')).toBe('athleteMore')
  expect(navKeyForPath('/ernaehrung')).toBe('athleteMore')
  expect(navKeyForPath('/tagebuch')).toBe('athleteMore')
})

test('Mehr → «Fuel» öffnet den Bereich; von dort geht es zur Ernährung und zurück', async ({ page }) => {
  await openDemo(page)
  await page.goto('/mehr', { waitUntil: 'domcontentloaded' })
  await page.locator('main a[href="/fuel"]').click()
  await expect(page).toHaveURL(/\/fuel$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Fuel')
  await expect(page.getByTestId('fuel-supplements')).toBeVisible()
  await page.getByTestId('fuel-to-nutrition').click()
  await expect(page).toHaveURL(/\/ernaehrung$/)
  await expect(page.getByTestId('fuel-need')).toBeVisible()
  await page.getByTestId('nutrition-to-fuel').click()
  await expect(page).toHaveURL(/\/fuel$/)
})

// Seit 17B (fdecc9a8, docs/design/17B-UMSETZUNG.md §5) trägt die Athletenleiste nur die vier Bereiche;
// der Plus-Knopf und das Profil stehen in der Kopfzeile.
test('die Leiste passt in die Breite, vier Bereiche mit Trefferflächen ab 44 px; Profil oben', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) >= 1024, 'die schwebende Leiste gibt es erst unter lg; darüber übernimmt die Kopfzeile')
  await openDemo(page)
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
  const box = await nav.boundingBox()
  const viewport = page.viewportSize()!
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1)
  await expect(nav.getByRole('button')).toHaveCount(4)
  const profil = page.getByTestId('header-profile')
  await expect(profil).toBeVisible()
  const pb = await profil.boundingBox()
  expect(Math.min(pb!.width, pb!.height), 'Profil oben ab 44 px').toBeGreaterThanOrEqual(44)
  for (const b of await nav.getByRole('button').all()) {
    const bb = await b.boundingBox()
    expect(bb!.width, 'jeder Reiter mindestens 44 px breit').toBeGreaterThanOrEqual(44)
  }
})
