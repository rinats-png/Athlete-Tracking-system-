/**
 * Hinweise erkennen (R12.8): aus dem, was der Zähler und das Bewegungsmodell
 * schon liefern — gezählte Wiederholungen (`Rep`), nicht gezählte Zyklen
 * mit Grund, Rauschen, Tempoverlust mit Fehlerband —, dazu optional
 * Merkmale und Beobachtungen aus R12.6/R12.7 (gegen den Vertrag geprüft)
 * und frühere Sätze (R12.9).
 *
 * Ergebnis sind KANDIDATEN mit ihren Belegen (Bestätigungen, Qualität,
 * Messfehler). Ob und wann einer gezeigt wird, entscheidet `plan.ts`.
 *
 * Bestätigung heißt hier: die Bedingung gilt an den LETZTEN Wiederholungen
 * bzw. Zyklen ohne Unterbrechung. Eine einzelne Abweichung zwischendurch
 * bestätigt nichts; eine Wiederholung ohne Abweichung beendet die Folge.
 *
 * Rein: alles kommt über Parameter, die Rechnung hängt nur davon ab.
 */
import { ANGLES, anglePoints, type BodyPoint, type CameraExercise, type TechniqueCriterion } from '@/data/cameraExercises'
import type { CameraVelocityLoss, Rep, SkippedCycle } from '@/domain/repCounter'
import type { TempoBands } from '@/domain/repTempo'
import type { ReferenceRepsV1 } from '@/domain/referenceReps'
import type { CycleAssessment } from '@/domain/motionModels/types'
import { SIGNAL_POINTS } from '@/domain/motionModels/signals'
import type { BiomechView, Observation } from '@/domain/biomech/types'
import { readObservations, readRepFeatures, type ContractIssue } from './contract'
import { compareWithHistory, type HistoryComparison, type PastSet } from './history'
import { observeFeatures, observeRom, observeSides, observeTempo, repQuality, type ObservationFamily, type RepObservation, type SideObservation } from './observe'
import { MIN_OBSERVATION_QUALITY, UNCERTAIN_FACTOR } from './catalog'
import type { CatalogHintId, HintCandidate, HintId } from './types'

export interface DetectInput {
  rule: Pick<CameraExercise, 'id' | 'view' | 'count' | 'conditions'> & Partial<Pick<CameraExercise, 'firstPhase'>>
  reps: readonly Rep[]
  skipped: readonly SkippedCycle[]
  /** Rauschen des Rohwerts der Zählgröße (`counterQuality().noiseDeg`), Einheit der Zählgröße; null = unbekannt. */
  noise: number | null
  velocityLoss: CameraVelocityLoss | null
  /**
   * Messunsicherheit der Tempokenngrößen (R12.19c, `tempoBandsFor`); teuer,
   * der Aufrufer rechnet sie einmal je Satz. Ohne sie: Tempo «nicht bestimmbar».
   */
  tempoBands?: TempoBands | null
  /**
   * Eigene Referenzwiederholungen aus der Kalibrierung (R12.19c,
   * `domain/referenceReps.ts`) für genau diese Übung, Ansicht und dieses
   * Modell; Vergleichsbasis, keine Idealausführung. Ohne sie entfällt der
   * Vergleich.
   */
  reference?: ReferenceRepsV1 | null
  /** Jetzt (s, Zeitbasis des Zählers); für Hinweise ohne Wiederholung (Licht). */
  t?: number
  /** Sekunden ohne Unterbrechung zu dunkel (die Oberfläche misst die Helligkeit); 0 = ausreichend. */
  lowLightS?: number
  /** Sichtbare Technikkriterien (`criteriaForSession`); ungeprüfte hält die Planung außerhalb der Vorschau zurück. */
  criteria?: readonly TechniqueCriterion[]
  /** Optional aus R12.6: Merkmale je Wiederholung (wird gegen den Vertrag geprüft). */
  repFeatures?: unknown
  /** Optional aus R12.6/R12.7: Beobachtungen (wird gegen den Vertrag geprüft). */
  observations?: unknown
  /** Familie je Merkmalskennung (Katalog von R12.6); ohne Eintrag kein Hinweis aus diesem Merkmal. */
  families?: Readonly<Record<string, ObservationFamily>>
  /** Optional: frühere Sätze derselben Regel (R12.9) und das Datum dieses Satzes. */
  history?: { past: readonly PastSet[]; date: string; unit: 'deg' | 'percent'; view?: BiomechView }
}

export interface Detection {
  candidates: HintCandidate[]
  rom: ReturnType<typeof observeRom>
  tempo: ReturnType<typeof observeTempo>
  features: RepObservation[]
  sides: SideObservation[]
  external: Observation[]
  history: HistoryComparison | null
  issues: ContractIssue[]
}

const BODY_ORDER: readonly BodyPoint[] = ['nose', 'shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle']
const ordered = (ps: Iterable<BodyPoint>): BodyPoint[] => {
  const set = new Set(ps)
  return BODY_ORDER.filter((p) => set.has(p))
}

interface Cycle {
  endT: number
  rep: Rep | null
  assessment: CycleAssessment | null
}

/** Gezählte und nicht gezählte Zyklen in zeitlicher Folge; das Abfangen nach einem Sprung gehört zum Sprung. */
function timeline(reps: readonly Rep[], skipped: readonly SkippedCycle[]): Cycle[] {
  return [
    ...reps.map((r) => ({ endT: r.endT, rep: r, assessment: r.assessment })),
    ...skipped.filter((k) => k.assessment.reason !== 'landing').map((k) => ({ endT: k.endT, rep: null, assessment: k.assessment })),
  ].sort((a, b) => a.endT - b.endT)
}

/** Die letzten Einträge in Folge, für die `pred` gilt. */
function trailing<T>(xs: readonly T[], pred: (x: T, last: T) => boolean): T[] {
  if (xs.length === 0) return []
  const last = xs[xs.length - 1]
  const out: T[] = []
  for (let i = xs.length - 1; i >= 0 && pred(xs[i], last); i--) out.unshift(xs[i])
  return out
}

const unassessable = (c: Cycle, ...reasons: string[]) => c.assessment?.verdict === 'unassessable' && reasons.includes(c.assessment.reason ?? '')
const minQuality = (qs: (number | null)[]): number | null => (qs.length === 0 || qs.some((q) => q == null) ? null : Math.min(...(qs as number[])))

function captureCandidates(input: DetectInput, cycles: Cycle[]): HintCandidate[] {
  const out: HintCandidate[] = []
  const countPoints = anglePoints(ANGLES[input.rule.count])
  const base = (id: CatalogHintId, run: Cycle[], points: BodyPoint[]): HintCandidate => ({
    id,
    confirmations: run.length,
    quality: null,
    beyondError: null,
    uncertain: false,
    reps: run.flatMap((c) => (c.rep ? [c.rep.index] : [])),
    at: run[run.length - 1].endT,
    points,
    params: points.length ? { parts: points } : {},
  })
  if (input.rule.view !== 'any') {
    const run = trailing(cycles, (c) => unassessable(c, 'view'))
    if (run.length) out.push(base(input.rule.view === 'side' ? 'capture.viewSide' : 'capture.viewFront', run, []))
  }
  const vis = trailing(cycles, (c) => unassessable(c, 'occluded', 'lowVisibility') || (c.rep != null && !c.rep.timed))
  if (vis.length) {
    const parts = new Set<BodyPoint>()
    for (const c of vis) {
      const unmeasured = c.assessment?.verdict === 'unassessable' && c.assessment.reason === 'occluded' ? c.assessment.requirements.filter((r) => r.met == null) : []
      if (unmeasured.length) for (const r of unmeasured) SIGNAL_POINTS[r.signal].forEach((p) => parts.add(p))
      else countPoints.forEach((p) => parts.add(p))
    }
    out.push(base('capture.visibility', vis, ordered(parts)))
  }
  const few = trailing(cycles, (c) => unassessable(c, 'fewFrames'))
  if (few.length) out.push(base('capture.fewFrames', few, []))
  if ((input.lowLightS ?? 0) > 0) {
    out.push({ id: 'capture.light', confirmations: input.lowLightS ?? 0, quality: null, beyondError: null, uncertain: false, reps: [], at: input.t ?? cycles.at(-1)?.endT ?? 0, points: [], params: {} })
  }
  return out
}

/** Folge am Ende: über dem Messfehler und in dieselbe Richtung wie die letzte Beobachtung. */
const sameDirectionRun = <T extends { delta: number; beyondError: boolean }>(xs: readonly T[]): T[] => trailing(xs, (x, last) => last.beyondError && x.beyondError && Math.sign(x.delta) === Math.sign(last.delta) && x.delta !== 0)

function romCandidate(run: readonly RepObservation[], points: BodyPoint[], at: number, feature?: string): HintCandidate | null {
  if (run.length === 0) return null
  const last = run[run.length - 1]
  return {
    id: last.delta < 0 ? 'obs.romReduced' : 'obs.romIncreased',
    confirmations: run.length,
    quality: minQuality(run.map((o) => o.quality)),
    beyondError: true,
    uncertain: run.some((o) => o.uncertain),
    reps: run.flatMap((o) => o.reps),
    at: last.at ?? at,
    points,
    params: { delta: last.delta, u: last.u, n: run.length, ...(feature ? { feature } : {}) },
  }
}

/** Je Kennung der stärkste Kandidat: mehr Bestätigungen, dann spätere Belegung, dann Kennung des Merkmals. */
function strongest(cs: HintCandidate[]): HintCandidate[] {
  const by = new Map<HintId, HintCandidate>()
  for (const c of cs) {
    const o = by.get(c.id)
    const better = !o || c.confirmations > o.confirmations || (c.confirmations === o.confirmations && (c.at > o.at || (c.at === o.at && (c.params.feature ?? '') < (o.params.feature ?? ''))))
    if (better) by.set(c.id, c)
  }
  return [...by.values()]
}

/** Punkte einer Positionsbedingung (für die Hervorhebung eines Technikurteils). */
function conditionPoints(rule: DetectInput['rule'], feature: string): BodyPoint[] {
  const c = rule.conditions.find((x) => x.feature === feature)
  if (!c) return []
  const t = c.test
  return ordered(t.kind === 'rise' ? [t.point.point, ...t.scale] : [t.a.point, t.b.point])
}

export function detectHints(input: DetectInput): Detection {
  const cycles = timeline(input.reps, input.skipped)
  const lastT = input.t ?? cycles.at(-1)?.endT ?? 0
  const countPoints = ordered(anglePoints(ANGLES[input.rule.count]))
  const issues: ContractIssue[] = []
  const rf = readRepFeatures(input.repFeatures)
  const ex = readObservations(input.observations)
  issues.push(...rf.issues, ...ex.issues)
  const families = input.families ?? {}

  const candidates: HintCandidate[] = captureCandidates(input, cycles)

  // Umfang: Zählwinkel, dazu Merkmale der Familie «rom» (R12.6) und Beobachtungen gegen den Satzbeginn.
  const rom = observeRom(input.reps, input.noise)
  const features = observeFeatures(rf.ok, families)
  const romCands: HintCandidate[] = []
  const c0 = romCandidate(sameDirectionRun(rom.obs), countPoints, lastT)
  if (c0) romCands.push(c0)
  const byFeature = new Map<string, RepObservation[]>()
  for (const o of features) byFeature.set(`${o.featureId}|${o.side ?? ''}`, [...(byFeature.get(`${o.featureId}|${o.side ?? ''}`) ?? []), o])
  for (const list of byFeature.values()) {
    const c = romCandidate(sameDirectionRun(list), countPoints, lastT, list[0].featureId)
    if (c) romCands.push(c)
  }
  // Fremde Beobachtungen: Qualität aus den Merkmalen derselben Wiederholungen; ohne sie bleibt sie unbekannt.
  const featureQuality = (id: string, reps: number[]): number | null => {
    const qs = reps.map((n) => {
      const fs = rf.ok.find((r) => r.rep === n)?.features.filter((f) => f.id === id) ?? []
      return fs.length ? Math.min(...fs.map((f) => f.quality)) : null
    })
    return minQuality(qs)
  }
  const sideCands: HintCandidate[] = []
  for (const o of ex.ok) {
    const fam = families[o.featureId]
    if (!o.beyondError || !fam) continue
    const reps = [...new Set(o.reps)].sort((a, b) => a - b)
    const common = { confirmations: reps.length, quality: featureQuality(o.featureId, reps), beyondError: true, uncertain: false, reps, at: lastT, points: countPoints, params: { delta: o.delta, n: reps.length, feature: o.featureId } }
    if (fam === 'rom' && o.reference === 'setStart' && o.delta !== 0) romCands.push({ ...common, id: o.delta < 0 ? 'obs.romReduced' : 'obs.romIncreased' })
    // Seitenunterschied: gegen den Satzbeginn oder die Kalibrierung (R12.7); frühere Einheiten rechnet `history.ts`.
    if (fam === 'sideDiff' && o.reference !== 'previousSession') sideCands.push({ ...common, id: 'obs.sideDiff', points: [] })
  }
  // Nie «kleiner» und «größer» aus zwei Quellen zugleich: es gilt die Richtung der stärksten Belegung.
  const romBest = strongest(romCands).sort((a, b) => b.confirmations - a.confirmations || b.at - a.at || a.id.localeCompare(b.id))
  if (romBest.length) candidates.push(romBest[0])

  // Tempo: nur aus der Zählung mit dem Fehlerband des Bestands. Das Tempo ist
  // Grad/s — wird der Umfang kleiner, sinkt es auch bei gleicher Dauer. «Langsamer»
  // nur an Wiederholungen, deren Umfang nachweislich im Messfehler des Satzbeginns
  // liegt; sonst sind Tempo und Umfang nicht zu trennen (kein Tempohinweis).
  const tempo = observeTempo(input.reps, input.velocityLoss)
  const romSteady = new Set(rom.obs.filter((o) => !o.beyondError).flatMap((o) => o.reps))
  const slower = trailing(tempo.obs, (x) => x.beyondError && x.delta < 0 && x.reps.every((n) => romSteady.has(n)))
  if (slower.length) {
    const last = slower[slower.length - 1]
    candidates.push({
      id: 'obs.tempoSlower',
      confirmations: slower.length,
      quality: minQuality(slower.map((o) => o.quality)),
      beyondError: true,
      uncertain: slower.some((o) => o.uncertain),
      reps: slower.flatMap((o) => o.reps),
      at: last.at ?? lastT,
      points: countPoints,
      params: { percent: Math.round(-last.delta), band: Math.round(last.u), n: slower.length },
    })
  }

  // Seiten: nur aus Merkmalen mit linker und rechter Seite (die Zählung sieht eine Seite).
  const sides = observeSides(rf.ok)
  const bySide = new Map<string, SideObservation[]>()
  for (const o of sides) bySide.set(o.featureId, [...(bySide.get(o.featureId) ?? []), o])
  for (const [id, list] of bySide) {
    const run = sameDirectionRun(list)
    if (!run.length) continue
    const last = run[run.length - 1]
    sideCands.push({ id: 'obs.sideDiff', confirmations: run.length, quality: Math.min(...run.map((o) => o.quality)), beyondError: true, uncertain: run.some((o) => o.uncertain), reps: run.map((o) => o.rep), at: lastT, points: [], params: { delta: last.delta, u: last.u, n: run.length, feature: id } })
  }
  candidates.push(...strongest(sideCands))

  // Technikurteile: nur Kriterien mit Quelle; Merkmal «nicht erreicht» an den letzten Wiederholungen in Folge.
  for (const c of input.criteria ?? []) {
    const run = trailing(input.reps, (r) => r.features[c.feature] === false)
    if (!run.length) continue
    candidates.push({
      id: `tech.${c.id}`,
      confirmations: run.length,
      quality: minQuality(run.map(repQuality)),
      beyondError: null,
      uncertain: true,
      reps: run.map((r) => r.index),
      at: run[run.length - 1].endT,
      points: conditionPoints(input.rule, c.feature),
      params: { criterion: c.id, n: run.length },
      review: c.review,
    })
  }

  // Frühere Einheiten: Urteil über `judgeChange` (Regel 7), Richtung ohne Wertung.
  let history: HistoryComparison | null = null
  if (input.history) {
    history = compareWithHistory({ ruleId: input.rule.id, unit: input.history.unit, view: input.history.view, date: input.history.date, reps: input.reps }, input.history.past)
    // Qualität: die Wiederholungen, die ins Satzmittel eingehen (`currentSetMeans`), haben die Mindestqualität.
    const qs = input.reps.map(repQuality).filter((q): q is number => q != null && q >= MIN_OBSERVATION_QUALITY)
    for (const line of history.lines) {
      if (line.metric === 'duration' || (line.verdict !== 'higher' && line.verdict !== 'lower') || line.changePercent == null) continue
      const key = `${line.metric === 'rom' ? 'rom' : 'tempo'}${line.verdict === 'higher' ? 'Higher' : 'Lower'}ThanBefore`
      candidates.push({
        id: `obs.${key}` as CatalogHintId,
        confirmations: line.n,
        quality: qs.length ? Math.min(...qs) : null,
        beyondError: true,
        uncertain: line.detectablePercent != null && Math.abs(line.changePercent) <= UNCERTAIN_FACTOR * line.detectablePercent,
        reps: input.reps.map((r) => r.index),
        at: lastT,
        points: countPoints,
        params: { percent: line.changePercent, band: line.detectablePercent ?? undefined, date: line.previousDate ?? undefined },
      })
    }
  }

  return { candidates, rom, tempo, features, sides, external: ex.ok, history, issues }
}
