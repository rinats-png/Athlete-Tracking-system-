import { expect, test } from '@playwright/test'
import { spawn, type ChildProcess } from 'node:child_process'
import { createReadStream, existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'

/**
 * Wann läuft eine neu ausgelieferte Fassung? (src/lib/pwaUpdate.ts, public/sw-uebernahme.js;
 * Befunde V1 und V4 der Fremdprüfung.)
 *
 * Der Browser wird hier unmittelbar gesteuert, nicht über Playwright: das hängt sich an
 * jeden Service Worker, und ein so beobachteter Worker gibt seinen Platz in etwa jedem
 * dritten Lauf nicht her. Gemessen an demselben Bau: beobachtet 5 von 14, unbeobachtet 0 von 18.
 *
 * Fremde Adressen löst dieser Browser nicht auf: Ein alter Bau trägt die echte Serveradresse,
 * und Prüfläufe dürfen sie nie erreichen (Vorfall vom 23.12.2026).
 *
 *   KYDON_DIST=<geprüfter Bau>   sonst übersprungen
 *   KYDON_ALT=<Bau der ausgelieferten Fassung>   nur für die Ablösung
 */
const NEU = process.env.KYDON_DIST ?? ''
const ALT = process.env.KYDON_ALT ?? ''
const CHROME = process.env.KYDON_CHROME ?? '/opt/pw-browsers/chromium'
const da = (dir: string) => !!dir && existsSync(path.join(dir, 'sw.js'))
const ART: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' }
const warte = (ms: number) => new Promise((r) => setTimeout(r, ms))

test.skip(({ browserName }) => browserName !== 'chromium' || !da(NEU) || !existsSync(CHROME), 'KYDON_DIST oder Chromium fehlt')
test.beforeEach(() => { test.setTimeout(120_000) })

let dir = ''
/** Hängt am Service Worker und macht aus demselben Bau eine weitere Fassung. */
let zusatz = ''
let server: Server
let url = ''
let chrome: ChildProcess
let profil = ''
let steuerung = ''

test.beforeEach(async () => {
  zusatz = ''
  server = createServer((req, res) => {
    const name = decodeURIComponent(new URL(req.url!, 'http://x').pathname)
    const file = path.join(dir, name)
    const gibt = existsSync(file) && statSync(file).isFile()
    if (!gibt && path.extname(name)) return void res.writeHead(404).end()
    const ziel = gibt ? file : path.join(dir, 'index.html')
    res.writeHead(200, { 'content-type': ART[path.extname(ziel)] ?? 'application/octet-stream', 'cache-control': 'no-cache' })
    if (name === '/sw.js') return void res.end(readFileSync(ziel, 'utf8') + zusatz)
    createReadStream(ziel).pipe(res)
  })
  await new Promise<void>((ok) => server.listen(0, 'localhost', ok))
  url = `http://localhost:${(server.address() as AddressInfo).port}`
  profil = mkdtempSync(path.join(tmpdir(), 'kydon-fassung-'))
  chrome = spawn(CHROME, ['--headless=new', '--no-sandbox', '--no-proxy-server', '--no-first-run', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1', '--remote-debugging-port=0', `--user-data-dir=${profil}`, 'about:blank'], { stdio: 'ignore', detached: true })
  const datei = path.join(profil, 'DevToolsActivePort')
  await expect.poll(() => existsSync(datei) && readFileSync(datei, 'utf8').includes('\n'), { timeout: 20_000 }).toBe(true)
  steuerung = `http://127.0.0.1:${readFileSync(datei, 'utf8').split('\n')[0]}`
})
test.afterEach(async () => {
  const zu = new Promise((r) => chrome.once('exit', r))
  // Die ganze Prozessgruppe: Unterprozesse schreiben sonst noch ins Profil.
  process.kill(-chrome.pid!, 'SIGKILL')
  await zu
  server.closeAllConnections()
  server.close()
  rmSync(profil, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
})

class Fenster {
  private id = 0
  private offen = new Map<number, (d: { result?: { result?: { value?: unknown } } }) => void>()
  private constructor(private ws: WebSocket) {
    ws.onmessage = (m) => {
      const d = JSON.parse(String(m.data)) as { id?: number }
      if (d.id) this.offen.get(d.id)?.(d as never)
    }
  }
  static async auf(): Promise<Fenster> {
    const ziel = (await (await fetch(`${steuerung}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' })).json()) as { webSocketDebuggerUrl: string }
    const ws = new WebSocket(ziel.webSocketDebuggerUrl)
    await new Promise((r) => { ws.onopen = r })
    const f = new Fenster(ws)
    await expect.poll(() => f.js(`navigator.serviceWorker.ready.then(()=>document.readyState)`), { timeout: 30_000 }).toBe('complete')
    // Beim ersten Besuch steuert der Worker die Seite erst nach dem Neuladen.
    await warte(1_000)
    await f.js('location.reload()')
    await expect.poll(() => f.js(`document.readyState==='complete'&&navigator.serviceWorker.controller!=null&&document.querySelector('#root')?.childElementCount>0`), { timeout: 20_000 }).toBe(true)
    await warte(1_000)
    await f.js('window.__marke=1')
    return f
  }
  async js(expression: string): Promise<unknown> {
    const id = ++this.id
    return new Promise((r) => {
      this.offen.set(id, (d) => r(d.result?.result?.value))
      this.ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }))
      setTimeout(() => r(undefined), 5_000)
    })
  }
  wartet = () => this.js('navigator.serviceWorker.getRegistration().then(r=>r.waiting!=null)')
  /** `true`, solange die Seite seit `auf()` nicht neu geladen wurde. */
  unberuehrt = () => this.js('window.__marke===1')
  /** Die App kommt wieder nach vorn: dann fragt sie nach einer neuen Fassung. */
  async nachVorn() {
    this.ws.send(JSON.stringify({ id: ++this.id, method: 'Page.bringToFront' }))
    await expect.poll(() => this.js('document.visibilityState')).toBe('visible')
    await this.js(`void document.dispatchEvent(new Event('visibilitychange'))`)
  }
  bildschirm = (pfad: string) => this.js(`history.pushState({},'','${pfad}');void dispatchEvent(new PopStateEvent('popstate'))`)
  kern = () => this.js(`[...document.scripts].map(s=>s.getAttribute('src')).find(s=>s?.startsWith('/assets/index-'))`)
}
const kern = (d: string) => /src="(\/assets\/index-[^"]+\.js)"/.exec(readFileSync(path.join(d, 'index.html'), 'utf8'))![1]
const neuGeladen = (f: Fenster) => expect.poll(() => f.unberuehrt(), { timeout: 15_000 }).toBe(false)

test('eine weitere Fassung wartet und kommt beim Wechsel des Bildschirms', async () => {
  dir = NEU
  const p = await Fenster.auf()
  zusatz = '\n// nächste'
  await p.nachVorn()
  await expect.poll(p.wartet, { timeout: 30_000 }).toBe(true)
  await warte(2_000)
  expect(await p.unberuehrt(), 'nie mitten auf dem Bildschirm').toBe(true)
  await p.bildschirm('/datenschutz')
  await neuGeladen(p)
  expect(await p.wartet()).toBe(false)
})

test('zwei Fenster: übernimmt eines, bleibt das andere stehen und folgt bei seinem eigenen Bildschirmwechsel', async () => {
  dir = NEU
  const p = await Fenster.auf()
  const q = await Fenster.auf()
  zusatz = '\n// nächste'
  await p.nachVorn()
  await expect.poll(p.wartet, { timeout: 30_000 }).toBe(true)
  await warte(1_000)
  await p.bildschirm('/datenschutz')
  await neuGeladen(p)
  await warte(4_000)
  expect(await q.unberuehrt(), 'das andere Fenster wurde mitten in der Eingabe neu geladen').toBe(true)
  await q.bildschirm('/datenschutz')
  await neuGeladen(q)
})

test('verspätete Übernahme lädt nicht mehr von selbst, sondern beim nächsten Bildschirmwechsel', async () => {
  dir = NEU
  const p = await Fenster.auf()
  // Die nächste Fassung hört auf die Bitte erst nach fünf Sekunden.
  zusatz = '\nconst sofort=self.skipWaiting.bind(self);self.skipWaiting=()=>new Promise(r=>setTimeout(()=>r(sofort()),5000));'
  await p.nachVorn()
  await expect.poll(p.wartet, { timeout: 30_000 }).toBe(true)
  await warte(1_000)
  await p.bildschirm('/datenschutz')
  await expect.poll(p.wartet, { timeout: 20_000 }).toBe(false)
  await warte(2_000)
  expect(await p.unberuehrt()).toBe(true)
  await p.bildschirm('/impressum')
  await neuGeladen(p)
})

test('die ausgelieferte, selbst aktivierende Fassung wird im offenen Fenster abgelöst; danach wird wieder gewartet', async () => {
  test.skip(!da(ALT), 'KYDON_ALT fehlt')
  dir = ALT
  const p = await Fenster.auf()
  expect(await p.kern()).toBe(kern(ALT))
  dir = NEU
  await p.nachVorn()
  await expect.poll(p.kern, { timeout: 30_000 }).toBe(kern(NEU))
  await warte(2_000)
  await p.js('window.__marke=1')
  zusatz = '\n// nächste'
  await p.nachVorn()
  await expect.poll(p.wartet, { timeout: 30_000 }).toBe(true)
  await warte(3_000)
  expect(await p.unberuehrt()).toBe(true)
})
