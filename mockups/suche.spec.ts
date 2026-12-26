import { mkdirSync } from 'node:fs'
import { test, type Page } from '@playwright/test'
import { openDemo } from '../tests/helpers'

/**
 * Aufnahmen «Suche» (keine Prüfung): Lupe in der Kopfzeile, leere Suche mit
 * Zielen, «Norwegian 4×4», Ziel VO2max, Griffkraft, Judo, Einstieg in
 * «Training starten», hell und dunkel.
 *
 * Aufruf: VITE_TRAINING_PLAN=preview npx playwright test -c playwright.mockups.config.ts mockups/suche.spec.ts --project=phone
 */
const OUT = process.env.SHOTS ?? 'mockups/out/suche'

test('Suche: alle Ansichten', async ({ page }) => {
  mkdirSync(OUT, { recursive: true })
  await openDemo(page)
  const shot = async (name: string) => {
    await page.waitForTimeout(900)
    await page.screenshot({ path: `${OUT}/${name}.png` })
  }
  const theme = async (value: 'light' | 'dark') => {
    await page.evaluate((v) => localStorage.setItem('kydon.theme', v), value)
    await page.reload({ waitUntil: 'domcontentloaded' })
  }
  const loaded = (p: Page) => p.getByTestId('search-input').waitFor()

  await theme('dark')
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await shot('1-heute-lupe')

  await page.getByTestId('header-search').click()
  await loaded(page)
  await shot('2-leer')

  await page.getByTestId('search-input').fill('norwegian 4x4')
  await page.getByTestId('search-group-session').waitFor()
  await shot('3-norwegian-4x4')

  await page.goto('/suche', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('search-focus-vo2max').click()
  await page.getByTestId('search-group-session').waitFor()
  await shot('4-ziel-vo2max')

  await page.goto('/suche?q=Griffkraft', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('search-test-grip_strength').waitFor()
  await shot('5-griffkraft')

  await page.goto('/suche?q=Judo', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('search-sport-judo').waitFor()
  await shot('6-judo')

  await page.goto('/plan/start', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('start-search').waitFor()
  await shot('7-training-starten')

  await page.goto('/suche?q=norwegian', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('search-group-session').waitFor()
  await page.locator('[data-testid^="search-start-"]').first().click()
  await page.getByTestId('free-player').waitFor()
  await shot('8-gestartet')

  await theme('light')
  await page.goto('/suche?q=norwegian', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('search-group-session').waitFor()
  await shot('9-hell')
})
