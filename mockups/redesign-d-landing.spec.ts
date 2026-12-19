import { test } from '@playwright/test'

/**
 * Landingpage (landing/) nach dem Redesign 63461/63462 — Aufnahmen, keine
 * Prüfung. Läuft gegen den Vite-Preview der Landingpage:
 *
 *   npm --prefix landing run build && npm --prefix landing run preview -- --port 4234 --strictPort
 *   SHOTS=<ordner> npx playwright test -c playwright.mockups.config.ts mockups/redesign-d-landing.spec.ts --project=phone
 */
const OUT = process.env.SHOTS ?? 'mockups-redesign-d'
const URL = process.env.LANDING_URL ?? 'http://127.0.0.1:4234/'

for (const theme of ['light', 'dark'] as const) {
  for (const [name, width, height] of [['phone', 390, 844], ['desktop', 1440, 900]] as const) {
    test(`Landingpage ${theme} ${name}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
      await page.goto(URL, { waitUntil: 'networkidle' })
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(400)
      await page.screenshot({ path: `${OUT}/${theme}-landing-${name}.png`, scale: 'css' })
      await page.screenshot({ path: `${OUT}/${theme}-landing-${name}-voll.png`, scale: 'css', fullPage: true })
    })
  }
}
