import { test, type Page, type CDPSession } from '@playwright/test'
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { loadavg } from 'node:os'
import { buildPerfData } from '../tests/perfData'
import { stubSession } from '../tests/helpers'
import { emptyData } from '../src/lib/store/schema'

/**
 * R12.16 Ladevolumen, Start und neue Bildschirme (docs/r12/performance.md). Keine Prüfung.
 *
 * Verfahren wie R11.7 (`mockups/r11-performance.spec.ts`): Produktionsbau,
 * Telefon-Viewport, CPU-Drosselung 4× (CDP), Service Worker blockiert,
 * Supabase abgewiesen. Gemessen wird gegen zwei Bauten nacheinander auf
 * demselben Port (R11-Ende 0f588f4 und der R12-Stand), damit beide unter
 * derselben Last laufen.
 *
 *  - Start: kalt (HTTP-Cache geleert) und warm (wie R11.7), je STARTS Mal:
 *    FCP, LCP, erste Überschrift, «Ruhe» (600 ms ohne DOM-Änderung und ohne
 *    Long Task), Long Tasks, Anfragen bis zur ersten Ansicht, Heap nach GC.
 *  - Neue Bildschirme: erster Besuch über den Router (wie R11.7): bis zur
 *    Überschrift, bis zur Ruhe, Long Tasks, nachgeladene Dateien, Modelle.
 *  - Rechenlast Laufanalyse (nur R12, Demo): künstlicher Läufer 120 B/s mit
 *    Band aus 24 Durchläufen — Long Tasks während der Rechnung.
 *
 * Aufruf (je Bau, Port 4317):
 *   KYDON_DIST=/tmp/kydon-r1216-r11-dist KYDON_PORT=4317 BUILD=r11 \
 *     npx playwright test -c playwright.mockups.config.ts mockups/r12-performance.spec.ts --project=phone
 *   KYDON_DIST=/tmp/kydon-r1216-dist KYDON_PORT=4317 BUILD=r12 …
 * Ergebnis: design/redesign/r12/performance/start-<BUILD>.json
 */
const BUILD = process.env.BUILD ?? 'r12'
const OUT = process.env.OUT ?? `design/redesign/r12/performance/start-${BUILD}.json`
const STARTS = Number(process.env.STARTS ?? 5)
/** `NUR=band`: nur die Rechenlast der Laufanalyse (Vergleich vor/nach dem Häppchen-Umbau) */
const NUR = process.env.NUR ?? ''
const THROTTLE = 4
const SCREENS = ['/plan/hantelweg', '/training/laufanalyse', '/plan/sprung']

test.use({ serviceWorkers: 'block' })

/** Instrumentierung vor jedem Skript der Seite (Auszug aus R11.7). */
const INSTRUMENT = () => {
  const w = window as unknown as Record<string, any>
  const perf: Record<string, any> = { longtasks: [] as number[][], fcp: null, lcp: null, firstMain: null, lastMutation: 0, mutations: 0 }
  w.__perf = perf
  try {
    new PerformanceObserver((l) => l.getEntries().forEach((e) => perf.longtasks.push([e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true })
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.name === 'first-contentful-paint') perf.fcp = e.startTime })).observe({ type: 'paint', buffered: true })
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { perf.lcp = e.startTime })).observe({ type: 'largest-contentful-paint', buffered: true })
  } catch { /* ältere Engine */ }
  const st = window.setTimeout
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
const r0 = (x: number | null | undefined) => (x == null ? null : Math.round(x))

async function heapMb(cdp: CDPSession): Promise<number> {
  await cdp.send('HeapProfiler.collectGarbage')
  await cdp.send('HeapProfiler.collectGarbage')
  const { usedSize } = (await cdp.send('Runtime.getHeapUsage')) as { usedSize: number }
  return Math.round((usedSize / 1048576) * 10) / 10
}

const LOCAL_KEYS = (session: unknown, mode: 'own' | 'demo') => ({
  'kydon.theme': 'dark',
  'kydon.locale': 'de',
  'kydon.intro': 'off',
  'kydon.analytics.consent.v1': JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }),
  'kydon.account.v1': JSON.stringify({ name: 'Messlauf', email: 'pruef@baseline.test', role: 'athlete', planId: null, createdAt: '2026-01-01T00:00:00.000Z', dpaAcceptedAt: null, dpaVersion: null }),
  'kydon.auth': JSON.stringify(session),
  'kydon.sync.enabled': 'off',
  'kydon.whatsnew.seen': '9999-12-31',
  'kydon.mode': mode,
})

async function seed(page: Page, json: string | null, mode: 'own' | 'demo' = 'own') {
  await page.goto('/favicon.svg')
  await page.evaluate(async ({ keys, json }) => {
    localStorage.clear()
    for (const [k, v] of Object.entries(keys)) localStorage.setItem(k, v)
    await new Promise<void>((res) => { const d = indexedDB.deleteDatabase('kydon'); d.onsuccess = d.onerror = d.onblocked = () => res() })
    if (json != null) localStorage.setItem('kydon.data.v1', json)
  }, { keys: LOCAL_KEYS(stubSession(), mode), json })
}

/** Anfragen der Seite bis zu einem Zeitpunkt (Resource Timing, eigene Herkunft und fremde). */
async function resources(page: Page, from: number, until: number) {
  return page.evaluate(({ from, until }) => {
    const list = (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).filter((e) => e.startTime >= from && e.startTime <= until && !e.name.startsWith('data:'))
    const by: Record<string, number> = {}
    for (const e of list) by[e.initiatorType] = (by[e.initiatorType] ?? 0) + 1
    return {
      anzahl: list.length,
      nachArt: by,
      kb: Math.round(list.reduce((s, e) => s + (e.encodedBodySize || 0), 0) / 1024),
      dateien: list.map((e) => new URL(e.name).pathname.replace(/^\/assets\//, '')),
    }
  }, { from, until })
}

async function startOnce(page: Page, cdp: CDPSession, cold: boolean) {
  if (cold) await cdp.send('Network.clearBrowserCache')
  await page.goto('/', { waitUntil: 'commit' })
  await page.waitForFunction(() => document.querySelector('main h1'), null, { timeout: 60_000 })
  const res = await page.evaluate(async () => {
    const p = (window as any).__perf
    const done = await (window as any).__settle()
    return { fcp: p.fcp, lcp: p.lcp, firstMain: p.firstMain, done }
  })
  const lts = await page.evaluate((until) => ((window as any).__perf.longtasks as number[][]).filter((x) => x[0] <= until), res.done > 0 ? res.done : 60_000)
  // Bis zur ersten Ansicht: Dokument + alle Anfragen, die vor der ersten Überschrift begannen.
  const bisAnsicht = await resources(page, 0, res.firstMain ?? res.fcp ?? 0)
  const bisRuhe = await resources(page, 0, res.done > 0 ? res.done : 60_000)
  return {
    fcp: r0(res.fcp), lcp: r0(res.lcp), ersteUeberschrift: r0(res.firstMain), ruhe: r0(res.done),
    longtasks: lts.length, longtaskMs: r0(lts.reduce((s, x) => s + x[1], 0)), longtaskMaxMs: r0(lts.reduce((s, x) => Math.max(s, x[1]), 0)),
    anfragenBisAnsicht: bisAnsicht.anzahl + 1, kbBisAnsicht: bisAnsicht.kb, dateienBisAnsicht: bisAnsicht.dateien,
    anfragenBisRuhe: bisRuhe.anzahl + 1, kbBisRuhe: bisRuhe.kb, dateienBisRuhe: bisRuhe.dateien,
    heapMb: await heapMb(cdp),
  }
}

/** In-App-Navigation über die History (der Router hört auf popstate), wie R11.7. */
async function navigate(page: Page, path: string) {
  const res = await page.evaluate(async (path) => {
    const old = document.querySelector('main h1')
    const t0 = performance.now()
    history.pushState({ idx: (history.state?.idx ?? 0) + 1, key: Math.random().toString(36).slice(2, 10), usr: null }, '', path)
    dispatchEvent(new PopStateEvent('popstate', { state: history.state }))
    while (location.pathname !== path || !document.querySelector('main h1') || document.querySelector('main h1') === old) {
      await new Promise((r) => setTimeout(r, 20))
      if (performance.now() - t0 > 30_000) return { t0, h1: -1, done: -1, nodes: -1 }
    }
    const h1 = performance.now()
    const done = await (window as any).__settle()
    return { t0, h1, done, nodes: document.getElementsByTagName('*').length }
  }, path)
  const until = res.done > 0 ? res.done : res.t0 + 30_000
  const lts = await page.evaluate(({ t0, t1 }) => ((window as any).__perf.longtasks as number[][]).filter((x) => x[0] >= t0 - 1 && x[0] <= t1), { t0: res.t0, t1: until })
  const r = await resources(page, res.t0, until)
  return {
    path,
    bisUeberschriftMs: res.h1 > 0 ? r0(res.h1 - res.t0) : null,
    bisRuheMs: res.done > 0 ? r0(res.done - res.t0) : null,
    longtasks: lts.length, longtaskMs: r0(lts.reduce((s, x) => s + x[1], 0)), longtaskMaxMs: r0(lts.reduce((s, x) => Math.max(s, x[1]), 0)),
    domKnoten: res.nodes,
    nachgeladen: r.anzahl, nachgeladenKb: r.kb, dateien: r.dateien,
    modelle: r.dateien.filter((d) => /models\/|mediapipe\//.test(d)),
  }
}

test('R12.16 Start und neue Bildschirme', async ({ page }) => {
  test.setTimeout(60 * 60_000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**fonts.g**', (r) => r.abort())
  await page.context().route('**/*.supabase.co/**', (r) => r.abort())
  await page.addInitScript(INSTRUMENT)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Network.enable')
  const out: Record<string, unknown> = {
    bau: BUILD,
    browser: page.context().browser()?.version(),
    drosselung: THROTTLE,
    starts: STARTS,
    lastBeginn: loadavg().map((x) => Math.round(x * 10) / 10),
  }

  const stores: [string, string | null][] = [
    ['leer', JSON.stringify((() => { const d = emptyData(); d.athletes[0].profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'; return d })())],
    ['1000', JSON.stringify(buildPerfData({ workouts: 1000 }).data)],
  ]
  for (const [label, json] of NUR === 'band' ? [] : stores) {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    await seed(page, json)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE })
    const runs: Record<string, unknown[]> = { kalt: [], warm: [] }
    for (let i = 0; i < STARTS; i++) {
      runs.kalt.push(await startOnce(page, cdp, true))
      runs.warm.push(await startOnce(page, cdp, false))
    }
    const sum = (xs: any[]) => ({
      fcpMedian: median(xs.map((x) => x.fcp)), fcpMin: Math.min(...xs.map((x) => x.fcp ?? Infinity)),
      ersteUeberschriftMedian: median(xs.map((x) => x.ersteUeberschrift)),
      ruheMedian: median(xs.map((x) => x.ruhe)), ruheMin: Math.min(...xs.map((x) => x.ruhe ?? Infinity)),
      longtaskMsMedian: median(xs.map((x) => x.longtaskMs)), longtaskMaxMsMedian: median(xs.map((x) => x.longtaskMaxMs)),
      anfragenBisAnsicht: median(xs.map((x) => x.anfragenBisAnsicht)), kbBisAnsicht: median(xs.map((x) => x.kbBisAnsicht)),
      anfragenBisRuhe: median(xs.map((x) => x.anfragenBisRuhe)), kbBisRuhe: median(xs.map((x) => x.kbBisRuhe)),
      heapMbMedian: median(xs.map((x) => x.heapMb)),
      dateienBisAnsicht: xs[0].dateienBisAnsicht, dateienBisRuhe: xs[0].dateienBisRuhe,
    })
    out[`start_${label}`] = { kalt: sum(runs.kalt), warm: sum(runs.warm), einzeln: runs, last: loadavg().map((x) => Math.round(x * 10) / 10) }
  }

  // Neue Bildschirme: erster Besuch nach einem warmen Start (leerer Bestand)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  await seed(page, stores[0][1])
  const screens: unknown[] = []
  for (const path of NUR === 'band' ? [] : SCREENS) {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    await cdp.send('Network.clearBrowserCache')
    await page.goto('/', { waitUntil: 'commit' })
    await page.waitForFunction(() => document.querySelector('main h1'), null, { timeout: 60_000 })
    await page.evaluate(() => (window as any).__settle())
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE })
    // Nur messen, was der Bau kennt (R11 hat keinen Sprung)
    const exists = !(BUILD === 'r11' && path === '/plan/sprung')
    screens.push(exists ? { ...(await navigate(page, path)), heapMb: await heapMb(cdp) } : { path, fehlt: true })
  }
  if (NUR !== 'band') out.bildschirme = screens

  // Rechenlast Laufanalyse (R12-Demo): künstlicher Läufer, Band aus 24 Durchläufen
  if (BUILD === 'r12') {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    // Demo-Modus mit leerem Bestand: die App legt den Beispielsatz selbst an (AppDataProvider)
    await seed(page, stores[0][1], 'demo')
    await page.goto('/training/laufanalyse')
    await page.getByTestId('gait-demo').waitFor({ timeout: 60_000 })
    const band: unknown[] = []
    for (let i = 0; i < 2; i++) {
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE })
      const t0 = await page.evaluate(() => performance.now())
      await page.getByTestId('gait-demo').click()
      await page.getByTestId('gait-result').waitFor({ timeout: 600_000 })
      const t1 = await page.evaluate(() => performance.now())
      const lts = await page.evaluate(({ t0, t1 }) => ((window as any).__perf.longtasks as number[][]).filter((x) => x[0] >= t0 && x[0] <= t1).map((x) => Math.round(x[1])), { t0, t1 })
      const sorted = [...lts].sort((a, b) => a - b)
      band.push({ gesamtMs: Math.round(t1 - t0), longtasks: lts.length, longtaskMs: lts.reduce((s, x) => s + x, 0), longtaskMaxMs: Math.max(0, ...lts), longtaskMedianMs: median(lts), ueber200: lts.filter((x) => x > 200).length, verteilung: sorted, heapMb: await heapMb(cdp) })
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
      await page.getByTestId('gait-again').click()
      await page.getByTestId('gait-demo').waitFor()
    }
    out.laufBand = band
  }
  out.lastEnde = loadavg().map((x) => Math.round(x * 10) / 10)
  out.seitenfehler = errors
  mkdirSync('design/redesign/r12/performance', { recursive: true })
  const prev = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : null
  writeFileSync(OUT, JSON.stringify(prev && process.env.APPEND ? { ...prev, wiederholung: out } : out, null, 1))
})
