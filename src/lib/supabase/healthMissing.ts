import { consentFor } from '@/domain/healthConsent'
import { categoryOf, deletedEntries, healthRecords } from '@/lib/health/sync'
import type { StoredAthlete } from '@/lib/store/localStore'
import type { HealthCategory } from '@/lib/store/schema'
import { changedSinceDrop, dropAsSeen, heldRows, type HeldRow } from './healthRun'
import { noteRemoval } from './retractionQueue'

/**
 * Einträge, die auf diesem Gerät fehlen und im Konto noch liegen: «wiederherstellen
 * oder endgültig löschen» (`healthRun.ts`). Bis zur Antwort holt sie niemand,
 * löscht sie niemand, und in keine Freigabe von hier kommen sie hinein.
 *
 * Und umgekehrt (`lost`): Einträge, die hier liegen und deren Zeile im Konto fehlt.
 * Bis zur Antwort legt sie niemand wieder an.
 */
export interface MissingEntry extends HeldRow {
  /** `null`: braucht keine Einwilligung (Peak Week). */
  category: HealthCategory | null
}

export function missingEntries(athlete: StoredAthlete): MissingEntry[] {
  const gone = deletedEntries(athlete)
  const here = new Set(healthRecords(athlete).map((record) => record.entryId))
  const changed = changedSinceDrop(athlete.id)
  const settled = (held: HeldRow) => (held.lost ? !here.has(held.entryId) : gone.has(held.entryId) && !changed(held.row, held.at))
  return heldRows(athlete.id).flatMap((held) => (settled(held) ? [] : [{ ...held, category: categoryOf(held.entryId) }]))
}

/**
 * Wonach zu fragen ist. Steht noch offen, ob die Einwilligung gilt, kommt diese
 * Frage zuerst (`ConsentPanel`): ein Nein räumt die Einträge mit. Nach einem
 * Widerruf räumt sie der nächste Abgleich.
 */
export const missingToAsk = (athlete: StoredAthlete): MissingEntry[] =>
  missingEntries(athlete).filter(({ category }) => category == null || !['open', 'withdrawn'].includes(consentFor(athlete.health, category).state))

/** Was der Mensch bei einer Zeile gewählt hat, und zu welcher Fassung. */
export type MissingChoice = Pick<MissingEntry, 'at'> & { drop: boolean }

/**
 * Was «Endgültig löschen» löscht und was es wiederherstellt. `lines`: was nur
 * zusammen wählbar ist. Mehrere Einträge sind es, wenn sie auf dem Bildschirm
 * gleich aussehen: niemand soll einen davon löschen, ohne zu wissen welchen.
 *
 * Ohne eigene Wahl ist angekreuzt, was sicher schon hier war und allein steht.
 * Ändert sich eine Zeile, während die Frage steht, kann ihr Kreuz nur verschwinden:
 * ein gesetztes galt der Fassung von vorher.
 */
export function splitMissing(lines: MissingEntry[][], chosen: ReadonlyMap<string, MissingChoice>): { drop: MissingEntry[]; keep: MissingEntry[] } {
  const checked = (line: MissingEntry[]) =>
    line.every((m) => {
      const choice = chosen.get(m.row)
      return choice ? choice.drop && choice.at === m.at : m.sure && line.length === 1
    })
  return { drop: lines.filter(checked).flat(), keep: lines.filter((line) => !checked(line)).flat() }
}

/**
 * Zu «Endgültig löschen», vor der Löschmarke (`markEntriesGone`): gelöscht wird nur
 * die Fassung, die der Mensch vor sich hatte, und auch in der Abschrift beim Trainer
 * soll sie nicht stehen bleiben.
 */
export function noteMissingDropped(athleteId: string, entries: MissingEntry[]): void {
  dropAsSeen(athleteId, entries)
  const by = new Map<HealthCategory, string[]>()
  for (const { entryId } of entries) {
    const category = categoryOf(entryId)
    if (category) by.set(category, [...(by.get(category) ?? []), entryId.slice(entryId.indexOf(':') + 1)])
  }
  for (const [category, ids] of by) noteRemoval(athleteId, category, ids)
}
