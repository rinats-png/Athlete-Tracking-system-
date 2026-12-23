import { createServer, type Server } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { openGuest } from './helpers'
import { CURRENT_SCHEMA_VERSION } from '../src/lib/store/schema'

// «Neu laden» muss die wartende neue Fassung holen, und eine langsame Zweitschrift
// darf nie zur Ersteinrichtung führen. Fiktive Daten.

const DIST = process.env.KYDON_DIST || 'dist'
const TYP: Record<string, string> = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' }
/** Die neue Fassung: wartet wie die ausgelieferte, bis jemand sie bittet. */
const NEU = `self.addEventListener('message', (e) => { if (e.data?.type === 'SKIP_WAITING') self.skipWaiting() })
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => { if (e.request.mode === 'navigate') e.respondWith(new Response('<main id="neue-fassung">neu</main>', { headers: { 'content-type': 'text/html' } })) })`

async function legeNeueren(page: Page, nurZweitschrift: boolean) {
  await page.evaluate(async ({ version, nurZweitschrift }) => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    data.version = version
    const db = await new Promise<IDBDatabase>((r) => {
      const o = indexedDB.open('kydon', 2)
      o.onupgradeneeded = () => { for (const s of ['snapshots', 'healthKeys']) if (!o.result.objectStoreNames.contains(s)) o.result.createObjectStore(s) }
      o.onsuccess = () => r(o.result)
    })
    await new Promise((r) => { const t = db.transaction('snapshots', 'readwrite'); t.objectStore('snapshots').put({ savedAt: '2026-12-01T00:00:00.000Z', data }, 'current'); t.oncomplete = r })
    db.close()
    if (nurZweitschrift) localStorage.removeItem('kydon.data.v1')
    else localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  }, { version: CURRENT_SCHEMA_VERSION + 1, nurZweitschrift })
}

test('«Neu laden» holt die wartende neue Fassung', async ({ browser }) => {
  let neu = false
  const server: Server = createServer((anfrage, antwort) => {
    const weg = (anfrage.url ?? '/').split('?')[0]
    let datei = join(DIST, weg)
    if (!existsSync(datei) || statSync(datei).isDirectory()) datei = join(DIST, 'index.html')
    antwort.writeHead(200, { 'content-type': TYP[extname(datei)] ?? 'application/octet-stream', 'cache-control': 'no-store' })
    antwort.end(neu && weg === '/sw.js' ? NEU : readFileSync(datei))
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  const context = await browser.newContext({ baseURL: `http://localhost:${(server.address() as { port: number }).port}`, serviceWorkers: 'allow' })
  try {
    const page = await context.newPage()
    await openGuest(page)
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.reload()
    await legeNeueren(page, false)
    await page.reload()
    await expect(page.getByTestId('newer-data')).toBeVisible()
    neu = true
    await page.getByRole('button', { name: 'Neu laden' }).click()
    await expect(page.locator('#neue-fassung')).toBeVisible({ timeout: 15_000 })
  } finally {
    await context.close()
    server.closeAllConnections()
    server.close()
  }
})

test('Zweitschrift braucht länger als 3 s: keine Ersteinrichtung, erst «wird geladen», dann die Meldung', async ({ page }) => {
  await openGuest(page)
  await page.goto('/manifest.webmanifest')
  await legeNeueren(page, true)
  await page.addInitScript(() => {
    const echt = indexedDB.open.bind(indexedDB)
    indexedDB.open = (name: string, version?: number) => {
      const anfrage = echt(name, version)
      Object.defineProperty(anfrage, 'onsuccess', { set: (f: (e: Event) => void) => anfrage.addEventListener('success', (e) => setTimeout(() => f.call(anfrage, e), 6000)) })
      return anfrage
    }
  })
  await page.goto('/')
  await expect(page.getByTestId('newer-data-loading')).toBeVisible({ timeout: 5000 })
  await expect(page.getByTestId('newer-data')).toBeVisible({ timeout: 10_000 })
  expect(await page.evaluate(() => localStorage.getItem('kydon.data.v1'))).toBeNull()
})
