import { test, type Page } from '@playwright/test'
import { mkdirSync } from 'fs'
import { openDemo } from '../tests/helpers'

/**
 * R7 (docs/redesign.md «R7 Logo»): Kopfzeile der echten App mit der heutigen
 * Puls-Kachel und — per DOM-Tausch, ohne Codeänderung — mit dem Vier-Kachel-
 * Entwurf (design/redesign/r7/logo/vier-kachel.svg). Keine Prüfung, keine
 * Umstellung; die Tafel setzt scratch/logo.mjs zusammen. Seit R8 ist die
 * Vier-Kachel umgesetzt — der DOM-Tausch findet dann nichts mehr (Beleg R7).
 *
 * Aufruf: SHOTS=<ordner> npx playwright test -c playwright.mockups.config.ts mockups/r7-logo.spec.ts --project=phone
 */
const OUT = process.env.SHOTS ?? 'design/redesign/r7/logo/roh'
const FARBE = { light: { k: '#2A2E35', a: '#16A34A' }, dark: { k: '#C9CDD2', a: '#E6D8BE' } } as const
const vier = (t: 'light' | 'dark') => `<g transform="translate(2.65 0) skewX(-17)">
 <rect fill="${FARBE[t].k}" x="7.6" y="6" width="10" height="9.6" rx="3.4"/>
 <rect fill="${FARBE[t].a}" x="19.1" y="6" width="10" height="9.6" rx="3.4"/>
 <rect fill="${FARBE[t].k}" x="7.6" y="17.1" width="10" height="9.6" rx="3.4"/>
 <rect fill="${FARBE[t].k}" x="19.1" y="17.1" width="10" height="9.6" rx="3.4"/></g>`

async function kopf(page: Page, t: 'light' | 'dark', w: number, tag: string) {
  await page.setViewportSize({ width: w, height: w > 900 ? 800 : 844 })
  await page.goto('/')
  await page.getByRole('heading', { level: 1 }).first().waitFor()
  await page.waitForTimeout(700)
  const clip = { x: 0, y: 0, width: Math.min(w, 520), height: 76 }
  await page.screenshot({ path: `${OUT}/app-${tag}-${t}-puls.png`, clip })
  await page.evaluate((inner) => {
    for (const p of document.querySelectorAll('svg path[d^="M5 21h4"]')) p.closest('svg')!.innerHTML = inner
  }, vier(t))
  await page.screenshot({ path: `${OUT}/app-${tag}-${t}-vier.png`, clip })
}

for (const t of ['light', 'dark'] as const) {
  test(`Logo Kopfzeile ${t}`, async ({ page }) => {
    mkdirSync(OUT, { recursive: true })
    await openDemo(page)
    await page.emulateMedia({ colorScheme: t, reducedMotion: 'reduce' })
    await page.evaluate((th) => localStorage.setItem('kydon.theme', th), t)
    await kopf(page, t, 390, 'phone')
    await kopf(page, t, 1280, 'desktop')
  })
}
