import { axesByBasis } from '@/domain/comparisonBasis'
import type { RadarAxis } from '@/types/domain'

/**
 * Die eine Zahl — und warum sie nie allein stehen darf.
 *
 * Eine Zusammenfassung wie «78» ist das, was ein Nutzer sofort versteht und
 * mit anderen vergleicht. Genau darin liegt die Gefahr: sie mittelt über
 * Achsen, die unterschiedlich gut belegt sind, und sieht dabei präziser aus
 * als alles, woraus sie entsteht. Zwei Menschen mit derselben 78 können
 * völlig verschieden gemessen sein — der eine über sechs Achsen mit
 * Bevölkerungsreferenz, der andere über zwei.
 *
 * Deshalb gilt hier ohne Ausnahme:
 *
 *   1. In die Zahl gehen NUR Achsen ein, die ein Perzentil aus einer
 *      belegten Referenz haben. Eine Achse ohne Referenz zählt nicht als
 *      Null — sie zählt gar nicht.
 *   2. Die Abdeckung wird immer mitgeliefert und ist nie optional. Wer die
 *      Zahl zeigt, zeigt sie mit «aus 4 von 6 Achsen».
 *   3. Unter {@link MIN_AXES_FOR_SCORE} belegten Achsen gibt es keine Zahl.
 *      Ein Mittel aus einer Achse ist keine Zusammenfassung, sondern diese
 *      eine Achse mit einem anderen Namen.
 *
 *   4. Gemittelt wird nur innerhalb EINER Grundlage: dieselbe benannte Gruppe,
 *      dieselbe Belegart (`comparisonBasis.ts`). Achsen gegen verschiedene
 *      Gruppen ergeben zusammen keine Zahl — die App sagt das, statt zu mitteln.
 *   5. Eine Zahl aus Schätzungen oder aus unvollständiger Abdeckung heisst
 *      ausdrücklich «vorläufig».
 *
 * Was die Zahl NICHT ist: kein Fitnesswert, keine Bewertung eines Menschen
 * und nichts, was sich zwischen Sportarten vergleichen liesse. Sie ist das
 * Mittel der Perzentile der belegten Achsen, nicht mehr.
 */

/** Unter so vielen belegten Achsen wird keine Zusammenfassung gebildet. */
export const MIN_AXES_FOR_SCORE = 3

export interface PerformanceScore {
  /** Das gerundete Mittel der Perzentile — oder null bei zu wenig Grundlage. */
  value: number | null
  /** Achsen mit belegtem Perzentil auf der gemeinsamen Grundlage — die in der Zahl. */
  ratedAxes: number
  /** Achsen, die für dieses Profil überhaupt vorgesehen sind. */
  totalAxes: number
  /** Achsen mit Messung, aber ohne Referenz — die Lücke, die zu schliessen wäre. */
  measuredWithoutReference: number
  /** Abdeckung als Anteil 0–1: belegte Achsen von allen vorgesehenen. */
  coverage: number
  /** Eingeordnete Achsen, die gegen eine andere Gruppe stehen und deshalb nicht mitzählen. */
  otherBasisAxes: number
  /** Wie viele verschiedene Grundlagen die eingeordneten Achsen haben. */
  basisCount: number
  /** Aus Schätzungen oder nicht aus allen Achsen gebildet. */
  provisional: boolean
  /** Die einzelnen Achsen mit ihrem Perzentil, stärkste zuerst. */
  parts: { axisId: string; score: number }[]
}

export function performanceScore(axes: RadarAxis[]): PerformanceScore {
  const groups = axesByBasis(axes)
  const rated = groups[0] ?? []
  const allRated = groups.reduce((sum, g) => sum + g.length, 0)
  const measuredWithoutReference = axes.filter((a) => a.hasData && a.score == null).length
  const total = axes.length

  const parts = rated
    .map((a) => ({ axisId: a.axisId, score: Math.round(a.score) }))
    .sort((a, b) => b.score - a.score)

  const value =
    rated.length >= MIN_AXES_FOR_SCORE
      ? Math.round(rated.reduce((sum, a) => sum + a.score, 0) / rated.length)
      : null

  return {
    value,
    ratedAxes: rated.length,
    totalAxes: total,
    measuredWithoutReference,
    coverage: total === 0 ? 0 : rated.length / total,
    otherBasisAxes: allRated - rated.length,
    basisCount: groups.length,
    provisional: value != null && (rated.length < total || rated.some((a) => a.basis?.evidence === 'model')),
    parts,
  }
}

/**
 * Gemessen ist nicht belegt: eine Achse ohne Wert auf der Skala (keine
 * Referenz, oder erst eine Messung) zählt nicht als abgedeckt.
 */
export function axisCoverage(axes: RadarAxis[]): { rated: number; measuredUnrated: number } {
  return {
    rated: axes.filter((a) => a.score != null).length,
    measuredUnrated: axes.filter((a) => a.hasData && a.score == null).length,
  }
}

/**
 * Gemessene Achsen ohne Einstufung, sobald sie eine Aussage verhindern: Für
 * sie sind weniger als `needed` Achsen eingestuft. 0 heisst, der Grund liegt
 * woanders (genug eingestuft oder nichts gemessen).
 */
export function unratedAxesBlocking(axes: Pick<RadarAxis, 'score' | 'hasData'>[], needed: number): number {
  const rated = axes.filter((a) => a.score != null).length
  return rated >= needed ? 0 : axes.filter((a) => a.hasData && a.score == null).length
}

/**
 * Wie viele belegte Achsen noch fehlen, bis eine Zusammenfassung entsteht.
 * Damit kann die App sagen, was sie braucht, statt nur ein Feld leer zu lassen.
 */
export function missingAxesForScore(axes: RadarAxis[]): number {
  return Math.max(0, MIN_AXES_FOR_SCORE - (axesByBasis(axes)[0]?.length ?? 0))
}
