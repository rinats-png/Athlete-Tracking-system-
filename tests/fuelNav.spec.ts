import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'
import { NAV_ITEMS, navKeyForPath } from '../src/features/dashboard/BottomNav'

/** Fuel als eigener Bereich in der unteren Leiste. */

test('Fuel liegt unter Mehr, die fünf Hauptziele bleiben gleichzeitig sichtbar', () => {
  expect(NAV_ITEMS.map((i) => i.key)).toEqual(['athleteToday', 'athletePlan', 'athleteTest', 'athletePerformance', 'athleteMore'])
})

test('Fuel und Ernährung gehören zu Mehr', () => {
  expect(navKeyForPath('/fuel')).toBe('athleteMore')
  expect(navKeyForPath('/ernaehrung')).toBe('athleteMore')
  expect(navKeyForPath('/tagebuch')).toBe('athleteMore')
})

test('Tippen auf «Fuel» öffnet den Bereich; von dort geht es zur Ernährung und zurück', async ({ page }) => {
  await openDemo(page)
  await page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name: 'Mehr' }).click()
  await page.getByRole('link', { name: 'Fuel', exact: true }).click()
  await expect(page).toHaveURL(/\/fuel$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Fuel')
  await expect(page.getByTestId('fuel-supplements')).toBeVisible()
  await page.getByTestId('fuel-to-nutrition').click()
  await expect(page).toHaveURL(/\/ernaehrung$/)
  await expect(page.getByTestId('fuel-need')).toBeVisible()
  await page.getByTestId('nutrition-to-fuel').click()
  await expect(page).toHaveURL(/\/fuel$/)
})

test('die Leiste passt in die Breite, alle fünf Hauptziele passen', async ({ page }) => {
  await openDemo(page)
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
  const box = await nav.boundingBox()
  const viewport = page.viewportSize()!
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1)
  await expect(nav.getByRole('button')).toHaveCount(5)
  for (const b of await nav.getByRole('button').all()) {
    const bb = await b.boundingBox()
    expect(bb!.width, 'jeder Reiter mindestens 44 px breit').toBeGreaterThanOrEqual(44)
  }
})
