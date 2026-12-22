import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import path from 'node:path'

/**
 * Fremdprüfung (docs/sprint/FREMDPRUEFUNG-P0.md): Wann läuft die neue Fassung?
 * Zwei echte Bauten, ein echter Service Worker, eine Adresse, deren Inhalt
 * mitten im Lauf wechselt wie bei einer Auslieferung.
 *
 * Braucht zwei Verzeichnisse und wird sonst übersprungen:
 *   KYDON_ALT=<Bau von fcb5f5c8>  KYDON_DIST=<Bau des geprüften Stands>
 */

const ALT = process.env.KYDON_ALT ?? ''
const NEU = process.env.KYDON_DIST ?? ''
const ART: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.wasm': 'application/wasm' }

test.skip(!existsSync(path.join(ALT, 'sw.js')) || !existsSync(path.join(NEU, 'sw.js')) || !ALT || !NEU, 'KYDON_ALT und KYDON_DIST fehlen')
test.beforeEach(() => { test.setTimeout(150_000) })

/** Eine Auslieferung. `zusatz` macht aus demselben Bau eine weitere Fassung: der Service Worker unterscheidet sich. */
class Auslieferung {
  dir = ALT
  zusatz = ''
  private server!: Server
  url = ''
  async start() {
    this.server = createServer((req, res) => {
      const name = decodeURIComponent(new URL(req.url!, 'http://x').pathname)
      const file = path.join(this.dir, name)
      const da = existsSync(file) && statSync(file).isFile()
      if (!da && path.extname(name)) return void res.writeHead(404).end()
      const ziel = da ? file : path.join(this.dir, 'index.html')
      res.writeHead(200, { 'content-type': ART[path.extname(ziel)] ?? 'application/octet-stream', 'cache-control': 'no-cache' })
      if (name === '/sw.js') return void res.end(readFileSync(ziel, 'utf8') + this.zusatz)
      createReadStream(ziel).pipe(res)
    })
    await new Promise<void>((ok) => this.server.listen(0, 'localhost', ok))
    this.url = `http://localhost:${(this.server.address() as AddressInfo).port}`
  }
  stop() {
    this.server.closeAllConnections()
    this.server.close()
  }
}

const kern = (dir: string) => /src="(\/assets\/index-[^"]+\.js)"/.exec(readFileSync(path.join(dir, 'index.html'), 'utf8'))![1]
const fassung = async (p: Page) => {
  const src = await p.evaluate(() => [...document.scripts].map((s) => s.getAttribute('src') ?? '').join())
  return src.includes(kern(ALT)) ? 'alt' : src.includes(kern(NEU)) ? 'neu' : `? ${src}`
}
const worker = (p: Page) => p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return { aktiv: r?.active?.state ?? null, wartet: r?.waiting != null } })
/** Die App kommt wieder nach vorn: dann fragt sie nach einer neuen Fassung. */
const nachVorn = (p: Page) => p.evaluate(() => void document.dispatchEvent(new Event('visibilitychange')))
const marke = (p: Page) => p.evaluate(() => void ((window as unknown as { __marke: boolean }).__marke = true))
const nochDa = (p: Page) => p.evaluate(() => (window as unknown as { __marke?: boolean }).__marke === true).catch(() => false)

let a: Auslieferung
let ctx: BrowserContext
test.beforeEach(async ({ browser }) => {
  a = new Auslieferung()
  await a.start()
  ctx = await browser.newContext({ serviceWorkers: 'allow' })
})
test.afterEach(async () => {
  await ctx.close()
  a.stop()
})
async function offen(dir: string): Promise<Page> {
  a.dir = dir
  const p = await ctx.newPage()
  await p.goto(a.url)
  await p.evaluate(() => navigator.serviceWorker.ready)
  // Beim ersten Besuch übernimmt der Worker die Seite erst nach dem Neuladen.
  await p.waitForTimeout(1_500)
  await p.reload()
  await expect.poll(() => p.evaluate(() => navigator.serviceWorker.controller != null)).toBe(true)
  await p.waitForTimeout(1_000)
  await marke(p)
  return p
}

test('V1 die ausgelieferte Fassung ist offen, die neue kommt: nach Rückkehr in die App oder Neuladen läuft die neue', async () => {
  const p = await offen(ALT)
  expect(await fassung(p)).toBe('alt')
  a.dir = NEU
  await nachVorn(p)
  await expect.poll(async () => (await worker(p)).wartet || (await fassung(p)) === 'neu', { timeout: 40_000 }).toBe(true)
  await p.waitForTimeout(5_000)
  const spur = [`offen: ${await fassung(p)}`]
  for (let i = 1; i <= 3; i++) {
    await p.reload()
    await p.waitForTimeout(2_500)
    spur.push(`${i}. Neuladen: ${await fassung(p)}`)
  }
  const zweites = await ctx.newPage()
  await zweites.goto(a.url)
  await zweites.waitForTimeout(1_500)
  spur.push(`zweites Fenster: ${await fassung(zweites)}`)
  const vorher = await fassung(p)
  await zweites.close()
  await p.close()
  await new Promise((r) => setTimeout(r, 2_000))
  const q = await ctx.newPage()
  await q.goto(a.url)
  await q.waitForTimeout(2_000)
  spur.push(`alle Fenster zu, neu geöffnet: ${await fassung(q)}`)
  console.log(`V1 ${spur.join('; ')}`)
  expect(await fassung(q)).toBe('neu')
  expect(vorher, 'nach dreimal Neuladen').toBe('neu')
})

test('V2 Gegenprobe: folgte auf die ausgelieferte Fassung eine ihrer Art, übernähme sie das offene Fenster von selbst', async () => {
  const p = await offen(ALT)
  a.zusatz = '\n// nächste'
  await nachVorn(p)
  await expect.poll(() => nochDa(p), { timeout: 40_000 }).toBe(false)
  expect((await worker(p)).wartet).toBe(false)
})

test('V3 von der neuen Fassung zur übernächsten: sie wartet und kommt beim Wechsel des Bildschirms', async () => {
  const p = await offen(NEU)
  a.zusatz = '\n// nächste'
  await nachVorn(p)
  await expect.poll(async () => (await worker(p)).wartet, { timeout: 40_000 }).toBe(true)
  await p.waitForTimeout(3_000)
  expect(await nochDa(p), 'nie mitten auf dem Bildschirm').toBe(true)
  await p.evaluate(() => { history.pushState({}, '', '/datenschutz'); dispatchEvent(new PopStateEvent('popstate')) })
  await expect.poll(() => nochDa(p), { timeout: 20_000 }).toBe(false)
  expect((await worker(p)).wartet).toBe(false)
})

test('V4 zwei Fenster der neuen Fassung: wechselt eines den Bildschirm, bleibt das andere stehen, wo gerade getippt wird', async () => {
  const p = await offen(NEU)
  const q = await ctx.newPage()
  await q.goto(a.url)
  await q.waitForTimeout(1_500)
  await marke(q)
  a.zusatz = '\n// nächste'
  await nachVorn(p)
  await expect.poll(async () => (await worker(p)).wartet, { timeout: 40_000 }).toBe(true)
  await p.waitForTimeout(2_000)
  await p.evaluate(() => { history.pushState({}, '', '/datenschutz'); dispatchEvent(new PopStateEvent('popstate')) })
  await expect.poll(() => nochDa(p), { timeout: 20_000 }).toBe(false)
  await q.waitForTimeout(4_000)
  expect(await nochDa(q), 'das zweite Fenster wurde neu geladen').toBe(true)
})

test('V5 ausgelieferte Fassung ohne Netz: sie startet weiter, und mit Netz kommt die neue erst, wenn alle Fenster zu waren', async () => {
  const p = await offen(ALT)
  await ctx.setOffline(true)
  a.dir = NEU
  await p.close()
  const q = await ctx.newPage()
  await q.goto(a.url)
  await q.waitForTimeout(2_000)
  const ohne = await fassung(q)
  await ctx.setOffline(false)
  await q.evaluate(() => void window.dispatchEvent(new Event('online')))
  await expect.poll(async () => (await worker(q)).wartet || (await fassung(q)) === 'neu', { timeout: 40_000 }).toBe(true)
  await q.waitForTimeout(3_000)
  const mit = await fassung(q)
  await q.close()
  await new Promise((r) => setTimeout(r, 2_000))
  const z = await ctx.newPage()
  await z.goto(a.url)
  await z.waitForTimeout(2_000)
  console.log(`V5 ohne Netz: ${ohne}; Netz wieder da, Fenster offen: ${mit}; neu geöffnet: ${await fassung(z)}`)
  expect(ohne).toBe('alt')
  expect(await fassung(z)).toBe('neu')
})

test('V6 Versuch, kein Urteil: aktivierte sich die neue Fassung sofort, übernähme sie auch das offene Fenster der ausgelieferten', async () => {
  const p = await offen(ALT)
  a.dir = NEU
  a.zusatz = '\nself.addEventListener("install", () => self.skipWaiting())'
  await nachVorn(p)
  await expect.poll(() => fassung(p).catch(() => ''), { timeout: 40_000 }).toBe('neu')
})
