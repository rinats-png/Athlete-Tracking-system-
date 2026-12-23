import i18n from 'i18next'
import { forgottenAssumedPlanned, forgottenElapsedS, lastActivity, type ActiveWorkout } from '@/domain/activeWorkout'
import { forgottenWorkout, reportedFinish, setsOf } from '@/domain/forgottenWorkout'
import { catalogKeyOf } from '@/domain/catalogKey'
import { loadExtra } from '@/i18n'
import { readActiveWorkout, writeActiveWorkout } from '@/lib/activeWorkout'
import { onceAcrossWindows } from '@/lib/personShown'
import type { Refused } from '@/lib/store/foreignStore'
import { deviceAccount } from '@/lib/deviceAccount'
import { newId, type StoredWorkout } from '@/lib/store/localStore'
import { writeAutoSaved, type AutoSaved } from '@/lib/workoutPrefs'
import { readPendingReports, writePendingReports } from '@/lib/pendingReports'
import { bookUnit, unitLog, unitPlan, type Booker } from './bookUnit'

/**
 * Sichert eine vergessene Einheit ins Trainingslog und beendet sie
 * (`useForgottenWorkout`). Nur nachgeladen, wenn es dazu kommt.
 *
 * `manual`: der Athlet beendet sie selbst (`SaveUnitButton`). Schon gewählte
 * Anstrengung und Dauer gehen in beiden Fällen mit. Sind Beschwerden oder
 * Rückmeldung eingetragen, speichert `book` sie an der Planerledigung; geht das
 * nicht (keine Anstrengung, Einheit gelöscht), bleiben sie auf dem Gerät.
 *
 * Ab Version 48 entsteht dazu eine Tagebuch-Einheit mit RPE «nicht erfasst»
 * (`rpeNotRecorded`): die Dauer steht im Tagebuch, eine Last nicht.
 *
 * Gibt es die Person im Bestand nicht (`here`), liegt der Eintrag als Sicherung
 * da, und das sagt der Hinweis über die Person. Gab es nichts zu sichern, steht
 * auch das da: eine Einheit verschwindet nie ohne ein Wort. Liess sich die
 * Sicherung nicht schreiben, bleibt die Einheit liegen (`false`).
 */
type Save = (x: StoredWorkout, opts?: { rpeNotRecorded?: boolean; origin?: Pick<ActiveWorkout, 'kind' | 'path' | 'athleteId'>; athleteId?: string }) => Promise<Refused>
type Options = { manual?: boolean; rpe?: number; app: Booker }

/** Von Hand und von selbst über dieselbe Sperre: zwei Auslöser speichern nicht zweimal. */
export const saveForgotten = (w: ActiveWorkout, saveWorkout: Save, options: Options): Promise<boolean> => onceAcrossWindows(`kydon-forgotten:${w.startedAt}`, () => save(w, saveWorkout, options))

async function save(w: ActiveWorkout, saveWorkout: Save, { manual = false, rpe, app }: Options): Promise<boolean> {
  await loadExtra()
  // Inzwischen gespeichert oder ersetzt: nichts tun.
  const same = (x: ActiveWorkout | null) => x != null && x.startedAt === w.startedAt && x.path === w.path
  const cur = readActiveWorkout()
  if (!cur || !same(cur)) return true
  const here = (id: string | undefined) => id == null || app.syncTarget.read().athletes.some((a) => a.id === id)
  const now = new Date()
  // Ruht darunter eine Plan-Einheit, trägt sie die Sätze: ein Eintrag bis zur letzten Aktivität.
  // Gehört sie jemand anderem (Trainer), werden beide getrennt gesichert.
  const fremd = cur.parent?.athleteId != null && cur.athleteId != null && cur.parent.athleteId !== cur.athleteId
  const units: ActiveWorkout[] = fremd ? [cur.parent!, { ...cur, parent: undefined }] : [cur.parent ? { ...cur.parent, lastActiveAt: lastActivity(cur) } : cur]
  let notice: AutoSaved | null = null
  let saved = false
  for (const unit of units) {
    const who = unit.athleteId ?? cur.athleteId
    const owner = unit.user ?? cur.user ?? deviceAccount()
    const finish = (unit.data as { finish?: { rpe?: unknown; minutes?: unknown } } | null)?.finish
    const given = (v: unknown, max: number) => (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= max ? v : undefined)
    const chosen = given(rpe, 10) ?? given(finish?.rpe, 10)
    const report = unit.kind === 'plan' ? reportedFinish(unit.data) : null
    const minutes = given(finish?.minutes, 600) ?? Math.min(600, Math.max(1, Math.round(forgottenElapsedS(unit, now.getTime()) / 60)))
    const sets = setsOf(unit.data)
    const planned = !manual && forgottenAssumedPlanned(unit, now.getTime())
    const outcome = report && chosen != null && !app.foreign && here(who) ? bookUnit(app, unit, { rpe: chosen, minutes }, i18n.t('workout.unitSave.note')) : false
    if (outcome === 'booked') {
      notice = { title: unit.title, minutes, sets: sets.length, planned, ...(manual ? { manual: true, rated: true } : {}), report: 'done', ...(sets.length === 0 ? { body: 'noSets' as const } : {}) }
      continue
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
    if (entry) {
      const refused = await saveWorkout(entry, { rpeNotRecorded: entry.rpe == null, origin: unit, athleteId: who })
      if (refused != null && refused !== 'kept') return false
      saved = true
    }
    let kept: AutoSaved['report'] = outcome === 'noted' ? 'noted' : undefined
    if (report && !outcome) {
      const { athleteId, block, sessionId, slot, day } = unitPlan(app, unit)
      const { swaps } = unitLog(unit)
      writePendingReports([...readPendingReports(), { id: newId(), athleteId, owner, sessionId, blockId: block?.id ?? null, slot, day, title: unit.title, ...report, minutes, sets, swaps, workoutId: entry?.id ?? null, ask: block != null }])
      kept = block ? 'ask' : 'gone'
    }
    if (!entry && !kept) continue
    // Über eine Sicherung für jemanden, den es hier nicht gibt, spricht der Hinweis über die Person.
    if (!here(who) && !kept) continue
    if (notice?.report && !kept) continue
    notice = { title: unit.title, minutes: entry?.durationMin ?? 0, sets: sets.length, planned, ...(manual ? { manual: true, rated: entry?.rpe != null } : {}), ...(kept ? { report: kept } : {}), ...(entry ? {} : { body: 'none' as const }) }
  }
  if (!saved && !notice) notice = { title: cur.title, minutes: 0, sets: 0, empty: here(cur.athleteId) ? 'idle' : 'deleted' }
  // Während die Sicherung geschrieben wurde, kann schon die nächste Einheit begonnen haben.
  if (same(readActiveWorkout())) writeActiveWorkout(null)
  if (notice) writeAutoSaved({ ...notice, ...((cur.user ?? deviceAccount()) ? { owner: (cur.user ?? deviceAccount())! } : {}) })
  return true
}
