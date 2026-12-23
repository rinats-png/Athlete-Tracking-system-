import { expect, test } from '@playwright/test'
import { chooseConfig, createRateGate, type BenchResult } from '../src/lib/camera/adaptive'
import { analyzeLag, jumpHeightM, probeFrames, PROBE_SCENARIOS } from '../src/lib/camera/lag'
import { createTelemetry } from '../src/lib/camera/telemetry'

/** Befunde K-1, K-2, K-3 und K-5 aus docs/sprint/KAMERA-RECHENWEGE.md. Sollwerte von Hand, ohne Kamera. */

/** Erkennungen je Sekunde und grösste Lücke; `jitterMs` schwankt gleichmässig, wie echte Zeitstempel. */
function gate(cameraFps: number, procMs: number, jitterMs = 0) {
  const g = createRateGate()
  const seconds = 20
  const hits: number[] = []
  let seed = 11
  for (let i = 0; i < cameraFps * seconds; i++) {
    seed = (seed * 48271) % 2147483647
    const t = (i * 1000) / cameraFps + (seed / 2147483647 - 0.5) * 2 * jitterMs
    if (g.offer(t)) {
      hits.push(t)
      g.report(procMs)
    }
  }
  return { fps: hits.length / seconds, gap: Math.max(...hits.slice(1).map((t, i) => t - hits[i])) }
}

test.describe('K-1 Takt der Erkennung', () => {
  test('nie mehr als 30 je Sekunde, auch bei Kameras zwischen 30 und 60', () => {
    for (const cam of [35, 40, 44, 48, 50, 60, 120]) expect(gate(cam, 10).fps, `${cam}`).toBeLessThanOrEqual(30.2)
    for (const cam of [35, 40, 44]) expect(gate(cam, 10).fps, `${cam}`).toBeGreaterThan(29)
  })

  test('nie unter 15 je Sekunde, wenn die Kamera so viele liefert', () => {
    for (const cam of [15, 20, 24, 25, 28, 30, 35, 40, 50, 60]) expect(gate(cam, 200).fps, `${cam}`).toBeGreaterThanOrEqual(14.9)
    // 44 Bilder/s: jedes dritte Bild sind 14,7; das ist der eine Rasterwert knapp darunter.
    expect(gate(44, 200).gap).toBeLessThan(70)
  })

  test('übliche Kameras bleiben, wie sie waren, auch mit schwankenden Zeitstempeln', () => {
    for (const jitter of [0, 3]) {
      expect(gate(24, 10, jitter).fps).toBeCloseTo(24, 0)
      expect(gate(30, 10, jitter).fps).toBeGreaterThan(29)
      expect(Math.abs(gate(60, 10, jitter).fps - 30)).toBeLessThan(1)
    }
    expect(gate(30, 200).fps).toBeCloseTo(15, 0)
  })
})

test('K-2 lange Verluste sind ein Teil der gezählten: die Lücke beim Start zählt nur als Zeit', () => {
  const seen = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 1 }))
  const run = (visible: (i: number) => boolean) => {
    const tm = createTelemetry({ points: ['shoulder'] } as never)
    tm.stage('counting', 0)
    for (let i = 0; i <= 100; i++) tm.frame({ t: i * 100, procMs: 10, landmarks: visible(i) ? seen : null, counting: true } as never)
    const s = tm.summary()
    return [s.trackingLosses, s.longTrackingLosses, Math.round(s.lostS * 10) / 10]
  }
  // Start 0–1,0 s ohne Person: kein Wechsel von sichtbar zu nicht sichtbar.
  expect(run((i) => i >= 10)).toEqual([0, 0, 1])
  // Dazu 0,1 s (kurz) und 0,5 s (lang).
  expect(run((i) => i >= 10 && i !== 30 && !(i >= 50 && i < 55))).toEqual([2, 1, 1.6])
  // Nie sichtbar: ebenso kein Verlust, aber 10 s ohne Gelenke.
  expect(run(() => false)).toEqual([0, 0, 10])
  // Am Ende noch offen: lang.
  expect(run((i) => i < 90)).toEqual([1, 1, 1])
})

test('K-3 720 gewinnt nur, wenn das Bild wirklich grösser war', () => {
  const res = (o: Partial<BenchResult>): BenchResult => ({
    id: 'a', model: 'lite', delegate: 'GPU', resolution: 480, width: 640, height: 480, frames: 75, inferenceFps: 30, cameraFps: 30,
    procMs: { median: 10, p95: 14, max: 20, mean: 10, n: 75 }, loadMs: 300, poseShare: 1, jitter: 0.01, meanVisibility: 0.9, error: null, ...o,
  })
  const pick = (hd: Partial<BenchResult>) => chooseConfig([res({}), res({ id: 'hd', resolution: 720, jitter: 0.007, ...hd })])
  expect(pick({ width: 640, height: 480 })).toMatchObject({ resolution: 480 })
  expect(pick({ width: 640, height: 480 }).reasons).not.toContain('hdBetter')
  expect(pick({ width: null, height: null }).resolution).toBe(480)
  expect(pick({ width: 1280, height: 720 })).toMatchObject({ resolution: 720 })
  expect(pick({ width: 720, height: 1280 }).resolution).toBe(720) // hochkant
})

test('K-5 Verzögerung ausserhalb des Suchbereichs ist kein Wert', () => {
  for (const s of PROBE_SCENARIOS) {
    const f = probeFrames(s)
    const lag = (ms: number) => {
      const y = f.real.map((t) => 0.6 - 0.2 * jumpHeightM(t - ms / 1000))
      return analyzeLag({ real: f.real, scale: 0.2, video: y, image: y }).video
    }
    for (const ms of [-150, 205, 250, 400]) expect([lag(ms).takeoff, lag(ms).landing], `${s.id} ${ms}`).toEqual([null, null])
    for (const ms of [-95, 0, 80, 195]) {
      expect(lag(ms).takeoff!.shiftMs, `${s.id} ${ms}`).toBeCloseTo(ms, 0)
      expect(lag(ms).landing!.shiftMs, `${s.id} ${ms}`).toBeCloseTo(ms, 0)
    }
  }
  // Ohne Bewegung im Bild gibt es keine Verzögerung.
  const f = probeFrames(PROBE_SCENARIOS[0])
  expect(analyzeLag({ real: f.real, scale: 0.2, video: f.real.map(() => 0.6), image: f.real.map(() => 0.6) }).video.takeoff).toBeNull()
})

test('K-5 mit Rauschen: ausserhalb des Suchbereichs bleibt es ohne Wert, innerhalb kommt er', () => {
  let seed = 7
  const u = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  const gauss = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u())
  // Streuung 0,2 % der Bildhöhe; fünf Aufnahmearten, je Absprung und Landung.
  const fits = (ms: number) =>
    PROBE_SCENARIOS.flatMap((s) => {
      const f = probeFrames(s)
      return Array.from({ length: 4 }, () => {
        const y = f.real.map((t) => 0.6 - 0.2 * jumpHeightM(t - ms / 1000) + 0.002 * gauss())
        const v = analyzeLag({ real: f.real, scale: 0.2, video: y, image: y }).video
        return [v.takeoff, v.landing]
      }).flat()
    })
  for (const ms of [250, 400]) expect(fits(ms).filter((x) => x != null), `${ms} ms`).toEqual([])
  for (const ms of [-60, 0, 80, 150]) {
    const got = fits(ms)
    expect(got.filter((x) => x == null), `${ms} ms`).toEqual([])
    for (const x of got) expect(Math.abs(x!.shiftMs - ms), `${ms} ms`).toBeLessThan(20)
  }
})
