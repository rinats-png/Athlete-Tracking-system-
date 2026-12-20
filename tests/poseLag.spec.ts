import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { analyzeLag, probeFrames, PROBE_PATH, PROBE_SCENARIOS, type SignalLag } from '../src/lib/camera/lag'

/**
 * Glättungsprobe (R12.5, Frage aus R12.12): Verschiebt die Verfolgung im
 * Videomodus Absprung und Landung — in Echtzeit und bei Zeitlupe?
 *
 * Eine Person (Läuferbild der Landingpage, ganzer Körper im Bild) wird starr
 * nach einer Wurfparabel verschoben (src/lib/camera/lag.ts) und Bild für Bild
 * durch dieselbe Erkennung wie in der App geschickt: Modell «lite», CPU,
 * einmal im Videomodus (mit Dateizeit wie die Sprunganalyse), einmal im
 * Einzelbildmodus. Die Messwerte stehen als Anhang am Prüffall und in
 * docs/r12/kamera-architektur.md («Glättungsprobe»).
 *
 * Die Bibliothek wird direkt geladen (nicht über den App-Bau), Modell und
 * WebAssembly kommen vom Prüfserver. Jede Anfrage nach außen wird
 * abgebrochen — die Bibliothek enthält einen Nutzungsprotokollierer
 * (siehe src/lib/pose.ts).
 *
 * Geprüft wird, dass die Probe trägt (Person in jedem Bild, Einzelbildmodus
 * nahe an der Wahrheit). Die Verzögerung im Videomodus ist die Messgröße und
 * wird nicht gegen eine Grenze geprüft.
 */

test.setTimeout(8 * 60_000)

/** Quelle und Lage im Prüfbild (480×720, Hochformat): verkleinert, unten mit Rand, oben Platz für den Flug. */
const SOURCE = 'landing/public/sport/laeufer-hell.webp'
const PLACE = { scale: 0.8, top: 0.15 }
/** Prüfannahme: Nase bis Ferse einer 1,80 m großen Person ≈ 1,65 m (nur für die Größe der Auslenkung). */
const NOSE_HEEL_M = 1.65

type Signals = Record<'hip' | 'ankle' | 'foot', { video: (number | null)[]; image: (number | null)[] }>

test('Glättungsprobe: Videomodus gegen Einzelbild bei starrem Sprung (Echtzeit und Zeitlupe)', async ({ page }, testInfo) => {
  const bundle = readFileSync(resolve('node_modules/@mediapipe/tasks-vision/vision_bundle.mjs'))
  const photo = readFileSync(resolve(SOURCE))
  const foreign: string[] = []
  await page.route('**/*', (route) => {
    const u = new URL(route.request().url())
    if (u.hostname !== '127.0.0.1' && u.hostname !== 'localhost') {
      foreign.push(u.origin)
      return route.abort()
    }
    if (u.pathname === '/__probe.html') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><title>Probe</title>' })
    if (u.pathname === '/__probe/vision_bundle.mjs') return route.fulfill({ contentType: 'text/javascript', body: bundle })
    if (u.pathname === '/__probe/person.webp') return route.fulfill({ contentType: 'image/webp', body: photo })
    return route.continue()
  })
  await page.goto('/__probe.html')

  const scenarios = PROBE_SCENARIOS.map((s) => ({ ...s, ...probeFrames(s) }))
  const run = await page.evaluate(
    async ({ scenarios, place, noseHeelM }) => {
      type Lm = { x: number; y: number; visibility?: number }[]
      type Task = { detect(c: HTMLCanvasElement): { landmarks?: Lm[] }; detectForVideo(c: HTMLCanvasElement, t: number): { landmarks?: Lm[] }; close(): void }
      // Dynamischer Import als Zeichenkette: Der Prüflauf übersetzt `import()` sonst in `require`.
      const load = new Function('u', 'return import(u)') as (u: string) => Promise<unknown>
      const v = (await load('/__probe/vision_bundle.mjs')) as {
        FilesetResolver: { forVisionTasks(p: string): Promise<unknown> }
        PoseLandmarker: { createFromOptions(f: unknown, o: unknown): Promise<Task> }
      }
      const fileset = await v.FilesetResolver.forVisionTasks('/mediapipe')
      const make = (mode: 'VIDEO' | 'IMAGE') =>
        v.PoseLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: '/models/pose_landmarker_lite.task', delegate: 'CPU' }, runningMode: mode, numPoses: 1 })
      const img = new Image()
      img.src = '/__probe/person.webp'
      await img.decode()
      // Grundbild 480×720 (Hochformat wie am Telefon), Rand in der Farbe der Bildecke.
      const W = 480
      const H = 720
      const base = document.createElement('canvas')
      base.width = W
      base.height = H
      const b = base.getContext('2d', { willReadFrequently: true })!
      b.drawImage(img, 0, 0, 1, 1, 0, 0, 1, 1)
      const [r0, g0, b0] = b.getImageData(0, 0, 1, 1).data
      const bg = `rgb(${r0}, ${g0}, ${b0})`
      b.fillStyle = bg
      b.fillRect(0, 0, W, H)
      const sw = img.naturalWidth * place.scale
      const sh = img.naturalHeight * place.scale
      b.drawImage(img, (W - sw) / 2, place.top * H, sw, sh)
      const imageLm = await make('IMAGE')
      const first = imageLm.detect(base).landmarks?.[0]
      if (!first) return { error: 'noPerson' as const }
      const pxPerM = (((first[29].y + first[30].y) / 2 - first[0].y) * H) / noseHeelM
      const frame = document.createElement('canvas')
      frame.width = W
      frame.height = H
      const f = frame.getContext('2d')!
      const mean = (lm: Lm | null, ids: number[]) => (lm ? ids.reduce((a, i) => a + lm[i].y, 0) / ids.length : null)
      const out: { id: string; ms: number; dispScale: number; sig: Signals }[] = []
      for (const sc of scenarios) {
        const videoLm = await make('VIDEO')
        const sig: Signals = { hip: { video: [], image: [] }, ankle: { video: [], image: [] }, foot: { video: [], image: [] } }
        const t0 = performance.now()
        for (let i = 0; i < sc.fileMs.length; i++) {
          f.fillStyle = bg
          f.fillRect(0, 0, W, H)
          f.drawImage(base, 0, -sc.heightM[i] * pxPerM)
          const rv = videoLm.detectForVideo(frame, 1000 + sc.fileMs[i]).landmarks?.[0] ?? null
          const ri = imageLm.detect(frame).landmarks?.[0] ?? null
          for (const [k, ids] of [['hip', [23, 24]], ['ankle', [27, 28]], ['foot', [29, 30, 31, 32]]] as const) {
            sig[k].video.push(mean(rv, [...ids]))
            sig[k].image.push(mean(ri, [...ids]))
          }
        }
        videoLm.close()
        out.push({ id: sc.id, ms: Math.round(performance.now() - t0), dispScale: pxPerM / H, sig })
      }
      imageLm.close()
      return { pxPerM, out }
    },
    { scenarios, place: PLACE, noseHeelM: NOSE_HEEL_M },
  )
  expect('error' in run ? run.error : null).toBeNull()
  if ('error' in run) return

  const report: Record<string, { fps: number; slowFactor: number; frames: number; ms: number } & Record<'hip' | 'ankle' | 'foot', SignalLag>> = {}
  for (const r of run.out) {
    const sc = scenarios.find((s) => s.id === r.id)!
    const lag = (k: 'hip' | 'ankle' | 'foot') => analyzeLag({ real: sc.real, scale: r.dispScale, video: r.sig[k].video, image: r.sig[k].image }, PROBE_PATH)
    report[r.id] = { fps: sc.fps, slowFactor: sc.slowFactor, frames: sc.real.length, ms: r.ms, hip: lag('hip'), ankle: lag('ankle'), foot: lag('foot') }
  }
  await testInfo.attach('glaettungsprobe.json', { body: JSON.stringify({ pxPerM: Math.round(run.pxPerM), path: PROBE_PATH, report }, null, 2), contentType: 'application/json' })
  const fmt = (f: { shiftMs: number; gain: number; residual: number } | null) => (f ? `${f.shiftMs} ms ×${f.gain} r${f.residual}` : '–')
  console.log(
    Object.entries(report)
      .flatMap(([id, r]) =>
        (['hip', 'ankle', 'foot'] as const).map(
          (k) =>
            `${id} ${k}: Video Absprung ${fmt(r[k].video.takeoff)}, Landung ${fmt(r[k].video.landing)}, Ruhe ${r[k].video.restSpread} | Einzelbild ${fmt(r[k].image.takeoff)}, ${fmt(r[k].image.landing)}, Ruhe ${r[k].image.restSpread}`,
        ),
      )
      .join('\n'),
  )

  // Die Probe trägt: Person in jedem Bild; die Hüfte folgt der Verschiebung in beiden Modi (Verstärkung,
  // Rest). Der Einzelbildmodus hat kein Gedächtnis: Seine Verschiebung ist die Unsicherheit des Verfahrens
  // (gemessen bis 16,5 ms); sie muss unter einem Bild bei 30 B/s bleiben. Die Verschiebung im Videomodus
  // ist die Messgröße und wird nicht gegen eine Grenze geprüft.
  for (const [id, r] of Object.entries(report)) {
    for (const k of ['hip', 'ankle', 'foot'] as const) {
      expect(r[k].video.found, `${id} ${k}`).toBe(1)
      expect(r[k].image.found, `${id} ${k}`).toBe(1)
      expect(r[k].video.takeoff, `${id} ${k} Video Absprung`).not.toBeNull()
      expect(r[k].video.landing, `${id} ${k} Video Landung`).not.toBeNull()
    }
    for (const mode of ['video', 'image'] as const) {
      for (const f of [r.hip[mode].takeoff!, r.hip[mode].landing!]) {
        expect(f.gain, `${id} Hüfte ${mode} Verstärkung`).toBeGreaterThan(0.8)
        expect(f.gain, `${id} Hüfte ${mode} Verstärkung`).toBeLessThan(1.25)
        expect(f.residual, `${id} Hüfte ${mode} Rest`).toBeLessThan(0.1)
      }
    }
    expect(Math.abs(r.hip.image.takeoff!.shiftMs), `${id} Hüfte Einzelbild Absprung`).toBeLessThan(1000 / 30)
    expect(Math.abs(r.hip.image.landing!.shiftMs), `${id} Hüfte Einzelbild Landung`).toBeLessThan(1000 / 30)
  }
})
