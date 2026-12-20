/**
 * Zählen über den einen Vorverarbeitungsweg (R12.19a).
 *
 * Eine Sitzung = Vorverarbeitung (`motionPipeline`) + je Verfahren ein Zähler
 * (`repCounter`). Das Hauptverfahren (Standard: `STANDARD_METHOD`) liefert
 * die angezeigte Zahl und die Punkte für Biomechanik, Feedback und
 * Speicherung; im Prüfmodus und am Prüfstand zählen die anderen Verfahren
 * parallel mit (`parallel`), gleiche Bilder, gleiche Vorverarbeitung.
 *
 * Die App (`CameraCounter`), der Prüfmodus (derselbe Bildschirm mit
 * Telemetrie) und der Prüfstand (`tests/motion/zaehler.ts`) rufen genau diese
 * Funktionen auf. Gezählt wird erst nach der Aufstellhilfe (`count: true`);
 * die Vorverarbeitung läuft von Anfang an, damit Verfolgung und
 * Tiefenverlässlichkeit beim Start schon eingeschwungen sind.
 *
 * Rein: kein React, kein DOM, keine Uhr.
 */
import type { CameraExercise } from '@/data/cameraExercises'
import { finishCounter, startCounter, stepCounter, type CounterState, type Landmark } from '@/domain/repCounter'
import { EVAL_METHODS, startPipeline, stepPipeline, STANDARD_METHOD, type EvalMethod, type PipelineParams, type PipelineState, type PoseInput, type PreparedFrame } from './motionPipeline'

export interface MotionSession {
  rule: CameraExercise
  method: EvalMethod
  pipeline: PipelineState
  counters: Partial<Record<EvalMethod, CounterState>>
  /** Nur Prüfstand: Teilwiederholungsschutz anders oder aus (`null`); fehlt = Weg der App. */
  partialShare?: number | null
}

export interface SessionOptions {
  /** Hauptverfahren (angezeigte Zahl); Standard `STANDARD_METHOD`. */
  method?: EvalMethod
  /** Alle drei Verfahren parallel zählen (Prüfmodus, Prüfstand). */
  parallel?: boolean
  pipeline?: Partial<PipelineParams>
  /**
   * Nur Prüfstand (Vorher-Nachher-Messung, R13.22-T): kleinster Anteil am Bezugsumfang des
   * Satzes (`PARTIAL_REP_MIN_SHARE`); `null` = Schutz aus. App und Prüfmodus setzen das nie.
   */
  partialShare?: number | null
}

/** Zähler eines Verfahrens: räumlich und adaptiv nehmen die Tiefe in den Zählwinkel. */
export const counterFor = (rule: CameraExercise, m: EvalMethod, partialShare?: number | null): CounterState => startCounter(rule, { spatial: m !== '2d', partialShare })

export function startSession(rule: CameraExercise, opt: SessionOptions = {}): MotionSession {
  const method = opt.method ?? STANDARD_METHOD
  const methods = opt.parallel ? EVAL_METHODS : [method]
  return { rule, method, pipeline: startPipeline(opt.pipeline ?? {}), counters: Object.fromEntries(methods.map((m) => [m, counterFor(rule, m, opt.partialShare)])), ...(opt.partialShare !== undefined ? { partialShare: opt.partialShare } : {}) }
}

/** Zähler neu aufsetzen (Beginn des Zählens nach der Aufstellhilfe); die Vorverarbeitung läuft weiter. */
export function restartCounters(s: MotionSession): MotionSession {
  return { ...s, counters: Object.fromEntries(Object.keys(s.counters).map((m) => [m, counterFor(s.rule, m as EvalMethod, s.partialShare)])) }
}

/** Gezählte Bilder je Verfahren: dieselben vorverarbeiteten Punkte in den Zähler. */
export function countPrepared(s: MotionSession, f: PreparedFrame): MotionSession {
  if (f.stale) return s
  const counters: MotionSession['counters'] = {}
  for (const [m, c] of Object.entries(s.counters) as [EvalMethod, CounterState][]) counters[m] = stepCounter(c, f.t, f.points[m], f.aspect)
  return { ...s, counters }
}

/** Ein Bild: vorverarbeiten und (mit `count`) zählen. `landmarks` = Punkte des Hauptverfahrens. */
export function stepSession(s: MotionSession, input: PoseInput, opt: { count: boolean }): { state: MotionSession; frame: PreparedFrame; landmarks: Landmark[] | null } {
  const { state: pipeline, frame } = stepPipeline(s.pipeline, input)
  let next: MotionSession = { ...s, pipeline }
  if (opt.count) next = countPrepared(next, frame)
  return { state: next, frame, landmarks: frame.points[s.method] }
}

/** Satzende: alle Zähler abschließen. */
export function finishSession(s: MotionSession): MotionSession {
  return { ...s, counters: Object.fromEntries(Object.entries(s.counters).map(([m, c]) => [m, finishCounter(c as CounterState)])) }
}

/** Zähler des Hauptverfahrens. */
export const mainCounter = (s: MotionSession): CounterState => s.counters[s.method] as CounterState

/** Gezählte Wiederholungen je Verfahren (Prüfmodus: Anzeige und Export). */
export function methodCounts(s: MotionSession): Partial<Record<EvalMethod, number>> {
  return Object.fromEntries(Object.entries(s.counters).map(([m, c]) => [m, (c as CounterState).reps.reps.length]))
}
