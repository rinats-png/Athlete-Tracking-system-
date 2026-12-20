import { test } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { openDemo } from '../tests/helpers'

/**
 * R10.4 (docs/redesign.md «R10»): Übungsdatenbank bei 390×844 hell und dunkel
 * — wie viele Übungen sind beim Öffnen ganz sichtbar? Dazu «Als Nächstes» in
 * der Pause bei 360 px mit «92,5 kg × 5». Keine Prüfung; Aufnahmen (PNG, danach als WebP abgelegt) und
 * Messwerte nach design/redesign/r10/datenbank/<STAND>.
 *
 * Aufruf: STAND=vorher|nachher npx playwright test -c playwright.mockups.config.ts mockups/r10-exdb.spec.ts --project=phone
 */
const STAND = process.env.STAND ?? 'nachher'
const OUT = `design/redesign/r10/datenbank/${STAND}`

test('Übungsdatenbank 390×844 und «Als Nächstes»', async ({ page }) => {
  test.setTimeout(180_000)
  mkdirSync(OUT, { recursive: true })
  await openDemo(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const mess: Record<string, unknown> = {}
  for (const theme of ['light', 'dark']) {
    await page.evaluate((v) => localStorage.setItem('kydon.theme', v), theme)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/plan/uebungen', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('exdb-list').waitFor()
    await page.waitForTimeout(600)
    mess[`sichtbar-${theme}`] = await page.evaluate(() => {
      const nav = document.querySelector('[data-testid="nav-dock"]')?.getBoundingClientRect().top ?? window.innerHeight
      const unten = Math.min(nav, window.innerHeight)
      return [...document.querySelectorAll('[data-testid^="exdb-item-"]')].filter((a) => { const b = a.getBoundingClientRect(); return b.top >= 0 && b.bottom <= unten }).length
    })
    mess[`eintrag-${theme}`] = await page.evaluate(() => { const a = document.querySelector('[data-testid^="exdb-item-"]')!; const i = a.querySelector('img')!; const r = i.getBoundingClientRect(); return { hoehe: Math.round(a.getBoundingClientRect().height), bild: `${Math.round(r.width)}×${Math.round(r.height)}`, klasse: i.className } })
    mess[`listeOben-${theme}`] = await page.getByTestId('exdb-list').evaluate((e) => Math.round(e.getBoundingClientRect().top))
    await page.screenshot({ path: `${OUT}/uebungen-390-${theme}.png` })
  }
  // «Als Nächstes» in der Pause, 360 px, hell
  await page.evaluate(() => localStorage.setItem('kydon.theme', 'light'))
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('free-search').fill('Kniebeuge')
  await page.getByTestId('free-add-EX_STR_BAR_001_KNIEBEUGE').click()
  await page.getByTestId('free-build-start').click()
  await page.getByTestId('setlog-stage').waitFor()
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${OUT}/buehne-360.png` })
  await page.getByTestId('setlog-stage-close').click()
  await page.getByTestId('setlog-focus-weightKg').fill('92,5')
  await page.getByTestId('setlog-focus-reps').fill('5')
  await page.screenshot({ path: `${OUT}/satz-karte-360.png` })
  await page.getByTestId('setlog-done-set').click()
  const next = page.getByTestId('rest-next')
  await next.waitFor()
  await page.waitForTimeout(400)
  mess.alsNaechstes = await next.evaluate((e) => ({ text: e.textContent, zeilen: Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)) }))
  await next.locator('xpath=ancestor::*[contains(@class,"kt-next")][1]').screenshot({ path: `${OUT}/als-naechstes-360.png` })
  writeFileSync(`${OUT}/messung.json`, JSON.stringify(mess, null, 2))
})
