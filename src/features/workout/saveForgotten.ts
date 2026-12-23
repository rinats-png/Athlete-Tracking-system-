import i18n from 'i18next'
import { forgottenAssumedPlanned, forgottenElapsedS, lastActivity, type ActiveWorkout } from '@/domain/activeWorkout'
import { forgottenWorkout, reportedFinish, setsOf } from '@/domain/forgottenWorkout'
import { catalogKeyOf } from '@/domain/catalogKey'
import { loadExtra } from '@/i18n'
import { readActiveWorkout, writeActiveWorkout } from '@/lib/activeWorkout'
import type { Refused } from '@/lib/store/foreignStore'
import { accountHere } from '@/lib/supabase/syncState'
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
 * `app` liefert den Stand beim Speichern, nicht den beim Antippen.
 *
 * Es wird gewartet (`saveWorkout`): beide Auslöser kommen nur über
 * `onceAcrossWindows` hierher, sonst speicherten sie zweimal.
 *
 * Ab Version 48 entsteht dazu eine Tagebuch-Einheit mit RPE «nicht erfasst»
 * (`rpeNotRecorded`): die Dauer steht im Tagebuch, eine Last nicht.
 *
 * Gibt es die Person im Bestand nicht (`here`), liegt der Eintrag als Sicherung
 * da, und das sagt der Hinweis über die Person. Gab es nichts zu sichern, steht
 * auch das da: eine Einheit verschwindet nie ohne ein Wort. Liess sich die
 * Sicherung nicht schreiben oder nahm der Bestand sie nicht an, bleibt die Einheit liegen (`false`).
 */
export async function saveForgotten(
  w: ActiveWorkout,
  saveWorkout: (x: StoredWorkout, opts?: { rpeNotRecorded?: boolean; origin?: Pick<ActiveWorkout, 'kind' | 'path' | 'athleteId'>; athleteId?: string }) => Promise<Refused>,
  { app, here = () => true, manual = false, rpe }: { app: () => Booker; here?: (athleteId: string | undefined) => boolean; manual?: boolean; rpe?: number },
): Promise<boolean> {
  await loadExtra()
  // Inzwischen gespeichert oder ersetzt: nichts tun.
  const same = (x: ActiveWorkout | null) => x != null && x.startedAt === w.startedAt && x.path === w.path
  const cur = readActiveWorkout()
  if (!cur || !same(cur)) return true
  const now = new Date()
  // Ruht darunter eine Plan-Einheit, trägt sie die Sätze: ein Eintrag bis zur letzten Aktivität.
  // Gehört sie jemand anderem (Trainer), werden beide getrennt gesichert.
  const fremd = cur.parent?.athleteId != null && cur.athleteId != null && cur.parent.athleteId !== cur.athleteId
  const units: ActiveWorkout[] = fremd ? [cur.parent!, { ...cur, parent: undefined }] : [cur.parent ? { ...cur.parent, lastActiveAt: lastActivity(cur) } : cur]
  let notice: AutoSaved | null = null
  let kept = false
  for (const [i, u] of units.entries()) {
    const who = u.athleteId ?? cur.athleteId
    const unit = { ...u, athleteId: who }
    const owner = unit.user ?? cur.user ?? accountHere()
    const finish = (unit.data as { finish?: { rpe?: unknown; minutes?: unknown } } | null)?.finish
    const given = (v: unknown, max: number) => (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= max ? v : undefined)
    const chosen = given(rpe, 10) ?? given(finish?.rpe, 10)
    const report = unit.kind === 'plan' ? reportedFinish(unit.data) : null
    const minutes = given(finish?.minutes, 600) ?? Math.min(600, Math.max(1, Math.round(forgottenElapsedS(unit, now.getTime()) / 60)))
    const sets = setsOf(unit.data)
    const planned = !manual && forgottenAssumedPlanned(unit, now.getTime())
    const book = () => (report && chosen != null ? bookUnit(app(), unit, { rpe: chosen, minutes }, i18n.t('workout.unitSave.note')) : false)
    const recorded = () => unitPlan(app(), unit).recorded
    // Ist der Termin schon erledigt, sichert das Trainingslog die Sätze, und zwar zuerst: nimmt der Bestand sie nicht
    // an, ist noch nichts ergänzt, und der nächste Versuch schreibt die Angaben nicht ein zweites Mal dazu.
    const later = report != null && chosen != null && recorded()
    let outcome = later ? false : book()
    if (outcome === 'refused') return false
    if (outcome === 'booked') {
      kept = true
      notice = { title: unit.title, minutes, sets: sets.length, planned, ...(manual ? { manual: true, rated: true } : {}), report: 'done', ...(sets.length === 0 ? { body: 'noSets' as const } : {}) }
    } else {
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
      const refused = entry && (await saveWorkout(entry, { rpeNotRecorded: entry.rpe == null, origin: unit, athleteId: who }))
      if (refused != null && refused !== 'kept') return false
      if (later && recorded()) outcome = book()
      // Das Training steht schon: die Angaben bleiben als Meldung liegen, sonst käme es beim nächsten Versuch doppelt.
      if (outcome === 'refused') {
        if (!entry) return false
        outcome = false
      }
      let told: AutoSaved['report'] = outcome === 'noted' ? 'noted' : undefined
      if (report && !outcome) {
        const { athleteId, block, sessionId, slot, day } = unitPlan(app(), unit)
        const { swaps } = unitLog(unit)
        writePendingReports([...readPendingReports(), { id: newId(), athleteId, owner, sessionId, blockId: block?.id ?? null, slot, day, at: now.toISOString(), title: unit.title, ...report, minutes, sets, swaps, workoutId: entry?.id ?? null, ask: block != null }])
        told = block ? 'ask' : 'gone'
      }
      if (entry || told) {
        kept = true
        if (here(who) && (!notice?.report || told)) notice = { title: unit.title, minutes: entry?.durationMin ?? 0, sets: sets.length, planned, ...(manual ? { manual: true, rated: entry?.rpe != null } : {}), ...(told ? { report: told } : {}), ...(entry ? {} : { body: 'none' as const }) }
      }
    }
    // Die ruhende ist gesichert: scheitert die andere, kommt sie beim nächsten Versuch nicht doppelt.
    if (i < units.length - 1 && same(readActiveWorkout())) writeActiveWorkout({ ...cur, parent: undefined })
  }
  if (!kept) notice = { title: cur.title, minutes: 0, sets: 0, empty: here(cur.athleteId) ? 'idle' : 'deleted' }
  // Während die Sicherung geschrieben wurde, kann schon die nächste Einheit begonnen haben.
  if (same(readActiveWorkout())) writeActiveWorkout(null)
  const account = cur.user ?? accountHere()
  if (notice) writeAutoSaved({ ...notice, ...(account ? { owner: account } : {}) })
  return true
}
