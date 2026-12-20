import { test } from '@playwright/test'

/**
 * R6, Paket L: Landingpage (landing/) nach der Verfeinerung — Aufnahmen,
 * keine Prüfung. Läuft gegen den Vite-Preview der Landingpage:
 *
 *   npm --prefix landing run build && npm --prefix landing run preview -- --port 4263 --strictPort
 *   SHOTS=design/redesign/r6/l LANDING_URL=http://127.0.0.1:4263/ npx playwright test -c playwright.mockups.config.ts mockups/redesign-r6-l-landing.spec.ts --project=phone
 *
 * Vor der Ganzseitenaufnahme wird einmal durchgescrollt, damit die
 * Bilder mit `loading="lazy"` (Sportarten, Produktaufnahmen) geladen sind.
 */
const OUT = process.env.SHOTS ?? 'mockups-r6-l'
const URL = process.env.LANDING_URL ?? 'http://127.0.0.1:4263/'

for (const theme of ['light', 'dark'] as const) {
  for (const [name, width, height] of [['phone', 390, 844], ['desktop', 1440, 900]] as const) {
    test(`Landingpage R6 ${theme} ${name}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
      await page.goto(URL, { waitUntil: 'networkidle' })
      await page.evaluate(() => localStorage.setItem('kydon.locale', 'de'))
      await page.reload({ waitUntil: 'networkidle' })
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 600) {
          window.scrollTo(0, y)
          await new Promise((r) => setTimeout(r, 60))
        }
        window.scrollTo(0, 0)
        await document.fonts.ready
      })
      await page.waitForLoadState('networkidle')
      await page.waitForTimeout(400)
      await page.screenshot({ path: `${OUT}/${theme}-landing-${name}.png`, scale: 'css' })
      await page.screenshot({ path: `${OUT}/${theme}-landing-${name}-voll.png`, scale: 'css', fullPage: true })
    })
  }
}
