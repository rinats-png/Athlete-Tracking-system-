import { test, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { openDemo, resetState } from '../tests/helpers'

/**
 * R8 (docs/redesign.md «R8»): Vier-Kachel-Marke an den Markenstellen der
 * echten App — Einstieg (vor der Anmeldung), Kopfzeile Telefon und
 * Bildschirm — sowie der Wochenrückblick mit der Welle ohne Abschlusskante;
 * optional die Landingpage (LANDING_URL). Je Hell und Dunkel. Keine Prüfung.
 *
 * Aufruf:
 *   npm --prefix landing run build && npm --prefix landing run preview -- --port 4263 --strictPort
 *   SHOTS=design/redesign/r8/marke LANDING_URL=http://127.0.0.1:4263/ npx playwright test -c playwright.mockups.config.ts mockups/r8-marke.spec.ts --project=phone
 */
const OUT = process.env.SHOTS ?? 'design/redesign/r8/marke'
const LANDING = process.env.LANDING_URL

async function theme(page: Page, t: 'light' | 'dark') {
  await page.emulateMedia({ colorScheme: t, reducedMotion: 'reduce' })
  await page.evaluate((th) => localStorage.setItem('kydon.theme', th), t)
}

async function ruhe(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(700)
}

for (const t of ['light', 'dark'] as const) {
  test(`Marke und Welle ${t}`, async ({ page }) => {
    mkdirSync(OUT, { recursive: true })
    page.setDefaultTimeout(20_000)
    await page.setViewportSize({ width: 390, height: 844 })

    // Einstieg vor der Anmeldung.
    await resetState(page)
    await theme(page, t)
    await page.reload()
    await page.getByRole('button', { name: /Demo ansehen/ }).waitFor()
    await ruhe(page)
    await page.screenshot({ path: `${OUT}/${t}-einstieg.png`, scale: 'css' })

    // Kopfzeile Telefon und Bildschirm.
    await openDemo(page)
    await theme(page, t)
    await page.goto('/')
    await page.getByRole('heading', { level: 1 }).first().waitFor()
    await ruhe(page)
    await page.screenshot({ path: `${OUT}/${t}-kopf-390.png`, clip: { x: 0, y: 0, width: 390, height: 76 }, scale: 'css' })

    // Wochenrückblick: ganze Ansicht und die Karte mit der Welle.
    await page.goto('/woche')
    await page.getByRole('heading', { level: 1 }).first().waitFor()
    await ruhe(page)
    await page.screenshot({ path: `${OUT}/${t}-woche.png`, scale: 'css' })
    const karte = page.locator('svg.k-curve').first().locator('xpath=../..')
    await karte.screenshot({ path: `${OUT}/${t}-woche-welle.png`, scale: 'device' })

    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/')
    await page.getByRole('heading', { level: 1 }).first().waitFor()
    await ruhe(page)
    await page.screenshot({ path: `${OUT}/${t}-kopf-1280.png`, clip: { x: 0, y: 0, width: 1280, height: 90 }, scale: 'css' })

    if (LANDING) {
      for (const w of [390, 1280]) {
        await page.setViewportSize({ width: w, height: 800 })
        await page.goto(LANDING)
        await page.evaluate((th) => localStorage.setItem('kydon.theme', th), t)
        await page.reload()
        await ruhe(page)
        await page.screenshot({ path: `${OUT}/${t}-landing-${w}.png`, clip: { x: 0, y: 0, width: w, height: 120 }, scale: 'device' })
      }
    }
  })
}
