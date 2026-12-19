import { expect, test, type Page } from '@playwright/test'
import { openDemo } from '../tests/helpers'

/**
 * R6, Paket G (docs/redesign.md): Heute, Wochenrückblick und Ernährung nach
 * dem Materialumbau — je Hell und Dunkel bei 390 × 844 CSS-Pixeln
 * (`scale: 'css'`), dazu «Heute» einmal bei 768 und 1280 px. Keine Prüfung;
 * Bilder zum Abgleich mit den Referenzen 63461/63462.
 *
 * Aufruf: SHOTS=design/redesign/r6/g npx playwright test -c playwright.mockups.config.ts mockups/r6-g.spec.ts --project=phone
 */
const OUT = process.env.SHOTS ?? 'design/redesign/r6/g'

async function setTheme(page: Page, theme: 'light' | 'dark') {
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
  await page.evaluate((t) => localStorage.setItem('kydon.theme', t), theme)
}

async function shot(page: Page, name: string, full = false) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${OUT}/${name}.png`, scale: 'css', fullPage: full })
}

async function open(page: Page, path: string) {
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { level: 1 }).first().waitFor()
}

for (const theme of ['light', 'dark'] as const) {
  test(`R6 G ${theme}`, async ({ page }) => {
    page.setDefaultTimeout(20_000)
    await page.setViewportSize({ width: 390, height: 844 })
    await openDemo(page)
    await setTheme(page, theme)
    await open(page, '/')
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await shot(page, `${theme}-heute`)
    await shot(page, `${theme}-heute-ganz`, true)
    await open(page, '/woche')
    await shot(page, `${theme}-woche`)
    await shot(page, `${theme}-woche-ganz`, true)
    await open(page, '/ernaehrung')
    await shot(page, `${theme}-ernaehrung`)
    for (const width of [768, 1280]) {
      await page.setViewportSize({ width, height: 900 })
      await open(page, '/')
      await shot(page, `${theme}-heute-${width}`)
    }
  })
}
