import type { Fact } from '@/domain/askKydon'
import type { ChangeVerdict, HeldChange, NoVerdictReason } from '@/domain/change'
import { resultDay } from '@/domain/diary'

/**
 * Die Lagen einer Veränderung, an EINER Stelle für Wochenrückblick,
 * Montagsbrief, Wochenbericht, Jahresrückblick und Trainernachweis.
 *
 * WARUM: «kein belegter Fortschritt» ist nicht «keine Veränderung». Wer nur
 * nach dem Fortschritt fragt, verneint sonst einen belegten Rückgang und gibt
 * eine offene Frage als Befund aus (Regel 7). Verneint werden darf eine
 * Veränderung nur bei `within`, und nur für die beurteilten Tests.
 */
export type ChangeSituation =
  /** Fortschritt über der eigenen Schwankung. */
  | 'gain'
  /** Rückgang über der eigenen Schwankung. */
  | 'drop'
  /** Innerhalb der eigenen Schwankung. */
  | 'within'
  /** Vergleichbar gemessen, aber die Schwankung ist noch nicht bekannt. */
  | 'unknown'
  /** Kein Vergleich möglich: erste Messung, anderes Gerät, andere Zahl der Versuche, nicht verwertbar. */
  | 'incomparable'

const NEEDS_MORE: readonly NoVerdictReason[] = ['too_few', 'same_day', 'no_scatter']

export function changeSituation(report: { verdict: ChangeVerdict; reason?: NoVerdictReason | null }): ChangeSituation {
  if (report.verdict === 'better') return 'gain'
  if (report.verdict === 'worse') return 'drop'
  if (report.verdict === 'within_noise') return 'within'
  // Ohne Grund gab es keinen Vergleich: erste Messung oder Messung ohne verwertbaren Wert.
  return report.reason && NEEDS_MORE.includes(report.reason) ? 'unknown' : 'incomparable'
}

export interface SituationCounts {
  gain: number
  drop: number
  within: number
  unknown: number
  incomparable: number
  /** Mit Urteil: Fortschritt, Rückgang und innerhalb. */
  judged: number
  /** Alle; die fünf Lagen ergeben zusammen genau diese Zahl. */
  total: number
}

export function countSituations(situations: readonly ChangeSituation[]): SituationCounts {
  const of = (s: ChangeSituation) => situations.filter((x) => x === s).length
  const [gain, drop, within] = [of('gain'), of('drop'), of('within')]
  return { gain, drop, within, unknown: of('unknown'), incomparable: of('incomparable'), judged: gain + drop + within, total: situations.length }
}

/**
 * Was über alle Tests zusammen gesagt werden darf, wenn weder Fortschritt
 * noch Rückgang belegt ist. `changed`, sobald einer davon belegt ist.
 */
export type SituationHeadline = 'changed' | 'all_within' | 'judged_within' | 'open' | 'no_comparison' | 'no_result'

export function situationHeadline(c: SituationCounts): SituationHeadline {
  if (c.gain + c.drop > 0) return 'changed'
  if (c.total === 0) return 'no_result'
  if (c.within === c.total) return 'all_within'
  // Neben offenen Tests gilt die Verneinung nur für die beurteilten.
  if (c.within > 0) return 'judged_within'
  return c.unknown > 0 ? 'open' : 'no_comparison'
}

/** Ein Test, bei dem eine frühere Meldung anhält, mit der Lage seiner jüngsten Messung. */
export interface HeldTest {
  slug: string
  held: HeldChange
  situation: ChangeSituation
}

/** «Veränderung hält an» als Fakt: Test, Zeitraum, Zahl der Vergleichsmessungen und Seite, kein Urteil. */
export const heldFact = (slug: string, held: HeldChange): Fact => ({ key: held.above ? 'heldAbove' : 'heldBelow', params: { slug, firstDay: resultDay(held.since), lastDay: resultDay(held.until), points: held.base.count } })

/**
 * Die Lagen als Fakten für Brief und Wochenrückblick. Tests mit anhaltender Veränderung stehen einzeln da und
 * nicht unter «kein Test hat sich verändert».
 */
export function situationFacts(c: SituationCounts, heldTests: readonly HeldTest[] = []): Fact[] {
  const out: Fact[] = heldTests.map((h) => heldFact(h.slug, h.held))
  const within = c.within - heldTests.filter((h) => h.situation === 'within').length
  if (c.gain + c.drop > 0) out.push({ key: 'changedOf', params: { better: c.gain, worse: c.drop, count: c.judged } })
  else if (within > 0) out.push({ key: within < c.within ? 'otherWithin' : 'allWithin', params: { count: within } })
  if (c.unknown > 0) out.push({ key: 'variationUnknown', params: { count: c.unknown } })
  if (c.incomparable > 0) out.push({ key: 'noComparison', params: { count: c.incomparable } })
  if (c.total === 0) out.push({ key: 'noFinding', params: { results: 0 } })
  return out
}
