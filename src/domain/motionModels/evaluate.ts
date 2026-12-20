/**
 * Auswertung eines Bewegungszyklus gegen sein Bewegungsmodell (R12.2).
 *
 * Der Zähler (`repCounter.stepReps`) meldet je Bild die Signale
 * (`signals.ts`); hier werden sie je Zyklus gesammelt — Ausgangsstellung,
 * Umkehrpunkt, kleinster und größter Wert, Phasen — und bei der Zählung
 * bewertet: zählt / passt nicht / nicht bewertbar (`types.ts`).
 *
 * ROBUSTHEIT: Kleinster und größter Wert ignorieren ab acht Bildern das
 * einzelne extremste Bild (ein Ausreißer der Erkennung soll weder ein
 * Merkmal erfüllen noch verletzen). Ausgangsstellung und Umkehrpunkt sind
 * Einzelbilder des Zählers (dort ist der Zählwinkel geglättet).
 *
 * Rein: kein React, keine Kamera, keine Uhr.
 */
import type { CameraView } from '@/data/cameraExercises'
import { LEVEL_SIGNALS, SIGNAL_POINTS, type FrameSignals, type FrameView, type SignalId, type Signals } from './signals'
import type { CycleAssessment, MotionModel, MotionRequirement, PhaseCondition, PhaseId, RequirementResult, UnassessableReason } from './types'

/**
 * Unter so vielen Bildern mit Körperpunkten ist ein Zyklus nicht bewertbar.
 * Verarbeitungsgrenze: mit weniger Bildern liegen Ausgangsstellung,
 * Umkehrpunkt und Rückweg auf je ein bis zwei Bildern — Merkmale wären
 * Zufall der Abtastung. Bei 12 Bildern/s und 0,3 s je Weg sind es 5.
 */
export const MIN_CYCLE_FRAMES = 4
/**
 * Mittlere Sichtbarkeit der benötigten Punkte, unter der ein Zyklus nicht
 * bewertbar ist. Erkennungsparameter: Punkte unter 0,5 gelten ohnehin als
 * fehlend (`MIN_VISIBILITY`); liegt das Mittel unter 0,6, sind die Punkte
 * überwiegend nur knapp über dieser Grenze (Licht, Abstand, Verdeckung).
 * Nicht gegen Aufnahmen vermessen.
 */
export const MIN_MEAN_VISIBILITY = 0.6
/**
 * Anteil der eingeordneten Bilder (seitlich/vorn, ohne «unklar»), ab dem die
 * GEGENTEILIGE Ansicht einen Zyklus nicht bewertbar macht. Verarbeitungs-
 * grenze: 0,6 = deutliche Mehrheit; «unklar» (schräg) blockiert nicht.
 */
export const VIEW_CONFLICT_SHARE = 0.6
/** Ab so vielen Bildern ignorieren Minimum und Maximum das extremste Einzelbild. */
const ROBUST_FROM = 8

interface Extremes {
  lo1: number
  lo2: number
  hi1: number
  hi2: number
  n: number
}

/** Was je Zyklus gesammelt wird. */
export interface ModelAccumulator {
  start: Signals
  startTorso: number | null
  startT: number | null
  turn: Signals
  turnT: number | null
  /** Zählwert (mit Vorzeichen der Regel, kleiner = tiefer) des Bilds, das den Umkehrpunkt stellt. */
  turnKey: number | null
  ext: Partial<Record<SignalId, Extremes>>
  frames: number
  visSum: number
  visN: number
  views: Record<FrameView, number>
  phase: number
  /** Seit wann die Bedingungen der nächsten Phase ununterbrochen gelten (s); null = gelten nicht. */
  phaseSince: number | null
  phases: { id: PhaseId; t: number }[]
}

/** Ein Bild, wie der Zähler es weitergibt. */
export interface FrameSample {
  t: number
  signals: FrameSignals
  /** Mittlere Sichtbarkeit der Punkte, die das Modell braucht (`pointsVisibility`). */
  visibility: number | null
}

function addExtreme(e: Extremes | undefined, v: number): Extremes {
  if (!e) return { lo1: v, lo2: v, hi1: v, hi2: v, n: 1 }
  const out = { ...e, n: e.n + 1 }
  if (v < e.lo1) {
    out.lo2 = e.lo1
    out.lo1 = v
  } else if (v < e.lo2 || e.n === 1) out.lo2 = v
  if (v > e.hi1) {
    out.hi2 = e.hi1
    out.hi1 = v
  } else if (v > e.hi2 || e.n === 1) out.hi2 = v
  return out
}

const robustMin = (e: Extremes) => (e.n >= ROBUST_FROM ? e.lo2 : e.lo1)
const robustMax = (e: Extremes) => (e.n >= ROBUST_FROM ? e.hi2 : e.hi1)

const holds = (c: PhaseCondition, s: Signals): boolean => {
  const v = s[c.signal]
  return v != null && (c.op === 'atLeast' ? v >= c.value : v <= c.value)
}

/** Einen Zyklus eröffnen: Ausgangsstellung (letztes Bild nahe dem Start) zählt schon mit. */
export function openCycle(model: MotionModel, start: FrameSample | null): ModelAccumulator {
  const acc: ModelAccumulator = {
    start: start?.signals.values ?? {},
    startTorso: start?.signals.torso ?? null,
    startT: start?.t ?? null,
    turn: {},
    turnT: null,
    turnKey: null,
    ext: {},
    frames: 0,
    visSum: 0,
    visN: 0,
    views: { side: 0, front: 0, unclear: 0 },
    phase: 0,
    phaseSince: null,
    phases: [],
  }
  return start ? addSample(acc, model, start, null) : acc
}

/**
 * Ein Bild des laufenden Zyklus aufnehmen. `turnKey`: der Zählwert dieses
 * Bilds (mit Vorzeichen der Regel, kleiner = näher am Umkehrpunkt), null
 * für die Ausgangsstellung. Den Umkehrpunkt stellt das Bild MIT
 * Körperpunkten, das dem tiefsten Zählwert am nächsten ist — liegt der
 * Umkehrpunkt selbst in einer Erkennungslücke (die Glättung überbrückt
 * kurze Lücken ohne Punkte), gilt das nächstgelegene erkannte Bild.
 */
export function addSample(acc: ModelAccumulator, model: MotionModel, f: FrameSample, turnKey: number | null): ModelAccumulator {
  const vals = f.signals.values
  const keys = Object.keys(vals) as SignalId[]
  if (keys.length === 0) return acc
  const isTurn = turnKey != null && (acc.turnKey == null || turnKey < acc.turnKey)
  const ext = { ...acc.ext }
  for (const k of keys) ext[k] = addExtreme(ext[k], vals[k] as number)
  let phase = acc.phase
  let phases = acc.phases
  let phaseSince = acc.phaseSince
  const next = model.sequence[phase]
  if (next) {
    if (next.when.every((c) => holds(c, vals))) {
      phaseSince ??= f.t
      if (f.t - phaseSince >= next.holdS) {
        phases = [...phases, { id: next.id, t: phaseSince }]
        phase++
        phaseSince = null
      }
    } else phaseSince = null
  }
  const views = { ...acc.views, [f.signals.view]: acc.views[f.signals.view] + 1 }
  return {
    ...acc,
    ext,
    frames: acc.frames + 1,
    visSum: acc.visSum + (f.visibility ?? 0),
    visN: acc.visN + (f.visibility == null ? 0 : 1),
    views,
    phase,
    phaseSince,
    phases,
    ...(isTurn ? { turn: vals, turnT: f.t, turnKey } : {}),
  }
}

/** Körperpunkte, die ein Modell braucht (für Sichtbarkeit und Aufstellhilfe). */
export function modelSignals(model: MotionModel): SignalId[] {
  const out = new Set<SignalId>()
  for (const r of model.requires) out.add(r.signal)
  for (const p of model.sequence) for (const c of p.when) out.add(c.signal)
  return [...out]
}

export function modelPoints(model: MotionModel) {
  const pts = new Set<(typeof SIGNAL_POINTS)[SignalId][number]>()
  for (const s of modelSignals(model)) for (const p of SIGNAL_POINTS[s]) pts.add(p)
  return [...pts]
}

/** Wert eines Merkmals in diesem Zyklus; null, wenn nicht messbar. */
export function takeValue(acc: ModelAccumulator, r: Pick<MotionRequirement, 'signal' | 'take'>): number | null {
  const e = acc.ext[r.signal]
  const start = acc.start[r.signal]
  const level = LEVEL_SIGNALS.has(r.signal)
  const scale = level ? acc.startTorso : 1
  switch (r.take) {
    case 'start':
      return level ? null : (start ?? null)
    case 'turn':
      return level ? null : (acc.turn[r.signal] ?? null)
    case 'min':
      return e && !level ? robustMin(e) : null
    case 'max':
      return e && !level ? robustMax(e) : null
    case 'span':
      return e && scale ? (robustMax(e) - robustMin(e)) / scale : null
    case 'rise':
      return e && start != null && scale ? (robustMax(e) - start) / scale : null
    case 'drop':
      return e && start != null && scale ? (start - robustMin(e)) / scale : null
  }
}

const round2 = (v: number) => Math.round(v * 100) / 100

function majorityView(views: Record<FrameView, number>): { view: FrameView; share: number } {
  const known = views.side + views.front
  if (known === 0) return { view: 'unclear', share: 0 }
  return views.side >= views.front ? { view: 'side', share: views.side / known } : { view: 'front', share: views.front / known }
}

/**
 * Den Zyklus bewerten. `view` ist die Ansicht, die die Zählregel verlangt.
 * Reihenfolge: zu wenige Bilder → falsche Ansicht → unsichere Erkennung →
 * Merkmale (ein gemessenes, nicht erfülltes Merkmal entscheidet; ein nicht
 * messbares macht den Zyklus nicht bewertbar) → Phasenfolge.
 */
export function assessCycle(model: MotionModel, acc: ModelAccumulator, view: CameraView): CycleAssessment {
  const { view: seen, share } = majorityView(acc.views)
  const quality = {
    frames: acc.frames,
    visibility: acc.visN ? round2(acc.visSum / acc.visN) : null,
    view: seen,
    viewShare: round2(share),
  }
  const requirements: RequirementResult[] = model.requires.map((r) => {
    const v = takeValue(acc, r)
    return { id: r.id, signal: r.signal, take: r.take, op: r.op, bound: r.value, value: v == null ? null : round2(v), met: v == null ? null : r.op === 'atLeast' ? v >= r.value : v <= r.value }
  })
  const known = requirements.filter((r) => r.met != null)
  const fulfilment = known.length ? round2(known.filter((r) => r.met).length / known.length) : null
  const sequence = model.sequence.length ? acc.phases : null
  const out = (verdict: CycleAssessment['verdict'], reason: CycleAssessment['reason']): CycleAssessment => ({ verdict, reason, requirements, sequence, quality, fulfilment })
  const unassessable = (reason: UnassessableReason) => out('unassessable', reason)

  if (acc.frames < MIN_CYCLE_FRAMES) return unassessable('fewFrames')
  if (view !== 'any' && seen !== 'unclear' && seen !== view && share >= VIEW_CONFLICT_SHARE) return unassessable('view')
  if (quality.visibility != null && quality.visibility < MIN_MEAN_VISIBILITY) return unassessable('lowVisibility')
  const failed = requirements.find((r) => r.met === false)
  if (failed) return out('rejected', failed.id)
  if (requirements.some((r) => r.met == null)) return unassessable('occluded')
  if (model.sequence.length && acc.phase < model.sequence.length) {
    // Phasen, deren Signale nie messbar waren, sind verdeckt — nicht «falsch».
    const missing = model.sequence.slice(acc.phase).some((p) => p.when.some((c) => acc.ext[c.signal] == null))
    return missing ? unassessable('occluded') : out('rejected', 'sequence')
  }
  return out('counted', null)
}
