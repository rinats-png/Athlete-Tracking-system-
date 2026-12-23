import { formatDate } from '@/lib/format'
import type { AppLocale } from '@/i18n/locales'

/** Die jüngsten fünf Tage als Liste; mehr werden mit «…» angedeutet. */
export function dayList(days: string[], locale: AppLocale): string {
  return days.slice(0, 5).map((d) => formatDate(d, locale)).join(', ') + (days.length > 5 ? ', …' : '')
}

export function gapText(gaps: { weeks: number; days: number; missing: string[] }, locale: AppLocale) {
  return { weeks: gaps.weeks, days: gaps.days, list: dayList(gaps.missing, locale) }
}
