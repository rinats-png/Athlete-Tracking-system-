import type { TFunction } from 'i18next'
import { formatNumber, type UnitSystem } from '@/lib/format'
import { formatDifference } from '@/lib/resultView'
import type { AppLocale } from '@/types/domain'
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

/**
 * Der eine Satz zur Messschwankung unter einer Kurve: aus den eigenen Werten
 * geschätzt, aus der Literatur (dann so genannt) oder noch unbekannt.
 */
export function scatterLine(t: TFunction, locale: AppLocale, scatter: Scatter, result: StoredResult | null, units: UnitSystem = 'metric'): string {
  const amount = (v: number) => formatDifference(result!.testSlug, v, locale, { near: result!.score as number, signed: false, units })
  if (scatter.percent != null) return t('result.errorBars', { error: formatNumber(scatter.percent, locale, 1) })
  if (scatter.absolute != null) return t('result.errorBarsUnit', { error: amount(scatter.absolute) })
  if (scatter.step != null) return t('result.errorStep', { step: amount(scatter.step) })
  return t(scatter.basis === 'published' ? 'result.errorPublished' : 'result.errorNone')
}
