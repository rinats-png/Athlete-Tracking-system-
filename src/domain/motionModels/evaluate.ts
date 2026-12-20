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
import type { CycleAssessment, PerspectiveStage, MotionModel, MotionRequirement, PhaseCondition, PhaseId, RequirementResult, UnassessableReason } from './types'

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
 * Anteil der eingeordneten Bilder, ab dem die GEGENTEILIGE Ansicht einen
 * Zyklus nicht bewertbar macht (Anteil an «seitlich» + «von vorn», wie bis
 * R12.2), bzw. — bei Modellen, die schräge Aufstellung nicht tragen — schräg
 * und gegenteilig zusammen (Anteil an allen eingeordneten Bildern, R12.2b).
 * Verarbeitungsgrenze: 0,6 = deutliche Mehrheit; «unklar» blockiert nicht.
 */
export const VIEW_CONFLICT_SHARE = 0.6
/**
 * Fenster nach der Zählung (s), in dem ein Merkmal mit `take: 'afterMax'`
 * erfüllt sein muss (R12.2b). Erkennungsparameter: beim Kettlebell Swing
 * schwebt die Glocke nach dem Strecken der Hüfte nach vorn bis etwa
 * Brusthöhe; das dauert bei üblichem Tempo (1–2 s je Schwung) weniger als
 * eine halbe Sekunde. 1 s lässt langsame Schwünge und eine verspätete
 * Zählung (Glättung) zu; der nächste Zyklus beendet das Fenster ohnehin.
 * Nicht an Aufnahmen vermessen.
 */
export const AFTER_WINDOW_S = 1
/**
 * Kleinste Kniebeugung (Grad), mit der `dropPerKnee` rechnet. Verarbeitungs-
 * grenze: darunter ist 1 − cos(Δ/2) fast null und der Quotient Rauschen; die
 * Kniebeuge-Regeln verlangen ohnehin mindestens 35° Umfang.
 */
export const DROP_PER_KNEE_MIN_DEG = 20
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
  /** Signale des zuletzt aufgenommenen Bilds; bei der Bewertung das Bild der Zählung (R12.2b). */
  last: Signals
  /** Zählwert (mit Vorzeichen der Regel, kleiner = tiefer) des Bilds, das den Umkehrpunkt stellt. */
  turnKey: number | null
  ext: Partial<Record<SignalId, Extremes>>
  /** `ext` im Bild des Umkehrpunkts: Extreme des ersten Wegs (`take: 'preTurnMax'`, R12.2b). */
  preTurn: Partial<Record<SignalId, Extremes>>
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
    last: {},
    turnKey: null,
    ext: {},
    preTurn: {},
    frames: 0,
    visSum: 0,
    visN: 0,
    views: { side: 0, front: 0, oblique: 0, unclear: 0 },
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
    last: vals,
    ...(isTurn ? { turn: vals, turnT: f.t, turnKey, preTurn: ext } : {}),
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

/** Merkmale, die erst nach der Zählung entschieden werden (`take: 'afterMax'`). */
export const afterRequirements = (model: MotionModel): MotionRequirement[] => model.requires.filter((r) => r.take === 'afterMax')

/** Wert eines Merkmals in diesem Zyklus; null, wenn nicht messbar (bei `afterMax`: erst nach der Zählung, `resolveAfter`). */
export function takeValue(acc: ModelAccumulator, r: Pick<MotionRequirement, 'signal' | 'take'>): number | null {
  const e = acc.ext[r.signal]
  const start = acc.start[r.signal]
  const level = LEVEL_SIGNALS.has(r.signal)
  const scale = level ? acc.startTorso : 1
  switch (r.take) {
    case 'end':
      return level ? null : (acc.last[r.signal] ?? null)
    case 'afterMax':
      return null
    case 'preTurnMax': {
      const p = acc.preTurn[r.signal]
      return p && !level ? robustMax(p) : null
    }
    case 'dropPerKnee': {
      // Knie in der Ausgangsstellung nicht messbar (Kamera nah, Knöchel am Bildrand): größter Kniewinkel
      // des Zyklus (Prüfstand R12.3, Strecksprung «Kamera nah»: sonst war der ganze Zyklus verdeckt).
      const kn = acc.ext.knee
      const k0 = acc.start.knee ?? (kn ? robustMax(kn) : null)
      const k1 = acc.turn.knee
      if (!e || start == null || !scale || k0 == null || k1 == null) return null
      const bend = Math.max(DROP_PER_KNEE_MIN_DEG, k0 - k1)
      return (start - robustMin(e)) / scale / (1 - Math.cos((bend * Math.PI) / 360))
    }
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

function result(r: MotionRequirement, v: number | null): RequirementResult {
  return { id: r.id, signal: r.signal, take: r.take, op: r.op, bound: r.value, value: v == null ? null : round2(v), met: v == null ? null : r.op === 'atLeast' ? v >= r.value : v <= r.value }
}

/** Überwiegende Ansicht unter den eingeordneten Bildern (seitlich, von vorn, schräg) und ihr Anteil. */
function majorityView(views: Record<FrameView, number>): { view: FrameView; share: number } {
  const known = views.side + views.front + views.oblique
  if (known === 0) return { view: 'unclear', share: 0 }
  const view: FrameView = views.side >= views.front && views.side >= views.oblique ? 'side' : views.front >= views.oblique ? 'front' : 'oblique'
  return { view, share: views[view] / known }
}

/**
 * Passt die Ansicht des Zyklus zur Regel? «view»: überwiegend die
 * gegenteilige Ansicht (Anteil an seitlich + vorn, wie bis R12.2);
 * «oblique»: das Modell trägt schräge Aufstellung nicht und schräg plus
 * gegenteilig überwiegen (R12.2b). null = bewertbar.
 */
function viewConflict(model: MotionModel, views: Record<FrameView, number>, want: CameraView): 'view' | 'oblique' | null {
  if (want === 'any') return null
  const opposite = want === 'side' ? views.front : views.side
  const sideFront = views.side + views.front
  if (sideFront > 0 && opposite / sideFront >= VIEW_CONFLICT_SHARE) return 'view'
  const known = sideFront + views.oblique
  if (!model.oblique.assessable && known > 0 && (opposite + views.oblique) / known >= VIEW_CONFLICT_SHARE) return 'oblique'
  return null
}

/**
 * Perspektivstufen (R12.19a). Schräg aufgenommene Zyklen eines Modells, das
 * schräg nicht voll auswertet (`oblique.assessable` falsch), sperren nicht
 * mehr pauschal: Sie werden über die Pflichtmerkmale bewertet und zählen,
 * wenn die Wiederholung selbst erkennbar ist; die Zusatzwerte entfallen
 * (`eingeschraenkteZusatzwerte`). Überwiegt die gegenteilige Ansicht, bleibt
 * der Zyklus nicht bewertbar (`eingeschraenktBeobachtbar`, Grund `view`).
 */
function perspectiveOf(conflict: 'view' | 'oblique' | null, reason: CycleAssessment['reason']): PerspectiveStage {
  if (conflict === 'view') return 'eingeschraenktBeobachtbar'
  if (reason === 'occluded' || reason === 'lowVisibility' || reason === 'fewFrames') return 'nichtBewertbar'
  return conflict === 'oblique' ? 'eingeschraenkteZusatzwerte' : 'zuverlaessig'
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
  const requirements: RequirementResult[] = model.requires.map((r) => result(r, takeValue(acc, r)))
  const known = requirements.filter((r) => r.met != null)
  const fulfilment = known.length ? round2(known.filter((r) => r.met).length / known.length) : null
  const sequence = model.sequence.length ? acc.phases : null
  const conflict = acc.frames < MIN_CYCLE_FRAMES ? null : viewConflict(model, acc.views, view)
  const out = (verdict: CycleAssessment['verdict'], reason: CycleAssessment['reason']): CycleAssessment => ({ verdict, reason, requirements, sequence, quality, fulfilment, perspective: perspectiveOf(conflict, reason) })
  const unassessable = (reason: UnassessableReason) => out('unassessable', reason)

  if (acc.frames < MIN_CYCLE_FRAMES) return unassessable('fewFrames')
  if (conflict === 'view') return unassessable(conflict)
  if (quality.visibility != null && quality.visibility < MIN_MEAN_VISIBILITY) return unassessable('lowVisibility')
  const failed = requirements.find((r) => r.met === false)
  if (failed) return out('rejected', failed.id)
  // Merkmale nach der Zählung sind hier offen (nicht «verdeckt»): `resolveAfter`.
  if (requirements.some((r) => r.met == null && r.take !== 'afterMax')) return unassessable('occluded')
  if (model.sequence.length && acc.phase < model.sequence.length) {
    // Phasen, deren Signale nie messbar waren, sind verdeckt — nicht «falsch».
    const missing = model.sequence.slice(acc.phase).some((p) => p.when.some((c) => acc.ext[c.signal] == null))
    return missing ? unassessable('occluded') : out('rejected', 'sequence')
  }
  return out('counted', null)
}

/**
 * Merkmale nach der Zählung (`take: 'afterMax'`) entscheiden (R12.2b).
 * `best`: größter Wert je Signal seit der Zählung (das Bild der Zählung
 * eingeschlossen). Solange `final` falsch ist, entscheidet nur ein
 * erfülltes Merkmal (dann zählt der Zyklus); mit `final` (Fenster vorbei,
 * nächster Zyklus, Satzende) entscheidet auch ein nicht erfülltes («passt
 * nicht») oder nie messbares («verdeckt»). null = weiter warten.
 */
export function resolveAfter(model: MotionModel, a: CycleAssessment, best: Signals, final: boolean): CycleAssessment | null {
  const after = afterRequirements(model)
  const byId = new Map(after.map((r) => [r, result(r, best[r.signal] ?? null)]))
  const requirements = a.requirements.map((q) => {
    const r = after.find((x) => x.id === q.id && x.signal === q.signal && x.take === q.take)
    return r ? (byId.get(r) as RequirementResult) : q
  })
  const results = [...byId.values()]
  const known = requirements.filter((r) => r.met != null)
  const fulfilment = known.length ? round2(known.filter((r) => r.met).length / known.length) : null
  if (results.every((r) => r.met === true)) return { ...a, requirements, fulfilment, verdict: 'counted', reason: null }
  if (!final) return null
  const failed = results.find((r) => r.met === false)
  if (failed) return { ...a, requirements, fulfilment, verdict: 'rejected', reason: failed.id }
  return { ...a, requirements, fulfilment, verdict: 'unassessable', reason: 'occluded' }
}
