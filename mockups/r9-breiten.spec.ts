import { test } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { openDemo } from '../tests/helpers'

/**
 * R9.6 (docs/redesign.md «R9»): Übersichten mit Freistellern in 360 und 390 px,
 * alle 8 Sprachen. Erfasst waagrechten Überlauf der Seite und Bilder, die über
 * ihre Karte hinausragen; dazu Aufnahmen 360 px Deutsch/Niederländisch hell und dunkel.
 * Keine Prüfung — Ergebnis in design/redesign/r9/breiten.json.
 *
 * Aufruf: npx playwright test -c playwright.mockups.config.ts mockups/r9-breiten.spec.ts --project=phone
 */
const OUT = process.env.SHOTS ?? 'design/redesign/r9/breiten'
const LANGS = process.env.LANGS?.split(',') ?? ['de', 'en', 'fr', 'es', 'nl', 'da', 'nb', 'sv']
const ROUTES = process.env.ROUTES?.split(',') ?? ['/', '/plan', '/plan/start', '/training', '/woche', '/plan/programme', '/plan/uebungen',
  '/plan/frei/neu', '/diagnostik', '/tests', '/suche?q=klimm', '/gesundheit']
const BREITEN = process.env.BREITEN?.split(',').map(Number) ?? [360, 390]

test('Übersichten 360/390 in 8 Sprachen', async ({ page }) => {
  test.setTimeout(900_000)
  mkdirSync(OUT, { recursive: true })
  await openDemo(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const befunde: { breite: number; sprache: string; route: string; art: string; wert: string }[] = []
  for (const breite of BREITEN) {
    await page.setViewportSize({ width: breite, height: 800 })
    for (const lang of LANGS) {
      await page.evaluate((l) => localStorage.setItem('kydon.locale', l), lang)
      for (const route of ROUTES) {
        await page.goto(route, { waitUntil: 'domcontentloaded' })
        await page.waitForTimeout(500)
        const r = await page.evaluate(() => {
          const sw = document.documentElement.scrollWidth
          const vw = window.innerWidth
          const raus = [...document.querySelectorAll<HTMLImageElement>('img[data-cutout], img[data-neutral], img.cover-cutout')]
            .filter((i) => i.offsetParent)
            .map((i) => {
              const b = i.getBoundingClientRect()
              const card = (i.closest('.photo-card, .image-card, a, button, li') ?? i.parentElement)!.getBoundingClientRect()
              return { src: i.getAttribute('src') ?? '', aus: b.right - card.right > 1.5 || card.left - b.left > 1.5 || b.right > vw + 0.5 }
            })
            .filter((x) => x.aus)
            .map((x) => x.src)
          return { sw, vw, raus }
        })
        if (r.sw > r.vw) befunde.push({ breite, sprache: lang, route, art: 'überlauf', wert: `${r.sw} > ${r.vw}` })
        for (const s of r.raus) befunde.push({ breite, sprache: lang, route, art: 'bild ragt hinaus', wert: s })
        if (breite === 360 && (lang === 'de' || lang === 'nl') && ['/', '/woche', '/tests', '/plan/uebungen'].includes(route)) {
          for (const theme of ['light', 'dark'] as const) {
            await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
            await page.evaluate((t) => localStorage.setItem('kydon.theme', t), theme)
            await page.goto(route, { waitUntil: 'domcontentloaded' })
            await page.waitForTimeout(700)
            await page.evaluate(async () => {
              await Promise.all([...document.images].map((i) => { i.loading = 'eager'; return i.decode().catch(() => null) }))
            })
            const name = route === '/' ? 'heute' : route.split('/').pop()
            await page.screenshot({ path: `${OUT}/360-${lang}-${theme}-${name}.png`, scale: 'css' })
          }
        }
      }
    }
  }
  writeFileSync(`${OUT}.json`, JSON.stringify({ geprueft: BREITEN.length * LANGS.length * ROUTES.length, befunde }, null, 2))
})
