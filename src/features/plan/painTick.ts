import { samePerson, type ActiveWorkout, type Person } from '@/domain/activeWorkout'
import { localDay } from '@/domain/diary'
import { draftTicks, looseReport, type PendingReport } from '@/domain/pendingReport'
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
export const painTickId = (unit: string, athlete: Person): string => `tick:${athlete.id}:${athlete.createdAt}:${unit}`

export const hasPainTick = (reports: PendingReport[], id: string): boolean => reports.some((r) => r.id === id && mine(r.owner))

export function setPainTick(id: string, athlete: Person, on: boolean): void {
  const all = readPendingReports()
  if (hasPainTick(all, id) === on) return
  writePendingReports(on ? [...all, { ...looseReport(id, athlete, deviceAccount(), localDay()), slot: id }] : all.filter((r) => !(r.id === id && mine(r.owner))))
}

/**
 * Bevor ein Zwischenstand ersetzt wird: Haken, die nur in ihm stehen (frühere
 * Fassung), ablegen. `next` ist, was an seine Stelle tritt.
 */
export function keepDraftTicks(cur: ActiveWorkout | null, next: ActiveWorkout, athletes: (Person & { trainingBlocks: StoredTrainingBlock[] })[], activeAthleteId: string): void {
  for (const { unit, key } of draftTicks(cur)) {
    if ([next, next.parent].some((w) => w?.kind === 'plan' && w.startedAt === unit.startedAt) || !mine(unit.user)) continue
    const athlete = athletes.find((a) => (unit.athleteId ? samePerson(unit, a) : a.id === activeAthleteId))
    if (!athlete) continue
    const has = (b: StoredTrainingBlock) => b.sessions.some((s) => s.id === key.split('|')[0])
    // Dieselbe Kennung wie im Player, sonst liesse sich der Haken dort nicht wieder lösen.
    const block = athlete.trainingBlocks.find((b) => b.status === 'active' && has(b)) ?? athlete.trainingBlocks.find(has)
    // In der Rotation trägt der Player nur die Einheit, ohne Termin.
    const unitKey = block?.rotation ? key.split('|')[0] : key
    setPainTick(painTickId(`${block?.id ?? ''}|${unitKey}`, athlete), athlete, true)
  }
}
