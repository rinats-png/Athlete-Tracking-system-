import type { ReferenceComparison } from '@/data/references'

/**
 * Wie genau ein Platz in einer Gruppe gezeigt wird: DIE EINE STELLE für alle
 * Anzeigen (docs/BEWERTUNGSARCHITEKTUR.md).
 *
 *   marks     nur, was die Quelle nennt: «zwischen P50 und P75». Einen Rang gibt
 *             es nur, wenn der Wert genau auf einer Marke liegt.
 *   computed  dazwischen ein gerechneter Rang («P62») mit seinem Bereich. Er ist
 *             geschätzt: gerade Linie zwischen zwei Marken.
 *
 * Gewählt wird vom Betreiber, die Antwort steht aus. Bis dahin gilt die
 * vorsichtige Fassung. Zum Umstellen genügt {@link RANK_RULE}.
 *
 * Ändert nichts an Stufen und nichts daran, was die Gruppengrösse erlaubt:
 * unter 120 Personen kein Platz, bis 199 nur das Viertel (`groupSize.ts`).
 */
export type RankRule = 'marks' | 'computed'

export const RANK_RULE: RankRule = 'marks'

export interface ShownRank {
  percentile: number | null
  /** 95-%-Bereich des Rangs aus der Zahl der Personen ({@link rankInterval}). */
  interval: [number, number] | null
  /** `null` = offenes Ende («über P90»). */
  range: { from: number | null; to: number | null } | null
}

/**
 * 95-%-Bereich eines Rangs bei `persons` Personen (Wilson-Intervall für einen
 * Anteil, in Prozentpunkten). Setzt eine einfache Zufallsstichprobe voraus;
 * mehrere Länder oder Vereine in einer Quelle machen ihn in Wahrheit breiter.
 */
export function rankInterval(percentile: number, persons: number): [number, number] {
  const z = 1.96
  const p = percentile / 100
  const scale = 1 + (z * z) / persons
  const middle = (p + (z * z) / (2 * persons)) / scale
  const half = (z * Math.sqrt((p * (1 - p)) / persons + (z * z) / (4 * persons * persons))) / scale
  return [Math.max(0, (middle - half) * 100), Math.min(100, (middle + half) * 100)]
}

/** Der Platz, wie er dastehen darf. Aus Mittel und Streuung wird nie ein Rang. */
export function shownRank(comparison: ReferenceComparison, rule: RankRule = RANK_RULE): ShownRank {
  const { entry, shown } = comparison
  const range = comparison.percentileRange ?? null
  const computed = entry.method === 'percentiles' ? (comparison.percentile ?? comparison.orientationPercentile ?? null) : null
  if (computed == null || !shown) return { percentile: null, interval: null, range }
  const marks = shown.percentiles.map(({ p }) => p)
  if (rule === 'marks' && !marks.includes(computed)) {
    return {
      percentile: null, interval: null,
      range: { from: Math.max(...marks.filter((p) => p < computed)), to: Math.min(...marks.filter((p) => p > computed)) },
    }
  }
  return { percentile: computed, interval: rankInterval(computed, shown.persons), range: null }
}
