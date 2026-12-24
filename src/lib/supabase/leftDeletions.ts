import type { DeletionMark } from '@/domain/syncRecords'
import type { StoredAthlete } from '@/lib/store/localStore'
import { localId, rowId } from './healthRowId'
import { readLeft, readSyncState, withMarks, writeLeft, writeSyncState } from './syncState'

/**
 * Was beim Wechsel des Bestands an Löschungen auf sein Konto wartet
 * (`leaveDeletions` in `syncState.ts`), soweit es nur der Abgleich braucht:
 * getrennt, damit es nicht im Startpaket liegt.
 */

/**
 * Der Bestand eines Teams verlässt dieses Gerät. Gesundheitseinträge hängen am
 * eigenen Konto: Was hier gelöscht und noch nicht gesendet ist, bleibt gelöscht,
 * wenn dieselbe Person im eigenen Bestand wieder hier ist.
 */
export function leaveTeamMarks(user: string, athletes: StoredAthlete[]): void {
  const left = readLeft(user)
  writeLeft(user, { ...left, marks: withMarks(left.marks, athletes) })
}
/** Der Abgleich gegen `pool` beginnt: wer dort noch zu löschen ist, gilt wieder als gelöscht, ausser jemand holte ihn inzwischen zurück (`here`). */
export function takeBackDeletions(user: string, pool: string, here: string[]): void {
  const left = readLeft(user)
  if ((left.pool ?? user) !== pool || Object.keys(left.deleted).length === 0) return
  const state = readSyncState()
  writeSyncState({ ...state, deleted: { ...Object.fromEntries(Object.entries(left.deleted).filter(([id]) => !here.includes(id))), ...state.deleted } })
  writeLeft(user, { ...left, deleted: {} })
}
/** Die gemerkten Löschmarken einer Person, die eben wieder auf dieses Gerät kommt. Die erste Person eines Teams ist jemand anderes. */
export const leftMarks = (user: string, athleteId: string): DeletionMark[] => readLeft(user).marks[rowId(athleteId)] ?? []
/** Sie stehen wieder im Bestand. */
export function dropLeftMarks(user: string, here: string[]): void {
  const left = readLeft(user)
  const marks = Object.fromEntries(Object.entries(left.marks).filter(([id]) => !here.includes(localId(id))))
  if (Object.keys(marks).length < Object.keys(left.marks).length) writeLeft(user, { ...left, marks })
}
