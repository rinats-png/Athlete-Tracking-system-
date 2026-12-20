import { expect, test, type CDPSession, type Page } from '@playwright/test'
import { openDemo } from './helpers'

/**
 * R12.16 Speicherlecks und Abbrüche der Bewegungsbildschirme
 * (docs/r12/performance.md, Abschnitt 4). Regressionsfälle zu den dort
 * gemessenen und behobenen Fehlern:
 *
 *  1. Hantelweg während der Auswertung verlassen: das Lesen lief bis zum
 *     Wächter (4 s) weiter und hielt Video, Canvas und Bilder fest.
 *  2. Hantelweg/Sprung verlassen, während das Video noch öffnete: die
 *     blob:-Adresse blieb bis zum Neuladen offen (und mit ihr die Datei im
 *     Speicher).
 *  3. Sprung «Abbrechen», während das Modell lädt: die Anzeige blieb auf
 *     «Modell wird geladen» stehen.
 *  4. Laufanalyse «Abbrechen», während das Modell lädt: nach dem Laden sprang
 *     die Anzeige auf «Video wird gelesen» und blieb dort stehen.
 *
 * Dazu: kein Modell beim Öffnen der Bildschirme, und ohne Netz (nach
 * installiertem Service Worker) kommen die neuen Bildschirme statt der
 * Fehleransicht.
 *
 * Der Service Worker ist für die Leckfälle gesperrt: er bediente sonst die
 * Modellabrufe, und `page.route` sähe sie nicht.
 */

/** Zähler vor jedem Skript der Seite: offene blob:-Adressen, lebende <video>. */
const ZAEHLER = () => {
  const w = window as unknown as Record<string, unknown>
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
  const videos: WeakRef<object>[] = []
  const ce = Document.prototype.createElement
  Document.prototype.createElement = function (this: Document, tag: string, opts?: ElementCreationOptions) {
    const el = ce.call(this, tag, opts)
    if (String(tag).toLowerCase() === 'video') videos.push(new WeakRef(el))
    return el
  } as typeof Document.prototype.createElement
  // Auf Wunsch kommt «loadeddata» verspätet: so ist der Bildschirm sicher schon
  // verlassen, wenn das Video fertig geöffnet ist.
  const add = EventTarget.prototype.addEventListener
  EventTarget.prototype.addEventListener = function (this: EventTarget, type: string, fn: EventListenerOrEventListenerObject | null, o?: boolean | AddEventListenerOptions) {
    if (w.__langsamOeffnen && type === 'loadeddata' && this instanceof HTMLVideoElement && typeof fn === 'function') {
      const late = (e: Event) => void setTimeout(() => fn.call(this, e), 800)
      return add.call(this, type, late, o)
    }
    return add.call(this, type, fn, o)
  }
  w.__zaehler = () => ({ blobOffen: urls.size, videoLebend: videos.filter((r) => r.deref()).length })
}

type Zaehler = { blobOffen: number; videoLebend: number }

async function zaehlen(page: Page, cdp: CDPSession): Promise<Zaehler> {
  await cdp.send('HeapProfiler.collectGarbage')
  await cdp.send('HeapProfiler.collectGarbage')
  return page.evaluate(() => (window as unknown as { __zaehler: () => Zaehler }).__zaehler())
}

/** Router-Navigation ohne Neuladen: der Bildschirm wird abgebaut, die Seite bleibt. */
async function nav(page: Page, path: string) {
  await page.evaluate((path) => {
    history.pushState({ idx: (history.state?.idx ?? 0) + 1, key: Math.random().toString(36).slice(2, 10), usr: null }, '', path)
    dispatchEvent(new PopStateEvent('popstate', { state: history.state }))
  }, path)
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

/** Prüfvideo, im Browser aus einem Canvas aufgenommen (MediaRecorder, Echtzeit). */
async function video(page: Page, art: 'hantel' | 'klotz'): Promise<string> {
  return page.evaluate(async (art) => {
    const [W, H, total] = art === 'hantel' ? [640, 360, 5.2] : [360, 640, 2.4]
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    const ctx = c.getContext('2d')!
    // Hantel: eine Scheibe, zwei Wiederholungen (wie tests/barPath.spec.ts); sonst ein «springender» Klotz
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
    const draw = (t: number) => {
      if (art === 'hantel') {
        ctx.fillStyle = 'rgb(130,130,130)'
        ctx.fillRect(0, 0, W, H)
        const y = yAt(t)
        ctx.fillStyle = 'rgb(180,180,180)'
        ctx.fillRect(0, y - 3, 330, 6)
        ctx.fillStyle = 'rgb(30,30,30)'
        ctx.beginPath()
        ctx.ellipse(320, y, 33, 34, 0, 0, 2 * Math.PI)
        ctx.fill()
      } else {
        ctx.fillStyle = 'rgb(200,200,200)'
        ctx.fillRect(0, 0, W, H)
        const air = t > 1 && t < 1.5 ? (t - 1) * (1.5 - t) * 4 * 120 : 0
        ctx.fillStyle = 'rgb(40,40,40)'
        ctx.fillRect(150, 400 - air, 60, 200)
      }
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
  }, art)
}

/** Modellabruf zurückhalten, bis `frei()` gerufen wird; dann normal ausliefern. */
async function modellZurueckhalten(page: Page) {
  let frei!: () => void
  const tor = new Promise<void>((r) => (frei = r))
  let angefragt = false
  await page.route(/\/models\/pose_landmarker_full\.task$/, async (route) => {
    angefragt = true
    await tor
    await route.continue().catch(() => undefined)
  })
  return { frei: () => frei(), angefragt: () => angefragt }
}

test.describe('R12.16 Bewegungsbildschirme: Lecks und Abbrüche', () => {
  test.use({ serviceWorkers: 'block' })

  test('kein Modell und keine Erkennungsbibliothek beim Öffnen der Bewegungsbildschirme', async ({ page }) => {
    const geladen: string[] = []
    page.on('request', (r) => {
      if (/\/models\/|\/mediapipe\//.test(r.url())) geladen.push(r.url())
    })
    await openDemo(page)
    for (const [path, id] of [['/plan/hantelweg', 'bar-path'], ['/plan/sprung', 'jump-setup'], ['/training/laufanalyse', 'run-analysis'], ['/plan/kamera', 'camera-search']] as const) {
      await page.goto(path)
      if (path !== '/plan/sprung' || process.env.VITE_TRAINING_PLAN === 'preview') await expect(page.getByTestId(id)).toBeVisible()
      await page.waitForTimeout(500)
    }
    expect(geladen).toEqual([])
  })

  test('Hantelweg: verlassen während der Auswertung — Video sofort frei, keine blob:-Adresse offen', async ({ page }) => {
    test.setTimeout(120_000)
    await page.addInitScript(ZAEHLER)
    await openDemo(page)
    const cdp = await page.context().newCDPSession(page)
    const clip = await video(page, 'hantel')
    await nav(page, '/plan/hantelweg')
    await expect(page.getByTestId('bar-path-setup')).toBeVisible()
    await pick(page, 'bar-path-choose-input', clip, 'satz.webm')
    await expect(page.getByTestId('bar-path-frame')).toBeVisible({ timeout: 30_000 })
    await page.getByTestId('bar-path-analyze').click()
    await page.waitForFunction(() => Number(document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow') ?? 0) >= 10, null, { timeout: 60_000 })
    await nav(page, '/')
    await expect(page.locator('main h1').first()).toBeVisible()
    // Vorher hielt das Lesen das Video bis zum Wächter (4 s) fest. Unter Last (zwei Prüfläufe
    // nebeneinander) braucht das Freigeben manchmal länger als 1 s; gewartet wird höchstens 3 s —
    // weiter unter dem Wächter, der alte Fehler fällt also weiter auf.
    await expect.poll(() => zaehlen(page, cdp), { timeout: 3000, intervals: [250, 500, 1000] }).toEqual({ blobOffen: 0, videoLebend: 0 })
  })

  for (const [path, setup, input] of [
    ['/plan/hantelweg', 'bar-path-setup', 'bar-path-choose-input'],
    ['/plan/sprung', 'jump-setup', 'jump-choose-input'],
  ] as const) {
    test(`${path}: verlassen, während das Video öffnet — die blob:-Adresse wird freigegeben`, async ({ page }) => {
      test.skip(path === '/plan/sprung' && process.env.VITE_TRAINING_PLAN !== 'preview', 'Sprung nur im Vorschaubau sichtbar')
      test.setTimeout(90_000)
      await page.addInitScript(ZAEHLER)
      await openDemo(page)
      const cdp = await page.context().newCDPSession(page)
      const clip = await video(page, 'klotz')
      await nav(page, path)
      await expect(page.getByTestId(setup)).toBeVisible()
      await page.evaluate(() => ((window as unknown as Record<string, unknown>).__langsamOeffnen = true))
      await pick(page, input, clip, 'klotz.webm')
      await page.waitForTimeout(100)
      await nav(page, '/')
      await expect(page.locator('main h1').first()).toBeVisible()
      // Das Video ist erst nach dem Verlassen fertig geöffnet (800 ms verspätet).
      await page.waitForTimeout(2000)
      expect(await zaehlen(page, cdp)).toEqual({ blobOffen: 0, videoLebend: 0 })
    })
  }

  test('Sprung: «Abbrechen», während das Modell lädt — zurück zum Standbild, auch wenn das Modell danach kommt', async ({ page }) => {
    test.skip(process.env.VITE_TRAINING_PLAN !== 'preview', 'Sprung nur im Vorschaubau sichtbar')
    test.setTimeout(120_000)
    await openDemo(page)
    const modell = await modellZurueckhalten(page)
    const clip = await video(page, 'klotz')
    await nav(page, '/plan/sprung')
    await expect(page.getByTestId('jump-setup')).toBeVisible()
    await pick(page, 'jump-choose-input', clip, 'klotz.webm')
    await page.getByTestId('jump-analyze').click()
    await expect(page.getByTestId('jump-progress')).toBeVisible()
    await expect.poll(modell.angefragt, { timeout: 60_000 }).toBe(true)
    await page.getByRole('button', { name: 'Abbrechen' }).click()
    await expect(page.getByTestId('jump-analyze')).toBeVisible({ timeout: 5_000 })
    // Das Modell kommt doch noch: die Anzeige bleibt beim Standbild.
    const geladen = page.waitForResponse(/\/models\/pose_landmarker_full\.task$/, { timeout: 60_000 })
    modell.frei()
    await geladen
    await page.waitForTimeout(2000)
    await expect(page.getByTestId('jump-progress')).toHaveCount(0)
    await expect(page.getByTestId('jump-analyze')).toBeVisible()
  })

  test('zweite Auswertung mit Modell in derselben Sitzung: Sprung, dann Lauf — kein «nicht lesbar»', async ({ page }) => {
    test.skip(process.env.VITE_TRAINING_PLAN !== 'preview', 'Sprung nur im Vorschaubau sichtbar')
    // Vorher: die Erkennung verlangt über ihre ganze Lebenszeit steigende Zeitstempel,
    // jedes Video beginnt bei 0 — ab der zweiten Auswertung scheiterte jede weitere.
    test.setTimeout(300_000)
    await openDemo(page)
    const clip = await video(page, 'klotz')
    await nav(page, '/plan/sprung')
    await expect(page.getByTestId('jump-setup')).toBeVisible()
    await pick(page, 'jump-choose-input', clip, 'klotz.webm')
    await page.getByTestId('jump-analyze').click()
    await expect(page.getByTestId('jump-done')).toBeVisible({ timeout: 150_000 })
    await expect(page.getByTestId('jump-model-failed')).toHaveCount(0)
    await nav(page, '/training/laufanalyse')
    await expect(page.getByTestId('run-analysis')).toBeVisible()
    await pick(page, 'gait-file', clip, 'klotz.webm')
    // Im Klotz-Video ist keine Person: das ist der erwartete Hinweis — nicht «ließ sich nicht lesen».
    await expect(page.getByTestId('gait-error')).toBeVisible({ timeout: 150_000 })
    await expect(page.getByTestId('gait-error')).toContainText('keine Person')
  })

  test('Laufanalyse: «Abbrechen», während das Modell lädt — bleibt beim Anfang, Video wird nicht geöffnet', async ({ page }) => {
    test.setTimeout(120_000)
    await page.addInitScript(ZAEHLER)
    await openDemo(page)
    const cdp = await page.context().newCDPSession(page)
    const modell = await modellZurueckhalten(page)
    const clip = await video(page, 'klotz')
    await nav(page, '/training/laufanalyse')
    await expect(page.getByTestId('run-analysis')).toBeVisible()
    await pick(page, 'gait-file', clip, 'klotz.webm')
    await expect(page.getByTestId('gait-progress')).toBeVisible()
    await expect.poll(modell.angefragt, { timeout: 60_000 }).toBe(true)
    await page.getByTestId('gait-progress').getByRole('button').click()
    await expect(page.getByTestId('gait-progress')).toHaveCount(0)
    await expect(page.getByTestId('gait-choose')).toBeVisible()
    const geladen = page.waitForResponse(/\/models\/pose_landmarker_full\.task$/, { timeout: 60_000 })
    modell.frei()
    await geladen
    await page.waitForTimeout(2000)
    // Vorher: nach dem Laden «Video wird gelesen», für immer, und das Video blieb geöffnet.
    await expect(page.getByTestId('gait-progress')).toHaveCount(0)
    await expect(page.getByTestId('gait-choose')).toBeVisible()
    expect((await zaehlen(page, cdp)).blobOffen).toBe(0)
  })
})

test.describe('R12.16 Bewegungsbildschirme ohne Netz', () => {
  test('nach installiertem Service Worker kommen Hantelweg, Sprung und Laufanalyse ohne Netz; ohne Modell sagt die Laufanalyse es', async ({ page, context }) => {
    test.setTimeout(180_000)
    await openDemo(page)
    await expect
      .poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state ?? 'keiner'), { timeout: 90_000 })
      .toBe('activated')
    await page.goto('/plan', { waitUntil: 'domcontentloaded' })
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller != null), { timeout: 30_000 }).toBe(true)
    const clip = await video(page, 'klotz')
    await context.setOffline(true)
    try {
      for (const [path, id] of [['/plan/hantelweg', 'bar-path-setup'], ['/plan/sprung', 'jump-setup'], ['/training/laufanalyse', 'run-analysis']] as const) {
        await page.goto(path, { waitUntil: 'domcontentloaded' })
        await expect(page.locator('main h1').first()).toBeVisible({ timeout: 20_000 })
        await expect(page.getByTestId('route-error')).toHaveCount(0)
        if (path !== '/plan/sprung' || process.env.VITE_TRAINING_PLAN === 'preview') await expect(page.getByTestId(id)).toBeVisible()
      }
      // Das Modell liegt nicht im Vorabspeicher (Laufzeit-Cache beim ersten Gebrauch):
      // ohne Netz und ohne früheren Gebrauch sagt die Laufanalyse, dass es fehlt.
      await pick(page, 'gait-file', clip, 'klotz.webm')
      await expect(page.getByTestId('gait-error')).toBeVisible({ timeout: 60_000 })
      await expect(page.getByTestId('gait-error')).toContainText('Erkennung')
      await expect(page.getByTestId('route-error')).toHaveCount(0)
    } finally {
      await context.setOffline(false)
    }
  })
})
