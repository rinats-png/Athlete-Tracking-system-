import { test } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { openDemo } from '../tests/helpers'

/**
 * R9.4 (docs/redesign.md «R9»): Übersichten und Schmuckkarten ohne
 * Partikel-Bildwelt — Freisteller oder neutrales Ersatzbild, je Hell und
 * Dunkel, 390 × 844 CSS-Pixel, Demobestand. Keine Prüfung.
 *
 * Aufruf: SHOTS=<ordner> npx playwright test -c playwright.mockups.config.ts mockups/r9-uebersichten.spec.ts --project=phone
 */
const OUT = process.env.SHOTS ?? 'design/redesign/r9/uebersichten'
const ROUTES: [string, string][] = [
  ['heute', '/'],
  ['plan', '/plan'],
  ['start', '/plan/start'],
  ['training', '/training'],
  ['woche', '/woche'],
  ['programme', '/plan/programme'],
  ['uebungen', '/plan/uebungen'],
  ['frei', '/plan/frei/neu'],
  ['diagnostik', '/diagnostik'],
  ['tests', '/tests'],
  ['suche', '/suche?q=klimm'],
  ['gesundheit', '/gesundheit'],
]

for (const theme of ['light', 'dark'] as const) {
  test(`Übersichten ${theme}`, async ({ page }) => {
    test.setTimeout(120_000)
    mkdirSync(OUT, { recursive: true })
    await page.setViewportSize({ width: 390, height: 844 })
    await openDemo(page)
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    await page.evaluate((t) => localStorage.setItem('kydon.theme', t), theme)
    for (const [name, path] of ROUTES) {
      await page.goto(path, { waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(900)
      await page.evaluate(async () => {
        await document.fonts.ready
        await Promise.all([...document.images].map((i) => { i.loading = 'eager'; return i.decode().catch(() => null) }))
      })
      await page.screenshot({ path: `${OUT}/${theme}-${name}.png`, scale: 'css' })
    }
  })
}
