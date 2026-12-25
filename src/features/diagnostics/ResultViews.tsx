import { useMemo, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { goalProgress } from '@/domain/testGoal'
import { useTranslation } from 'react-i18next'
import { ArrowDownRight, ArrowRight, ArrowUpRight, ChevronRight, ScanLine, Sparkles } from 'lucide-react'
import { Panel } from '@/components/ui/Panel'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Disclosure } from '@/components/ui/Row'
import { CardHead, ChangeSentence, LastPill, verdictSentence } from '@/features/shared/LastChange'
import { Fold } from '@/features/profil/Zeilen'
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
import { splitTitle } from './splitTitle'
import { gapKey } from '@/domain/meaning'
import type { PerformanceAssessment } from '@/domain/performanceAssessment'
import { shownRank } from '@/domain/rankDisplay'
import { isModelPercentile, ruleIdOf } from '@/domain/referenceSelection'
import type { Rating } from '@/domain/rating'
import type { ReferenceComparison } from '@/data/references'
import type { StoredResult } from '@/lib/store/localStore'
import { getTest } from '@/data/testCatalog'
import { formatDifference, formatResultValue, isFineDistance } from '@/lib/resultView'
import { chartScale, formatSigned } from '@/lib/format'
import { useAppData } from '@/lib/store/AppDataProvider'
import { pick } from '@/i18n/pick'

type Tab = 'entwicklung' | 'ziele' | 'vergleich'
const TABS: Tab[] = ['entwicklung', 'ziele', 'vergleich']
type Group = 'age' | 'sport'

/**
 * Die drei Reiter desselben Ergebnisses (Entwurf 007): Entwicklung, Ziele,
 * Vergleich. Im Vergleich getrennt Altersgruppe (Bevölkerung) und Sportart;
 * jede Referenzgruppe im Code ist schon nach Alter und Geschlecht gewählt, hier
 * wird nur sortiert. Ohne passende, belegte Gruppe steht der Hinweis da — keine
 * Zahl. Der Reiter steht in der Adresse, damit «Zurück» ihn wiederfindet.
 */
export function ResultViews({
  result,
  results,
  rating,
  assessment: a,
  notes,
  disciplineIds,
  side,
  standing,
  sides,
  next,
  after,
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
  /** Ziel, Stufe und Ausblick: der Reiter «Ziele». */
  side: ReactNode
  /** Der nächste Schritt, direkt nach Deutung und Verlauf. */
  next: ReactNode
  /** Messverfahren und Teilen, darunter. */
  after: ReactNode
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
  const primaryView: Group | null = !primary ? null : primary.entry.cohort === 'population' ? 'age' : 'sport'
  const [params, setParams] = useSearchParams()
  const tab = TABS.find((x) => x === params.get('ansicht')) ?? 'entwicklung'
  const choose = (to: Tab) => setParams(to === 'entwicklung' ? {} : { ansicht: to }, { replace: true })
  const [group, setGroup] = useState<Group>(primaryView ?? 'age')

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
    setGroup(primaryView!)
    choose('vergleich')
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')?.focus())
  }
  // Zahl und Einheit getrennt: die Zahl gross und ungeteilt, die Einheit klein daneben.
  const full = formatResultValue(result, locale, units)
  const cut = full.lastIndexOf('\u00a0')
  const [number, unit] = cut > 0 && !/^\d/.test(full.slice(cut + 1)) ? [full.slice(0, cut), full.slice(cut + 1)] : [full, '']
  const name = splitTitle(pick(test.name, locale))[0]
  const previous = a.previous
  // Die Achse steht in derselben Einheit wie der Wert darüber.
  const scale = chartScale(test.primaryUnit, units, result.score ?? 0, isFineDistance(test.slug))
  const compare = groups[group]
  const range = compare ? shownRank(compare).range : null

  const direction = past.length >= 2
    ? <>{t(`testDetail.${test.direction}`)} · {scatterLine(t, locale, scatter, result, units)}</>
    : t(`testDetail.${test.direction}`)

  const valueCard = (
    <div data-testid="result-value-card">
      <div className="deep-card relative px-[18px] pt-4 pb-3 sm:p-6">
        <h2><CardHead name={name} to={`/verlauf/test/${test.slug}`} /></h2>
        {/* Wert und Differenz stehen für sich; ob die Änderung gesichert ist, sagt erst der Satz darunter. */}
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <p className="readout font-display leading-[0.95] font-bold tracking-[-0.035em] tabular-nums">
            <span className="text-[clamp(44px,13.5vw,56px)] whitespace-nowrap">{number}</span>
            {unit && <> <span className="text-[22px] font-semibold tracking-normal text-[var(--k-deep-soft)]">{unit}</span></>}
          </p>
          {previous?.score != null && result.score != null && (
            <LastPill slug={result.testSlug} diff={result.score - previous.score} near={previous.score} units={units} />
          )}
        </div>
        {pace && (
          <p className="mt-2 text-[14px] text-[var(--k-deep-soft)]" data-testid="result-pace">{t('result.pace', { pace: pace.pace, unit: pace.unit })}</p>
        )}
        {/* Direkt unter dem Wert: der Abstand in Worten, darunter was er bedeutet (Fachlogik). */}
        {previous?.score != null && result.score != null && (
          <ChangeSentence className="mt-1.5 text-[0.75rem] leading-snug text-[var(--k-deep-soft)]" slug={result.testSlug} diff={result.score - previous.score} near={previous.score} units={units} since={previous.performedAt} at={result.performedAt} />
        )}
        {core && (
          <p key={result.id} className={`mt-0.5 flex items-start gap-2 text-[0.8125rem] leading-snug font-semibold text-balance ${core.celebrate ? 'k-feier' : ''}`} data-testid="result-core" data-key={core.key}>
            {core.celebrate && <Sparkles size={18} aria-hidden className="mt-[2px] shrink-0 text-[var(--k-deep-accent)]" />}
            <span className="min-w-0">{t(`result.core.${core.key}`, core.key === 'conditions' ? { context: a.reliable.reason ?? undefined } : core.key === 'notComparable' && !notAborted(result) ? { context: 'aborted' } : undefined)}</span>
          </p>
        )}
        {core?.key === 'best' && a.reliable.verdict == null && a.reliable.reason !== 'equipment' && a.reliable.reason !== 'attempts' && (
          <p className="mt-0.5 text-[0.75rem] leading-snug text-[var(--k-deep-soft)]" data-testid="result-open-day">{t('result.openDay')}</p>
        )}
        {past.length >= 2 && (
          <div className="-mt-1 -mb-1">
            <DeepChart
              testId="development-chart"
              points={past.map((r) => ({ performedAt: r.performedAt, value: (r.score as number) * scale.factor, testSlug: r.testSlug, protocol: r.protocol }))}
              unit={scale.unit}
              locale={locale}
              label={t('development.chart', { test: pick(test.name, locale) })}
              height={80}
              monthDates
              line={a.stage === 'established' ? a.trend?.line?.map((p) => ({ ...p, value: p.value * scale.factor })) : null}
              errorPercent={scatter.percent}
              errorAbsolute={scatter.absolute == null ? null : scatter.absolute * scale.factor}
              emphasizeLast
            />
          </div>
        )}
      </div>
      {/* Richtung und Messschwankung: leise unter der Karte. */}
      <p className="mt-1.5 px-1 text-[0.75rem] leading-snug text-ink-secondary">{direction}</p>
    </div>
  )

  // Seit der letzten Messung: Zahlen und Urteil stammen aus `performanceAssessment.ts`.
  const observed = previous?.score != null ? a.observed : null
  const percent = observed && test.direction === 'higher_is_better' ? observed.changePercent : null
  const SinceIcon = !observed || observed.difference === 0 ? ArrowRight : observed.difference > 0 ? ArrowUpRight : ArrowDownRight
  const since = observed && (
    <section className="-mt-1 min-w-0 space-y-2" data-testid="result-since">
      <h2 className="section-title">{t('result.sinceLast')}</h2>
      <Panel className="px-[18px] py-3.5">
        <div className="flex items-start justify-between gap-3">
          <p className="readout min-w-0 text-[34px] leading-none font-bold tracking-[-0.03em] whitespace-nowrap tabular-nums">
            {percent != null
              ? <>{formatSigned(percent, locale, 1)}<span className="text-[18px] font-semibold"> %</span></>
              : formatDifference(result.testSlug, observed.difference, locale, { near: previous!.score as number, units })}
          </p>
          <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-accent-quiet text-accent-text"><SinceIcon size={20} /></span>
        </div>
        <p className="mt-1.5 text-[0.8125rem] leading-snug text-ink-secondary">{t('result.previousWas', { date: new Date(previous!.performedAt).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: previous!.performedAt.slice(0, 4) === result.performedAt.slice(0, 4) ? undefined : 'numeric' }), value: formatResultValue(previous!, locale, units) })}</p>
      </Panel>
    </section>
  )
  const meaning = observed && (
    <Panel className="flex items-start gap-3 px-[18px] py-3.5" data-testid="result-meaning">
      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-accent-quiet text-accent-text"><ScanLine size={20} /></span>
      <div className="min-w-0 hyphens-auto [overflow-wrap:anywhere]">
        <h2 className="text-[0.9375rem] leading-snug font-bold">{t('result.differenceMeans')}</h2>
        <p className="mt-1 text-[0.75rem] leading-snug text-ink-secondary">
          {verdictSentence(t, { verdict: a.reliable.verdict, reason: a.reliable.reason }, a.reliable.comparedTo === 'average' ? t('result.vsAverage', { count: a.reliable.base!.count }) : t('result.vsPrevious'))}
        </p>
      </div>
    </Panel>
  )

  const development = (
    <Fold testId="result-development" title={t('result.allComparisons')}>
      <div className="px-[18px] pb-[18px]">
        <DevelopmentBlock results={results} result={result} chart={false} retest={false} hideReference={!primary} stateShown={!!primary} />
        {sides}
        <div className="mt-3 -mb-3 border-t border-line">
          <Disclosure title={t('result.howCompared')} value={<span className="font-semibold text-accent-text">{t('result.details')}</span>}>
            <p className="text-[13px] leading-relaxed text-ink-secondary">{t('protocol.methodHint')}</p>
            <ExcludedNote results={results} comparable={series} className="mt-2 text-[12px] text-ink-muted" />
          </Disclosure>
        </div>
      </div>
    </Fold>
  )

  // Ohne Vergleich eine ruhige Zeile mit dem Grund, keine Warnfläche.
  const quiet = 'mt-1 text-[13px] leading-relaxed text-ink-secondary'
  const teaser = primary ? (
    <button type="button" onClick={openReference} className="panel flex min-h-14 w-full items-center gap-3 p-[18px] text-left">
      <span className="min-w-0 flex-1">
        <span className="eyebrow block">{t('result.comparison')}</span>
        <span className="block text-[19px] leading-tight font-bold tracking-[-0.02em]" data-testid="result-standing">{standingText(primary, t, locale)}</span>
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

  const comparison = (
    <section className="space-y-3" data-testid="result-comparison" data-rule={primary ? ruleIdOf(primary.entry) : ''}>
      <SegmentedControl<Group>
        label={t('result.viewLabel')}
        value={group}
        onChange={setGroup}
        options={[
          { value: 'age', label: t('result.viewAge') },
          { value: 'sport', label: t('result.viewSport') },
        ]}
      />
      {compare ? (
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
            {group === 'age' && (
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
      <SegmentedControl<Tab>
        className="max-[359px]:[&>button]:px-1 lg:max-w-md"
        label={t('result.viewLabel')}
        value={tab}
        onChange={choose}
        options={[
          { value: 'entwicklung', label: t('profilBezug.option.development') },
          { value: 'ziele', label: t('profilBezug.option.goal') },
          { value: 'vergleich', label: t('profilBezug.option.population') },
        ]}
      />
      {tab === 'entwicklung' ? (
        /* Telefon: eine Folge. Breit: Wert links, Deutung und nächster Schritt rechts. */
        <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-start lg:gap-4">
          <div className="min-w-0 space-y-3">
            {reclassified}
            {valueCard}
            {notes}
          </div>
          <div className="min-w-0 space-y-3">
            {since}
            {meaning}
            {next}
            <section data-testid="result-comparison" data-rule={primary ? ruleIdOf(primary.entry) : ''}>{teaser}</section>
            {after}
            {development}
          </div>
        </div>
      ) : (
        <div className="max-w-[760px] space-y-3">
          {reclassified}
          {notes}
          {tab === 'ziele' ? side : comparison}
        </div>
      )}
    </div>
  )
}
