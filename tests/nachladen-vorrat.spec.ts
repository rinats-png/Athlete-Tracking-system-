import { existsSync, readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join } from 'node:path'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { PRUEF_DIST } from '../playwright.config'
import { emptyData } from '../src/lib/store/schema'
import { stubSession } from './helpers'

/**
 * Fehlt eine Datei, schickt der Server die Startseite (`public/_redirects`), ein Jahr
 * haltbar (`_headers`). Browser und Service Worker heben sie an Stelle des Skripts auf.
 * Eigener kleiner Server: das Abfangen in Playwright schaltet den Zwischenspeicher ab.
 */
const TYP: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }
const BILDSCHIRM = /\/assets\/HistoryScreen-/
type Lage = 'heil' | 'fehlt' | 'haengt'
let lage: Lage
let server: Server & { closeAllConnections(): void }
let anfragen: number
test.beforeEach(async () => {
  test.setTimeout(120_000)
  lage = 'heil'
  anfragen = 0
  server = createServer((req, res) => {
    const pfad = decodeURIComponent(req.url!.split('?')[0])
    const gemeint = BILDSCHIRM.test(pfad)
    if (gemeint) anfragen++
    if (gemeint && lage === 'haengt') return
    const datei = join(PRUEF_DIST, pfad)
    const da = !(gemeint && lage === 'fehlt') && extname(pfad) !== '' && existsSync(datei)
    res.writeHead(200, { 'content-type': da ? (TYP[extname(datei)] ?? 'application/octet-stream') : 'text/html', 'cache-control': pfad.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' })
    res.end(readFileSync(da ? datei : join(PRUEF_DIST, 'index.html')))
  }) as typeof server
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
})
test.afterEach(() => { server.close(); server.closeAllConnections() })
const url = () => `http://127.0.0.1:${(server.address() as AddressInfo).port}`
const verlauf = (page: Page) => page.evaluate(() => { history.pushState(null, '', '/verlauf/werte'); window.dispatchEvent(new PopStateEvent('popstate')) })

/** Angemeldet, eigener leerer Bestand, Abgleich aus: kein Fall spricht einen Dienst an. */
async function starte(context: BrowserContext, worker: boolean) {
  const data = emptyData()
  data.athletes[0].profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
  await context.addInitScript(({ data, session, worker }) => {
    if (!worker && navigator.serviceWorker) navigator.serviceWorker.register = () => Promise.reject(new Error('Prüfung'))
    if (localStorage.getItem('kydon.mode')) return
    for (const [k, v] of Object.entries({
      'kydon.mode': 'own', 'kydon.locale': 'de', 'kydon.intro': 'off', 'kydon.sync.enabled': 'off', 'kydon.whatsnew.seen': '9999-12-31',
      'kydon.data.v1': JSON.stringify(data), 'kydon.auth': JSON.stringify(session),
      'kydon.analytics.consent.v1': JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }),
      'kydon.account.v1': JSON.stringify({ name: 'Prueflauf', email: 'pruef@baseline.test', role: 'athlete', planId: null, createdAt: '2026-01-01T00:00:00.000Z', dpaAcceptedAt: null, dpaVersion: null }),
    })) localStorage.setItem(k, v)
  }, { data, session: stubSession(), worker })
  const page = await context.newPage()
  await page.goto(url(), { waitUntil: 'domcontentloaded' })
  await expect(page.locator('nav').filter({ visible: true }).first()).toBeVisible({ timeout: 20_000 })
  return page
}
const offen = async (page: Page) => {
  await expect(page.locator('main h1').first()).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('route-error')).toHaveCount(0)
}

/** Unter dem Service Worker öffnet der Bildschirm erst mit, dann ohne Server. */
async function ohneServer(page: Page) {
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller != null)).toBe(true)
  await verlauf(page)
  await page.waitForTimeout(3_000)
  await offen(page)
  server.close()
  server.closeAllConnections()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2_000)
  await offen(page)
}

test('der Browser hat die Startseite statt des Skripts aufgehoben: ist es wieder da, hilft «Neu laden»', async ({ browser }) => {
  const context = await browser.newContext()
  const page = await starte(context, false)
  lage = 'fehlt'
  await verlauf(page)
  // Einmal lädt die Fehleransicht von selbst neu, dann bleibt sie stehen.
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('kydon.chunkReload.v1')).catch(() => null), { timeout: 20_000 }).not.toBeNull()
  await expect(page.getByTestId('route-error')).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(1_500)
  lage = 'heil'
  await page.getByRole('button', { name: 'Neu laden' }).click()
  await page.waitForTimeout(2_000)
  await offen(page)
  await context.close()
})

test('der Server schickt die Startseite statt des Skripts, während der Service Worker holt: er richtet sich nicht ein, danach schon', async ({ browser }) => {
  const context = await browser.newContext()
  lage = 'fehlt'
  const page = await starte(context, true)
  await page.waitForTimeout(12_000)
  expect(anfragen, 'der Fall ist eingetreten').toBeGreaterThan(0)
  expect(await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r?.active ?? null))).toBeNull()
  lage = 'heil'
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r?.active?.state === 'activated')), { timeout: 60_000 }).toBe(true)
  await ohneServer(page)
  await context.close()
})

test('die Startseite liegt noch aus einer früheren Fassung im Vorrat: der Bildschirm öffnet, danach auch ohne Server', async ({ browser }) => {
  const context = await browser.newContext()
  const page = await starte(context, true)
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r?.active?.state === 'activated')), { timeout: 60_000 }).toBe(true)
  const ersetzt = await page.evaluate(async () => {
    let n = 0
    for (const name of await caches.keys()) {
      const vorrat = await caches.open(name)
      for (const anfrage of await vorrat.keys())
        if (/\/assets\/HistoryScreen-.*\.js$/.test(new URL(anfrage.url).pathname)) { await vorrat.put(anfrage, new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } })); n++ }
    }
    return n
  })
  expect(ersetzt, 'der Fall ist eingetreten').toBe(1)
  await ohneServer(page)
  await context.close()
})

test('die Leitung hängt, ohne einen Fehler zu melden: nach einer halben Minute wird neu geholt', async ({ browser }) => {
  const context = await browser.newContext()
  const page = await starte(context, false)
  lage = 'haengt'
  await verlauf(page)
  await expect.poll(() => anfragen, { timeout: 15_000 }).toBeGreaterThan(0)
  lage = 'heil'
  await page.waitForTimeout(33_000)
  await offen(page)
  await context.close()
})
