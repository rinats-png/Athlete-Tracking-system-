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
 * Fremdprüfung Fassungswechsel mit Service Worker (docs/sprint/FREMDPRUEFUNG-P0.md). Gerüst wie in
 * `fassungswechsel.spec.ts` (Browser unmittelbar gesteuert), aber der Server verhält sich wie die
 * Auslieferung: Fehlendes wird die Startseite (`_redirects`), `/assets/` ist ein Jahr haltbar.
 *
 * `KYDON_404=1`: Fehlendes unter `/assets/` antwortet 404 statt mit der Startseite (Gegenprobe zu V2).
 *   KYDON_DIST=<geprüfter Bau>  KYDON_DIST_NEU=<derselbe Stand mit KEY=platzhalter2 gebaut>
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
let chrome: ChildProcess
let profil = ''
let steuerung = ''

test.beforeEach(async () => {
  fehlt = () => false
  server = createServer((req, res) => {
    const name = decodeURIComponent(new URL(req.url!, 'http://x').pathname)
    const file = path.join(dir, name)
    const gibt = !fehlt(name) && existsSync(file) && statSync(file).isFile()
    if (!gibt && process.env.KYDON_404 && name.startsWith('/assets/')) return void res.writeHead(404).end()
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
const neuGeladen = (f: Fenster) => expect.poll(() => f.unberuehrt(), { timeout: 15_000 }).toBe(false)


/**
 * Angemeldet arbeitet der alte Worker beim Bildschirmwechsel noch: der Wechsel stösst die Übernahme an,
 * sie folgt nach 30 s Ruhe (gemessen; wer zügig weitertippt, wartet länger), der nächste Wechsel lädt neu.
 */
const uebernommen = async (f: Fenster) => {
  await f.bildschirm('/profil')
  await expect.poll(f.wartet, { timeout: 60_000, intervals: [2_000] }).toBe(false)
  await warte(3_500)
}

/** Was der Bildschirm zeigt: Überschrift, Fehleransicht, ob die App überhaupt läuft. */
const bild = (f: Fenster) => f.js(`JSON.stringify({h:document.querySelector('main h1')?.textContent??null,fehler:!!document.querySelector('[data-testid=route-error]'),nav:!!document.querySelector('nav'),pfad:location.pathname})`) as Promise<string>

test('V1 neue Fassung liegt bereit, zwei Fenster: jeder Bildschirm öffnet, beide landen auf der neuen, der Bestand bleibt', async () => {
  dir = ALT
  const p = await Fenster.auf()
  const q = await Fenster.auf()
  dir = NEU
  await p.nachVorn()
  await expect.poll(p.wartet, { timeout: 30_000 }).toBe(true)
  await warte(1_000)
  expect(await p.unberuehrt()).toBe(true)
  for (const runde of ['alt', 'neu']) {
  if (runde === 'neu') await uebernommen(p)
  for (const f of [p, q])
    for (const w of ['/verlauf/werte', '/plan/uebungen', '/tests/cooper_12min', '/analyse']) {
      await f.bildschirm(w)
      await warte(3_000)
      const b = JSON.parse(await bild(f)) as { h: string | null; fehler: boolean; pfad: string }
      expect([b.fehler, b.pfad, b.h !== null], `${runde} ${w} ${JSON.stringify(b)}`).toEqual([false, w, true])
    }
  }
  expect([await p.kern(), await q.kern()]).toEqual([kern(NEU), kern(NEU)])
  expect(await p.js(`JSON.parse(localStorage.getItem('kydon.data.v1')).athletes[0].name`)).toBe('Ada')
})

for (const was of ['ein Bildschirm', 'das Startpaket'])
  test(`V2 während der Service Worker die neue Fassung holt, fehlt ${was} (Startseite an seiner Stelle): danach läuft die App`, async () => {
    dir = ALT
    const p = await Fenster.auf()
    dir = NEU
    fehlt = (n) => (was === 'ein Bildschirm' ? /\/HistoryScreen-/.test(n) : n === kern(NEU))
    await p.nachVorn()
    // Solange die Datei fehlt, scheitert die Einrichtung (public/sw-vorrat.js) und die alte Fassung läuft weiter.
    await warte(15_000)
    expect(await p.wartet()).toBe(false)
    expect((JSON.parse(await bild(p)) as { nav: boolean }).nav).toBe(true)
    fehlt = () => false
    await p.nachVorn()
    await expect.poll(p.wartet, { timeout: 30_000 }).toBe(true)
    await uebernommen(p)
    if ((await p.unberuehrt()) === true) await p.bildschirm('/verlauf/werte')
    await neuGeladen(p)
    await warte(4_000)
    console.log(was, 'nach Übernahme', await bild(p))
    await p.bildschirm('/verlauf/werte')
    await warte(4_000)
    for (let i = 0; i < 2; i++) { await p.js('void location.reload()'); await warte(5_000); console.log(was, 'neu geladen', await bild(p)) }
    const b = JSON.parse(await bild(p)) as { fehler: boolean; nav: boolean }
    expect([b.nav, b.fehler], 'leere Seite oder Fehleransicht').toEqual([true, false])
  })

/** Was unter `/assets/index-*.js` wirklich im Vorrat liegt: Adresse und Inhaltsart. */
const vorrat = (p: Fenster) => p.js(`(async()=>{const o=[];for(const n of await caches.keys()){const c=await caches.open(n);for(const q of await c.keys()){const u=new URL(q.url).pathname;if(/^\\/assets\\/index-.*js$/.test(u))o.push(u+' '+(await c.match(q)).headers.get('content-type'))}}return o.join(', ')})()`)

/** Ohne Annahme, wann der Worker übernimmt: auch für die ausgelieferte Fassung. */
test('V3 fehlt das Startpaket, während der Worker holt: die Startseite kommt nie an seiner Stelle in den Vorrat', async () => {
  dir = ALT
  const p = await Fenster.auf()
  // Kurz nach dem Einrichten schiebt Chrome die Nachfrage auf: ohne diese Pause wäre der Lauf leer.
  await warte(45_000)
  dir = NEU
  let gefragt = 0
  fehlt = (n) => { if (n !== kern(NEU)) return false; gefragt++; return true }
  await p.nachVorn()
  await p.js('navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>1)')
  const folge: string[] = []
  const merke = async (was: string) => { folge.push(`${was}: gefragt ${gefragt}, läuft ${await p.kern()}, wartet ${await p.wartet()}, Vorrat [${await vorrat(p)}], ${await bild(p)}`) }
  await warte(15_000)
  await merke('während')
  fehlt = () => false
  await p.bildschirm('/profil')
  await warte(35_000)
  await merke('wieder da')
  for (let i = 0; i < 3; i++) { await p.js('void location.reload()'); await warte(5_000); await merke(`neu geladen ${i + 1}`) }
  if (process.env.KYDON_ZEIG) console.log(folge.join('\n'))
  expect(gefragt, 'der Fall ist eingetreten').toBeGreaterThan(0)
  expect(await vorrat(p), folge.join(' | ')).not.toContain('text/html')
  expect((JSON.parse(await bild(p)) as { nav: boolean }).nav, folge.join(' | ')).toBe(true)
})

/** Ein Gerät aus der Zeit davor: Die Startseite liegt schon an der Stelle des Startpakets, die App ist leer. */
test('V4 das Gerät heilt sich mit der nächsten Fassung selbst, ohne dass jemand etwas anderes tut als neu zu laden', async () => {
  dir = ALT
  const p = await Fenster.auf()
  await p.js(`(async()=>{for(const n of await caches.keys()){const c=await caches.open(n);const k=(await c.keys()).find(q=>new URL(q.url).pathname==='${kern(ALT)}');if(k)await c.put(k,new Response('<!doctype html><div id=root></div>',{headers:{'content-type':'text/html'}}))}})()`)
  await p.leeren()
  await p.js('void location.reload()')
  await warte(4_000)
  // Eine Fassung mit public/sw-vorrat.js übergeht den falschen Eintrag sofort; eine ältere bleibt leer.
  const geschuetzt = existsSync(path.join(ALT, 'sw-vorrat.js'))
  expect((JSON.parse(await bild(p)) as { nav: boolean }).nav, 'der Fall ist eingetreten').toBe(geschuetzt)
  dir = NEU
  const laeuft = async () => (JSON.parse((await bild(p)) ?? '{}') as { nav?: boolean }).nav === true
  let nr = 0
  for (; nr < 3 && !(await laeuft()); nr++) { await p.js('void location.reload()'); await warte(12_000) }
  console.log('geheilt nach', nr, 'Neuladen; läuft', await p.kern(), 'neu ist', kern(NEU))
  expect(await laeuft()).toBe(true)
  expect(await vorrat(p)).not.toContain('text/html')
  expect(await p.js(`JSON.parse(localStorage.getItem('kydon.data.v1')).athletes[0].name`)).toBe('Ada')
})
