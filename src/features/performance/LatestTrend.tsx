import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChevronRight } from 'lucide-react'
import { ChangePill } from '@/components/charts/ChangePill'
import { DeepTrend } from '@/components/charts/DeepTrend'
import { comparableResults } from '@/domain/change'
import { assessPerformance } from '@/domain/performanceAssessment'
import { ratingContextOf } from '@/features/shared/profileContext'
import { scatterLine, scatterOf } from '@/features/shared/scatterLine'
import { useAppData } from '@/lib/store/AppDataProvider'
import { getTest } from '@/data/testCatalog'
import { formatDate } from '@/lib/format'
import { formatResultValue } from '@/lib/resultView'
import { OutdatedMark } from '@/features/shared/OutdatedMark'
import { useLocale } from '@/features/shared/useLocale'
import type { StoredResult } from '@/lib/store/localStore'
import { pick } from '@/i18n/pick'

/**
 * Dunkelgrüne Wertkarte «Mein Verlauf» (Vorschau 17B): der zuletzt gemessene
 * Test mit mindestens zwei vergleichbaren Messungen. Der Abstand zur
 * Vormessung steht neutral als Zahl; «besser/schlechter» sagt nur das Urteil
 * aus `domain/change.ts` (Messfehler). Die Punkte liegen nach Datum, nicht
 * gleichmäßig — eine Pause bleibt als Pause sichtbar.
 */
export function LatestTrend({ results }: { results: StoredResult[] }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  const view = useMemo(() => {
    const newest = [...results].filter((r) => r.score != null).sort((a, b) => b.performedAt.localeCompare(a.performedAt))
    for (const candidate of newest) {
      const series = comparableResults(results, candidate.testSlug)
      if (series.length < 2) continue
      const last = series[series.length - 1]
      const test = getTest(last.testSlug)
      if (!test) continue
      const { reliable } = assessPerformance(results, last, { context: ratingContextOf(data.profile) })
      const scatter = scatterOf(results, last, reliable.literature?.sem ?? null)
      return { test, last, previous: series[series.length - 2], series: series.slice(-6), reliable, scatter }
    }
    return null
  }, [results, data.profile])
  if (!view) return null
  const { test, last, previous, series, reliable, scatter } = view

  const diff = (last.score as number) - (previous.score as number)
  const name = pick(test.name, locale) ?? test.slug

  return (
    <Link to={`/verlauf/test/${test.slug}`} data-testid="perf-trend" className="deep-card block min-w-0 p-5">
      <span className="eyebrow block">{name}</span>
      <span className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="font-display text-[42px] leading-none font-semibold tracking-[-0.03em] tabular-nums">{formatResultValue(last, locale).replace(/\u00a0/g, ' ')}</span>
        <ChangePill slug={test.slug} diff={diff} near={previous.score as number} locale={locale} reference={t('result.refPrevious')} testId="perf-trend-diff" />
      </span>
      <OutdatedMark result={last} className="mt-1 text-[var(--k-deep-soft)]" />
      <DeepTrend points={series.map((r) => ({ id: r.id, at: r.performedAt, value: r.score as number }))} errorPercent={scatter.percent} errorAbsolute={scatter.absolute} locale={locale} dates="month" />
      <span className="mt-3 flex items-end justify-between gap-3 border-t pt-3 text-[13px] leading-snug text-[var(--k-deep-soft)]" style={{ borderColor: 'rgb(255 255 255 / 0.16)' }}>
        <span>
          {formatDate(previous.performedAt, locale)} → {formatDate(last.performedAt, locale)} · {t(`athleteToday.changes.verdict.${reliable.verdict ?? 'unknown_error'}`)}
          {reliable.verdict && ` · ${reliable.comparedTo === 'average' ? t('result.vsAverage', { count: reliable.base!.count }) : t('result.vsPrevious')}`}
          {/* «Noch unbekannt» sagt schon das Urteil darüber — nicht zweimal. */}
          <span className="block">{t(`testDetail.${test.direction}`)}{(reliable.verdict || scatter.basis) && ` · ${scatterLine(t, locale, scatter, last)}`}</span>
        </span>
        <ChevronRight size={18} aria-hidden className="shrink-0" />
      </span>
    </Link>
  )
}
