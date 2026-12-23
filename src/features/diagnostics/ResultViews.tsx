import { useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronRight } from 'lucide-react'
import { Panel } from '@/components/ui/Panel'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Disclosure } from '@/components/ui/Row'
import { ChangePill } from '@/components/charts/ChangePill'
import { DeepChart } from '@/components/charts/DeepChart'
import { scatterLine } from '@/features/shared/scatterLine'
import { ratingContextOf } from '@/domain/referenceSelection'
import { scatterOf } from '@/domain/scatter'
import { DeviationNote, standingText } from '@/features/shared/BenchmarkRow'
import { DevelopmentBlock } from '@/features/shared/DevelopmentBlock'
import { ExcludedNote } from '@/features/shared/ExcludedNote'
import { useLocale } from '@/features/shared/useLocale'
import { MeaningPanel } from './MeaningPanel'
import { comparableResults } from '@/domain/change'
import { gapKey } from '@/domain/meaning'
import type { PerformanceAssessment } from '@/domain/performanceAssessment'
import { shownRank } from '@/domain/rankDisplay'
import { isModelPercentile, ruleIdOf } from '@/domain/referenceSelection'
import type { Rating } from '@/domain/rating'
import type { ReferenceComparison } from '@/data/references'
import type { StoredResult } from '@/lib/store/localStore'
import { getTest } from '@/data/testCatalog'
import { formatResultValue, isFineDistance } from '@/lib/resultView'
import { chartScale } from '@/lib/format'
import { useAppData } from '@/lib/store/AppDataProvider'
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
  assessment: a,
  notes,
  disciplineIds,
  retest,
  reclassified,
  comparisonBlock,
}: {
  result: StoredResult
  results: StoredResult[]
  rating: Rating
  assessment: PerformanceAssessment
  /** Vorbehalte zur Messung: direkt unter der Wertkarte, in jeder Ansicht. */
  notes: ReactNode
  disciplineIds: (string | null | undefined)[]
  reclassified: ReactNode
  /** «Erneut messen»: dritte Karte. */
  retest: ReactNode
  /** «Quelle & Messverfahren» zu einer Gruppe. */
  comparisonBlock: (comparison: ReferenceComparison) => ReactNode
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const profile = useAppData().data.profile
  const units = profile.unitSystem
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
  const [view, setView] = useState<View>(a.series.length >= 2 ? 'own' : (primaryView ?? 'own'))

  // Ein älteres Ergebnis zeigt nur, was bis dahin gemessen war.
  const past = a.series
  const scatter = scatterOf(results, result, ratingContextOf(profile))
  const root = useRef<HTMLDivElement>(null)
  const openReference = () => {
    setView(primaryView!)
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')?.focus())
  }
  // Die Einheit darf bei grosser Schrift in die nächste Zeile; die Zahl bleibt ganz.
  const value = formatResultValue(result, locale, units).replace(/\u00a0/g, ' ')
  const eyebrow = (
    <h2 className="eyebrow">
      <span>{t('result.yourValue')}</span> · {pick(test.name, locale)}
    </h2>
  )
  const big = 'font-display text-[clamp(36px,12vw,52px)] leading-none font-bold tracking-[-0.03em] tabular-nums'
  const previous = a.previous
  // Die Achse steht in derselben Einheit wie der Wert darüber.
  const scale = chartScale(test.primaryUnit, units, result.score ?? 0, isFineDistance(test.slug))
  const seconds = test.primaryUnit === 's' && past.some((r) => (r.score as number) >= 60)
  const gap = <p className="rounded-[var(--radius-card)] bg-[var(--k-tone-note)] p-[18px] text-[13px] leading-relaxed text-[var(--k-tone-note-ink)]">{t(gapKey(result.testSlug, rating.gap))}</p>

  const compare = view === 'own' ? null : groups[view]
  const range = compare ? shownRank(compare).range : null
  // Ohne Vergleichsgruppe steht zuerst, was der Wert für die eigene Entwicklung leistet; der Grund folgt genau einmal.
  const developmentFirst = !primary && view === 'own'
  const development = (
    <Panel className="p-[18px]">
      <DevelopmentBlock results={results} result={result} chart={false} retest={false} hideReference={!primary} stateShown={!!primary} />
      <div className="mt-3 -mb-3 border-t border-line">
        <Disclosure title={t('result.howCompared')} value={<span className="font-semibold text-accent-text">{t('result.details')}</span>}>
          <p className="text-[13px] leading-relaxed text-ink-secondary">{t('protocol.methodHint')}</p>
          <ExcludedNote results={results} comparable={series} className="mt-2 text-[12px] text-ink-muted" />
        </Disclosure>
      </div>
    </Panel>
  )
  return (
    <div ref={root} className="space-y-3" data-testid="result-views">
      <SegmentedControl<View>
        className="[&>button]:px-2 [&>button]:text-[13px]"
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
                  <ChangePill slug={result.testSlug} diff={result.score - previous.score} near={previous.score} locale={locale} units={units} reference={t('result.refPrevious')} />
                )}
              </div>
              {past.length >= 2 && (
                <>
                  <DeepChart
                    testId="development-chart"
                    points={past.map((r) => ({ performedAt: r.performedAt, value: (r.score as number) * scale.factor, testSlug: r.testSlug, protocol: r.protocol }))}
                    unit={scale.unit}
                    locale={locale}
                    label={t('development.chart', { test: pick(test.name, locale) })}
                    height={190}
                    line={a.stage === 'established' ? a.trend?.line?.map((p) => ({ ...p, value: p.value * scale.factor })) : null}
                    errorPercent={scatter.percent}
                    errorAbsolute={scatter.absolute == null ? null : scatter.absolute * scale.factor}
                  />
                  <p className="mt-2 text-[12px] leading-snug text-[var(--k-deep-soft)]">
                    {!seconds && scale.unit && `${scale.unit} · `}
                    {t(`testDetail.${test.direction}`)} · {scatterLine(t, locale, scatter, result, units)}
                  </p>
                </>
              )}
            </div>
            {notes}
            {primary && (
              <button
                type="button"
                onClick={openReference}
                className="panel flex min-h-14 w-full items-center gap-3 p-[18px] text-left"
              >
                <span className="min-w-0 flex-1">
                  <span className="eyebrow block">{t('result.comparison')}</span>
                  <span className="block text-[17px] font-bold" data-testid="result-standing">{standingText(primary, t, locale)}</span>
                  {isModelPercentile(primary) && <span className="block text-[12px] text-ink-muted">{t('result.modelPercentile')}</span>}
                  <span className="block text-[13px] text-ink-secondary">{pick(primary.entry.cohortLabel, locale)}</span>
                  <DeviationNote entry={primary.entry} />
                </span>
                <ChevronRight size={18} aria-hidden className="shrink-0 text-ink-muted" />
              </button>
            )}
            {developmentFirst && development}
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
                <span className="rounded-pill bg-surface-sunken px-3 py-1 text-[13px] font-semibold text-ink" data-testid={compare === primary ? 'result-standing' : undefined}>
                  {standingText(compare, t, locale)}
                </span>
              </div>
              {range && !compare.entry.orientationOnly && (
                <div className="mt-6" aria-hidden data-testid="result-range">
                  <div className="percentile-track">
                    {/* Der belegte Bereich, nie ein einzelner Punkt (rankDisplay). */}
                    <i className="percentile-track__range" style={{ left: `${range.from ?? 0}%`, right: `${100 - (range.to ?? 100)}%` }} />
                  </div>
                  <div className="mt-3 flex justify-between text-[13px] text-ink-muted tabular-nums">
                    {[0, 25, 50, 75, 100].map((n) => <span key={n}>{n}</span>)}
                  </div>
                </div>
              )}
              <DeviationNote entry={compare.entry} />
              {isModelPercentile(compare) && <p className="mt-2 text-[12px] text-ink-muted">{t('result.modelPercentile')}</p>}
              <p className="mt-3 text-[13px] text-ink-secondary">{t(`testDetail.${test.direction}`)}</p>
            </Panel>
            {notes}
            <Panel className="px-[18px] py-1">
              <div className="py-3">
                <h2 className="eyebrow block">{t('result.comparison')}</h2>
                <p className="mt-1 text-[21px] leading-tight font-bold tracking-[-0.02em]">{pick(compare.entry.cohortLabel, locale)}</p>
                <p className="mt-1 text-[13px] text-ink-secondary">{t(`result.groups.${compare.entry.cohort}`)}</p>
                {view === 'age' && (
                  <p className="text-[13px] text-ink-secondary" data-testid="age-range">
                    {compare.entry.ageMin > 0 && compare.entry.ageMax < 120
                      ? t('result.ageRange', { from: compare.entry.ageMin, to: compare.entry.ageMax })
                      : compare.entry.ageMin > 0
                        ? t('result.ageFrom', { from: compare.entry.ageMin })
                        : compare.entry.ageMax < 120
                          ? t('result.ageTo', { to: compare.entry.ageMax })
                          : t('result.ageNone')}
                  </p>
                )}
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
            {notes}
            <p className="rounded-[var(--radius-card)] bg-[var(--k-tone-note)] p-[18px] text-[13px] leading-relaxed text-[var(--k-tone-note-ink)]" data-testid="no-checked-comparison">
              {t('result.noChecked')}
              {!primary && <span className="mt-1 block">{t(gapKey(result.testSlug, rating.gap))}</span>}
            </p>
          </>
        )}
      </div>
      {retest}
      {/* Der Vergleich mit sich selbst und der Umschalter «Vergleichen mit»: in jeder Ansicht da. */}
      {!developmentFirst && development}
      <MeaningPanel result={result} rating={rating} />
    </div>
  )
}
