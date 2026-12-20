/**
 * Sprungdiagnostik aus einem Video (R12.12, Funktion M25,
 * docs/r12/sprungdiagnostik.md) — EXPERIMENTELL.
 *
 * Gemessen wird die FLUGZEIT: Absprung = letzter Fuß verlässt den Boden,
 * Landung = erster Fuß berührt ihn wieder, beides aus den Fußpunkten
 * (Ferse, Fußspitze) von MediaPipe Pose über einer Bodenlinie aus dem
 * ruhigen Stand. Daraus
 *  - Sprunghöhe h = g · t² / 8 (Bosco, Luhtanen & Komi 1983,
 *    doi:10.1007/BF00422166; `fieldPhysiology.jumpHeightFromFlightTime`),
 *  - Bodenkontaktzeit (Niedersprung, Sprungserie),
 *  - Reactive Strength Index = Höhe / Kontaktzeit (Young 1995; Flanagan &
 *    Comyns 2008, doi:10.1519/SSC.0b013e318187e25b;
 *    `fieldPhysiology.reactiveStrengthIndex`),
 *  - Standweite nur mit Kalibrierung (zwei Punkte mit bekanntem Abstand).
 *
 * MESSUNSICHERHEIT: Jeder Zeitpunkt liegt zwischen zwei Bildern; er trägt
 * mindestens ± ein Bildintervall (das tatsächliche Intervall an dieser
 * Stelle, bei fehlenden Bildern entsprechend größer) plus den Zeitfehler aus
 * dem Rauschen der Fußpunkte (2σ geteilt durch die Fußgeschwindigkeit).
 * Flug- und Kontaktzeit addieren die Unsicherheiten beider Zeitpunkte
 * (ungünstigster Fall), Höhe und RSI übernehmen die Grenzen. Werte werden VERWEIGERT, wenn die echte
 * Bildrate unter `JUMP_MIN_FPS` liegt, die Zeitstempel nicht aus den Bildern
 * stammen (Suchmodus), das Band breiter als `JUMP_MAX_REL_BAND` ist oder die
 * Zeitbasis (Zeitlupenfaktor) nicht zur Schwerkraft passt.
 *
 * ZEITBASIS: Zeitlupen werden teils mit gedehnten Zeitstempeln gespeichert
 * (240 B/s als 30 B/s abgespielt = Faktor 8). Der Faktor kommt vom Nutzer;
 * geprüft wird er an der Flugparabel der Hüfte (Erdbeschleunigung in Pixeln
 * gegen die Beinlänge, mit weitem Rahmen für unbekannte Körpergröße). Das
 * ist eine Plausibilitätsprüfung, keine Messung.
 *
 * GRENZEN (Methode, nicht Modell): Die Flugzeitmethode setzt gleiche
 * Körperhaltung bei Absprung und Landung voraus; Landen mit stärker
 * gebeugten Gelenken verlängert die Flugzeit und vergrößert die Höhe
 * (Linthorne 2001, doi:10.1119/1.1397460) — wird an der Hüfthöhe erkannt
 * und gemeldet. Winkel sind Bildwinkel (2D), keine anatomischen Winkel und
 * kein Technikurteil.
 *
 * Rein: kein React, kein DOM, kein Speicher. Nicht gegen Kontaktmatte oder
 * Kraftmessplatte geprüft — Entwicklungsstufe 3 (synthetisch geprüft,
 * `tests/jump.spec.ts`).
 */
import type { StoredMotionEntry } from '@/lib/store/localStore'
import { GRAVITY, jumpHeightFromFlightTime, reactiveStrengthIndex } from './fieldPhysiology'
import { MP, type GaitPoint, type Side } from './gait'
import { median, polyfit, std } from './gaitSignals'

export type JumpTest = 'cmj' | 'sj' | 'dj' | 'rj' | 'single' | 'slj'
export const JUMP_TESTS: readonly JumpTest[] = ['cmj', 'sj', 'dj', 'rj', 'single', 'slj']

/** Fassung der Auswertung (Prüfprotokoll, später gespeicherte Zusammenfassung). */
export const JUMP_ANALYSIS_VERSION = '0.2.0'

/** Übliche Zeitlupenfaktoren (Dateizeit = Faktor × Echtzeit). */
export const JUMP_SLOW_FACTORS = [1, 2, 4, 8] as const

/**
 * Mindestens so viele echte Bilder je Sekunde, sonst keine Werte. Wie die
 * Laufanalyse für Kontaktzeiten (`GAIT_MIN_FPS.contact`); die geprüften
 * Video-Verfahren arbeiten mit 120–240 B/s (Balsalobre-Fernández 2015,
 * doi:10.1080/02640414.2014.996184; Gallardo-Fuentes 2016,
 * doi:10.1519/JSC.0000000000001304; Haynes 2019,
 * doi:10.23736/S0022-4707.18.08195-1). Gesetzt, nicht vermessen.
 */
export const JUMP_MIN_FPS = 100

/** Höchstens so breit darf das halbe Band relativ zum Wert sein (Höhe, Kontaktzeit, Weite). Gesetzt. */
export const JUMP_MAX_REL_BAND = 0.1

/**
 * Plausibler Bereich der Flugzeit (s): unter 0,1 s ist es kein Sprung
 * (h < 1,3 cm), über 1,0 s (h > 1,2 m) ist die Zeitbasis falsch. Gesetzt,
 * keine Norm.
 */
export const JUMP_FLIGHT_RANGE_S = { min: 0.1, max: 1.0 } as const
/** Plausibler Bereich der Bodenkontaktzeit (s). Gesetzt, keine Norm. */
export const JUMP_CONTACT_RANGE_S = { min: 0.05, max: 1.5 } as const

/** Mehr Bilder liest die Oberfläche nicht (Rechenzeit am Telefon). */
export const JUMP_MAX_FRAMES = 2400

const VIS = 0.5
/** Fenster für «ruhiger Stand» (echte Sekunden). */
const STILL_S = 0.3
/** Ruhig = Streuung von Fuß und Hüfte höchstens 2,5 % der Beinlänge. */
const STILL_REL = 0.025
/**
 * Oberschenkel + Unterschenkel ≈ 0,491 · Körperhöhe (Segmentanteile 0,245 und
 * 0,246 nach Drillis & Contini, wiedergegeben in Winter 2009, Biomechanics and
 * Motor Control of Human Movement, doi:10.1002/9780470549148; Volltext nicht
 * geprüft) bei 1,25–2,05 m Körperhöhe. Nur für die Zeitbasisprüfung.
 */
const LEG_PRIOR_M = { min: 0.6, max: 1.02 } as const
/** Spielraum der Zeitbasisprüfung (Hüfte ≠ Körperschwerpunkt, Fit). Gesetzt. */
const G_TOLERANCE = 1.6
/** Hüfte bei der Landung so viel tiefer als beim Absprung → Hinweis (Anteil Beinlänge). Gesetzt. */
const LANDING_DROP_REL = 0.03
/** Squat Jump: Hüfte sinkt nach dem Halten um mehr als diesen Anteil → Gegenbewegung. Gesetzt. */
const SJ_DIP_REL = 0.03
/** Squat Jump: kürzestes ruhiges Halten, das als «gehalten» gilt (Erkennungsparameter, keine Norm). */
const SJ_HOLD_S = 0.5

// --- Typen -------------------------------------------------------------------

export interface JumpInput {
  test: JumpTest
  /** Zeitstempel ALLER gelesenen Bilder in Dateizeit (s), streng steigend. */
  t: number[]
  /** Körperpunkte je Bild in Pixeln oder null (keine Person erkannt, keine Erkennung). */
  frames: (GaitPoint[] | null)[]
  /** `frame`: Zeitstempel der Bilder; `seek`: gesuchte Zeitpunkte (keine Bildzeitstempel). */
  timing: 'frame' | 'seek'
  /** Zeitlupenfaktor: Dateizeit = Faktor × Echtzeit. */
  slowFactor: number
}

export type JumpTimingIssue = 'seek' | 'too_few_frames' | 'fps'

export interface JumpTiming {
  frames: number
  timing: 'frame' | 'seek'
  slowFactor: number
  /** Bildrate in der Datei (aus den Zeitstempeln, nicht aus der Containerangabe). */
  fileFps: number
  /** Echte Bildrate = Dateibildrate × Faktor. */
  realFps: number
  /** Median des Bildabstands in echten Sekunden. */
  stepS: number
  /** Größter Bildabstand in echten Sekunden. */
  maxStepS: number
  /** Anteil der Abstände, die mehr als 25 % vom Median abweichen. */
  irregular: number
  durationS: number
  /** null = Zeitbasis reicht für Werte. */
  issue: JumpTimingIssue | null
}

export type JumpEventKind = 'takeoff' | 'landing'

/**
 * Ein Zeitpunkt zwischen zwei Bildern. `i` ist das erste Bild im neuen
 * Zustand (Absprung: erstes Bild in der Luft; Landung: erstes Bild am Boden),
 * `iPrev` das letzte im alten. Zeiten in echten Sekunden ab dem ersten Bild.
 */
export interface JumpEvent {
  kind: JumpEventKind
  i: number
  iPrev: number
  t: number
  /** Halbe Breite des Bands (≥ ein Bildintervall). */
  u: number
  source: 'auto' | 'manual'
  /** Vorschlag der Erkennung (Bild), wenn der Nutzer korrigiert hat. */
  autoI?: number
}

export interface JumpSignals {
  /** Beinlänge (Oberschenkel + Unterschenkel) in Pixeln. */
  legPx: number
  /** Bodenlinie y = a + b · x (Videopixel). */
  floor: { a: number; b: number }
  thrPx: number
  noisePx: number
  /** Höhe des tiefsten Fußpunkts über dem Boden (px), NaN ohne Fuß. */
  h: number[]
  hSide: Record<Side, number[]>
  /**
   * Höhe der einzelnen Fußpunkte je Seite (Ferse, Fußspitze; px). `hSide` ist
   * je Seite ihr Minimum, `h` das Minimum beider Seiten. Gebraucht für die
   * Verschiebung, die das Minimum verrauschter Punkte mit sich bringt (`kinkFit`).
   */
  hPts: Record<Side, [number[], number[]]>
  hipY: number[]
  /** Anteil der Bilder mit Person. */
  poseShare: number
  nearSide: Side
  floorFromContact: boolean
  frames: (GaitPoint[] | null)[]
  /** Ruhige Abschnitte auf dem Boden [von, bis] (Bildindizes). */
  floorStill: [number, number][]
}

export interface JumpClip {
  test: JumpTest
  timing: JumpTiming
  /** Echte Zeit je Bild (s ab dem ersten Bild). */
  t: number[]
  signals: JumpSignals | null
  /** Warum es keine Körpersignale gibt (dann nur Handmarkierung). */
  signalsIssue: 'no_person' | 'no_legs' | 'no_stand' | null
}

export type JumpFailure = 'no_signals' | 'no_flight' | 'dj_no_drop' | 'too_few_jumps'

export interface Banded {
  value: number
  lo: number
  hi: number
}

export type JumpOmit = 'timing' | 'timebase' | 'implausible' | 'band'
export type JumpValue = ({ shown: true } & Banded) | { shown: false; reason: JumpOmit }

export interface JumpRep {
  n: number
  flightMs: JumpValue
  heightCm: JumpValue
  contactMs: JumpValue | null
  rsi: JumpValue | null
}

export interface TimeBaseCheck {
  state: 'consistent' | 'inconsistent' | 'unchecked'
  /** Erdbeschleunigung aus der Hüftbahn, Rahmen aus der unbekannten Beinlänge (m/s²). */
  gLo?: number
  gHi?: number
  /** Faktor, zu dem die Bahn passen würde (nur bei «inconsistent»). */
  suggestedFactor?: number
}

export interface FootTiming {
  takeoffDiffMs: number
  landingDiffMs: number
  /** Halbe Bandbreite des Unterschieds (beide Füße). */
  uMs: number
}

export interface JumpKinematics {
  nearSide: Side
  /** Tiefe der Gegenbewegung bzw. des Abfangens vor dem Absprung (Anteil der Beinlänge). */
  depthRel: number | null
  /** Kleinster Kniewinkel (Bild, 2D) vor dem Absprung. */
  kneeMinDeg: number | null
  /** Kleinster Hüftwinkel (Bild, 2D) vor dem Absprung. */
  hipMinDeg: number | null
  /** Kleinster Kniewinkel (Bild, 2D) nach der Landung. */
  landingKneeMinDeg: number | null
  /** Hüfte bei der Landung tiefer als beim Absprung (Anteil der Beinlänge, + = tiefer). */
  landingHipDropRel: number | null
}

export type JumpWarning =
  | 'several_jumps'
  | 'landing_flexed'
  | 'sj_countermovement'
  | 'sj_no_hold'
  | 'irregular_frames'
  | 'pose_gaps'
  | 'event_gap'
  | 'single_both_feet'
  | 'floor_from_contact'
  | 'timebase_unchecked'

export interface JumpCalibration {
  /** Zwei Punkte auf dem Boden in der Sprungebene (Videopixel) und ihr Abstand. */
  a: { x: number; y: number }
  b: { x: number; y: number }
  meters: number
}

export interface JumpReport {
  test: JumpTest
  timing: JumpTiming
  complete: boolean
  manual: boolean
  reps: JumpRep[]
  /** Sprungserie: Mittel über die gezeigten Sprünge (Band = Mittel der Grenzen). */
  summary: { n: number; heightCm: JumpValue; contactMs: JumpValue; rsi: JumpValue; best: number | null } | null
  distanceCm: JumpValue | null
  timebase: TimeBaseCheck
  kinematics: JumpKinematics | null
  feet: FootTiming | null
  jumpSide: Side | null
  warnings: JumpWarning[]
}

// --- Zeitbasis ---------------------------------------------------------------

const finite = Number.isFinite

/** Bildrate und Bildabstände aus den tatsächlichen Zeitstempeln. */
export function jumpTiming(tFile: number[], timing: 'frame' | 'seek', slowFactor: number): JumpTiming {
  const k = finite(slowFactor) && slowFactor > 0 ? slowFactor : 1
  const steps: number[] = []
  for (let i = 1; i < tFile.length; i++) steps.push(tFile[i] - tFile[i - 1])
  const stepFile = median(steps)
  const stepS = finite(stepFile) && stepFile > 0 ? stepFile / k : NaN
  const irregular = steps.length && finite(stepFile) ? steps.filter((d) => Math.abs(d - stepFile) > 0.25 * stepFile).length / steps.length : 0
  const fileFps = finite(stepFile) && stepFile > 0 ? 1 / stepFile : 0
  const realFps = fileFps * k
  const issue: JumpTimingIssue | null =
    timing === 'seek' ? 'seek' : tFile.length < 10 || !finite(stepS) ? 'too_few_frames' : realFps < JUMP_MIN_FPS ? 'fps' : null
  return {
    frames: tFile.length,
    timing,
    slowFactor: k,
    fileFps,
    realFps,
    stepS,
    maxStepS: steps.length ? Math.max(...steps) / k : NaN,
    irregular,
    durationS: tFile.length > 1 ? (tFile[tFile.length - 1] - tFile[0]) / k : 0,
    issue,
  }
}

// --- Körpersignale -----------------------------------------------------------

const pt = (f: GaitPoint[] | null, i: number): GaitPoint | null => {
  const p = f?.[i]
  return p && p.v >= VIS && finite(p.x) && finite(p.y) ? p : null
}
const dist = (a: GaitPoint, b: GaitPoint) => Math.hypot(a.x - b.x, a.y - b.y)

/** Tiefster Fußpunkt (Ferse oder Fußspitze) einer Seite: y (Bild, nach unten) und x. */
function footLow(f: GaitPoint[] | null, s: Side): { y: number; x: number } | null {
  const heel = pt(f, MP.heel[s])
  const toe = pt(f, MP.toe[s])
  if (heel && toe) return heel.y >= toe.y ? { y: heel.y, x: heel.x } : { y: toe.y, x: toe.x }
  if (heel) return { y: heel.y, x: heel.x }
  if (toe) return { y: toe.y, x: toe.x }
  return null
}

function hipY(f: GaitPoint[] | null): number {
  const l = pt(f, MP.hip.L)
  const r = pt(f, MP.hip.R)
  if (l && r) return (l.y + r.y) / 2
  return l?.y ?? r?.y ?? NaN
}

function legLength(frames: (GaitPoint[] | null)[]): number {
  const per: Record<Side, number[]> = { L: [], R: [] }
  for (const f of frames) {
    for (const s of ['L', 'R'] as const) {
      const hip = pt(f, MP.hip[s])
      const knee = pt(f, MP.knee[s])
      const ankle = pt(f, MP.ankle[s])
      if (hip && knee && ankle) per[s].push(dist(hip, knee) + dist(knee, ankle))
    }
  }
  const m = [median(per.L), median(per.R)].filter(finite)
  return m.length ? Math.max(...m) : NaN
}

function nearSideOf(frames: (GaitPoint[] | null)[]): Side {
  let l = 0
  let r = 0
  for (const f of frames) {
    if (!f) continue
    for (const j of [MP.hip, MP.knee, MP.ankle]) {
      l += f[j.L]?.v ?? 0
      r += f[j.R]?.v ?? 0
    }
  }
  return l >= r ? 'L' : 'R'
}

/** Bildindizes ruhiger Abschnitte [von, bis] (Fuß und Hüfte streuen kaum). */
function stillRuns(t: number[], low: number[], hip: number[], legPx: number): [number, number][] {
  const n = t.length
  const still = new Array<boolean>(n).fill(false)
  const lim = STILL_REL * legPx
  let j = 0
  for (let i = 0; i < n; i++) {
    if (j < i) j = i
    while (j < n && t[j] - t[i] < STILL_S) j++
    const end = Math.max(j, Math.min(n, i + 5))
    if (end - i < 5 || end > n) continue
    const lw = low.slice(i, end)
    const hw = hip.slice(i, end)
    const okShare = (v: number[]) => v.filter(finite).length >= 0.7 * v.length
    if (!okShare(lw) || !okShare(hw)) continue
    if (std(lw) <= lim && std(hw) <= lim) for (let k = i; k < end; k++) still[k] = true
  }
  const runs: [number, number][] = []
  for (let i = 0; i < n; i++) {
    if (!still[i]) continue
    let k = i
    while (k + 1 < n && still[k + 1]) k++
    runs.push([i, k])
    i = k
  }
  return runs
}

/**
 * Zeitbasis, Körpersignale und Bodenlinie eines Videos. Ohne Person, ohne
 * Beine oder ohne ruhigen Stand gibt es keine Signale — dann bleibt nur die
 * Handmarkierung (die Zeitbasis gilt trotzdem).
 */
export function jumpClip(input: JumpInput): JumpClip {
  const timing = jumpTiming(input.t, input.timing, input.slowFactor)
  const t0 = input.t[0] ?? 0
  const t = input.t.map((x) => (x - t0) / timing.slowFactor)
  const base = { test: input.test, timing, t }
  const frames = input.frames
  const n = t.length
  const poseShare = n ? frames.filter((f) => f != null).length / n : 0
  if (poseShare < 0.3) return { ...base, signals: null, signalsIssue: 'no_person' }
  const legPx = legLength(frames)
  if (!finite(legPx) || legPx <= 0) return { ...base, signals: null, signalsIssue: 'no_legs' }

  const low: number[] = []
  const lowX: number[] = []
  const hips: number[] = []
  for (const f of frames) {
    let best: { y: number; x: number } | null = null
    for (const s of ['L', 'R'] as const) {
      const p = footLow(f, s)
      if (p && (!best || p.y > best.y)) best = p
    }
    low.push(best?.y ?? NaN)
    lowX.push(best?.x ?? NaN)
    hips.push(hipY(f))
  }

  const runs = stillRuns(t, low, hips, legPx)
  const levels = runs.map(([a, b]) => ({ a, b, y: median(low.slice(a, b + 1)), x: median(lowX.slice(a, b + 1)) })).filter((r) => finite(r.y))
  if (!levels.length) return { ...base, signals: null, signalsIssue: 'no_stand' }
  const maxLevel = Math.max(...levels.map((r) => r.y))
  const tol = (input.test === 'slj' ? 0.15 : 0.06) * legPx
  let floorRuns = levels.filter((r) => r.y >= maxLevel - tol)
  // Steht der ruhige Abschnitt nur auf einem Kasten (Niedersprung) und endet das
  // Video ohne Stand, liegt der Boden tiefer: dann aus dem Bodenkontakt selbst.
  const lowSorted = low.filter(finite).sort((p, q) => p - q)
  const p98 = lowSorted.length ? lowSorted[Math.floor(0.98 * (lowSorted.length - 1))] : NaN
  const floorFromContact = finite(p98) && p98 > maxLevel + 0.06 * legPx
  const stillFrames: number[] = []
  for (const r of floorRuns) for (let k = r.a; k <= r.b; k++) stillFrames.push(k)

  // Neigung der Bodenlinie: über mehrere Standorte (Standweitsprung), sonst aus
  // der Fußlinie Ferse → Fußspitze im ruhigen Stand (die Kamera steht selten
  // ganz waagerecht; ohne Neigung läge die Fußspitze im Stand über dem Boden).
  let b = 0
  const xs = floorRuns.map((r) => r.x)
  const spread = xs.length ? Math.max(...xs) - Math.min(...xs) : 0
  if (!floorFromContact && floorRuns.length >= 2 && finite(spread) && spread > 0.3 * legPx) {
    const xm = xs.reduce((acc, x) => acc + x, 0) / xs.length
    const c = polyfit(xs.map((x) => x - xm), floorRuns.map((r) => r.y), 1)
    if (c) b = c[1]
  } else {
    const slopes: number[] = []
    for (const k of stillFrames) {
      for (const s of ['L', 'R'] as const) {
        const heel = pt(frames[k], MP.heel[s])
        const toe = pt(frames[k], MP.toe[s])
        if (heel && toe && Math.abs(toe.x - heel.x) >= 0.08 * legPx) slopes.push((toe.y - heel.y) / (toe.x - heel.x))
      }
    }
    const m = median(slopes)
    if (slopes.length >= 5 && finite(m) && Math.abs(m) <= Math.tan((10 * Math.PI) / 180)) b = m
  }
  // Jeder Fußpunkt gegen sein eigenes Standniveau (Ferse und Fußspitze liegen
  // im Modell nicht exakt gleich hoch über dem Boden).
  const POINTS = [MP.heel.L, MP.toe.L, MP.heel.R, MP.toe.R] as const
  const level = (k: number, j: number) => {
    const p = pt(frames[k], j)
    return p ? p.y - b * p.x : NaN
  }
  const c: Record<number, number> = {}
  for (const j of POINTS) {
    if (floorFromContact) {
      const v = frames.map((_, k) => level(k, j)).filter(finite).sort((p, q) => p - q)
      c[j] = v.length ? v[Math.floor(0.98 * (v.length - 1))] : NaN
    } else c[j] = median(stillFrames.map((k) => level(k, j)))
  }
  const known = POINTS.map((j) => c[j]).filter(finite)
  if (!known.length) return { ...base, signals: null, signalsIssue: 'no_stand' }
  // Am Boden stehen nur die tiefsten Punkte; ein gehaltener Fuß (einbeiniger
  // Sprung) wird gegen den Boden gemessen, nicht gegen seine eigene Lage.
  const deepest = Math.max(...known)
  const onFloor = POINTS.filter((j) => finite(c[j]) && c[j] >= deepest - 0.06 * legPx)
  const a = median(onFloor.map((j) => c[j]))
  for (const j of POINTS) if (!onFloor.includes(j)) c[j] = a
  // Rauschen aus dem ruhigen Stand auf dem Boden
  const dev: number[] = []
  if (!floorFromContact) for (const k of stillFrames) for (const j of onFloor) dev.push(level(k, j) - c[j])
  const noise = std(dev)
  const noisePx = dev.filter(finite).length >= 5 && finite(noise) ? noise : 0.01 * legPx
  const thrPx = Math.max(3 * noisePx, 0.01 * legPx, 1)
  const heightOf = (k: number, j: number) => c[j] - level(k, j)
  const sideH = (s: Side) =>
    frames.map((_, k) => {
      const v = [heightOf(k, MP.heel[s]), heightOf(k, MP.toe[s])].filter(finite)
      return v.length ? Math.min(...v) : NaN
    })
  const hSide = { L: sideH('L'), R: sideH('R') }
  const ptsOf = (s: Side): [number[], number[]] => [frames.map((_, k) => heightOf(k, MP.heel[s])), frames.map((_, k) => heightOf(k, MP.toe[s]))]
  const hPts = { L: ptsOf('L'), R: ptsOf('R') }
  const h = hSide.L.map((l, k) => {
    const v = [l, hSide.R[k]].filter(finite)
    return v.length ? Math.min(...v) : NaN
  })
  if (floorFromContact) floorRuns = []
  return {
    ...base,
    signals: {
      legPx,
      floor: { a, b },
      thrPx,
      noisePx,
      h,
      hSide,
      hPts,
      hipY: hips,
      poseShare,
      nearSide: nearSideOf(frames),
      floorFromContact,
      frames,
      floorStill: floorRuns.map((r) => [r.a, r.b]),
    },
    signalsIssue: null,
  }
}

// --- Ereignisse --------------------------------------------------------------

/** Abfolge der Ereignisse je Test (Serie: so viele Sprünge wie erkannt). */
export function eventPattern(test: JumpTest, jumps = 2): JumpEventKind[] {
  if (test === 'dj') return ['landing', 'takeoff', 'landing']
  if (test === 'rj') return Array.from({ length: 2 * Math.max(2, jumps) }, (_, k) => (k % 2 ? 'landing' : 'takeoff'))
  return ['takeoff', 'landing']
}

/** Ereignis aus einer Handmarkierung: Bild `i` ist das erste im neuen Zustand. */
export function manualEvent(clip: JumpClip, kind: JumpEventKind, i: number, autoI?: number): JumpEvent {
  const k = Math.max(1, Math.min(clip.t.length - 1, Math.round(i)))
  const lo = clip.t[k - 1]
  const hi = clip.t[k]
  const step = hi - lo
  return { kind, i: k, iPrev: k - 1, t: (lo + hi) / 2, u: Math.max(step, clip.timing.stepS || step), source: 'manual', ...(autoI != null ? { autoI } : {}) }
}

/** Stimmen Reihenfolge und Art der Ereignisse (streng steigend, Abfolge des Tests)? */
export function eventsInOrder(test: JumpTest, events: JumpEvent[]): boolean {
  const pattern = eventPattern(test, Math.floor(events.length / 2))
  if (test === 'rj' ? events.length < 4 || events.length % 2 : events.length !== pattern.length) return false
  for (let k = 0; k < events.length; k++) {
    if (events[k].kind !== pattern[k]) return false
    if (k > 0 && events[k].i <= events[k - 1].i) return false
  }
  return true
}

/** Ein Ereignis durch eine Handmarkierung ersetzen; null, wenn die Reihenfolge bräche. */
export function replaceEvent(clip: JumpClip, events: JumpEvent[], k: number, i: number): JumpEvent[] | null {
  const old = events[k]
  if (!old) return null
  const autoI = old.source === 'auto' ? old.i : old.autoI
  const next = events.map((e, j) => (j === k ? manualEvent(clip, old.kind, i, autoI) : e))
  return eventsInOrder(clip.test, next) ? next : null
}

interface Run {
  /** Positionen in der Liste der Bilder mit Fuß (nicht Bildindizes). */
  s: number
  e: number
}

/**
 * Erwartungswert des Minimums unabhängiger normalverteilter Größen
 * N(μ_j, σ²), numerisch aus der Definition: E[min] = a + ∫ₐᵇ P(min > x) dx
 * mit P(min > x) = Π (1 − F_j(x)), a = min μ − 8σ, b = min μ + 8σ (außerhalb
 * ist die Wahrscheinlichkeit < 10⁻¹⁵). F_j wird durch Aufsummieren der
 * Normaldichte (Trapezregel, 400 Schritte von 0,04 σ) gebildet; keine
 * Näherungsformel. Beispiele: zwei gleiche Punkte −σ/√π ≈ −0,564 σ, vier
 * −1,029 σ, ein Punkt 0.
 */
export function expectedMinimum(mu: number[], sigma: number): number {
  const m0 = Math.min(...mu)
  if (!mu.length || !finite(m0)) return NaN
  if (!(sigma > 0)) return m0
  const steps = 400
  const lo = m0 - 8 * sigma
  const dx = (16 * sigma) / steps
  const dens = (x: number, m: number) => Math.exp(-0.5 * ((x - m) / sigma) ** 2) / (sigma * Math.sqrt(2 * Math.PI))
  const cdf = mu.map(() => 0)
  let prev = mu.map((m) => dens(lo, m))
  let survPrev = 1
  let acc = 0
  for (let q = 1; q <= steps; q++) {
    const x = lo + q * dx
    const cur = mu.map((m) => dens(x, m))
    let surv = 1
    for (let j = 0; j < mu.length; j++) {
      cdf[j] = Math.min(1, cdf[j] + 0.5 * (prev[j] + cur[j]) * dx)
      surv *= 1 - cdf[j]
    }
    acc += 0.5 * (survPrev + surv) * dx
    survPrev = surv
    prev = cur
  }
  return lo + acc
}

/**
 * Ein automatisch erkanntes Ereignis, aus der Fußbahn verfeinert: Knickmodell
 * (vor dem Ereignis Höhe 0, danach gerade Bahn) nach kleinsten Quadraten über
 * wenige Bilder um die Schwelle. Die Schwelle allein meldet den Absprung zu
 * spät und die Landung zu früh (ein Fuß knapp über dem Boden liegt unter der
 * Schwelle); das Knickmodell darf deshalb bis zu drei Bilder über die
 * Schwellenklammer hinaus liegen.
 *
 * Ablauf (R12.R, gegen die systematische Verschiebung bei Rauschen;
 * sprungdiagnostik.md §6, Nachtrag R12.R):
 *  1. Erste Anpassung wie bisher, Fenster an der Schwellenüberschreitung (bis
 *     zu 5 Bodenbilder vor dem ersten Bild über der Schwelle, bis zu 3 Bilder
 *     darüber).
 *  2. Bodenniveau: `h` ist das Minimum mehrerer verrauschter Fußpunkte und liegt
 *     am Boden im Mittel UNTER 0 (zwei gleich tiefe Punkte: −0,56 σ). Ein Knick
 *     bei 0 läge dann zu spät (Absprung) bzw. zu früh (Landung). Die erwartete
 *     Lage des Minimums folgt aus der Lage der einzelnen Punkte auf der
 *     Bodenseite (bis 5 Bildabstände vor bzw. nach dem ersten Schätzwert,
 *     relativ zum tiefsten Punkt) und σ aus dem Stand (`expectedMinimum`,
 *     Normalverteilung wie im Band). Keine neue Schwelle.
 *  3. Zweite Anpassung mit einem Fenster in der ZEIT um den ersten Schätzwert:
 *     Bodenseite 5 Bildabstände, Luftseite mindestens so weit wie im ersten
 *     Fenster und mindestens bis zur Schwelle bei der geschätzten
 *     Geschwindigkeit plus 3 Bildabstände; Suche ± 3 Bildabstände (dieselben
 *     Entwurfszahlen wie im ersten Durchgang). Grund: Im ersten Fenster sind
 *     die Bilder zwischen Ereignis und Schwellenüberschreitung danach
 *     ausgewählt, dass ihr Rauschwert unter der Schwelle blieb; bei langsamem
 *     Fuß oder hohem Rauschen liegen dort kaum echte Bodenbilder, und der Knick
 *     rückt zur Schwelle hin.
 *
 * Unsicherheit: mindestens ein Bildabstand, zuzüglich des Zeitfehlers aus dem
 * Höhenrauschen (2σ geteilt durch die Fußgeschwindigkeit am Ereignis).
 */
function kinkFit(t: number[], h: number[], pts: number[][], thrPx: number, noisePx: number, stepS: number, kind: JumpEventKind, iPrev: number, i: number): { i: number; t: number; u: number } {
  const n = t.length
  const takeoff = kind === 'takeoff'
  /** Abstand in die Luftseite (> 0 Luft, ≤ 0 Boden). */
  const side = (j: number, t0: number) => (takeoff ? t[j] - t0 : t0 - t[j])
  const fit = (win: number[], lo: number, hi: number, off: number) => {
    let best = { sse: Infinity, t0: (lo + hi) / 2, v: 0 }
    const steps = 120
    for (let s = 0; s <= steps; s++) {
      const t0 = lo + ((hi - lo) * s) / steps
      let sxy = 0
      let sxx = 0
      let sse0 = 0
      for (const j of win) {
        const x = side(j, t0)
        const y = h[j] - off
        if (x > 0) { sxy += x * y; sxx += x * x } else sse0 += y * y
      }
      const v = sxx > 0 ? Math.max(0, sxy / sxx) : 0
      let sse = sse0
      for (const j of win) {
        const x = side(j, t0)
        if (x > 0) sse += (h[j] - off - v * x) ** 2
      }
      if (sse < best.sse) best = { sse, t0, v }
    }
    return best
  }

  // 1. Fenster an der Schwelle: bis zu 5 Bilder auf der Bodenseite, bis zu 3 Luftbilder über der Schwelle.
  const win: number[] = []
  if (takeoff) {
    const back: number[] = []
    for (let j = i - 1; j >= 0 && back.length < 5; j--) if (finite(h[j])) back.push(j)
    win.push(...back.reverse())
    let air = 0
    for (let j = i; j < n && air < 3; j++) if (finite(h[j])) { win.push(j); if (h[j] > thrPx) air++ }
  } else {
    let air = 0
    const back: number[] = []
    for (let j = iPrev; j >= 0 && air < 3; j--) if (finite(h[j])) { back.push(j); if (h[j] > thrPx) air++ }
    win.push(...back.reverse())
    for (let j = i, ground = 0; j < n && ground < 5; j++) if (finite(h[j])) { win.push(j); ground++ }
  }
  // Suchbereich des Knicks: drei Bilder über die Schwellenklammer hinaus.
  const lo = takeoff ? t[Math.max(0, iPrev - 3)] : t[iPrev]
  const hi = takeoff ? t[i] : t[Math.min(n - 1, i + 3)]
  let best = fit(win, lo, hi, 0)

  if (best.v > 0 && noisePx > 0) {
    // 2. Erwartete Lage des Minimums am Boden
    const mu: number[] = []
    for (const p of pts) {
      let sum = 0
      let cnt = 0
      for (let j = 0; j < n; j++) {
        const x = side(j, best.t0)
        if (x <= 0 && x >= -5 * stepS && finite(p[j])) { sum += p[j]; cnt++ }
      }
      if (cnt) mu.push(sum / cnt)
    }
    const m0 = mu.length ? Math.min(...mu) : NaN
    const off = finite(m0) ? expectedMinimum(mu.map((m) => m - m0), noisePx) : 0
    // 3. Fenster in der Zeit um den ersten Schätzwert; Luftseite mindestens so weit wie im ersten Fenster
    let reach = thrPx / best.v + 3 * stepS
    for (const j of win) reach = Math.max(reach, side(j, best.t0))
    const win2: number[] = []
    for (let j = 0; j < n; j++) {
      if (!finite(h[j])) continue
      const x = side(j, best.t0)
      if (x >= -5 * stepS && x <= reach) win2.push(j)
    }
    const second = fit(win2, best.t0 - 3 * stepS, best.t0 + 3 * stepS, finite(off) ? off : 0)
    if (finite(second.sse)) best = second
  }

  // Ereignisbild: erstes Bild im neuen Zustand nach dem geschätzten Zeitpunkt.
  let k = i
  if (takeoff) { k = iPrev + 1; while (k > 1 && t[k - 1] > best.t0) k--; while (k < n - 1 && t[k] <= best.t0) k++ }
  else { k = i; while (k > 1 && t[k - 1] >= best.t0) k--; while (k < n - 1 && t[k] < best.t0) k++ }
  const uNoise = best.v > 0 ? (2 * noisePx) / best.v : stepS
  const u = Math.max(stepS, enclosingGap(t, h, best.t0)) + Math.min(uNoise, 3 * stepS)
  return { i: k, t: best.t0, u }
}

/** Abstand der beiden Bilder mit Messwert, die einen Zeitpunkt einschließen (Lücken zählen mit). */
function enclosingGap(t: number[], h: number[], tq: number): number {
  let prev = -1
  let next = -1
  for (let j = 0; j < t.length; j++) {
    if (!finite(h[j])) continue
    if (t[j] <= tq) prev = j
    else { next = j; break }
  }
  return prev >= 0 && next >= 0 ? t[next] - t[prev] : 0
}

function autoEvent(clip: JumpClip, sig: JumpSignals, kind: JumpEventKind, iPrev: number, i: number): JumpEvent {
  const stepS = clip.timing.stepS || clip.t[i] - clip.t[iPrev]
  const fit = kinkFit(clip.t, sig.h, [...sig.hPts.L, ...sig.hPts.R], sig.thrPx, sig.noisePx, stepS, kind, iPrev, i)
  return { kind, i: fit.i, iPrev: fit.i - 1, t: fit.t, u: fit.u, source: 'auto' }
}

/**
 * Bodenkontakte und Flüge aus der Höhe des tiefsten Fußpunkts. Flüge ohne
 * deutliche Höhe oder kürzer als 60 ms (Rauschen an der Schwelle) werden mit
 * den Nachbarkontakten zusammengelegt.
 */
function contactRuns(clip: JumpClip, sig: JumpSignals): { idx: number[]; runs: Run[] } {
  const idx: number[] = []
  for (let k = 0; k < sig.h.length; k++) if (finite(sig.h[k])) idx.push(k)
  const ground = idx.map((k) => sig.h[k] <= sig.thrPx)
  let runs: Run[] = []
  for (let p = 0; p < idx.length; p++) {
    if (!ground[p]) continue
    let q = p
    while (q + 1 < idx.length && ground[q + 1]) q++
    runs.push({ s: p, e: q })
    p = q
  }
  const minPeak = Math.max(2 * sig.thrPx, 0.03 * sig.legPx)
  let changed = true
  while (changed && runs.length > 1) {
    changed = false
    for (let r = 0; r + 1 < runs.length; r++) {
      const a = runs[r]
      const b = runs[r + 1]
      let peak = -Infinity
      for (let p = a.e + 1; p < b.s; p++) peak = Math.max(peak, sig.h[idx[p]])
      const dur = clip.t[idx[b.s]] - clip.t[idx[a.e]]
      if (peak < minPeak || dur < 0.06) {
        runs = [...runs.slice(0, r), { s: a.s, e: b.e }, ...runs.slice(r + 2)]
        changed = true
        break
      }
    }
  }
  return { idx, runs }
}

export type JumpDetection = { ok: true; events: JumpEvent[]; extraFlights: number } | { ok: false; reason: JumpFailure }

/** Automatische Vorschläge für Absprung und Landung (überschreibbar). */
export function detectJumpEvents(clip: JumpClip): JumpDetection {
  const sig = clip.signals
  if (!sig) return { ok: false, reason: 'no_signals' }
  const { idx, runs } = contactRuns(clip, sig)
  const flights = runs.slice(0, -1).map((a, r) => {
    const b = runs[r + 1]
    return { toPrev: idx[a.e], to: idx[a.e + 1], ldPrev: idx[b.s - 1], ld: idx[b.s], dur: clip.t[idx[b.s]] - clip.t[idx[a.e + 1]] }
  })
  const mk = (kind: JumpEventKind, iPrev: number, i: number) => autoEvent(clip, sig, kind, iPrev, i)
  if (clip.test === 'dj') {
    const first = runs[0]
    if (!first) return { ok: false, reason: 'no_flight' }
    // Vor dem ersten Bodenkontakt muss der Fuß deutlich über dem Boden gewesen sein (Kasten).
    const before = idx.slice(0, first.s)
    if (!before.length || Math.max(...before.map((k) => sig.h[k])) < 0.08 * sig.legPx) return { ok: false, reason: 'dj_no_drop' }
    const f = flights[0]
    if (!f) return { ok: false, reason: 'no_flight' }
    return { ok: true, events: [mk('landing', idx[first.s - 1], idx[first.s]), mk('takeoff', f.toPrev, f.to), mk('landing', f.ldPrev, f.ld)], extraFlights: Math.max(0, flights.length - 1) }
  }
  const real = flights.filter((f) => f.dur >= JUMP_FLIGHT_RANGE_S.min * 0.5)
  if (clip.test === 'rj') {
    if (real.length < 2) return { ok: false, reason: 'too_few_jumps' }
    return { ok: true, events: real.flatMap((f) => [mk('takeoff', f.toPrev, f.to), mk('landing', f.ldPrev, f.ld)]), extraFlights: 0 }
  }
  if (!real.length) return { ok: false, reason: 'no_flight' }
  const main = real.reduce((m, f) => (f.dur > m.dur ? f : m), real[0])
  return { ok: true, events: [mk('takeoff', main.toPrev, main.to), mk('landing', main.ldPrev, main.ld)], extraFlights: real.length - 1 }
}

// --- Werte -------------------------------------------------------------------

const heightCm = (T: number): number => jumpHeightFromFlightTime(T) ?? (GRAVITY * T * T * 100) / 8

function flightValues(T: number, uT: number, gate: JumpOmit | null): { flight: JumpValue; height: JumpValue } {
  const omit = (reason: JumpOmit) => ({ flight: { shown: false as const, reason }, height: { shown: false as const, reason } })
  if (gate) return omit(gate)
  if (!(T >= JUMP_FLIGHT_RANGE_S.min && T <= JUMP_FLIGHT_RANGE_S.max)) return omit('implausible')
  // Halbes Band der Höhe relativ = 2·u/T (h ∝ T²)
  if ((2 * uT) / T > JUMP_MAX_REL_BAND) return omit('band')
  return {
    flight: { shown: true, value: T * 1000, lo: (T - uT) * 1000, hi: (T + uT) * 1000 },
    height: { shown: true, value: heightCm(T), lo: heightCm(Math.max(0, T - uT)), hi: heightCm(T + uT) },
  }
}

function contactValue(tc: number, u: number, gate: JumpOmit | null): JumpValue {
  if (gate) return { shown: false, reason: gate }
  if (!(tc >= JUMP_CONTACT_RANGE_S.min && tc <= JUMP_CONTACT_RANGE_S.max)) return { shown: false, reason: 'implausible' }
  if (u / tc > JUMP_MAX_REL_BAND) return { shown: false, reason: 'band' }
  return { shown: true, value: tc * 1000, lo: (tc - u) * 1000, hi: (tc + u) * 1000 }
}

function rsiValue(h: JumpValue, c: JumpValue): JumpValue {
  if (!h.shown) return { shown: false, reason: h.reason }
  if (!c.shown) return { shown: false, reason: c.reason }
  const v = reactiveStrengthIndex(h.value, c.value)
  const lo = reactiveStrengthIndex(h.lo, c.hi)
  const hi = reactiveStrengthIndex(h.hi, c.lo)
  if (v == null || lo == null || hi == null) return { shown: false, reason: 'implausible' }
  return { shown: true, value: v, lo, hi }
}

const meanOf = (vals: JumpValue[]): JumpValue => {
  const s = vals.filter((v): v is { shown: true } & Banded => v.shown)
  if (!s.length) return vals[0] && !vals[0].shown ? vals[0] : { shown: false, reason: 'band' }
  const m = (f: (b: Banded) => number) => s.reduce((acc, b) => acc + f(b), 0) / s.length
  return { shown: true, value: m((b) => b.value), lo: m((b) => b.lo), hi: m((b) => b.hi) }
}

/** Unterschied zweier Werte mit Band: im Messfehler, wenn sich die Bänder überlappen (Regel 7). */
export function sideDifference(left: Banded, right: Banded): { diff: number; withinError: boolean } {
  return { diff: left.value - right.value, withinError: left.lo <= right.hi && right.lo <= left.hi }
}

// --- Prüfungen und Bewegung --------------------------------------------------

/** Wert einer Reihe zu einem Zeitpunkt (linear zwischen den Nachbarn mit Wert). */
function valueAtTime(t: number[], y: number[], tq: number): number {
  let lo = -1
  let hi = -1
  for (let k = 0; k < t.length; k++) {
    if (!finite(y[k])) continue
    if (t[k] <= tq) lo = k
    else {
      hi = k
      break
    }
  }
  if (lo < 0 && hi < 0) return NaN
  if (lo < 0) return y[hi]
  if (hi < 0) return y[lo]
  if (tq - t[lo] > 0.1 || t[hi] - tq > 0.1) return NaN
  const w = (tq - t[lo]) / (t[hi] - t[lo])
  return y[lo] + w * (y[hi] - y[lo])
}

/**
 * Zeitbasis gegen die Schwerkraft: In der Luft beschreibt der Körper eine
 * Parabel mit g. Die Hüfte steht für den Schwerpunkt; der Maßstab kommt aus
 * der Beinlänge mit weitem Rahmen (Körperhöhe unbekannt). Passt die Bahn zu
 * einem anderen üblichen Faktor, wird er vorgeschlagen.
 */
export function timeBaseCheck(clip: JumpClip, events: JumpEvent[]): TimeBaseCheck {
  const sig = clip.signals
  if (!sig) return { state: 'unchecked' }
  let best: { a: JumpEvent; b: JumpEvent } | null = null
  for (let k = 0; k + 1 < events.length; k++) {
    if (events[k].kind !== 'takeoff' || events[k + 1].kind !== 'landing') continue
    if (!best || events[k + 1].t - events[k].t > best.b.t - best.a.t) best = { a: events[k], b: events[k + 1] }
  }
  if (!best) return { state: 'unchecked' }
  const T = best.b.t - best.a.t
  const from = best.a.t + 0.15 * T
  const to = best.b.t - 0.15 * T
  const tau: number[] = []
  const y: number[] = []
  for (let k = 0; k < clip.t.length; k++) {
    if (clip.t[k] < from || clip.t[k] > to || !finite(sig.hipY[k])) continue
    tau.push(clip.t[k] - (from + to) / 2)
    y.push(sig.hipY[k])
  }
  if (tau.length < 6) return { state: 'unchecked' }
  const c = polyfit(tau, y, 2)
  if (!c || !(c[2] > 0)) return { state: 'unchecked' }
  const accel = 2 * c[2] // px/s² (Bild-y nach unten: Fall = +)
  const gAt = (L: number) => (accel * L) / sig.legPx
  const gLo = gAt(LEG_PRIOR_M.min)
  const gHi = gAt(LEG_PRIOR_M.max)
  const fits = (lo: number, hi: number) => hi >= GRAVITY / G_TOLERANCE && lo <= GRAVITY * G_TOLERANCE
  if (fits(gLo, gHi)) return { state: 'consistent', gLo, gHi }
  // Faktor f' mit g(f') ≈ g: a ∝ f² (Zeit in echten Sekunden = Dateizeit / f)
  const gMid = gAt((LEG_PRIOR_M.min + LEG_PRIOR_M.max) / 2)
  const f = clip.timing.slowFactor * Math.sqrt(GRAVITY / gMid)
  const options = [1, 2, 4, 8, 16]
  const near = options.reduce((m, o) => (Math.abs(Math.log2(o / f)) < Math.abs(Math.log2(m / f)) ? o : m), options[0])
  const scale = (near / clip.timing.slowFactor) ** 2
  const suggested = near !== clip.timing.slowFactor && fits(gLo * scale, gHi * scale) ? near : undefined
  return { state: 'inconsistent', gLo, gHi, ...(suggested ? { suggestedFactor: suggested } : {}) }
}

function angleDeg(a: GaitPoint | null, b: GaitPoint | null, c: GaitPoint | null): number {
  if (!a || !b || !c) return NaN
  const v1x = a.x - b.x
  const v1y = a.y - b.y
  const v2x = c.x - b.x
  const v2y = c.y - b.y
  const d = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y)
  if (d <= 0) return NaN
  return (Math.acos(Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / d))) * 180) / Math.PI
}

/** Gleitender Median über ±`half` Sekunden (mindestens ein Nachbar), gegen Einzelausreißer. */
function movingMedian(t: number[], y: number[], half: number): number[] {
  return y.map((_, k) => {
    const w: number[] = []
    for (let j = k; j >= 0 && (t[k] - t[j] <= half || k - j <= 1); j--) w.push(y[j])
    for (let j = k + 1; j < y.length && (t[j] - t[k] <= half || j - k <= 1); j++) w.push(y[j])
    return median(w)
  })
}

function minIn(t: number[], y: number[], from: number, to: number): number {
  let m = Infinity
  for (let k = 0; k < t.length; k++) if (t[k] >= from && t[k] <= to && finite(y[k])) m = Math.min(m, y[k])
  return finite(m) ? m : NaN
}
function maxIn(t: number[], y: number[], from: number, to: number): number {
  let m = -Infinity
  for (let k = 0; k < t.length; k++) if (t[k] >= from && t[k] <= to && finite(y[k])) m = Math.max(m, y[k])
  return finite(m) ? m : NaN
}

function kinematics(clip: JumpClip, sig: JumpSignals, events: JumpEvent[], warnings: Set<JumpWarning>): JumpKinematics {
  const t = clip.t
  const s = sig.nearSide
  const f = sig.frames
  const knee = movingMedian(t, f.map((p) => angleDeg(pt(p, MP.hip[s]), pt(p, MP.knee[s]), pt(p, MP.ankle[s]))), 0.025)
  const hipA = movingMedian(t, f.map((p) => angleDeg(pt(p, MP.shoulder[s]), pt(p, MP.hip[s]), pt(p, MP.knee[s]))), 0.025)
  const to = events.find((e) => e.kind === 'takeoff')
  const ld = to ? events.find((e) => e.kind === 'landing' && e.i > to.i) : undefined
  // Stand: der ruhige Bodenabschnitt mit der höchsten Hüfte (beim Squat Jump nicht das Halten)
  const stands = sig.floorStill.map(([a, b]) => median(sig.hipY.slice(a, b + 1))).filter(finite)
  const standHip = stands.length ? Math.min(...stands) : NaN
  let from = to ? to.t - 1.5 : NaN
  if (clip.test === 'dj' && events[0]?.kind === 'landing') from = events[0].t
  const round = (v: number) => (finite(v) ? Math.round(v) : null)
  const rel = (v: number) => (finite(v) ? v / sig.legPx : null)
  const depth = to ? maxIn(t, sig.hipY, from, to.t) - standHip : NaN

  if (clip.test === 'sj' && to) {
    // Halten: der letzte ruhige Abschnitt vor dem Absprung mit gebeugten Beinen.
    const hold = sig.floorStill.filter(([a, b]) => t[b] <= to.t && t[b] - t[a] >= SJ_HOLD_S).map(([a, b]) => ({ b, y: median(sig.hipY.slice(a, b + 1)) }))
      .filter((r) => finite(r.y) && finite(standHip) && r.y - standHip > 0.1 * sig.legPx)
      .pop()
    if (!hold) warnings.add('sj_no_hold')
    else {
      const dip = maxIn(t, sig.hipY, t[hold.b], to.t) - hold.y
      if (finite(dip) && dip > Math.max(SJ_DIP_REL * sig.legPx, 3 * sig.noisePx)) warnings.add('sj_countermovement')
    }
  }

  let drop = NaN
  if (to && ld) {
    const yTo = valueAtTime(t, sig.hipY, to.t)
    const yLd = valueAtTime(t, sig.hipY, ld.t)
    drop = yLd - yTo
    if (clip.test !== 'slj' && finite(drop) && drop > LANDING_DROP_REL * sig.legPx) warnings.add('landing_flexed')
  }
  return {
    nearSide: s,
    depthRel: finite(depth) && depth > 0 ? depth / sig.legPx : null,
    kneeMinDeg: to ? round(minIn(t, knee, from, to.t)) : null,
    hipMinDeg: to ? round(minIn(t, hipA, from, to.t)) : null,
    landingKneeMinDeg: ld ? round(minIn(t, knee, ld.t, ld.t + 0.5)) : null,
    landingHipDropRel: rel(drop),
  }
}

/** Absprung und Landung je Fuß um die gemeinsamen Ereignisse (beide Füße sichtbar). */
function footTiming(clip: JumpClip, sig: JumpSignals, to: JumpEvent, ld: JumpEvent): FootTiming | null {
  const t = clip.t
  const stepS = clip.timing.stepS
  // Schwellenübergang dieses Fußes, der dem gemeinsamen Ereignis am nächsten
  // liegt (± 0,3 s); danach mindestens zwei Bilder im neuen Zustand.
  const crossing = (h: number[], kind: JumpEventKind, near: number): [number, number] | null => {
    const idx: number[] = []
    for (let k = 0; k < h.length; k++) if (finite(h[k]) && Math.abs(t[k] - near) <= 0.3) idx.push(k)
    const air = (k: number) => h[k] > sig.thrPx
    let best: [number, number] | null = null
    for (let p = 1; p + 2 < idx.length; p++) {
      const a = idx[p - 1]
      const b = idx[p]
      const ok = kind === 'takeoff' ? !air(a) && air(b) && air(idx[p + 1]) : air(a) && !air(b) && !air(idx[p + 1])
      if (!ok) continue
      if (!best || Math.abs(t[b] - near) < Math.abs(t[best[1]] - near)) best = [a, b]
    }
    return best
  }
  const per = (s: Side) => {
    const h = sig.hSide[s]
    const a = crossing(h, 'takeoff', to.t)
    const b = crossing(h, 'landing', ld.t)
    if (!a || !b) return null
    return {
      to: kinkFit(t, h, sig.hPts[s], sig.thrPx, sig.noisePx, stepS, 'takeoff', a[0], a[1]),
      ld: kinkFit(t, h, sig.hPts[s], sig.thrPx, sig.noisePx, stepS, 'landing', b[0], b[1]),
    }
  }
  const L = per('L')
  const R = per('R')
  if (!L || !R) return null
  return { takeoffDiffMs: (L.to.t - R.to.t) * 1000, landingDiffMs: (L.ld.t - R.ld.t) * 1000, uMs: Math.max(L.to.u + R.to.u, L.ld.u + R.ld.u) * 1000 }
}

/** Welches Bein springt (einbeiniger Sprung): der Fuß, der zuletzt am Boden ist. */
function singleSide(sig: JumpSignals, to: JumpEvent, warnings: Set<JumpWarning>): Side | null {
  const onGround = (s: Side) => {
    const v = sig.hSide[s][to.iPrev]
    return finite(v) && v <= sig.thrPx
  }
  const l = onGround('L')
  const r = onGround('R')
  if (l && r) warnings.add('single_both_feet')
  return l && !r ? 'L' : r && !l ? 'R' : null
}

/**
 * Standweite: von der vorderen Fußspitze beim Absprung bis zur hintersten
 * Ferse nach der Landung, entlang der Bodenlinie, im Maßstab der
 * Kalibrierung. Band: Punktrauschen beider Punkte (1,96·√2·σ) plus
 * Maßstabsfehler aus der Tippgenauigkeit (± 0,5 % der längeren Bildseite je
 * Punkt). Die feste Lage der Fußpunkte gegenüber Zehen- und Fersenkante ist
 * nicht vermessen.
 */
function standingDistance(clip: JumpClip, sig: JumpSignals, to: JumpEvent, ld: JumpEvent, cal: JumpCalibration, imageSize: { width: number; height: number }, gate: JumpOmit | null): JumpValue {
  if (gate) return { shown: false, reason: gate }
  const calPx = Math.hypot(cal.b.x - cal.a.x, cal.b.y - cal.a.y)
  if (!(cal.meters > 0) || !(calPx > 0)) return { shown: false, reason: 'implausible' }
  const pxPerM = calPx / cal.meters
  const ux = 1 / Math.hypot(1, sig.floor.b)
  const uy = sig.floor.b * ux
  const along = (p: GaitPoint) => p.x * ux + p.y * uy
  const t = clip.t
  const toes: number[][] = []
  for (let k = to.iPrev, n = 0; k >= 0 && n < 3; k--) {
    const f = sig.frames[k]
    const xs = (['L', 'R'] as const).map((s) => pt(f, MP.toe[s])).filter((p): p is GaitPoint => !!p).map(along)
    if (xs.length) {
      toes.push(xs)
      n++
    }
  }
  // Richtung des Sprungs aus der Lage des tiefsten Fußpunkts vor und nach dem Flug
  const before = sig.frames[to.iPrev]
  const after = sig.frames[ld.i]
  const xOf = (f: GaitPoint[] | null) => median([pt(f, MP.heel.L), pt(f, MP.heel.R), pt(f, MP.toe.L), pt(f, MP.toe.R)].filter((p): p is GaitPoint => !!p).map(along))
  const dir = Math.sign(xOf(after) - xOf(before)) || 1
  const toeVals = toes.map((xs) => (dir > 0 ? Math.max(...xs) : Math.min(...xs)))
  const heels: number[] = []
  for (let k = ld.i; k < sig.frames.length && t[k] - t[ld.i] <= 0.3; k++) {
    for (const s of ['L', 'R'] as const) {
      const p = pt(sig.frames[k], MP.heel[s])
      const hh = sig.hSide[s][k]
      if (p && finite(hh) && hh <= sig.thrPx) heels.push(along(p))
    }
  }
  if (!toeVals.length || !heels.length) return { shown: false, reason: 'implausible' }
  const toeX = median(toeVals)
  const heelX = dir > 0 ? Math.min(...heels) : Math.max(...heels)
  const dPx = (heelX - toeX) * dir
  const d = dPx / pxPerM
  if (!(d > 0.2 && d < 4)) return { shown: false, reason: 'implausible' }
  const tapPx = 0.005 * Math.max(imageSize.width, imageSize.height)
  const scaleRel = (2 * tapPx) / calPx
  const half = (1.96 * Math.SQRT2 * sig.noisePx) / pxPerM + d * scaleRel
  if (half / d > JUMP_MAX_REL_BAND) return { shown: false, reason: 'band' }
  return { shown: true, value: d * 100, lo: (d - half) * 100, hi: (d + half) * 100 }
}

// --- Bericht -----------------------------------------------------------------

/**
 * Werte aus den Ereignissen (automatisch oder von Hand). Bei unvollständigen
 * oder falsch geordneten Ereignissen: keine Werte (`complete: false`).
 */
export function jumpReport(
  clip: JumpClip,
  events: JumpEvent[],
  opts: { calibration?: JumpCalibration | null; imageSize?: { width: number; height: number }; extraFlights?: number } = {},
): JumpReport {
  const warnings = new Set<JumpWarning>()
  const sig = clip.signals
  const complete = eventsInOrder(clip.test, events)
  const manual = events.some((e) => e.source === 'manual')
  const timebase = complete ? timeBaseCheck(clip, events) : ({ state: 'unchecked' } as TimeBaseCheck)
  const gate: JumpOmit | null = clip.timing.issue ? 'timing' : timebase.state === 'inconsistent' ? 'timebase' : null
  if (complete && timebase.state === 'unchecked') warnings.add('timebase_unchecked')
  if (clip.timing.irregular > 0.1) warnings.add('irregular_frames')
  if (sig && sig.poseShare < 0.8) warnings.add('pose_gaps')
  if (sig?.floorFromContact) warnings.add('floor_from_contact')
  if ((opts.extraFlights ?? 0) > 0 && clip.test !== 'rj') warnings.add('several_jumps')
  if (sig && events.some((e) => e.source === 'auto' && enclosingGap(clip.t, sig.h, e.t) > 1.5 * (clip.timing.stepS || Infinity))) warnings.add('event_gap')

  const reps: JumpRep[] = []
  let distanceCm: JumpValue | null = null
  let kin: JumpKinematics | null = null
  let feet: FootTiming | null = null
  let jumpSide: Side | null = null
  if (complete) {
    let n = 0
    for (let k = 0; k + 1 < events.length; k++) {
      const a = events[k]
      const b = events[k + 1]
      if (a.kind !== 'takeoff' || b.kind !== 'landing') continue
      n++
      const T = b.t - a.t
      const { flight, height } = flightValues(T, a.u + b.u, gate)
      const prev = k > 0 ? events[k - 1] : null
      const contact = prev && prev.kind === 'landing' ? contactValue(a.t - prev.t, a.u + prev.u, gate) : null
      // Standweite: Höhe aus der Flugzeit gilt nicht (Haltung bei Absprung und Landung verschieden)
      reps.push({
        n,
        flightMs: flight,
        heightCm: clip.test === 'slj' ? { shown: false, reason: 'implausible' } : height,
        contactMs: contact,
        rsi: contact ? rsiValue(height, contact) : null,
      })
    }
    const to = events.find((e) => e.kind === 'takeoff')
    const ld = to ? events.find((e) => e.kind === 'landing' && e.i > to.i) : undefined
    if (sig && to && ld) {
      kin = kinematics(clip, sig, events, warnings)
      if (clip.test === 'single') jumpSide = singleSide(sig, to, warnings)
      else feet = footTiming(clip, sig, to, ld)
      if (clip.test === 'slj' && opts.calibration && opts.imageSize) distanceCm = standingDistance(clip, sig, to, ld, opts.calibration, opts.imageSize, gate)
    }
  }
  let summary: JumpReport['summary'] = null
  if (clip.test === 'rj' && reps.length) {
    const withContact = reps.filter((r) => r.contactMs)
    let best: number | null = null
    for (const r of reps) if (r.heightCm.shown && (best == null || r.heightCm.value > (reps[best - 1].heightCm as Banded).value)) best = r.n
    summary = {
      n: reps.length,
      heightCm: meanOf(reps.map((r) => r.heightCm)),
      contactMs: meanOf(withContact.map((r) => r.contactMs as JumpValue)),
      rsi: meanOf(withContact.map((r) => r.rsi as JumpValue)),
      best,
    }
  }
  return { test: clip.test, timing: clip.timing, complete, manual, reps, summary, distanceCm, timebase, kinematics: kin, feet, jumpSide, warnings: [...warnings] }
}

// --- Prüfprotokoll -----------------------------------------------------------

export interface JumpReference {
  /** Flugzeit vom Referenzgerät (Kontaktmatte, Kraftmessplatte), ms. */
  flightMs: number | null
  /** Kontaktzeit vom Referenzgerät, ms. */
  contactMs: number | null
  device: string
}

/** Vergleich mit einem Referenzgerät: liegt der Referenzwert im Band der Kamera? */
export function referenceCheck(value: JumpValue | null, reference: number | null): { diff: number; inBand: boolean } | null {
  if (!value || !value.shown || reference == null || !finite(reference)) return null
  return { diff: value.value - reference, inBand: reference >= value.lo && reference <= value.hi }
}

/**
 * Prüfprotokoll zum Herunterladen (nur auf Wunsch): Zeitbasis, Ereignisse
 * (automatisch und korrigiert), Werte mit Band, Hinweise, Referenzwert. KEIN
 * Video, KEINE Körperpunkte — nur, was ein Abgleich mit einem Messgerät braucht.
 */
export function jumpProtocol(
  clip: JumpClip,
  events: JumpEvent[],
  report: JumpReport,
  ctx: { now: string; dropHeightCm?: number | null; reference?: JumpReference | null },
) {
  const r3 = (v: number) => Math.round(v * 1000) / 1000
  const val = (v: JumpValue | null) => (v ? (v.shown ? { value: r3(v.value), lo: r3(v.lo), hi: r3(v.hi) } : { omitted: v.reason }) : null)
  const first = report.reps[0]
  return {
    kind: 'kydon-jump-protocol',
    analysisVersion: JUMP_ANALYSIS_VERSION,
    unvalidated: true,
    createdAt: ctx.now,
    test: clip.test,
    dropHeightCm: ctx.dropHeightCm ?? null,
    timing: {
      frames: clip.timing.frames,
      source: clip.timing.timing,
      slowFactor: clip.timing.slowFactor,
      fileFps: r3(clip.timing.fileFps),
      realFps: r3(clip.timing.realFps),
      stepMs: r3(clip.timing.stepS * 1000),
      maxStepMs: r3(clip.timing.maxStepS * 1000),
      irregular: r3(clip.timing.irregular),
      issue: clip.timing.issue,
    },
    signals: clip.signals ? { legPx: r3(clip.signals.legPx), thrPx: r3(clip.signals.thrPx), noisePx: r3(clip.signals.noisePx), poseShare: r3(clip.signals.poseShare), nearSide: clip.signals.nearSide } : { issue: clip.signalsIssue },
    events: events.map((e) => ({ kind: e.kind, frame: e.i, autoFrame: e.source === 'auto' ? e.i : e.autoI ?? null, source: e.source, tMs: r3(e.t * 1000), uMs: r3(e.u * 1000) })),
    timebase: report.timebase,
    reps: report.reps.map((r) => ({ n: r.n, flightMs: val(r.flightMs), heightCm: val(r.heightCm), contactMs: val(r.contactMs), rsi: val(r.rsi) })),
    distanceCm: val(report.distanceCm),
    kinematics: report.kinematics,
    feet: report.feet,
    jumpSide: report.jumpSide,
    warnings: report.warnings,
    reference: ctx.reference
      ? {
          ...ctx.reference,
          flight: referenceCheck(first?.flightMs ?? null, ctx.reference.flightMs),
          contact: referenceCheck(first?.contactMs ?? null, ctx.reference.contactMs),
        }
      : null,
  }
}

// --- Gespeicherte Zusammenfassung (R12.12b) ----------------------------------

export type JumpEntry = Extract<StoredMotionEntry, { kind: 'jump' }>
type StoredBanded = NonNullable<JumpEntry['jump']['distanceCm']>

/** Grenzen des gespeicherten Formats (Schema 49, `jumpSummarySchema` in `lib/store/schema.ts`). */
export const JUMP_ENTRY_LIMITS = { reps: 60, warnings: 20, warningChars: 40, fps: 2000, slowFactor: 16, dropHeightCm: 150 } as const

/**
 * Kennungen, die `jumpEntry` zusätzlich zu den Hinweisen der Auswertung
 * (`JumpWarning`) in `warnings` schreibt: warum Werte fehlen. Das Format kennt
 * je Wert nur «Band oder null»; der Grund steht hier, je Eintrag einmal.
 *  - `timing_<Grund>`: die Zeitbasis reicht nicht (Bildrate, Suchmodus, zu
 *    wenige Bilder) — dann sind ALLE Zeiten zurückgehalten;
 *  - `omitted_band` / `omitted_implausible`: mindestens ein Wert mit zu
 *    breitem Band bzw. außerhalb des plausiblen Bereichs;
 *  - `no_calibration`: Standweitsprung ohne Kalibrierung (keine Weite);
 *  - `reps_truncated`: mehr Sprünge, als das Format fasst (die ersten sind gespeichert).
 * Ob die Flugbahn zur Schwerkraft passt, steht im Feld `timebase`.
 */
export type JumpEntryNote = `timing_${JumpTimingIssue}` | 'omitted_band' | 'omitted_implausible' | 'no_calibration' | 'reps_truncated'

/**
 * Was von einer Sprungauswertung gespeichert wird (Art `jump`, Schema 49,
 * docs/r12/sprungdiagnostik.md §8): Test, echte Bildrate, Zeitlupenfaktor,
 * Handkorrektur ja/nein, Zustand der Zeitbasis, Boxhöhe (nur Niedersprung),
 * je Sprung Flugzeit, Höhe, Kontaktzeit und RSI mit Band, Weite (nur
 * Standweitsprung mit Kalibrierung), springendes Bein und Hinweise. Fest
 * «nicht validiert», mit der Fassung der Auswertung.
 *
 * Was nicht gezeigt wurde (zurückgehalten oder nicht bestimmbar), wird null —
 * nie 0 — und der Grund steht einmal in `warnings` (`JumpEntryNote`). Bänder
 * werden nach außen gerundet: gespeichert nie schmaler als gerechnet.
 *
 * NICHT gespeichert: Video, Bilder, Körperpunkte, Ereignisse und Bildnummern,
 * Zeitreihen, Bildwinkel und Seitenversatz der Füße (Beschreibung, Stufe 2),
 * Referenzwerte eines Messgeräts (die gehören ins Prüfprotokoll).
 *
 * Ohne vollständige Ereignisse (`complete: false`) gibt es nichts zu speichern: null.
 */
export function jumpEntry(report: JumpReport, ctx: { id: string; now: string; dropHeightCm?: number | null }): JumpEntry | null {
  if (!report.complete) return null
  const lim = JUMP_ENTRY_LIMITS
  const omitted = new Set<JumpOmit>()
  const banded = (v: JumpValue | null, digits: number, countReason = true): StoredBanded | null => {
    if (!v) return null
    if (!v.shown) {
      if (countReason) omitted.add(v.reason)
      return null
    }
    if (![v.value, v.lo, v.hi].every(finite)) {
      omitted.add('implausible')
      return null
    }
    const f = 10 ** digits
    return { value: Math.round(v.value * f) / f, lo: Math.floor(Math.min(v.lo, v.value) * f) / f, hi: Math.ceil(Math.max(v.hi, v.value) * f) / f }
  }
  const reps = report.reps.slice(0, lim.reps).map((r) => ({
    flightMs: banded(r.flightMs, 1),
    // Standweitsprung: die Höhe aus der Flugzeit gilt nach der Methode nicht — kein Grund «außerhalb des Bereichs».
    heightCm: banded(r.heightCm, 2, report.test !== 'slj'),
    contactMs: banded(r.contactMs, 1),
    rsi: banded(r.rsi, 3),
  }))
  const distanceCm = report.test === 'slj' ? banded(report.distanceCm, 1) : null
  const notes: JumpEntryNote[] = []
  if (report.timing.issue) notes.push(`timing_${report.timing.issue}`)
  if (omitted.has('band')) notes.push('omitted_band')
  if (omitted.has('implausible')) notes.push('omitted_implausible')
  if (report.test === 'slj' && !report.distanceCm) notes.push('no_calibration')
  if (report.reps.length > lim.reps) notes.push('reps_truncated')
  const warnings = [...new Set<string>([...report.warnings, ...notes].map((w) => w.slice(0, lim.warningChars)))].slice(0, lim.warnings)
  const fps = report.timing.realFps
  const drop = ctx.dropHeightCm
  return {
    id: ctx.id,
    kind: 'jump',
    measuredAt: ctx.now,
    unvalidated: true,
    analysisVersion: JUMP_ANALYSIS_VERSION,
    createdAt: ctx.now,
    jump: {
      test: report.test,
      // Bis 2000 B/s (Formatgrenze); darüber nur mit einem unpassenden Faktor auf einer schnellen Datei.
      realFps: finite(fps) ? Math.round(Math.min(lim.fps, Math.max(0, fps)) * 10) / 10 : 0,
      // Die Oberfläche bietet nur 1, 2, 4, 8 an (`JUMP_SLOW_FACTORS`).
      slowFactor: Math.min(lim.slowFactor, Math.max(1, Math.round(report.timing.slowFactor))),
      manual: report.manual,
      timebase: report.timebase.state,
      dropHeightCm: report.test === 'dj' && drop != null && finite(drop) && drop > 0 && drop <= lim.dropHeightCm ? Math.round(drop * 10) / 10 : null,
      reps,
      distanceCm,
      jumpSide: report.jumpSide,
      warnings,
    },
  }
}

/**
 * Warum der Leitwert eines gespeicherten Eintrags fehlt (Höhe; beim
 * Standweitsprung die Weite) — für die Liste, damit dort der Grund statt
 * einer Zahl steht. null, wenn der Leitwert da ist oder kein Grund vermerkt ist.
 */
export function jumpEntryWithheld(jump: JumpEntry['jump']): JumpOmit | 'no_calibration' | null {
  const present = jump.test === 'slj' ? jump.distanceCm != null : jump.reps.some((r) => r.heightCm != null)
  if (present) return null
  const w = new Set(jump.warnings)
  if (jump.warnings.some((x) => x.startsWith('timing_'))) return 'timing'
  if (jump.timebase === 'inconsistent') return 'timebase'
  if (jump.test === 'slj' && w.has('no_calibration')) return 'no_calibration'
  if (w.has('omitted_band')) return 'band'
  if (w.has('omitted_implausible')) return 'implausible'
  return null
}
