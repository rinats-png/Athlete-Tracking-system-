import type { Person } from '@/domain/activeWorkout'
import { localDay } from '@/domain/diary'
import { looseReport, type PendingReport } from '@/domain/pendingReport'
import { deviceAccount, mine } from '@/lib/deviceAccount'
import { readPendingReports, writePendingReports } from '@/lib/pendingReports'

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
