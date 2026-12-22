import type { TFunction } from 'i18next'
import { formatNumber } from '@/lib/format'
import type { AppLocale } from '@/types/domain'
import type { ErrorBasis } from '@/domain/change'

/**
 * Der eine Satz zur Messschwankung unter einer Kurve: aus den eigenen Werten
 * geschätzt, aus der Literatur (dann so genannt) oder noch unbekannt.
 */
export function scatterLine(t: TFunction, locale: AppLocale, basis: ErrorBasis | null, percent: number | null): string {
  if (percent != null) return t('result.errorBars', { error: formatNumber(percent, locale, 1) })
  return t(basis === 'published' ? 'result.errorPublished' : 'result.errorNone')
}
