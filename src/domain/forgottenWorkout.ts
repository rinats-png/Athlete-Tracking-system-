import type { StoredWorkout } from '@/lib/store/localStore'
import { forgottenElapsedS, type ActiveWorkout } from './activeWorkout'
import { workoutFromSets, type SetLogEntry } from './setLog'

/**
 * Vergessene Einheit sichern (docs/training-starten.md, A8/F3).
 *
 * Nach drei Stunden ohne Aktivität wird die laufende Einheit beendet und mit
 * der bis zur letzten Aktivität erfassten Zeit ins Trainingslog geschrieben:
 * Dauer und erfasste Sätze. Eine Anstrengung (RPE) wird NICHT erfunden: Ab
 * Version 48 entsteht eine Tagebuch-Einheit mit RPE «nicht erfasst» (null
 * plus Kennzeichen, nie 0) und darum ohne Last (`saveWorkout` mit
 * `rpeNotRecorded`). Wer die RPE im Trainingslog nachträgt, bekommt an
 * derselben Stelle die Einheit samt Last. Eine geplante Einheit bleibt offen.
 *
 * Kein Satz und weniger als eine Minute: nichts zu sichern, nur beenden.
 *
 * Rein: Zeit, Kennungen und Notiz werden übergeben.
 */
export function forgottenWorkout(w: ActiveWorkout, ctx: { id: string; now: string; newId: () => string; legacyOf: (exerciseId: string) => string | undefined; note: string }): StoredWorkout | null {
  const seconds = forgottenElapsedS(w)
  const sets = setsOf(w.data)
  if (sets.length === 0 && seconds < 60) return null
  const day = new Date(w.lastActiveAt ?? w.startedAt).toISOString().slice(0, 10)
  const durationMin = Math.min(600, Math.max(1, Math.round(seconds / 60)))
  const fromSets = workoutFromSets(sets, { id: ctx.id, day, title: w.title, diarySessionId: '', now: ctx.now, newId: ctx.newId, legacyOf: ctx.legacyOf })
  return {
    id: ctx.id,
    day,
    title: w.title.slice(0, 60),
    exercises: fromSets?.exercises ?? [],
    durationMin,
    rpe: null,
    diarySessionId: null,
    note: ctx.note.slice(0, 500),
    createdAt: ctx.now,
    updatedAt: ctx.now,
  }
}

/** Erfasste Sätze aus dem Zwischenstand (Player und freies Training legen sie unter `sets` ab). */
export function setsOf(data: unknown): SetLogEntry[] {
  const list = (data as { sets?: unknown } | null)?.sets
  if (!Array.isArray(list)) return []
  return list.filter((s): s is SetLogEntry => !!s && typeof s === 'object' && typeof (s as SetLogEntry).set === 'number' && typeof (s as SetLogEntry).part === 'number' && typeof (s as SetLogEntry).name === 'string').slice(0, 160)
}
