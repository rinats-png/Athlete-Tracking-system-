import { test, type Page, type CDPSession, type Browser } from '@playwright/test'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { loadavg } from 'node:os'
import { stubSession } from '../tests/helpers'
import { emptyData } from '../src/lib/store/schema'

/**
 * R12.16 Speicherlecks ohne Kamera und mit der künstlichen Kamera (docs/r12/performance.md §4).
 * Keine Prüfung — misst und schreibt JSON; die Regressionsfälle stehen in
 * tests/r12PerformanceLecks.spec.ts.
 *
 * Je Ablauf N Runden ohne Neuladen der Seite (Navigation im Router, wie R11.7),
 * nach jeder Runde zurück auf die Startseite, 2 s Ruhe, zweimal GC über CDP, dann:
 *  - JS-Heap (`Runtime.getHeapUsage`), DOM-Zähler (`Memory.getDOMCounters`:
 *    Dokumente, Knoten, JS-Listener),
 *  - offene `blob:`-Adressen (createObjectURL ohne revokeObjectURL),
 *  - noch lebende <video>/<canvas>-Elemente und grosse ImageData (WeakRef nach GC),
 *  - ausstehende Zeitgeber, laufende Bild-Rückrufe (rAF, Video-Bildrückruf) in 2 s Ruhe,
 *  - Kameraspuren im Zustand «live»,
 *  - Arbeitsspeicher (RSS) von Renderer- und GPU-Prozess (WASM und Modell liegen ausserhalb des JS-Heaps).
 *
 * Aufruf:
 *   KYDON_DIST=/tmp/kydon-r1216-dist KYDON_PORT=4317 N=6 \
 *     npx playwright test -c playwright.mockups.config.ts mockups/r12-lecks.spec.ts --project=phone
 * Optional: TEIL=hantel,sprung,lauf,kamera  OUT=…
 */
const N = Number(process.env.N ?? 6)
const TEIL = (process.env.TEIL ?? 'hantel,sprung,lauf,kamera').split(',')
const OUT = process.env.OUT ?? 'design/redesign/r12/performance/lecks.json'

const preinstalled = '/opt/pw-browsers/chromium'
test.use({
  serviceWorkers: 'block',
  permissions: ['camera'],
  launchOptions: {
    ...(existsSync(preinstalled) ? { executablePath: preinstalled } : {}),
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  },
})

/** Zähler vor jedem Skript der Seite. */
const LEAK = () => {
  const w = window as unknown as Record<string, any>
  const urls = new Set<string>()
  let created = 0
  const cu = URL.createObjectURL.bind(URL)
  const ru = URL.revokeObjectURL.bind(URL)
  URL.createObjectURL = (o: Blob | MediaSource) => { const u = cu(o); urls.add(u); created++; return u }
  URL.revokeObjectURL = (u: string) => { urls.delete(u); ru(u) }
  const refs = { video: [] as WeakRef<object>[], canvas: [] as WeakRef<object>[], image: [] as WeakRef<object>[] }
  const ce = Document.prototype.createElement
  Document.prototype.createElement = function (this: Document, tag: string, opts?: ElementCreationOptions) {
    const el = ce.call(this, tag, opts)
    const t = String(tag).toLowerCase()
    if (t === 'video') refs.video.push(new WeakRef(el))
    else if (t === 'canvas') refs.canvas.push(new WeakRef(el))
    return el
  } as typeof Document.prototype.createElement
  const gid = CanvasRenderingContext2D.prototype.getImageData
  CanvasRenderingContext2D.prototype.getImageData = function (this: CanvasRenderingContext2D, ...a: Parameters<typeof gid>) {
    const img = gid.apply(this, a)
    if (img.width * img.height >= 10_000) refs.image.push(new WeakRef(img))
    return img
  } as typeof gid
  const pending = new Map<number, 't' | 'i'>()
  const st = window.setTimeout.bind(window), ct = window.clearTimeout.bind(window)
  const si = window.setInterval.bind(window), ci = window.clearInterval.bind(window)
  window.setTimeout = ((fn: any, ms?: number, ...a: any[]) => {
    const id: number = st(typeof fn === 'function' ? (...x: any[]) => { pending.delete(id); fn(...x) } : fn, ms, ...a)
    pending.set(id, 't')
    return id
  }) as typeof setTimeout
  window.clearTimeout = ((id?: number) => { if (id != null) pending.delete(id); ct(id) }) as typeof clearTimeout
  window.setInterval = ((fn: any, ms?: number, ...a: any[]) => { const id: number = si(fn, ms, ...a); pending.set(id, 'i'); return id }) as typeof setInterval
  window.clearInterval = ((id?: number) => { if (id != null) pending.delete(id); ci(id) }) as typeof clearInterval
  let rafFired = 0
  const raf = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = (fn) => raf((t) => { rafFired++; fn(t) })
  let rvfcFired = 0
  const rv = (HTMLVideoElement.prototype as any).requestVideoFrameCallback
  if (rv) (HTMLVideoElement.prototype as any).requestVideoFrameCallback = function (this: HTMLVideoElement, cb: (n: number, m: unknown) => void) { return rv.call(this, (n: number, m: unknown) => { rvfcFired++; cb(n, m) }) }
  const tracks: MediaStreamTrack[] = []
  if (navigator.mediaDevices?.getUserMedia) {
    const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = async (c?: MediaStreamConstraints) => { const s = await g(c); tracks.push(...s.getTracks()); return s }
  }
  // Erst 2 s Ruhe (Bild-Rückrufe zählen), dann GC von aussen, dann zählen —
  // sonst zählt ein Objekt, das erst während der Ruhe frei wurde, noch mit.
  w.__leakRuhe = async (quietMs = 2000) => {
    const r0 = rafFired, v0 = rvfcFired
    await new Promise((r) => st(r, quietMs))
    return { rafInRuhe: rafFired - r0, bildRueckrufInRuhe: rvfcFired - v0 }
  }
  w.__leakZaehlen = () => {
    return {
      blobOffen: urls.size, blobErzeugt: created,
      videoLebend: refs.video.filter((r) => r.deref()).length, videoErzeugt: refs.video.length,
      canvasLebend: refs.canvas.filter((r) => r.deref()).length,
      bilddatenLebend: refs.image.filter((r) => r.deref()).length,
      videoImDom: document.querySelectorAll('video').length,
      zeitgeberOffen: [...pending.values()].filter((v) => v === 't').length,
      intervalleOffen: [...pending.values()].filter((v) => v === 'i').length,
      spurenLive: tracks.filter((t) => t.readyState === 'live').length, spurenGesamt: tracks.length,
    }
  }
}

async function gc(cdp: CDPSession) {
  await cdp.send('HeapProfiler.collectGarbage')
  await cdp.send('HeapProfiler.collectGarbage')
}

async function rssMb(browser: Browser) {
  try {
    const b = await browser.newBrowserCDPSession()
    const info = (await b.send('SystemInfo.getProcessInfo')) as { processInfo: { type: string; id: number }[] }
    await b.detach()
    const read = (pid: number) => {
      try {
        const m = /VmRSS:\s+(\d+) kB/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))
        return m ? Number(m[1]) / 1024 : 0
      } catch {
        return 0
      }
    }
    const sum = (type: string) => Math.round(info.processInfo.filter((p) => p.type === type).reduce((s, p) => s + read(p.id), 0))
    return { renderer: sum('renderer'), gpu: sum('GPU') + sum('gpu') }
  } catch {
    return null
  }
}

async function snap(page: Page, cdp: CDPSession, label: string) {
  const ruhe = await page.evaluate(() => (window as any).__leakRuhe())
  await gc(cdp)
  const s = { ...(await page.evaluate(() => (window as any).__leakZaehlen())), ...ruhe }
  const { usedSize } = (await cdp.send('Runtime.getHeapUsage')) as { usedSize: number }
  const dom = (await cdp.send('Memory.getDOMCounters')) as { documents: number; nodes: number; jsEventListeners: number }
  const rss = await rssMb(page.context().browser()!)
  return { runde: label, heapMb: Math.round((usedSize / 1048576) * 10) / 10, ...dom, ...s, rssMb: rss }
}

/** Router-Navigation ohne Neuladen (der Heap bleibt, wie in der App). */
async function nav(page: Page, path: string) {
  await page.evaluate((path) => {
    history.pushState({ idx: (history.state?.idx ?? 0) + 1, key: Math.random().toString(36).slice(2, 10), usr: null }, '', path)
    dispatchEvent(new PopStateEvent('popstate', { state: history.state }))
  }, path)
}

async function seed(page: Page, mode: 'own' | 'demo') {
  await page.goto('/favicon.svg')
  const store = emptyData()
  store.athletes[0].profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
  await page.evaluate(({ json, session, mode }) => {
    localStorage.clear()
    const keys: Record<string, string> = {
      'kydon.theme': 'dark', 'kydon.locale': 'de', 'kydon.intro': 'off',
      'kydon.analytics.consent.v1': JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }),
      'kydon.account.v1': JSON.stringify({ name: 'Messlauf', email: 'pruef@baseline.test', role: 'athlete', planId: null, createdAt: '2026-01-01T00:00:00.000Z', dpaAcceptedAt: null, dpaVersion: null }),
      'kydon.auth': JSON.stringify(session), 'kydon.sync.enabled': 'off', 'kydon.whatsnew.seen': '9999-12-31', 'kydon.mode': mode,
    }
    for (const [k, v] of Object.entries(keys)) localStorage.setItem(k, v)
    localStorage.setItem('kydon.data.v1', json)
  }, { json: JSON.stringify(store), session: stubSession(), mode })
  await page.goto('/')
  await page.locator('main h1').first().waitFor({ timeout: 60_000 })
}

/**
 * Datei in ein Dateifeld legen, im Browser (DataTransfer). NICHT über
 * `setInputFiles`: Playwright hält dabei Verweise auf das Feld, und jede Runde
 * liess rund 70 DOM-Knoten und 4 Listener zurück — ein Messfehler, kein Leck der
 * App (Gegenprobe in docs/r12/performance.md §4).
 */
async function pick(page: Page, testId: string, b64: string, name: string) {
  await page.evaluate(({ testId, b64, name }) => {
    const bin = atob(b64)
    const u8 = new Uint8Array(bin.length)
    for (let k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k)
    const input = document.querySelector(`[data-testid="${testId}"]`) as HTMLInputElement
    const dt = new DataTransfer()
    dt.items.add(new File([u8], name, { type: 'video/webm' }))
    input.files = dt.files
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }, { testId, b64, name })
}

/** Zwei Prüfvideos, im Browser aus einem Canvas aufgenommen (MediaRecorder, Echtzeit). */
async function recordVideos(page: Page) {
  return page.evaluate(async () => {
    const record = async (W: number, H: number, total: number, draw: (ctx: CanvasRenderingContext2D, t: number) => void) => {
      const c = document.createElement('canvas')
      c.width = W
      c.height = H
      const ctx = c.getContext('2d')!
      draw(ctx, 0)
      const rec = new MediaRecorder(c.captureStream(60), { mimeType: 'video/webm;codecs=vp8', videoBitsPerSecond: 6_000_000 })
      const parts: Blob[] = []
      rec.ondataavailable = (e) => parts.push(e.data)
      const stopped = new Promise((res) => (rec.onstop = res))
      rec.start()
      const start = performance.now()
      await new Promise<void>((done) => {
        const tick = () => {
          const t = (performance.now() - start) / 1000
          draw(ctx, t)
          if (t < total) requestAnimationFrame(tick)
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
    }
    // Hantel: eine Scheibe, zwei Wiederholungen (wie tests/barPath.spec.ts)
    const yAt = (t: number) => {
      const seg = [[0.5, 0], [1, 1], [0.7, -1], [0.4, 0], [1, 1], [1, -1], [0.6, 0]] as const
      let t0 = 0
      let pos = 0
      for (const [d, dir] of seg) {
        if (t < t0 + d) {
          const s = (t - t0) / d
          return 120 + 90 * (dir === 0 ? pos : dir === 1 ? (1 - Math.cos(Math.PI * s)) / 2 : (1 + Math.cos(Math.PI * s)) / 2)
        }
        t0 += d
        pos = dir === 1 ? 1 : dir === -1 ? 0 : pos
      }
      return 120
    }
    const hantel = await record(640, 360, 5.2, (ctx, t) => {
      ctx.fillStyle = 'rgb(130,130,130)'
      ctx.fillRect(0, 0, 640, 360)
      const y = yAt(t)
      ctx.fillStyle = 'rgb(180,180,180)'
      ctx.fillRect(0, y - 3, 330, 6)
      ctx.fillStyle = 'rgb(30,30,30)'
      ctx.beginPath()
      ctx.ellipse(320, y, 33, 34, 0, 0, 2 * Math.PI)
      ctx.fill()
    })
    // Sprung/Lauf: ein Klotz «springt» (keine Person, wie tests/jumpScreen.spec.ts)
    const klotz = await record(360, 640, 2.4, (ctx, t) => {
      ctx.fillStyle = 'rgb(200,200,200)'
      ctx.fillRect(0, 0, 360, 640)
      const air = t > 1 && t < 1.5 ? (t - 1) * (1.5 - t) * 4 * 120 : 0
      ctx.fillStyle = 'rgb(40,40,40)'
      ctx.fillRect(150, 400 - air, 60, 200)
    })
    return { hantel, klotz }
  })
}

test('R12.16 Speicherlecks', async ({ page, browser }) => {
  test.setTimeout(3 * 60 * 60_000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**fonts.g**', (r) => r.abort())
  await page.context().route('**/*.supabase.co/**', (r) => r.abort())
  await page.addInitScript(LEAK)
  const cdp = await page.context().newCDPSession(page)
  const out: Record<string, unknown> = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {}
  out.n = N
  out.browser = browser.version()
  const save = () => {
    mkdirSync('design/redesign/r12/performance', { recursive: true })
    writeFileSync(OUT, JSON.stringify(out, null, 1))
  }

  await seed(page, 'own')
  const vids = await recordVideos(page)
  out.videos = { hantelKb: Math.round((vids.hantel.length * 3) / 4 / 1024), klotzKb: Math.round((vids.klotz.length * 3) / 4 / 1024) }

  // ---- Bezug: dieselben Wege ohne Video (zeigt, was die Navigation allein hinterlässt)
  if (TEIL.includes('basis')) {
    await page.reload()
    await page.locator('main h1').first().waitFor()
    const rows = [await snap(page, cdp, 'vorher')]
    for (const path of ['/plan', '/plan/hantelweg', '/training/laufanalyse', '/plan/sprung']) {
      for (let i = 1; i <= N; i++) {
        await nav(page, path)
        await page.locator('main h1').first().waitFor()
        await page.waitForTimeout(300)
        await nav(page, '/')
        await page.locator('main h1').first().waitFor()
        rows.push(await snap(page, cdp, `${path} ${i}`))
      }
    }
    out.basis = rows
    save()
  }

  // ---- Hantel: N× auswerten, N× mitten in der Auswertung abbrechen, N× Bildschirm während der Auswertung verlassen
  if (TEIL.includes('hantel')) {
    await page.reload()
    await page.locator('main h1').first().waitFor()
    const rows = [await snap(page, cdp, 'vorher')]
    const variants = ['ganz', 'abbruch', 'verlassen'] as const
    for (const v of variants) {
      for (let i = 1; i <= N; i++) {
        await nav(page, '/plan/hantelweg')
        await page.getByTestId('bar-path-setup').waitFor()
        await pick(page, 'bar-path-choose-input', vids.hantel, 'satz.webm')
        await page.getByTestId('bar-path-frame').waitFor({ timeout: 30_000 })
        await page.getByTestId('bar-path-analyze').click()
        if (v === 'ganz') await page.getByTestId('bar-path-result').waitFor({ timeout: 150_000 })
        else {
          await page.waitForFunction(() => {
            const el = document.querySelector('[role="progressbar"][aria-valuenow]')
            return el && Number(el.getAttribute('aria-valuenow')) >= 30
          }, null, { timeout: 60_000 }).catch(() => undefined)
          if (v === 'abbruch') {
            await page.getByRole('button', { name: 'Abbrechen' }).click()
            await page.getByTestId('bar-path-frame').waitFor({ timeout: 30_000 })
          }
        }
        await nav(page, '/')
        await page.locator('main h1').first().waitFor()
        rows.push(await snap(page, cdp, `${v} ${i}`))
      }
    }
    out.hantel = rows
    save()
  }

  // ---- Sprung: ohne Modell (Handmarkierung) und mit Modell, ganz und abgebrochen
  if (TEIL.includes('sprung')) {
    await page.reload()
    await page.locator('main h1').first().waitFor()
    const rows = [await snap(page, cdp, 'vorher')]
    for (const modell of [false, true]) {
      if (!modell) await page.route(/\/models\/pose_landmarker_.*\.task$/, (r) => r.abort())
      else await page.unroute(/\/models\/pose_landmarker_.*\.task$/)
      for (const v of ['ganz', 'abbruch'] as const) {
        for (let i = 1; i <= N; i++) {
          await nav(page, '/plan/sprung')
          await page.getByTestId('jump-setup').waitFor()
          await pick(page, 'jump-choose-input', vids.klotz, 'klotz.webm')
          await page.getByTestId('jump-analyze').waitFor({ timeout: 30_000 })
          await page.getByTestId('jump-analyze').click()
          let ergebnis = 'abgebrochen'
          if (v === 'ganz') {
            // Vor R12.16 scheiterte ab der zweiten Auswertung mit Modell jede weitere («nicht lesbar»):
            // festhalten statt abbrechen.
            await page.getByTestId('jump-done').or(page.getByTestId('jump-error')).first().waitFor({ timeout: 150_000 })
            ergebnis = (await page.getByTestId('jump-done').count()) ? ((await page.getByTestId('jump-model-failed').count()) ? 'fertig, ohne Modell' : 'fertig') : 'Fehler: nicht lesbar'
          } else {
            await page.waitForFunction(() => /\d+\s*%/.test(document.querySelector('[data-testid="jump-progress"]')?.textContent ?? '') && Number(/(\d+)\s*%/.exec(document.querySelector('[data-testid="jump-progress"]')!.textContent!)![1]) >= 20, null, { timeout: 120_000 }).catch(() => undefined)
            await page.getByRole('button', { name: 'Abbrechen' }).click().catch(() => undefined)
            await page.getByTestId('jump-analyze').waitFor({ timeout: 30_000 }).catch(() => undefined)
          }
          await nav(page, '/')
          await page.locator('main h1').first().waitFor()
          rows.push({ ...(await snap(page, cdp, `${modell ? 'modell' : 'ohne modell'} ${v} ${i}`)), ergebnis })
        }
      }
    }
    out.sprung = rows
    save()
  }

  // ---- Lauf: Video mit Modell (keine Person → Hinweis), Hintergrundwechsel beim Lesen, Abbruch; Demo mit Band
  if (TEIL.includes('lauf')) {
    await seed(page, 'demo')
    const rows = [await snap(page, cdp, 'vorher')]
    for (const v of ['video', 'video hintergrund', 'video abbruch', 'demo', 'demo abbruch'] as const) {
      for (let i = 1; i <= N; i++) {
        await nav(page, '/training/laufanalyse')
        await page.getByTestId('run-analysis').waitFor()
        let ergebnis = ''
        const ausgang = async () => {
          if (await page.getByTestId('gait-result').count()) return 'Ergebnis'
          const txt = (await page.getByTestId('gait-error').textContent().catch(() => '')) ?? ''
          return txt.includes('nicht lesen') ? 'Fehler: nicht lesbar' : txt.includes('keine Person') || txt.includes('Person') ? 'Hinweis: keine Person' : `Hinweis: ${txt.slice(0, 40)}`
        }
        if (v.startsWith('video')) {
          await pick(page, 'gait-file', vids.klotz, 'klotz.webm')
          if (v === 'video') {
            await page.getByTestId('gait-error').or(page.getByTestId('gait-result')).waitFor({ timeout: 150_000 })
            ergebnis = await ausgang()
          }
          else {
            await page.waitForFunction(() => document.querySelector('video:not(.hidden)') != null, null, { timeout: 120_000 }).catch(() => undefined)
            await page.waitForTimeout(400)
            if (v === 'video hintergrund') {
              await page.evaluate(async () => {
                Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
                document.dispatchEvent(new Event('visibilitychange'))
                await new Promise((r) => setTimeout(r, 1500))
                Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
                document.dispatchEvent(new Event('visibilitychange'))
              })
              await page.getByTestId('gait-error').or(page.getByTestId('gait-result')).waitFor({ timeout: 150_000 })
              ergebnis = await ausgang()
            } else await page.getByTestId('gait-progress').getByRole('button').click().catch(() => undefined)
          }
        } else {
          await page.getByTestId('gait-demo').click()
          if (v === 'demo') {
            await page.getByTestId('gait-result').waitFor({ timeout: 150_000 })
          } else {
            await page.waitForFunction(() => Number(document.querySelector('[data-testid="gait-progress"] [role="progressbar"]')?.getAttribute('aria-valuenow') ?? 0) >= 30, null, { timeout: 120_000 }).catch(() => undefined)
            await page.getByTestId('gait-progress').getByRole('button').click().catch(() => undefined)
          }
        }
        await nav(page, '/')
        await page.locator('main h1').first().waitFor()
        rows.push({ ...(await snap(page, cdp, `${v} ${i}`)), ergebnis })
      }
    }
    out.lauf = rows
    save()
  }

  // ---- Kamera (künstliches Gerät): N Einheiten hintereinander, je Kamera öffnen, Erkennung laufen lassen, schliessen
  if (TEIL.includes('kamera')) {
    await seed(page, 'demo')
    const rows = [await snap(page, cdp, 'vorher')]
    for (let i = 1; i <= N; i++) {
      await nav(page, '/plan/kamera')
      await page.getByTestId('camera-search').fill('Hampel')
      await page.getByTestId('camera-ex-CAM_jumping_jack').click()
      await page.getByTestId('camera-counter').waitFor({ timeout: 60_000 })
      await page.getByTestId('camera-setup').waitFor({ timeout: 90_000 }).catch(() => undefined)
      await page.waitForTimeout(2000)
      await page.getByTestId('camera-counter').getByRole('button', { name: 'Schließen' }).first().click()
      await page.getByTestId('camera-counter').waitFor({ state: 'detached', timeout: 30_000 }).catch(() => undefined)
      await nav(page, '/')
      await page.locator('main h1').first().waitFor()
      rows.push(await snap(page, cdp, `einheit ${i}`))
    }
    out.kamera = rows
    save()
  }
  out.last = loadavg().map((x) => Math.round(x * 10) / 10)
  out.seitenfehler = errors
  save()
})
