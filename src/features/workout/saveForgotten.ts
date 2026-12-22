import i18n from 'i18next'
import { forgottenAssumedPlanned, type ActiveWorkout } from '@/domain/activeWorkout'
import { forgottenWorkout, setsOf } from '@/domain/forgottenWorkout'
import { REGISTRY_TO_LEGACY } from '@/data/library/legacyExerciseMap'
import { loadExtra } from '@/i18n'
import { readActiveWorkout, writeActiveWorkout } from '@/lib/activeWorkout'
import { newId, type StoredWorkout } from '@/lib/store/localStore'
import { writeAutoSaved } from '@/lib/workoutPrefs'

/**
 * Sichert eine vergessene Einheit ins Trainingslog und beendet sie
 * (`useForgottenWorkout`). Nur nachgeladen, wenn es dazu kommt.
 *
 * Ab Version 48 entsteht dazu eine Tagebuch-Einheit mit RPE «nicht erfasst»
 * (`rpeNotRecorded`): die Dauer steht im Tagebuch, eine Last nicht.
 */
export async function saveForgotten(w: ActiveWorkout, saveWorkout: (x: StoredWorkout, opts?: { rpeNotRecorded?: boolean; origin?: Pick<ActiveWorkout, 'kind' | 'path'> }) => void): Promise<void> {
  // Inzwischen gespeichert oder ersetzt: nichts tun.
  const cur = readActiveWorkout()
  if (!cur || cur.startedAt !== w.startedAt || cur.path !== w.path) return
  await loadExtra()
  const now = new Date()
  const entry = forgottenWorkout(cur, {
    id: newId(),
    now: now.toISOString(),
    newId,
    legacyOf: (id) => REGISTRY_TO_LEGACY[id],
    note: i18n.t('workout.forgotten.note'),
    notePlanned: i18n.t('workout.forgotten.notePlanned', { min: cur.plannedMin ?? 0 }),
  })
  if (entry) saveWorkout(entry, { rpeNotRecorded: true, origin: cur })
  writeActiveWorkout(null)
  if (entry) writeAutoSaved({ title: cur.title, minutes: entry.durationMin ?? 0, sets: setsOf(cur.data).length, planned: forgottenAssumedPlanned(cur, now.getTime()) })
}
