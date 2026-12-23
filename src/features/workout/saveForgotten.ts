import i18n from 'i18next'
import { forgottenAssumedPlanned, forgottenElapsedS, lastActivity, personAbsent, type ActiveWorkout } from '@/domain/activeWorkout'
import { forgottenWorkout, reportedFinish, setsOf, unreadSetsOf, viewedOnly } from '@/domain/forgottenWorkout'
import { looseReport } from '@/domain/pendingReport'
import { localDay } from '@/domain/diary'
import { catalogKeyOf } from '@/domain/catalogKey'
import { loadExtra } from '@/i18n'
import { readActiveWorkout, writeActiveWorkout } from '@/lib/activeWorkout'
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
 */
export async function saveForgotten(w: ActiveWorkout, saveWorkout: (x: StoredWorkout, opts?: { rpeNotRecorded?: boolean; origin?: Pick<ActiveWorkout, 'kind' | 'path'>; athleteId?: string }) => void, { manual = false, rpe, app }: { manual?: boolean; rpe?: number; app: Booker }): Promise<void> {
  await loadExtra()
  // Texte nicht angekommen (kein Netz, Neuladen mittendrin): von selbst nichts sichern, sonst stünden
  // Schlüssel in der Notiz. Die Einheit bleibt liegen, der nächste Durchgang holt es nach. Von Hand
  // Gesichertes wartet nicht: es kommt ohne den Satz, Unlesbares steht dann nackt da.
  const texts = i18n.exists('workout.forgotten.note')
  if (!texts && !manual) return
  const say = (key: string, o: Record<string, unknown> = {}) => (texts ? i18n.t(key, o) : '')
  // Inzwischen gespeichert oder ersetzt: nichts tun. Von hier bis zum Löschen
  // ohne Warten, damit zwei Auslöser nicht zweimal speichern.
  const cur = readActiveWorkout()
  if (!cur || cur.startedAt !== w.startedAt || cur.path !== w.path) return
  const now = new Date()
  // Ruht darunter eine Plan-Einheit, trägt sie die Sätze: ein Eintrag bis zur letzten Aktivität.
  // Gehört sie jemand anderem (Trainer), werden beide getrennt gesichert.
  const differs = (a?: string, b?: string) => a != null && b != null && a !== b
  const fremd = cur.parent != null && (differs(cur.parent.athleteId, cur.athleteId) || differs(cur.parent.athleteCreatedAt, cur.athleteCreatedAt))
  const all: ActiveWorkout[] = fremd ? [cur.parent!, { ...cur, parent: undefined }] : [cur.parent ? { ...cur.parent, lastActiveAt: lastActivity(cur) } : cur]
  // Liegt ihre Person gerade nicht vor (anderer Bestand), bleibt die Einheit liegen, bis sie zurück ist.
  const units = all.filter((u) => !personAbsent(u, app.athletes))
  if (units.length === 0) return
  const stays = all.find((u) => !units.includes(u)) ?? null
  let notice: AutoSaved | null = null
  for (const unit of units) {
    const owner = unit.user ?? cur.user ?? deviceAccount()
    const finish = (unit.data as { finish?: { rpe?: unknown; minutes?: unknown } } | null)?.finish
    const given = (v: unknown, max: number) => (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= max ? v : undefined)
    const chosen = given(rpe, 10) ?? given(finish?.rpe, 10)
    const report = unit.kind === 'plan' ? reportedFinish(unit.data) : null
    const minutes = given(finish?.minutes, 600) ?? Math.min(600, Math.max(1, Math.round(forgottenElapsedS(unit, now.getTime()) / 60)))
    const sets = setsOf(unit.data)
    // Abgehakte Sätze, deren Zahl nicht zu lesen war: sie fehlen im Trainingslog, die Notiz nennt sie wörtlich.
    const unread = unreadSetsOf(unit.data)
    const noted = (text: string) => (unread.length > 0 ? `${text} ${say('workout.unitSave.unread', { sets: unread.join('; ') }) || unread.join('; ')}`.trim() : text)
    const planned = !manual && forgottenAssumedPlanned(unit, now.getTime())
    // Verlassene Einheiten zuerst: ihre Entwürfe verschwinden mit dieser.
    const person = app.athletes.find((a) => a.id === unitPlan(app, unit).athleteId)
    const left = unit.kind === 'plan' && person ? keepLeftPain(unit.data, unit.path, person, owner, localDay(new Date(unit.lastActiveAt ?? unit.startedAt)), i18n.t) : []
    // Was festgehalten ist, liegt nicht zusätzlich als Haken im Gerät: sonst wäre die nächste Runde vorangekreuzt.
    const consume = () => { if (person) consumePainTicks(unit, person) }
    const leftKept: AutoSaved['report'] = left.length === 0 ? undefined : left.includes('ask') ? 'ask' : 'loose'
    const outcome = report && chosen != null ? bookUnit(app, unit, { rpe: chosen, minutes }, noted(say('workout.unitSave.note'))) : false
    if (outcome === 'booked') {
      consume()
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
    if (entry) saveWorkout(entry, { rpeNotRecorded: entry.rpe == null, origin: unit, athleteId: unit.athleteId ?? cur.athleteId })
    let kept: AutoSaved['report'] = outcome === 'noted' ? 'noted' : undefined
    if (loose) {
      addPendingReport(looseReport(newId(), person!, owner, localDay(new Date(unit.lastActiveAt ?? unit.startedAt))))
      kept = 'loose'
    } else if (report && !outcome) {
      const { athleteId, block, sessionId, slot, day } = unitPlan(app, unit)
      const { swaps } = unitLog(unit)
      const createdAt = app.athletes.find((a) => a.id === athleteId)?.createdAt
      addPendingReport({ id: newId(), athleteId, ...(createdAt ? { athleteCreatedAt: createdAt } : {}), owner, sessionId, blockId: block?.id ?? null, slot, day, title: unit.title, ...report, minutes, sets, swaps, workoutId: entry?.id ?? null, ask: block != null })
      kept = block ? 'ask' : 'gone'
    }
    consume()
    kept ??= leftKept
    if (!entry && !kept) continue
    if (notice?.report && !kept) continue
    notice = { title: unit.title, minutes: entry?.durationMin ?? 0, sets: sets.length, planned, ...(manual ? { manual: true, rated: entry?.rpe != null } : {}), ...(kept ? { report: kept } : {}), ...(entry ? {} : { body: 'none' as const }) }
  }
  writeActiveWorkout(stays)
  if (notice) writeAutoSaved({ ...notice, ...((cur.user ?? deviceAccount()) ? { owner: (cur.user ?? deviceAccount())! } : {}) })
}
