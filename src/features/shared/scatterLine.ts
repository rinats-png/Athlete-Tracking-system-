import type { TFunction } from 'i18next'
import { formatNumber, type UnitSystem } from '@/lib/format'
import { formatDifference } from '@/lib/resultView'
import type { AppLocale } from '@/types/domain'
import type { Scatter } from '@/domain/scatter'
import type { StoredResult } from '@/lib/store/localStore'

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
