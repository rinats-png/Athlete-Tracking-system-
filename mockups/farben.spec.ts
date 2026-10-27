import { mkdirSync } from 'node:fs'
import { test } from '@playwright/test'
import { openDemo } from '../tests/helpers'

/**
 * Aufnahmen «Farben A (dunkel) und D (hell)», 27.10.2026 (keine Prüfung):
 * dieselben Bildschirme in beiden Erscheinungsbildern.
 *
 * Aufruf: VITE_TRAINING_PLAN=preview npx playwright test -c playwright.mockups.config.ts mockups/farben.spec.ts
 */
const OUT = process.env.SHOTS ?? 'mockups-neu/farben'
const SCREENS: [string, string][] = [['heute', '/'], ['training', '/plan'], ['test', '/diagnostik'], ['leistung', '/performance'], ['mehr', '/mehr'], ['woche', '/woche'], ['tagebuch', '/tagebuch'], ['fuel', '/fuel'], ['profil', '/profil'], ['kalender', '/plan/kalender'], ['katalog', '/tests'], ['verlauf', '/verlauf']]

for (const scheme of ['dark', 'light'] as const) {
  test(`Farben ${scheme}`, async ({ page }) => {
    mkdirSync(OUT, { recursive: true })
    await page.emulateMedia({ colorScheme: scheme })
    await openDemo(page)
    // Die Aufnahme-Konfiguration setzt ein Farbschema; die App-Wahl gewinnt.
    await page.evaluate((s) => localStorage.setItem('kydon.theme', s), scheme)
    for (const [name, path] of SCREENS) {
      await page.goto(path, { waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(900)
      await page.screenshot({ path: `${OUT}/${scheme}-${name}.png` })
    }
  })
}
