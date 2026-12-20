import { test, type Page, type CDPSession } from '@playwright/test'
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { loadavg } from 'node:os'
import { buildPerfData, type PerfSummary } from '../tests/perfData'
import { stubSession } from '../tests/helpers'
import { emptyData } from '../src/lib/store/schema'

/**
 * R11.7 Performance und Skalierbarkeit (docs/r11/performance.md). Keine Prüfung.
 *
 * Misst gegen den Produktionsbau mit synthetischen Beständen in der echten
 * Speicherform (`tests/perfData.ts`, fester Seed): App-Start, Navigation
 * zwischen den Bereichen, Verlauf, Diagramme, Suche, Schreibvorgang, JS-Heap,
 * Long Tasks, React-Commits und gerenderte Komponenten, Hintergrundaktivität im
 * Leerlauf und Heap-Wachstum bei wiederholter Navigation. Telefon-Viewport,
 * CPU-Drosselung 4× (CDP), Service Worker blockiert (sonst misst man den
 * Vorab-Cache von 11 MB mit).
 *
 * Bestände, die nicht in den `localStorage` passen (≈ 5 Mio. Zeichen je
 * Herkunft in Chromium), werden über die Zweitschrift in IndexedDB gelegt:
 * die App stellt sie beim Start wieder her und arbeitet dann mit ihnen im
 * Speicher, kann sie aber nicht sichern (Befund «Speichergrenze»).
 *
 * Aufruf (Bau vorher auf eigenem Port):
 *   BASE=http://127.0.0.1:4391 OUT=design/redesign/r11/performance/vorher.json \
 *   npx playwright test -c playwright.mockups.config.ts mockups/r11-performance.spec.ts --project=phone
 * Optional: SIZES=0,100,1000,grenze,5000,10000  LEAK_ROUNDS=8  STARTS=3
 */
const BASE = process.env.BASE ?? 'http://127.0.0.1:4173'
const OUT = process.env.OUT ?? 'design/redesign/r11/performance/messung.json'
const SIZES = (process.env.SIZES ?? '0,100,1000,grenze,5000,10000').split(',')
const LEAK_ROUNDS = Number(process.env.LEAK_ROUNDS ?? 8)
const STARTS = Number(process.env.STARTS ?? 3)
const THROTTLE = 4
const ROUTES = ['/diagnostik', '/plan', '/performance', '/training', '/verlauf', '/tagebuch', '/belastung', '/woche', '/analyse', '/plan/uebungen', '/mehr', '/']
const LEAK_ROUTES = ['/training', '/tagebuch', '/verlauf', '/performance', '/']

test.use({ serviceWorkers: 'block', baseURL: BASE })

/** Instrumentierung, vor jedem Skript der Seite. */
const INSTRUMENT = () => {
  const w = window as unknown as Record<string, any>
  const perf: Record<string, any> = {
    longtasks: [] as number[][],
    fcp: null, lcp: null, firstMain: null, lastMutation: 0, mutations: 0,
    commits: 0, rendered: 0, countRenders: false,
    bigParse: [] as number[][], bigStringify: [] as number[][], setItem: [] as (number | boolean)[][], getItem: [] as number[][],
    fired: { timeout: 0, interval: 0, raf: 0 },
  }
  w.__perf = perf
  try {
    new PerformanceObserver((l) => l.getEntries().forEach((e) => perf.longtasks.push([e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true })
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.name === 'first-contentful-paint') perf.fcp = e.startTime })).observe({ type: 'paint', buffered: true })
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { perf.lcp = e.startTime })).observe({ type: 'largest-contentful-paint', buffered: true })
  } catch { /* ältere Engine */ }
  // Grosse JSON-Vorgänge (≥ 50 000 Zeichen): ganze Speicherblöcke
  const parse = JSON.parse, stringify = JSON.stringify
  JSON.parse = function (s: any, r?: any) {
    if (typeof s !== 'string' || s.length < 50_000) return parse(s, r)
    const t = performance.now(); const out = parse(s, r); perf.bigParse.push([t, performance.now() - t, s.length]); return out
  } as typeof JSON.parse
  JSON.stringify = function (v: any, r?: any, sp?: any) {
    const t = performance.now(); const out = stringify(v, r, sp)
    if (out && out.length >= 50_000) perf.bigStringify.push([t, performance.now() - t, out.length]); return out
  } as typeof JSON.stringify
  const setItem = Storage.prototype.setItem, getItem = Storage.prototype.getItem
  Storage.prototype.setItem = function (k: string, v: string) {
    if (k !== 'kydon.data.v1') return setItem.call(this, k, v)
    const t = performance.now()
    try { setItem.call(this, k, v); perf.setItem.push([t, performance.now() - t, v.length, true]) } catch (e) { perf.setItem.push([t, performance.now() - t, v.length, false]); throw e }
  }
  Storage.prototype.getItem = function (k: string) {
    if (k !== 'kydon.data.v1') return getItem.call(this, k)
    const t = performance.now(); const out = getItem.call(this, k); perf.getItem.push([t, performance.now() - t, out?.length ?? 0]); return out
  }
  // Zeitgeber: gezählt wird, wie oft ein Rückruf tatsächlich LÄUFT
  const st = window.setTimeout, si = window.setInterval, raf = window.requestAnimationFrame
  window.setTimeout = ((fn: any, ms?: number, ...a: any[]) => st(typeof fn === 'function' ? (...x: any[]) => { perf.fired.timeout++; fn(...x) } : fn, ms, ...a)) as typeof setTimeout
  window.setInterval = ((fn: any, ms?: number, ...a: any[]) => si(typeof fn === 'function' ? (...x: any[]) => { perf.fired.interval++; fn(...x) } : fn, ms, ...a)) as typeof setInterval
  window.requestAnimationFrame = (fn) => raf((t) => { perf.fired.raf++; fn(t) })
  // React-Commits über die DevTools-Schnittstelle (wirkt auch im Produktionsbau).
  // Gerendert = Funktions-/Klassenkomponente, deren Fiber in diesem Commit neu
  // ist UND deren Funktion lief (PerformedWork); übersprungene Teilbäume
  // tragen alte Fiber-Objekte und zählen nicht.
  let prev = new WeakSet<object>()
  w.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true, isDisabled: false, renderers: new Map(),
    inject: () => 1, checkDCE: () => {}, onCommitFiberUnmount: () => {}, onPostCommitFiberRoot: () => {},
    onScheduleFiberRoot: () => {}, setStrictMode: () => {},
    onCommitFiberRoot: (_id: number, root: any) => {
      perf.commits++
      if (!perf.countRenders) return
      const next = new WeakSet<object>()
      const stack = [root.current]
      while (stack.length) {
        const f = stack.pop()
        if (!f) continue
        next.add(f)
        if ((f.tag === 0 || f.tag === 1 || f.tag === 11 || f.tag === 15) && !prev.has(f) && (f.flags & 1)) perf.rendered++
        if (f.sibling) stack.push(f.sibling)
        if (f.child) stack.push(f.child)
      }
      prev = next
    },
  }
  const watch = () => {
    new MutationObserver((recs) => {
      perf.mutations += recs.length
      perf.lastMutation = performance.now()
      if (perf.firstMain == null) {
        const h = document.querySelector('main h1')
        if (h && h.textContent && h.textContent.trim()) perf.firstMain = performance.now()
      }
    }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true })
  }
  if (document.documentElement) watch(); else document.addEventListener('DOMContentLoaded', watch)
  // Warten, bis 600 ms lang weder DOM-Änderung noch Long Task kam.
  w.__settle = (maxMs = 30_000, quietMs = 600) => new Promise<number>((resolve) => {
    const start = performance.now()
    const tick = () => {
      const now = performance.now()
      const lt = perf.longtasks.length ? Math.max(...perf.longtasks.slice(-5).map((x: number[]) => x[0] + x[1])) : 0
      const last = Math.max(perf.lastMutation, lt, start)
      if (now - last >= quietMs) return resolve(perf.lastMutation >= start ? perf.lastMutation : start)
      if (now - start > maxMs) return resolve(-1)
      st(tick, 50)
    }
    st(tick, 50)
  })
}

const median = (xs: number[]) => {
  const s = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b)
  if (s.length === 0) return null
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2
}
const r1 = (x: number | null | undefined) => (x == null ? null : Math.round(x * 10) / 10)

async function heapMb(cdp: CDPSession): Promise<number> {
  await cdp.send('HeapProfiler.collectGarbage')
  await cdp.send('HeapProfiler.collectGarbage')
  const { usedSize } = (await cdp.send('Runtime.getHeapUsage')) as { usedSize: number }
  return Math.round((usedSize / 1048576) * 10) / 10
}

const LOCAL_KEYS = (session: unknown) => ({
  'kydon.theme': 'dark',
  'kydon.locale': 'de',
  'kydon.intro': 'off',
  'kydon.analytics.consent.v1': JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }),
  'kydon.account.v1': JSON.stringify({ name: 'Messlauf', email: 'pruef@baseline.test', role: 'athlete', planId: null, createdAt: '2026-01-01T00:00:00.000Z', dpaAcceptedAt: null, dpaVersion: null }),
  'kydon.auth': JSON.stringify(session),
  'kydon.sync.enabled': 'off',
  'kydon.whatsnew.seen': '9999-12-31',
  'kydon.mode': 'own',
})

/**
 * Bestand ablegen. `local`: in den localStorage (wie die App), `idb`: nur als
 * Zweitschrift. Gibt zurück, ob der localStorage ihn annahm.
 */
async function seed(page: Page, json: string | null, via: 'local' | 'idb', filler = 0) {
  await page.goto(BASE + '/favicon.svg')
  return page.evaluate(async ({ keys, json, via, filler }) => {
    localStorage.clear()
    for (const [k, v] of Object.entries(keys)) localStorage.setItem(k, v)
    if (filler > 0) localStorage.setItem('r11.filler', 'x'.repeat(filler))
    await new Promise<void>((res) => { const d = indexedDB.deleteDatabase('kydon'); d.onsuccess = d.onerror = d.onblocked = () => res() })
    if (json == null) return { stored: true, error: null }
    if (via === 'idb') {
      await new Promise<void>((res, rej) => {
        const req = indexedDB.open('kydon', 2)
        req.onupgradeneeded = () => { req.result.createObjectStore('snapshots'); req.result.createObjectStore('healthKeys') }
        req.onsuccess = () => {
          const tx = req.result.transaction('snapshots', 'readwrite')
          tx.objectStore('snapshots').put({ savedAt: new Date().toISOString(), data: JSON.parse(json) }, 'current')
          tx.oncomplete = () => { req.result.close(); res() }
          tx.onerror = () => rej(tx.error)
        }
        req.onerror = () => rej(req.error)
      })
      return { stored: false, error: 'idb' }
    }
    try { localStorage.setItem('kydon.data.v1', json); return { stored: true, error: null } } catch (e) { return { stored: false, error: String(e) } }
  }, { keys: LOCAL_KEYS(stubSession()), json, via, filler })
}

/** Zeichen, die der localStorage dieser Herkunft insgesamt aufnimmt. */
async function quotaChars(page: Page) {
  await page.goto(BASE + '/favicon.svg')
  return page.evaluate(() => {
    localStorage.clear()
    const fits = (n: number) => { try { localStorage.setItem('q', 'a'.repeat(n)); return true } catch { return false } finally { localStorage.removeItem('q') } }
    let lo = 0, hi = 20_000_000
    while (hi - lo > 64) { const m = Math.floor((lo + hi) / 2); if (fits(m)) lo = m; else hi = m }
    return lo + 1 // + Schlüssel «q»
  })
}

async function snapshot(page: Page) {
  return page.evaluate(() => {
    const p = (window as any).__perf
    return { commits: p.commits, rendered: p.rendered, lt: p.longtasks.length, parse: p.bigParse.length, stringify: p.bigStringify.length, set: p.setItem.length, get: p.getItem.length, mutations: p.mutations }
  })
}

async function phase(page: Page, t0: number, t1: number) {
  return page.evaluate(({ t0, t1 }) => {
    const p = (window as any).__perf
    const lts = p.longtasks.filter((x: number[]) => x[0] >= t0 - 1 && x[0] <= t1)
    const inRange = (xs: number[][]) => xs.filter((x) => x[0] >= t0 - 1 && x[0] <= t1)
    return {
      longtasks: lts.length,
      longtaskMs: Math.round(lts.reduce((s: number, x: number[]) => s + x[1], 0)),
      longtaskMaxMs: Math.round(lts.reduce((s: number, x: number[]) => Math.max(s, x[1]), 0)),
      bigParse: inRange(p.bigParse).length,
      bigParseMs: Math.round(inRange(p.bigParse).reduce((s: number, x: number[]) => s + x[1], 0)),
      bigStringify: inRange(p.bigStringify).length,
      bigStringifyMs: Math.round(inRange(p.bigStringify).reduce((s: number, x: number[]) => s + x[1], 0)),
      storeWrites: inRange(p.setItem).length,
      storeWriteFailed: inRange(p.setItem).filter((x: any[]) => x[3] === false).length,
      storeReads: inRange(p.getItem).length,
    }
  }, { t0, t1 })
}

/** In-App-Navigation über die History (der Router hört auf popstate). */
async function navigate(page: Page, path: string) {
  const before = await snapshot(page)
  const res = await page.evaluate(async (path) => {
    const old = document.querySelector('main h1')
    const t0 = performance.now()
    history.pushState({ idx: (history.state?.idx ?? 0) + 1, key: Math.random().toString(36).slice(2, 10), usr: null }, '', path)
    dispatchEvent(new PopStateEvent('popstate', { state: history.state }))
    const want = path.split('?')[0]
    // Neue Überschrift = neuer Bildschirm (die alte steht noch, solange der
    // Chunk lädt oder React noch nicht gerendert hat).
    while (location.pathname !== want || !document.querySelector('main h1') || document.querySelector('main h1') === old) {
      await new Promise((r) => setTimeout(r, 20))
      if (performance.now() - t0 > 30_000) return { t0, h1: -1, done: -1, nodes: -1 }
    }
    const h1 = performance.now()
    const done = await (window as any).__settle()
    return { t0, h1, done, nodes: document.getElementsByTagName('*').length }
  }, path)
  const after = await snapshot(page)
  const ph = await phase(page, res.t0, res.done > 0 ? res.done : res.t0 + 30_000)
  return {
    path,
    bisH1Ms: res.h1 > 0 ? Math.round(res.h1 - res.t0) : null,
    bisRuheMs: res.done > 0 ? Math.round(res.done - res.t0) : null,
    commits: after.commits - before.commits,
    rendered: after.rendered - before.rendered,
    domMutationen: after.mutations - before.mutations,
    domKnoten: res.nodes,
    ...ph,
  }
}

async function typeInto(page: Page, selector: string, text: string) {
  const before = await snapshot(page)
  const res = await page.evaluate(async ({ selector, text }) => {
    const el = document.querySelector(selector) as HTMLInputElement | null
    if (!el) return null
    el.focus()
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    const per: number[] = []
    const t0 = performance.now()
    for (let i = 1; i <= text.length; i++) {
      const t = performance.now()
      setter.call(el, text.slice(0, i))
      el.dispatchEvent(new Event('input', { bubbles: true }))
      const done = await (window as any).__settle(15_000, 300)
      per.push(done > 0 ? done - t : -1)
    }
    return { t0, t1: performance.now(), per }
  }, { selector, text })
  if (!res) return null
  const after = await snapshot(page)
  const ph = await phase(page, res.t0, res.t1)
  return {
    zeichen: text.length,
    jeZeichenMedianMs: r1(median(res.per)),
    jeZeichenMaxMs: r1(Math.max(...res.per)),
    commits: after.commits - before.commits,
    rendered: after.rendered - before.rendered,
    ...ph,
  }
}

async function startOnce(page: Page, cdp: CDPSession) {
  await page.goto(BASE + '/', { waitUntil: 'commit' })
  await page.waitForFunction(() => document.querySelector('main h1'), null, { timeout: 60_000 })
  const res = await page.evaluate(async () => {
    const p = (window as any).__perf
    const done = await (window as any).__settle()
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
    return { fcp: p.fcp, lcp: p.lcp, firstMain: p.firstMain, done, dcl: nav?.domContentLoadedEventEnd ?? null }
  })
  const ph = await phase(page, 0, res.done > 0 ? res.done : 60_000)
  const s = await snapshot(page)
  return { ...res, ...ph, commits: s.commits, heapMb: await heapMb(cdp) }
}

interface SizeCase { label: string; workouts: number | null; via: 'local' | 'idb'; filler?: number }

test('R11.7 Messung', async ({ page }) => {
  test.setTimeout(6 * 60 * 60_000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**fonts.g**', (r) => r.abort())
  await page.context().route('**/*.supabase.co/**', (r) => r.abort())
  await page.addInitScript(INSTRUMENT)
  const cdp = await page.context().newCDPSession(page)
  const version = page.context().browser()?.version()

  // Speichergrenze: Quote und grösster Bestand, der noch passt
  const quota = await quotaChars(page)
  const otherKeys = Object.entries(LOCAL_KEYS(stubSession())).reduce((s, [k, v]) => s + k.length + v.length, 0)
  const room = quota - otherKeys - 'kydon.data.v1'.length
  let lo = 1000, hi = 5000
  while (hi - lo > 10) { const m = Math.floor((lo + hi) / 2); if (buildPerfData({ workouts: m }).summary.bytes <= room) lo = m; else hi = m }
  const edge = buildPerfData({ workouts: lo })

  const cases: SizeCase[] = SIZES.map((s) =>
    s === 'grenze' ? { label: `grenze (${lo})`, workouts: lo, via: 'local' }
      : Number(s) === 0 ? { label: '0 (leer)', workouts: null, via: 'local' }
        : { label: s, workouts: Number(s), via: buildPerfData({ workouts: Number(s) }).summary.bytes <= room ? 'local' : 'idb' })

  const out: Record<string, unknown> = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {}
  out.umgebung = {
    browser: `Chromium ${version}`, viewport: '412×915 @2x, Touch', cpuDrosselung: `${THROTTLE}×`,
    cpu: readFileSync('/proc/cpuinfo', 'utf8').match(/model name\s*:\s*(.*)/)?.[1] ?? '?',
    kerne: readFileSync('/proc/cpuinfo', 'utf8').match(/^processor/gm)?.length ?? null,
    serviceWorker: 'blockiert', netz: 'lokal (vite preview), Supabase abgewiesen', base: BASE, datum: new Date().toISOString(),
  }
  out.speicher = { quoteZeichen: quota, andereSchluesselZeichen: otherKeys, platzFuerBestand: room, groessterBestandEinheiten: lo, groessterBestand: edge.summary }
  const sizes = (out.groessen ?? {}) as Record<string, unknown>
  out.groessen = sizes

  for (const c of cases) {
    const built = c.workouts == null ? null : buildPerfData({ workouts: c.workouts })
    // Leer heisst: eingerichtet, aber ohne Einträge (wie `resetState`).
    const empty = emptyData()
    empty.athletes[0].profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
    const json = JSON.stringify(built ? built.data : empty)
    const row: Record<string, unknown> = { bestand: built?.summary ?? null, ablage: c.via, lastVorher: loadavg().map((x) => r1(x)) }
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    const seeded = await seed(page, json, c.via)
    row.ablageOk = seeded

    // 1. Start (Median aus STARTS Läufen). Bei «idb» stellt die App den Bestand
    //    aus der Zweitschrift her; gemessen wird bis zur Ruhe danach.
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE })
    const starts = []
    for (let i = 0; i < STARTS; i++) starts.push(await startOnce(page, cdp))
    const m = (k: string) => r1(median(starts.map((s) => (s as any)[k]).filter((x) => x != null)))
    const lo = (k: string) => r1(Math.min(...starts.map((s) => (s as any)[k]).filter((x) => x != null)))
    row.start = {
      laeufe: starts.length, fcpMs: m('fcp'), lcpMs: m('lcp'), ersteInhaltMs: m('firstMain'), ruheMs: m('done'), dclMs: m('dcl'),
      longtasks: m('longtasks'), longtaskMs: m('longtaskMs'), longtaskMaxMs: m('longtaskMaxMs'),
      grossesParse: m('bigParse'), grossesParseMs: m('bigParseMs'), grossesStringify: m('bigStringify'), grossesStringifyMs: m('bigStringifyMs'),
      speicherLesen: m('storeReads'), speicherSchreiben: m('storeWrites'), commits: m('commits'), heapMb: m('heapMb'),
      // Minimum der Läufe: unter Last durch Nachbarprozesse belastbarer als der Median
      min: { fcpMs: lo('fcp'), ersteInhaltMs: lo('firstMain'), ruheMs: lo('done'), longtaskMs: lo('longtaskMs') },
    }
    const shown = await page.evaluate(() => document.querySelector('main')?.textContent?.includes('Gerätespeicher ist nicht verfügbar') ?? false)
    row.speicherHinweis = shown

    // 2. Navigation: erster Besuch (Chunk laden), zweiter Besuch, Renderzählung
    const nav1 = []
    for (const r of ROUTES) nav1.push(await navigate(page, r))
    const nav2 = []
    for (const r of ROUTES) nav2.push(await navigate(page, r))
    await page.evaluate(() => { (window as any).__perf.countRenders = true })
    const nav3 = []
    for (const r of ROUTES) nav3.push(await navigate(page, r))
    row.navigation = ROUTES.map((r, i) => ({
      route: r,
      ersterBesuchMs: nav1[i].bisRuheMs, ersterBesuchH1Ms: nav1[i].bisH1Ms,
      zweiterBesuchMs: nav2[i].bisRuheMs, zweiterBesuchH1Ms: nav2[i].bisH1Ms,
      longtaskMs: nav2[i].longtaskMs, longtaskMaxMs: nav2[i].longtaskMaxMs, commits: nav2[i].commits,
      gerendert: nav3[i].rendered, domMutationen: nav2[i].domMutationen, domKnoten: nav2[i].domKnoten,
      grossesParse: nav2[i].bigParse, grossesStringify: nav2[i].bigStringify, speicherSchreiben: nav2[i].storeWrites,
    }))

    // 3. Suche: Übungsdatenbank und globale Suche, Zeichen für Zeichen
    await navigate(page, '/plan/uebungen')
    row.sucheUebungen = await typeInto(page, '[data-testid=exdb-search], [data-testid=exlib-search]', 'kreuzheben')
    await navigate(page, '/suche')
    row.sucheGlobal = await typeInto(page, 'input[type=search]', 'kniebeuge')
    await page.evaluate(() => { (window as any).__perf.countRenders = false })

    // 4. Leerlauf: 10 s auf «Heute» ohne Eingabe
    await navigate(page, '/')
    await cdp.send('Performance.enable')
    const pm0 = (await cdp.send('Performance.getMetrics')).metrics
    const f0 = await page.evaluate(() => ({ ...(window as any).__perf.fired, c: (window as any).__perf.commits, m: (window as any).__perf.mutations }))
    await page.waitForTimeout(10_000)
    const pm1 = (await cdp.send('Performance.getMetrics')).metrics
    const f1 = await page.evaluate(() => ({ ...(window as any).__perf.fired, c: (window as any).__perf.commits, m: (window as any).__perf.mutations }))
    const metric = (ms: typeof pm0, n: string) => ms.find((x) => x.name === n)?.value ?? 0
    row.leerlauf10s = {
      timeoutRueckrufe: f1.timeout - f0.timeout, intervallRueckrufe: f1.interval - f0.interval, rafRueckrufe: f1.raf - f0.raf,
      commits: f1.c - f0.c, domMutationen: f1.m - f0.m,
      skriptMs: Math.round((metric(pm1, 'ScriptDuration') - metric(pm0, 'ScriptDuration')) * 1000),
      taskMs: Math.round((metric(pm1, 'TaskDuration') - metric(pm0, 'TaskDuration')) * 1000),
    }

    // 5. Heap bei wiederholter Navigation (Leckprüfung)
    const heap: number[] = [await heapMb(cdp)]
    for (let i = 0; i < LEAK_ROUNDS; i++) {
      for (const r of LEAK_ROUTES) await navigate(page, r)
      if (i === 0 || i === LEAK_ROUNDS - 1 || i === Math.floor(LEAK_ROUNDS / 2)) heap.push(await heapMb(cdp))
    }
    row.heapNavigation = { runden: LEAK_ROUNDS, routenJeRunde: LEAK_ROUTES.length, mb: heap, zuwachsNachRunde1Mb: r1(heap[heap.length - 1] - heap[1]) }

    // 6. Schreibvorgang: Gewicht im Tagebuch eintragen (ein Feld, wie abends)
    await navigate(page, '/tagebuch')
    const w0 = await page.evaluate(() => performance.now())
    const before = await snapshot(page)
    const weight = page.getByLabel('Gewicht', { exact: true }).first()
    if (await weight.count()) {
      await weight.fill('81.3')
      await weight.blur()
      await page.evaluate(() => (window as any).__settle())
    }
    const w1 = await page.evaluate(() => performance.now())
    const after = await snapshot(page)
    row.schreiben = { commits: after.commits - before.commits, ...(await phase(page, w0, w1)) }

    row.seitenfehler = errors.splice(0)
    row.lastNachher = loadavg().map((x) => r1(x))
    sizes[c.label] = row
    mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true })
    writeFileSync(OUT, JSON.stringify(out, null, 2))
  }
})

/**
 * Speichergrenze erreicht: was passiert mit einem neuen Eintrag?
 * Bestand knapp unter der Quote, dann ein Gewicht im Tagebuch, dann Neustart.
 */
test('R11.7 Speichergrenze', async ({ page }) => {
  test.setTimeout(20 * 60_000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**fonts.g**', (r) => r.abort())
  await page.context().route('**/*.supabase.co/**', (r) => r.abort())
  await page.addInitScript(INSTRUMENT)
  const quota = await quotaChars(page)
  const otherKeys = Object.entries(LOCAL_KEYS(stubSession())).reduce((s, [k, v]) => s + k.length + v.length, 0)
  const room = quota - otherKeys - 'kydon.data.v1'.length
  let lo = 1000, hi = 5000
  while (hi - lo > 10) { const m = Math.floor((lo + hi) / 2); if (buildPerfData({ workouts: m }).summary.bytes <= room) lo = m; else hi = m }
  const { data, summary } = buildPerfData({ workouts: lo })
  const json = JSON.stringify(data)
  // Rest bis auf 60 Zeichen mit einem fremden Schlüssel füllen: der nächste
  // Tagebucheintrag (≈ 300 Zeichen) passt dann nicht mehr.
  const filler = room - json.length - 'r11.filler'.length - 60
  const seeded = await seed(page, json, 'local', Math.max(0, filler))
  await page.goto(BASE + '/tagebuch')
  await page.waitForFunction(() => document.querySelector('main h1'))
  const weight = page.getByLabel('Gewicht', { exact: true }).first()
  await weight.fill('77.7')
  await weight.blur()
  await page.waitForTimeout(1500)
  const afterWrite = await page.evaluate(async () => {
    const p = (window as any).__perf
    const backup = await new Promise<any>((res) => {
      const req = indexedDB.open('kydon', 2)
      req.onsuccess = () => {
        try {
          const g = req.result.transaction('snapshots', 'readonly').objectStore('snapshots').get('current')
          g.onsuccess = () => { req.result.close(); res(g.result ?? null) }
          g.onerror = () => res(null)
        } catch { res(null) }
      }
      req.onerror = () => res(null)
    })
    const hasInBackup = !!backup && JSON.stringify(backup.data).includes('77.7')
    return {
      schreibversuche: p.setItem.length,
      gescheitert: p.setItem.filter((x: any[]) => x[3] === false).length,
      hinweis: document.querySelector('main')?.textContent?.includes('Gerätespeicher ist nicht verfügbar') ?? false,
      wertSichtbar: (document.querySelector('input[aria-label="Gewicht"], input') as HTMLInputElement | null) != null,
      inLocalStorage: (localStorage.getItem('kydon.data.v1') ?? '').includes('77.7'),
      inZweitschrift: hasInBackup,
    }
  })
  await page.reload()
  await page.waitForFunction(() => document.querySelector('main h1'))
  await page.waitForTimeout(2500)
  const afterReload = await page.evaluate(() => ({
    inLocalStorage: (localStorage.getItem('kydon.data.v1') ?? '').includes('77.7'),
    feldWert: (document.querySelector('main input') as HTMLInputElement | null)?.value ?? null,
    hinweis: document.querySelector('main')?.textContent?.includes('Gerätespeicher ist nicht verfügbar') ?? false,
  }))
  const weightAfter = await page.getByLabel('Gewicht', { exact: true }).first().inputValue().catch(() => null)
  const out: Record<string, unknown> = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {}
  out.speichergrenze = { quote: quota, bestand: summary, fueller: filler, ablage: seeded, nachEintrag: afterWrite, nachNeustart: { ...afterReload, gewichtFeld: weightAfter }, seitenfehler: errors }
  mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true })
  writeFileSync(OUT, JSON.stringify(out, null, 2))
})
