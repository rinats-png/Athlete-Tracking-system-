/**
 * Individuelle Referenzwiederholungen (R12.19c, Auftrag §6).
 *
 * In der freiwilligen Kalibrierung macht die Person 3–5 Wiederholungen einer
 * Übung. Der Zähler der App (`stepCounter`, derselbe Weg wie im Satz) zählt
 * sie; daraus entsteht ein `ReferenceRepsV1` mit dem EIGENEN Bewegungsumfang,
 * dem Verlauf (Ausgangs- und Umkehrwert, Anteil des ersten Wegs) und den
 * Dauern, je mit Messunsicherheit.
 *
 * KEINE IDEALAUSFÜHRUNG: Die Referenz ist eine Vergleichsbasis («so habe ich
 * es an diesem Tag mit dieser Aufstellung gemacht»), keine technisch korrekte
 * Ausführung und keine Norm. Der Zähler zählt mit und ohne Referenz gleich;
 * sie verändert keine Zählschwelle.
 *
 * Getrennt gespeichert nach Übung (Regel), Perspektive (seitlich/frontal) und
 * Modellversion (`poseModelId`): Ein Umfang aus der Seitenansicht sagt nichts
 * über die Frontansicht, ein anderes Modell setzt die Punkte anders.
 *
 * Unbrauchbare Versuche werden mit Grund verworfen (nicht gezählt, Lücke in
 * der Erkennung, schlechte Sichtbarkeit, falsche Ansicht, Umfang oder Dauer
 * weit weg von den übrigen). Die beiden Abweichungsgrenzen sind technische
 * Annahmen dieses Pakets (Stufe 3, ungeprüft), keine Referenzwerte — wie
 * `CALIBRATION_LIMITS` in `biomech/calibration.ts`.
 *
 * Vergleich gegen die Referenz nur über dem Messfehler (Regel 7, Muster
 * `src/domain/change.ts`): Unsicherheit der Referenz (größer von Einzelfehler
 * und halber Spannweite der Referenzwiederholungen) plus Einzelfehler des
 * Vergleichswerts — dieselbe Herleitung wie `observeRom` und `assessTempo`.
 *
 * Rein: kein React, kein DOM, kein Speicher.
 */
import type { CameraExercise } from '@/data/cameraExercises'
import { counterQuality, countUnit, type CounterState, type Rep, type SkippedCycle } from './repCounter'
import { repQuality, romUncertainty } from './feedback/observe'
import { MIN_OBSERVATION_QUALITY } from './feedback/quality'
import { repTempo, tempoBands, type TempoBands } from './repTempo'
import type { CycleAssessment } from './motionModels/types'
import { REFERENCE_ALGO, REFERENCE_LIMITS, type ReferenceRepsV1, type ReferenceStat, type ReferenceView } from './referenceRecord'

export * from './referenceRecord'

export type ReferenceReject = 'notCounted' | 'untimed' | 'lowQuality' | 'wrongView' | 'romOutlier' | 'tempoOutlier' | 'ambiguous' | 'extra'

export interface ReferenceAttempt {
  /** Laufende Nummer des Versuchs (1, 2, …) in der Reihenfolge der Bewegung. */
  n: number
  startT: number
  endT: number
  romDeg: number
  /** Gesamtdauer; null ohne belastbare Zeit. */
  totalS: number | null
  ok: boolean
  reason: ReferenceReject | null
  /** Bei «nicht gezählt»: die Bewertung des Bewegungsmodells (für den Grund im Text). */
  assessment?: CycleAssessment
  /** Bei gezählten: die Wiederholung des Zählers. */
  rep?: Rep
}

const round1 = (v: number) => Math.round(v * 10) / 10
const round2 = (v: number) => Math.round(v * 100) / 100
const round3 = (v: number) => Math.round(v * 1000) / 1000
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
const halfRange = (xs: number[]) => (Math.max(...xs) - Math.min(...xs)) / 2

/** Ansicht je Bild während der Aufnahme (für «falsche Ansicht»). */
export interface ViewSample {
  t: number
  view: 'side' | 'front' | 'oblique' | 'unclear' | null
}

export interface ReferenceEvaluation {
  attempts: ReferenceAttempt[]
  /** Verwendete Wiederholungen (höchstens `maxReps`). */
  usable: Rep[]
  /** Zu wenige brauchbare Versuche. */
  enough: boolean
}

/**
 * Ausreißer schrittweise: Auffällig ist, wer weiter als `dev` vom Median der übrigen
 * liegt. Verworfen wird nur der auffällige Versuch, der am weitesten vom Median aller
 * liegt, dann wird neu gerechnet, solange genug übrig sind. Bei Gleichstand verschiedener
 * Werte fallen alle Gleichen weg, wenn noch genug einige Versuche bleiben; sonst ist
 * nicht zu entscheiden, welche gelten (`ambiguous`).
 */
function rejectOutliers(attempts: ReferenceAttempt[], reason: 'romOutlier' | 'tempoOutlier', value: (a: ReferenceAttempt) => number, dev: number) {
  const min = REFERENCE_LIMITS.minReps
  const same = (a: number, b: number) => Math.abs(a - b) <= 1e-9
  for (;;) {
    const cand = attempts.filter((a) => a.ok)
    if (cand.length < min) return
    const all = median(cand.map(value))
    const off = cand.filter((a) => {
      const others = median(cand.filter((x) => x !== a).map(value))
      return others > 0 && Math.abs(value(a) - others) > dev * others
    })
    if (!off.length) return
    const far = Math.max(...off.map((a) => Math.abs(value(a) - all)))
    const worst = off.filter((a) => same(Math.abs(value(a) - all), far))
    const unclear = worst.some((a) => !same(value(a), value(worst[0]))) && cand.length - worst.length < min
    // Gleiche Werte einzeln verwerfen (dazwischen wird neu gerechnet), verschiedene gemeinsam.
    const out = unclear ? cand : worst.every((a) => same(value(a), value(worst[0]))) ? worst.slice(0, 1) : worst
    for (const a of out) {
      a.ok = false
      a.reason = unclear ? 'ambiguous' : reason
    }
  }
}

/**
 * Versuche der Aufnahme bewerten. `reps` und `skipped` stammen aus dem Zähler
 * (`RepState`), `views` aus der Ansichtsschätzung je Bild (optional).
 */
export function evaluateReference(input: { reps: readonly Rep[]; skipped?: readonly SkippedCycle[]; views?: readonly ViewSample[]; view?: ReferenceView | null }): ReferenceEvaluation {
  const L = REFERENCE_LIMITS
  const raw: Omit<ReferenceAttempt, 'n'>[] = [
    ...input.reps.map((r) => ({ startT: r.startT, endT: r.endT, romDeg: r.romDeg, totalS: r.timed ? repTempo(r).totalS : null, ok: true, reason: null, rep: r })),
    // Das Abfangen nach einem Sprung gehört zum Sprung (wie im Zähler): kein eigener Versuch.
    ...(input.skipped ?? []).filter((k) => k.assessment.reason !== 'landing').map((k) => ({ startT: k.startT, endT: k.endT, romDeg: k.romDeg, totalS: null, ok: false, reason: 'notCounted' as const, assessment: k.assessment })),
  ]
  const attempts: ReferenceAttempt[] = raw.sort((a, b) => a.startT - b.startT).map((a, i) => ({ ...a, n: i + 1 }))
  const reject = (a: ReferenceAttempt, reason: ReferenceReject) => {
    a.ok = false
    a.reason = reason
  }
  for (const a of attempts) {
    if (!a.ok || !a.rep) continue
    const q = repQuality(a.rep)
    if (!a.rep.timed) reject(a, 'untimed')
    else if (q != null && q < MIN_OBSERVATION_QUALITY) reject(a, 'lowQuality')
    else if (input.view && input.views?.length) {
      const inRep = input.views.filter((v) => v.t >= a.startT && v.t <= a.endT)
      if (inRep.length && inRep.filter((v) => v.view === input.view).length / inRep.length < L.minViewShare) reject(a, 'wrongView')
    }
  }
  rejectOutliers(attempts, 'romOutlier', (a) => a.romDeg, L.romDev)
  rejectOutliers(attempts, 'tempoOutlier', (a) => a.totalS as number, L.timeDev)
  const ok = attempts.filter((a) => a.ok)
  for (const a of ok.slice(L.maxReps)) reject(a, 'extra')
  const usable = ok.slice(0, L.maxReps).map((a) => a.rep as Rep)
  return { attempts, usable, enough: usable.length >= L.minReps }
}

/** Mittelwert mit Unsicherheit: größer von Einzelfehler und halber Spannweite (wie `observeRom`). */
const stat = (xs: number[], single: number, digits: (v: number) => number): ReferenceStat => ({ mean: digits(mean(xs)), u: digits(Math.max(single, halfRange(xs))) })

/**
 * Referenz aus den brauchbaren Wiederholungen. `noise` und `fps` aus dem
 * Zähler (`counterQuality`), `bands` aus `tempoBands` über dieselben
 * Wiederholungen. `id` und `createdAt` gibt der Aufrufer (rein).
 */
export function buildReference(o: {
  rule: CameraExercise
  view: ReferenceView
  model: string | null
  evaluation: ReferenceEvaluation
  noise: number | null
  fps: number | null
  bands: TempoBands | null
  id: string
  createdAt: string
}): ReferenceRepsV1 | null {
  const reps = o.evaluation.usable
  const u = romUncertainty(o.noise)
  if (!o.evaluation.enough || u == null) return null
  const tempos = reps.map(repTempo)
  const dt = o.fps && o.fps > 0 ? 1 / o.fps : 0
  // Dauer: Einzelfehler = Prozentband der künstlichen Prüfung (mindestens ein Bildabstand).
  const dur = (key: 'concentricS' | 'eccentricS' | 'totalS'): ReferenceStat | null => {
    const xs = tempos.map((t) => t[key]).filter((v): v is number => v != null && v > 0)
    const pct = o.bands?.pct[key]
    if (xs.length < REFERENCE_LIMITS.minReps || pct == null) return null
    return stat(xs, Math.max((pct / 100) * mean(xs), dt), round2)
  }
  const shares = reps.map((r) => r.phase1S / (r.phase1S + r.upS)).filter((v) => Number.isFinite(v))
  const tot = dur('totalS')
  return {
    v: 1,
    id: o.id,
    createdAt: o.createdAt,
    algo: REFERENCE_ALGO,
    rule: o.rule.id,
    view: o.view,
    model: o.model,
    unit: countUnit(o.rule),
    n: reps.length,
    rejected: o.evaluation.attempts.filter((a) => !a.ok && a.reason !== 'extra').length,
    roms: reps.map((r) => round1(r.romDeg)),
    rom: stat(reps.map((r) => r.romDeg), u, round1),
    top: stat(reps.map((r) => r.topDeg), o.noise ?? u, round1),
    bottom: stat(reps.map((r) => r.bottomDeg), o.noise ?? u, round1),
    // Anteil: Einzelfehler = zwei Bildabstände gegen die mittlere Gesamtdauer.
    firstShare: shares.length >= REFERENCE_LIMITS.minReps && tot ? stat(shares, tot.mean > 0 ? (2 * dt) / tot.mean : 0, round3) : null,
    concentricS: dur('concentricS'),
    eccentricS: dur('eccentricS'),
    totalS: tot,
    fps: o.fps == null ? null : round1(o.fps),
    noise: o.noise == null ? null : round2(o.noise),
  }
}

/**
 * Aufnahme abschließen: Versuche bewerten und, wenn genug brauchbar sind, die
 * Referenz bauen — mit Rauschen, Bildrate und Prozentbändern aus demselben
 * Zähler (`counterQuality`, `tempoBands`) wie im Satz.
 */
export function finishReferenceRecording(o: { done: CounterState; views?: readonly ViewSample[]; view: ReferenceView; model: string | null; id: string; createdAt: string }): { evaluation: ReferenceEvaluation; reference: ReferenceRepsV1 | null } {
  const evaluation = evaluateReference({ reps: o.done.reps.reps, skipped: o.done.reps.skipped, views: o.views, view: o.view })
  const { fps, noiseDeg } = counterQuality(o.done)
  const bands = evaluation.enough ? tempoBands(o.done.rule, evaluation.usable, o.done.quality.dts, fps, noiseDeg) : null
  const reference = buildReference({ rule: o.done.rule, view: o.view, model: o.model, evaluation, noise: noiseDeg, fps, bands, id: o.id, createdAt: o.createdAt })
  return { evaluation, reference }
}

/** Veränderung gegen die Referenz (gerundet, so wie angezeigt). */
export interface ReferenceRomChange {
  ref: number
  value: number
  /** Einheit der Zählgröße, eine Nachkommastelle, mit Vorzeichen (+ = größer als Referenz). */
  delta: number
  u: number
  dir: 'up' | 'down' | 'within'
}

export interface ReferenceTempoChange {
  metric: 'concentricS' | 'totalS'
  ref: number
  value: number
  /** Prozent der Referenz, ganzzahlig, mit Vorzeichen (+ = länger). */
  deltaPct: number
  uPct: number
  dir: 'up' | 'down' | 'within'
}

export interface ReferenceComparison {
  referenceId: string
  /** Verglichene Wiederholungen (Nummern). */
  reps: number[]
  rom: ReferenceRomChange | null
  tempo: ReferenceTempoChange | null
}

/**
 * Wiederholungen gegen die Referenz: Mittel der verglichenen Wiederholungen
 * (live die letzte, nach dem Satz alle mit ausreichender Sichtbarkeit).
 * Unsicherheit = Unsicherheit der Referenz + Einzelfehler des Vergleichswerts.
 */
export function compareToReference(reps: readonly Rep[], ref: ReferenceRepsV1, o: { rule: Pick<CameraExercise, 'firstPhase'>; noise: number | null; bands: TempoBands | null }): ReferenceComparison | null {
  const use = reps.filter((r) => {
    const q = repQuality(r)
    return q == null || q >= MIN_OBSERVATION_QUALITY
  })
  if (!use.length) return null
  const u = romUncertainty(o.noise)
  let rom: ReferenceRomChange | null = null
  if (u != null) {
    const value = mean(use.map((r) => r.romDeg))
    const delta = round1(value - ref.rom.mean)
    const uu = round1(ref.rom.u + u)
    rom = { ref: ref.rom.mean, value: round1(value), delta, u: uu, dir: Math.abs(delta) > uu ? (delta > 0 ? 'up' : 'down') : 'within' }
  }
  const metric: ReferenceTempoChange['metric'] = o.rule.firstPhase === 'eccentric' || o.rule.firstPhase === 'concentric' ? 'concentricS' : 'totalS'
  let tempo: ReferenceTempoChange | null = null
  const rs = ref[metric]
  const pct = o.bands?.pct[metric]
  const vals = use.filter((r) => r.timed).map((r) => repTempo(r)[metric]).filter((v): v is number => v != null && v > 0)
  if (rs && rs.mean > 0 && pct != null && vals.length) {
    const value = mean(vals)
    const deltaPct = Math.round((100 * (value - rs.mean)) / rs.mean)
    const uPct = Math.round((100 * rs.u) / rs.mean + pct)
    tempo = { metric, ref: rs.mean, value: round2(value), deltaPct, uPct, dir: Math.abs(deltaPct) > uPct ? (deltaPct > 0 ? 'up' : 'down') : 'within' }
  }
  if (!rom && !tempo) return null
  return { referenceId: ref.id, reps: use.map((r) => r.index), rom, tempo }
}
