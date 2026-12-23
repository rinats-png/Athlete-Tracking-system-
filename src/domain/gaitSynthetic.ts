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
import { CYCLE_METRICS, gaitKinematics, kinematicsInput, stepTiming, type CycleMetric, type Kinematics } from './gaitKinematics'
import { analyzeFrontal } from './gaitFrontal'
import { halfDiff, KIN_SECTIONS, SECTION_METRICS, sectionSeries, type SectionMetric } from './gaitProfile'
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
  /**
   * Kamerawinkel um die Hochachse, Grad (R12.10): 0 = von der Seite (Kamera
   * links vom Läufer), +90 = von vorn, −90 = von hinten, dazwischen schräg.
   * Bildwaagerechte u = x·cos φ + z·sin φ (z = nach links des Läufers).
   */
  yaw: number
  /** Laufband: der Läufer bleibt am Ort, das Band zieht den Standfuß nach hinten; Kamera fest. */
  treadmill: boolean
  /** Beckenschiefstand in der Frontalebene, Amplitude (Grad), einmal je Doppelschritt; positiv = linke Hüfte höher. */
  pelvicDrop: number
  /** Armschwung um die Schulter, Amplitude (Grad). */
  armSwing: number
  /** Anteil Bilder, die fehlen (verloren beim Lesen oder ohne Person), zufällig. */
  dropShare: number
  /** Schwankung der Bildabstände: gleichverteilt ±jitter·Bildintervall (höchstens 0,45). */
  jitter: number
  /** Zeitlupe: Medienzeit = Echtzeit · slowFactor (1 = keine). */
  slowFactor: number
  /** Anteil Bilder, in denen die Beinpunkte beider Seiten unsicher sind (Sichtbarkeit 0,1 = fehlen). */
  lowVisShare: number
  /** Schrittzeit-Unterschied: Schritt nach links-Aufsatz um diesen Anteil länger (Seitenunterschied). */
  stepAsymmetry: number
  /** Rumpfneigung ändert sich um so viele Grad je Sekunde (Ermüdungsprüfung der Abschnitte). */
  trunkLeanDrift: number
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
  yaw: 0,
  treadmill: false,
  pelvicDrop: 0,
  armSwing: 25,
  dropShare: 0,
  jitter: 0,
  slowFactor: 1,
  lowVisShare: 0,
  stepAsymmetry: 0,
  trunkLeanDrift: 0,
}

export interface RunnerTruth {
  stepTime: number
  contactTime: number
  stepsPerMin: number
  contacts: { t: number; side: Side; strikeAngle: number }[]
  /** Zeitpunkte der Bilder in Echtzeit (ohne Zeitlupenstreckung). */
  tReal: number[]
  /** Dauer des Schritts nach einem Aufsatz dieser Seite bis zum Aufsatz der anderen, s. */
  stepAfter: Record<Side, number>
  /** Spanne des Beckenschiefstands in der Frontalebene (max − min), Grad. */
  pelvicRange: number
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
  const lean = p.trunkLean + p.trunkLeanDrift * t
  const neck = add(hu, rot([0, 0.52], -lean))
  const nose = add(neck, rot([0.1, 0.14], -lean))
  for (let j = 0; j <= 10; j++) P[j] = j === 0 ? nose : add(nose, [-0.04, 0.02])
  for (const [s, ph] of [['L', 0], ['R', Math.PI]] as const) {
    const sh = add(neck, [0, -0.03])
    const arm = p.armSwing * Math.sin((2 * Math.PI * (t - tIc.L)) / (2 * T) + ph)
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
  // Beckenschiefstand: die Hüftpunkte heben und senken sich gegeneinander
  // (nur in der Frontalebene sichtbar; von der Seite fast nicht)
  if (p.pelvicDrop !== 0) {
    const tilt = (p.pelvicDrop * Math.PI) / 180 * Math.sin((2 * Math.PI * (t - tIc.L)) / (2 * T))
    P[MP.hip.L] = add(P[MP.hip.L], [0, HIP_HALF * Math.sin(tilt)])
    P[MP.hip.R] = add(P[MP.hip.R], [0, -HIP_HALF * Math.sin(tilt)])
  }
  return P
}

/**
 * Seitlicher Abstand je Punkt (m, positiv = links des Läufers) für Ansichten
 * von vorn, hinten oder schräg. Gerundete Körpermaße eines Erwachsenen —
 * nur für die künstliche Prüfung, keine Referenz.
 */
const HIP_HALF = 0.09
function lateral(j: number): number {
  const side = (l: number, r: number, w: number) => (j === l ? w : j === r ? -w : null)
  return (
    side(MP.hip.L, MP.hip.R, HIP_HALF) ??
    side(MP.knee.L, MP.knee.R, 0.09) ??
    side(MP.ankle.L, MP.ankle.R, 0.08) ??
    side(MP.heel.L, MP.heel.R, 0.08) ??
    side(MP.toe.L, MP.toe.R, 0.09) ??
    side(11, 12, 0.19) ??
    side(13, 14, 0.21) ??
    side(15, 16, 0.2) ??
    side(17, 18, 0.2) ??
    side(19, 20, 0.2) ??
    side(21, 22, 0.2) ??
    side(1, 4, 0.03) ??
    side(2, 5, 0.035) ??
    side(3, 6, 0.04) ??
    side(7, 8, 0.075) ??
    side(9, 10, 0.025) ??
    0
  )
}

/**
 * Künstlicher Läufer: Punktfolgen in Bildpixeln und die Wahrheit. Ohne
 * Zusatzangaben von der Seite (wie bisher, Bild für Bild gleich); `yaw`
 * dreht die Kamera um den Läufer, `treadmill` hält ihn am Ort. `t` ist die
 * Medienzeit der Datei (bei Zeitlupe gestreckt), die Wahrheit in Echtzeit.
 */
export function syntheticRunner(params: Partial<RunnerParams> = {}): RunnerData {
  const p = { ...RUNNER_DEFAULTS, ...params }
  const r = rng(p.seed)
  // Eigene Zufallsquelle für Bildzeitpunkte und Ausfälle: das Rauschen der
  // Punkte bleibt so Bild für Bild dasselbe wie ohne diese Störungen.
  const r2 = rng((p.seed ^ 0x5bd1e995) >>> 0)
  const n = Math.floor(p.duration * p.frameRate)
  const T = 60 / p.stepsPerMin
  const tIc: Record<Side, number> = { L: 0.05, R: 0.05 + T * (1 + p.stepAsymmetry) }
  const paths = { L: new FootPath(p, tIc.L), R: new FootPath(p, tIc.R) }
  const footIdx = new Set<number>([MP.ankle.L, MP.ankle.R, MP.heel.L, MP.heel.R, MP.toe.L, MP.toe.R])
  const legIdx = new Set<number>((['L', 'R'] as Side[]).flatMap((s) => [MP.hip[s], MP.knee[s], MP.ankle[s], MP.heel[s], MP.toe[s]]))
  const cy = Math.cos((p.yaw * Math.PI) / 180)
  const sy = Math.sin((p.yaw * Math.PI) / 180)
  const jitter = Math.min(Math.max(p.jitter, 0), 0.45)
  const t: number[] = []
  const tReal: number[] = []
  const frames: GaitPoint[][] = []
  const [W, H] = p.image
  for (let i = 0; i < n; i++) {
    let ti = p.phase + i / p.frameRate
    if (jitter > 0) ti += (jitter / p.frameRate) * r2.uniform(-1, 1)
    if (p.dropShare > 0 && r2.uniform() < p.dropShare) continue
    const lowVis = p.lowVisShare > 0 && r2.uniform() < p.lowVisShare
    t.push(ti * p.slowFactor)
    tReal.push(ti)
    const P = world(p, paths, tIc, ti)
    const camX = p.treadmill ? p.speed * ti : p.cameraFollows ? p.speed * ti - 0.15 * Math.sin(2 * Math.PI * 0.3 * ti) : (p.speed * p.duration) / 2
    const tilt = p.cameraTilt + p.cameraTiltDrift * (ti - p.phase)
    frames.push(
      P.map((w, j) => {
        const rel = rot([(w[0] - camX) * cy + lateral(j) * sy, w[1] - 0.9], tilt)
        const sig = p.noisePx * (footIdx.has(j) ? p.footNoiseFactor : 1)
        const pt = {
          x: W / 2 + p.direction * p.pxPerM * rel[0] + sig * r.normal(),
          y: H * 0.55 - p.pxPerM * rel[1] + p.cameraDriftY * (ti - p.phase) + sig * r.normal(),
          v: 0.9 + r.uniform(-0.05, 0.05),
        }
        if (lowVis && legIdx.has(j)) pt.v = 0.1
        // von hinten ist das Gesicht nicht zu sehen (Punkte 0–10)
        if (p.yaw < -45 && j <= 10) pt.v = 0.2
        return pt
      }),
    )
  }
  // Wahrheit aus den rauschfreien Punkten, in Echtzeit
  const contacts: RunnerTruth['contacts'] = []
  const offset = (Math.atan2(p.heelOffset, FOOT) * 180) / Math.PI
  const t0 = tReal[0] ?? 0
  const t1 = tReal[tReal.length - 1] ?? 0
  for (const s of ['L', 'R'] as Side[]) {
    for (let k = Math.ceil((t0 - tIc[s]) / (2 * T)); ; k++) {
      const tt = tIc[s] + k * 2 * T
      if (tt > t1) break
      if (tt < t0) continue
      const P = world(p, paths, tIc, tt)
      const f = sub(P[MP.toe[s]], P[MP.heel[s]])
      // Fußlinie flach zeigt um `offset` nach unten: Altman & Davis = Aufsatz − flach
      contacts.push({ t: tt, side: s, strikeAngle: (Math.atan2(f[1], f[0]) * 180) / Math.PI + offset })
    }
  }
  contacts.sort((a, b) => a.t - b.t)
  const pelvicRange = (2 * Math.atan(Math.sin((p.pelvicDrop * Math.PI) / 180)) * 180) / Math.PI
  return {
    t,
    frames,
    truth: {
      stepTime: T,
      contactTime: p.contactShare * T,
      stepsPerMin: p.stepsPerMin,
      contacts,
      tReal,
      stepAfter: { L: T * (1 + p.stepAsymmetry), R: T * (1 - p.stepAsymmetry) },
      pelvicRange,
    },
  }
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
  /** Kinematik: Mittel des kameranahen Beins minus Wahrheit, je Durchlauf (R12.10) */
  kin: Record<CycleMetric, number[]>
  /** Seitenunterschied der Schrittzeit minus Wahrheit, Prozentpunkte */
  stepAsym: number[]
  /** gemessene Streuung der Schrittzeit bei streng gleichmäßigem Läufer, ms */
  stepSdMs: number[]
  /** Abdruck in % des Zyklus minus Wahrheit */
  toeOffPct: number[]
  /** Unterschied zweite − erste Hälfte minus Wahrheit, je Abschnitt-Kennzahl */
  section: Record<SectionMetric, number[]>
}

/**
 * Wahre Kinematik eines künstlichen Läufers: derselbe Läufer ohne Rauschen,
 * ohne Kippen und Wandern der Kamera, ohne Bildausfälle, ausgewertet an den
 * wahren Aufsätzen und Abdrücken. Was die Messung davon abweicht, ist der
 * Fehler der Kette (Untergrenze, wie beim übrigen Fehlerband).
 */
export function truthKinematics(p: RunnerParams): Kinematics {
  const twin = syntheticRunner({ ...p, noisePx: 0, cameraTilt: 0, cameraTiltDrift: 0, cameraDriftY: 0, dropShare: 0, jitter: 0, lowVisShare: 0, slowFactor: 1 })
  const steps = twin.truth.contacts.map((c) => ({ side: c.side, tContact: c.t, tToeOff: c.t + twin.truth.contactTime, groundAngle: 0, visibility: 1 }))
  return gaitKinematics(twin.truth.tReal, twin.frames, { direction: p.direction, stepTime: twin.truth.stepTime, legLengthPx: 0.92 * p.pxPerM, nearSide: 'L', steps })
}

/**
 * Fehler der ganzen Kette am künstlichen Läufer (pruefung.py `pruefe_lauf`).
 * `onRun` meldet den Fortschritt; je Durchlauf wird einmal zurückgegeben (mit
 * Kinematik dreimal, mit derselben Zahl), damit die Oberfläche dazwischen
 * zeichnen und auf Eingaben reagieren kann.
 */
export async function checkChain(
  frameRate: number,
  noisePx: number,
  runs: number,
  seed: number,
  onRun?: (done: number) => void | Promise<void>,
  /** Störungen des Videos, die die Prüffigur mitbekommt (Ausfälle, Schwankung, unsichere Beine). */
  conditions: VideoConditions = {},
  /** auch die Kinematik prüfen (R12.10); kostet etwa die doppelte Rechenzeit */
  withKinematics = false,
): Promise<CheckResult> {
  const r = rng(seed)
  const out: CheckResult = {
    frameRate,
    noisePx,
    runs,
    found: 0,
    expected: 0,
    noiseMeasuredRel: NaN,
    strikeStep: [],
    strikeMean: [],
    contactMs: [],
    contactMeanMs: [],
    cadence: [],
    kin: Object.fromEntries(CYCLE_METRICS.map((m) => [m, []])) as unknown as Record<CycleMetric, number[]>,
    stepAsym: [],
    stepSdMs: [],
    toeOffPct: [],
    section: Object.fromEntries(SECTION_METRICS.map((m) => [m, []])) as unknown as Record<SectionMetric, number[]>,
  }
  const noise: number[] = []
  for (let k = 0; k < runs; k++) {
    const done = k + 1
    const p = randomRunner(r, frameRate, noisePx, conditions)
    const d = syntheticRunner(p)
    const e = analyzeGait(d.t, d.frames)
    await onRun?.(done)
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
    if (withKinematics) {
      // Kinematik (R12.10): Messung an den erkannten Ereignissen gegen die Wahrheit.
      // Vor jedem der beiden Teile einmal zurückgeben (R12.16): zusammen kosten sie
      // so viel wie die Messkette selbst, und in einem Stück hielt ein Durchlauf bei
      // 240 B/s den Hauptfaden bei 4× gedrosselter CPU rund 2,7 s fest. Das Ergebnis
      // ändert sich nicht (gleiche Rechnung, gleiche Zufallsfolge).
      await onRun?.(done)
      const k = gaitKinematics(d.t, d.frames, kinematicsInput(e))
      await onRun?.(done)
      const truth = truthKinematics(p)
      const tSide = e.nearSide === 'L' ? truth.near : truth.far
      for (const m of CYCLE_METRICS) {
        const err = k.near.summary[m].mean - tSide.summary[m].mean
        if (Number.isFinite(err)) out.kin[m].push(err)
      }
      const to = k.near.toeOffPct.mean - tSide.toeOffPct.mean
      if (Number.isFinite(to)) out.toeOffPct.push(to)
      const st = stepTiming(e.steps, e.stepTime)
      const asymTrue = (100 * (d.truth.stepAfter.L - d.truth.stepAfter.R)) / d.truth.stepTime
      if (Number.isFinite(st.asymmetryPct)) out.stepAsym.push(st.asymmetryPct - asymTrue)
      if (Number.isFinite(st.sdMs) && p.stepAsymmetry === 0) out.stepSdMs.push(st.sdMs)
      // Abschnitte: gemessener Unterschied der Hälften minus wahrer (Wahrheit:
      // Zwilling an derselben Mitte; Frequenz und Kontaktzeit ändern sich nicht)
      const ss = sectionSeries(e, k, true)
      if (ss) {
        const tTrue = (m: (typeof KIN_SECTIONS)[number]) => halfDiff(tSide.cycles.map((c) => ({ t: (c.t0 + c.t1) / 2, v: c[m] })), ss.mid)
        for (const m of SECTION_METRICS) {
          const meas = halfDiff(ss.series[m], ss.mid)
          const truthDiff = m === 'cadence' || m === 'contactTime' ? 0 : tTrue(m)
          if (Number.isFinite(meas) && Number.isFinite(truthDiff)) out.section[m].push(meas - truthDiff)
        }
      }
    }
  }
  out.noiseMeasuredRel = noise.length ? mean(noise) : NaN
  return out
}

/**
 * Was ein echtes Video an Störungen mitbringt und die Prüffigur nachbildet
 * (R11.9 O2): fehlende Bilder (beim Lesen verloren oder ohne Person),
 * schwankende Bildabstände und Bilder mit unsicheren Beinpunkten. Unsichere
 * Bilder werden als fehlende Beinpunkte nachgebildet (Festlegung: sie tragen
 * keine verlässliche Information) — das ist eher strenger als die Wirklichkeit.
 */
export type VideoConditions = Partial<Pick<RunnerParams, 'dropShare' | 'jitter' | 'lowVisShare'>>

const p95 = (x: number[]) => percentile(x.filter(Number.isFinite).map(Math.abs), 95)

/**
 * Obere Schranke für den Fehler EINES weiteren Durchlaufs aus den Fehlern von
 * n Durchläufen (je Durchlauf ein Wert: Mittel, Frequenz, Winkel …).
 *
 * Das 95. Perzentil von wenigen Werten ist zu eng: Bei austauschbaren Werten
 * liegt ein neuer Wert mit Wahrscheinlichkeit k/(n+1) unter dem k-t kleinsten
 * (Rangargument, ohne Annahme über die Verteilung). Das interpolierte
 * Perzentil aus 8 Werten liegt zwischen dem 7. und 8. — im Mittel deckt es
 * also nur etwa 85 % ab, nicht 95 %. Hier: k = ⌈0,95 · (n + 1)⌉, höchstens n.
 * Ab 19 Durchläufen deckt die Schranke mindestens 95 % ab; mit weniger ist es
 * der größte Wert und deckt n/(n+1) ab ({@link boundCoverage}).
 * Für Werte je SCHRITT (viele je Durchlauf) bleibt das Perzentil (`p95`).
 */
export function bound95(x: number[]): number {
  const a = x.filter(Number.isFinite).map(Math.abs).sort((u, v) => u - v)
  const n = a.length
  if (!n) return NaN
  return a[Math.min(Math.ceil(0.95 * (n + 1)), n) - 1]
}

/** Anteil, den {@link bound95} bei n Durchläufen abdeckt: k/(n+1). */
export const boundCoverage = (n: number): number => (n > 0 ? Math.min(Math.ceil(0.95 * (n + 1)), n) / (n + 1) : NaN)

/**
 * Durchläufe für das Band im Bildschirm: 24 (k = 24, deckt 24/25 = 96 % ab).
 * Die Vorgabe der Funktionen bleibt 8 (Prüffälle, Rechenzeit); die App gibt
 * diese Zahl ausdrücklich mit.
 */
export const BAND_RUNS = 24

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
  opts: { probeRuns?: number; runs?: number; seed?: number; onProgress?: (share: number) => void | Promise<void>; conditions?: VideoConditions; kinematics?: boolean } = {},
): Promise<GaitErrorBand> {
  const probeRuns = opts.probeRuns ?? 2
  const runs = opts.runs ?? 8
  const seed = opts.seed ?? 11
  const total = probeRuns + runs
  const conditions = cleanConditions(opts.conditions)
  const probe = await checkChain(frameRate, 3, probeRuns, seed, (k) => opts.onProgress?.(k / total), conditions)
  const noisePx = bandNoisePx(probe.noiseMeasuredRel / 3, noiseRel, opts.conditions)
  if (!Number.isFinite(noisePx)) {
    await opts.onProgress?.(1)
    const none = <K extends string>(keys: readonly K[]) => Object.fromEntries(keys.map((k) => [k, NaN])) as Record<K, number>
    return {
      frameRate,
      noisePx,
      runs,
      found: 0,
      expected: 0,
      cadence95: NaN,
      strikeStep95: NaN,
      strikeMean95: NaN,
      contactMean95Ms: NaN,
      conditions,
      ...(opts.kinematics
        ? { kin: none(CYCLE_METRICS), kinRuns: 0, stepAsym95: NaN, stepSd95Ms: NaN, toeOff95Pct: NaN, section95: none(SECTION_METRICS) }
        : {}),
    }
  }
  const res = await checkChain(frameRate, noisePx, runs, seed + 1, (k) => opts.onProgress?.((probeRuns + k) / total), conditions, opts.kinematics ?? false)
  return {
    frameRate,
    noisePx,
    runs,
    found: res.found,
    expected: res.expected,
    cadence95: bound95(res.cadence),
    strikeStep95: p95(res.strikeStep),
    strikeMean95: bound95(res.strikeMean),
    contactMean95Ms: bound95(res.contactMeanMs),
    conditions,
    ...(opts.kinematics
      ? {
          kin: Object.fromEntries(CYCLE_METRICS.map((m) => [m, bound95(res.kin[m])])) as Record<CycleMetric, number>,
          kinRuns: Math.min(...CYCLE_METRICS.map((m) => res.kin[m].length)),
          stepAsym95: bound95(res.stepAsym),
          stepSd95Ms: bound95(res.stepSdMs),
          toeOff95Pct: bound95(res.toeOffPct),
          section95: Object.fromEntries(SECTION_METRICS.map((m) => [m, bound95(res.section[m])])),
        }
      : {}),
  }
}

/**
 * Nachgebildeter Bereich: mehr Rauschen oder mehr Störungen bildet der künstliche
 * Läufer nicht ab. Bildausfall bis zur Hälfte: vorsichtige eigene Setzung, seit der
 * Anteil auch darüber richtig gemessen wird (Seite wie vorn).
 */
const MAX_NOISE_PX = 25
const MAX_CONDITIONS: Required<VideoConditions> = { dropShare: 0.5, jitter: 0.45, lowVisShare: 0.6 }

/** Nur sinnvolle Werte nachbilden; das Feld `conditions` hält die gekappten Werte. */
function cleanConditions(c: VideoConditions = {}): Required<VideoConditions> {
  const clip = (v: number | undefined, hi: number) => (v != null && Number.isFinite(v) ? Math.min(Math.max(v, 0), hi) : 0)
  return { dropShare: clip(c.dropShare, MAX_CONDITIONS.dropShare), jitter: clip(c.jitter, MAX_CONDITIONS.jitter), lowVisShare: clip(c.lowVisShare, MAX_CONDITIONS.lowVisShare) }
}

/**
 * Rauschen der Prüffigur in px; NaN = kein Band. Außerhalb des nachgebildeten
 * Bereichs (über 25 px) oder ohne Rauschwert gibt es kein Band, also keinen
 * Wert. 25 px ist eine eigene Setzung. Nie ersatzweise mit 25 oder 3 px
 * rechnen: das Band würde zu schmal. Dasselbe, wenn die gemessenen Störungen
 * über den Grenzen der Nachbildung liegen. Die Untergrenze 0,3 px macht das
 * Band breiter und bleibt.
 */
function bandNoisePx(factor: number, noiseRel: number, measured: VideoConditions = {}): number {
  if (!Number.isFinite(factor) || factor <= 0 || !Number.isFinite(noiseRel) || noiseRel / factor > MAX_NOISE_PX) return NaN
  if ((Object.keys(MAX_CONDITIONS) as (keyof VideoConditions)[]).some((k) => (measured[k] ?? 0) > MAX_CONDITIONS[k]!)) return NaN
  return Math.max(noiseRel / factor, 0.3)
}

// ---------------------------------------------------------------------------
// Fehlerband für Videos von vorn oder hinten (R12.10)
// ---------------------------------------------------------------------------

export interface FrontalErrorBand {
  frameRate: number
  noisePx: number
  runs: number
  /** Durchläufe, in denen die Kette ein Ergebnis lieferte */
  found: number
  /** 95 % der Abweichung je Durchlauf: Schritte/min, Prozentpunkte, ms, Grad */
  cadence95: number
  stepAsym95: number
  stepSd95Ms: number
  pelvic95: number
  conditions: Required<VideoConditions>
}

/** Zufälliger Läufer von vorn oder hinten: Drehung 65–90° aus der Seitenansicht, Beckenschiefstand 0–6°. */
export function randomFrontalRunner(r: ReturnType<typeof rng>, frameRate: number, noisePx: number, fixed: Partial<RunnerParams> = {}): RunnerParams {
  const base = randomRunner(r, frameRate, noisePx)
  const sign = r.uniform() < 0.5 ? -1 : 1
  return { ...base, yaw: sign * r.uniform(65, 90), pelvicDrop: r.uniform(0, 6), treadmill: true, ...fixed }
}

/**
 * Wie {@link errorBandForVideo}, für die Kette von vorn oder hinten
 * (`analyzeFrontal`): Probe-Läufe stellen das Rauschen der Prüffigur auf das im
 * Video gemessene Rauschen der Knöchelhöhe ein, dann Fehler je Durchlauf.
 * Die Prüffigur wird parallel projiziert: dass ein Läufer im Freien auf die
 * Kamera zu größer wird, bildet sie nicht nach (Untergrenze).
 */
export async function errorBandFrontal(
  frameRate: number,
  noiseRel: number,
  opts: { probeRuns?: number; runs?: number; seed?: number; onProgress?: (share: number) => void | Promise<void>; conditions?: VideoConditions } = {},
): Promise<FrontalErrorBand> {
  const probeRuns = opts.probeRuns ?? 2
  const runs = opts.runs ?? 8
  const seed = opts.seed ?? 13
  const total = probeRuns + runs
  const conditions = cleanConditions(opts.conditions)
  const run = async (noisePx: number, n: number, s: number, done0: number) => {
    const r = rng(s)
    const res = { noise: [] as number[], cadence: [] as number[], asym: [] as number[], sd: [] as number[], pelvic: [] as number[], found: 0 }
    for (let k = 0; k < n; k++) {
      const p = randomFrontalRunner(r, frameRate, noisePx, conditions)
      const d = syntheticRunner(p)
      const f = analyzeFrontal(d.t, d.frames)
      await opts.onProgress?.((done0 + k + 1) / total)
      if (!f.ok) continue
      res.found++
      res.noise.push(f.noiseRel)
      res.cadence.push(f.cadence.value - p.stepsPerMin)
      if (Number.isFinite(f.timing.asymmetryPct)) res.asym.push(f.timing.asymmetryPct)
      if (Number.isFinite(f.timing.sdMs)) res.sd.push(f.timing.sdMs)
      if (Number.isFinite(f.pelvicRange.value)) res.pelvic.push(f.pelvicRange.value - d.truth.pelvicRange)
    }
    return res
  }
  const probe = await run(3, probeRuns, seed, 0)
  const noisePx = bandNoisePx(mean(probe.noise) / 3, noiseRel, opts.conditions)
  if (!Number.isFinite(noisePx)) {
    await opts.onProgress?.(1)
    return { frameRate, noisePx, runs, found: 0, cadence95: NaN, stepAsym95: NaN, stepSd95Ms: NaN, pelvic95: NaN, conditions }
  }
  const res = await run(noisePx, runs, seed + 1, probeRuns)
  return {
    frameRate,
    noisePx,
    runs,
    found: res.found,
    cadence95: bound95(res.cadence),
    stepAsym95: bound95(res.asym),
    stepSd95Ms: bound95(res.sd),
    pelvic95: bound95(res.pelvic),
    conditions,
  }
}
