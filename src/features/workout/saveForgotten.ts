import i18n from 'i18next'
import { forgottenAssumedPlanned, isForgotten, type ActiveWorkout } from '@/domain/activeWorkout'
import { forgottenWorkout, setsOf } from '@/domain/forgottenWorkout'
import { REGISTRY_TO_LEGACY } from '@/data/library/legacyExerciseMap'
import { loadExtra } from '@/i18n'
import { readActiveWorkout, writeActiveWorkout } from '@/lib/activeWorkout'
import { newId, type StoredWorkout } from '@/lib/store/localStore'
import { writeAutoSaved } from '@/lib/workoutPrefs'
import { plannedHandoff } from './useWorkoutSession'

/**
 * Sichert eine vergessene Einheit ins Trainingslog und beendet sie
 * (`useForgottenWorkout`). Nur nachgeladen, wenn es dazu kommt.
 *
 * Ab Version 48 entsteht dazu eine Tagebuch-Einheit mit RPE «nicht erfasst»
 * (`rpeNotRecorded`): die Dauer steht im Tagebuch, eine Last nicht.
 */
export async function saveForgotten(w: ActiveWorkout, saveWorkout: (x: StoredWorkout, opts?: { rpeNotRecorded?: boolean }) => boolean): Promise<void> {
  // Inzwischen gespeichert oder ersetzt: nichts tun.
  const before = readActiveWorkout()
  if (!before || before.startedAt !== w.startedAt || before.path !== w.path) return
  await loadExtra()
  const now = new Date()
  const cur = readActiveWorkout()
  if (!cur || cur.startedAt !== w.startedAt || cur.path !== w.path || !isForgotten(cur, now.getTime())) return
  const parent = plannedHandoff(cur)
  const source = parent ? { ...parent, lastActiveAt: cur.lastActiveAt ?? cur.startedAt } : cur
  const entry = forgottenWorkout(source, {
    id: newId(),
    now: now.toISOString(),
    newId,
    legacyOf: (id) => REGISTRY_TO_LEGACY[id],
    note: i18n.t('workout.forgotten.note'),
    notePlanned: i18n.t('workout.forgotten.notePlanned', { min: source.plannedMin ?? 0 }),
  })
  if (entry && !saveWorkout(entry, { rpeNotRecorded: true })) return
  writeActiveWorkout(null)
  if (entry) writeAutoSaved({ title: source.title, minutes: entry.durationMin ?? 0, sets: setsOf(source.data).length, planned: forgottenAssumedPlanned(source, now.getTime()) })
}
