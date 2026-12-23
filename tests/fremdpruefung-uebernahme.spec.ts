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
 * Fremdprüfung (docs/sprint/FREMDPRUEFUNG-P0.md) des Zweigs `cloud/umbau-fassungswechsel`:
 * Was geschieht in Fenstern, in denen nach der Übernahme noch der alte Code läuft?
 *
 * Drei echte Bauten, sonst übersprungen:
 *   KYDON_ALT=<ausgelieferte Fassung>  KYDON_DIST=<geprüfter Bau>
 *   KYDON_NAECHSTE=<derselbe Stand mit einer Bestandsversion mehr>
 * Chromium wird wie in tests/fassungswechsel.spec.ts unmittelbar gesteuert. Fehlende
 * Dateien beantwortet der Server wie die Auslieferung (public/_redirects) mit index.html.
 */
const ALT = process.env.KYDON_ALT ?? ''
const NEU = process.env.KYDON_DIST ?? ''
const NAECHSTE = process.env.KYDON_NAECHSTE ?? ''
const CHROME = process.env.KYDON_CHROME ?? '/opt/pw-browsers/chromium'
const da = (d: string) => !!d && existsSync(path.join(d, 'sw.js'))
const ART: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' }
const warte = (ms: number) => new Promise((r) => setTimeout(r, ms))

test.skip(({ browserName }) => browserName !== 'chromium' || ![ALT, NEU, NAECHSTE].every(da) || !existsSync(CHROME), 'KYDON_ALT, KYDON_DIST, KYDON_NAECHSTE oder Chromium fehlen')
test.beforeEach(() => { test.setTimeout(200_000) })

let dir = ''
/** Der Server ist nicht erreichbar, wie ohne Netz. */
let tot = false
let zusatz = ''
let netz = true
let server: Server
let url = ''
let chrome: ChildProcess
let profil = ''
let steuerung = ''

test.beforeEach(async () => {
  zusatz = ''
  netz = true
  tot = false
  server = createServer((req, res) => {
    if (tot) return void req.socket.destroy()
    if (!netz) return void req.socket.destroy()
    const name = decodeURIComponent(new URL(req.url!, 'http://x').pathname)
    const file = path.join(dir, name)
    const ziel = existsSync(file) && statSync(file).isFile() ? file : path.join(dir, 'index.html')
    res.writeHead(200, { 'content-type': ART[path.extname(ziel)] ?? 'application/octet-stream', 'cache-control': 'no-cache' })
    if (name === '/sw.js') return void res.end(readFileSync(ziel, 'utf8') + zusatz)
    createReadStream(ziel).pipe(res)
  })
  await new Promise<void>((ok) => server.listen(0, 'localhost', ok))
  url = `http://localhost:${(server.address() as AddressInfo).port}`
  profil = mkdtempSync(path.join(tmpdir(), 'kydon-uebernahme-'))
  // Kein Fall erreicht einen echten Dienst: jeder andere Name ist unauflösbar.
  chrome = spawn(CHROME, ['--headless=new', '--no-sandbox', '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${profil}`, 'about:blank'], { stdio: 'ignore', detached: true })
  const datei = path.join(profil, 'DevToolsActivePort')
  await expect.poll(() => existsSync(datei) && readFileSync(datei, 'utf8').includes('\n'), { timeout: 20_000 }).toBe(true)
  steuerung = `http://127.0.0.1:${readFileSync(datei, 'utf8').split('\n')[0]}`
})
test.afterEach(async () => {
  const zu = new Promise((r) => chrome.once('exit', r))
  process.kill(-chrome.pid!, 'SIGKILL')
  await zu
  server.closeAllConnections()
  server.close()
  rmSync(profil, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
})

/** Angemeldet, eigener leerer Bestand, Abgleich aus. Version 42 liest jede der drei Fassungen. */
const start = () => {
  const store = { ...emptyData(), version: 42 } as unknown as ReturnType<typeof emptyData>
  store.athletes[0].profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
  const konto = { name: 'Prueflauf', email: 'pruef@baseline.test', role: 'athlete', planId: null, createdAt: '2026-01-01T00:00:00.000Z', dpaAcceptedAt: null, userId: '00000000-0000-4000-8000-000000000001' }
  return {
    'kydon.locale': 'de', 'kydon.intro': 'off', 'kydon.sync.enabled': 'off', 'kydon.mode': 'guest', 'kydon.whatsnew.seen': '9999-12-31',
    'kydon.analytics.consent.v1': JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }),
    'kydon.account.v1': JSON.stringify(konto), 'kydon.auth': JSON.stringify(stubSession()), 'kydon.data.v1': JSON.stringify(store),
  }
}

class Fenster {
  private id = 0
  private offen = new Map<number, (d: { result?: { result?: { value?: unknown } } }) => void>()
  private constructor(private ws: WebSocket) {
    ws.onmessage = (m) => {
      const d = JSON.parse(String(m.data)) as { id?: number }
      if (d.id) this.offen.get(d.id)?.(d as never)
    }
  }
  /** `erstbesuch`: nicht neu geladen, seit der Worker da ist. */
  static async auf(pfad: string, erstbesuch = false): Promise<Fenster> {
    const ziel = (await (await fetch(`${steuerung}/json/new?${encodeURIComponent(url + '/favicon.svg')}`, { method: 'PUT' })).json()) as { webSocketDebuggerUrl: string }
    const ws = new WebSocket(ziel.webSocketDebuggerUrl)
    await new Promise((r) => { ws.onopen = r })
    const f = new Fenster(ws)
    await expect.poll(() => f.js('location.origin')).toBe(url)
    await f.js(`if(!localStorage.getItem('kydon.data.v1'))for(const [k,v] of Object.entries(${JSON.stringify(start())}))localStorage.setItem(k,v)`)
    await f.js(`location.href=${JSON.stringify(url + pfad)}`)
    await expect.poll(() => f.js(`location.pathname===${JSON.stringify(pfad)}&&navigator.serviceWorker.ready.then(()=>document.readyState)`), { timeout: 30_000 }).toBe('complete')
    await warte(1_000)
    if (!erstbesuch) {
      await f.js('location.reload()')
      await expect.poll(() => f.js(`document.readyState==='complete'&&navigator.serviceWorker.controller!=null&&document.querySelector('#root')?.childElementCount>0`), { timeout: 20_000 }).toBe(true)
      await warte(1_500)
    }
    await f.js('window.__marke=1')
    return f
  }
  cdp(method: string, params: object = {}): Promise<{ result?: { result?: { value?: unknown } } }> {
    const id = ++this.id
    return new Promise((r) => {
      this.offen.set(id, r)
      this.ws.send(JSON.stringify({ id, method, params }))
      setTimeout(() => r({}), 5_000)
    })
  }
  js = async (expression: string): Promise<unknown> => (await this.cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value
  wartet = () => this.js('navigator.serviceWorker.getRegistration().then(r=>r.waiting!=null)')
  unberuehrt = () => this.js('window.__marke===1')
  async nachVorn() {
    await this.cdp('Page.bringToFront')
    await expect.poll(() => this.js('document.visibilityState')).toBe('visible')
    await this.js(`void document.dispatchEvent(new Event('visibilitychange'))`)
  }
  bildschirm = (pfad: string) => this.js(`history.pushState({},'','${pfad}');void dispatchEvent(new PopStateEvent('popstate'))`)
  kern = async () => String(await this.js(`[...document.scripts].map(s=>s.getAttribute('src')).find(s=>s?.startsWith('/assets/index-'))`))
  text = async () => String(await this.js('document.body.innerText'))
  version = () => this.js(`JSON.parse(localStorage.getItem('kydon.data.v1')).version`)
  distanzen = () => this.js(`JSON.parse(localStorage.getItem('kydon.data.v1')).athletes[0].results.map(r=>r.values.distanceM)`)
  async tippe(wert: string) {
    const feld = `[...document.querySelectorAll('label')].filter(l=>/^Distanz/.test(l.innerText)).map(l=>l.control??l.querySelector('input'))[0]??document.querySelector('input[aria-label^="Distanz"]')`
    await expect.poll(() => this.js(`!!(${feld})`), { timeout: 20_000 }).toBe(true)
    await this.js(`(()=>{const i=${feld};Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'${wert}');i.dispatchEvent(new Event('input',{bubbles:true}))})()`)
    await expect.poll(this.eingabe).toBe(wert)
  }
  eingabe = () => this.js(`([...document.querySelectorAll('label')].filter(l=>/^Distanz/.test(l.innerText)).map(l=>l.control??l.querySelector('input'))[0]??document.querySelector('input[aria-label^="Distanz"]'))?.value??null`)
  knopf = (name: string) => this.js(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.innerText.trim()===${JSON.stringify(name)}||b.getAttribute('aria-label')===${JSON.stringify(name)})&&b.offsetParent!==null);b?.click();return !!b})()`)
}
const kern = (d: string) => /src="(\/assets\/index-[^"]+\.js)"/.exec(readFileSync(path.join(d, 'index.html'), 'utf8'))![1]

/** Zwei Fenster der geprüften Fassung; in `q` steht eine Eingabe, `p` übernimmt die nächste. */
async function uebernommen() {
  dir = NEU
  const p = await Fenster.auf('/tests')
  const q = await Fenster.auf('/tests/cooper_12min')
  await q.tippe('2800')
  dir = NAECHSTE
  await p.nachVorn()
  await expect.poll(p.wartet, { timeout: 40_000 }).toBe(true)
  await warte(1_000)
  // Der Browser schiebt die Übernahme oft um rund 30 Sekunden auf; dann lädt das Fenster erst beim nächsten Wechsel.
  for (let i = 0; i < 12 && (await p.kern()) !== kern(NAECHSTE); i++) {
    await p.bildschirm(i % 2 ? '/tests' : '/verlauf')
    await warte(5_000)
  }
  expect(await p.kern()).toBe(kern(NAECHSTE))
  expect(await q.unberuehrt()).toBe(true)
  expect(await q.eingabe()).toBe('2800')
  return { p, q }
}

test('L1 die nächste Fassung hebt den Bestand an, im anderen Fenster steht noch eine Messung: nach «Speichern» ist sie da oder steht noch im Feld', async () => {
  const { p, q } = await uebernommen()
  // Die neue Fassung schreibt einmal: ab jetzt trägt der Bestand ihre Version.
  await p.js(`(()=>{const k='kydon.data.v1',d=JSON.parse(localStorage.getItem(k));d.version=Math.max(d.version,53);localStorage.setItem(k,JSON.stringify(d))})()`)
  await warte(1_000)
  const hinweis = /neueren KYDON-Version/.test(await q.text())
  expect(await q.knopf('Ergebnis speichern')).toBe(true)
  await warte(3_000)
  const pfad = await q.js('location.pathname')
  await warte(4_000)
  console.log(`L1 Hinweis vor dem Speichern: ${hinweis}; danach ${pfad}, neu geladen: ${!(await q.unberuehrt())}; gespeichert ${JSON.stringify(await q.distanzen())}; im Feld ${await q.eingabe()}; Version ${await q.version()}`)
  expect(((await q.distanzen()) as number[]).includes(2800) || (await q.eingabe()) === '2800', 'die Messung ist weg').toBe(true)
})

for (const mitNetz of [true, false]) {
  test(`L2 im überholten Fenster den Timer öffnen, ${mitNetz ? 'mit' : 'ohne'} Netz: die Eingabe bleibt`, async () => {
    const { q } = await uebernommen()
    if (!mitNetz) {
      netz = false
      server.closeAllConnections()
      await q.cdp('Network.enable')
      await q.cdp('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
    }
    await q.nachVorn()
    expect(await q.knopf('Schnellaktionen öffnen')).toBe(true)
    await warte(800)
    await q.js(`[...document.querySelectorAll('[data-testid="orb-timer"]')].find(b=>b.offsetParent!==null)?.click()`)
    await warte(5_000)
    console.log(`L2 ${mitNetz ? 'mit' : 'ohne'} Netz: neu geladen ${!(await q.unberuehrt())}, Fehlerseite ${await q.js(`!!document.querySelector('[data-testid="route-error"]')`)}, Timer ${await q.js(`!!document.querySelector('[data-testid="quick-timer"]')`)}, Feld ${await q.eingabe()}`)
    expect(await q.eingabe()).toBe('2800')
  })
}

test('L6 ein einziges Fenster: der Wechsel zur Messung bestellt die nächste Fassung, sie kommt verspätet; danach den Timer öffnen: die Eingabe bleibt', async () => {
  dir = NEU
  const p = await Fenster.auf('/tests')
  dir = NAECHSTE
  // Fest statt zufällig: angemeldet dauerte es in den meisten Läufen rund 30 Sekunden.
  zusatz = '\nconst sofort=self.skipWaiting.bind(self);self.skipWaiting=()=>new Promise(r=>setTimeout(()=>r(sofort()),8000));'
  await p.nachVorn()
  await expect.poll(p.wartet, { timeout: 40_000 }).toBe(true)
  await warte(1_000)
  await p.bildschirm('/tests/cooper_12min')
  await p.tippe('2800')
  await expect.poll(p.wartet, { timeout: 90_000, intervals: [1_000] }).toBe(false)
  await warte(2_000)
  const alterCode = (await p.kern()) === kern(NEU)
  expect(await p.eingabe()).toBe('2800')
  expect(await p.knopf('Schnellaktionen öffnen')).toBe(true)
  await warte(800)
  await p.js(`[...document.querySelectorAll('[data-testid="orb-timer"]')].find(b=>b.offsetParent!==null)?.click()`)
  await warte(5_000)
  console.log(`L6 nach der Übernahme alter Code: ${alterCode}; neu geladen ${!(await p.unberuehrt())}; Feld ${await p.eingabe()}`)
  expect(await p.eingabe()).toBe('2800')
})

test('L3 der Vermerk ist weg: die nächste Fassung übernimmt sofort, lädt aber kein Fenster mitten in der Eingabe neu, und alle kommen nach', async () => {
  dir = NEU
  const p = await Fenster.auf('/tests')
  const q = await Fenster.auf('/tests/cooper_12min')
  await q.tippe('2800')
  expect(await p.js(`caches.delete('kydon-wartende-fassung')`)).toBe(true)
  dir = NAECHSTE
  await p.nachVorn()
  await expect.poll(() => p.js(`caches.has('kydon-wartende-fassung')`), { timeout: 40_000 }).toBe(true)
  await warte(4_000)
  expect(await p.wartet()).toBe(false)
  expect([await p.unberuehrt(), await q.unberuehrt(), await q.eingabe()]).toEqual([true, true, '2800'])
  for (const f of [p, q]) {
    await f.bildschirm('/verlauf')
    await expect.poll(f.kern, { timeout: 20_000 }).toBe(kern(NAECHSTE))
  }
  // Ab jetzt wird wieder gewartet.
  await p.js('window.__marke=1')
  zusatz = '\n// übernächste'
  await p.nachVorn()
  await expect.poll(p.wartet, { timeout: 40_000 }).toBe(true)
  expect(await p.unberuehrt()).toBe(true)
})

test('L4 drei alte Fenster (eines im Erstbesuch, eines im Hintergrund eingefroren): keines schreibt danach noch mit altem Code', async () => {
  dir = ALT
  const erst = await Fenster.auf('/tests/cooper_12min', true)
  const p = await Fenster.auf('/tests')
  const eis = await Fenster.auf('/tests/cooper_12min')
  // Die alte App hält eine Fassung nur für fremd, wenn sie über eine Minute nach dem Start kommt.
  await warte(62_000)
  await eis.cdp('Page.setWebLifecycleState', { state: 'frozen' })
  dir = NEU
  await p.nachVorn()
  await expect.poll(p.kern, { timeout: 40_000 }).toBe(kern(NEU))
  await warte(4_000)
  const ohne = await erst.kern()
  await eis.cdp('Page.setWebLifecycleState', { state: 'active' })
  await eis.nachVorn()
  await warte(4_000)
  console.log(`L4 Erstbesuch: ${ohne === kern(NEU) ? 'neu' : 'alt'}; eingefroren und zurück: ${(await eis.kern()) === kern(NEU) ? 'neu' : 'alt'}`)
  expect([ohne, await eis.kern()]).toEqual([kern(NEU), kern(NEU)])
})

test('L5 Erstbesuch der alten App, die neue Fassung kommt schon in der ersten Minute: auch dieses Fenster schreibt nicht mit altem Code über den neuen Bestand', async () => {
  dir = ALT
  const erst = await Fenster.auf('/tests/cooper_12min', true)
  dir = NEU
  await erst.nachVorn()
  await expect.poll(() => erst.js(`caches.has('kydon-wartende-fassung')`), { timeout: 40_000 }).toBe(true).catch(() => {})
  console.log(`L5 Worker: ${JSON.stringify(await erst.js(`navigator.serviceWorker.getRegistration().then(async r=>({aktiv:r.active?.state,wartet:!!r.waiting,laedt:!!r.installing,steuert:!!navigator.serviceWorker.controller,vermerk:await caches.has('kydon-wartende-fassung')}))`))}`)
  await warte(3_000)
  const alt = (await erst.kern()) === kern(ALT)
  const p = await Fenster.auf('/tests')
  await p.js(`(()=>{const k='kydon.data.v1',d=JSON.parse(localStorage.getItem(k));d.version=52;d.athletes[0].spaeter=1;d.athletes[0].results=[];d.role='coach';localStorage.setItem(k,JSON.stringify(d))})()`)
  if (alt) {
    await erst.nachVorn()
    await erst.knopf('Ergebnis speichern')
    await warte(3_000)
  }
  console.log(`L5 das Fenster läuft ${alt ? 'alt weiter' : 'neu'}; Bestand danach Version ${await p.version()}, Rolle ${await p.js(`JSON.parse(localStorage.getItem('kydon.data.v1')).role`)}`)
  expect(await p.version()).toBeGreaterThan(42)
})

test('L7 zur Kenntnis: nach der neuen Fassung wird die bisherige noch einmal ausgeliefert (Zurückrollen): was wird aus dem Bestand?', async () => {
  dir = NEU
  const p = await Fenster.auf('/tests/cooper_12min')
  await p.tippe('2800')
  await p.knopf('Ergebnis speichern')
  await expect.poll(p.distanzen).toEqual([2800])
  const vorher = await p.version()
  await warte(4_000)
  dir = ALT
  await p.nachVorn()
  for (let i = 0; i < 12 && (await p.kern()) !== kern(ALT); i++) {
    await p.bildschirm(i % 2 ? '/tests' : '/verlauf')
    await warte(5_000)
  }
  expect(await p.kern()).toBe(kern(ALT))
  await warte(3_000)
  console.log(`L7 vorher Version ${vorher}; bisherige App: Version ${await p.version()}, Messungen ${JSON.stringify(await p.distanzen())}, sie zeigt: ${(await p.text()).replace(/\s+/g, ' ').slice(0, 160)}`)
})

for (const mit of [false, true]) {
  test(`V7 ohne Netz gestartet, Netz zurück, ${mit ? 'neue Fassung' : 'Kontrolle: keine Auslieferung'}: die Bildschirme gehen im offenen alten Fenster noch auf`, async () => {
    dir = ALT
    let p = await Fenster.auf('/')
    tot = true
    // Neu gestartet ohne Netz: der Worker liefert die Seite, seine Registrierung kommt nicht durch.
    const vorige = p
    p = await Fenster.auf('/', true)
    await vorige.js('window.close()')
    await vorige.cdp('Page.close')
    await p.cdp('Network.enable')
    await p.cdp('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
    await p.js('location.reload()')
    await warte(4_000)
    expect(await p.js('navigator.onLine'), 'das Gerät kennt sich als offline').toBe(false)
    expect(await p.kern(), 'ohne Netz startet die alte').toBe(kern(ALT))
    tot = false
    if (mit) dir = NEU
    await p.cdp('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
    expect(await p.js('navigator.onLine')).toBe(true)
    await p.nachVorn()
    await warte(12_000)
    const spur = [`vorher ${(await p.kern()) === kern(ALT) ? 'alt' : 'neu'}`]
    const kaputt: string[] = []
    for (const pfad of ['/tests', '/tests/cooper_12min', '/verlauf', '/datenschutz']) {
      await p.bildschirm(pfad)
      await warte(4_000)
      const text = (await p.text()).replace(/\s+/g, ' ')
      if (/Unexpected Application Error/.test(text)) kaputt.push(pfad)
      spur.push(`${pfad}: ${(await p.kern()) === kern(ALT) ? 'alt' : 'neu'}, ${text.length} Zeichen`)
    }
    console.log(`V7 ${mit ? 'mit Auslieferung' : 'Kontrolle'} | ${spur.join(' | ')}`)
    expect(kaputt, 'statt des Bildschirms steht eine Fehlermeldung').toEqual([])
  })
}
