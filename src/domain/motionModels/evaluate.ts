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
import type { CycleAssessment, HintId, PerspectiveStage, MotionModel, MotionRequirement, PhaseCondition, PhaseId, RequirementResult, UnassessableReason } from './types'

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
/**
 * Adaptive Qualitätsbewertung (R12.19b): Ein Pflichtmerkmal, das nur knapp
 * verfehlt ist, während die benötigten Punkte im Mittel unsicher erkannt sind,
 * heißt «Erkennung unsicher» (nicht bewertbar), nicht «passt nicht». Die
 * Wiederholung zählt in beiden Fällen nicht; der Unterschied ist die Aussage.
 * Verarbeitungsgrenzen, nicht an Aufnahmen vermessen:
 * - `UNCERTAIN_VISIBILITY`: mittlere Sichtbarkeit unter 0,75 — zwischen der
 *   Grenze «nicht bewertbar» (0,6) und sicher erkannten Punkten (Prüfstand:
 *   0,9–1,0 ohne Störung).
 * - knapp = höchstens 5° (Winkel) bzw. 0,05 (Lagen in Rumpflängen,
 *   Verhältnisse) oder 5 % der Schwelle, je nachdem, was größer ist — etwa
 *   das Rauschen eines Merkmals bei Standardbedingungen im Prüfstand.
 */
export const UNCERTAIN_VISIBILITY = 0.75
const UNCERTAIN_DEG = 5
const UNCERTAIN_REL = 0.05
const DEGREE_SIGNALS: ReadonlySet<SignalId> = new Set<SignalId>(['knee', 'hip', 'elbow', 'shoulder', 'trunk'])
/** Toleranz «knapp verfehlt» eines Merkmals (s. `UNCERTAIN_VISIBILITY`). */
export const uncertainBand = (r: Pick<MotionRequirement, 'signal' | 'value'>): number =>
  Math.max(DEGREE_SIGNALS.has(r.signal) ? UNCERTAIN_DEG : UNCERTAIN_REL, UNCERTAIN_REL * Math.abs(r.value))
/**
 * Einarmige Übungen (R12.19b): Anteil der Bilder mit nur EINER erkannten Hand,
 * ab dem eine nicht erfüllte Bedingung der Arbeitshand «Arbeitshand nicht
 * erkannt» heißt. Verarbeitungsgrenze: die Hälfte — dann ist die zweite Hand
 * überwiegend nicht erkannt und die gemessene Hand kann die freie sein.
 */
export const ONE_HAND_SHARE = 0.5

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
  /** Bilder mit genau einer bzw. beiden erkannten Händen (R12.19b, einarmige Übungen). */
  oneHand?: number
  bothHands?: number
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
    oneHand: 0,
    bothHands: 0,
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
  const hands = vals.wristHeightMin != null ? 2 : vals.wristHeightMax != null ? 1 : 0
  return {
    ...acc,
    oneHand: (acc.oneHand ?? 0) + (hands === 1 ? 1 : 0),
    bothHands: (acc.bothHands ?? 0) + (hands === 2 ? 1 : 0),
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
  for (const r of model.requires) {
    out.add(r.signal)
    if (r.orSignal) out.add(r.orSignal)
  }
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
export function takeValue(acc: ModelAccumulator, req: Pick<MotionRequirement, 'signal' | 'take' | 'orSignal'>): number | null {
  // Ersatzsignal nur, wenn das eigentliche Signal im ganzen Zyklus fehlt.
  const r = req.orSignal && acc.ext[req.signal] == null && acc.ext[req.orSignal] != null ? { ...req, signal: req.orSignal } : req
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
    case 'preTurnRise': {
      // Anstieg bis zum Umkehrpunkt gegenüber dem Start (Richtung zählt: Senken ist kein Anstieg).
      const p = acc.preTurn[r.signal]
      return p && start != null && scale ? (robustMax(p) - start) / scale : null
    }
    case 'preTurnSpan': {
      const p = acc.preTurn[r.signal]
      return p && scale ? (robustMax(p) - robustMin(p)) / scale : null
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
  // Perspektivabhängige Merkmale (R12.19b): außerhalb ihrer Ansichten nicht bewertet.
  const requirements: RequirementResult[] = model.requires.map((r) => {
    if (r.views && !r.views.includes(seen)) return { ...result(r, null), skipped: 'view' as const, ...(r.advisory ? { advisory: true as const } : {}) }
    const q = result(r, takeValue(acc, r))
    return r.advisory ? { ...q, advisory: true as const } : q
  })
  // Was entscheidet: Pflichtmerkmale, nicht Hinweise und nicht übersprungene.
  const deciding = model.requires.map((r, i) => ({ r, q: requirements[i] })).filter(({ r, q }) => !r.advisory && !q.skipped)
  const known = deciding.filter(({ q }) => q.met != null)
  const fulfilment = known.length ? round2(known.filter(({ q }) => q.met).length / known.length) : null
  const sequence = model.sequence.length ? acc.phases : null
  const conflict = acc.frames < MIN_CYCLE_FRAMES ? null : viewConflict(model, acc.views, view)
  const hints: HintId[] = []
  for (const { r, q } of model.requires.map((r, i) => ({ r, q: requirements[i] }))) {
    if (r.advisory && q.met === false && r.id === 'seated' && !hints.includes('notSeated')) hints.push('notSeated')
    if (r.advisory && q.met === false && r.id === 'hipStill' && !hints.includes('hipMoves')) hints.push('hipMoves')
  }
  const out = (verdict: CycleAssessment['verdict'], reason: CycleAssessment['reason'], extra: HintId[] = []): CycleAssessment => {
    const h = [...hints, ...extra.filter((x) => !hints.includes(x))]
    return { verdict, reason, requirements, sequence, quality, fulfilment, perspective: perspectiveOf(conflict, reason), ...(h.length ? { hints: h } : {}) }
  }
  const unassessable = (reason: UnassessableReason, extra: HintId[] = []) => out('unassessable', reason, extra)

  if (acc.frames < MIN_CYCLE_FRAMES) return unassessable('fewFrames')
  if (conflict === 'view') return unassessable(conflict)
  if (quality.visibility != null && quality.visibility < MIN_MEAN_VISIBILITY) return unassessable('lowVisibility')
  const failed = deciding.find(({ q }) => q.met === false)
  if (failed) {
    // Einarmig (R12.19b): überwiegend nur eine Hand erkannt, und die erfüllt das Merkmal der
    // Arbeitshand nicht — wahrscheinlich ist die Arbeitshand verdeckt, nicht die Bewegung falsch.
    const handFrames = (acc.oneHand ?? 0) + (acc.bothHands ?? 0)
    if (model.laterality === 'unilateral' && failed.r.signal === 'wristHeightMax' && handFrames > 0 && (acc.oneHand ?? 0) / handFrames >= ONE_HAND_SHARE) return unassessable('workingHandMissing', ['workingHandMissing'])
    // Adaptive Qualitätsbewertung (R12.19b): knapp verfehlt bei unsicheren Punkten.
    const v = failed.q.value
    if (v != null && quality.visibility != null && quality.visibility < UNCERTAIN_VISIBILITY && Math.abs(v - failed.r.value) <= uncertainBand(failed.r)) {
      const i = model.requires.indexOf(failed.r)
      requirements[i] = { ...requirements[i], uncertain: true }
      return unassessable('lowVisibility', ['uncertainPoints'])
    }
    return out('rejected', failed.r.id)
  }
  // Merkmale nach der Zählung sind hier offen (nicht «verdeckt»): `resolveAfter`. Optionale entscheiden nicht.
  if (deciding.some(({ r, q }) => q.met == null && r.take !== 'afterMax' && !r.optional)) return unassessable('occluded')
  if (model.sequence.length && acc.phase < model.sequence.length) {
    // Phasen, deren Signale nie messbar waren, sind verdeckt — nicht «falsch».
    const missing = model.sequence.slice(acc.phase).some((p) => p.when.some((c) => acc.ext[c.signal] == null))
    if (missing) {
      const handFrames = (acc.oneHand ?? 0) + (acc.bothHands ?? 0)
      const oneHand = model.laterality === 'unilateral' && handFrames > 0 && (acc.oneHand ?? 0) / handFrames >= ONE_HAND_SHARE
      return oneHand ? unassessable('workingHandMissing', ['workingHandMissing']) : unassessable('occluded')
    }
    return out('rejected', 'sequence')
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
  const known = requirements.filter((r) => r.met != null && !r.advisory && !r.skipped)
  const fulfilment = known.length ? round2(known.filter((r) => r.met).length / known.length) : null
  if (results.every((r) => r.met === true)) return { ...a, requirements, fulfilment, verdict: 'counted', reason: null }
  if (!final) return null
  const failed = results.find((r) => r.met === false)
  if (failed) return { ...a, requirements, fulfilment, verdict: 'rejected', reason: failed.id }
  return { ...a, requirements, fulfilment, verdict: 'unassessable', reason: 'occluded' }
}
