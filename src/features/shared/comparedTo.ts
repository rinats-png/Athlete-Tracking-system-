import type { TFunction } from 'i18next'
import type { ChangeReport } from '@/domain/change'

/** Wogegen eine Veränderung rechnet, kurz. Null, wo es keine Vormessung gibt. */
export function comparedToText(t: TFunction, report: Pick<ChangeReport, 'comparedTo' | 'base'>): string | null {
  if (report.comparedTo === 'average') return t('result.vsAverage', { count: report.base!.count })
  return report.comparedTo === 'previous' ? t('result.vsPrevious') : null
}
