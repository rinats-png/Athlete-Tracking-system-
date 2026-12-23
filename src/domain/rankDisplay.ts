import type { ReferenceComparison } from '@/data/references'
import { quarterOf, type Quarter, type ShownReference } from '@/domain/groupSize'
import { isEmpirical } from '@/domain/referenceClass'

/**
 * Wie genau ein Platz in einer Gruppe gezeigt wird: DIE EINE STELLE für alle
 * Anzeigen (docs/BEWERTUNGSARCHITEKTUR.md).
 *
 * Gezeigt wird nur, was die Quelle belegt: «zwischen P50 und P75». Ein
 * einzelner Rang erscheint nirgends (Entscheidung 02 des Betreibers,
 * 23.12.2026). Auch eine Marke ist nur so genau, wie die Zahl der Personen
 * trägt: Liegt der Wert in ihrem 95-%-Bereich, reicht der gezeigte Bereich
 * über sie hinweg. Das ist keine Schwelle von KYDON, es folgt aus der
 * Gruppengrösse (docs/forschung/QUARTILPRUEFUNG.md).
 *
 * Ändert nichts an Stufen und nichts daran, was die Gruppengrösse erlaubt:
 * unter 120 Personen kein Platz, bis 199 nur Quartile (`groupSize.ts`).
 */

export interface ShownRank {
  /** Marken der Quelle, `null` = offenes Ende («über P90»). */
  range: { from: number | null; to: number | null } | null
  /**
   * Viertel in Worten (Entscheidung 03): eines, an einer Grenze zwei. Leer, wo
   * die Gruppe es nicht trägt: nur Wettkampffeld und abgezählte Quartile.
   */
  quarters: Quarter[]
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

/**
 * Messwert an einem Rang. Zwischen zwei Marken geradlinig, jenseits der letzten
 * entlang einer logistischen Kurve: Geradlinig fortgesetzt wären die äusseren
 * Bereiche rund ein Sechstel zu schmal (verglichen mit den abgezählten
 * Bereichen in docs/forschung/quartilpruefung.json). Dient nur der Randzone,
 * die Zahl steht nirgends.
 */
function valueAt(marks: ShownReference['percentiles'], rank: number): number {
  const above = marks.findIndex(({ p }) => p >= rank)
  const outside = above <= 0 && marks[0].p !== rank
  const i = above < 0 ? marks.length - 1 : Math.max(1, above)
  const [a, b] = [marks[i - 1], marks[i]]
  const scale = (p: number) => (outside ? Math.log(p / (100 - p)) : p)
  return a.value + ((scale(rank) - scale(a.p)) / (scale(b.p) - scale(a.p))) * (b.value - a.value)
}

/** Lässt sich der Wert bei so vielen Personen nicht von der Marke `p` unterscheiden? */
function nearMark(marks: ShownReference['percentiles'], p: number, value: number, persons: number): boolean {
  const [a, b] = rankInterval(p, persons).map((rank) => valueAt(marks, rank))
  const slack = 1e-9 * Math.abs(value)
  return value >= Math.min(a, b) - slack && value <= Math.max(a, b) + slack
}

/** Der Platz, wie er dastehen darf. Aus Mittel und Streuung wird nie ein Rang. */
export function shownRank({ entry, shown, value }: ReferenceComparison): ShownRank {
  const marks = [...(shown?.percentiles ?? [])].sort((a, b) => a.p - b.p)
  if (!shown || value == null || marks.length < 2) return { range: null, quarters: [] }
  const rising = marks[marks.length - 1].value >= marks[0].value
  const reached = marks.filter((m) => (rising ? value >= m.value : value <= m.value)).length
  const near = marks.flatMap((m, i) => (nearMark(marks, m.p, value, shown.persons) ? [i] : []))
  const from = marks[Math.min(reached, ...near) - 1]?.p ?? null
  const to = marks[Math.max(reached, ...near.map((i) => i + 1))]?.p ?? null
  // Unter allen und über allen Marken zugleich: Die Gruppe trägt keine Aussage zum Platz.
  if (from == null && to == null) return { range: null, quarters: [] }

  const range = { from, to }
  const allowed = (entry.fieldRanking || isEmpirical(entry)) && [25, 50, 75].every((q) => marks.some(({ p }) => p === q))
  const [low, high] = [from == null ? 1 : quarterOf(from), to == null ? 4 : (Math.ceil(to / 25) as Quarter)]
  return { range, quarters: !allowed || high - low > 1 ? [] : high === low ? [low] : [low, high] }
}

/** Kurzform für Tabellen und Export: «P50–P75», «>P90», «<P10»; null, wo kein Platz belegt ist. */
export function rankShort(comparison: ReferenceComparison): string | null {
  const { range } = shownRank(comparison)
  if (!range) return null
  return range.to == null ? `>P${range.from}` : range.from == null ? `<P${range.to}` : `P${range.from}–P${range.to}`
}
