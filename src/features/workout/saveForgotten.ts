import i18n from 'i18next'
import { forgottenAssumedPlanned, forgottenElapsedS, lastActivity, type ActiveWorkout } from '@/domain/activeWorkout'
import { forgottenWorkout, reportedFinish, setsOf } from '@/domain/forgottenWorkout'
import { catalogKeyOf } from '@/domain/catalogKey'
import { loadExtra } from '@/i18n'
import { readActiveWorkout, writeActiveWorkout } from '@/lib/activeWorkout'
import { newId, type StoredWorkout } from '@/lib/store/localStore'
import { writeAutoSaved } from '@/lib/workoutPrefs'

/**
 * Sichert eine vergessene Einheit ins Trainingslog und beendet sie
 * (`useForgottenWorkout`). Nur nachgeladen, wenn es dazu kommt.
 *
 * `manual`: der Athlet beendet sie selbst (`SaveUnitButton`). Schon gewählte
 * Anstrengung und Dauer gehen dann mit. Sind Beschwerden oder Rückmeldung
 * eingetragen, speichert `book` die Einheit wie den Abschluss (mit RPE).
 *
 * Ab Version 48 entsteht dazu eine Tagebuch-Einheit mit RPE «nicht erfasst»
 * (`rpeNotRecorded`): die Dauer steht im Tagebuch, eine Last nicht.
 */
export async function saveForgotten(w: ActiveWorkout, saveWorkout: (x: StoredWorkout, opts?: { rpeNotRecorded?: boolean; origin?: Pick<ActiveWorkout, 'kind' | 'path'>; athleteId?: string }) => void, { manual = false, rpe, book }: { manual?: boolean; rpe?: number; book?: (unit: ActiveWorkout, entry: { rpe: number; minutes: number }) => boolean } = {}): Promise<void> {
  await loadExtra()
  // Inzwischen gespeichert oder ersetzt: nichts tun. Von hier bis zum Löschen
  // ohne Warten, damit zwei Auslöser nicht zweimal speichern.
  const cur = readActiveWorkout()
  if (!cur || cur.startedAt !== w.startedAt || cur.path !== w.path) return
  const now = new Date()
  // Ruht darunter eine Plan-Einheit, trägt sie die Sätze: ein Eintrag bis zur letzten Aktivität.
  // Gehört sie jemand anderem (Trainer), werden beide getrennt gesichert.
  const fremd = cur.parent?.athleteId != null && cur.athleteId != null && cur.parent.athleteId !== cur.athleteId
  const units: ActiveWorkout[] = fremd ? [cur.parent!, { ...cur, parent: undefined }] : [cur.parent ? { ...cur.parent, lastActiveAt: lastActivity(cur) } : cur]
  let notice: Parameters<typeof writeAutoSaved>[0] | null = null
  for (const unit of units) {
    const finish = manual ? (unit.data as { finish?: { rpe?: unknown; minutes?: unknown } } | null)?.finish : undefined
    const given = (v: unknown, max: number) => (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= max ? v : undefined)
    const chosen = manual ? (given(rpe, 10) ?? given(finish?.rpe, 10)) : undefined
    // Beschwerden oder Rückmeldung eingetragen: wie beim Abschluss speichern (`bookUnit.ts`).
    if (book && chosen != null && reportedFinish(unit.data)) {
      const minutes = given(finish?.minutes, 600) ?? Math.min(600, Math.max(1, Math.round(forgottenElapsedS(unit, now.getTime()) / 60)))
      if (book(unit, { rpe: chosen, minutes })) {
        notice ??= { title: unit.title, minutes, sets: setsOf(unit.data).length, planned: false, manual: true, rated: true }
        continue
      }
    }
    const entry = forgottenWorkout(unit, {
      rpe: chosen,
      minutes: given(finish?.minutes, 600),
      id: newId(),
      now: now.toISOString(),
      newId,
      legacyOf: catalogKeyOf,
      note: i18n.t(manual ? 'workout.unitSave.note' : 'workout.forgotten.note'),
      notePlanned: manual ? undefined : i18n.t('workout.forgotten.notePlanned', { min: unit.plannedMin ?? 0 }),
    })
    if (!entry) continue
    saveWorkout(entry, { rpeNotRecorded: entry.rpe == null, origin: unit, athleteId: unit.athleteId ?? cur.athleteId })
    notice ??= { title: unit.title, minutes: entry.durationMin ?? 0, sets: setsOf(unit.data).length, planned: !manual && forgottenAssumedPlanned(unit, now.getTime()), ...(manual ? { manual: true, rated: entry.rpe != null } : {}) }
  }
  writeActiveWorkout(null)
  if (notice) writeAutoSaved(notice)
}
