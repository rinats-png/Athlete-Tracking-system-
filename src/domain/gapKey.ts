/** Eigene Datei, damit die Auswertung nicht die Testanleitungen ins Startpaket zieht. */
import { getTest } from '@/data/testCatalog'
import { referencesForTest } from '@/domain/testModel'
import type { Rating } from '@/domain/rating'

/**
 * Warum es keine Stufe gibt, als i18n-Schlüssel. «Keine Referenz» gilt nur,
 * wenn für den Test wirklich keine hinterlegt ist — passt bloss keine Gruppe
 * zu Sportart, Alter oder Geschlecht, steht das da.
 */
export function gapKey(testSlug: string, gap: Rating['gap']): string {
  const test = getTest(testSlug)
  if ((gap ?? 'no_reference') === 'no_reference' && test && referencesForTest(test).length > 0) return 'prep.selfNoMatch'
  return `rating.gap.${gap ?? 'no_reference'}`
}
