import { test } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { openDemo } from '../tests/helpers'

/**
 * R11.8 (docs/r11/ux-ui.md): alle statischen Routen über Breiten, Sprachen und
 * Darstellungsmodi automatisch abtasten. Keine Prüfung — Befunde als JSON:
 * waagrechter Überlauf, Inhalte außerhalb des Bildschirms, abgeschnittener Text
 * (überlaufend ohne Auslassungspunkte/Zeilenbegrenzung), zu kleine Bedienelemente
 * (< 44 × 44 CSS-px, WCAG 2.5.5 «Target Size (Enhanced)»; < 24 px = 2.5.8 AA verletzt),
 * Konsolenfehler.
 *
 * STUFE=breiten  12 Breiten, Deutsch, hell
 * STUFE=sprachen 320/390/1280, 8 Sprachen, hell
 * STUFE=dunkel   390, Deutsch, dunkel
 * Aufruf: STUFE=… OUT=design/redesign/r11/ux/<name>.json npx playwright test -c playwright.mockups.config.ts mockups/r11-ux.spec.ts --project=phone
 */
const ROUTES = (process.env.ROUTES?.split(',') ?? `/ analyse analyse/jahr analyse/laeufe belastung beobachtung bericht brief checkin cockpit community diagnostik diagnostik/neu diagnostik/termine einseiter ernaehrung fragen freigaben fuel gesundheit hinweise hrv-messung mehr peakweek performance plan plan/block plan/eigen plan/entwicklung plan/frei/katalog plan/frei/neu plan/heute plan/kalender plan/kamera plan/lauf plan/neu plan/programme plan/pruefung plan/start plan/uebungen plan/uebungen/EX_STR_BAR_001_KNIEBEUGE plan/uhr plan/vorlagen plan/waehlen preise profil profil/import sportanalyse sportmodul suche tagebuch tests trainer trainer/team trainer/testtag trainer/wochenbericht training uebersicht verlauf verlauf/erinnerungen verlauf/kalender verlauf/werte woche datenschutz impressum nutzungsbedingungen`.split(' ')).map((r) => (r === '/' ? '/' : `/${r}`))
const STUFE = process.env.STUFE ?? 'breiten'
const OUT = process.env.OUT ?? `design/redesign/r11/ux/${STUFE}.json`
const PLAN: { breiten: number[]; sprachen: string[]; theme: 'light' | 'dark' } =
  STUFE === 'sprachen' ? { breiten: [320, 390, 1280], sprachen: ['de', 'en', 'fr', 'es', 'nl', 'da', 'nb', 'sv'], theme: 'light' }
    : STUFE === 'dunkel' ? { breiten: [390], sprachen: ['de'], theme: 'dark' }
      : { breiten: [320, 360, 375, 390, 412, 430, 768, 820, 1024, 1280, 1440, 1920], sprachen: ['de'], theme: 'light' }

test(`UX-Abtastung ${STUFE}`, async ({ page }) => {
  test.setTimeout(3_600_000)
  mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true })
  await openDemo(page)
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: PLAN.theme })
  await page.evaluate((t) => localStorage.setItem('kydon.theme', t), PLAN.theme)
  const befunde: Record<string, unknown>[] = []
  let fehler: string[] = []
  // Abgewiesene Anfragen an Supabase sind in der Prüfumgebung erwartet (kein Netz nach außen)
  // und zählen nicht; jede andere Konsolenmeldung schon.
  page.on('console', (m) => { if (m.type() === 'error' && m.text() !== 'Failed to load resource: net::ERR_FAILED') fehler.push(m.text().slice(0, 160)) })
  page.on('requestfailed', (r) => { if (!/supabase\.co/.test(r.url())) fehler.push(`netz ${r.url().slice(0, 100)} ${r.failure()?.errorText}`) })
  page.on('pageerror', (e) => fehler.push(`pageerror ${String(e).slice(0, 160)}`))
  let n = 0
  for (const breite of PLAN.breiten) {
    await page.setViewportSize({ width: breite, height: breite >= 768 ? 1000 : 800 })
    for (const lang of PLAN.sprachen) {
      await page.evaluate((l) => localStorage.setItem('kydon.locale', l), lang)
      for (const route of ROUTES) {
        fehler = []
        await page.goto(route, { waitUntil: 'domcontentloaded' })
        await page.waitForTimeout(450)
        n++
        const r = await page.evaluate(() => {
          const vw = document.documentElement.clientWidth
          // sichtbar = nicht versteckt und größer als 1 px (sr-only-Texte und versteckte Dateifelder zählen nicht)
          const sichtbar = (e: Element) => { const s = getComputedStyle(e); const b = e.getBoundingClientRect(); return s.visibility !== 'hidden' && s.display !== 'none' && b.width > 1 && b.height > 1 && !e.closest('.sr-only') }
          const name = (e: Element) => (e.getAttribute('data-testid') ?? e.getAttribute('aria-label') ?? (e.textContent ?? '').trim().slice(0, 40)) || e.tagName
          const ueber = document.documentElement.scrollWidth - vw
          const raus = [...document.querySelectorAll('button, a, input, select, textarea, h1, h2, h3, p, img')]
            .filter(sichtbar).filter((e) => { const b = e.getBoundingClientRect(); return b.right > vw + 1 && !e.closest('[class*="overflow-x-auto"], .exdb-rail, [data-scroll-x]') })
            .slice(0, 5).map(name)
          const klein = [...document.querySelectorAll('button, a[href], input:not([type=hidden]), select, [role=button], [role=tab], [role=switch]')]
            .filter(sichtbar)
            // WCAG 2.5.8, Ausnahmen: Links im Fliesstext („inline“), Bedienelemente mit
            // gleichwertiger Alternative (Muskelkarte ↔ Balkenliste darüber).
            .filter((e) => !(e.tagName === 'A' && e.closest('p, li > span')) && !e.closest('[aria-hidden="true"]'))
            .filter((e) => !(e.tagName === 'A' && e.parentElement && (e.parentElement.textContent ?? '').trim().length > (e.textContent ?? '').trim().length + 3))
            .filter((e) => !e.closest('[data-testid="muscle-map"]'))
            .map((e) => {
              // Wirksame Fläche: ein Kästchen im <label> ist über das ganze Label bedienbar.
              // Das Label ERWEITERT die Fläche, es ersetzt sie nicht: ein 44 px hohes Feld mit
              // einer 15 px hohen Beschriftung (`<label for>`) ist bedienbar (R12.0 — vorher
              // 82 Fehlalarme, weil nur das Label gemessen wurde).
              const label = e.tagName === 'INPUT' ? (e.closest('label') ?? (e.id ? document.querySelector(`label[for="${e.id}"]`) : null)) : null
              const eigen = e.getBoundingClientRect()
              const lb = label?.getBoundingClientRect()
              const b = lb && lb.width >= 24 && lb.height >= 24 && !(eigen.width >= 24 && eigen.height >= 24) ? lb : eigen
              return { n: name(e), w: Math.round(b.width), h: Math.round(b.height) }
            })
            .filter((x) => x.w < 24 || x.h < 24)
            .slice(0, 8)
          const abgeschnitten = [...document.querySelectorAll('h1, h2, h3, p, span, button, a, label, td, th')]
            .filter(sichtbar)
            .filter((e) => {
              const s = getComputedStyle(e)
              if (!(s.overflow === 'hidden' || s.overflowX === 'hidden')) return false
              if (s.textOverflow === 'ellipsis' || s.webkitLineClamp !== 'none' && s.webkitLineClamp !== '') return false
              return e.scrollWidth > e.clientWidth + 2 && (e.textContent ?? '').trim().length > 0 && e.children.length === 0
            })
            .slice(0, 5).map(name)
          return { ueber, raus, klein, abgeschnitten }
        })
        const k = { route }
        if (r.ueber > 0) befunde.push({ ...k, breite, lang, art: 'ueberlauf', wert: r.ueber })
        if (r.raus.length) befunde.push({ ...k, breite, lang, art: 'ausserhalb', wert: r.raus })
        if (r.klein.length) befunde.push({ ...k, breite, lang, art: 'ziel<24px', wert: r.klein })
        if (r.abgeschnitten.length) befunde.push({ ...k, breite, lang, art: 'abgeschnitten', wert: r.abgeschnitten })
        if (fehler.length) befunde.push({ ...k, breite, lang, art: 'konsole', wert: [...new Set(fehler)].slice(0, 3) })
      }
    }
  }
  writeFileSync(OUT, JSON.stringify({ stufe: STUFE, ansichten: n, befunde }, null, 2))
})
