import { type WorkoutKind, type ActiveWorkout, validPlannedMin, workoutElapsedS } from './activeWorkout'

/** Teil von `activeWorkout.ts`, den der Start nicht braucht. Von dort weitergereicht. */

export function startWorkout(input: { kind: WorkoutKind; title: string; path: string; now: number; data?: unknown; plannedMin?: number | null; athleteId?: string; athleteCreatedAt?: string }): ActiveWorkout {
  return { v: 1, kind: input.kind, title: input.title.slice(0, 80), path: input.path, startedAt: input.now, pausedMs: 0, pausedAt: null, restEnd: null, data: input.data ?? null, lastActiveAt: input.now, ...(validPlannedMin(input.plannedMin) ? { plannedMin: input.plannedMin } : {}), ...(input.athleteId ? { athleteId: input.athleteId } : {}), ...(input.athleteCreatedAt ? { athleteCreatedAt: input.athleteCreatedAt } : {}) }
}

/** Aktivität vermerken (nie rückwärts). */
export function touchWorkout(w: ActiveWorkout, now: number): ActiveWorkout {
  return { ...w, lastActiveAt: Math.max(w.lastActiveAt ?? w.startedAt, now) }
}

export function pauseWorkout(w: ActiveWorkout, now: number): ActiveWorkout {
  return w.pausedAt != null ? w : { ...w, pausedAt: now }
}

export function resumeWorkout(w: ActiveWorkout, now: number): ActiveWorkout {
  return w.pausedAt == null ? w : { ...w, pausedMs: w.pausedMs + Math.max(0, now - w.pausedAt), pausedAt: null }
}

/** Eingetragene Dauer: ganze Minuten von 1 bis 600. Alles andere wird abgelehnt, nie umgedeutet. */
export const validMinutes = (v: number): boolean => Number.isInteger(v) && v >= 1 && v <= 600

/** Lesbarer Teil einer Tagebuch-Notiz ohne die Kennung davor; leer, wenn nichts dahinter steht. */
export const shownNote = (note: string): string => (/^plan:\S/.test(note) ? note.split(' · ').slice(1).join(' · ') : note.replace(/^frei:/, '')).trim()

/** Gemessene Dauer in ganzen Minuten für das Tagebuch (1..600). */
export function measuredMinutes(w: Pick<ActiveWorkout, 'startedAt' | 'pausedMs' | 'pausedAt'>, now: number): number {
  return Math.min(600, Math.max(1, Math.round(workoutElapsedS(w, now) / 60)))
}
