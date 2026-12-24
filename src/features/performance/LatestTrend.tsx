import { latestStand } from '@/domain/protocolMatch'
import { ratingContextOf } from '@/domain/referenceSelection'
import { judgedChange } from '@/domain/performanceAssessment'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChartNoAxesCombined } from 'lucide-react'
import { ChangePill } from '@/components/charts/ChangePill'
import { DeepTrend } from '@/components/charts/DeepTrend'
import { comparableResults } from '@/domain/change'
import { standingOf } from '@/domain/coreStatement'
import { incomparableReason } from '@/domain/protocolMatch'
import { scatterOf } from '@/domain/scatter'
import { scatterLine } from '@/features/shared/scatterLine'
import { getTest, testOf } from '@/data/testCatalog'
import { formatDate } from '@/lib/format'
import { heldText } from '@/features/shared/situationText'
import { BigValue } from '@/features/shared/TestHead'
import { OutdatedMark } from '@/features/shared/OutdatedMark'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import type { StoredResult } from '@/lib/store/localStore'
import { pick } from '@/i18n/pick'

const newestFirst = (results: StoredResult[]) =>
  [...results].filter((r) => r.score != null && getTest(r.testSlug)).sort((a, b) => b.performedAt.localeCompare(a.performedAt))

/**
 * Welcher Test oben steht: der zuletzt gemessene mit mindestens zwei
 * vergleichbaren Messungen, sonst die jüngste Messung überhaupt.
 */
export function trendOf(results: StoredResult[]): { last: StoredResult; series: StoredResult[] } | null {
  const newest = newestFirst(results)
  for (const candidate of newest) {
    const series = comparableResults(results, candidate.testSlug)
    if (series.length >= 2) return { last: series[series.length - 1], series }
  }
  const last = latestStand(newest)
  return last ? { last, series: [last] } : null
}

/**
 * Dunkelgrüne Wertkarte (Vorschau 17B) mit den zwei Sätzen darunter. Der
 * Abstand zur Vormessung steht neutral als Zahl; «besser/schlechter» sagt nur
 * das Urteil aus `domain/change.ts` (Messfehler). Die Punkte liegen nach Datum,
 * nicht gleichmäßig — eine Pause bleibt als Pause sichtbar.
 */
export function LatestTrend({ results }: { results: StoredResult[] }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const profile = useAppData().data.profile
  const units = profile.unitSystem
  const view = useMemo(() => {
    const found = trendOf(results)
    if (!found) return null
    const { last, series } = found
    const test = testOf(last.testSlug, last.values) ?? getTest(last.testSlug)!
    if (series.length < 2) return { test, last, previous: null, series, report: null, scatter: null }
    const context = ratingContextOf(profile)
    return { test, last, previous: series[series.length - 2], series: series.slice(-6), report: judgedChange(results, last, context), scatter: scatterOf(results, last, context) }
  }, [results, profile])
  if (!view) return null
  const { test, last, previous, series, report, scatter } = view
  const verdict = report && (report.verdict === 'better' || report.verdict === 'worse' || report.verdict === 'within_noise') ? report.verdict : null
  const name = pick(test.name, locale) ?? test.slug
  const standing = previous ? null : standingOf(results, last)
  const notComparable = incomparableReason(last)
  const against = report && (report.comparedTo === 'average' ? t('result.vsAverage', { count: report.base!.count }) : t('result.vsPrevious'))

  return (
    <div data-testid="perf-trend" className="min-w-0">
      <Link to={`/verlauf/test/${test.slug}`} className="deep-card block min-w-0 p-5">
        <span className="flex items-start justify-between gap-3">
          <span className="eyebrow min-w-0">{name}</span>
          <ChartNoAxesCombined size={20} aria-hidden className="shrink-0" />
        </span>
        <span className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <BigValue result={last} className="text-[48px] tracking-[-0.03em] max-[359px]:text-[40px] sm:text-[52px]" />
          {previous ? (
            <ChangePill deep slug={test.slug} diff={(last.score as number) - (previous.score as number)} near={previous.score as number} locale={locale} units={units} reference={t('result.refPrevious')} testId="perf-trend-diff" />
          ) : standing && standing !== 'notComparable' && (
            <span className="ml-auto rounded-pill bg-white/10 px-3 py-1 text-[13px] font-semibold text-[var(--k-deep-accent)]">{t(`performance.values.${standing}`)}</span>
          )}
        </span>
        <OutdatedMark result={last} className="mt-2 text-[var(--k-deep-soft)]" />
        {previous && scatter ? (
          <DeepTrend points={series.map((r) => ({ id: r.id, at: r.performedAt, value: r.score as number }))} errorPercent={scatter.percent} errorAbsolute={scatter.absolute} locale={locale} dates="month" />
        ) : (
          <span className="mt-3 block text-[13px] text-[var(--k-deep-soft)]">{formatDate(last.performedAt, locale)}</span>
        )}
      </Link>
      <p className="mt-3 px-1 text-[15px] leading-relaxed text-ink-secondary">
        {t(`testDetail.${test.direction}`)}.{' '}
        {!report
          ? notComparable ? t(notComparable) : t(`performance.trend.${standing === 'firstConditions' ? 'firstConditions' : 'first'}`)
          : verdict
            ? t(`performance.trend.${verdict}`, { against })
            // Gerät, Versuche, derselbe Tag: der Grund selbst; sonst ist es die noch unbekannte Messschwankung.
            : report.reason === 'equipment' || report.reason === 'attempts' || report.reason === 'same_day'
              ? t(`development.unknown.${report.reason}`)
              : t('performance.trend.unknown_error')}
        {report && (verdict || scatter!.basis) && ` ${scatterLine(t, locale, scatter!, last, units)}.`}
      </p>
      {report?.held && <p className="mt-1 px-1 text-[15px] leading-relaxed text-ink-secondary" data-testid="perf-trend-held">{heldText(test.slug, report.held, t, locale)}</p>}
      {previous && <p className="mt-1 px-1 text-[13px] text-ink-muted tabular-nums">{formatDate(previous.performedAt, locale)} → {formatDate(last.performedAt, locale)}</p>}
    </div>
  )
}
