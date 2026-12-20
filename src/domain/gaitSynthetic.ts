/**
 * Künstlicher Läufer mit bekannter Wahrheit und das Fehlerband je Video
 * (docs/laufanalyse-app.md).
 *
 * HERKUNFT: übertragen aus `bewegungsanalyse/bewegung/synthetik.py`
 * (`kuenstlicher_laeufer`) und `pruefung.py` (`zufalls_laeufer`,
 * `pruefe_lauf`, `fehler_fuer_video`), Punkte im Format von MediaPipe Pose.
 *
 * Die Störungen entsprechen dem, was ein echtes Video mitbringt: Kamera zieht
 * mit und kippt, Rauschen auf jedem Punkt (Fußpunkte stärker), Phasenlage
 * zwischen den Bildern. Was das Modell NICHT prüfen kann: wie der Fuß kurz vor
 * dem Aufsatz wirklich bewegt wird – das steht hier so, wie es hineingeschrieben
 * wurde (deshalb je Durchlauf zufällig in breiten Bereichen). Die Fehler sind
 * eine UNTERGRENZE für ein echtes Video; der Fehler des Posenmodells selbst
 * gegenüber einem Markersystem kommt hinzu.
 *
 * Rein: kein React, kein Netz, kein Speicher. Zufall nur über eine Saat.
 */
import { analyzeGait, MP, MP_POINTS, type GaitErrorBand, type GaitPoint, type Side } from './gait'
import { mean, percentile } from './gaitSignals'

export interface RunnerParams {
  stepsPerMin: number
  /** Fußaufsatzwinkel (Altman & Davis), Grad; positiv = Ferse */
  strikeAngle: number
  trunkLean: number
  speed: number
  contactShare: number
  overstride: number
  approachVx: number
  approachVy: number
  approachRotation: number
  heelOffset: number
  duration: number
  frameRate: number
  phase: number
  direction: 1 | -1
  pxPerM: number
  image: [number, number]
  cameraFollows: boolean
  cameraTilt: number
  cameraTiltDrift: number
  cameraDriftY: number
  noisePx: number
  footNoiseFactor: number
  seed: number
}

export const RUNNER_DEFAULTS: RunnerParams = {
  stepsPerMin: 170,
  strikeAngle: 12,
  trunkLean: 6,
  speed: 3.4,
  contactShare: 0.68,
  overstride: 0.16,
  approachVx: 0.3,
  approachVy: -0.8,
  approachRotation: 20,
  heelOffset: 0,
  duration: 8,
  frameRate: 60,
  phase: 0,
  direction: 1,
  pxPerM: 420,
  image: [1920, 1080],
  cameraFollows: true,
  cameraTilt: 4.4,
  cameraTiltDrift: 0.5,
  cameraDriftY: 40,
  noisePx: 3,
  footNoiseFactor: 1.5,
  seed: 0,
}

export interface RunnerTruth {
  stepTime: number
  contactTime: number
  stepsPerMin: number
  contacts: { t: number; side: Side; strikeAngle: number }[]
}

export interface RunnerData {
  t: number[]
  frames: GaitPoint[][]
  truth: RunnerTruth
}

/** Zufallsquelle mit Saat (mulberry32) und Normalverteilung (Box-Muller). */
export function rng(seed: number) {
  let a = seed >>> 0
  const uniform = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let x = a
    x = Math.imul(x ^ (x >>> 15), x | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
  return {
    uniform: (lo = 0, hi = 1) => lo + (hi - lo) * uniform(),
    normal: () => {
      const u = Math.max(uniform(), 1e-12)
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * uniform())
    },
    int: () => Math.floor(uniform() * 2 ** 31),
  }
}

type V = [number, number]
const THIGH = 0.46
const SHANK = 0.46
const FOOT = 0.26
const ANKLE_IN_FOOT: V = [0.07, 0.08]

function rot(v: V, angleDeg: number): V {
  const w = (angleDeg * Math.PI) / 180
  const c = Math.cos(w)
  const s = Math.sin(w)
  return [c * v[0] - s * v[1], s * v[0] + c * v[1]]
}
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1]]
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1]]
const mul = (a: V, k: number): V => [a[0] * k, a[1] * k]

function hermite(s: number, p0: number, v0: number, p1: number, v1: number, d: number) {
  return (2 * s ** 3 - 3 * s ** 2 + 1) * p0 + (s ** 3 - 2 * s ** 2 + s) * d * v0 + (-2 * s ** 3 + 3 * s ** 2) * p1 + (s ** 3 - s ** 2) * d * v1
}

/** Fußlage (Ferse auf der Sohle, Fußwinkel) eines Beins über die Zeit. */
class FootPath {
  T: number
  period: number
  tc: number
  tHeelOff: number
  tFlat: number
  p: RunnerParams
  tIc0: number
  constructor(p: RunnerParams, tIc0: number) {
    this.p = p
    this.tIc0 = tIc0
    this.T = 60 / p.stepsPerMin
    this.period = 2 * this.T
    this.tc = p.contactShare * this.T
    this.tHeelOff = 0.55 * this.tc
    this.tFlat = 0.18 * this.tc
  }

  stance(k: number, tau: number): [V, number] {
    const a = this.p.strikeAngle
    const xIc = this.p.speed * (this.tIc0 + k * this.period) + this.p.overstride
    let phi: number
    if (tau < this.tFlat) phi = a * (1 - tau / this.tFlat) ** 2
    else if (tau < this.tHeelOff) phi = 0
    else phi = -55 * ((tau - this.tHeelOff) / (this.tc - this.tHeelOff)) ** 2
    const heelFlat: V = [xIc, 0]
    const toeFlat = add(heelFlat, [FOOT, 0])
    let heel = heelFlat
    // Vorfuß: Zehe ist Drehpunkt, Ferse senkt sich; Abdruck: Zehe ist Drehpunkt
    if ((tau < this.tFlat && a < 0) || tau >= this.tHeelOff) heel = sub(toeFlat, rot([FOOT, 0], phi))
    return [heel, phi]
  }

  at(t: number): [V, number] {
    const rel = t - this.tIc0
    const k = Math.floor(rel / this.period)
    const tau = rel - k * this.period
    if (tau < this.tc) return this.stance(k, tau)
    const d = this.period - this.tc
    const s = (tau - this.tc) / d
    const eps = 1e-4
    const [f0, phi0] = this.stance(k, this.tc)
    const [f0e] = this.stance(k, this.tc - eps)
    const v0 = mul(sub(f0, f0e), 1 / eps)
    const [f1, phi1] = this.stance(k + 1, 0)
    const f: V = [hermite(s, f0[0], v0[0], f1[0], this.p.approachVx, d), hermite(s, f0[1], v0[1], f1[1], this.p.approachVy, d) + 0.1 * Math.sin(Math.PI * s) ** 2]
    // Fußwinkel im Schwung ohne die Drehrate des Abdrucks fortzuschreiben
    return [f, hermite(s, phi0, 0, phi1, this.p.approachRotation, d)]
  }
}

function knee(hip: V, ankle: V): V {
  const dv = sub(ankle, hip)
  const d = Math.hypot(dv[0], dv[1])
  const u: V = [dv[0] / d, dv[1] / d]
  let fwd: V = [-u[1], u[0]]
  if (fwd[0] < 0) fwd = [-fwd[0], -fwd[1]]
  if (d >= THIGH + SHANK) return add(hip, mul(u, THIGH))
  const a = (THIGH ** 2 - SHANK ** 2 + d ** 2) / (2 * d)
  const h = Math.sqrt(Math.max(THIGH ** 2 - a ** 2, 0))
  return add(add(hip, mul(u, a)), mul(fwd, h))
}

/** Punkte in Weltkoordinaten (m, vorn/oben) zu einem Zeitpunkt. */
function world(p: RunnerParams, paths: Record<Side, FootPath>, tIc: Record<Side, number>, t: number): V[] {
  const T = 60 / p.stepsPerMin
  const tc = p.contactShare * T
  const P: V[] = Array.from({ length: MP_POINTS }, () => [0, 0] as V)
  const tMid = tIc.L + 0.5 * tc
  const hu: V = [p.speed * t, 0.97 - 0.025 * Math.cos((2 * Math.PI * (t - tMid)) / T)]
  P[MP.hip.L] = add(hu, [0.005, 0])
  P[MP.hip.R] = sub(hu, [0.005, 0])
  for (const s of ['L', 'R'] as Side[]) {
    const [sole, phi] = paths[s].at(t)
    P[MP.heel[s]] = add(sole, rot([0, p.heelOffset], phi))
    P[MP.toe[s]] = add(sole, rot([FOOT, 0], phi))
    P[MP.ankle[s]] = add(sole, rot(ANKLE_IN_FOOT, phi))
    P[MP.knee[s]] = knee(hu, P[MP.ankle[s]])
  }
  const neck = add(hu, rot([0, 0.52], -p.trunkLean))
  const nose = add(neck, rot([0.1, 0.14], -p.trunkLean))
  for (let j = 0; j <= 10; j++) P[j] = j === 0 ? nose : add(nose, [-0.04, 0.02])
  for (const [s, ph] of [['L', 0], ['R', Math.PI]] as const) {
    const sh = add(neck, [0, -0.03])
    const arm = 25 * Math.sin((2 * Math.PI * (t - tIc.L)) / (2 * T) + ph)
    const el = add(sh, rot([0, -0.28], arm))
    const wr = add(el, rot([0.24, 0], arm + 10))
    const o = s === 'L' ? 0 : 1
    P[11 + o] = sh
    P[13 + o] = el
    P[15 + o] = wr
    P[17 + o] = wr
    P[19 + o] = wr
    P[21 + o] = wr
  }
  return P
}

/** Künstlicher Läufer in Seitenansicht: Punktfolgen in Bildpixeln und die Wahrheit. */
export function syntheticRunner(params: Partial<RunnerParams> = {}): RunnerData {
  const p = { ...RUNNER_DEFAULTS, ...params }
  const r = rng(p.seed)
  const n = Math.floor(p.duration * p.frameRate)
  const T = 60 / p.stepsPerMin
  const tIc: Record<Side, number> = { L: 0.05, R: 0.05 + T }
  const paths = { L: new FootPath(p, tIc.L), R: new FootPath(p, tIc.R) }
  const footIdx = new Set<number>([MP.ankle.L, MP.ankle.R, MP.heel.L, MP.heel.R, MP.toe.L, MP.toe.R])
  const t: number[] = []
  const frames: GaitPoint[][] = []
  const [W, H] = p.image
  for (let i = 0; i < n; i++) {
    const ti = p.phase + i / p.frameRate
    t.push(ti)
    const P = world(p, paths, tIc, ti)
    const camX = p.cameraFollows ? p.speed * ti - 0.15 * Math.sin(2 * Math.PI * 0.3 * ti) : (p.speed * p.duration) / 2
    const tilt = p.cameraTilt + p.cameraTiltDrift * (ti - p.phase)
    frames.push(
      P.map((w, j) => {
        const rel = rot(sub(w, [camX, 0.9]), tilt)
        const sig = p.noisePx * (footIdx.has(j) ? p.footNoiseFactor : 1)
        return {
          x: W / 2 + p.direction * p.pxPerM * rel[0] + sig * r.normal(),
          y: H * 0.55 - p.pxPerM * rel[1] + p.cameraDriftY * (ti - p.phase) + sig * r.normal(),
          v: 0.9 + r.uniform(-0.05, 0.05),
        }
      }),
    )
  }
  // Wahrheit aus den rauschfreien Punkten
  const contacts: RunnerTruth['contacts'] = []
  const offset = (Math.atan2(p.heelOffset, FOOT) * 180) / Math.PI
  for (const s of ['L', 'R'] as Side[]) {
    for (let k = Math.ceil((t[0] - tIc[s]) / (2 * T)); ; k++) {
      const tt = tIc[s] + k * 2 * T
      if (tt > t[t.length - 1]) break
      if (tt < t[0]) continue
      const P = world(p, paths, tIc, tt)
      const f = sub(P[MP.toe[s]], P[MP.heel[s]])
      // Fußlinie flach zeigt um `offset` nach unten: Altman & Davis = Aufsatz − flach
      contacts.push({ t: tt, side: s, strikeAngle: (Math.atan2(f[1], f[0]) * 180) / Math.PI + offset })
    }
  }
  contacts.sort((a, b) => a.t - b.t)
  return { t, frames, truth: { stepTime: T, contactTime: p.contactShare * T, stepsPerMin: p.stepsPerMin, contacts } }
}

/** Zufällige Parameter in breiten Bereichen (wie pruefung.py `zufalls_laeufer`). */
export function randomRunner(r: ReturnType<typeof rng>, frameRate: number, noisePx: number, fixed: Partial<RunnerParams> = {}): RunnerParams {
  return {
    ...RUNNER_DEFAULTS,
    stepsPerMin: r.uniform(160, 190),
    strikeAngle: r.uniform(-10, 20),
    trunkLean: r.uniform(0, 12),
    speed: r.uniform(2.8, 4.5),
    contactShare: r.uniform(0.6, 0.8),
    overstride: r.uniform(0.05, 0.22),
    approachVx: r.uniform(-0.5, 1.0),
    approachVy: r.uniform(-1.2, -0.4),
    approachRotation: r.uniform(-60, 60),
    heelOffset: r.uniform(0, 0.015),
    phase: r.uniform(0, 1 / frameRate),
    cameraTilt: r.uniform(-6, 6),
    cameraTiltDrift: r.uniform(-1, 1),
    cameraDriftY: r.uniform(-80, 80),
    cameraFollows: r.uniform() < 0.5,
    direction: r.uniform() < 0.5 ? -1 : 1,
    frameRate,
    noisePx,
    seed: r.int(),
    ...fixed,
  }
}

export interface CheckResult {
  frameRate: number
  noisePx: number
  runs: number
  found: number
  expected: number
  noiseMeasuredRel: number
  strikeStep: number[]
  strikeMean: number[]
  contactMs: number[]
  contactMeanMs: number[]
  cadence: number[]
}

/**
 * Fehler der ganzen Kette am künstlichen Läufer (pruefung.py `pruefe_lauf`).
 * `onRun` meldet den Fortschritt; je Durchlauf wird einmal zurückgegeben, damit
 * die Oberfläche dazwischen zeichnen kann.
 */
export async function checkChain(frameRate: number, noisePx: number, runs: number, seed: number, onRun?: (done: number) => void | Promise<void>): Promise<CheckResult> {
  const r = rng(seed)
  const out: CheckResult = { frameRate, noisePx, runs, found: 0, expected: 0, noiseMeasuredRel: NaN, strikeStep: [], strikeMean: [], contactMs: [], contactMeanMs: [], cadence: [] }
  const noise: number[] = []
  for (let k = 0; k < runs; k++) {
    const p = randomRunner(r, frameRate, noisePx)
    const d = syntheticRunner(p)
    const e = analyzeGait(d.t, d.frames)
    await onRun?.(k + 1)
    if (!e.ok) continue
    const T = d.truth.stepTime
    out.expected += d.truth.contacts.length
    noise.push(e.noiseFootPx / e.legLengthPx)
    const pairs = e.steps
      .filter((s) => Number.isFinite(s.tContact))
      .map((s) => ({ s, w: d.truth.contacts.find((w) => w.side === s.side && Math.abs(w.t - s.tContact) < 0.4 * T) }))
      .filter((x): x is { s: (typeof e.steps)[number]; w: RunnerTruth['contacts'][number] } => x.w != null)
    out.found += pairs.length
    for (const { s, w } of pairs) {
      out.strikeStep.push(s.strikeAngle - w.strikeAngle)
      if (Number.isFinite(s.contactTime)) out.contactMs.push(1000 * (s.contactTime - d.truth.contactTime))
    }
    out.cadence.push(e.cadence.value - p.stepsPerMin)
    // Mittel eines Beins (wie im Bericht: nur das kameranahe Bein gewertet)
    const near = pairs.filter(({ s }) => s.side === e.nearSide)
    const sm = near.map(({ s, w }) => s.strikeAngle - w.strikeAngle).filter(Number.isFinite)
    if (sm.length) out.strikeMean.push(mean(sm))
    const cm = near.map(({ s }) => 1000 * (s.contactTime - d.truth.contactTime)).filter(Number.isFinite)
    if (cm.length) out.contactMeanMs.push(mean(cm))
  }
  out.noiseMeasuredRel = noise.length ? mean(noise) : NaN
  return out
}

const p95 = (x: number[]) => percentile(x.filter(Number.isFinite).map(Math.abs), 95)

/**
 * Fehlerband für ein echtes Video (pruefung.py `fehler_fuer_video`): dieselbe
 * Kette am künstlichen Läufer mit der Bildrate des Videos und dem im Video
 * gemessenen Rauschen der Fußpunkte (Anteil der Beinlänge). Das Rauschen der
 * Prüffigur wird so eingestellt, dass die Kette dort dasselbe Rauschen misst
 * wie im Video.
 */
export async function errorBandForVideo(
  frameRate: number,
  noiseRel: number,
  opts: { probeRuns?: number; runs?: number; seed?: number; onProgress?: (share: number) => void | Promise<void> } = {},
): Promise<GaitErrorBand> {
  const probeRuns = opts.probeRuns ?? 2
  const runs = opts.runs ?? 8
  const seed = opts.seed ?? 11
  const total = probeRuns + runs
  const probe = await checkChain(frameRate, 3, probeRuns, seed, (k) => opts.onProgress?.(k / total))
  const factor = probe.noiseMeasuredRel / 3
  const noisePx = Number.isFinite(factor) && factor > 0 && Number.isFinite(noiseRel) ? Math.min(Math.max(noiseRel / factor, 0.3), 25) : 3
  const res = await checkChain(frameRate, noisePx, runs, seed + 1, (k) => opts.onProgress?.((probeRuns + k) / total))
  return {
    frameRate,
    noisePx,
    runs,
    found: res.found,
    expected: res.expected,
    cadence95: p95(res.cadence),
    strikeStep95: p95(res.strikeStep),
    strikeMean95: p95(res.strikeMean),
    contactMean95Ms: p95(res.contactMeanMs),
  }
}
