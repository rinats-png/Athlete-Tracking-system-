import { consentFor } from '@/domain/healthConsent'
import { categoryOf, deletedEntries } from '@/lib/health/sync'
import type { StoredAthlete } from '@/lib/store/localStore'
import type { HealthCategory } from '@/lib/store/schema'
import { heldRows } from './healthRun'
import { noteRemoval } from './retractionQueue'

/**
 * Einträge, die auf diesem Gerät fehlen und im Konto noch liegen: «wiederherstellen
 * oder endgültig löschen» (`healthRun.ts`). Bis zur Antwort holt sie niemand,
 * löscht sie niemand, und in keine Freigabe von hier kommen sie hinein.
 */
export interface MissingEntry {
  /** Kennung der Zeile. */
  row: string
  /** Kennung des Eintrags, mit seiner Art. */
  entryId: string
  /** `null`: braucht keine Einwilligung (Peak Week). */
  category: HealthCategory | null
  /** Er war hier, als dieses Gerät zuletzt alles gesehen hatte. Sonst kann ihn seither ein anderes erfasst haben. */
  sure: boolean
  /** Sein Tag, `''` ohne. */
  day: string
  /** Wann der Server die Zeile zuletzt bekam. */
  at: string
}

export function missingEntries(athlete: StoredAthlete): MissingEntry[] {
  const gone = deletedEntries(athlete)
  return heldRows(athlete.id).flatMap((held) => (gone.has(held.entryId) ? [] : [{ ...held, category: categoryOf(held.entryId) }]))
}

/**
 * Wonach zu fragen ist. Steht noch offen, ob die Einwilligung gilt, kommt diese
 * Frage zuerst (`ConsentPanel`): ein Nein räumt die Einträge mit. Nach einem
 * Widerruf räumt sie der nächste Abgleich.
 */
export const missingToAsk = (athlete: StoredAthlete): MissingEntry[] =>
  missingEntries(athlete).filter(({ category }) => category == null || !['open', 'withdrawn'].includes(consentFor(athlete.health, category).state))

/**
 * Was «Endgültig löschen» löscht und was es wiederherstellt. Angekreuzt ist
 * zuerst nur, was sicher schon hier war; `toggled` sind die Zeilen, bei denen der
 * Mensch das Kreuz umgestellt hat.
 */
export function splitMissing(ask: MissingEntry[], toggled: ReadonlySet<string>): { drop: MissingEntry[]; keep: MissingEntry[] } {
  const checked = (m: MissingEntry) => m.sure !== toggled.has(m.row)
  return { drop: ask.filter(checked), keep: ask.filter((m) => !checked(m)) }
}

/** Nach «Endgültig löschen» (`markEntriesGone`): auch in der Abschrift beim Trainer sollen sie nicht stehen bleiben. */
export function noteMissingDropped(athleteId: string, entryIds: string[]): void {
  const by = new Map<HealthCategory, string[]>()
  for (const entryId of entryIds) {
    const category = categoryOf(entryId)
    if (category) by.set(category, [...(by.get(category) ?? []), entryId.slice(entryId.indexOf(':') + 1)])
  }
  for (const [category, ids] of by) noteRemoval(athleteId, category, ids)
}
