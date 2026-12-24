import { useMemo, useRef, useState, type ReactNode } from 'react'
import { goalProgress } from '@/domain/testGoal'
import { useTranslation } from 'react-i18next'
import { ChevronRight, Sparkles } from 'lucide-react'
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
import { comparableResults, earlierComparable } from '@/domain/change'
import { coreStatement, previousVerdictOf } from '@/domain/coreStatement'
import { evaluateResult } from '@/domain/evaluation'
import { incomparableReason, notAborted } from '@/domain/protocolMatch'
import { paceFigure } from '@/domain/meaning'
import { testThumbImage } from '@/data/testImages'
import { splitTitle } from './splitTitle'
import { gapKey } from '@/domain/meaning'
import type { PerformanceAssessment } from '@/domain/performanceAssessment'
import { shownRank } from '@/domain/rankDisplay'
import { isModelPercentile, ruleIdOf } from '@/domain/referenceSelection'
import type { Rating } from '@/domain/rating'
import type { ReferenceComparison } from '@/data/references'
import type { StoredResult } from '@/lib/store/localStore'
import { getTest } from '@/data/testCatalog'
import { formatResultValue, isFineDistance } from '@/lib/resultView'
import { chartScale, formatDate } from '@/lib/format'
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
  side,
  next,
  standing,
  sides,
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
  /** Ziel, nächster Schritt und Training: rechte Spalte, auf dem Telefon danach. */
  side: ReactNode
  /** Die hervorgehobene Aktion: auf dem Telefon gleich unter der Wertkarte (M14). */
  next: ReactNode
  /** Links und rechts einzeln gemessen: gehört zur Entwicklung. */
  sides: ReactNode
  /** Stufe und Kader: gehören zum Vergleich. */
  standing: ReactNode
  /** «Quelle & Messverfahren» zu einer Gruppe. */
  comparisonBlock: (comparison: ReferenceComparison) => ReactNode
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, coachMaxAge } = useAppData()
  const profile = data.profile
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
  // Wer selbst eine Gruppe wählt, sieht sie auf dem Telefon gleich unter dem Wert; sonst folgt der Vergleich der Entwicklung.
  const [picked, setPicked] = useState(false)
  const choose = (next: View) => {
    setPicked(true)
    setView(next)
  }

  // Ein älteres Ergebnis zeigt nur, was bis dahin gemessen war.
  const past = a.series
  const scatter = scatterOf(results, result, ratingContextOf(profile))
  // Der Kernsatz bildet nur ab, was Urteil und Zielauswertung hergeben (domain/coreStatement.ts).
  const core = useMemo(() => {
    if (result.score == null) return null
    const context = ratingContextOf(profile)
    const goal = evaluateResult(results, result, { context, goal: profile.testGoals[result.testSlug], maxAge: coachMaxAge }).goal
    return coreStatement({
      assessment: a,
      // Gefeiert wird nur das erste Erreichen: nicht, wenn eine frühere Messung das Ziel schon erfüllte.
      goalReached: goal.available && goal.progress.reached && !goal.progress.metAtStart && !goal.variantUnclear &&
        !earlierComparable(results, result).some((r) => goalProgress([r], result.testSlug, profile.testGoals[result.testSlug])?.reached),
      goalClose: goal.available && goal.certainty === 'within_noise',
      previousVerdict: previousVerdictOf(results, result, a, context),
      notComparable: incomparableReason(result) != null,
    })
  }, [a, results, result, profile, coachMaxAge])
  const pace = paceFigure(result)
  const root = useRef<HTMLDivElement>(null)
  const openReference = () => {
    choose(primaryView!)
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')?.focus())
  }
  // Zahl und Einheit getrennt: die Zahl gross und ungeteilt, die Einheit klein daneben.
  const full = formatResultValue(result, locale, units)
  const cut = full.lastIndexOf('\u00a0')
  const [number, unit] = cut > 0 && !/^\d/.test(full.slice(cut + 1)) ? [full.slice(0, cut), full.slice(cut + 1)] : [full, '']
  const name = splitTitle(pick(test.name, locale))[0]
  const image = testThumbImage(test.slug)
  const testImage = image.startsWith('/testbilder/') ? image : null
  const previous = a.previous
  // Die Achse steht in derselben Einheit wie der Wert darüber.
  const scale = chartScale(test.primaryUnit, units, result.score ?? 0, isFineDistance(test.slug))
  const compare = view === 'own' ? null : groups[view]
  const range = compare ? shownRank(compare).range : null

  const valueCard = (
    <div data-testid="result-value-card">
      <div className="deep-card relative isolate overflow-hidden p-5 sm:p-6">
        {testImage && (
          <img src={testImage} alt="" aria-hidden decoding="async" className="k-testbild pointer-events-none absolute top-0 right-0 -z-10 h-[150px] w-[60%] object-cover opacity-45 [mask-composite:intersect] [mask-image:linear-gradient(to_left,black_30%,transparent),linear-gradient(to_bottom,black_55%,transparent)] lg:w-[45%]" />
        )}
        <h2 className="eyebrow">
          <span>{t('result.yourValue')}</span>
          <span className="block text-[var(--k-deep-soft)]">{name}</span>
        </h2>
        {/* Wert und Differenz stehen für sich; ob die Änderung gesichert ist, sagt erst der Satz darunter. */}
        <div className="mt-3 flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
          <p className="readout font-display leading-[0.95] font-bold tracking-[-0.035em] tabular-nums">
            <span className="text-[clamp(56px,17vw,64px)] whitespace-nowrap">{number}</span>
            {unit && <> <span className="text-[22px] font-semibold tracking-normal text-[var(--k-deep-soft)]">{unit}</span></>}
          </p>
          {view === 'own' && previous?.score != null && result.score != null && (
            <ChangePill slug={result.testSlug} diff={result.score - previous.score} near={previous.score} locale={locale} units={units} reference={t('result.refPrevious')} deep />
          )}
        </div>
        {pace && view === 'own' && (
          <p className="mt-2 text-[14px] text-[var(--k-deep-soft)]" data-testid="result-pace">{t('result.pace', { pace: pace.pace, unit: pace.unit })}</p>
        )}
        {core && (
          <p key={result.id} className={`mt-4 flex items-start gap-2 text-[17px] leading-snug font-semibold text-balance ${core.celebrate ? 'k-feier' : ''}`} data-testid="result-core" data-key={core.key}>
            {core.celebrate && <Sparkles size={18} aria-hidden className="mt-[2px] shrink-0 text-[var(--k-deep-accent)]" />}
            <span className="min-w-0">{t(`result.core.${core.key}`, core.key === 'conditions' ? { context: a.reliable.reason ?? undefined } : core.key === 'notComparable' && !notAborted(result) ? { context: 'aborted' } : undefined)}</span>
          </p>
        )}
        {view === 'own' && past.length >= 2 && (
          <div className="mt-4">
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
              emphasizeLast
            />
          </div>
        )}
      </div>
      {/* Richtung und Messschwankung: leise unter der Karte. */}
      <p className="mt-2 px-1 text-[13px] leading-snug text-ink-secondary">
        {view === 'own' && past.length >= 2
          ? <>{t(`testDetail.${test.direction}`)} · {scatterLine(t, locale, scatter, result, units)}</>
          : t(`testDetail.${test.direction}`)}
      </p>
    </div>
  )

  // Reine Beschreibung: der frühere Wert steht daneben; das Urteil bleibt beim Kernsatz oben.
  const sinceLast = view === 'own' && previous?.score != null && result.score != null && (
    <section className="panel p-[18px]" data-testid="result-since-last">
      <h2 className="section-title">{t('result.sinceLast')}</h2>
      <p className="mt-2 text-[14px] text-ink-secondary">{t('result.sinceLastText', { date: formatDate(previous.performedAt, locale), value: formatResultValue(previous, locale, units) })}</p>
    </section>
  )

  const development = (
    <Panel className="order-3 p-[18px]">
      <DevelopmentBlock results={results} result={result} chart={false} retest={false} hideReference={!primary} stateShown={!!primary} />
      {sides}
      <div className="mt-3 -mb-3 border-t border-line">
        <Disclosure title={t('result.howCompared')} value={<span className="font-semibold text-accent-text">{t('result.details')}</span>}>
          <p className="text-[13px] leading-relaxed text-ink-secondary">{t('protocol.methodHint')}</p>
          <ExcludedNote results={results} comparable={series} className="mt-2 text-[12px] text-ink-muted" />
        </Disclosure>
      </div>
    </Panel>
  )

  // Ohne Vergleich eine ruhige Zeile mit dem Grund, keine Warnfläche.
  const quiet = 'mt-1 text-[13px] leading-relaxed text-ink-secondary'
  const comparison = (
    <section className={`space-y-3 ${picked && view !== 'own' ? 'order-2' : 'order-4'}`} data-testid="result-comparison" data-rule={primary ? ruleIdOf(primary.entry) : ''}>
      {view === 'own' ? (
        primary ? (
          <button type="button" onClick={openReference} className="panel flex min-h-14 w-full items-center gap-3 p-[18px] text-left">
            <span className="min-w-0 flex-1">
              <span className="eyebrow block">{t('result.comparison')}</span>
              <span className="block text-[21px] leading-tight font-bold tracking-[-0.02em]" data-testid="result-standing">{standingText(primary, t, locale)}</span>
              {isModelPercentile(primary) && <span className="block text-[12px] text-ink-muted">{t('result.modelPercentile')}</span>}
              <span className="mt-1 block text-[13px] text-ink-secondary">{pick(primary.entry.cohortLabel, locale)}</span>
              <DeviationNote entry={primary.entry} />
            </span>
            <ChevronRight size={18} aria-hidden className="shrink-0 text-ink-muted" />
          </button>
        ) : (
          <div className="px-1 py-1">
            <h2 className="eyebrow">{t('result.comparison')}</h2>
            <p className={quiet}>{t(gapKey(result.testSlug, rating.gap))}</p>
          </div>
        )
      ) : compare ? (
        <Panel className="px-[18px] py-1">
          <div className="py-3">
            <h2 className="eyebrow block">{t('result.comparison')}</h2>
            <p className="mt-1 text-[19px] leading-snug font-bold tracking-[-0.02em]" data-testid={compare === primary ? 'result-standing' : undefined}>
              {standingText(compare, t, locale)}
            </p>
            {range && !compare.entry.orientationOnly && (
              <div className="mt-4" aria-hidden data-testid="result-range">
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
            <p className="mt-3 text-[14px] font-semibold">{pick(compare.entry.cohortLabel, locale)}</p>
            <p className="text-[13px] text-ink-secondary">{t(`result.groups.${compare.entry.cohort}`)}</p>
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
      ) : (
        <div className="px-1 py-1" data-testid="no-checked-comparison">
          <h2 className="eyebrow">{t('result.comparison')}</h2>
          <p className={quiet}>{t('result.noChecked')}</p>
          {!primary && <p className={quiet}>{t(gapKey(result.testSlug, rating.gap))}</p>}
        </div>
      )}
      {standing}
    </section>
  )

  return (
    <div ref={root} className="space-y-3" data-testid="result-views">
      <SegmentedControl<View>
        className="[&>button]:px-2 [&>button]:text-[13px] lg:max-w-md"
        label={t('result.viewLabel')}
        value={view}
        onChange={choose}
        options={[
          { value: 'own', label: t('result.viewOwn') },
          { value: 'age', label: t('result.viewAge') },
          { value: 'sport', label: t('result.viewSport') },
        ]}
      />
      {/* Telefon: eine Folge (die Spalten lösen sich auf). Breit: Wertkarte und Verlauf links, Vergleich, Ziel und nächster Schritt rechts. */}
      <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-start lg:gap-4">
        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-3">
          <div className="order-1 min-w-0 space-y-3">
            {reclassified}
            {valueCard}
            {sinceLast}
            {notes}
          </div>
          {development}
        </div>
        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-3">
          {comparison}
          <div className="order-2 min-w-0 empty:hidden">{next}</div>
          <div className="order-4 flex min-w-0 flex-col gap-3">{side}</div>
        </div>
      </div>
    </div>
  )
}
