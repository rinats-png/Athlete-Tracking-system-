import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronRight } from 'lucide-react'
import { Panel } from '@/components/ui/Panel'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Disclosure } from '@/components/ui/Row'
import { ChangePill } from '@/components/charts/ChangePill'
import { DeepTrend } from '@/components/charts/DeepTrend'
import { standingText } from '@/features/shared/BenchmarkRow'
import { PersonalComparisonBlock } from '@/features/shared/PersonalComparison'
import { ExcludedNote } from '@/features/shared/ExcludedNote'
import { useLocale } from '@/features/shared/useLocale'
import { MeaningPanel } from './MeaningPanel'
import { comparableResults, type ChangeReport } from '@/domain/change'
import { gapKey } from '@/domain/meaning'
import { isModelPercentile, ruleIdOf } from '@/domain/referenceSelection'
import type { Rating } from '@/domain/rating'
import type { ReferenceComparison } from '@/data/references'
import type { StoredResult } from '@/lib/store/localStore'
import { getTest } from '@/data/testCatalog'
import { formatResultValue } from '@/lib/resultView'
import { pick } from '@/i18n/pick'

type View = 'own' | 'age' | 'sport'

/**
 * Die drei Ansichten desselben Ergebnisses (Vorschau 17B): der eigene Verlauf,
 * die Altersgruppe (Bevölkerung) und die Sportart. Jede Referenzgruppe im
 * Code ist schon nach Alter und Geschlecht gewählt; hier wird nur sortiert.
 * Ohne passende, belegte Gruppe steht der gelbe Hinweis da — keine Zahl.
 */
export function ResultViews({
  result,
  results,
  rating,
  change,
  disciplineIds,
  reclassified,
  changeBlock,
  comparisonBlock,
}: {
  result: StoredResult
  results: StoredResult[]
  rating: Rating
  change: ChangeReport
  disciplineIds: (string | null | undefined)[]
  reclassified: ReactNode
  changeBlock: ReactNode
  /** «Quelle & Messverfahren» zu einer Gruppe. */
  comparisonBlock: (comparison: ReferenceComparison) => ReactNode
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const test = getTest(result.testSlug)!
  const primary = rating.comparison
  const all = [...(primary ? [primary] : []), ...rating.alternatives]
  const own = (c: ReferenceComparison) => c.entry.disciplineIds?.some((d) => disciplineIds.includes(d)) ?? false
  const groups: Record<'age' | 'sport', ReferenceComparison | null> = {
    age: all.find((c) => c.entry.cohort === 'population') ?? null,
    sport: all.find((c) => c.entry.cohort === 'athlete' && own(c)) ?? (primary?.entry.cohort === 'athlete' ? primary : null),
  }
  const series = comparableResults(results, result.testSlug, undefined, result)
  const primaryView: View | null = !primary ? null : primary.entry.cohort === 'population' ? 'age' : 'sport'
  const [view, setView] = useState<View>(series.length >= 2 ? 'own' : (primaryView ?? 'own'))

  const value = formatResultValue(result, locale)
  const eyebrow = (
    <span className="eyebrow block">
      <span>{t('result.yourValue')}</span> · {pick(test.name, locale)}
    </span>
  )
  const big = 'font-display text-[52px] leading-none font-bold tracking-[-0.03em] tabular-nums'
  const previous = change.previous
  const gap = <p className="rounded-[var(--radius-card)] bg-[var(--k-tone-note)] p-[18px] text-[13px] leading-relaxed text-[var(--k-tone-note-ink)]">{t(gapKey(result.testSlug, rating.gap))}</p>

  const compare = view === 'own' ? null : groups[view]
  return (
    <div className="space-y-3" data-testid="result-views">
      <SegmentedControl<View>
        label={t('result.viewLabel')}
        value={view}
        onChange={setView}
        options={[
          { value: 'own', label: t('result.viewOwn') },
          { value: 'age', label: t('result.viewAge') },
          { value: 'sport', label: t('result.viewSport') },
        ]}
      />
      <div className="space-y-3" data-testid="result-comparison" data-rule={primary ? ruleIdOf(primary.entry) : ''}>
        {reclassified}
        {view === 'own' ? (
          <>
            <div className="deep-card p-5" data-testid="result-value-card">
              {eyebrow}
              <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <p className={`readout ${big}`}>{value}</p>
                {previous?.score != null && result.score != null && (
                  <ChangePill diff={result.score - previous.score} value={result.score} unit={test.primaryUnit} locale={locale} />
                )}
              </div>
              <DeepTrend
                points={series.map((r) => ({ id: r.id, at: r.performedAt, value: r.score as number, current: r.id === result.id }))}
                errorPercent={change.typicalErrorPercent}
                locale={locale}
              />
              {series.length >= 2 && (
                <p className="mt-3 text-[12px] leading-snug text-[var(--k-deep-soft)]">
                  {t(`testDetail.${test.direction}`)} · {change.typicalErrorPercent == null ? t('result.errorUnknown') : t('result.errorBars', { error: Math.round(change.typicalErrorPercent * 10) / 10 })}
                </p>
              )}
            </div>
            <Panel className="p-[18px]">
              {changeBlock}
              <PersonalComparisonBlock results={results} result={result} noNorm={!primary} previousId={previous?.id} className="mt-3 border-t border-line pt-3" />
              <div className="mt-3 -mb-3 border-t border-line">
                <Disclosure title={t('result.howCompared')} value={<span className="font-semibold text-accent-text">{t('result.details')}</span>}>
                  <p className="text-[13px] leading-relaxed text-ink-secondary">{t('protocol.methodHint')}</p>
                  <ExcludedNote results={results} comparable={series} className="mt-2 text-[12px] text-ink-muted" />
                </Disclosure>
              </div>
            </Panel>
            {primary && (
              <button
                type="button"
                onClick={() => setView(primaryView!)}
                className="panel flex min-h-14 w-full items-center gap-3 p-[18px] text-left"
              >
                <span className="min-w-0 flex-1">
                  <span className="eyebrow block">{t('result.comparison')}</span>
                  <span className="block text-[17px] font-bold" data-testid="result-standing">{standingText(primary, t, locale)}</span>
                  {isModelPercentile(primary) && <span className="block text-[12px] text-ink-muted">{t('result.modelPercentile')}</span>}
                  <span className="block text-[13px] text-ink-secondary">{pick(primary.entry.cohortLabel, locale)}</span>
                </span>
                <ChevronRight size={18} aria-hidden className="shrink-0 text-ink-muted" />
              </button>
            )}
            {!primary && (
              <div>
                <span className="sr-only">{t('result.comparison')}</span>
                {gap}
              </div>
            )}
          </>
        ) : compare ? (
          <>
            <Panel float className="p-5">
              {eyebrow}
              <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <span className={big}>{value}</span>
                <span className="rounded-pill bg-[var(--k-tone-ok)] px-3 py-1 text-[13px] font-semibold text-[var(--k-tone-ok-ink)]" data-testid={compare === primary ? 'result-standing' : undefined}>
                  {standingText(compare, t, locale)}
                </span>
              </div>
              {compare.percentile != null && !compare.entry.orientationOnly && (
                <div className="mt-6" aria-hidden>
                  <div className="percentile-track">
                    <i className="percentile-track__mark" style={{ left: `${Math.max(0, Math.min(100, compare.percentile))}%` }} />
                  </div>
                  <div className="mt-3 flex justify-between text-[13px] text-ink-muted tabular-nums">
                    {[0, 25, 50, 75, 100].map((n) => <span key={n}>{n}</span>)}
                  </div>
                </div>
              )}
              {isModelPercentile(compare) && <p className="mt-2 text-[12px] text-ink-muted">{t('result.modelPercentile')}</p>}
              <p className="mt-3 text-[13px] text-ink-secondary">{t(`testDetail.${test.direction}`)}</p>
            </Panel>
            <Panel className="px-[18px] py-1">
              <div className="py-3">
                <h2 className="eyebrow block">{t('result.comparison')}</h2>
                <p className="mt-1 text-[21px] leading-tight font-bold tracking-[-0.02em]">{pick(compare.entry.cohortLabel, locale)}</p>
                <p className="mt-1 text-[13px] text-ink-secondary">{t(`result.groups.${compare.entry.cohort}`)}</p>
              </div>
              {comparisonBlock(compare)}
            </Panel>
          </>
        ) : (
          <>
            <Panel float className="p-5">
              {eyebrow}
              <span className={`mt-1 block ${big}`}>{value}</span>
            </Panel>
            <p className="rounded-[var(--radius-card)] bg-[var(--k-tone-note)] p-[18px] text-[13px] leading-relaxed text-[var(--k-tone-note-ink)]" data-testid="no-checked-comparison">
              {t('result.noChecked')}
              {!primary && <span className="mt-1 block">{t(gapKey(result.testSlug, rating.gap))}</span>}
            </p>
          </>
        )}
      </div>
      <MeaningPanel result={result} rating={rating} />
    </div>
  )
}
