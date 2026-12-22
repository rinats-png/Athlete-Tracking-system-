import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { openDemo } from './helpers'

/**
 * R12.16 Barrierefreiheit und Sprachen der neuen Bewegungsbildschirme
 * (docs/r12/performance.md, Abschnitt 6): Sprung, Hantelweg, Laufanalyse und
 * die Fehleransicht, wenn ihr Teilpaket nicht ankommt.
 *
 *  - axe (WCAG 2.1 A/AA) im Hauptbereich, ohne Farbkontrast — den prüft
 *    tests/contrast.spec.ts an den Design-Tokens für beide Themen;
 *  - Struktur wie tests/a11yStruktur.spec.ts: genau eine sichtbare H1, jedes
 *    sichtbare Bedienelement hat einen Namen, Bilder ein alt;
 *  - die längste Sprache (Niederländisch) und Deutsch bei 360 px Breite ohne
 *    seitliches Überlaufen.
 *
 * Der Service Worker ist gesperrt: für die Fehleransicht muss die Abfangregel
 * das Teilpaket sehen (wie tests/routeError.spec.ts).
 */
test.use({ serviceWorkers: 'block' })

const PREVIEW = process.env.VITE_TRAINING_PLAN === 'preview'
const SCREENS = [
  { path: '/plan/hantelweg', id: 'bar-path-setup' },
  { path: '/plan/sprung', id: 'jump-setup' },
  { path: '/training/laufanalyse', id: 'run-analysis' },
] as const

async function audit(page: Page) {
  return page.evaluate(() => {
    const vis = (e: Element) => {
      const r = e.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[aria-hidden="true"],[inert]')
    }
    const name = (e: Element) =>
      (
        e.getAttribute('aria-label') ||
        (e.getAttribute('aria-labelledby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent ?? '').join(' ') ||
        (e as HTMLInputElement).labels?.[0]?.textContent ||
        (e as HTMLElement).innerText ||
        e.getAttribute('title') ||
        (e as HTMLInputElement).placeholder ||
        ''
      ).trim()
    const controls = [...document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=switch], [role=tab], [role=radio]')].filter(vis)
    return {
      h1: [...document.querySelectorAll('h1')].filter(vis).length,
      unnamed: controls.filter((c) => !name(c)).map((c) => c.outerHTML.slice(0, 120)),
      imgNoAlt: [...document.querySelectorAll('img:not([alt])')].filter(vis).map((i) => (i as HTMLImageElement).src),
    }
  })
}

async function axe(page: Page) {
  const r = await new AxeBuilder({ page }).include('main').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).disableRules(['color-contrast']).analyze()
  return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)
}

async function pruefen(page: Page, wo: string) {
  const a = await audit(page)
  expect(a.h1, `${wo}: H1`).toBe(1)
  expect(a.unnamed, `${wo}: ohne Namen`).toEqual([])
  expect(a.imgNoAlt, `${wo}: ohne alt`).toEqual([])
  expect(await axe(page), `${wo}: axe`).toEqual([])
}

async function sprache(page: Page, lang: string) {
  await page.evaluate((lang) => localStorage.setItem('kydon.locale', lang), lang)
}

test.describe('R12.16 Bewegungsbildschirme: Barrierefreiheit', () => {
  test('Ausgangszustand der drei Bildschirme: Struktur und axe', async ({ page }) => {
    test.setTimeout(90_000)
    await openDemo(page)
    for (const s of SCREENS) {
      if (s.path === '/plan/sprung' && !PREVIEW) continue
      await page.goto(s.path, { waitUntil: 'domcontentloaded' })
      await expect(page.getByTestId(s.id)).toBeVisible()
      await pruefen(page, s.path)
    }
  })

  test('Laufanalyse mit Ergebnis (künstlicher Läufer): Struktur und axe', async ({ page }) => {
    test.setTimeout(150_000)
    await openDemo(page)
    await page.goto('/training/laufanalyse', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('gait-demo').click()
    await expect(page.getByTestId('gait-result')).toBeVisible({ timeout: 120_000 })
    await pruefen(page, 'Laufanalyse Ergebnis')
  })

  test('Fehleransicht, wenn das Teilpaket der Laufanalyse nicht ankommt: Struktur und axe', async ({ page }) => {
    await openDemo(page)
    await page.route('**/assets/RunAnalysisScreen-*.js', (route) => route.abort())
    await page.goto('/training/laufanalyse', { waitUntil: 'domcontentloaded' })
    // Die erste Fehleransicht lädt sofort einmal selbst neu (RouteError). Geprüft
    // wird die bleibende danach, sonst bricht das Neuladen die Prüfung mittendrin ab.
    await page.waitForFunction(() => (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming).type === 'reload', undefined, { timeout: 20_000 })
    await expect(page.getByTestId('route-error')).toBeVisible({ timeout: 20_000 })
    await pruefen(page, 'Fehleransicht')
  })
})

test.describe('R12.16 Bewegungsbildschirme: lange Sprache, 360 px', () => {
  test.use({ viewport: { width: 360, height: 780 } })

  for (const lang of ['de', 'nl'] as const) {
    test(`${lang}: kein seitliches Überlaufen, keine fehlenden Texte`, async ({ page }) => {
      test.setTimeout(90_000)
      await openDemo(page)
      await sprache(page, lang)
      for (const s of SCREENS) {
        if (s.path === '/plan/sprung' && !PREVIEW) continue
        await page.goto(s.path, { waitUntil: 'domcontentloaded' })
        await expect(page.getByTestId(s.id)).toBeVisible()
        await expect(page.locator('html')).toHaveAttribute('lang', lang)
        await page.waitForTimeout(300)
        const m = await page.evaluate(() => {
          const vw = document.documentElement.clientWidth
          // Elemente, die rechts über den Bildschirm ragen (ausser in eigenen Scroll-Bereichen)
          const raus = [...document.querySelectorAll('main *')]
            .filter((e) => {
              const r = e.getBoundingClientRect()
              if (r.width === 0 || r.right <= vw + 1) return false
              for (let p = e.parentElement; p; p = p.parentElement) {
                const o = getComputedStyle(p).overflowX
                if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') return false
              }
              return true
            })
            .map((e) => `${e.tagName.toLowerCase()}${e.getAttribute('data-testid') ? `[${e.getAttribute('data-testid')}]` : ''}: ${(e.textContent ?? '').trim().slice(0, 40)}`)
          // Ein fehlender Schlüssel erscheint als Schlüssel (z. B. «gait.progress.model»).
          const text = document.querySelector('main')?.innerText ?? ''
          const schluessel = text.match(/\b(?:gait|jump|barPath|motion|plan)\.[a-zA-Z]+(?:\.[a-zA-Z]+)+\b/g) ?? []
          return { scrollWidth: document.documentElement.scrollWidth, vw, raus: raus.slice(0, 5), schluessel }
        })
        expect(m.scrollWidth, `${lang} ${s.path}: ${m.scrollWidth} statt ${m.vw}`).toBeLessThanOrEqual(m.vw + 1)
        expect(m.raus, `${lang} ${s.path}`).toEqual([])
        expect(m.schluessel, `${lang} ${s.path}`).toEqual([])
      }
    })
  }
})
