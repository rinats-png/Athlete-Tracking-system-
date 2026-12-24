import { notAborted } from '@/domain/protocolMatch'
import { getTest } from '@/data/testCatalog'
import type { ReferenceComparison } from '@/data/references'
import { selectForResult, type RatingContext, type RatingGap, type RatingLevel } from '@/domain/referenceSelection'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Die Einordnung eines Messwerts (Konzept §15, §31).
 *
 * DIE DREI TRENNUNGEN
 *
 *   Messwert → Referenz → Interpretation
 *
 * Der Messwert ist, was gemessen wurde. Die Referenz ist eine benannte
 * Gruppe mit Quelle. Die Interpretation ist die Skala
 * Schwach → Durchschnitt → Gut → Sehr gut → Elite. Jede Stufe hier weiss,
 * woraus sie entstanden ist, und ohne Referenz gibt es keine Stufe — dann
 * steht dort «keine zuverlässige Bewertung möglich», nicht eine geratene.
 *
 * WIE AUS EINER REFERENZ EINE STUFE WIRD
 *
 *   Perzentil (aus Mittelwert/SD oder Stützstellen):
 *     < 16      Schwach       (unter −1 SD)
 *     16–50     Durchschnitt
 *     50–84     Gut
 *     84–97,7   Sehr gut      (über +1 SD)
 *     ≥ 97,7    Elite         (über +2 SD)
 *   Die Schwellen sind die ganzzahligen Standardabweichungen einer
 *   Normalverteilung. Sie sind GESETZT, nicht aus den Daten abgeleitet, und
 *   die Oberfläche sagt das.
 *
 *   Publizierte Bänder (etwa der SJFT-Index): KEINE Stufe, die Quelle trennt
 *   an anderen Grenzen. Gezeigt wird der Bandname der Quelle.
 *
 *   Ankerwert (ein einzelner Bezugswert): KEINE Stufe. Der Abstand zum
 *   Anker wird gezeigt, mehr gibt die Quelle nicht her.
 *
 * DIE RICHTUNG GILT JE KENNZAHL (`data/metricDirection.ts`); hier wird nichts
 * pauschal als «höher = besser» gerechnet (§31). Welche Referenz gilt,
 * entscheidet allein `referenceSelection.ts`.
 */

export {
  RATING_LEVELS,
  RATING_THRESHOLDS,
  ratingContextOf,
  ratingFromPercentile,
} from '@/domain/referenceSelection'
export type { RatingContext, RatingGap, RatingLevel } from '@/domain/referenceSelection'

export type RatingBasis = 'percentile' | 'band' | 'none'

export interface Rating {
  level: RatingLevel | null
  basis: RatingBasis
  /** Der führende Vergleich: aus seinem Perzentil entsteht die Stufe, ein Band der Quelle steht ohne Stufe da. */
  comparison: ReferenceComparison | null
  /** Alle weiteren passenden Vergleiche — für Benchmark und Gesellschaftsvergleich. */
  alternatives: ReferenceComparison[]
  /** Warum es keine Stufe gibt. */
  gap: RatingGap | null
  /** Auf welche Kennzahl sich die Einordnung bezieht. */
  metricKey: string | null
}

/**
 * Einordnung eines gespeicherten Ergebnisses.
 *
 * Geschlecht kommt aus dem Ergebnis, das Alter gilt zum Messdatum — ein Wert
 * von vor drei Jahren wird mit der damaligen Altersklasse verglichen.
 */
export function rateResult(result: StoredResult, context: RatingContext): Rating {
  const selection = getTest(result.testSlug) ? selectForResult(result, context) : null
  const lead = selection?.primary ?? selection?.all[0] ?? null
  const level = selection?.primary?.level ?? null
  return {
    level,
    basis: !selection?.primary ? 'none' : selection.primary.comparison.percentile != null ? 'percentile' : 'band',
    comparison: lead?.comparison ?? null,
    alternatives: selection?.all.filter((c) => c !== lead).map((c) => c.comparison) ?? [],
    gap: selection ? selection.gap : 'no_reference',
    metricKey: lead?.metricKey ?? null,
  }
}

/** Kürzel für Listen: die Stufe des jüngsten Ergebnisses eines Tests. */
export function latestRating(
  results: StoredResult[],
  testSlug: string,
  context: RatingContext,
): Rating | null {
  const latest = results
    .filter((r) => r.testSlug === testSlug && r.score != null && notAborted(r))
    .sort((a, b) => b.performedAt.localeCompare(a.performedAt))[0]
  return latest ? rateResult(latest, context) : null
}
