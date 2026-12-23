import { expect, test } from '@playwright/test'
import { spawn, type ChildProcess } from 'node:child_process'
import { createReadStream, existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { stubSession } from './helpers'
import { person, storeOf } from './syncKern'
import { USER } from './syncServer'

/**
 * Fremdprüfung `cloud/b-nachladen-klein` b27c19ad (docs/sprint/FREMDPRUEFUNG-P0.md): 404 statt Startseite, Neuladen ohne
 * Netz beim Fassungswechsel. Gerüst wie `fremdpruefung-vorrat.spec.ts`.
 *   KYDON_DIST=<Bau>  KYDON_DIST_NEU=<derselbe Stand mit KEY=platzhalter2>;  V7 mit KYDON_DIST=<Bau aus main>
 */
const ALT = process.env.KYDON_DIST ?? ''
const NEU = process.env.KYDON_DIST_NEU ?? ''
const CHROME = process.env.KYDON_CHROME ?? '/opt/pw-browsers/chromium'
const da = (dir: string) => !!dir && existsSync(path.join(dir, 'sw.js'))
const ART: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' }
const warte = (ms: number) => new Promise((r) => setTimeout(r, ms))

test.skip(({ browserName }) => browserName !== 'chromium' || !da(ALT) || !da(NEU) || !existsSync(CHROME), 'KYDON_DIST, KYDON_DIST_NEU oder Chromium fehlt')
test.beforeEach(() => { test.setTimeout(240_000) })

let dir = ''
/** Diese Dateien fehlen gerade auf dem Server. */
let fehlt: (name: string) => boolean = () => false
let server: Server
let url = ''
/** Kein Netz: jede Verbindung reisst ab. */
let aus = false
/** `_headers` gibt allem unter `/assets/` ein Jahr; gilt das auch für das 404? */
let haltbar = false
let chrome: ChildProcess
let profil = ''
let steuerung = ''

test.beforeEach(async () => {
  fehlt = () => false
  aus = false
  haltbar = false
  server = createServer((req, res) => {
    if (aus) return void req.socket.destroy()
    const name = decodeURIComponent(new URL(req.url!, 'http://x').pathname)
    const file = path.join(dir, name)
    const gibt = !fehlt(name) && existsSync(file) && statSync(file).isFile()
    if (!gibt && name.startsWith('/assets/')) return void res.writeHead(404, { 'content-type': 'text/plain; charset=UTF-8', ...(haltbar ? { 'cache-control': 'public, max-age=31536000, immutable' } : { 'cache-control': 'no-store' }) }).end('fehlt')
    const ziel = gibt ? file : path.join(dir, 'index.html')
    res.writeHead(200, { 'content-type': ART[path.extname(ziel)] ?? 'application/octet-stream', 'cache-control': name.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' })
    createReadStream(ziel).pipe(res)
  })
  await new Promise<void>((ok) => server.listen(0, 'localhost', ok))
  url = `http://localhost:${(server.address() as AddressInfo).port}`
  profil = mkdtempSync(path.join(tmpdir(), 'kydon-fassung-'))
  chrome = spawn(CHROME, ['--headless=new', '--no-sandbox', '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost , EXCLUDE 127.0.0.1', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${profil}`, 'about:blank'], { stdio: 'ignore', detached: true })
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

const ada = person('athlete-1', 'Ada')
ada.profile = { ...ada.profile, birthDate: '1998-04-02', onboardingCompletedAt: '2026-12-01T08:00:00.000Z' }
const werte = { 'kydon.locale': 'de', 'kydon.intro': 'off', 'kydon.whatsnew.seen': '9999-12-31', 'kydon.mode': 'own', 'kydon.sync.enabled': 'off', 'kydon.auth': JSON.stringify(stubSession(undefined, USER)), 'kydon.data.v1': JSON.stringify(storeOf(ada)), 'kydon.analytics.consent.v1': JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }), 'kydon.account.v1': JSON.stringify({ name: 'Prueflauf', email: 'pruef@baseline.test', role: 'athlete', planId: null, createdAt: '2026-01-01T00:00:00.000Z', dpaAcceptedAt: null, dpaVersion: null }) }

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
    await f.js(`Object.entries(${JSON.stringify(werte)}).forEach(([k,v])=>localStorage.setItem(k,v))`)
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
  /** Den Zwischenspeicher des Browsers leeren, nicht den Vorrat des Workers. */
  leeren = async () => { for (const method of ['Network.enable', 'Network.clearBrowserCache']) this.ws.send(JSON.stringify({ id: ++this.id, method })); await warte(1_000) }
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
const inhalt = (p: Fenster) => p.js(`(document.querySelector('#root')?.childElementCount??0)>0`)

test('V5 fehlt während des Holens eine Datei (404 mit der Haltbarkeit aus _headers) und ist danach wieder da, kommt die neue Fassung an', async () => {
  dir = ALT
  const p = await Fenster.auf()
  await warte(45_000)
  haltbar = !process.env.KYDON_FREI
  dir = NEU
  let gefragt = 0
  fehlt = (n) => { if (n !== kern(NEU)) return false; gefragt++; return true }
  const frage = () => p.js('navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>1,()=>0)')
  await p.nachVorn(); await frage()
  await warte(15_000)
  const vorher = gefragt
  expect(vorher, 'der Fall ist eingetreten').toBeGreaterThan(0)
  fehlt = () => false
  let da = false
  for (let i = 0; i < 4 && !da; i++) {
    await p.js('void location.reload()'); await warte(4_000); await frage(); await warte(15_000)
    da = (await p.wartet()) === true || (await p.kern()) === kern(NEU)
    console.log('V5 Versuch', i + 1, 'da', da, 'läuft', await p.kern(), 'Inhalt', await inhalt(p))
  }
  expect(da, 'neue Fassung liegt bereit oder läuft').toBe(true)
})

test('V6 Neuladen ohne Netz, während die Fassung wechselt: die App kommt wieder', async () => {
  test.setTimeout(570_000)
  dir = ALT
  const p = await Fenster.auf()
  await warte(3_000)
  const zeilen: string[] = []
  let leer = 0, geblieben = 0
  const n = Number(process.env.RUNDEN ?? 12)
  for (let i = 0; i < n; i++) {
    aus = false
    dir = dir === ALT ? NEU : ALT
    await p.js('navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>1,()=>0)')
    let bereit = false
    for (let k = 0; k < 40 && !bereit; k++) { await warte(500); bereit = (await p.wartet()) === true }
    if (!bereit) { zeilen.push(`${i}: keine wartende Fassung, läuft ${await p.kern()}`); await p.js('void location.reload()'); await warte(3_000); continue }
    await p.leeren()
    aus = true
    server.closeAllConnections()
    const pause = [0, 2, 5, 10, 20, 40, 80, 150][i % 8]
    await p.js(`sessionStorage.removeItem('kydon.startNeu');void navigator.serviceWorker.getRegistration().then(r=>{r.waiting.postMessage({type:'SKIP_WAITING'});setTimeout(()=>location.reload(),${pause})})`)
    const spur: string[] = []
    for (let k = 0; k < 14; k++) { await warte(500); spur.push((await inhalt(p)) ? 'x' : '.') }
    const heil = (await inhalt(p)) === true
    if (spur.slice(1).includes('.')) leer++
    if (!heil) geblieben++
    zeilen.push(`${i}: Pause ${pause} ms ${spur.join('')} am Ende ${heil ? 'da' : 'LEER'} läuft ${(await p.kern()) === kern(dir) ? 'neu' : 'alt'}`)
    if (!heil) { await p.js('void location.reload()'); await warte(4_000); zeilen.push(`   nach Neuladen ohne Netz: ${(await inhalt(p)) ? 'da' : 'LEER'}`) }
  }
  console.log(zeilen.join('\n'), `\nzwischendurch leer ${leer}, leer geblieben ${geblieben}`)
  expect(geblieben).toBe(0)
  expect(await p.js(`JSON.parse(localStorage.getItem('kydon.data.v1')).athletes[0].name`)).toBe('Ada')
})

test('V7 aus der ausgelieferten Fassung: das Netz fällt aus, sobald die neue geholt ist', async () => {
  test.setTimeout(570_000)
  const zeilen: string[] = []
  let geblieben = 0
  for (const pause of [0, 100, 300, 600, 1000]) {
    aus = false; dir = ALT
    const p = await Fenster.auf()
    await p.js(`localStorage.setItem('pruef.messung','3210')`)
    await warte(2_000)
    let letzte = 0
    const horch = () => { letzte = Date.now() }
    server.on('request', horch)
    dir = NEU
    await p.leeren()
    letzte = 0
    await p.js('navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>1,()=>0)')
    for (let k = 0; k < 600 && !(letzte && Date.now() - letzte > 60 + pause); k++) await warte(20)
    aus = true; server.closeAllConnections(); server.off('request', horch)
    const spur: string[] = []
    for (let k = 0; k < 16; k++) { await warte(500); if (k === 6) await p.js('void location.reload()'); spur.push((await inhalt(p)) ? 'x' : '.') }
    const heil = (await inhalt(p)) === true
    if (!heil) geblieben++
    zeilen.push(`Pause ${pause}: ${spur.join('')} ${heil ? 'da' : 'LEER'} läuft ${(await p.kern()) === kern(NEU) ? 'neu' : 'alt'} Messung ${await p.js(`localStorage.getItem('pruef.messung')`)} Person ${await p.js(`JSON.parse(localStorage.getItem('kydon.data.v1')).athletes[0].name`)}`)
    if (!heil) { for (let j = 0; j < 2; j++) { await p.js('void location.reload()'); await warte(4_000) } zeilen.push('   2x neu geladen ohne Netz: ' + (await inhalt(p))); aus = false; await p.js('void location.reload()'); await warte(6_000); zeilen.push('   mit Netz: ' + (await inhalt(p))) }
    aus = false
    // Frisches Gerät für die nächste Pause.
    await p.js(`(async()=>{for(const r of await navigator.serviceWorker.getRegistrations())await r.unregister();for(const n of await caches.keys())await caches.delete(n);localStorage.clear();sessionStorage.clear()})()`)
    await p.js('void location.replace("about:blank")'); await warte(1_500)
  }
  console.log(zeilen.join('\n'))
  expect(geblieben).toBe(0)
})
