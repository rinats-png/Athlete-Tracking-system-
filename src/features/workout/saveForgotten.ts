import i18n from 'i18next'
import { forgottenAssumedPlanned, lastActivity, type ActiveWorkout } from '@/domain/activeWorkout'
import { forgottenWorkout, setsOf } from '@/domain/forgottenWorkout'
import { catalogKeyOf } from '@/domain/catalogKey'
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
export async function saveForgotten(w: ActiveWorkout, saveWorkout: (x: StoredWorkout, opts?: { rpeNotRecorded?: boolean; origin?: Pick<ActiveWorkout, 'kind' | 'path'>; athleteId?: string }) => void): Promise<void> {
  // Inzwischen gespeichert oder ersetzt: nichts tun.
  const cur = readActiveWorkout()
  if (!cur || cur.startedAt !== w.startedAt || cur.path !== w.path) return
  await loadExtra()
  const now = new Date()
  // Ruht darunter eine Plan-Einheit, trägt sie die Sätze: ein Eintrag bis zur letzten Aktivität.
  const unit = cur.parent ? { ...cur.parent, lastActiveAt: lastActivity(cur) } : cur
  const entry = forgottenWorkout(unit, {
    id: newId(),
    now: now.toISOString(),
    newId,
    legacyOf: catalogKeyOf,
    note: i18n.t('workout.forgotten.note'),
    notePlanned: i18n.t('workout.forgotten.notePlanned', { min: unit.plannedMin ?? 0 }),
  })
  if (entry) saveWorkout(entry, { rpeNotRecorded: true, origin: cur, athleteId: cur.athleteId })
  writeActiveWorkout(null)
  if (entry) writeAutoSaved({ title: unit.title, minutes: entry.durationMin ?? 0, sets: setsOf(unit.data).length, planned: forgottenAssumedPlanned(unit, now.getTime()) })
}
