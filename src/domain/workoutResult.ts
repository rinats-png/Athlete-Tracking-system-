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

// Erst mit den Bildschirmen gebraucht, steht darum ausserhalb des Startpakets: `workoutResultInput.ts`.
export { RESULT_LIMITS, EMPTY_RESULT, clampResult, invalidResultFields, totalReps, resultFields } from './workoutResultInput'
