import type { ClockSpec, ClockState } from './workoutClock'

/**
 * Ergebnis einer Einheit, das nach dem Beenden eingetragen wird
 * (docs/vollbild-workout.md, «Abschluss»): Runden, Wiederholungen, Strecke.
 *
 * Gemessenes kommt vorausgefüllt (Runden aus der Uhr, Strecke aus dem GPS),
 * alles ist korrigierbar. Leer heißt «nicht erfasst», nicht null. Es wird
 * nichts bewertet: das Ergebnis ist eine Angabe, kein Vergleich.
 *
 * Gespeichert wird an der Tagebuch-Einheit (ab Schema 46): Runden,
 * Wiederholungen gesamt, Strecke. Wiederholungen je Runde und zusätzliche
 * Wiederholungen (AMRAP «12 Runden + 5») sind nur Eingabehilfe.
 */
export interface WorkoutResult {
  rounds: number | null
  repsPerRound: number | null
  extraReps: number | null
  distanceM: number | null
}

export const RESULT_LIMITS: Record<keyof WorkoutResult, { min: number; max: number }> = {
  rounds: { min: 0, max: 1000 },
  repsPerRound: { min: 0, max: 1000 },
  extraReps: { min: 0, max: 10000 },
  distanceM: { min: 0, max: 1_000_000 },
}

export const EMPTY_RESULT: WorkoutResult = { rounds: null, repsPerRound: null, extraReps: null, distanceM: null }

const clampField = (k: keyof WorkoutResult, v: unknown): number | null => {
  if (v == null || v === '') return null
  const n = Number(v)
  if (!Number.isFinite(n)) return null
  const { min, max } = RESULT_LIMITS[k]
  return Math.round(Math.min(max, Math.max(min, n)))
}

/** Eingaben in die Grenzen bringen; Unbrauchbares wird «nicht erfasst». */
export function clampResult(r: Partial<Record<keyof WorkoutResult, unknown>>): WorkoutResult {
  return {
    rounds: clampField('rounds', r.rounds),
    repsPerRound: clampField('repsPerRound', r.repsPerRound),
    extraReps: clampField('extraReps', r.extraReps),
    distanceM: clampField('distanceM', r.distanceM),
  }
}

/** Getippte Felder, die so nicht gespeichert werden können. Leer ist gültig; Strecke in Metern darf Bruchteile haben. */
export function invalidResultFields(r: WorkoutResult): (keyof WorkoutResult)[] {
  return (Object.keys(RESULT_LIMITS) as (keyof WorkoutResult)[]).filter((k) => {
    const v = r[k]
    const { min, max } = RESULT_LIMITS[k]
    return v != null && !(v >= min && v <= max && (k === 'distanceM' || Number.isInteger(v)))
  })
}

/**
 * Wiederholungen gesamt: Runden × Wiederholungen je Runde + zusätzliche.
 * Ohne Wiederholungen je Runde zählen nur die zusätzlichen; ist beides leer,
 * ist das Ergebnis leer (nicht 0).
 */
export function totalReps(r: WorkoutResult): number | null {
  const perRound = r.repsPerRound != null && r.rounds != null ? r.rounds * r.repsPerRound : null
  if (perRound == null && r.extraReps == null) return null
  return Math.min(100000, (perRound ?? 0) + (r.extraReps ?? 0))
}

/** Die Felder, die an der Tagebuch-Einheit gespeichert werden (nur gesetzte). */
export function resultFields(r: WorkoutResult): { rounds?: number; reps?: number; distanceM?: number } {
  const reps = totalReps(r)
  return {
    ...(r.rounds != null ? { rounds: r.rounds } : {}),
    ...(reps != null ? { reps } : {}),
    ...(r.distanceM != null && r.distanceM > 0 ? { distanceM: r.distanceM } : {}),
  }
}

/**
 * Geschaffte Runden einer Rundenuhr: AMRAP zählt die angetippten Runden;
 * sonst alle fertigen Arbeitsphasen. Eine angebrochene Arbeitsphase zählt
 * nicht — wer sie mitzählen will, trägt sie im Abschluss ein.
 */
export function clockRoundsDone(spec: ClockSpec, state: ClockState | null, amrapRounds: number): number {
  if (spec.kind === 'amrap') return Math.max(0, amrapRounds)
  if (!state) return 0
  if (state.done) return spec.rounds
  return Math.max(0, state.round - (state.phase?.kind === 'work' || state.phase?.kind === 'prep' ? 1 : 0))
}

/**
 * Ergebnis an der Plan-Erledigung (Schema 47): dieselben Felder und Grenzen
 * wie an der Tagebuch-Einheit. Werte außerhalb werden in die Grenzen gebracht,
 * Unbrauchbares und Leeres fällt weg (leer = nicht erfasst).
 */
export function completionResultFields(r: { rounds?: unknown; reps?: unknown; distanceM?: unknown } | null | undefined): { rounds?: number; reps?: number; distanceM?: number } {
  if (!r) return {}
  const clamp = (v: unknown, max: number, int: boolean): number | null => {
    if (v == null || v === '') return null
    const n = Number(v)
    if (!Number.isFinite(n)) return null
    const c = Math.min(max, Math.max(0, n))
    return int ? Math.round(c) : c
  }
  const rounds = clamp(r.rounds, 1000, true)
  const reps = clamp(r.reps, 100000, true)
  const distanceM = clamp(r.distanceM, 1_000_000, false)
  return { ...(rounds != null ? { rounds } : {}), ...(reps != null ? { reps } : {}), ...(distanceM != null ? { distanceM } : {}) }
}
