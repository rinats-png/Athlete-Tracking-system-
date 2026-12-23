/**
 * Was die Laufanalyse aus EINEM Video zeigt, und warum nicht mehr
 * (R12.10, docs/r12/laufanalyse.md).
 *
 * Jede Kennzahl hat Voraussetzungen ({@link METRIC_REQUIREMENTS}):
 * Perspektive, wirksame Bildrate, echte Bildzeitpunkte, genug Doppelschritte,
 * eine Geschwindigkeitsangabe. Ist eine nicht erfüllt, wird die Kennzahl
 * nicht gezeigt, sondern mit Grund ausgelassen (Schlüssel `gait.omit.<grund>`).
 * Gezeigt wird immer Messwert ± Band (95 %); das Band ist die Summe aus dem
 * Fehler der Kette am künstlichen Läufer (Untergrenze) und der Streuung im
 * Video. Keine Normbereiche, keine Idealwerte, keine Wertung (Regel 6) — die
 * einzige «Bewertung» hier ist, ob ein Unterschied größer ist als die
 * Messunsicherheit (Regel 7).
 *
 * FESTLEGUNGEN DIESER APP (technisch, an echten Videos noch zu prüfen):
 *   - Mindestbildraten: Kontaktzeit, Flugzeit, Fußaufsatz 100 B/s (lauf.py,
 *     `GAIT_MIN_FPS`); Kniebeugung beim Aufsatz 60 B/s (künstliche Prüfung:
 *     95 %-Fehler bei 30 B/s 7,6°, Winkel an einem einzelnen Zeitpunkt);
 *     übrige Winkel und Zeiten 25 B/s (Gipfel und Mittel über den Zyklus).
 *   - mindestens 3 Doppelschritte für Winkel (R12.19e gemessen,
 *     docs/r12/performance.md §12.4: mit 2 ist der Fehler 1,4- bis 2,7-mal so
 *     groß wie ab 7, und das t-Quantil 12,7 macht das Band unbrauchbar breit;
 *     ab 3 deckt das Band mit dem t-Quantil den Fehler so ab wie ab 7, siehe
 *     `meanBand`); für die Streuung der
 *     Schrittzeit mindestens 8 Schrittzeiten.
 *   - Seitenunterschied der WINKEL nicht aus der Seitenansicht: das
 *     kamerafernere Bein ist großteils verdeckt; Winkel nur vom kameranahen
 *     Bein, ein Seitenvergleich der Winkel wird gar nicht angeboten.
 *   - Becken von vorn: Bildwinkel; eine Drehung aus der Frontalebene vergrößert
 *     ihn. Ins Band geht der Anteil 0,9/0,65 − 1 des Werts
 *     (`FRONTAL_PERSPECTIVE_SHARE`, eigene Setzung). 33° Drehung (Anteil 0,19)
 *     gälten nur bei Schulter/Rumpf 0,78.
 *
 * Rein: kein React, kein Netz, kein Speicher.
 */
import { GAIT_MAX_OBLIQUE, GAIT_MIN_FPS, type GaitAnalysis, type GaitErrorBand, type GaitReport, type Side } from './gait'
import type { FrontalAnalysis } from './gaitFrontal'
import { CYCLE_METRICS, stepTiming, type CycleCurveKey, type CycleMetric, type Kinematics, type StepTiming } from './gaitKinematics'
import { mean, std } from './gaitSignals'
import type { FrontalErrorBand } from './gaitSynthetic'
import { FRONTAL_SHOULDER_RATIO, type CameraView } from './gaitView'
import { studentT975, studentT975At } from './studentT'

export type ProMetric =
  | 'cadence'
  | 'stepLength'
  | 'contactTime'
  | 'flightTime'
  | 'footStrike'
  | CycleMetric
  | 'stepAsym'
  | 'stepSd'
  | 'pelvicObliquity'

export type ProUnit = 'spm' | 'm' | 'ms' | 'deg' | 'pctLeg' | 'pct'

export type ProReason =
  | 'view'
  | 'oblique'
  | 'frame_rate'
  | 'missing_frames'
  | 'seek_timing'
  | 'too_few_cycles'
  | 'too_few_contacts'
  | 'no_speed'
  | 'no_band'
  | 'needs_contact'

export interface MetricRequirement {
  views: CameraView[]
  /** wirksame Bildrate mindestens, Bilder/s (Echtzeit) */
  minFps: number
  /** braucht echte Bildzeitpunkte (nicht Suchschritte) */
  realTime: boolean
  unit: ProUnit
}

const SIDE: CameraView[] = ['side']
const ALL: CameraView[] = ['side', 'front', 'back', 'oblique']
const FRONTAL: CameraView[] = ['front', 'back']

/** Mindestbildrate für Winkel an einem Zeitpunkt (Aufsatz), Festlegung — siehe oben. */
export const MIN_FPS_EVENT_ANGLE = 60
/** Mindestbildrate für Gipfel und Mittel über den Zyklus, Festlegung. */
export const MIN_FPS_CYCLE = 25
export const MIN_CYCLES = 3
export const MIN_STEP_INTERVALS = 8
/**
 * Anteil, um den ein Bildwinkel von vorn bei der zugelassenen Drehung zu groß
 * sein kann. Eigene Setzung: Schulterbreite/Rumpflänge bis 0,9; ab 0,65
 * ({@link FRONTAL_SHOULDER_RATIO}) im Bild gilt die Ansicht als frontal, die
 * Vergrößerung ist dann höchstens 0,9/0,65 − 1. Nicht an Posenpunkten geprüft.
 */
export const FRONTAL_PERSPECTIVE_SHARE = 0.9 / FRONTAL_SHOULDER_RATIO - 1

export const METRIC_REQUIREMENTS: Record<ProMetric, MetricRequirement> = {
  cadence: { views: ALL, minFps: 0, realTime: false, unit: 'spm' },
  stepLength: { views: ALL, minFps: 0, realTime: false, unit: 'm' },
  contactTime: { views: SIDE, minFps: GAIT_MIN_FPS.contact, realTime: true, unit: 'ms' },
  flightTime: { views: SIDE, minFps: GAIT_MIN_FPS.contact, realTime: true, unit: 'ms' },
  footStrike: { views: SIDE, minFps: GAIT_MIN_FPS.strike, realTime: true, unit: 'deg' },
  kneeContact: { views: SIDE, minFps: MIN_FPS_EVENT_ANGLE, realTime: false, unit: 'deg' },
  kneeStanceMax: { views: SIDE, minFps: MIN_FPS_CYCLE, realTime: false, unit: 'deg' },
  kneeSwingMax: { views: SIDE, minFps: MIN_FPS_CYCLE, realTime: false, unit: 'deg' },
  thighForwardMax: { views: SIDE, minFps: MIN_FPS_CYCLE, realTime: false, unit: 'deg' },
  thighBackMax: { views: SIDE, minFps: MIN_FPS_CYCLE, realTime: false, unit: 'deg' },
  trunkMean: { views: SIDE, minFps: MIN_FPS_CYCLE, realTime: false, unit: 'deg' },
  pelvisRangeRel: { views: SIDE, minFps: MIN_FPS_CYCLE, realTime: false, unit: 'pctLeg' },
  armRange: { views: SIDE, minFps: MIN_FPS_CYCLE, realTime: false, unit: 'deg' },
  elbowMean: { views: SIDE, minFps: MIN_FPS_CYCLE, realTime: false, unit: 'deg' },
  stepAsym: { views: ['side', 'front', 'back'], minFps: MIN_FPS_CYCLE, realTime: true, unit: 'pct' },
  stepSd: { views: ['side', 'front', 'back'], minFps: MIN_FPS_CYCLE, realTime: true, unit: 'ms' },
  pelvicObliquity: { views: FRONTAL, minFps: MIN_FPS_CYCLE, realTime: false, unit: 'deg' },
}

/** Reihenfolge in der Anzeige: Zeiten, Winkel, Seiten. */
export const PRO_ORDER: ProMetric[] = [
  'cadence',
  'stepLength',
  'contactTime',
  'flightTime',
  'footStrike',
  'thighForwardMax',
  'thighBackMax',
  'kneeContact',
  'kneeStanceMax',
  'kneeSwingMax',
  'trunkMean',
  'pelvisRangeRel',
  'armRange',
  'elbowMean',
  'pelvicObliquity',
  'stepAsym',
  'stepSd',
]

export type ProValue =
  | { shown: true; value: number; band: number; n: number; unit: ProUnit; /** Wert liegt unter der Messgrenze (nur Streuung) */ belowFloor?: boolean }
  | { shown: false; reason: ProReason; unit: ProUnit }

export interface SideComparison {
  /** Schrittzeit nach dem Aufsatz links bzw. rechts, ms */
  afterMs: Record<Side, number>
  asymPct: number
  bandPct: number
  /** Unterschied größer als die Messunsicherheit */
  beyondError: boolean
}

export interface GaitProfile {
  view: CameraView
  fps: number
  metrics: Record<ProMetric, ProValue>
  sides: SideComparison | null
  /** Verlauf über den Zyklus (kameranahes Bein), nur Seitenansicht */
  curves: Kinematics['near']['curves'] | null
  toeOffPct: number
  sections: SectionComparison[]
}

export interface ProfileInput {
  view: CameraView
  /** wirksame Bildrate in Echtzeit */
  fps: number
  seekTiming: boolean
  speedMs?: number | null
  /** Hüftabstand / Rumpflänge aus der Ansichtserkennung: harte Grenze auch bei vom Nutzer gewählter Perspektive */
  hipRatio?: number
  /** Schulterabstand / Rumpflänge ebenda: unter {@link FRONTAL_SHOULDER_RATIO} kein Beckenwert, auch wenn «von vorn» gewählt ist */
  shoulderRatio?: number
  side?: { analysis: Extract<GaitAnalysis, { ok: true }>; report: GaitReport; band: GaitErrorBand; kin: Kinematics | null }
  frontal?: { analysis: FrontalAnalysis; band: FrontalErrorBand }
}

const off = (reason: ProReason, m: ProMetric): ProValue => ({ shown: false, reason, unit: METRIC_REQUIREMENTS[m].unit })
const on = (m: ProMetric, value: number, band: number, n: number, extra: { belowFloor?: boolean } = {}): ProValue =>
  Number.isFinite(value) && Number.isFinite(band) ? { shown: true, value, band, n, unit: METRIC_REQUIREMENTS[m].unit, ...extra } : off(Number.isFinite(value) ? 'no_band' : 'too_few_cycles', m)

/** Prüft die allgemeinen Voraussetzungen; `null` = erfüllt. */
export function gateMetric(m: ProMetric, view: CameraView, fps: number, seekTiming: boolean, fileFps = fps): ProReason | null {
  const r = METRIC_REQUIREMENTS[m]
  if (!r.views.includes(view)) return view === 'oblique' ? 'oblique' : 'view'
  if (r.realTime && seekTiming) return 'seek_timing'
  if (fps < r.minFps) return fileFps >= r.minFps ? 'missing_frames' : 'frame_rate'
  return null
}

/**
 * 95-%-Band eines Mittels: Kettenfehler und Streuung im Video, quadratisch
 * addiert. Die Streuung geht mit dem t-Quantil für n − 1 Freiheitsgrade ein,
 * nicht mit 1,96: bei 3 Doppelschritten ist sd selbst nur aus drei Werten
 * geschätzt (R12.19e, gemessen mit `scripts/r12/gaitCyclesBench.ts`,
 * docs/r12/performance.md §12.4: mit 1,96 deckte das Band die Kniebeugung im
 * Schwung bei 3 Doppelschritten nur in 92 % der Fälle ab, die Armspanne bei
 * 2 in 81 %; mit dem t-Quantil 98 % bzw. 97 %). Ab etwa 30 Doppelschritten
 * ist der Unterschied unter 5 %.
 */
export const meanBand = (chain: number | undefined, sd: number, n: number) => Math.hypot(Number.isFinite(chain) ? (chain as number) : NaN, n >= 2 && Number.isFinite(sd) ? (studentT975(n - 1) * sd) / Math.sqrt(n) : 0)

export function gaitProfile(input: ProfileInput): GaitProfile {
  const { view, fps, seekTiming } = input
  const fileFps = input.side?.analysis.frameRate ?? input.frontal?.analysis.frameRate ?? fps
  const metrics = {} as Record<ProMetric, ProValue>
  for (const m of PRO_ORDER) {
    const g = gateMetric(m, view, fps, seekTiming, fileFps)
    metrics[m] = g ? off(g, m) : off('too_few_cycles', m)
  }
  let timing: StepTiming | null = null
  let stepSdFloor = NaN
  let asymChain = NaN
  let sides: SideComparison | null = null
  let curves: GaitProfile['curves'] = null
  let toeOffPct = NaN
  let sections: SectionComparison[] = []

  const s = input.side
  const f = input.frontal
  if (s && (view === 'side' || view === 'oblique')) {
    const { report, band, kin, analysis } = s
    const fromReport = <K extends 'cadence' | 'contactTime' | 'footStrike' | 'stepLength'>(k: K): ProValue => {
      const r = report[k] as GaitReport[K]
      if (!r.shown) return off(r.reason as ProReason, k)
      if (k === 'cadence') {
        const c = r as Extract<GaitReport['cadence'], { shown: true }>
        return on(k, c.value, c.band, c.contacts)
      }
      if (k === 'contactTime') {
        const c = r as Extract<GaitReport['contactTime'], { shown: true }>
        return on(k, c.valueMs, c.bandMs, c.n)
      }
      if (k === 'footStrike') {
        const c = r as Extract<GaitReport['footStrike'], { shown: true }>
        return on(k, c.angle, c.band, c.n)
      }
      const c = r as Extract<GaitReport['stepLength'], { shown: true }>
      return on(k, c.value, c.band, 0)
    }
    metrics.cadence = fromReport('cadence')
    metrics.stepLength = fromReport('stepLength')
    if (view === 'side') {
      metrics.contactTime = gateMetric('contactTime', view, fps, seekTiming, fileFps) ? metrics.contactTime : fromReport('contactTime')
      metrics.footStrike = gateMetric('footStrike', view, fps, seekTiming, fileFps) ? metrics.footStrike : fromReport('footStrike')
      // Flugzeit = Schrittzeit − Kontaktzeit (Laufen: Aufsatz → Aufsatz des anderen Fußes = Stand + Flug)
      const ct = metrics.contactTime
      const cad = metrics.cadence
      if (!gateMetric('flightTime', view, fps, seekTiming, fileFps)) {
        if (ct.shown && cad.shown) {
          const stepMs = 60000 / cad.value
          const stepBandMs = (60000 * cad.band) / (cad.value * cad.value)
          metrics.flightTime = on('flightTime', stepMs - ct.value, Math.max(Math.hypot(ct.band, stepBandMs), 1000 / fps), ct.n)
        } else metrics.flightTime = off('needs_contact', 'flightTime')
      }
      if (kin) {
        for (const m of CYCLE_METRICS) {
          if (gateMetric(m, view, fps, seekTiming, fileFps)) continue
          if (analysis.obliqueRatio > GAIT_MAX_OBLIQUE) {
            metrics[m] = off('oblique', m)
            continue
          }
          const sm = kin.near.summary[m]
          if (sm.n < MIN_CYCLES) {
            metrics[m] = off('too_few_cycles', m)
            continue
          }
          const scale = m === 'pelvisRangeRel' ? 100 : 1
          metrics[m] = on(m, scale * sm.mean, scale * meanBand(band.kin?.[m], sm.sd, sm.n), sm.n)
        }
        if (kin.near.summary.kneeSwingMax.n >= MIN_CYCLES) {
          curves = kin.near.curves
          toeOffPct = kin.near.toeOffPct.mean
        }
      }
    }
    timing = stepTiming(analysis.steps, analysis.stepTime)
    stepSdFloor = band.stepSd95Ms ?? NaN
    asymChain = band.stepAsym95 ?? NaN
    sections = sideSections(analysis, kin, report, band, fps)
  } else if (f && (view === 'front' || view === 'back')) {
    const a = f.analysis
    metrics.cadence = on('cadence', a.cadence.value, f.band.cadence95, a.cadence.contacts)
    const v = input.speedMs
    if (v == null || !(v > 0)) metrics.stepLength = off('no_speed', 'stepLength')
    else {
      const value = v / (a.cadence.value / 60)
      metrics.stepLength = on('stepLength', value, (value * f.band.cadence95) / a.cadence.value, 0)
    }
    // Von der Seite gesehen (Hüften fast übereinander) gibt es keine Hüftlinie,
    // auch wenn «von vorn» gewählt ist. Schmale Schultern im Bild heißen
    // schräg: dann wäre die Vergrößerung des Winkels nach oben offen.
    const turned = input.shoulderRatio != null && input.shoulderRatio < FRONTAL_SHOULDER_RATIO
    if (turned || (input.hipRatio != null && input.hipRatio <= GAIT_MAX_OBLIQUE)) metrics.pelvicObliquity = off('view', 'pelvicObliquity')
    else if (!gateMetric('pelvicObliquity', view, fps, seekTiming, fileFps)) {
      const pr = a.pelvicRange
      metrics.pelvicObliquity =
        pr.n >= MIN_CYCLES && Number.isFinite(pr.value) ? on('pelvicObliquity', pr.value, Math.hypot(f.band.pelvic95, FRONTAL_PERSPECTIVE_SHARE * pr.value), pr.n) : off('too_few_cycles', 'pelvicObliquity')
    }
    timing = a.timing
    stepSdFloor = f.band.stepSd95Ms
    asymChain = f.band.stepAsym95
  }

  if (timing) {
    if (!gateMetric('stepAsym', view, fps, seekTiming, fileFps)) {
      if (timing.after.L.n >= MIN_CYCLES && timing.after.R.n >= MIN_CYCLES && Number.isFinite(timing.asymmetryPct)) {
        const b = Math.hypot(Number.isFinite(asymChain) ? asymChain : NaN, timing.asymmetryStat95)
        metrics.stepAsym = on('stepAsym', timing.asymmetryPct, b, timing.n)
        if (Number.isFinite(b)) sides = { afterMs: { L: 1000 * timing.after.L.mean, R: 1000 * timing.after.R.mean }, asymPct: timing.asymmetryPct, bandPct: b, beyondError: Math.abs(timing.asymmetryPct) > b }
      } else metrics.stepAsym = off('too_few_contacts', 'stepAsym')
    }
    if (!gateMetric('stepSd', view, fps, seekTiming, fileFps)) {
      if (timing.n >= MIN_STEP_INTERVALS && Number.isFinite(timing.sdMs)) {
        // Die Messgrenze ist die Streuung, die die Kette bei einem streng
        // gleichmäßigen Läufer misst; darunter ist keine Aussage möglich.
        metrics.stepSd = Number.isFinite(stepSdFloor)
          ? { shown: true, value: timing.sdMs, band: stepSdFloor, n: timing.n, unit: 'ms', belowFloor: timing.sdMs <= stepSdFloor }
          : off('no_band', 'stepSd')
      } else metrics.stepSd = off('too_few_contacts', 'stepSd')
    }
  }
  return { view, fps, metrics, sides, curves, toeOffPct, sections }
}

// ---------------------------------------------------------------------------
// Abschnitte vergleichen (Ermüdung im Video) und zwei Videos vergleichen
// ---------------------------------------------------------------------------

export type SectionMetric = 'cadence' | 'contactTime' | 'trunkMean' | 'thighBackMax' | 'kneeSwingMax'

export interface SectionComparison {
  metric: SectionMetric
  unit: ProUnit
  first: { mean: number; n: number }
  second: { mean: number; n: number }
  diff: number
  /** Schwelle: t · √(SE₁² + SE₂²) (Welch), bei Zeiten mindestens ein Bildintervall */
  threshold: number
  beyondError: boolean
}

/**
 * Erste gegen zweite Hälfte: Unterschied der Mittel und die statistische
 * Schwelle t · √(SE₁² + SE₂²) nach Welch (95 % für die Differenz zweier Mittel aus
 * der Streuung von Schritt zu Schritt), mindestens 3 Werte je Hälfte.
 * ACHTUNG: Das allein reicht nicht — die Kamera kann während des Videos kippen
 * und wandern; in der künstlichen Prüfung verschob das die Rumpfneigung
 * zwischen den Hälften über diese Schwelle hinaus, ohne dass sich der Läufer
 * änderte. Deshalb rechnet die Auswertung den Fehler der Kette dazu
 * (`sideSections`).
 */
export function compareSections(first: number[], second: number[], floor = 0): Omit<SectionComparison, 'metric' | 'unit'> | null {
  const a = first.filter(Number.isFinite)
  const b = second.filter(Number.isFinite)
  if (a.length < 3 || b.length < 3) return null
  const se = (v: number[]) => std(v, 1) / Math.sqrt(v.length)
  const ma = mean(a)
  const mb = mean(b)
  const [va, vb] = [se(a) ** 2, se(b) ** 2]
  // Welch: bei drei Werten je Hälfte ist die Streuung selbst unsicher.
  const df = va + vb > 0 ? (va + vb) ** 2 / (va ** 2 / (a.length - 1) + vb ** 2 / (b.length - 1)) : a.length + b.length - 2
  const threshold = Math.max(studentT975At(df) * Math.sqrt(va + vb), floor)
  return { first: { mean: ma, n: a.length }, second: { mean: mb, n: b.length }, diff: mb - ma, threshold, beyondError: Math.abs(mb - ma) > threshold }
}

/** Werte je Abschnitt-Kennzahl mit Zeitpunkt, und die Mitte des Videos (Aufsätze). */
export function sectionSeries(a: GaitAnalysis, kin: Kinematics | null, withContact: boolean): { mid: number; series: Partial<Record<SectionMetric, { t: number; v: number }[]>> } | null {
  const ev = a.steps.map((s) => (Number.isFinite(s.tCoarse) ? s.tCoarse : s.tContact)).filter(Number.isFinite).sort((p, q) => p - q)
  if (ev.length < 2) return null
  const series: Partial<Record<SectionMetric, { t: number; v: number }[]>> = {}
  // Schrittfrequenz aus den Abständen aufeinanderfolgender Aufsätze (beide Füße)
  const cad: { t: number; v: number }[] = []
  for (let k = 0; k + 1 < ev.length; k++) {
    const d = ev[k + 1] - ev[k]
    if (d > 0.5 * a.stepTime && d < 1.5 * a.stepTime) cad.push({ t: (ev[k] + ev[k + 1]) / 2, v: 60 / d })
  }
  series.cadence = cad
  if (withContact) series.contactTime = a.steps.filter((s) => s.scored && Number.isFinite(s.contactTime)).map((s) => ({ t: s.tContact, v: 1000 * s.contactTime }))
  if (kin) for (const m of KIN_SECTIONS) series[m] = kin.near.cycles.map((c) => ({ t: (c.t0 + c.t1) / 2, v: c[m] }))
  return { mid: (ev[0] + ev[ev.length - 1]) / 2, series }
}

/** Unterschied zweite − erste Hälfte (Mittel), NaN mit weniger als 3 Werten je Hälfte. */
export function halfDiff(x: { t: number; v: number }[] | undefined, mid: number): number {
  if (!x) return NaN
  const c = compareSections(
    x.filter((p) => p.t < mid).map((p) => p.v),
    x.filter((p) => p.t >= mid).map((p) => p.v),
  )
  return c ? c.diff : NaN
}

export const KIN_SECTIONS = ['trunkMean', 'thighBackMax', 'kneeSwingMax'] as const
export const SECTION_METRICS: SectionMetric[] = ['cadence', 'contactTime', ...KIN_SECTIONS]
const SECTION_UNIT: Record<SectionMetric, ProUnit> = { cadence: 'spm', contactTime: 'ms', trunkMean: 'deg', thighBackMax: 'deg', kneeSwingMax: 'deg' }

/**
 * Abschnitte der Seitenansicht. Schwelle: 1,96 · √(SE₁² + SE₂²) aus der
 * Streuung im Video, quadratisch addiert mit dem Fehler der Kette für einen
 * Unterschied zweier Hälften (`band.section95`, künstliche Prüfung: Kamera,
 * die während des Videos kippt und wandert, verschiebt Winkel zwischen den
 * Hälften auch bei gleichbleibendem Laufstil). Ohne diesen Bandteil kein Vergleich.
 */
function sideSections(a: GaitAnalysis, kin: Kinematics | null, report: GaitReport, band: GaitErrorBand, fps: number): SectionComparison[] {
  const out: SectionComparison[] = []
  const ss = sectionSeries(a, kin, report.contactTime.shown)
  if (!ss) return out
  for (const metric of SECTION_METRICS) {
    const x = ss.series[metric]
    const chain = band.section95?.[metric]
    if (!x || chain == null || !Number.isFinite(chain)) continue
    if ((KIN_SECTIONS as readonly string[]).includes(metric) && (gateMetric(metric as CycleMetric, 'side', fps, false) || a.obliqueRatio > GAIT_MAX_OBLIQUE)) continue
    const c = compareSections(
      x.filter((p) => p.t < ss.mid).map((p) => p.v),
      x.filter((p) => p.t >= ss.mid).map((p) => p.v),
    )
    if (!c) continue
    // Zeiten: nie unter einem Bildintervall
    const floor = metric === 'contactTime' ? 1000 / fps : 0
    const threshold = Math.max(Math.hypot(c.threshold, chain), floor)
    out.push({ metric, unit: SECTION_UNIT[metric], ...c, threshold, beyondError: Math.abs(c.diff) > threshold })
  }
  return out
}

export interface VideoComparison {
  metric: ProMetric
  unit: ProUnit
  before: number
  after: number
  diff: number
  /** √(Band₁² + Band₂²): beide Bänder sind 95 %, ihre Fehler unabhängig angenommen */
  threshold: number
  beyondError: boolean
}

/**
 * Zwei Videos (z. B. Beginn und Ende eines Laufs) vergleichen: nur
 * Kennzahlen, die in beiden gezeigt wurden; ein Unterschied zählt erst über
 * √(Band₁² + Band₂²). Bei anderer Kameraposition ändert sich der Fehler der
 * Kette mit — die Bänder enthalten ihn, deshalb ist die Schwelle bewusst
 * streng. Die Streuung der Schrittzeit wird nicht verglichen (Messgrenze, kein Band).
 */
export function compareProfiles(before: GaitProfile, after: GaitProfile): VideoComparison[] {
  const out: VideoComparison[] = []
  for (const m of PRO_ORDER) {
    if (m === 'stepSd') continue
    const a = before.metrics[m]
    const b = after.metrics[m]
    if (!a.shown || !b.shown) continue
    const threshold = Math.hypot(a.band, b.band)
    out.push({ metric: m, unit: a.unit, before: a.value, after: b.value, diff: b.value - a.value, threshold, beyondError: Math.abs(b.value - a.value) > threshold })
  }
  return out
}

/** Für die Anzeige: Kurven, die gezeigt werden dürfen (gleiche Voraussetzung wie die Winkel). */
export function shownCurves(p: GaitProfile): CycleCurveKey[] {
  if (!p.curves) return []
  const keys: CycleCurveKey[] = []
  if (p.metrics.kneeSwingMax.shown) keys.push('knee')
  if (p.metrics.thighBackMax.shown) keys.push('thigh')
  if (p.metrics.trunkMean.shown) keys.push('trunk')
  if (p.metrics.armRange.shown) keys.push('arm')
  return keys
}

/**
 * Bericht im Format von `gaitReport` für ein Video von vorn oder hinten —
 * damit die gespeicherte Zusammenfassung (`gaitEntry`, Schema 48) dieselbe
 * bleibt: Frequenz und Schrittlänge wie gezeigt, Kontaktzeit und Fußaufsatz
 * leer (aus dieser Perspektive nicht bestimmbar). Die Perspektive selbst
 * speichert ab Schema 49 der Zusatz `gait.pro` (`withGaitProfile`, R12.9).
 */
export function frontalReport(a: FrontalAnalysis, p: GaitProfile, warnings: GaitReport['warnings']): GaitReport {
  const c = p.metrics.cadence
  const s = p.metrics.stepLength
  return {
    frameRate: a.frameRate,
    effectiveFrameRate: p.fps,
    duration: a.duration,
    cadence: c.shown ? { shown: true, value: c.value, band: c.band, contacts: c.n } : { shown: false, reason: c.reason },
    contactTime: { shown: false, reason: 'view' },
    footStrike: { shown: false, reason: 'view' },
    stepLength: s.shown ? { shown: true, value: s.value, band: s.band } : { shown: false, reason: s.reason },
    warnings: [...warnings],
    nearSide: 'L',
  }
}
