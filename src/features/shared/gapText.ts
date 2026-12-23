import type { TFunction } from 'i18next'
import { getTest } from '@/data/testCatalog'
import { pick } from '@/i18n/pick'
import { formatDate } from '@/lib/format'
import type { AppLocale } from '@/types/domain'
import type { TestGaps } from '@/domain/testGaps'

/** Ab so vielen Tagen steht das Alter in Monaten. */
const MONTHS_FROM = 60

export function ageText(t: TFunction, days: number): string {
  return days < MONTHS_FROM ? t('gaps.ageDays', { count: days }) : t('gaps.ageMonths', { count: Math.floor(days / 30.44) })
}

/** Die Lücken eines Tests in Worten; das Alter der Wiederholung wird mitgenannt. */
export function gapLines(t: TFunction, locale: AppLocale, g: TestGaps | null): string[] {
  if (!g) return []
  const test = pick(getTest(g.slug)?.name, locale) ?? g.slug
  const lines = g.gaps.map((kind) => t(`gaps.${kind}`, { test, days: g.ageDays ?? 0, max: g.maxDays, reason: g.reason ? t(g.reason) : '' }).trim())
  if (g.repeat) lines.push(t('gaps.repeat', { date: formatDate(g.repeat.at, locale), age: ageText(t, g.repeat.ageDays) }))
  return lines
}
