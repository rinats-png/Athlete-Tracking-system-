import { unvaluedAxis } from '@/domain/uncounted'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowDown, ArrowRight, ArrowUp, Minus } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { BasisPanel } from './BasisPanel'
import { basisSummary } from '@/domain/performanceView'
import { CoveragePanel } from './CoveragePanel'
import { coverageLine } from '@/features/shared/coverageLine'
import { MIN_AXES_FOR_SCORE, unratedAxesBlocking } from '@/domain/performanceScore'
import { InsightsPanel } from './InsightsPanel'
import { FlagList } from './FlagList'
import { useAppData } from '@/lib/store/AppDataProvider'
import {
  baselineComparisons,
  compareAssessments,
  latestComparablePair,
  performanceBalance,
  testTrend,
  type Trend,
} from '@/domain/analytics'
import { coverageByDimension } from '@/domain/benchmark'
import { flagsFor, largestRegression } from '@/domain/flags'
import { buildInsights } from '@/domain/insights'
import { adviceMode } from '@/lib/adviceMode'
import { radarProfile } from '@/lib/scoring'
import { axisLabel, isPendingAxis } from '@/data/profileAxes'
import { getTest } from '@/data/testCatalog'
import { formatDate, formatNumber } from '@/lib/format'
import { heldText } from '@/features/shared/situationText'
import { DirectionNote } from '@/features/shared/DirectionNote'
import { formatChange, formatLimit, formatResultValue } from '@/lib/resultView'
import { OutdatedMark } from '@/features/shared/OutdatedMark'
import { cn } from '@/lib/utils'
import type { JudgedComparison } from '@/domain/change'
import { pick } from '@/i18n/pick'
import { useLocale } from '@/features/shared/useLocale'
import { ratingContextOf } from '@/domain/referenceSelection'

/**
 * Auswertung über die Zeit.
 *
 * Vier Fragen in dieser Reihenfolge, weil sie aufeinander aufbauen:
 *   1. Wie belastbar ist das, was hier steht?
 *   2. Wo stehe ich im Verhältnis zu mir selbst (Ausgewogenheit)?
 *   3. Was hat sich seit dem Anfang verändert?
 *   4. Was hat sich zwischen zwei konkreten Terminen verändert?
 *
 * Frage 1 steht bewusst vorn: eine Veränderung von 4 % bei zwei Messungen im
 * Abstand von zehn Tagen ist Rauschen, und wer das erst hinterher erfährt,
 * hat die Zahl schon geglaubt.
 */
export function AnalysisDeepDive() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, coachMaxAge } = useAppData()

  const basis = useMemo(() => basisSummary(data.profile.disciplineId, data.results, ratingContextOf(data.profile), new Date(), coachMaxAge), [data.results, data.profile, coachMaxAge])
  const axes = useMemo(() => radarProfile(data.results, 'population', new Date(), data.profile.disciplineId, ratingContextOf(data.profile)), [
    data.results,
    data.profile,
  ])
  const balance = useMemo(() => performanceBalance(axes), [axes])
  const coverage = useMemo(() => coverageByDimension(data.results), [data.results])
  const insights = useMemo(
    () => buildInsights(data.results, data.assessments, data.profile, new Date(), adviceMode(), coachMaxAge),
    [axes, data.results, data.assessments, data.profile, coachMaxAge],
  )
  // Achsen, für die KYDON keinen Messwert hat, sind keine versäumte Messung.
  const open = balance.unmeasured.filter((id) => !isPendingAxis(id))
  const unmeasured = open.filter((id) => !unvaluedAxis(data.results, id))
  const unvalued = open.filter((id) => unvaluedAxis(data.results, id))
  const balanceUnrated = unratedAxesBlocking(axes, 2)
  const comparisons = useMemo(() => baselineComparisons(data.results, ratingContextOf(data.profile)), [data.results, data.profile])
  const regression = useMemo(() => largestRegression(data.results, ratingContextOf(data.profile)), [data.results, data.profile])

  const completed = useMemo(
    () =>
      [...data.assessments]
        .filter((a) => a.status === 'completed')
        .sort((a, b) => b.performedOn.localeCompare(a.performedOn)),
    [data.assessments],
  )
  const defaultPair = useMemo(() => latestComparablePair(data.assessments), [data.assessments])
  const [beforeId, setBeforeId] = useState(() => defaultPair?.[0].id ?? '')
  const [afterId, setAfterId] = useState(() => defaultPair?.[1].id ?? '')

  const comparisonRows = useMemo(
    () => (beforeId && afterId && beforeId !== afterId ? compareAssessments(data, beforeId, afterId) : []),
    [data, beforeId, afterId],
  )

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <BasisPanel basis={basis} />
        <CoveragePanel coverage={coverage} headline={coverageLine(t, data.profile.disciplineId, data.results)} />

        <Panel>
          <PanelHeader title={t('analysis.balance')} note={t('analysis.balanceHint')} />
          <div className="px-4 py-4">
            {balance.balance == null ? (
              <p className="text-[13px] text-ink-secondary" data-testid="balance-empty">{balanceUnrated > 0 ? t('overview.unrated', { count: balanceUnrated }) : t('analysis.balanceTooFew')}</p>
            ) : (
              <>
                <div className="flex items-baseline gap-2">
                  <span className="readout font-display text-[40px] leading-none font-semibold tabular-nums">
                    {Math.round(balance.balance)}
                  </span>
                  <span className="text-[13px] text-ink-muted">/ 100</span>
                </div>
                <dl className="mt-4 space-y-2 text-[13px]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-ink-secondary">{t('analysis.strongest')}</dt>
                    <dd className="text-right">
                      {axisLabel(balance.strongest!.axisId, t, locale)}{' '}
                      <span className="readout tabular-nums">
                        {Math.round(balance.strongest!.score)}
                      </span>
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-ink-secondary">{t('analysis.weakest')}</dt>
                    <dd className="text-right">
                      {axisLabel(balance.weakest!.axisId, t, locale)}{' '}
                      <span className="readout tabular-nums">
                        {Math.round(balance.weakest!.score)}
                      </span>
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-ink-secondary">{t('analysis.spread')}</dt>
                    <dd className="readout tabular-nums">{balance.spread} {t('analysis.points')}</dd>
                  </div>
                </dl>
              </>
            )}
            {unmeasured.length > 0 && (
              <p className="mt-4 border-t border-line pt-3 text-[12px] leading-relaxed text-ink-muted">
                {t('analysis.unmeasuredNote', {
                  axes: unmeasured.map((d) => axisLabel(d, t, locale)).join(', '),
                })}
              </p>
            )}
            {unvalued.length > 0 && (
              <p className="mt-4 border-t border-line pt-3 text-[12px] leading-relaxed text-ink-muted">
                {t('analysis.unvaluedNote', { axes: unvalued.map((d) => axisLabel(d, t, locale)).join(', ') })}
              </p>
            )}
          </div>
        </Panel>
      </div>

      {/* §71: Regression wird genauso prominent behandelt wie Fortschritt.
          Eine App, die nur Verbesserungen zeigt, ist ein Motivationswerkzeug
          und keine Diagnostik. */}
      {regression && (
        <div className="mt-4 border-l-2 border-critical bg-critical/8 px-4 py-3">
          <p className="label-tag">{t('flags.regressionTitle')}</p>
          <p className="mt-1 text-[14px]">
            {pick(getTest(regression.result.testSlug)?.name, locale) ?? regression.result.testSlug}{' '}
            <span className="readout tabular-nums">
              {formatChange(regression.result.testSlug, regression.report, locale)}
            </span>{' '}
            <span className="text-ink-secondary">
              ({t(`athleteToday.changes.sub_${regression.report.comparedTo}`)}{' '}
              {formatDate(regression.result.performedAt, locale)})
            </span>
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">
            {t('flags.regressionCompared', { count: regression.compared })} {t('flags.regressionNeutral')} {t('flags.threshold')}
          </p>
        </div>
      )}

      <div className="mt-4">
        <InsightsPanel report={insights} unrated={unratedAxesBlocking(axes, MIN_AXES_FOR_SCORE)} locale={locale} />
      </div>

      <Panel className="mt-4">
        <PanelHeader title={t('analysis.sinceBaseline')} subtitle={t('analysis.sinceBaselineHint')} />
        {comparisons.length === 0 ? (
          <p className="px-4 py-6 text-[14px] text-ink-secondary">{t('analysis.needTwoPerTest')}</p>
        ) : (
          <div tabIndex={0} className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-[13px]">
              <thead>
                <tr className="border-b border-line text-left text-ink-muted">
                  <th scope="col" className="px-4 py-2 font-medium">{t('table.test')}</th>
                  <th scope="col" className="px-4 py-2 font-medium">{t('analysis.first')}</th>
                  <th scope="col" className="px-4 py-2 font-medium">{t('analysis.latest')}</th>
                  <th scope="col" className="px-4 py-2 font-medium">{t('analysis.change')}</th>
                  <th scope="col" className="px-4 py-2 font-medium">{t('analysis.trend')}</th>
                </tr>
              </thead>
              <tbody>
                {comparisons.map((row) => {
                  const test = getTest(row.testSlug)
                  const trend = testTrend(data.results, row.testSlug)
                  return (
                    <tr key={row.testSlug} className="border-b border-line last:border-b-0">
                      <th scope="row" className="px-4 py-2.5 text-left font-normal">
                        {pick(test?.name, locale) ?? row.testSlug}
                        <span className="block text-[11px] text-ink-muted">
                          {t('analysis.overDays', { count: row.daysBetween })}
                        </span>
                        <DirectionNote slug={row.testSlug} />
                      </th>
                      <td className="readout px-4 py-2.5 tabular-nums text-ink-secondary">
                        {formatResultValue(row.baseline, locale, data.profile.unitSystem)}
                        <span className="block text-[11px] text-ink-muted">
                          {formatDate(row.baseline.performedAt, locale)}
                        </span>
                        <OutdatedMark result={row.baseline} />
                      </td>
                      <td className="readout px-4 py-2.5 tabular-nums">
                        {formatResultValue(row.current, locale, data.profile.unitSystem)}
                        <span className="block text-[11px] text-ink-muted">
                          {formatDate(row.current.performedAt, locale)}
                        </span>
                        <OutdatedMark result={row.current} />
                      </td>
                      <td className="px-4 py-2.5" data-testid={`analysis-change-${row.testSlug}`}>
                        {/* Ohne dieses Mass sähe eine Tagesschwankung genauso
                            aus wie eine Entwicklung über ein Jahr. Farbe nur,
                            wenn die Veränderung über dem Messfehler liegt;
                            ohne bekannten Messfehler «keine Aussage» (Regel 7). */}
                        <JudgedChange slug={row.testSlug} judged={row.judged} testId={`analysis-noise-${row.testSlug}`} />
                        {row.held && <span className="mt-0.5 block text-[11px] text-ink-secondary" data-testid={`analysis-held-${row.testSlug}`}>{heldText(row.testSlug, row.held, t, locale)}</span>}
                        {row.device && <span className="mt-0.5 block text-[11px] text-ink-muted" data-testid={`analysis-device-${row.testSlug}`}>{t('analysis.deviceOnly', { device: row.device })}</span>}
                      </td>
                      <td className="px-4 py-2.5">
                        <TrendBadge trend={trend} />
                        <FlagList
                          slug={row.testSlug}
                          flags={flagsFor(row.current, data.results, data.profile, ratingContextOf(data.profile))}
                          className="mt-1"
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel className="mt-4">
        <PanelHeader
          title={t('analysis.compareAssessments')}
          note={t('analysis.compareHint')}
        />
        {completed.length < 2 ? (
          <p className="px-4 py-6 text-[14px] text-ink-secondary">{t('analysis.needTwoAssessments')}</p>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-3 border-b border-line px-4 py-3">
              <label className="min-w-0 flex-1">
                <span className="label-tag">{t('analysis.before')}</span>
                <select
                  value={beforeId}
                  onChange={(e) => setBeforeId(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-[var(--radius-sm)] border border-line bg-surface-sunken px-2 text-[16px]"
                >
                  {completed.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title ?? formatDate(a.performedOn, locale)}
                    </option>
                  ))}
                </select>
              </label>
              <ArrowRight size={16} className="mb-3 shrink-0 text-ink-muted" aria-hidden />
              <label className="min-w-0 flex-1">
                <span className="label-tag">{t('analysis.after')}</span>
                <select
                  value={afterId}
                  onChange={(e) => setAfterId(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-[var(--radius-sm)] border border-line bg-surface-sunken px-2 text-[16px]"
                >
                  {completed.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title ?? formatDate(a.performedOn, locale)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {beforeId === afterId ? (
              <p className="px-4 py-6 text-[14px] text-ink-secondary">{t('analysis.samePair')}</p>
            ) : (
              <div tabIndex={0} className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-[13px]">
                  <thead>
                    <tr className="border-b border-line text-left text-ink-muted">
                      <th scope="col" className="px-4 py-2 font-medium">{t('table.test')}</th>
                      <th scope="col" className="px-4 py-2 font-medium">{t('analysis.before')}</th>
                      <th scope="col" className="px-4 py-2 font-medium">{t('analysis.after')}</th>
                      <th scope="col" className="px-4 py-2 font-medium">{t('analysis.change')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparisonRows.map((row) => (
                      <tr key={row.testSlug} className="border-b border-line last:border-b-0">
                        <th scope="row" className="px-4 py-2.5 text-left font-normal">
                          {pick(getTest(row.testSlug)?.name, locale) ?? row.testSlug}
                        </th>
                        <td className="readout px-4 py-2.5 tabular-nums text-ink-secondary">
                          {row.before
                            ? formatResultValue(row.before, locale, data.profile.unitSystem)
                            : '—'}
                          {row.before && <OutdatedMark result={row.before} />}
                        </td>
                        <td className="readout px-4 py-2.5 tabular-nums">
                          {row.after
                            ? formatResultValue(row.after, locale, data.profile.unitSystem)
                            : '—'}
                          {row.after && <OutdatedMark result={row.after} />}
                        </td>
                        <td className="px-4 py-2.5" data-testid={`analysis-pair-${row.testSlug}`}>
                          {row.onlyIn ? (
                            <span className="text-[12px] text-ink-muted">
                              {t(`analysis.onlyIn.${row.onlyIn}`)}
                            </span>
                          ) : row.otherDevice ? (
                            <span className="text-[12px] text-ink-muted">{t('analysis.otherDevice')}</span>
                          ) : row.otherProtocol ? (
                            <span className="text-[12px] text-ink-muted" data-testid="analysis-other-protocol">{t('analysis.otherProtocol')}</span>
                          ) : (
                            row.judged && <JudgedChange slug={row.testSlug} judged={row.judged} />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </Panel>

      <p className="mt-6 max-w-[70ch] border-t border-line pt-4 text-[12px] leading-relaxed text-ink-muted">
        {t('assessments.disclaimer')}
      </p>
    </>
  )
}

/**
 * Veränderung mit Einordnung.
 *
 * Richtung über Pfeil UND Vorzeichen, nicht über Farbe allein — sonst ist die
 * Aussage für rot-grün-blinde Leser weg. Farbe (besser/schlechter) nur, wenn
 * die Veränderung über der eigenen Schwankung liegt.
 */
function JudgedChange({ slug, judged, testId }: { slug: string; judged: JudgedComparison; testId?: string }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { verdict, difference } = judged
  const Icon = difference === 0 ? Minus : (judged.changePercent ?? difference) > 0 ? ArrowUp : ArrowDown
  return (
    <>
      <span
        className={cn('inline-flex items-center gap-1 text-[13px] tabular-nums', verdict === 'better' ? 'text-accent-text' : verdict === 'worse' ? 'text-critical' : 'text-ink-secondary')}
        title={t('analysis.changeHint')}
      >
        <Icon size={13} strokeWidth={2.4} aria-hidden />
        {formatChange(slug, judged, locale)}
      </span>
      <span className="mt-0.5 block text-[11px] text-ink-muted" data-testid={testId}>
        {verdict === 'unknown_error' ? t('analysis.noVerdict') : t(verdict === 'within_noise' ? 'analysis.withinNoise' : 'analysis.beyondNoise', { limit: formatLimit(slug, judged, locale) })}
      </span>
    </>
  )
}

/** Trend mit Datengrundlage — die Zahl allein wäre eine Behauptung. */
function TrendBadge({
  trend,
}: {
  trend: Trend
}) {
  const { t } = useTranslation()
  const locale = useLocale()

  if (trend.label === 'insufficient') {
    return (
      <span className="text-[12px] text-ink-muted" title={t('analysis.trendInsufficientHint')}>
        {t('analysis.trendLabel.insufficient', { count: trend.points })}
      </span>
    )
  }

  return (
    <span className="text-[12px]" title={trend.label === 'unclear' ? t('analysis.trendUnclearHint') : undefined}>
      {trend.label === 'unclear' && trend.tendency ? t(`analysis.tendency.${trend.tendency}`) : t(`analysis.trendLabel.${trend.label}`)}
      <span className="block text-ink-muted">
        {t('analysis.trendBasis', {
          points: trend.points,
          days: trend.spanDays,
          r2: formatNumber(trend.rSquared ?? 0, locale, 2),
        })}
      </span>
    </span>
  )
}
