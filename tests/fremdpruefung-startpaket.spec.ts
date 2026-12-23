import { existsSync, readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join } from 'node:path'
import { expect, test, type Browser } from '@playwright/test'
import { PRUEF_DIST } from '../playwright.config'

/**
 * Fremdprüfung V9 (`cloud/b-nachladen-v9` 330f12f5), Ränder von `public/theme-init.js`: das Startpaket fehlt beim ersten Besuch.
 * KYDON_DIST=<Bau aus scripts/cloud/bau.sh>. Kein Fall spricht einen Dienst an.
 */
const TYP: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }
const EWIG = 'public, max-age=31536000, immutable'
type Lage = 'heil' | '404' | 'html' | '500' | 'haengt'
let lage: Lage, seiten: number, pakete: number
let server: Server & { closeAllConnections(): void }
test.beforeEach(async () => {
  test.setTimeout(60_000)
  lage = '404'; seiten = 0; pakete = 0
  const einstieg = /src="(\/assets\/index-[^"]+\.js)"/.exec(readFileSync(join(PRUEF_DIST, 'index.html'), 'utf8'))![1]
  server = createServer((req, res) => {
    const pfad = decodeURIComponent(req.url!.split('?')[0])
    if (pfad === '/') seiten++
    if (pfad === einstieg) {
      pakete++
      if (lage === 'haengt') return
      if (lage === '404') return void res.writeHead(404, { 'content-type': 'text/plain', 'cache-control': EWIG }).end('fehlt')
      if (lage === '500') return void res.writeHead(500, { 'content-type': 'text/plain', 'cache-control': EWIG }).end('Störung')
      if (lage === 'html') return void res.writeHead(200, { 'content-type': 'text/html', 'cache-control': EWIG }).end('<!doctype html>')
    }
    const datei = join(PRUEF_DIST, pfad), da = extname(pfad) !== '' && existsSync(datei)
    res.writeHead(200, { 'content-type': da ? (TYP[extname(datei)] ?? 'application/octet-stream') : 'text/html', 'cache-control': pfad.startsWith('/assets/') ? EWIG : 'no-cache' })
    res.end(readFileSync(da ? datei : join(PRUEF_DIST, 'index.html')))
  }) as typeof server
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
})
test.afterEach(() => { server.close(); server.closeAllConnections() })
const url = () => `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
const auf = async (browser: Browser) => { const context = await browser.newContext(); const page = await context.newPage(); await page.goto(url(), { waitUntil: 'commit' }); return { context, page, laeuft: () => page.evaluate(() => (document.querySelector('#root')?.childElementCount ?? 0) > 0).catch(() => false) } }

for (const l of ['404', 'html', '500'] as const) test(`S1 ${l} bleibt: die Seite lädt sich nicht im Kreis neu`, async ({ browser }) => {
  lage = l
  const { context, page } = await auf(browser)
  await page.waitForTimeout(15_000)
  console.log(`  [S1 ${l}] Seitenaufrufe`, seiten, 'Abrufe des Startpakets', pakete)
  expect(seiten).toBeLessThanOrEqual(3)
  await context.close()
})
for (const l of ['404', 'html'] as const) for (const ms of [500, 5_000]) test(`S2 ${l}, nach ${ms} ms wieder da: startet beim nächsten Neuladen, höchstens einmal von Hand`, async ({ browser }) => {
  lage = l
  const { context, page, laeuft } = await auf(browser)
  await page.waitForTimeout(ms); lage = 'heil'; await page.waitForTimeout(4_000)
  const selbst = await laeuft()
  if (!selbst) { await page.reload({ waitUntil: 'commit' }); await page.waitForTimeout(5_000) }
  const einmal = await laeuft()
  if (!einmal) { await page.reload({ waitUntil: 'commit' }); await page.waitForTimeout(4_000) }
  console.log(`  [S2 ${l} ${ms}] von selbst`, selbst, '| nach einmal Neuladen', einmal, '| nach zweimal', await laeuft())
  expect(einmal).toBe(true)
  await context.close()
})
test('S3 der zweite Abruf hängt, dann ist die Datei da: einmal neu laden genügt', async ({ browser }) => {
  const { context, page, laeuft } = await auf(browser)
  await expect.poll(() => pakete).toBeGreaterThan(0); lage = 'haengt'
  await page.waitForTimeout(4_000); lage = 'heil'
  await page.reload({ waitUntil: 'commit' }); await page.waitForTimeout(6_000)
  console.log('  [S3] läuft', await laeuft(), 'Seitenaufrufe', seiten)
  expect(await laeuft()).toBe(true)
  await context.close()
})
test('S4 kein Platz für den Merker (sessionStorage gesperrt): beim zweiten Neuladen von Hand läuft sie', async ({ browser }) => {
  const context = await browser.newContext()
  await context.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error('voll') } })
  const page = await context.newPage(); await page.goto(url(), { waitUntil: 'commit' }); await page.waitForTimeout(2_500)
  lage = 'heil'
  for (let i = 0; i < 2; i++) { await page.reload({ waitUntil: 'commit' }); await page.waitForTimeout(3_000) }
  expect(await page.evaluate(() => (document.querySelector('#root')?.childElementCount ?? 0) > 0)).toBe(true)
  await context.close()
})
