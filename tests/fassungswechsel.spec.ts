import { expect, test } from '@playwright/test'
import { spawn, type ChildProcess } from 'node:child_process'
import { createReadStream, existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { emptyData } from '../src/lib/store/schema'
import { stubSession } from './helpers'

/**
 * Wann läuft eine neu ausgelieferte Fassung? (src/lib/pwaUpdate.ts, public/sw-uebernahme.js;
 * Befunde V1 und V4 der Fremdprüfung.)
 *
 * Der Browser wird hier unmittelbar gesteuert, nicht über Playwright: das hängt sich an
 * jeden Service Worker, und ein so beobachteter Worker gibt seinen Platz in etwa jedem
 * dritten Lauf nicht her. Gemessen an demselben Bau: beobachtet 5 von 14, unbeobachtet 0 von 18.
 *
 *   KYDON_DIST=<geprüfter Bau>   sonst übersprungen
 *   KYDON_ALT=<Bau der ausgelieferten Fassung>   nur für die Ablösung
 *   KYDON_NAECHSTE=<Bau desselben Stands mit der nächsten Bestandsfassung>   nur für den Fall «höhere Bestandsfassung»:
 *     in `schema.ts` CURRENT_SCHEMA_VERSION + 1 und eine Migration, die nur `version` hebt
 */
const NEU = process.env.KYDON_DIST ?? ''
const ALT = process.env.KYDON_ALT ?? ''
const NAECHSTE = process.env.KYDON_NAECHSTE ?? ''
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
  chrome = spawn(CHROME, ['--headless=new', '--no-sandbox', '--no-proxy-server', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${profil}`, 'about:blank'], { stdio: 'ignore', detached: true })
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
  async zu() {
    this.ws.send(JSON.stringify({ id: ++this.id, method: 'Page.close' }))
    await warte(1_000)
  }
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

// Zwei Reiter, und mit dem Wechsel der Fassung wechselt auch die des Bestands.
const DATEN = 'kydon.data.v1'
const distanzen = async (f: Fenster) => (await f.js(`JSON.stringify(JSON.parse(localStorage.getItem('${DATEN}')).athletes[0].results.map(r=>Object.values(r.values)[0]).sort())`)) as string
const fassung = (f: Fenster) => f.js(`JSON.parse(localStorage.getItem('${DATEN}')).version`)
/** Angemeldet, mit leerem Bestand: die App speichert ihn beim ersten Messen in ihrer eigenen Fassung. */
async function einrichten(f: Fenster, daten: unknown) {
  const werte = {
    'kydon.intro': 'off', 'kydon.locale': 'de', 'kydon.mode': 'guest', 'kydon.whatsnew.seen': '9999-12-31', 'kydon.sync.enabled': 'off',
    'kydon.analytics.consent.v1': JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }),
    'kydon.account.v1': JSON.stringify({ name: 'Prueflauf', email: 'pruef@baseline.test', role: 'athlete', planId: null, createdAt: '2026-01-01T00:00:00.000Z', dpaAcceptedAt: null, dpaVersion: null }),
    'kydon.auth': JSON.stringify(stubSession()),
    [DATEN]: JSON.stringify(daten),
  }
  await f.js(`for(const [k,v] of Object.entries(${JSON.stringify(werte)}))localStorage.setItem(k,v)`)
}
async function neuLaden(f: Fenster) {
  await f.js('window.__marke=0;location.reload()')
  await expect.poll(() => f.js(`window.__marke===undefined&&document.readyState==='complete'&&document.querySelector('#root')?.childElementCount>0`), { timeout: 20_000 }).toBe(true)
  await f.js('window.__marke=1')
}
const feld = `[...document.querySelectorAll('input')].find(i=>/^Distanz/.test(i.getAttribute('aria-label')??i.labels?.[0]?.textContent??''))`
const bereit = (f: Fenster) => expect.poll(() => f.js(`${feld}!=null`), { timeout: 20_000 }).toBe(true)
const eintippen = (f: Fenster, meter: number) =>
  f.js(`{const i=${feld};Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'${meter}');i.dispatchEvent(new Event('input',{bubbles:true}))}`)
const speichern = (f: Fenster) => f.js(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Ergebnis speichern').click()`)

test('aus der ausgelieferten Fassung, zwei Fenster: das alte speichert, als das neue schon zu ist — beim nächsten Start sind beide Messungen da', async () => {
  test.skip(!da(ALT), 'KYDON_ALT fehlt')
  dir = ALT
  const p = await Fenster.auf()
  const leer = emptyData() as unknown as { version: number; athletes: { profile: Record<string, unknown> }[] }
  leer.athletes[0].profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
  // So alt wie die ausgelieferte Fassung: Alles Weitere ergänzt sie selbst.
  await einrichten(p, { ...leer, version: 42 })
  await neuLaden(p)
  const q = await Fenster.auf()
  await q.bildschirm('/tests/cooper_12min')
  await bereit(q)
  await eintippen(q, 2500)
  dir = NEU
  await p.nachVorn()
  await expect.poll(p.kern, { timeout: 30_000 }).toBe(kern(NEU))
  await warte(2_000)
  await p.bildschirm('/tests/cooper_12min')
  await bereit(p)
  await eintippen(p, 3000)
  await speichern(p)
  await expect.poll(() => distanzen(p)).toBe('[3000]')
  // Bis die gedrosselte Zweitschrift geschrieben ist (`BACKUP_THROTTLE_MS`).
  await warte(2_500)
  await p.zu()
  // Das andere Fenster lädt bei der Übernahme nicht neu: Der alte Code speichert, ohne die 3000 zu kennen.
  expect(await q.kern()).toBe(kern(ALT))
  await speichern(q)
  await expect.poll(() => distanzen(q)).toBe('[2500]')
  expect(await fassung(q)).toBe(42)
  await warte(1_000)
  await neuLaden(q)
  expect(await q.kern()).toBe(kern(NEU))
  await expect.poll(() => distanzen(q), { timeout: 10_000 }).toBe('[2500,3000]')
  await warte(2_500)
  await neuLaden(q)
  expect(await distanzen(q)).toBe('[2500,3000]')
})

test('höhere Bestandsfassung: das stehen gebliebene Fenster überschreibt die Messung des neueren nicht, auch wenn das schon zu ist', async () => {
  test.skip(!da(NAECHSTE), 'KYDON_NAECHSTE fehlt')
  test.setTimeout(180_000)
  dir = NEU
  const p = await Fenster.auf()
  const leer = emptyData()
  leer.athletes[0].profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
  await einrichten(p, leer)
  await neuLaden(p)
  const q = await Fenster.auf()
  await q.bildschirm('/tests/cooper_12min')
  await bereit(q)
  await eintippen(q, 2500)
  dir = NAECHSTE
  await p.nachVorn()
  await expect.poll(p.wartet, { timeout: 30_000 }).toBe(true)
  await warte(1_000)
  // Schiebt der Browser die Übernahme auf, lädt die App erst beim nächsten Wechsel neu: also wechseln, bis es so weit ist.
  await expect.poll(async () => {
    await p.bildschirm('/verlauf')
    await warte(3_500)
    if (!(await p.unberuehrt())) return false
    await p.bildschirm('/tests')
    await warte(3_500)
    return p.unberuehrt()
  }, { timeout: 60_000 }).toBe(false)
  await expect.poll(() => p.js(`document.readyState==='complete'&&document.querySelector('#root')?.childElementCount>0`), { timeout: 20_000 }).toBe(true)
  expect(await p.kern()).toBe(kern(NAECHSTE))
  await p.bildschirm('/tests/cooper_12min')
  await bereit(p)
  await eintippen(p, 3000)
  await speichern(p)
  await expect.poll(() => distanzen(p)).toBe('[3000]')
  expect(await fassung(p)).toBe(leer.version + 1)
  await p.zu()
  expect(await q.unberuehrt(), 'das andere Fenster läuft mit altem Code weiter').toBe(true)
  await speichern(q)
  await warte(3_000)
  expect(await distanzen(q)).toContain('3000')
  await neuLaden(q)
  await warte(3_000)
  expect(await distanzen(q)).toContain('3000')
  expect(await fassung(q)).toBe(leer.version + 1)
})
