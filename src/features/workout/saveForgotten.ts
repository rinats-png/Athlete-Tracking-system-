import i18n from 'i18next'
import { forgottenAssumedPlanned, forgottenElapsedS, lastActivity, personAbsent, type ActiveWorkout } from '@/domain/activeWorkout'
import { forgottenWorkout, reportedFinish, setsOf, unreadSetsOf, viewedOnly } from '@/domain/forgottenWorkout'
import { looseReport } from '@/domain/pendingReport'
import { localDay } from '@/domain/diary'
import { catalogKeyOf } from '@/domain/catalogKey'
import { loadExtra } from '@/i18n'
import { readActiveWorkout, writeActiveWorkout } from '@/lib/activeWorkout'
import type { Refused } from '@/lib/store/foreignStore'
import { deviceAccount } from '@/lib/deviceAccount'
import { newId, type StoredWorkout } from '@/lib/store/localStore'
import { writeAutoSaved, type AutoSaved } from '@/lib/workoutPrefs'
import { addPendingReport } from '@/lib/pendingReports'
import { consumePainTicks } from '@/features/plan/painTick'
import { keepLeftPain } from './keepLeftPain'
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
export async function saveForgotten(w: ActiveWorkout, saveWorkout: (x: StoredWorkout, opts?: { rpeNotRecorded?: boolean; origin?: Pick<ActiveWorkout, 'kind' | 'path' | 'athleteId'>; athleteId?: string }) => Promise<Refused>, { manual = false, rpe, app, here = () => true, deleted = false }: { manual?: boolean; rpe?: number; app: Booker; here?: (athleteId: string | undefined) => boolean; deleted?: boolean }): Promise<boolean> {
  await loadExtra()
  // Texte nicht angekommen (kein Netz, Neuladen mittendrin): von selbst nichts sichern, sonst stünden
  // Schlüssel in der Notiz. Die Einheit bleibt liegen, der nächste Durchgang holt es nach. Von Hand
  // Gesichertes wartet nicht: es kommt ohne den Satz, Unlesbares steht dann nackt da.
  const texts = i18n.exists('workout.forgotten.note')
  if (!texts && !manual) return true
  const say = (key: string, o: Record<string, unknown> = {}) => (texts ? i18n.t(key, o) : '')
  // Inzwischen gespeichert oder ersetzt: nichts tun. Zwei Auslöser zugleich verhindert die
  // Sperre über alle Fenster (`onceAcrossWindows`) bei beiden Aufrufern.
  const same = (x: ActiveWorkout | null) => x != null && x.startedAt === w.startedAt && x.path === w.path
  const cur = readActiveWorkout()
  if (!cur || !same(cur)) return true
  const now = new Date()
  // Ruht darunter eine Plan-Einheit, trägt sie die Sätze: ein Eintrag bis zur letzten Aktivität.
  // Gehört sie jemand anderem (Trainer), werden beide getrennt gesichert.
  const differs = (a?: string, b?: string) => a != null && b != null && a !== b
  const fremd = cur.parent != null && (differs(cur.parent.athleteId, cur.athleteId) || differs(cur.parent.athleteCreatedAt, cur.athleteCreatedAt))
  const all: ActiveWorkout[] = fremd ? [cur.parent!, { ...cur, parent: undefined }] : [cur.parent ? { ...cur.parent, lastActiveAt: lastActivity(cur) } : cur]
  // Liegt ihre Person gerade nicht vor (anderer Bestand), bleibt die Einheit liegen, bis sie zurück ist.
  // Ist sie gelöscht (`deleted`), kommt sie nicht zurück: was die Einheit enthält, wird eine Sicherung.
  const units = deleted ? all : all.filter((u) => !personAbsent(u, app.athletes))
  if (units.length === 0) return true
  const stays = all.find((u) => !units.includes(u)) ?? null
  let notice: AutoSaved | null = null
  let kept = false
  for (const unit of units) {
    const who = unit.athleteId ?? cur.athleteId
    const owner = unit.user ?? cur.user ?? deviceAccount()
    const finish = (unit.data as { finish?: { rpe?: unknown; minutes?: unknown } } | null)?.finish
    const given = (v: unknown, max: number) => (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= max ? v : undefined)
    const chosen = given(rpe, 10) ?? given(finish?.rpe, 10)
    // Beschwerden sperren die Steigerung einer Person. Gibt es sie nicht mehr, gehen sie an niemand anderen.
    const report = unit.kind === 'plan' && here(who) ? reportedFinish(unit.data) : null
    const minutes = given(finish?.minutes, 600) ?? Math.min(600, Math.max(1, Math.round(forgottenElapsedS(unit, now.getTime()) / 60)))
    const sets = setsOf(unit.data)
    // Abgehakte Sätze, deren Zahl nicht zu lesen war: sie fehlen im Trainingslog, die Notiz nennt sie wörtlich.
    const unread = unreadSetsOf(unit.data)
    const noted = (text: string) => (unread.length > 0 ? `${text} ${say('workout.unitSave.unread', { sets: unread.join('; ') }) || unread.join('; ')}`.trim() : text)
    const planned = !manual && forgottenAssumedPlanned(unit, now.getTime())
    // Verlassene Einheiten zuerst: ihre Entwürfe verschwinden mit dieser.
    const person = here(who) ? app.athletes.find((a) => a.id === unitPlan(app, unit).athleteId) : undefined
    const left = unit.kind === 'plan' && person ? keepLeftPain(unit.data, unit.path, person, owner, localDay(new Date(unit.lastActiveAt ?? unit.startedAt)), i18n.t) : []
    // Was festgehalten ist, liegt nicht zusätzlich als Haken im Gerät: sonst wäre die nächste Runde vorangekreuzt.
    const consume = () => { if (person) consumePainTicks(unit, person) }
    const leftKept: AutoSaved['report'] = left.length === 0 ? undefined : left.includes('ask') ? 'ask' : 'loose'
    const outcome = report && chosen != null ? bookUnit(app, unit, { rpe: chosen, minutes }, noted(say('workout.unitSave.note'))) : false
    if (outcome === 'booked') {
      consume()
      kept = true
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
      note: noted(say(manual ? 'workout.unitSave.note' : 'workout.forgotten.note')),
      notePlanned: manual ? undefined : noted(say('workout.forgotten.notePlanned', { min: unit.plannedMin ?? 0 })),
    })
    // Nur angesehen: nichts eingetragen und keine Zeit vergangen. Dann gehören die Beschwerden zu keiner Einheit, sperren aber.
    const loose = !manual && !cur.parent && !entry && report?.pain === true && person != null && viewedOnly(unit.data)
    if (entry) {
      const refused = await saveWorkout(entry, { rpeNotRecorded: entry.rpe == null, origin: unit, athleteId: who })
      if (refused != null && refused !== 'kept') return false
      kept = true
      // Als Sicherung abgelegt: das sagt der Hinweis über die Person.
      if (!here(who)) continue
    }
    let said: AutoSaved['report'] = outcome === 'noted' ? 'noted' : undefined
    if (loose) {
      addPendingReport(looseReport(newId(), person!, owner, localDay(new Date(unit.lastActiveAt ?? unit.startedAt))))
      said = 'loose'
    } else if (report && !outcome) {
      const { athleteId, block, sessionId, slot, day } = unitPlan(app, unit)
      const { swaps } = unitLog(unit)
      const createdAt = app.athletes.find((a) => a.id === athleteId)?.createdAt
      addPendingReport({ id: newId(), athleteId, ...(createdAt ? { athleteCreatedAt: createdAt } : {}), owner, sessionId, blockId: block?.id ?? null, slot, day, title: unit.title, ...report, minutes, sets, swaps, workoutId: entry?.id ?? null, ask: block != null })
      said = block ? 'ask' : 'gone'
    }
    consume()
    said ??= leftKept
    if (said) kept = true
    if (!entry && !said) continue
    if (notice?.report && !said) continue
    notice = { title: unit.title, minutes: entry?.durationMin ?? 0, sets: sets.length, planned, ...(manual ? { manual: true, rated: entry?.rpe != null } : {}), ...(said ? { report: said } : {}), ...(entry ? {} : { body: 'none' as const }) }
  }
  if (!kept && !manual) notice = { title: cur.title, minutes: 0, sets: 0, empty: here(cur.athleteId) ? 'idle' : 'deleted' }
  // Während die Sicherung geschrieben wurde, kann schon die nächste Einheit begonnen haben.
  if (same(readActiveWorkout())) writeActiveWorkout(stays)
  if (notice) writeAutoSaved({ ...notice, ...((cur.user ?? deviceAccount()) ? { owner: (cur.user ?? deviceAccount())! } : {}) })
  return true
}
