import { samePerson, type ActiveWorkout, type Person } from '@/domain/activeWorkout'
import { PAIN_LOCK_DAYS } from '@/domain/adaptation'
import { localDay } from '@/domain/diary'
import { ageDays, draftTicks, looseReport, sameUnit, type PendingReport, type TickUnit } from '@/domain/pendingReport'
import { readActiveWorkout, writeActiveWorkout } from '@/lib/activeWorkout'
import { deviceAccount, mine } from '@/lib/deviceAccount'
import { readPendingReports, writePendingReports } from '@/lib/pendingReports'
import type { StoredTrainingBlock } from '@/lib/store/localStore'

/**
 * Der Haken «Beschwerden» im Player, je Athlet und Einheit sofort im Gerät
 * abgelegt: auch wenn die Einheit den Platz der laufenden nicht hat. Er liegt
 * bei den gemerkten Meldungen (ohne Nachfrage), damit Sperren, Löschen,
 * Umbenennung und Kontotrennung für ihn genauso gelten. `slot` trägt seine
 * Kennung: sonst hielte `addPendingReport` die Meldung einer verlassenen Einheit
 * für dieselbe, und mit dem Haken ginge auch sie.
 */
type TickOwner = Person & { trainingBlocks: StoredTrainingBlock[] }

export const painTickId = (unit: string, athlete: Person): string => `tick:${athlete.id}:${athlete.createdAt}:${unit}`

/** Die Einheit eines Schlüssels `sessionId[|Termin]` im Block, der sie führt; der laufende zuerst. */
function unitOf(athlete: TickOwner, key: string): TickUnit {
  const [sessionId, planned] = key.split('|')
  const has = (b: StoredTrainingBlock) => b.sessions.some((s) => s.id === sessionId)
  const block = athlete.trainingBlocks.find((b) => b.status === 'active' && has(b)) ?? athlete.trainingBlocks.find(has)
  return { blockId: block?.id ?? '', sessionId, weekday: block?.sessions.find((s) => s.id === sessionId)?.day ?? 0, rotation: block?.rotation === true, planned: planned ?? null }
}

const isTick = (r: PendingReport, athlete: Person, unit: TickUnit): boolean => {
  const prefix = painTickId('', athlete)
  return mine(r.owner) && r.id.startsWith(prefix) && sameUnit(r.id.slice(prefix.length), unit)
}

/** Haken, der im Player angekreuzt erscheint: nur solange er sperrt, sonst meldete «Fertig» längst vergangene Beschwerden neu. */
export const hasPainTick = (reports: PendingReport[], athlete: Person, unit: TickUnit): boolean => reports.some((r) => isTick(r, athlete, unit) && ageDays(r.day, localDay()) <= PAIN_LOCK_DAYS)

/** Steht der Haken dieser Einheit noch in einem Zwischenstand (auch unter einem anderen Termin)? */
export const draftHasPain = (w: ActiveWorkout | null, athlete: Person, unit: TickUnit): boolean =>
  draftTicks(w).some((t) => mine(t.unit.user) && (t.unit.athleteId == null || samePerson(t.unit, athlete)) && sameUnit(`${unit.blockId}|${t.key}`, unit))

export function setPainTick(athlete: Person, unit: TickUnit): void {
  const id = painTickId([unit.blockId, unit.sessionId, ...(unit.rotation || !unit.planned ? [] : [unit.planned])].join('|'), athlete)
  const all = readPendingReports()
  if (all.some((r) => r.id === id && mine(r.owner) && r.day === localDay())) return
  writePendingReports([...all.filter((r) => !(r.id === id && mine(r.owner))), { ...looseReport(id, athlete, deviceAccount(), localDay()), slot: id }])
}

/** Die Haken dieser Einheit aus der Ablage nehmen. */
export function removePainTicks(athlete: Person, unit: TickUnit): void {
  const all = readPendingReports()
  const rest = all.filter((r) => !isTick(r, athlete, unit))
  if (rest.length !== all.length) writePendingReports(rest)
}

/** Abgewählt: aus der Ablage und aus jedem Zwischenstand, sonst sperrte der Entwurf weiter. */
export function untickPain(athlete: Person, unit: TickUnit): void {
  removePainTicks(athlete, unit)
  const cur = readActiveWorkout()
  if (!cur) return
  let changed = false
  const clear = (w: ActiveWorkout): ActiveWorkout => {
    const parent = w.parent ? clear(w.parent) : undefined
    const hits = draftTicks({ ...w, parent: undefined }).filter((t) => mine(w.user) && (w.athleteId == null || samePerson(w, athlete)) && sameUnit(`${unit.blockId}|${t.key}`, unit))
    if (hits.length === 0) return { ...w, ...(parent ? { parent } : {}) }
    changed = true
    const data = structuredClone(w.data) as { finish?: { pain: boolean }; units?: Record<string, { finish: { pain: boolean } }> }
    for (const { key } of hits) {
      if (data.units?.[key]) data.units[key].finish.pain = false
      else if (data.units?.[unit.sessionId]) data.units[unit.sessionId].finish.pain = false
    }
    const shown = new URLSearchParams(w.path.split('?')[1] ?? '')
    if (data.finish && hits.some((t) => t.key === `${shown.get('s')}|${shown.get('d')}`)) data.finish.pain = false
    return { ...w, data, ...(parent ? { parent } : {}) }
  }
  const next = clear(cur)
  if (changed) writeActiveWorkout(next)
}

/** Ein Zwischenstand wurde gesichert und seine Angaben festgehalten: seine Haken sind damit verbraucht. */
export function consumePainTicks(saved: ActiveWorkout, athlete: TickOwner): void {
  for (const { key } of draftTicks({ ...saved, parent: undefined })) removePainTicks(athlete, unitOf(athlete, key))
}

/**
 * Bevor ein Zwischenstand ersetzt wird: Haken, die nur in ihm stehen (frühere
 * Fassung), ablegen. `next` ist, was an seine Stelle tritt.
 */
export function keepDraftTicks(cur: ActiveWorkout | null, next: ActiveWorkout, athletes: TickOwner[], activeAthleteId: string): void {
  for (const { unit, key } of draftTicks(cur)) {
    if ([next, next.parent].some((w) => w?.kind === 'plan' && w.startedAt === unit.startedAt) || !mine(unit.user)) continue
    const athlete = athletes.find((a) => (unit.athleteId ? samePerson(unit, a) : a.id === activeAthleteId))
    if (!athlete) continue
    setPainTick(athlete, unitOf(athlete, key))
  }
}
