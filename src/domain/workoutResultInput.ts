import type { WorkoutResult } from './workoutResult'

/** Teil von `workoutResult.ts`, den der Start nicht braucht. Von dort weitergereicht. */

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
