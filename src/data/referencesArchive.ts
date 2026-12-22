import { ruleIdOf, type ArchivedReference, type ReferenceEntry } from './referenceModel.ts'

/**
 * Frühere Fassungen von Referenzregeln, damit eine gespeicherte Einordnung mit
 * dem Stand nachrechenbar bleibt, nach dem sie entstanden ist.
 *
 * WANN HIER ETWAS DAZUKOMMT: sobald sich an einer Regel etwas ändert, das am
 * Ergebnis steht (Werte, Grenzen, Gruppe, Bindung), oder sie wegfällt. Dann
 *   1. die bisherige Fassung unverändert hierher, `until` = neuer Stand,
 *   2. `REFERENCE_VERSION` hochsetzen,
 *   3. `npm run check:refbase -- --stand` hält den neuen Stand fest.
 * `npm run check:refbase` bricht ab, wenn einer der Schritte fehlt.
 *
 * NICHT HIERHER gehören Werte, deren Nutzung nicht erlaubt ist. Die 31
 * zurückgezogenen Altvergleiche (`referencesWithdrawn.ts`) stehen deshalb
 * bewusst ohne Zahlen da und sind nicht nachrechenbar.
 */
export const ARCHIVED_REFERENCES: ArchivedReference[] = []

/** Die Fassung einer Regel zum Referenzstand `version`; null, wenn es sie nicht (mehr) mit Werten gibt. */
export function referenceAt(
  ruleId: string,
  version: string,
  active: readonly ReferenceEntry[],
  archive: readonly ArchivedReference[] = ARCHIVED_REFERENCES,
): ReferenceEntry | null {
  const former = archive.find((a) => ruleIdOf(a.entry) === ruleId && a.from <= version && version < a.until)
  return former?.entry ?? active.find((entry) => ruleIdOf(entry) === ruleId) ?? null
}
