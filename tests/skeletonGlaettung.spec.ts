import { expect, test } from '@playwright/test'
import { butterworthLowpass2, DEFAULT_FILTER, filtfilt, interpolateAt, LM, measureJointAngle, oneEuroStep, rms, toIso2, uniformRate, zeroPhaseFrames, zeroPhaseSeries, type OneEuroState, type SkeletonFrame } from '../src/domain/skeleton'
import { fillGaps, hampel, localPolynomial, smoothSeries } from '../src/domain/smoothing'
import { BODY_A, buildBody, cycle, gauss, NO_NOISE, PHONE_PORTRAIT, render, runPose, squatPose, STAND_TARGET, type Pose } from './skeletonSynth'

/**
 * R12.4 Glättung für die Dateianalyse: nullphasiger Butterworth
 * (`zeroPhase.ts`) gegen One-Euro (live, `filter.ts`) und den vorhandenen
 * Stand (`domain/smoothing.ts`: Hampel + lokales Polynom). Rein, ohne
 * Browser, synthetisch (Stufe 3).
 *
 * Signal: Bildlage des rechten Knies (Seitenansicht, feste Kamera) in
 * Rumpflängen. Rauschen σ = 0,03 Rumpflängen ist eine ANNAHME (wie in
 * tests/skeletonFilter.spec.ts), kein gemessenes Rauschen der Erkennung.
 * Der Kalman-/RTS-Glätter aus `barPath.ts` ist nicht exportiert und hier
 * nicht verglichen.
 */

const SIGMA = 0.03


function describeBasics() {
  test.describe('Butterworth nullphasig: Grundeigenschaften', () => {
    const c = butterworthLowpass2(6, 30)!

    test('Entwurf: Gleichanteil 1, an der Grenzfrequenz 1/√2 je Durchgang; ungültige Grenzfrequenz → null', () => {
      expect((c.b0 + c.b1 + c.b2) / (1 + c.a1 + c.a2)).toBeCloseTo(1, 12)
      const w = (2 * Math.PI * 6) / 30
      const re = (k: number) => Math.cos(k * w)
      const im = (k: number) => -Math.sin(k * w)
      const num = { re: c.b0 + c.b1 * re(1) + c.b2 * re(2), im: c.b1 * im(1) + c.b2 * im(2) }
      const den = { re: 1 + c.a1 * re(1) + c.a2 * re(2), im: c.a1 * im(1) + c.a2 * im(2) }
      expect(Math.hypot(num.re, num.im) / Math.hypot(den.re, den.im)).toBeCloseTo(Math.SQRT1_2, 9)
      expect(butterworthLowpass2(15, 30)).toBeNull()
      expect(butterworthLowpass2(0, 30)).toBeNull()
    })

    test('Konstante und Gerade bleiben unverändert (ungerade Randspiegelung)', () => {
      const k = filtfilt(Array(60).fill(3.25), c)
      expect(Math.max(...k.map((v) => Math.abs(v - 3.25)))).toBeLessThan(1e-12)
      const ramp = Array.from({ length: 60 }, (_, i) => 0.5 + 0.02 * i)
      const r = filtfilt(ramp, c)
      expect(Math.max(...r.map((v, i) => Math.abs(v - ramp[i])))).toBeLessThan(1e-4) // Einschwingen am Rand
    })

    test('1 Hz bleibt (Amplitude und Lage), 10 Hz wird stark gedämpft', () => {
      const n = 300
      const s1 = Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * 1 * i) / 30))
      const f1 = filtfilt(s1, c)
      const inner = (a: number[], b: number[]) => rms(a.slice(30, n - 30).map((v, i) => v - b[i + 30]))
      expect(inner(f1, s1)).toBeLessThan(0.002) // kein Phasenversatz, Amplitude ≈ 1
      const s10 = Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * 10 * i) / 30))
      const f10 = filtfilt(s10, c)
      expect(Math.max(...f10.slice(30, n - 30).map(Math.abs))).toBeLessThan(0.05)
    })

    test('Lücken: jeder Abschnitt für sich, Lücken bleiben Lücken', () => {
      const t = Array.from({ length: 90 }, (_, i) => i / 30)
      const y: (number | null)[] = t.map((s) => (s >= 1 && s < 1.5 ? null : Math.sin(2 * Math.PI * s)))
      const f = zeroPhaseSeries(t, y)
      expect(f.slice(30, 45).every((v) => v === null)).toBe(true)
      expect(f.filter((v) => v != null)).toHaveLength(75)
    })

    test('ganze Aufnahme: Kniewinkel (2D und Welt) näher an der Wahrheit, verdeckte Punkte bleiben unverändert', () => {
      const cam = { ...PHONE_PORTRAIT, viewDeg: 90 }
      const rnd = gauss(31)
      const noise = { image: 0.004, imageZ: 0.0085, world: 0.015, worldZ: 0.03, depthScale: 1 }
      const truth: SkeletonFrame[] = []
      const noisy: SkeletonFrame[] = []
      for (let i = 0; i < 240; i++) {
        const t = i / 30
        const P = buildBody(BODY_A, squatPose(cycle(t, 2)))
        truth.push(render(P, cam, t, NO_NOISE, gauss(1), {}, STAND_TARGET).frame)
        noisy.push(render(P, cam, t, noise, rnd, i >= 100 && i < 110 ? { [LM.leftWrist]: 0.1 } : {}, STAND_TARGET).frame)
      }
      const smooth = zeroPhaseFrames(noisy)
      expect(smooth).toHaveLength(240)
      expect(smooth[105].image[LM.leftWrist]).toEqual(noisy[105].image[LM.leftWrist])
      expect(smooth[105].depthEstimated).toBe(true)
      const err = (set: SkeletonFrame[], method: 'image2d' | 'world3d') =>
        rms(set.slice(30, 210).map((f, k) => measureJointAngle(f, 'knee', 'right', method)!.deg - measureJointAngle(truth[k + 30], 'knee', 'right', method)!.deg))
      const r2 = err(noisy, 'image2d')
      const s2 = err(smooth, 'image2d')
      const rw = err(noisy, 'world3d')
      const sw = err(smooth, 'world3d')
      console.log(`Kniewinkel RMS gegen Wahrheit (Grad), Kniebeuge seitlich: 2D roh ${r2.toFixed(2)} → ${s2.toFixed(2)}, Welt roh ${rw.toFixed(2)} → ${sw.toFixed(2)}`)
      expect(s2).toBeLessThan(0.7 * r2)
      expect(sw).toBeLessThan(0.7 * rw)
    })

    test('Abtastrate: gleichmäßig erkannt, ungleichmäßig abgelehnt; Interpolation mit Lückengrenze', () => {
      expect(uniformRate(Array.from({ length: 30 }, (_, i) => i / 30))).toBeCloseTo(30, 9)
      expect(uniformRate([0, 0.033, 0.07, 0.1, 0.15])).toBeNull()
      expect(interpolateAt([0, 1, 3], [0, 2, 6], [0.5, 1, 2], 1.5)).toEqual([1, 2, null])
      expect(interpolateAt([0, 1, 2], [0, null, 4], [1], 2.5)).toEqual([2])
    })
  })
}

// --- Vergleich ------------------------------------------------------------------------------

interface Series {
  t: number[]
  truth: number[]
  noisy: (number | null)[]
}

/** Knie-y (Bild, Rumpflängen, Seitenansicht) über die Zeit, mit Rauschen und optionalen Ausreißern. */
function kneeSeries(pose: (t: number) => Pose, opts: { fps?: number; seconds?: number; jitter?: number; outlierShare?: number; seed?: number } = {}): Series {
  const fps = opts.fps ?? 30
  const n = Math.round((opts.seconds ?? 8) * fps)
  const rnd = gauss(opts.seed ?? 21)
  const jr = gauss((opts.seed ?? 21) + 7)
  const cam = { ...PHONE_PORTRAIT, viewDeg: 90 }
  const t: number[] = []
  const truth: number[] = []
  const noisy: (number | null)[] = []
  let trunk = 0
  for (let i = 0; i < n; i++) {
    const ti = i / fps + (opts.jitter ? Math.max(-0.45, Math.min(0.45, opts.jitter * jr())) / fps : 0)
    const f = render(buildBody(BODY_A, pose(ti)), cam, ti, undefined, undefined, {}, STAND_TARGET).frame
    if (!trunk) {
      const sh = toIso2(f.image[LM.rightShoulder]!, f.aspect)
      const hp = toIso2(f.image[LM.rightHip]!, f.aspect)
      trunk = Math.hypot(sh.x - hp.x, sh.y - hp.y)
    }
    const y = f.image[LM.rightKnee]!.y / trunk
    t.push(ti)
    truth.push(y)
    const out = opts.outlierShare && (i * 7919) % Math.round(1 / opts.outlierShare) === 3
    noisy.push(y + SIGMA * rnd() + (out ? 0.5 : 0))
  }
  return { t, truth, noisy }
}

/** Ableitung über die echten Zeitpunkte (zentral). */
function deriv(t: number[], y: (number | null)[]): (number | null)[] {
  return y.map((_, i) => {
    const a = y[i - 1]
    const b = y[i + 1]
    if (i === 0 || i === y.length - 1 || a == null || b == null) return null
    return (b - a) / (t[i + 1] - t[i - 1])
  })
}

/**
 * Verzögerung in ms (+ = Ausgabe hinkt nach): die Verschiebung τ, bei der
 * y(t) am besten zur Wahrheit(t − τ) passt (kleinste quadratische
 * Abweichung, Raster 1 ms, ± 200 ms). Robuster als der Ort einzelner
 * Maxima, den das Restrauschen verschiebt.
 */
function lagMs(s: Series, y: (number | null)[]): number {
  const at = (x: number) => {
    let k = 0
    while (k + 1 < s.t.length - 1 && s.t[k + 1] <= x) k++
    const w = (x - s.t[k]) / (s.t[k + 1] - s.t[k])
    return s.truth[k] * (1 - w) + s.truth[k + 1] * w
  }
  const end = s.t[s.t.length - 1]
  let best = 0
  let bestE = Infinity
  for (let ms = -200; ms <= 200; ms++) {
    const tau = ms / 1000
    let e = 0
    s.t.forEach((ti, i) => {
      if (ti < 1 || ti > end - 1 || y[i] == null) return
      e += ((y[i] as number) - at(ti - tau)) ** 2
    })
    if (e < bestE) {
      bestE = e
      best = ms
    }
  }
  return best
}

interface Row {
  method: string
  use: string
  pos: number
  vel: number
  lagMs: number
}

function evaluate(s: Series, y: (number | null)[]): Omit<Row, 'method' | 'use'> {
  const inner = (i: number) => s.t[i] >= 1 && s.t[i] <= s.t[s.t.length - 1] - 1
  const pe: number[] = []
  const ve: number[] = []
  const dv = deriv(s.t, y)
  const dt = deriv(s.t, s.truth)
  s.t.forEach((_, i) => {
    if (!inner(i)) return
    if (y[i] != null) pe.push((y[i] as number) - s.truth[i])
    if (dv[i] != null && dt[i] != null) ve.push((dv[i] as number) - (dt[i] as number))
  })
  return { pos: rms(pe), vel: rms(ve), lagMs: lagMs(s, y) }
}

function oneEuro(s: Series): (number | null)[] {
  let st: OneEuroState | null = null
  return s.noisy.map((v, i) => {
    if (v == null) return null
    const r = oneEuroStep(st, s.t[i], v, DEFAULT_FILTER.limb, 1)
    st = r.state
    return r.value
  })
}

function methods(s: Series): Row[] {
  const rows: [string, string, (number | null)[]][] = [
    ['roh', '–', s.noisy],
    ['One-Euro (Glieder)', 'live, kausal', oneEuro(s)],
    ['Hampel + Polynom (smoothSeries)', 'live, +120 ms', smoothSeries(s.t, s.noisy)],
    ['lokales Polynom ± 0,12 s', 'Datei', localPolynomial(s.t, s.noisy, 0.12)],
    ['Butterworth 6 Hz nullphasig', 'Datei', zeroPhaseSeries(s.t, s.noisy, { cutoffHz: 6 })],
    ['Butterworth 4 Hz nullphasig', 'Datei', zeroPhaseSeries(s.t, s.noisy, { cutoffHz: 4 })],
    ['Hampel + Butterworth 6 Hz', 'Datei', zeroPhaseSeries(s.t, fillGaps(s.t, hampel(s.t, s.noisy, 0.12), 0.24), { cutoffHz: 6 })],
  ]
  return rows.map(([method, use, y]) => ({ method, use, ...evaluate(s, y) }))
}

const SCENARIOS: { name: string; series: () => Series }[] = [
  { name: 'Kniebeuge 2 s, 30 B/s', series: () => kneeSeries((t) => squatPose(cycle(t, 2))) },
  { name: 'Laufen 0,7 s, 30 B/s', series: () => kneeSeries((t) => runPose((360 * t) / 0.7)) },
  { name: 'Laufen 0,7 s, 60 B/s', series: () => kneeSeries((t) => runPose((360 * t) / 0.7), { fps: 60 }) },
  { name: 'Kniebeuge, Zeitstempel ± 30 %', series: () => kneeSeries((t) => squatPose(cycle(t, 2)), { jitter: 0.3 }) },
  { name: 'Kniebeuge, 2 % Ausreißer (+0,5 Tl)', series: () => kneeSeries((t) => squatPose(cycle(t, 2)), { outlierShare: 0.02 }) },
]

function describeComparison() {
  test.describe('Glättung: Vergleich (synthetisch)', () => {
    const results = SCENARIOS.map((sc) => ({ sc, rows: methods(sc.series()) }))
    const get = (name: string, method: string) => results.find((r) => r.sc.name === name)!.rows.find((r) => r.method === method)!

    test('Tabelle: Lagefehler, Geschwindigkeitsfehler, Verzögerung', () => {
      const f = (x: number, d = 4) => x.toFixed(d).replace('.', ',')
      const lines: string[] = []
      for (const { sc, rows } of results) {
        lines.push(`\n**${sc.name}** (Rauschen σ = 0,03 Tl, Annahme)\n`)
        lines.push('| Verfahren | Einsatz | Lage RMS (Tl) | Geschw. RMS (Tl/s) | Verzögerung (ms) |')
        lines.push('|---|---|---|---|---|')
        for (const r of rows) lines.push(`| ${r.method} | ${r.use} | ${f(r.pos)} | ${f(r.vel, 3)} | ${f(r.lagMs, 0)} |`)
      }
      console.log(lines.join('\n'))
      for (const { rows } of results) for (const r of rows) expect(Number.isFinite(r.pos) && Number.isFinite(r.vel)).toBe(true)
    })

    const CLEAN = ['Kniebeuge 2 s, 30 B/s', 'Laufen 0,7 s, 30 B/s', 'Laufen 0,7 s, 60 B/s', 'Kniebeuge, Zeitstempel ± 30 %']

    test('nullphasig: keine Verzögerung gegenüber roh (≤ 10 ms); One-Euro (live) hinkt nach', () => {
      for (const name of CLEAN) {
        const raw = get(name, 'roh').lagMs
        expect(Math.abs(get(name, 'Butterworth 6 Hz nullphasig').lagMs - raw)).toBeLessThanOrEqual(10)
        expect(get(name, 'One-Euro (Glieder)').lagMs).toBeGreaterThan(raw + 10)
      }
      expect(get('Kniebeuge 2 s, 30 B/s', 'One-Euro (Glieder)').lagMs).toBeGreaterThan(30)
    })

    test('Butterworth 6 Hz: kleinerer Lage- und Geschwindigkeitsfehler als roh; im Lauf auch als One-Euro', () => {
      for (const name of CLEAN) {
        expect(get(name, 'Butterworth 6 Hz nullphasig').pos).toBeLessThan(get(name, 'roh').pos)
        expect(get(name, 'Butterworth 6 Hz nullphasig').vel).toBeLessThan(get(name, 'roh').vel)
      }
      for (const name of ['Laufen 0,7 s, 30 B/s', 'Laufen 0,7 s, 60 B/s']) {
        const bw = get(name, 'Butterworth 6 Hz nullphasig')
        const oe = get(name, 'One-Euro (Glieder)')
        expect(bw.pos).toBeLessThan(oe.pos)
        expect(bw.vel).toBeLessThan(oe.vel)
      }
    })

    test('Grenzfrequenz hängt von der Bewegung ab: Kniebeuge besser mit 4 Hz, Laufen besser mit 6 Hz', () => {
      expect(get('Kniebeuge 2 s, 30 B/s', 'Butterworth 4 Hz nullphasig').pos).toBeLessThan(get('Kniebeuge 2 s, 30 B/s', 'Butterworth 6 Hz nullphasig').pos)
      expect(get('Laufen 0,7 s, 30 B/s', 'Butterworth 4 Hz nullphasig').pos).toBeGreaterThan(get('Laufen 0,7 s, 30 B/s', 'Butterworth 6 Hz nullphasig').pos)
    })

    test('Ausreißer: Butterworth allein verschmiert sie, mit Hampel davor nicht', () => {
      const name = 'Kniebeuge, 2 % Ausreißer (+0,5 Tl)'
      expect(get(name, 'Hampel + Butterworth 6 Hz').pos).toBeLessThan(0.7 * get(name, 'Butterworth 6 Hz nullphasig').pos)
    })
  })
}

describeBasics()
describeComparison()
