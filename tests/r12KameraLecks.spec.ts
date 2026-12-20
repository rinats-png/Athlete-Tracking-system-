import { expect, test, type CDPSession, type Page } from '@playwright/test'
import { existsSync } from 'node:fs'
import { openDemo } from './helpers'

/**
 * R12.16 Teil 2: Lecks der Erkennung und der Kamera (docs/r12/performance.md,
 * Teil 2). Mit Chromiums künstlicher Kamera (zwei Geräte, Testbild ohne
 * Person) — eigene Datei, weil die Startoptionen des Browsers für die ganze
 * Datei gelten.
 *
 *  1. Modell nicht ladbar (Leck Nr. 8): Vorher blieb je Versuch eine halb
 *     angelegte Erkennung zurück (Zeitgeber, Ladeskript, Horcher). Jetzt wird
 *     ohne Modell gar keine angelegt.
 *  2. GPU nicht nutzbar (WebGL gesperrt): die halb angelegte GPU-Erkennung
 *     wird vor dem CPU-Rückfall geschlossen.
 *  3. Kamera N-mal öffnen und schließen, Kamera wechseln, Hintergrund,
 *     mehrere Sätze hintereinander, lite/full über die Kameraleistung: danach
 *     keine Kameraspur «live», kein offener Bild-Rückruf, Zeitgeber und
 *     Horcher flach. Die Erkennung wird bewusst wiederverwendet: je Modell und
 *     Beschleunigung genau einmal angelegt.
 *
 * Der Service Worker ist gesperrt: er bediente sonst die Modellabrufe, und
 * `page.route` sähe sie nicht.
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

/** Zähler vor jedem Skript der Seite. */
const ZAEHLER = () => {
  const w = window as unknown as Record<string, unknown>
  // Offene Intervalle (Zeitgeber, die von selbst nie enden).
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
  // Anlegen einer Erkennung: die Bibliothek hängt dabei ihr Ladeskript in die Seite.
  let angelegt = 0
  const ac = Node.prototype.appendChild
  Node.prototype.appendChild = function <T extends Node>(this: Node, child: T): T {
    if (child instanceof HTMLScriptElement && /\/mediapipe\/vision_wasm/.test(child.src)) angelegt++
    return ac.call(this, child) as T
  }
  // Bild-Rückrufe: angefordert, gelaufen, abgemeldet.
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
  const tracks: MediaStreamTrack[] = []
  if (navigator.mediaDevices?.getUserMedia) {
    const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = async (c?: MediaStreamConstraints) => {
      const s = await g(c)
      tracks.push(...s.getTracks())
      return s
    }
  }
  w.__ruhe = async (ms = 1500) => {
    const r0 = raf
    const v0 = vfc.gelaufen
    await new Promise((r) => setTimeout(r, ms))
    return { rafInRuhe: raf - r0, bildRueckrufInRuhe: vfc.gelaufen - v0 }
  }
  w.__zaehler = () => ({
    intervalle: intervals.size,
    angelegt,
    ladeskripte: document.querySelectorAll('script[src*="/mediapipe/"]').length,
    bildRueckrufOffen: vfc.angefordert - vfc.gelaufen - vfc.abgemeldet,
    spurenLive: tracks.filter((t) => t.readyState === 'live').length,
    spurenGesamt: tracks.length,
  })
}

type Stand = { intervalle: number; angelegt: number; ladeskripte: number; bildRueckrufOffen: number; spurenLive: number; spurenGesamt: number; horcher: number; rafInRuhe: number; bildRueckrufInRuhe: number }

async function stand(page: Page, cdp: CDPSession, ruheMs = 1500): Promise<Stand> {
  const ruhe = await page.evaluate((ms) => (window as unknown as { __ruhe: (ms: number) => Promise<{ rafInRuhe: number; bildRueckrufInRuhe: number }> }).__ruhe(ms), ruheMs)
  await cdp.send('HeapProfiler.collectGarbage')
  await cdp.send('HeapProfiler.collectGarbage')
  const z = await page.evaluate(() => (window as unknown as { __zaehler: () => Omit<Stand, 'horcher' | 'rafInRuhe' | 'bildRueckrufInRuhe'> }).__zaehler())
  const dom = (await cdp.send('Memory.getDOMCounters')) as { jsEventListeners: number }
  return { ...z, ...ruhe, horcher: dom.jsEventListeners }
}

/** Router-Navigation ohne Neuladen: der Bildschirm wird abgebaut, die Seite bleibt. */
async function nav(page: Page, path: string) {
  await page.evaluate((path) => {
    history.pushState({ idx: (history.state?.idx ?? 0) + 1, key: Math.random().toString(36).slice(2, 10), usr: null }, '', path)
    dispatchEvent(new PopStateEvent('popstate', { state: history.state }))
  }, path)
}

async function home(page: Page) {
  await nav(page, '/')
  await expect(page.locator('main h1').first()).toBeVisible()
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

/** Prüfvideo ohne Person (ein «springender» Klotz), im Browser aufgenommen. */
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

async function openCounter(page: Page) {
  await nav(page, '/plan/kamera')
  await page.getByTestId('camera-search').fill('Hampel')
  await page.getByTestId('camera-ex-CAM_jumping_jack').click()
  await expect(page.getByTestId('camera-counter')).toBeVisible()
  await expect(page.getByTestId('camera-setup')).toBeVisible({ timeout: 90_000 })
}

async function closeCounter(page: Page) {
  await page.getByRole('button', { name: 'Kamera schließen' }).click()
  await expect(page.getByTestId('camera-counter')).toHaveCount(0)
}

/** WebGL nicht verfügbar: so scheitert das Anlegen mit GPU (Dienst «kGpuService» fehlt), wie ohne nutzbaren Treiber. */
const OHNE_WEBGL = () => {
  const block = (P: { prototype: { getContext: (...a: unknown[]) => unknown } }) => {
    const g = P.prototype.getContext
    P.prototype.getContext = function (this: unknown, kind: unknown, ...rest: unknown[]) {
      return typeof kind === 'string' && kind.startsWith('webgl') ? null : g.call(this, kind, ...rest)
    }
  }
  block(HTMLCanvasElement as never)
  if (typeof OffscreenCanvas !== 'undefined') block(OffscreenCanvas as never)
}

test.describe('R12.16 Teil 2: Erkennung ohne Reste', () => {
  test('Modell nicht ladbar (Leck Nr. 8): sechs Versuche legen keine Erkennung an — Zeitgeber, Horcher und Ladeskripte bleiben flach', async ({ page }) => {
    test.setTimeout(240_000)
    await page.addInitScript(ZAEHLER)
    await openDemo(page)
    const cdp = await page.context().newCDPSession(page)
    let abrufe = 0
    await page.route(/\/models\/pose_landmarker_.*\.task$/, (r) => {
      abrufe++
      return r.abort()
    })
    const clip = await klotz(page)
    const runden: Stand[] = []
    for (let i = 1; i <= 6; i++) {
      await nav(page, '/training/laufanalyse')
      await expect(page.getByTestId('run-analysis')).toBeVisible()
      await pick(page, 'gait-file', clip, 'klotz.webm')
      await expect(page.getByTestId('gait-error')).toBeVisible({ timeout: 60_000 })
      await expect(page.getByTestId('gait-error')).toContainText('Erkennung')
      await home(page)
      runden.push(await stand(page, cdp))
    }
    // Je Versuch genau ein Abruf — vorher zwei: nach dem gescheiterten GPU-Anlegen versuchte
    // der CPU-Rückfall das fehlende Modell noch einmal (und hinterließ eine zweite halbe Erkennung).
    expect(abrufe).toBe(6)
    const [erste, letzte] = [runden[0], runden[5]]
    // Vorher je Versuch: eine halbe Erkennung mit Zeitgeber, Ladeskript und Horchern.
    expect(letzte.angelegt).toBe(0)
    expect(letzte.ladeskripte).toBe(0)
    expect(letzte.intervalle).toBe(erste.intervalle)
    expect(letzte.horcher).toBeLessThanOrEqual(erste.horcher)
  })

  test('Sprung ohne Modell: sechs Auswertungen, keine Erkennung angelegt, Handmarkierung bleibt möglich', async ({ page }) => {
    test.skip(process.env.VITE_TRAINING_PLAN !== 'preview', 'Sprung nur im Vorschaubau sichtbar')
    test.setTimeout(300_000)
    await page.addInitScript(ZAEHLER)
    await openDemo(page)
    const cdp = await page.context().newCDPSession(page)
    await page.route(/\/models\/pose_landmarker_.*\.task$/, (r) => r.abort())
    const clip = await klotz(page)
    const runden: Stand[] = []
    for (let i = 1; i <= 6; i++) {
      await nav(page, '/plan/sprung')
      await expect(page.getByTestId('jump-setup')).toBeVisible()
      await pick(page, 'jump-choose-input', clip, 'klotz.webm')
      await page.getByTestId('jump-analyze').click()
      await expect(page.getByTestId('jump-done')).toBeVisible({ timeout: 150_000 })
      await expect(page.getByTestId('jump-model-failed')).toBeVisible()
      await home(page)
      runden.push(await stand(page, cdp))
    }
    expect(runden[5].angelegt).toBe(0)
    expect(runden[5].ladeskripte).toBe(0)
    expect(runden[5].intervalle).toBe(runden[0].intervalle)
    expect(runden[5].horcher).toBeLessThanOrEqual(runden[0].horcher)
  })

  test('GPU nicht nutzbar: die halb angelegte GPU-Erkennung wird beim CPU-Rückfall geschlossen, kein Zeitgeber bleibt', async ({ page }) => {
    test.setTimeout(240_000)
    await page.addInitScript(OHNE_WEBGL)
    await page.addInitScript(ZAEHLER)
    await openDemo(page)
    const cdp = await page.context().newCDPSession(page)
    const clip = await klotz(page)
    const vorher = await stand(page, cdp)
    await nav(page, '/training/laufanalyse')
    await expect(page.getByTestId('run-analysis')).toBeVisible()
    await pick(page, 'gait-file', clip, 'klotz.webm')
    // Ganz ohne WebGL scheitert danach auch die CPU-Erkennung am Bild (die Bibliothek reicht
    // jedes Bild über WebGL hinein): «ließ sich nicht lesen», und die Erkennung wird verworfen
    // (videoPose.ts, detectOrDiscard). Geprüft wird hier nur, was vom Anlegen übrig bleibt.
    await expect(page.getByTestId('gait-error')).toBeVisible({ timeout: 180_000 })
    await home(page)
    const nachher = await stand(page, cdp)
    // Zwei Anläufe (GPU, dann CPU) — aber kein Zeitgeber der halben GPU-Erkennung bleibt.
    expect(nachher.angelegt).toBe(2)
    expect(nachher.intervalle).toBe(vorher.intervalle)
    expect(nachher.ladeskripte).toBe(0)
  })
})

test.describe('R12.16 Teil 2: Kamera öffnen, wechseln, schließen', () => {
  test('Kamera sechsmal öffnen und schließen: keine Spur «live», kein offener Bild-Rückruf, Erkennung einmal angelegt und wiederverwendet', async ({ page }) => {
    test.setTimeout(400_000)
    await page.addInitScript(ZAEHLER)
    await openDemo(page)
    const cdp = await page.context().newCDPSession(page)
    const runden: Stand[] = []
    for (let i = 1; i <= 6; i++) {
      await openCounter(page)
      await page.waitForTimeout(1500)
      await closeCounter(page)
      await home(page)
      runden.push(await stand(page, cdp))
    }
    for (const r of runden) {
      expect(r.spurenLive).toBe(0)
      expect(r.bildRueckrufOffen).toBe(0)
      expect(r.bildRueckrufInRuhe).toBe(0)
      expect(r.rafInRuhe).toBe(0)
    }
    expect(runden[5].spurenGesamt).toBe(6)
    // Bewusst wiederverwendet (lib/pose.ts, loadPoseDetector): einmal angelegt für alle sechs.
    expect(runden[5].angelegt).toBe(1)
    expect(runden[5].ladeskripte).toBe(0)
    expect(runden[5].intervalle).toBe(runden[0].intervalle)
    expect(runden[5].horcher).toBeLessThanOrEqual(runden[0].horcher)
  })

  test('Kamera wechseln (vorn/hinten) sechsmal und Hintergrund beim Zählen: immer genau eine Spur «live», danach keine', async ({ page }) => {
    test.setTimeout(400_000)
    await page.addInitScript(ZAEHLER)
    await openDemo(page)
    const cdp = await page.context().newCDPSession(page)
    await openCounter(page)
    const live = () => page.evaluate(() => (window as unknown as { __zaehler: () => { spurenLive: number } }).__zaehler().spurenLive)
    for (let i = 1; i <= 6; i++) {
      await page.getByTestId('camera-flip').click()
      await expect(page.getByTestId('camera-setup')).toBeVisible({ timeout: 90_000 })
      await expect.poll(live, { timeout: 10_000 }).toBe(1)
    }
    // Zählen, dann Hintergrund und zurück: das Bild läuft weiter, keine neue Spur, keine neue Erkennung.
    await page.getByTestId('camera-start-anyway').click()
    await expect(page.getByTestId('camera-count')).toBeVisible()
    await page.evaluate(async () => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
      await new Promise((r) => setTimeout(r, 1500))
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    const nachHintergrund = await page.evaluate(() => (window as unknown as { __ruhe: (ms: number) => Promise<{ bildRueckrufInRuhe: number }> }).__ruhe(1500))
    expect(nachHintergrund.bildRueckrufInRuhe).toBeGreaterThan(0)
    expect(await live()).toBe(1)
    await closeCounter(page)
    await home(page)
    const s = await stand(page, cdp)
    expect(s.spurenLive).toBe(0)
    expect(s.spurenGesamt).toBe(7)
    expect(s.bildRueckrufOffen).toBe(0)
    expect(s.bildRueckrufInRuhe).toBe(0)
    expect(s.angelegt).toBe(1)
  })

  test('drei Sätze hintereinander mit Kamera: je Satz eine Spur, danach keine; Erkennung einmal angelegt', async ({ page }) => {
    test.setTimeout(400_000)
    await page.addInitScript(ZAEHLER)
    await openDemo(page)
    const cdp = await page.context().newCDPSession(page)
    await openCounter(page)
    const runden: Stand[] = []
    for (let satz = 1; satz <= 3; satz++) {
      if (satz > 1) {
        await page.getByTestId('setlog-camera').click()
        await expect(page.getByTestId('camera-setup')).toBeVisible({ timeout: 90_000 })
      }
      await page.getByTestId('camera-start-anyway').click()
      await expect(page.getByTestId('camera-count')).toBeVisible()
      await page.getByRole('button', { name: '+1' }).click()
      await page.getByTestId('camera-done').click()
      const done = page.getByTestId('feedback-summary-done')
      if (await done.isVisible().catch(() => false)) await done.click()
      await expect(page.getByTestId('camera-counter')).toHaveCount(0)
      runden.push(await stand(page, cdp))
    }
    for (const [i, r] of runden.entries()) {
      expect(r.spurenLive).toBe(0)
      expect(r.spurenGesamt).toBe(i + 1)
      expect(r.bildRueckrufOffen).toBe(0)
    }
    expect(runden[2].angelegt).toBe(1)
    expect(runden[2].intervalle).toBe(runden[0].intervalle)
  })

  test('Kameraleistung: full eingestellt, dann «Zurücksetzen» — je Modell genau eine Erkennung, keine Spur bleibt', async ({ page }) => {
    test.setTimeout(400_000)
    await page.addInitScript(ZAEHLER)
    await openDemo(page)
    const cdp = await page.context().newCDPSession(page)
    // Wie nach «Übernehmen» eines Leistungstests, der full mit CPU vorschlug (der Test selbst
    // schlägt ohne Person immer lite vor, s. cameraModeFake.spec.ts).
    await page.evaluate(() => {
      const tuning = { model: 'full', delegate: 'CPU', resolution: 480, reasons: [], measuredAt: '2026-12-20T10:00:00.000Z', agent: navigator.userAgent, results: [] }
      localStorage.setItem('kydon.camera.v1', JSON.stringify({ facing: 'user', tuning }))
    })
    for (let i = 0; i < 2; i++) {
      await openCounter(page)
      await closeCounter(page)
    }
    await nav(page, '/profil/pruefmodus')
    await expect(page.getByTestId('devicecheck-bench-current')).toContainText('full')
    await page.getByTestId('devicecheck-bench-reset').click()
    await expect(page.getByTestId('devicecheck-bench-current')).toContainText('Standard')
    for (let i = 0; i < 2; i++) {
      await openCounter(page)
      await closeCounter(page)
    }
    await home(page)
    const s = await stand(page, cdp)
    // full:CPU und lite:auto — zwei Erkennungen, jede einmal angelegt und wiederverwendet.
    expect(s.angelegt).toBe(2)
    expect(s.ladeskripte).toBe(0)
    expect(s.spurenLive).toBe(0)
    expect(s.spurenGesamt).toBe(4)
    expect(s.bildRueckrufOffen).toBe(0)
  })
})
