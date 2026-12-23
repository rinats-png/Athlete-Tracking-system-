import { existsSync, readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join } from 'node:path'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { PRUEF_DIST } from '../playwright.config'
import { emptyData } from '../src/lib/store/schema'
import { stubSession } from './helpers'

/**
 * Fremdprüfung `cloud/b-nachladen-klein` b27c19ad (docs/sprint/FREMDPRUEFUNG-P0.md): wie der erste Fall in
 * `nachladen-vorrat.spec.ts`, aber Fehlendes kommt als 404, ein Jahr haltbar (`_headers`, `/assets/*`).
 * Gegenprobe ohne Haltbarkeit: `KYDON_FREI=1`.
 */
const TYP: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }
const BILDSCHIRM = /\/assets\/HistoryScreen-/
/** Welche Datei gerade fehlt: der Bildschirm, oder das Startpaket selbst (V9). */
let welche = BILDSCHIRM
type Lage = 'heil' | 'fehlt' | 'haengt'
let lage: Lage
let server: Server & { closeAllConnections(): void }
let anfragen: number
test.beforeEach(async () => {
  test.setTimeout(120_000)
  lage = 'heil'
  welche = BILDSCHIRM
  anfragen = 0
  server = createServer((req, res) => {
    const pfad = decodeURIComponent(req.url!.split('?')[0])
    const gemeint = welche.test(pfad)
    if (gemeint) anfragen++
    if (gemeint && lage === 'haengt') return
    const datei = join(PRUEF_DIST, pfad)
    const da = !(gemeint && lage === 'fehlt') && extname(pfad) !== '' && existsSync(datei)
    if (gemeint && lage === 'fehlt') return void res.writeHead(404, { 'content-type': 'text/plain; charset=UTF-8', 'cache-control': process.env.KYDON_FREI ? 'no-store' : 'public, max-age=31536000, immutable' }).end('fehlt')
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

test('V8 der Browser hat das 404 aufgehoben: ist es wieder da, hilft «Neu laden»', async ({ browser }) => {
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


for (const [name, muster] of [['das Startpaket', /\/assets\/index-[^/]*\.js$/], ['der Stil des Startpakets', /\/assets\/index-[^/]*\.css$/]] as const)
  test(`V9 beim ersten Besuch fehlte ${name} (404, ein Jahr haltbar): ist es wieder da, startet die App beim nächsten Öffnen`, async ({ browser }) => {
    welche = muster
    lage = 'fehlt'
    const context = await browser.newContext()
    const page = await context.newPage()
    await page.goto(url(), { waitUntil: 'load' })
    await page.waitForTimeout(1_500)
    lage = 'heil'
    const gut = () => page.evaluate(() => (document.querySelector('#root')?.childElementCount ?? 0) > 0 && [...document.styleSheets].some((s) => /assets\/index-/.test(s.href ?? '') && s.cssRules.length > 0))
    const versuche: boolean[] = []
    for (let i = 0; i < 3; i++) {
      if (i < 2) await page.reload({ waitUntil: 'load' })
      else await page.goto(url(), { waitUntil: 'load' })
      await page.waitForTimeout(2_000)
      versuche.push(await gut())
    }
    console.log('  [V9]', name, 'neu geladen, neu geladen, neu geöffnet:', versuche)
    expect(versuche.at(-1)).toBe(true)
    await context.close()
  })
