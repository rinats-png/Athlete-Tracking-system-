import { changeReport, earlierComparable, onePerDay, ownScatter, readingStep, type ErrorBasis } from '@/domain/change'
import type { StoredResult } from '@/lib/store/localStore'

/** Die Messschwankung zu einem Ergebnis, so wie das Urteil sie benutzt. */
export interface Scatter {
  basis: ErrorBasis | null
  /** In Prozent, wo der Test ein Verhältnis kennt. */
  percent: number | null
  /** Sonst in der Einheit des Tests (Index, Level, %, Punkte, bpm). */
  absolute: number | null
  /** Waren alle früheren Werte gleich: der Ableseschritt ist die Grenze. */
  step: number | null
}

export function scatterOf(results: StoredResult[], result: StoredResult | null, sem: number | null = null): Scatter {
  const none: Scatter = { basis: null, percent: null, absolute: null, step: null }
  if (!result || result.score == null) return none
  const report = changeReport(results, result, { sem })
  if (report.basis !== 'own') return { ...none, basis: report.basis }
  const own = { ...none, basis: report.basis }
  if (report.typicalErrorPercent != null && report.typicalErrorPercent >= 0.05) return { ...own, percent: report.typicalErrorPercent }
  const sd = ownScatter(onePerDay(earlierComparable(results, result), result).map((r) => r.score as number))?.sd ?? 0
  return sd > 0 ? { ...own, absolute: sd } : { ...own, step: readingStep(result.testSlug) }
}
