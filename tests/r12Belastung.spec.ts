import { expect, test, type Browser, type CDPSession, type Page } from '@playwright/test'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { loadavg } from 'node:os'
import path from 'node:path'
import { openDemo } from './helpers'
import { rund, trend, type Trend } from './belastungTrend'

/**
 * R12.19e: Belastungstests der Erkennung (docs/r12/performance.md §12).
 *
 * Je Ablauf mindestens 20 Zyklen Öffnen → Analyse → Schließen ohne Neuladen
 * der Seite, für den Kamerazähler und die Videoanalyse (Laufanalyse), dazu
 * simulierte Fehlerzustände:
 *
 *  - GPU fällt WÄHREND des Zählens aus: alle WebGL-Kontexte der Seite gehen
 *    verloren (`WEBGL_lose_context`, wie bei einem Neustart des GPU-Prozesses).
 *    Vorher (T2-4) blieb die Erkennung still ohne Punkte, die kaputte
 *    Erkennung im Speicher, und jedes neue Öffnen nahm wieder sie.
 *  - GPU beim Anlegen nicht nutzbar (WebGL gesperrt), Modell nicht ladbar,
 *    Kamera verweigert, Schließen während der Initialisierung.
 *
 * Nach jedem Zyklus: 1 s Ruhe (Bild-Rückrufe und rAF zählen), zweimal
 * `HeapProfiler.collectGarbage`, 1,5 s Wartephase, noch einmal GC. Dann über
 * CDP JS-Heap, JS-Objekte aus dem Heap-Schnappschuss, DOM-Knoten,
 * JS-Listener und Renderer-/GPU-Speicher (RSS, vor und nach «Speicherdruck
 * kritisch»), in der Seite WebGL-Kontexte (erzeugt, lebend), Kameraspuren,
 * Intervalle, angelegte Erkennungen, offene blob:-Adressen, localStorage.
 * Ob etwas leckt, entscheidet der Trend über die Zyklen
 * (`tests/belastungTrend.ts`), nicht zwei Werte; was nur berichtet wird,
 * steht bei `NUR_BERICHT`.
 *
 * Schalter:
 *   BELASTUNG_ZYKLEN=20        Zyklen je Ablauf (mindestens 20 für den Bericht)
 *   BELASTUNG_OUT=<Ordner>     Messreihen als JSON schreiben
 *   BELASTUNG_NUR_MESSEN=1     nur messen, nichts erwarten (Gegenprobe am alten Bau)
 *   BELASTUNG_DIFF=1           JS-Objekte je Name zwischen Zyklus 3 und dem letzten vergleichen (Diagnose)
 *
 * Eigene Datei: die Startoptionen des Browsers (künstliche Kamera) gelten für
 * die ganze Datei. Der Service Worker ist gesperrt (sonst sähe `page.route`
 * die Modellabrufe nicht).
 */
const preinstalled = '/opt/pw-browsers/chromium'
test.use({
  serviceWorkers: 'block',
  permissions: ['camera'],
  launchOptions: {
    ...(existsSync(preinstalled) ? { executablePath: preinstalled } : {}),
    args: ['--use-fake-device-for-media-stream=device-count=2', '--use-fake-ui-for-media-stream'],
  },
})

const ZYKLEN = Math.max(1, Number(process.env.BELASTUNG_ZYKLEN ?? 20))
const OUT = process.env.BELASTUNG_OUT
/** Diagnose: JS-Objekte je Name zwischen Zyklus WARMUP+1 und dem letzten vergleichen (`<OUT>/<ablauf>.diff.json`). */
const DIFF = process.env.BELASTUNG_DIFF === '1'
const NUR_MESSEN = process.env.BELASTUNG_NUR_MESSEN === '1'
/** Einschwingen: erstes Laden von Modell, WASM und Decoder gehört nicht in den Trend. */
const WARMUP = 2

/** Zähler vor jedem Skript der Seite. */
const ZAEHLER = () => {
  const w = window as unknown as Record<string, unknown>
  const intervals = new Set<number>()
  const si = window.setInterval.bind(window)
  const ci = window.clearInterval.bind(window)
  window.setInterval = ((fn: TimerHandler, ms?: number, ...a: unknown[]) => {
    const id = si(fn, ms, ...a)
    intervals.add(id)
    return id
  }) as typeof setInterval
  window.clearInterval = ((id?: number) => {
    if (id != null) intervals.delete(id)
    ci(id)
  }) as typeof clearInterval
  // Erkennung angelegt: die Bibliothek hängt dabei ihr Ladeskript in die Seite.
  let angelegt = 0
  const ac = Node.prototype.appendChild
  Node.prototype.appendChild = function <T extends Node>(this: Node, child: T): T {
    if (child instanceof HTMLScriptElement && /\/mediapipe\/vision_wasm/.test(child.src)) angelegt++
    return ac.call(this, child) as T
  }
  // WebGL-Kontexte (Canvas und OffscreenCanvas): erzeugt, noch lebend (nicht verloren, nicht eingesammelt).
  const gl: WeakRef<WebGLRenderingContext>[] = []
  const seen = new WeakSet<object>()
  const wrap = (P: { prototype: { getContext: (...a: unknown[]) => unknown } }) => {
    const g = P.prototype.getContext
    P.prototype.getContext = function (this: unknown, kind: unknown, ...rest: unknown[]) {
      if (w.__ohneWebgl && typeof kind === 'string' && kind.startsWith('webgl')) return null
      const c = g.call(this, kind, ...rest) as WebGLRenderingContext | null
      if (c && typeof kind === 'string' && kind.startsWith('webgl') && !seen.has(c)) {
        seen.add(c)
        gl.push(new WeakRef(c))
      }
      return c
    }
  }
  wrap(HTMLCanvasElement as never)
  if (typeof OffscreenCanvas !== 'undefined') wrap(OffscreenCanvas as never)
  const glLebend = () => gl.filter((r) => {
    const c = r.deref()
    return c != null && !c.isContextLost()
  }).length
  // GPU fällt aus: alle lebenden Kontexte verlieren (wie ein Neustart des GPU-Prozesses).
  w.__gpuAusfall = () => {
    let n = 0
    for (const r of gl) {
      const c = r.deref()
      if (c && !c.isContextLost()) {
        c.getExtension('WEBGL_lose_context')?.loseContext()
        n++
      }
    }
    return n
  }
  // Bild-Rückrufe und rAF.
  const vfc = { angefordert: 0, gelaufen: 0, abgemeldet: 0 }
  const proto = HTMLVideoElement.prototype as unknown as { requestVideoFrameCallback?: (this: HTMLVideoElement, cb: (n: number, m: unknown) => void) => number; cancelVideoFrameCallback?: (this: HTMLVideoElement, id: number) => void }
  const rv = proto.requestVideoFrameCallback
  const cv = proto.cancelVideoFrameCallback
  if (rv && cv) {
    proto.requestVideoFrameCallback = function (this: HTMLVideoElement, cb: (n: number, m: unknown) => void) {
      vfc.angefordert++
      return rv.call(this, (n: number, m: unknown) => {
        vfc.gelaufen++
        cb(n, m)
      })
    }
    proto.cancelVideoFrameCallback = function (this: HTMLVideoElement, id: number) {
      vfc.abgemeldet++
      return cv.call(this, id)
    }
  }
  let raf = 0
  const rf = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = (fn) =>
    rf((t) => {
      raf++
      fn(t)
    })
  // Kameraspuren; auf Wunsch verweigert oder verzögert.
  const tracks: MediaStreamTrack[] = []
  if (navigator.mediaDevices?.getUserMedia) {
    const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = async (c?: MediaStreamConstraints) => {
      if (w.__kameraVerweigert) throw new DOMException('Permission denied', 'NotAllowedError')
      const delay = Number(w.__kameraVerzoegerung ?? 0)
      if (delay > 0) await new Promise((r) => setTimeout(r, delay))
      const s = await g(c)
      tracks.push(...s.getTracks())
      return s
    }
  }
  // blob:-Adressen.
  const urls = new Set<string>()
  const cu = URL.createObjectURL.bind(URL)
  const ru = URL.revokeObjectURL.bind(URL)
  URL.createObjectURL = (o: Blob | MediaSource) => {
    const u = cu(o)
    urls.add(u)
    return u
  }
  URL.revokeObjectURL = (u: string) => {
    urls.delete(u)
    ru(u)
  }
  w.__ruhe = async (ms = 1000) => {
    const r0 = raf
    const v0 = vfc.gelaufen
    await new Promise((r) => setTimeout(r, ms))
    return { rafInRuhe: raf - r0, bildRueckrufInRuhe: vfc.gelaufen - v0 }
  }
  w.__zaehler = () => ({
    intervalle: intervals.size,
    angelegt,
    ladeskripte: document.querySelectorAll('script[src*="/mediapipe/"]').length,
    glErzeugt: gl.length,
    glLebend: glLebend(),
    bildRueckrufOffen: vfc.angefordert - vfc.gelaufen - vfc.abgemeldet,
    spurenLive: tracks.filter((t) => t.readyState === 'live').length,
    spurenGesamt: tracks.length,
    blobOffen: urls.size,
    videoImDom: document.querySelectorAll('video').length,
  })
}

type Seite = { intervalle: number; angelegt: number; ladeskripte: number; glErzeugt: number; glLebend: number; bildRueckrufOffen: number; spurenLive: number; spurenGesamt: number; blobOffen: number; videoImDom: number }
type Zeile = Seite & {
  zyklus: number
  heapMb: number
  knoten: number
  horcher: number
  rafInRuhe: number
  bildRueckrufInRuhe: number
  /** Renderer-RSS nach GC und Wartezeit; darin anonym und geteilt (Bildpuffer u. a.). */
  rendererMb: number | null
  rendererAnonMb: number | null
  rendererShmemMb: number | null
  /** Dasselbe nach «Speicherdruck kritisch» (der Browser gibt Zwischenspeicher und freie Seiten seiner Allokatoren zurück). */
  rendererDruckMb: number | null
  gpuMb: number | null
  gpuDruckMb: number | null
  /**
   * Selbstgröße der JS-Objekte im Heap-Schnappschuss (Objekte, Felder,
   * Funktionen samt Kontext, Zeichenketten), KB — ohne übersetzten Code und
   * ohne Browser-Interna. Das hält die Seite fest; `heapMb` enthält dazu den
   * Maschinencode, der über die Zyklen nachoptimiert wird.
   */
  jsObjekteKb: number | null
  /** Zeichen im localStorage (gespeicherte Einheiten, Prüfmodus): Datenwachstum ist kein Leck. */
  speicherZeichen: number
  ergebnis?: string
}

type Rss = { renderer: number; rendererAnon: number; rendererShmem: number; gpu: number }

async function rssMb(browser: Browser): Promise<Rss | null> {
  try {
    const b = await browser.newBrowserCDPSession()
    const info = (await b.send('SystemInfo.getProcessInfo')) as { processInfo: { type: string; id: number }[] }
    await b.detach()
    const read = (pid: number, feld: string) => {
      try {
        const m = new RegExp(`${feld}:\\s+(\\d+) kB`).exec(readFileSync(`/proc/${pid}/status`, 'utf8'))
        return m ? Number(m[1]) / 1024 : 0
      } catch {
        return 0
      }
    }
    const sum = (type: string, feld = 'VmRSS') => Math.round(info.processInfo.filter((p) => p.type.toLowerCase() === type).reduce((s, p) => s + read(p.id, feld), 0))
    return { renderer: sum('renderer'), rendererAnon: sum('renderer', 'RssAnon'), rendererShmem: sum('renderer', 'RssShmem'), gpu: sum('gpu') }
  } catch {
    return null
  }
}

/** Knotentypen des Schnappschusses, die zu den JS-Objekten der Seite zählen. */
const JS_TYPEN = new Set(['object', 'closure', 'array', 'string', 'concatenated string', 'sliced string', 'regexp', 'number', 'bigint', 'symbol'])

/** Heap-Schnappschuss nehmen und die Selbstgröße der JS-Objekte summieren (KB). */
type Agg = Map<string, { n: number; b: number }>
let diffBasis: Agg | null = null
let diffLetzt: Agg | null = null

async function jsObjekteKb(cdp: CDPSession, zyklus = 0): Promise<number | null> {
  const teile: string[] = []
  const an = (e: { chunk: string }) => teile.push(e.chunk)
  cdp.on('HeapProfiler.addHeapSnapshotChunk', an)
  try {
    await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false })
    // Diagnose: den letzten Schnappschuss roh ablegen (Halter großer Felder offline suchen).
    if (DIFF && OUT && zyklus === ZYKLEN) writeFileSync(path.join(OUT, `letzter-${Date.now()}.heapsnapshot`), teile.join(''))
    const s = JSON.parse(teile.join('')) as { snapshot: { meta: { node_fields: string[]; node_types: [string[]] } }; nodes: number[]; strings: string[] }
    const f = s.snapshot.meta.node_fields
    const typen = s.snapshot.meta.node_types[0]
    const iT = f.indexOf('type')
    const iS = f.indexOf('self_size')
    let b = 0
    const iN = f.indexOf('name')
    const agg: Agg | null = DIFF ? new Map() : null
    for (let i = 0; i < s.nodes.length; i += f.length) {
      const typ = typen[s.nodes[i + iT]]
      if (!JS_TYPEN.has(typ)) continue
      b += s.nodes[i + iS]
      if (agg) {
        const k = `${typ}:${String(s.strings[s.nodes[i + iN]]).slice(0, 60)}`
        const e = agg.get(k) ?? { n: 0, b: 0 }
        e.n++
        e.b += s.nodes[i + iS]
        agg.set(k, e)
      }
    }
    if (agg) {
      if (zyklus === 1) diffBasis = null
      if (zyklus === WARMUP + 1) diffBasis = agg
      diffLetzt = agg
    }
    return Math.round(b / 102.4) / 10
  } catch {
    return null
  } finally {
    cdp.off('HeapProfiler.addHeapSnapshotChunk', an)
  }
}

async function gc(cdp: CDPSession) {
  await cdp.send('HeapProfiler.collectGarbage')
  await cdp.send('HeapProfiler.collectGarbage')
}

async function messen(page: Page, cdp: CDPSession, zyklus: number, ergebnis?: string): Promise<Zeile> {
  const ruhe = await page.evaluate(() => (window as unknown as { __ruhe: (ms: number) => Promise<{ rafInRuhe: number; bildRueckrufInRuhe: number }> }).__ruhe(1000))
  await gc(cdp)
  // Wartephase: was der Browser verzögert freigibt, hat hier Zeit dazu.
  await page.waitForTimeout(1500)
  await gc(cdp)
  const heap = (await cdp.send('Runtime.getHeapUsage')) as { usedSize: number }
  const jsKb = await jsObjekteKb(cdp, zyklus)
  const dom = (await cdp.send('Memory.getDOMCounters')) as { nodes: number; jsEventListeners: number }
  const z = await page.evaluate(() => (window as unknown as { __zaehler: () => Seite }).__zaehler())
  const speicherZeichen = await page.evaluate(() => {
    let n = 0
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) ?? ''
      n += k.length + (localStorage.getItem(k)?.length ?? 0)
    }
    return n
  })
  const browser = page.context().browser()!
  const rss = await rssMb(browser)
  // Verzögerte Freigabe von Leck trennen: «Speicherdruck kritisch» lässt den
  // Browser Zwischenspeicher leeren und freie Seiten seiner Allokatoren an das
  // System zurückgeben. Was danach bleibt, hält die Seite wirklich fest.
  await cdp.send('Memory.simulatePressureNotification', { level: 'critical' }).catch(() => {})
  await page.waitForTimeout(1500)
  await gc(cdp)
  const druck = await rssMb(browser)
  return {
    zyklus,
    ...z,
    ...ruhe,
    heapMb: Math.round((heap.usedSize / 1048576) * 100) / 100,
    jsObjekteKb: jsKb,
    knoten: dom.nodes,
    horcher: dom.jsEventListeners,
    rendererMb: rss?.renderer ?? null,
    rendererAnonMb: rss?.rendererAnon ?? null,
    rendererShmemMb: rss?.rendererShmem ?? null,
    rendererDruckMb: druck?.renderer ?? null,
    gpuMb: rss?.gpu ?? null,
    gpuDruckMb: druck?.gpu ?? null,
    speicherZeichen,
    ...(ergebnis ? { ergebnis } : {}),
  }
}

/** Mindeststeigung je Zyklus, unter der eine Größe nicht als Leck gilt (Auflösung der Messung). */
const MIN_STEIGUNG = { jsObjekteKb: 10, heapMb: 0.02, knoten: 0.5, horcher: 0.5, rendererMb: 1, rendererDruckMb: 1, gpuMb: 1, gpuDruckMb: 1, speicherZeichen: 1 } as const
/**
 * Nur berichtet, nicht als Leck gewertet (Befund 20 Zyklen, performance.md §12.2):
 * - `heapMb` wächst in JEDEM Ablauf um 0,04–0,1 MB je Zyklus, auch bei
 *   «Kamera verweigert», wo nur navigiert wird. Schnappschuss-Vergleich
 *   Zyklus 6 → 16 (Kamera): +755 KB, davon 521 KB übersetzter Code
 *   (nachoptimiert), 192 KB Browser-Puffer (Netzwerkprotokoll der
 *   Prüfverbindung, Leistungseinträge, Verlaufseinträge), 38 KB JS-Objekte.
 *   Gewertet werden deshalb die JS-Objekte (`jsObjekteKb`, Schwelle 10 KB je
 *   Zyklus = 200 KB über 20 Zyklen).
 * - RSS vor dem Speicherdruck: enthält, was der Browser erst bei Bedarf
 *   zurückgibt (ohne Druck 521 → 830 MB über 20 Zyklen, mit Druck je Zyklus
 *   flach 430–437 MB über 30). Gewertet wird die RSS nach dem Druck.
 * - Gespeicherte Daten: gewollt.
 */
const NUR_BERICHT = new Set<keyof typeof MIN_STEIGUNG>(['heapMb', 'rendererMb', 'gpuMb', 'speicherZeichen'])

type Auswertung = Record<keyof typeof MIN_STEIGUNG, Trend>

function auswerten(zeilen: Zeile[]): Auswertung {
  const out = {} as Auswertung
  for (const k of Object.keys(MIN_STEIGUNG) as (keyof typeof MIN_STEIGUNG)[]) {
    out[k] = rund(trend(zeilen.map((z) => (z[k] as number | null) ?? NaN), WARMUP, MIN_STEIGUNG[k]))
  }
  return out
}

/** Nach jedem Zyklus: Zwischenstand schreiben, damit ein abgebrochener Lauf nicht verloren ist. */
function zwischenstand(name: string, zeilen: Zeile[]) {
  if (!OUT) return
  mkdirSync(OUT, { recursive: true })
  writeFileSync(path.join(OUT, `${name}.teil.json`), JSON.stringify({ name, zyklen: zeilen.length, last: loadavg()[0], zeilen }, null, 1))
}

function sichern(name: string, zeilen: Zeile[], a: Auswertung, extra: Record<string, unknown> = {}) {
  if (DIFF && OUT && diffBasis && diffLetzt) {
    const basis = diffBasis
    const letzt = diffLetzt
    const zeilenDiff = [...new Set([...basis.keys(), ...letzt.keys()])]
      .map((k) => ({ k, dn: (letzt.get(k)?.n ?? 0) - (basis.get(k)?.n ?? 0), db: (letzt.get(k)?.b ?? 0) - (basis.get(k)?.b ?? 0) }))
      .filter((r) => r.db !== 0 || r.dn !== 0)
      .sort((x, y) => y.db - x.db)
    mkdirSync(OUT, { recursive: true })
    writeFileSync(path.join(OUT, `${name}.diff.json`), JSON.stringify({ von: WARMUP + 1, bis: zeilen.length, zeilen: zeilenDiff.slice(0, 120) }, null, 1))
  }
  const rows = zeilen.map((z) => `${z.zyklus}\theap ${z.heapMb}\tjs ${z.jsObjekteKb} KB\tknoten ${z.knoten}\thorcher ${z.horcher}\tgl ${z.glLebend}/${z.glErzeugt}\tangelegt ${z.angelegt}\tspuren ${z.spurenLive}/${z.spurenGesamt}\tint ${z.intervalle}\trss ${z.rendererMb} (anon ${z.rendererAnonMb}, shm ${z.rendererShmemMb}) → Druck ${z.rendererDruckMb}\tgpu ${z.gpuMb} → ${z.gpuDruckMb}\tls ${z.speicherZeichen}${z.ergebnis ? `\t${z.ergebnis}` : ''}`)
  console.log(`\n[${name}]\n${rows.join('\n')}\n${Object.entries(a).map(([k, t]) => `${k}: Steigung ${t.slope} ± ${t.slopeSe}, Streuung ${t.residualSd}, steigend ${t.risingShare}, Viertel ${t.quarterDiff}, ${t.min}–${t.max}, Leck ${t.leak}`).join('\n')}`)
  if (!OUT) return
  mkdirSync(OUT, { recursive: true })
  writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify({ name, zyklen: zeilen.length, warmup: WARMUP, last: loadavg()[0], ...extra, trend: a, zeilen }, null, 1))
}

/** Was in jedem Ablauf gelten muss: nichts Offenes nach dem Schließen, kein Trend nach oben. */
function ohneLeck(zeilen: Zeile[], a: Auswertung) {
  if (NUR_MESSEN) return
  for (const z of zeilen) {
    expect.soft(z.spurenLive, `Zyklus ${z.zyklus}: Kameraspur live`).toBe(0)
    expect.soft(z.bildRueckrufOffen, `Zyklus ${z.zyklus}: Bild-Rückruf offen`).toBe(0)
    expect.soft(z.bildRueckrufInRuhe, `Zyklus ${z.zyklus}: Bild-Rückruf in Ruhe`).toBe(0)
    expect.soft(z.rafInRuhe, `Zyklus ${z.zyklus}: rAF in Ruhe`).toBe(0)
    expect.soft(z.blobOffen, `Zyklus ${z.zyklus}: blob: offen`).toBe(0)
    expect.soft(z.ladeskripte, `Zyklus ${z.zyklus}: Ladeskripte`).toBe(0)
  }
  const nachEinschwingen = zeilen.slice(WARMUP - 1)
  const basis = nachEinschwingen[0]
  expect.soft(Math.max(...nachEinschwingen.map((z) => z.intervalle)), 'Intervalle wachsen').toBeLessThanOrEqual(basis.intervalle)
  expect.soft(Math.max(...nachEinschwingen.map((z) => z.glLebend)), 'lebende WebGL-Kontexte wachsen').toBeLessThanOrEqual(Math.max(basis.glLebend, 1))
  for (const k of Object.keys(a) as (keyof Auswertung)[]) if (!NUR_BERICHT.has(k)) expect.soft(a[k].leak, `Leck-Trend ${k}`).toBe(false)
}

/** Router-Navigation ohne Neuladen: der Bildschirm wird abgebaut, die Seite bleibt. */
async function nav(page: Page, p: string) {
  await page.evaluate((p) => {
    history.pushState({ idx: (history.state?.idx ?? 0) + 1, key: Math.random().toString(36).slice(2, 10), usr: null }, '', p)
    dispatchEvent(new PopStateEvent('popstate', { state: history.state }))
  }, p)
}

async function home(page: Page) {
  await nav(page, '/')
  await expect(page.locator('main h1').first()).toBeVisible()
}

async function waehleUebung(page: Page) {
  await nav(page, '/plan/kamera')
  await page.getByTestId('camera-search').fill('Hampel')
  await page.getByTestId('camera-ex-CAM_jumping_jack').click()
  await expect(page.getByTestId('camera-counter')).toBeVisible()
}

async function schliessen(page: Page) {
  try {
    await page.getByRole('button', { name: 'Kamera schließen' }).click({ timeout: 60_000 })
    await expect(page.getByTestId('camera-counter')).toHaveCount(0)
  } catch (e) {
    // Zur Diagnose: was stand auf dem Bildschirm, als sich die Kamera nicht schließen ließ?
    console.log(`[schließen gescheitert] ${page.url()}\n${await page.locator('body').ariaSnapshot().catch(() => '–')}`)
    throw e
  }
}

/** Datei im Browser ins Feld legen (DataTransfer; `setInputFiles` hielte Verweise auf das Feld fest). */
async function pick(page: Page, testId: string, b64: string, name: string) {
  await page.evaluate(
    ({ testId, b64, name }) => {
      const bin = atob(b64)
      const u8 = new Uint8Array(bin.length)
      for (let k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k)
      const input = document.querySelector(`[data-testid="${testId}"]`) as HTMLInputElement
      const dt = new DataTransfer()
      dt.items.add(new File([u8], name, { type: 'video/webm' }))
      input.files = dt.files
      input.dispatchEvent(new Event('change', { bubbles: true }))
    },
    { testId, b64, name },
  )
}

/** Prüfvideo ohne Person (ein «springender» Klotz, 2,4 s), im Browser aufgenommen. */
async function klotz(page: Page): Promise<string> {
  return page.evaluate(async () => {
    const c = document.createElement('canvas')
    c.width = 360
    c.height = 640
    const ctx = c.getContext('2d')!
    const draw = (t: number) => {
      ctx.fillStyle = 'rgb(200,200,200)'
      ctx.fillRect(0, 0, 360, 640)
      const air = t > 1 && t < 1.5 ? (t - 1) * (1.5 - t) * 4 * 120 : 0
      ctx.fillStyle = 'rgb(40,40,40)'
      ctx.fillRect(150, 400 - air, 60, 200)
    }
    draw(0)
    const rec = new MediaRecorder(c.captureStream(60), { mimeType: 'video/webm;codecs=vp8', videoBitsPerSecond: 6_000_000 })
    const parts: Blob[] = []
    rec.ondataavailable = (e) => parts.push(e.data)
    const stopped = new Promise((res) => (rec.onstop = res))
    rec.start()
    const start = performance.now()
    await new Promise<void>((done) => {
      const tick = () => {
        const t = (performance.now() - start) / 1000
        draw(t)
        if (t < 2.4) requestAnimationFrame(tick)
        else done()
      }
      requestAnimationFrame(tick)
    })
    rec.stop()
    await stopped
    const blob = new Blob(parts, { type: 'video/webm' })
    return new Promise<string>((res) => {
      const fr = new FileReader()
      fr.onload = () => res(String(fr.result).split(',')[1])
      fr.readAsDataURL(blob)
    })
  })
}

const zaehler = (page: Page) => page.evaluate(() => (window as unknown as { __zaehler: () => Seite }).__zaehler())

async function start(page: Page, flags: Record<string, unknown> = {}) {
  if (Object.keys(flags).length) await page.addInitScript((f) => Object.assign(window, f), flags)
  await page.addInitScript(ZAEHLER)
  await openDemo(page)
  return page.context().newCDPSession(page)
}

/** Laufanalyse mit dem Klotz-Video bis Ergebnis oder Hinweis. */
async function laufanalyse(page: Page, clip: string): Promise<string> {
  await nav(page, '/training/laufanalyse')
  await expect(page.getByTestId('run-analysis')).toBeVisible()
  await pick(page, 'gait-file', clip, 'klotz.webm')
  const ende = page.getByTestId('gait-error').or(page.getByTestId('gait-result'))
  await expect(ende).toBeVisible({ timeout: 180_000 })
  if (await page.getByTestId('gait-result').count()) return 'Ergebnis'
  const txt = ((await page.getByTestId('gait-error').textContent()) ?? '').trim()
  return txt.slice(0, 60)
}

test.describe(`R12.19e Belastung: ${ZYKLEN} Zyklen je Ablauf`, () => {
  test('Kamerazähler: öffnen → zählen → schließen', async ({ page }) => {
    test.setTimeout(300_000 + ZYKLEN * 150_000)
    const cdp = await start(page)
    const zeilen: Zeile[] = []
    for (let i = 1; i <= ZYKLEN; i++) {
      await waehleUebung(page)
      await expect(page.getByTestId('camera-setup')).toBeVisible({ timeout: 90_000 })
      await page.getByTestId('camera-start-anyway').click()
      await expect(page.getByTestId('camera-count')).toBeVisible()
      await page.waitForTimeout(1500)
      await schliessen(page)
      await home(page)
      zeilen.push(await messen(page, cdp, i))
      zwischenstand('kamera', zeilen)
    }
    const a = auswerten(zeilen)
    sichern('kamera', zeilen, a)
    ohneLeck(zeilen, a)
    if (!NUR_MESSEN) {
      // Die Erkennung ist ein Einzelstück: einmal angelegt, ein lebender Kontext.
      expect(zeilen.at(-1)!.angelegt).toBe(1)
      expect(zeilen.at(-1)!.spurenGesamt).toBe(ZYKLEN)
    }
  })

  test('Videoanalyse (Laufanalyse mit Modell): Video wählen → auswerten → verlassen', async ({ page }) => {
    test.setTimeout(300_000 + ZYKLEN * 180_000)
    const cdp = await start(page)
    const clip = await klotz(page)
    const zeilen: Zeile[] = []
    for (let i = 1; i <= ZYKLEN; i++) {
      const ergebnis = await laufanalyse(page, clip)
      await home(page)
      zeilen.push(await messen(page, cdp, i, ergebnis))
      zwischenstand('video', zeilen)
    }
    const a = auswerten(zeilen)
    sichern('video', zeilen, a)
    ohneLeck(zeilen, a)
    if (!NUR_MESSEN) {
      expect(zeilen.at(-1)!.angelegt).toBe(1)
      for (const z of zeilen) expect(z.ergebnis).not.toContain('nicht lesen')
    }
  })

  test('GPU fällt während des Zählens aus: Rückfall auf CPU, alter Kontext frei, kein Wachstum über die Zyklen', async ({ page }) => {
    test.setTimeout(300_000 + ZYKLEN * 180_000)
    const cdp = await start(page)
    const zeilen: Zeile[] = []
    let erholt = 0
    for (let i = 1; i <= ZYKLEN; i++) {
      await waehleUebung(page)
      await expect(page.getByTestId('camera-setup')).toBeVisible({ timeout: 90_000 })
      await page.waitForTimeout(500)
      const vor = await zaehler(page)
      const verloren = await page.evaluate(() => (window as unknown as { __gpuAusfall: () => number }).__gpuAusfall())
      // Erholt: eine neue Erkennung ist angelegt und rechnet auf einem lebenden Kontext.
      const ok = await expect
        .poll(async () => {
          const z = await zaehler(page)
          return z.angelegt > vor.angelegt && z.glLebend >= 1
        }, { timeout: 60_000 })
        .toBe(true)
        .then(() => true, () => false)
      if (ok) erholt++
      await page.waitForTimeout(1000)
      const stillSetup = await page.getByTestId('camera-setup').isVisible()
      await schliessen(page)
      await home(page)
      zeilen.push(await messen(page, cdp, i, `${verloren} Kontext(e) verloren, ${ok ? 'erholt' : 'nicht erholt'}${stillSetup ? '' : ', Aufstellhilfe weg'}`))
      zwischenstand('gpu-ausfall-im-lauf', zeilen)
    }
    const a = auswerten(zeilen)
    sichern('gpu-ausfall-im-lauf', zeilen, a, { erholt })
    ohneLeck(zeilen, a)
    if (!NUR_MESSEN) {
      expect(erholt).toBe(ZYKLEN)
      // Je Zyklus wird die ausgefallene Erkennung durch genau eine neue ersetzt; keine bleibt lebend zurück.
      expect(zeilen.at(-1)!.angelegt).toBe(ZYKLEN + 1)
      for (const z of zeilen) expect(z.glLebend).toBeLessThanOrEqual(1)
      for (const z of zeilen) expect(z.ergebnis).not.toContain('Aufstellhilfe weg')
    }
  })

  test('GPU beim Anlegen nicht nutzbar (WebGL gesperrt), Videoanalyse: halbe Erkennungen werden abgebaut', async ({ page }) => {
    test.setTimeout(300_000 + ZYKLEN * 180_000)
    const cdp = await start(page)
    const clip = await klotz(page)
    // Erst nach dem Aufnehmen des Prüfvideos sperren (MediaRecorder braucht kein WebGL, die Erkennung schon).
    await page.evaluate(() => Object.assign(window, { __ohneWebgl: true }))
    const zeilen: Zeile[] = []
    for (let i = 1; i <= ZYKLEN; i++) {
      const ergebnis = await laufanalyse(page, clip)
      await home(page)
      zeilen.push(await messen(page, cdp, i, ergebnis))
      zwischenstand('gpu-beim-anlegen', zeilen)
    }
    const a = auswerten(zeilen)
    sichern('gpu-beim-anlegen', zeilen, a)
    ohneLeck(zeilen, a)
    if (!NUR_MESSEN) {
      // Je Versuch GPU und CPU angelegt; ganz ohne WebGL scheitert auch die CPU am Bild (performance.md §11.3).
      expect(zeilen.at(-1)!.angelegt).toBe(2 * ZYKLEN)
      for (const z of zeilen) expect(z.glErzeugt).toBe(0)
    }
  })

  test('Modell nicht ladbar, Videoanalyse: keine Erkennung angelegt', async ({ page }) => {
    test.setTimeout(300_000 + ZYKLEN * 120_000)
    const cdp = await start(page)
    let abrufe = 0
    await page.route(/\/models\/pose_landmarker_.*\.task$/, (r) => {
      abrufe++
      return r.abort()
    })
    const clip = await klotz(page)
    const zeilen: Zeile[] = []
    for (let i = 1; i <= ZYKLEN; i++) {
      const ergebnis = await laufanalyse(page, clip)
      await home(page)
      zeilen.push(await messen(page, cdp, i, ergebnis))
      zwischenstand('modell-ladefehler', zeilen)
    }
    const a = auswerten(zeilen)
    sichern('modell-ladefehler', zeilen, a, { abrufe })
    ohneLeck(zeilen, a)
    if (!NUR_MESSEN) {
      expect(abrufe).toBe(ZYKLEN)
      expect(zeilen.at(-1)!.angelegt).toBe(0)
      for (const z of zeilen) expect(z.ergebnis).toContain('Erkennung')
    }
  })

  test('Kamera verweigert: Hinweis, keine Spur, keine Erkennung', async ({ page }) => {
    test.setTimeout(300_000 + ZYKLEN * 90_000)
    const cdp = await start(page, { __kameraVerweigert: true })
    const zeilen: Zeile[] = []
    for (let i = 1; i <= ZYKLEN; i++) {
      await waehleUebung(page)
      await expect(page.getByTestId('camera-unavailable')).toBeVisible({ timeout: 30_000 })
      await schliessen(page)
      await home(page)
      zeilen.push(await messen(page, cdp, i))
      zwischenstand('kamera-verweigert', zeilen)
    }
    const a = auswerten(zeilen)
    sichern('kamera-verweigert', zeilen, a)
    ohneLeck(zeilen, a)
    if (!NUR_MESSEN) {
      expect(zeilen.at(-1)!.spurenGesamt).toBe(0)
      expect(zeilen.at(-1)!.angelegt).toBe(0)
    }
  })

  test('Schließen während der Initialisierung (Kamera öffnet noch, Modell lädt noch): keine Spur bleibt offen', async ({ page }) => {
    test.setTimeout(300_000 + ZYKLEN * 120_000)
    // Die Kamera öffnet 600 ms verzögert: abwechselnd wird davor und danach geschlossen.
    const cdp = await start(page, { __kameraVerzoegerung: 600 })
    const zeilen: Zeile[] = []
    for (let i = 1; i <= ZYKLEN; i++) {
      await waehleUebung(page)
      await page.waitForTimeout(i % 2 ? 100 : 900)
      await schliessen(page)
      await home(page)
      zeilen.push(await messen(page, cdp, i))
      zwischenstand('abbruch-initialisierung', zeilen)
    }
    const a = auswerten(zeilen)
    sichern('abbruch-initialisierung', zeilen, a)
    ohneLeck(zeilen, a)
    if (!NUR_MESSEN) {
      // Höchstens eine Erkennung (wiederverwendet), egal wie oft das Laden abgebrochen wurde.
      expect(zeilen.at(-1)!.angelegt).toBeLessThanOrEqual(1)
    }
  })
})

test.describe('R12.19e Belastung: Leck-Regel', () => {
  test('steigt stetig → Leck; Spitze mit Rückgang oder Rauschen → kein Leck', () => {
    const zyklen = Array.from({ length: 20 }, (_, i) => i)
    // Leck: 0,3 MB je Zyklus mit etwas Rauschen.
    expect(trend(zyklen.map((i) => 10 + 0.3 * i + (i % 3) * 0.05), 2, 0.02).leak).toBe(true)
    // Verzögerte Freigabe: Spitze in einem Zyklus, danach wieder unten.
    expect(trend(zyklen.map((i) => (i === 7 ? 18 : 10 + (i % 2) * 0.1)), 2, 0.02).leak).toBe(false)
    // Sägezahn (Speicherbereinigung in Schüben): kein stetiger Anstieg.
    expect(trend(zyklen.map((i) => 10 + (i % 5) * 0.4), 2, 0.02).leak).toBe(false)
    // Flach.
    expect(trend(zyklen.map(() => 439), 2, 0.5).leak).toBe(false)
    // Winzige Steigung unter der Auflösung: kein Leck.
    expect(trend(zyklen.map((i) => 10 + 0.005 * i), 2, 0.02).leak).toBe(false)
  })
})
