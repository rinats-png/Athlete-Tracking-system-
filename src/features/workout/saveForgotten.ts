import i18n from 'i18next'
import { forgottenAssumedPlanned, lastActivity, type ActiveWorkout } from '@/domain/activeWorkout'
import { forgottenWorkout, setsOf } from '@/domain/forgottenWorkout'
import { catalogKeyOf } from '@/domain/catalogKey'
import { loadExtra } from '@/i18n'
import { readActiveWorkout, writeActiveWorkout } from '@/lib/activeWorkout'
import type { Refused } from '@/lib/store/foreignStore'
import { newId, type StoredWorkout } from '@/lib/store/localStore'
import { writeAutoSaved } from '@/lib/workoutPrefs'

/**
 * Sichert eine vergessene Einheit ins Trainingslog und beendet sie
 * (`useForgottenWorkout`). Nur nachgeladen, wenn es dazu kommt.
 *
 * Ab Version 48 entsteht dazu eine Tagebuch-Einheit mit RPE «nicht erfasst»
 * (`rpeNotRecorded`): die Dauer steht im Tagebuch, eine Last nicht.
 *
 * Gibt es die Person im Bestand nicht (`here`), liegt der Eintrag als Sicherung
 * da, und das sagt der Hinweis über die Person. Gab es nichts zu sichern, steht
 * auch das da: eine Einheit verschwindet nie ohne ein Wort. Liess sich die
 * Sicherung nicht schreiben, bleibt die Einheit liegen (`false`).
 */
export async function saveForgotten(w: ActiveWorkout, saveWorkout: (x: StoredWorkout, opts?: { rpeNotRecorded?: boolean; origin?: Pick<ActiveWorkout, 'kind' | 'path' | 'athleteId'>; athleteId?: string }) => Promise<Refused>, here: (athleteId: string | undefined) => boolean = () => true): Promise<boolean> {
  // Inzwischen gespeichert oder ersetzt: nichts tun.
  const same = (x: ActiveWorkout | null) => x != null && x.startedAt === w.startedAt && x.path === w.path
  const cur = readActiveWorkout()
  if (!cur || !same(cur)) return true
  await loadExtra()
  const now = new Date()
  // Ruht darunter eine Plan-Einheit, trägt sie die Sätze: ein Eintrag bis zur letzten Aktivität.
  // Gehört sie jemand anderem (Trainer), werden beide getrennt gesichert.
  const fremd = cur.parent?.athleteId != null && cur.athleteId != null && cur.parent.athleteId !== cur.athleteId
  const units: ActiveWorkout[] = fremd ? [cur.parent!, { ...cur, parent: undefined }] : [cur.parent ? { ...cur.parent, lastActiveAt: lastActivity(cur) } : cur]
  let notice: Parameters<typeof writeAutoSaved>[0] | null = null
  let kept = false
  for (const unit of units) {
    const who = unit.athleteId ?? cur.athleteId
    const entry = forgottenWorkout(unit, {
      id: newId(),
      now: now.toISOString(),
      newId,
      legacyOf: catalogKeyOf,
      note: i18n.t('workout.forgotten.note'),
      notePlanned: i18n.t('workout.forgotten.notePlanned', { min: unit.plannedMin ?? 0 }),
    })
    if (!entry) continue
    const refused = await saveWorkout(entry, { rpeNotRecorded: true, origin: unit, athleteId: who })
    if (refused != null && refused !== 'kept') return false
    kept = true
    if (here(who)) notice ??= { title: unit.title, minutes: entry.durationMin ?? 0, sets: setsOf(unit.data).length, planned: forgottenAssumedPlanned(unit, now.getTime()) }
  }
  if (!kept) notice = { title: cur.title, minutes: 0, sets: 0, empty: here(cur.athleteId) ? 'idle' : 'deleted' }
  // Während die Sicherung geschrieben wurde, kann schon die nächste Einheit begonnen haben.
  if (same(readActiveWorkout())) writeActiveWorkout(null)
  if (notice) writeAutoSaved(notice)
  return true
}
