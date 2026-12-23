import type { ReferenceBand, ReferenceEntry } from '../data/referenceModel.ts'

/**
 * Wie viel eine Vergleichsgruppe nach ihrer Grösse zeigen darf.
 *
 * Entscheidung des Betreibers vom 22.12.2026
 * (docs/masterauftraege/06-BETREIBERENTSCHEIDUNGEN-1900.md). Das sind interne
 * Produktregeln, keine Schwellen aus einer Quelle. Sie öffnen nie etwas:
 * Protokoll, Alter, Geschlecht, Niveau und Rechte müssen zusätzlich passen.
 *
 *   unter 30     kein Fremdvergleich, nur mit sich selbst
 *   30 bis 49    Mittelpunkt der Gruppe, sichtbar als kleine Stichprobe
 *   50 bis 119   Mittelpunkt und relative Abweichung davon
 *   120 bis 199  zusätzlich Quartile: in welchem Viertel, kein genauer Rang
 *   200 bis 399  zusätzlich P10 und P90
 *   ab 400       zusätzlich P5 und P95; erst hier auch Klassen einer Quelle,
 *                deren äusserste jenseits dieser Marken liegen
 *
 * Gezählt werden Personen, jede einmal. Ist ihre Zahl nicht belegt, gilt die
 * Gruppe als zu klein. Ein Mittelwert wird nie in ein Perzentil umgerechnet.
 */
export type GroupTier = 'none' | 'orientation' | 'median' | 'quartiles' | 'p10p90' | 'p5p95'

export const GROUP_SIZE: { tier: Exclude<GroupTier, 'none'>; from: number }[] = [
  { tier: 'p5p95', from: 400 },
  { tier: 'p10p90', from: 200 },
  { tier: 'quartiles', from: 120 },
  { tier: 'median', from: 50 },
  { tier: 'orientation', from: 30 },
]

export function groupTier(persons: number | null | undefined): GroupTier {
  if (persons == null || !Number.isFinite(persons)) return 'none'
  return GROUP_SIZE.find(({ from }) => persons >= from)?.tier ?? 'none'
}

/** Das unterste und das oberste Perzentil, das eine Stufe tragen darf. */
const SPAN: Partial<Record<GroupTier, [number, number]>> = { quartiles: [25, 75], p10p90: [10, 90], p5p95: [5, 95] }

/** Personen der Gruppe: die belegte Untergrenze, wo die Quelle anders zählt, sonst ihre Angabe. */
export const personsOf = (entry: Pick<ReferenceEntry, 'persons' | 'source'>): number | null => entry.persons ?? entry.source.n

export interface GroupCenter {
  kind: 'median' | 'mean'
  value: number
}

/** Was von einem Eintrag gezeigt und verrechnet werden darf. */
export interface ShownReference {
  tier: Exclude<GroupTier, 'none'>
  persons: number
  /** Median, sonst der Mittelwert der Gruppe. Nie der eine unter dem Namen des anderen. */
  center: GroupCenter | null
  /** Erlaubte Stützstellen, in der Reihenfolge der Quelle; leer unter 120 Personen und wo dort ein Quartil fehlt. */
  percentiles: { p: number; value: number }[]
  /** Klassen der Quelle; leer unter 400 Personen. */
  bands: ReferenceBand[]
}

/** Standardreihe, wenn ein Eintrag keine eigene nennt (`P_ANCHORS`). */
const DEFAULT_ANCHORS = [10, 25, 50, 75, 90, 99]

/** `null`: die Gruppe ist zu klein, ihre Grösse nicht belegt, oder die Quelle nennt nichts, was ihre Grösse trägt. */
export function shownOf(entry: ReferenceEntry): ShownReference | null {
  const persons = personsOf(entry)
  const tier = groupTier(persons)
  if (tier === 'none' || persons == null) return null
  const own = (entry.values ?? []).map((value, i) => ({ p: (entry.percentileAnchors ?? DEFAULT_ANCHORS)[i], value }))
  const span = SPAN[tier]
  const median = entry.median ?? own.find(({ p }) => p === 50)?.value
  const center: GroupCenter | null =
    median != null ? { kind: 'median', value: median } : entry.mean != null ? { kind: 'mean', value: entry.mean } : null
  const allowed = span ? own.filter(({ p }) => p >= span[0] && p <= span[1] && (tier !== 'quartiles' || p % 25 === 0)) : []
  // Nennt die Quelle nicht alle drei Quartile (Tomkinson: Zehnerschritte), bleibt es beim Median.
  const percentiles = tier === 'quartiles' && allowed.length < 3 ? [] : allowed
  const bands = tier === 'p5p95' ? (entry.bands ?? []) : []
  if (!center && !percentiles.length && !bands.length && entry.anchor == null) return null
  return { tier, persons, center, percentiles, bands }
}

export type Quarter = 1 | 2 | 3 | 4

/** Viertel der Gruppe, 4 = oberstes. Liegt der Wert genau auf einem Quartil, zählt er zum Viertel darüber. */
export function quarterOf(percentile: number): Quarter {
  return percentile >= 75 ? 4 : percentile >= 50 ? 3 : percentile >= 25 ? 2 : 1
}
