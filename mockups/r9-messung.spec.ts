import { test } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { openDemo } from '../tests/helpers'

/**
 * R9.6 (docs/redesign.md «R9»): Datenmenge der Bilder je Übersicht, vorher/nachher.
 * Zählt alle Bildantworten je Route (ohne Service Worker, nach vollständigem
 * Scrollen, damit auch spät geladene Bilder erfasst sind) und den Kaltstart
 * der App (alle Antworten bis «load»). Keine Prüfung.
 *
 * Aufruf: BASE=http://127.0.0.1:4173 OUT=<datei.json> npx playwright test -c playwright.mockups.config.ts mockups/r9-messung.spec.ts --project=phone
 */
const BASE = process.env.BASE ?? 'http://127.0.0.1:4173'
const OUT = process.env.OUT ?? 'design/redesign/r9/messung.json'
const ROUTES = ['/', '/plan', '/plan/start', '/training', '/woche', '/plan/programme', '/plan/uebungen',
  '/plan/frei/neu', '/diagnostik', '/tests', '/suche?q=klimm', '/gesundheit']

test.use({ serviceWorkers: 'block', baseURL: BASE })

test('Bilddaten je Übersicht', async ({ page }) => {
  test.setTimeout(300_000)
  await page.setViewportSize({ width: 390, height: 844 })
  // Ohne Browser-Zwischenspeicher: jede Route zählt ihre Bilder vollständig
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
  const seen: { url: string; bytes: number; type: string }[] = []
  page.on('response', async (r) => {
    try {
      const b = await r.body()
      seen.push({ url: r.url().replace(BASE, ''), bytes: b.length, type: r.headers()['content-type'] ?? '' })
    } catch { /* Weiterleitung o. ä. */ }
  })
  // Kaltstart: erste Seite bis «load», vor dem Demobestand
  await page.goto(BASE + '/', { waitUntil: 'load' })
  await page.waitForTimeout(1500)
  const start = seen.splice(0)
  const result: Record<string, unknown> = {
    kaltstart: {
      antworten: start.length,
      kb: Math.round(start.reduce((s, x) => s + x.bytes, 0) / 1024),
      bilder_kb: Math.round(start.filter((x) => x.type.startsWith('image/')).reduce((s, x) => s + x.bytes, 0) / 1024),
      originale: start.filter((x) => /original|design\//.test(x.url)).length,
    },
  }
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' })
  await openDemo(page)
  seen.splice(0)
  const routes: Record<string, unknown> = {}
  for (const path of ROUTES) {
    await page.goto(BASE + path, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(800)
    for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, 700); await page.waitForTimeout(120) }
    await page.waitForTimeout(600)
    if (path === '/') await page.screenshot({ path: OUT.replace(/\.json$/, '-heute.png'), scale: 'css' })
    const imgs = seen.splice(0).filter((x) => x.type.startsWith('image/'))
    routes[path] = {
      bilder: imgs.length,
      kb: Math.round(imgs.reduce((s, x) => s + x.bytes, 0) / 1024),
      testbilder: imgs.filter((x) => x.url.includes('/testbilder/')).length,
      freisteller: imgs.filter((x) => x.url.includes('/uebungen/')).length,
      originale: imgs.filter((x) => /original|design\//.test(x.url)).length,
    }
  }
  result.routen = routes
  mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true })
  writeFileSync(OUT, JSON.stringify(result, null, 2))
})
