import { expect, test } from '@playwright/test'
import { assessCapture, framing, heightBand, lumaStats, personBox, pitchDeg, rollDeg, type QPoint } from '../src/lib/camera/quality'
import { chooseConfig, createRateGate, isRealtime, shouldFallBackToCpu, torsoJitter, type BenchResult } from '../src/lib/camera/adaptive'
import { effectiveConfig, type CameraSettings } from '../src/lib/camera/settings'
import { summarizeNoise, type NoiseFrame } from '../src/lib/camera/noise'
import { analyzeLag, GRAVITY, jumpHeightM, probeFrames, PROBE_PATH } from '../src/lib/camera/lag'

/**
 * R12.5 Kameramodus, rein (ohne Server, ohne Kamera): Aufnahmequalität,
 * adaptive Leistung, Wahl der Konfiguration, Einstellungen, Ruhemessung.
 */

/** Stehende Figur, frontal: Kopf oben, Füße unten; `scale` = Körperhöhe im Bild, `cy` = Mitte. */
function standing(scale = 0.7, cy = 0.5, tilt = 0): QPoint[] {
  const p: QPoint[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: cy, visibility: 0.95 }))
  const at = (i: number, dx: number, fy: number) => {
    // fy: 0 = Kopf oben, 1 = Füße; Schieflage um die Mitte gedreht.
    const y = (fy - 0.5) * scale
    const x = dx * scale
    const r = (tilt * Math.PI) / 180
    p[i] = { x: 0.5 + x * Math.cos(r) + y * Math.sin(r), y: cy - x * Math.sin(r) + y * Math.cos(r), visibility: 0.95 }
  }
  for (const i of [0, 2, 5, 7, 8]) at(i, 0, 0.02)
  at(11, -0.12, 0.2)
  at(12, 0.12, 0.2)
  at(13, -0.15, 0.35)
  at(14, 0.15, 0.35)
  at(15, -0.16, 0.5)
  at(16, 0.16, 0.5)
  at(23, -0.08, 0.52)
  at(24, 0.08, 0.52)
  at(25, -0.08, 0.75)
  at(26, 0.08, 0.75)
  for (const i of [27, 29, 31]) at(i, -0.08, 0.98)
  for (const i of [28, 30, 32]) at(i, 0.08, 0.98)
  return p
}

/** RGBA-Bild w×h mit Helligkeit je Pixel aus einer Funktion. */
function image(w: number, h: number, level: (x: number, y: number) => number): number[] {
  const d: number[] = []
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = level((x + 0.5) / w, (y + 0.5) / h)
      d.push(v, v, v, 255)
    }
  return d
}

test.describe('Aufnahmequalität (rein)', () => {
  test('Helligkeit: Mittel wie der Licht-Haken, ausgefressene Pixel, Körper gegen Hintergrund', () => {
    const flat = lumaStats(image(32, 24, () => 100), 32, 24)
    expect(flat.mean).toBeCloseTo(100, 5)
    expect(flat.brightShare).toBe(0)
    expect(flat.person).toBeNull()
    // Heller Hintergrund (Fenster), dunkle Person in der Mitte.
    const box = { x0: 0.35, y0: 0.1, x1: 0.65, y1: 0.95 }
    const back = lumaStats(image(32, 24, (x, y) => (x >= box.x0 && x <= box.x1 && y >= box.y0 && y <= box.y1 ? 60 : 250)), 32, 24, box)
    expect(back.person).toBeCloseTo(60, 5)
    expect(back.background).toBeCloseTo(250, 5)
    expect(back.brightShare).toBeGreaterThan(0.5)
    const q = assessCapture({ luma: back, lm: standing(), aspect: 3 / 4 })
    expect(q.warnings[0]).toBe('backlight')
    // Gleichmäßig grell ohne Person-Kontrast: «zu hell», kein Gegenlicht.
    const over = assessCapture({ luma: lumaStats(image(32, 24, () => 252), 32, 24, box), lm: standing(), aspect: 3 / 4 })
    expect(over.warnings).toContain('over')
    expect(over.warnings).not.toContain('backlight')
  })

  test('Ausschnitt und Abstand: zu nah, passend, weit weg; Kopf abgeschnitten', () => {
    expect(framing(standing(0.7))!.distance).toBe('ok')
    expect(framing(standing(0.25))!.distance).toBe('far')
    expect(framing(standing(0.97))!.distance).toBe('near')
    // Kopf bei y ≈ 0 (Figur nach oben verschoben): abgeschnitten.
    const cut = framing(standing(0.9, 0.44))!
    expect(cut.cutTop).toBe(true)
    expect(cut.distance).toBe('near')
    expect(framing(null)).toBeNull()
    const box = personBox(standing(0.7))!
    expect(box.y0).toBeLessThan(0.17)
    expect(box.y1).toBeGreaterThan(0.83)
  })

  test('Schieflage aus Rumpfachse und Schulterlinie (nicht bei Vorlage, Seitenansicht, Liegen), Neigung aus Weltpunkten, Kamerahöhe aus der Bildmitte', () => {
    expect(rollDeg(standing(0.7, 0.5, 0), 1)).toBeCloseTo(0, 5)
    // Gedreht im Uhrzeigersinn (Bildkoordinaten): Schultern rechts der Hüften.
    expect(Math.abs(rollDeg(standing(0.7, 0.5, 15), 1)!)).toBeCloseTo(15, 3)
    expect(assessCapture({ luma: null, lm: standing(0.7, 0.5, 15), aspect: 1 }).warnings).toContain('tilted')
    expect(assessCapture({ luma: null, lm: standing(0.7, 0.5, 4), aspect: 1 }).warnings).not.toContain('tilted')
    // Haltung statt Telefon: Vorlage (Rumpf schräg, Schultern waagrecht), Seitenansicht, Liegen → keine Aussage.
    const lean = standing(0.7, 0.5, 0)
    for (const i of [0, 2, 5, 7, 8, 11, 12, 13, 14, 15, 16]) lean[i] = { ...lean[i], x: lean[i].x + 0.12 }
    expect(rollDeg(lean, 1)).toBeNull()
    expect(assessCapture({ luma: null, lm: lean, aspect: 1 }).warnings).not.toContain('tilted')
    const side = standing(0.7, 0.5, 15).map((q, i) => ([12, 14, 16, 24, 26, 28, 30, 32].includes(i) ? { ...q } : q))
    side[11] = { ...side[12], x: side[12].x + 0.01 }
    side[23] = { ...side[24], x: side[24].x + 0.01 }
    expect(rollDeg(side, 1)).toBeNull()
    expect(rollDeg(standing(0.7, 0.5, 90), 1)).toBeNull()
    // Echte Erkennung (Läufer in Vorlage, Dreivierteldrehung, 640 × 480) meldete vorher «schief» (23,7°).
    const runner = standing(0.7, 0.5, 0)
    runner[11] = { x: 0.58, y: 0.281, visibility: 1 }
    runner[12] = { x: 0.51, y: 0.228, visibility: 1 }
    runner[23] = { x: 0.51, y: 0.478, visibility: 1 }
    runner[24] = { x: 0.474, y: 0.466, visibility: 1 }
    expect(rollDeg(runner, 640 / 480)).toBeNull()
    // Querformat: x in Bildbreiten wird mit dem Seitenverhältnis gestreckt — aufrecht bleibt 0.
    expect(rollDeg(standing(0.7, 0.5, 0), 16 / 9)).toBeCloseTo(0, 5)
    // Welt: Schulter 0,5 m über der Hüfte, oben 0,2 m näher an der Kamera → Kamera schaut herab.
    const world = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0.9 }))
    world[11] = world[12] = { x: 0, y: -0.5, z: -0.2, visibility: 0.9 }
    const pitch = pitchDeg(world)!
    expect(pitch).toBeCloseTo((Math.atan2(0.2, 0.5) * 180) / Math.PI, 5)
    expect(pitch).toBeGreaterThan(0)
    // Bildmitte (y = 0,5) zwischen Schulter (0,29) und Hüfte (0,51) → Rumpf.
    expect(heightBand(standing(0.7, 0.5))).toBe('torso')
    // Person weit oben im Bild → Mitte liegt unter den Füßen: Telefon sehr tief.
    expect(heightBand(standing(0.4, 0.2))).toBe('belowFeet')
    expect(assessCapture({ luma: null, lm: standing(0.4, 0.2), aspect: 1 }).warnings).toContain('low')
    expect(heightBand(standing(0.4, 0.85))).toBe('aboveHead')
  })
})

test.describe('Adaptive Leistung (rein)', () => {
  const runGate = (cameraFps: number, procMs: number, seconds = 3) => {
    const gate = createRateGate()
    let done = 0
    const n = Math.round(cameraFps * seconds)
    for (let i = 0; i < n; i++) {
      if (gate.offer(1000 + (i * 1000) / cameraFps)) {
        gate.report(procMs)
        done++
      }
    }
    return { fps: done / seconds, state: gate.state() }
  }

  test('schnelles Gerät, 30-Bilder-Kamera: jedes Bild wird erkannt', () => {
    const r = runGate(30, 8)
    expect(r.fps).toBeGreaterThan(29)
    expect(r.state.loadSkips).toBe(0)
  })

  test('60-Bilder-Kamera: höchstens 30 Erkennungen/s', () => {
    const r = runGate(60, 8)
    expect(r.fps).toBeGreaterThan(29)
    expect(r.fps).toBeLessThan(31)
    expect(r.state.capSkips).toBeGreaterThan(80)
    expect(r.state.loadSkips).toBe(0)
  })

  test('überlasteter Hauptfaden: jedes zweite Bild, nie unter 15/s', () => {
    const r = runGate(30, 45)
    expect(r.fps).toBeGreaterThanOrEqual(14.5)
    expect(r.fps).toBeLessThan(16)
    expect(r.state.loadSkips).toBeGreaterThan(0)
    // Selbst bei 200 ms Rechenzeit bleibt die Untergrenze (die Erkennung hängt dann ohnehin hinterher).
    expect(runGate(30, 200).fps).toBeGreaterThanOrEqual(14.5)
  })

  test('GPU → CPU nach drei Fehlern in Folge, nie von der CPU weg', () => {
    expect(shouldFallBackToCpu(2, 'GPU')).toBe(false)
    expect(shouldFallBackToCpu(3, 'GPU')).toBe(true)
    expect(shouldFallBackToCpu(10, 'CPU')).toBe(false)
  })

  const res = (o: Partial<BenchResult> & Pick<BenchResult, 'model' | 'delegate'>): BenchResult => ({
    id: `${o.model}-${o.delegate}`,
    resolution: 480,
    width: 640,
    height: 480,
    frames: 75,
    inferenceFps: 30,
    cameraFps: 30,
    procMs: { median: 10, p95: 14, max: 20, mean: 10, n: 75 },
    loadMs: 300,
    poseShare: 1,
    jitter: 0.004,
    meanVisibility: 0.9,
    error: null,
    ...o,
  })
  const spread = (median: number, p95: number) => ({ median, p95, max: p95 + 5, mean: median, n: 75 })

  test('Wahl: lite bleibt, wenn full nicht messbar ruhiger ist; GPU nach p95', () => {
    const c = chooseConfig([
      res({ model: 'lite', delegate: 'GPU', procMs: spread(9, 12) }),
      res({ model: 'lite', delegate: 'CPU', procMs: spread(18, 24) }),
      res({ model: 'full', delegate: 'GPU', procMs: spread(14, 19), jitter: 0.0036 }),
      res({ model: 'full', delegate: 'CPU', procMs: spread(30, 40) }),
    ])
    expect(c).toMatchObject({ model: 'lite', delegate: 'GPU', resolution: 480 })
    expect(c.reasons).toEqual(['gpuFaster', 'fullNoGain'])
  })

  test('Wahl: full nur, wenn in Echtzeit und um mindestens 20 % ruhiger', () => {
    const better = chooseConfig([res({ model: 'lite', delegate: 'GPU' }), res({ model: 'full', delegate: 'GPU', procMs: spread(15, 20), jitter: 0.0028 })])
    expect(better.model).toBe('full')
    expect(better.reasons).toContain('fullBetter')
    // Ruhiger, aber zu langsam (p95 über 85 % von 33 ms).
    const slow = chooseConfig([res({ model: 'lite', delegate: 'GPU' }), res({ model: 'full', delegate: 'GPU', procMs: spread(25, 31), jitter: 0.002 })])
    expect(slow.model).toBe('lite')
    expect(slow.reasons).toContain('fullSlow')
    // Ohne Person (Testbild) kein Qualitätsvergleich → lite.
    const empty = chooseConfig([res({ model: 'lite', delegate: 'GPU', poseShare: 0, jitter: null }), res({ model: 'full', delegate: 'GPU', poseShare: 0, jitter: null })])
    expect(empty.model).toBe('lite')
    expect(empty.reasons).toContain('noPerson')
  })

  test('Wahl: CPU, wenn die GPU fehlt oder langsamer ist; 720 nur bei messbarem Gewinn', () => {
    const noGpu = chooseConfig([res({ model: 'lite', delegate: 'GPU', error: 'kein WebGL', procMs: null }), res({ model: 'lite', delegate: 'CPU', procMs: spread(15, 20) })])
    expect(noGpu).toMatchObject({ model: 'lite', delegate: 'CPU' })
    expect(noGpu.reasons).toContain('gpuFailed')
    const cpu = chooseConfig([res({ model: 'lite', delegate: 'GPU', procMs: spread(20, 30) }), res({ model: 'lite', delegate: 'CPU', procMs: spread(12, 16) })])
    expect(cpu.delegate).toBe('CPU')
    expect(cpu.reasons).toContain('cpuFaster')
    const hd = chooseConfig([res({ model: 'lite', delegate: 'GPU' }), { ...res({ model: 'lite', delegate: 'GPU', jitter: 0.003 }), id: 'hd', resolution: 720, width: 1280, height: 720 }])
    expect(hd.resolution).toBe(720)
    const hdSame = chooseConfig([res({ model: 'lite', delegate: 'GPU' }), { ...res({ model: 'lite', delegate: 'GPU', jitter: 0.0038 }), id: 'hd', resolution: 720, width: 1280, height: 720 }])
    expect(hdSame.resolution).toBe(480)
    expect(isRealtime(res({ model: 'lite', delegate: 'GPU', procMs: spread(10, 29) }))).toBe(false)
  })

  test('Unruhe: Median der Rumpfbewegung, Lücken ohne Person übersprungen', () => {
    const still = standing()
    const frames = Array.from({ length: 20 }, (_, i) => (i === 5 ? null : still.map((p, k) => ([11, 12, 23, 24].includes(k) ? { ...p, y: p.y + (i % 2 ? 0.002 : 0) } : p))))
    expect(torsoJitter(frames, 1)).toBeCloseTo(0.002, 6)
    expect(torsoJitter([still, still], 1)).toBeNull()
  })
})

test.describe('Einstellungen und Ruhemessung (rein)', () => {
  test('Kameraeinstellung: Standard lite/auto/640×480; Messung gilt nur für denselben Browser', () => {
    const base: CameraSettings = { facing: 'environment', tuning: null }
    expect(effectiveConfig(base, 'UA')).toEqual({ facing: 'environment', model: 'lite', delegate: 'auto', width: 640, height: 480, tuned: false })
    const tuned: CameraSettings = { facing: 'user', tuning: { model: 'full', delegate: 'GPU', resolution: 720, reasons: [], measuredAt: '2026-12-20T10:00:00Z', agent: 'UA', results: [] } }
    // GPU bleibt mit CPU-Rückfall.
    expect(effectiveConfig(tuned, 'UA')).toMatchObject({ model: 'full', delegate: 'auto', width: 1280, height: 720, tuned: true })
    expect(effectiveConfig(tuned, 'anderer Browser')).toMatchObject({ model: 'lite', delegate: 'auto', tuned: false })
    expect(effectiveConfig({ ...tuned, tuning: { ...tuned.tuning!, delegate: 'CPU' } }, 'UA').delegate).toBe('CPU')
  })

  test('Ruhemessung: Rauschen aus Bilddifferenzen, Glättungsverhältnis Video/Einzelbild', () => {
    // Pseudozufall, reproduzierbar.
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2
    const base = standing()
    const frames: NoiseFrame[] = []
    let smooth = base.map((p) => ({ ...p }))
    for (let i = 0; i < 120; i++) {
      const raw = base.map((p) => ({ ...p, x: p.x + rnd() * 0.004, y: p.y + rnd() * 0.004, z: -0.1 + rnd() * 0.01 }))
      // Videomodus: exponentiell geglättet (wie eine interne Glättung).
      smooth = smooth.map((p, k) => ({ ...raw[k], x: p.x * 0.8 + raw[k].x * 0.2, y: p.y * 0.8 + raw[k].y * 0.2 }))
      frames.push({ t: i * 33.3, aspect: 0.75, video: smooth, world: raw.map((p) => ({ x: p.x - 0.5, y: p.y - 0.5, z: 0, visibility: 0.9 })), image: raw })
    }
    const s = summarizeNoise(frames)
    expect(s.frames).toBe(120)
    expect(s.pairedFrames).toBe(120)
    expect(s.points).toHaveLength(33)
    // Gleichverteilt ±0,004 → σ = 0,004/√3 ≈ 0,0023 (y in Bildhöhen).
    expect(s.points[11].iy!).toBeGreaterThan(0.0016)
    expect(s.points[11].iy!).toBeLessThan(0.003)
    expect(s.points[11].wx).not.toBeNull()
    expect(s.smoothingRatio!).toBeLessThan(0.5)
    // Ohne Glättung: Verhältnis nahe 1.
    const same = summarizeNoise(frames.map((f) => ({ ...f, video: f.image! })))
    expect(same.smoothingRatio!).toBeCloseTo(1, 5)
    // Ohne Einzelbilder: Rauschen ja, Verhältnis nicht.
    const noImage = summarizeNoise(frames.map((f) => ({ ...f, image: null })))
    expect(noImage.videoNoise).toBeNull()
    expect(noImage.smoothingRatio).toBeNull()
    expect(noImage.points[11].y).not.toBeNull()
  })
})

test('Glättungsprobe: Prüfsignal (Wurfparabel, Zeitlupe) und Verschiebung mit freier Verstärkung', () => {
  const T = PROBE_PATH.flightS
  expect(jumpHeightM(PROBE_PATH.beforeS - 0.01)).toBe(0)
  expect(jumpHeightM(PROBE_PATH.beforeS + T + 0.01)).toBe(0)
  expect(jumpHeightM(PROBE_PATH.beforeS + T / 2)).toBeCloseTo((GRAVITY * T * T) / 8, 9)
  const rt = probeFrames({ id: 'a', fps: 30, slowFactor: 1 })
  const slow = probeFrames({ id: 'b', fps: 240, slowFactor: 8 })
  expect(rt.real.length).toBe(Math.round(1.9 * 30) + 1)
  expect(slow.real.length).toBe(Math.round(1.9 * 240) + 1)
  // Zeitlupe: Dateizeit = 8 × Echtzeit, also 30 B/s Dateizeit bei 240 B/s Echtzeit.
  expect(slow.fileMs[1] - slow.fileMs[0]).toBeCloseTo(1000 / 30, 9)
  expect(Math.max(...slow.heightM)).toBeCloseTo((GRAVITY * T * T) / 8, 3)

  // Videomodus: 20 ms später, 10 % zu groß; Einzelbild exakt, mit einem groben Ausreißer im Flug.
  const scale = 0.25
  const base = 0.6
  const y = (d: number, gain: number) => slow.real.map((t) => base - gain * scale * jumpHeightM(t - d))
  const image: (number | null)[] = y(0, 1)
  const spike = slow.real.findIndex((t) => t > PROBE_PATH.beforeS + 0.1)
  image[spike] = (image[spike] as number) + 0.05
  image[spike + 3] = null
  const r = analyzeLag({ real: slow.real, scale, video: y(0.02, 1.1), image })
  expect(r.peak).toBeCloseTo(scale * ((GRAVITY * T * T) / 8), 3)
  expect(r.video.takeoff!.shiftMs).toBeCloseTo(20, 0)
  expect(r.video.landing!.shiftMs).toBeCloseTo(20, 0)
  expect(r.video.takeoff!.gain).toBeCloseTo(1.1, 2)
  expect(r.image.takeoff!.shiftMs).toBeCloseTo(0, 0)
  expect(r.image.landing!.shiftMs).toBeCloseTo(0, 0)
  expect(r.image.takeoff!.residual).toBeLessThan(0.001)
  expect(r.image.found).toBeLessThan(1)
  expect(r.video.restSpread).toBe(0)
})
