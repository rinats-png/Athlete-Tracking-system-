import { OutdatedNote } from '@/features/shared/OutdatedNote'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, CalendarRange, Gauge, Play, Users, Activity, Lightbulb, Timer } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { KydonCurve } from '@/components/kydon/KydonFormen'
import { RadarProfile } from '@/components/charts/RadarProfile'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { RatingWord } from '@/features/shared/RatingScale'
import { ScoreSummary } from '@/features/shared/ScoreSummary'
import { performanceScore, unratedAxesBlocking } from '@/domain/performanceScore'
import { RuleStatusNote } from '@/features/shared/RuleStatusNote'
import { BenchmarkRow } from '@/features/shared/BenchmarkRow'
import { useLocale } from '@/features/shared/useLocale'
import { ratingContextOf, disciplineIdsOf } from '@/features/shared/profileContext'
import { AnalysisDeepDive } from './AnalysisScreen'
import { AnalysisTabs } from '@/features/runs/AnalysisTabs'
import { useAppData } from '@/lib/store/AppDataProvider'
import { disciplineById } from '@/data/sportProfiles'
import { getTest } from '@/data/testCatalog'
import { isPendingAxis, axisLabel } from '@/data/profileAxes'
import { radarProfile } from '@/lib/scoring'
import { limiters, strengths } from '@/domain/insights'
import { requirementGap } from '@/domain/requirementGap'


import { LeverPanel } from '@/features/overview/LeverPanel'
import { nextTests } from '@/domain/nextTest'
import { rateResult, ratingFromPercentile } from '@/domain/rating'
import { formatNumber } from '@/lib/format'
import { EmptyState } from '@/components/ui/EmptyState'
import { pick } from '@/i18n/pick'

/**
 * Die Analyse (Konzept §19–§20): Stärken, Potenzial, die Empfehlung mit
 * Begründung, das Performance-Profil je Sportart und das Benchmarking.
 * Darunter die vertiefte Auswertung des bisherigen Analysebereichs —
 * Belastbarkeit, Ausgewogenheit, Terminvergleich —, die weiter gilt.
 */
export function AnalysisHome() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  const profile = data.profile
  const context = ratingContextOf(profile)
  const sports = disciplineIdsOf(profile).map((id) => disciplineById(id)).filter((d): d is NonNullable<typeof d> => d != null)

  const axes = useMemo(() => radarProfile(data.results, 'population', new Date(), profile.disciplineId, ratingContextOf(profile)), [data.results, profile])
  const strong = useMemo(() => strengths(axes, data.results), [axes, data.results])
  const weak = useMemo(() => limiters(axes, data.results), [axes, data.results])
  const gap = useMemo(() => requirementGap(axes, profile.disciplineId), [axes, profile.disciplineId])
  const suggestion = useMemo(
    () =>
      nextTests({
        disciplineId: profile.disciplineId,
        additionalDisciplineIds: profile.additionalDisciplineIds,
        goalKey: profile.goalKey,
        sex: profile.sex,
        birthDate: profile.birthDate,
        reminderIntervalDays: profile.reminderIntervalDays,
        results: data.results,
      })[0] ?? null,
    [profile, data.results],
  )
  const suggestedTest = suggestion ? getTest(suggestion.slug) : null

  const measuredSlugs = useMemo(
    () => [...new Set(data.results.filter((r) => r.score != null).map((r) => r.testSlug))].filter((slug) => getTest(slug)),
    [data.results],
  )
  const [benchmarkSlug, setBenchmarkSlug] = useState<string | null>(null)
  const activeSlug = benchmarkSlug ?? measuredSlugs[0] ?? null
  const latest = activeSlug ? data.results.find((r) => r.testSlug === activeSlug && r.score != null) : null
  const rating = latest ? rateResult(latest, context) : null
  const comparisons = rating ? [...(rating.comparison ? [rating.comparison] : []), ...rating.alternatives] : []

  if (data.results.length === 0) {
    return (
      <EmptyState
        title={t('analysis.emptyTitle')}
        body={t('analysis.emptyBody')}
        action={
          <Button asChild variant="primary">
            <Link to="/diagnostik">{t('nav.diagnostics')}</Link>
          </Button>
        }
      />
    )
  }

  const unrated = unratedAxesBlocking(axes, 1)
  const potential = weak[0] ?? axes.find((a) => !a.hasData && !isPendingAxis(a.axisId)) ?? null
  const shownStrengths =
    strong.length > 0
      ? strong.slice(0, 3)
      : [...axes].filter((a) => a.score != null).sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, 2).map((a) => ({ axisId: a.axisId, score: a.score as number }))

  return (
    <>
      <ScreenHeader eyebrow={t('analysisHome.eyebrow')} title={t('analysisHome.title')} intro={t('analysisHome.intro')} />
      <AnalysisTabs active="profile" />

      {/*
       * Analyse-Muster der Vorlage (63461, kleines Bild «Analyse»): genau ein
       * Blickfang — das grösste Potenzial als breite Glasfläche mit ruhiger
       * Welle am Fuss (Dekoration, keine Zeitreihe). Darunter Stärken und
       * Empfehlung als ruhige Flächen mit geraden Leselinien.
       */}
      <section className="k-glass relative mb-3 overflow-hidden px-5 pt-4 pb-12" data-testid="analysis-potential">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[46%]"><KydonCurve type="week" /></div>
        <h2 className="relative text-[14px] font-medium text-ink-secondary">{t('overview.potential')}</h2>
        {potential ? (
          <div className="relative">
            <p className="mt-1.5 text-[27px] leading-[1.15] font-semibold tracking-[-0.02em] text-ink hyphens-auto [overflow-wrap:anywhere]">{axisLabel(potential.axisId, t, locale)}</p>
            <p className="mt-1.5 max-w-[34ch] text-[14px] leading-snug text-ink-secondary">
              {'hasData' in potential && !potential.hasData ? t('overview.potentialUnmeasured') : t('overview.potentialBody')}
            </p>
          </div>
        ) : (
          <p className="relative mt-1.5 text-[14px] text-ink-secondary">{unrated > 0 ? t('overview.unrated', { count: unrated }) : t('insights.noFindings')}</p>
        )}
      </section>

      <div className="grid gap-3 md:grid-cols-2 md:items-start md:gap-4">
        <Panel>
          <PanelHeader title={t('overview.strengths')} />
          <ul className="divide-y divide-line">
            {shownStrengths.map((f) => (
              <li key={f.axisId} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span className="text-[15px] font-medium">{axisLabel(f.axisId, t, locale)}</span>
                <RatingWord level={ratingFromPercentile(f.score)} />
              </li>
            ))}
            {shownStrengths.length === 0 && <li className="px-4 py-3 text-[13px] text-ink-secondary">{unrated > 0 ? t('overview.unrated', { count: unrated }) : t('overview.noStrengths')}</li>}
          </ul>
        </Panel>
        <Panel float>
          <PanelHeader title={t('analysisHome.recommendation')} />
          {suggestion && suggestedTest ? (
            <div className="px-4 py-3">
              <p className="text-[21px] leading-tight font-semibold tracking-[-0.01em]">{pick(suggestedTest.name, locale)}</p>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-secondary">
                <span className="label-tag mr-1.5">{t('analysisHome.reasonLabel')}</span>
                {suggestion.reasons.slice(0, 3).map((r) => t(`overview.reasons.${r}`)).join(' ')}
              </p>
              <Button asChild variant="primary" size="sm" className="mt-3">
                <Link to={`/tests/${suggestedTest.slug}`}>
                  <Play size={13} strokeWidth={2.5} aria-hidden />
                  {t('overview.testNow')}
                </Link>
              </Button>
            </div>
          ) : (
            <p className="px-4 py-3 text-[13px] text-ink-secondary">{t('insights.nextNone')}</p>
          )}
        </Panel>
      </div>

      <section className="mt-4 grid gap-4 lg:grid-cols-2">
        {sports.map((sport) => (
          <SportProfilePanel key={sport.id} sportId={sport.id} name={pick(sport.name, locale)} />
        ))}
      </section>

      <LeverPanel gap={gap} className="mt-4" />

      <Panel className="mt-4">
        <PanelHeader
          className="flex-wrap"
          title={t('analysisHome.benchmark')}
          note={t('analysisHome.benchmarkHint')}
          action={
            measuredSlugs.length > 1 ? (
              <select
                aria-label={t('analysisHome.chooseTest')}
                value={activeSlug ?? ''}
                onChange={(e) => setBenchmarkSlug(e.target.value)}
                className="h-11 max-w-[200px] rounded-[var(--radius-sm)] border border-line bg-surface-sunken px-2 text-[16px]"
              >
                {measuredSlugs.map((slug) => (
                  <option key={slug} value={slug}>
                    {pick(getTest(slug)!.name, locale)}
                  </option>
                ))}
              </select>
            ) : undefined
          }
        />
        {comparisons.length === 0 ? (
          <p className="px-4 py-3 text-[13px] text-ink-secondary">{latest ? t('result.noBenchmark') : t('analysisHome.noMeasured')}</p>
        ) : (
          <ul className="divide-y divide-line">
            {comparisons.map((c, i) => (
              <BenchmarkRow key={i} comparison={c} />
            ))}
          </ul>
        )}
        {latest && comparisons.length > 0 && <div className="px-4 pb-2"><RuleStatusNote result={latest} context={context} /></div>}
        {latest && (
          <div className="border-t border-line px-2 py-1.5">
            <Button asChild variant="ghost" size="sm">
              <Link to={`/ergebnis/${latest.id}`}>
                {t('testInfo.seeResult')}
                <ArrowRight size={13} aria-hidden />
              </Link>
            </Button>
          </div>
        )}
      </Panel>

      {/* Weitere Auswertungen als gerade Zeilen. Das Sportmodul steht hier
          und nicht in der Navigation: Es ist eine Vertiefung der Analyse,
          keine eigene Ebene. Hinter der Stufe Elite — der Gate an der Route
          sagt es, wenn sie fehlt. */}
      <RowGroup className="mt-4">
        <Row to="/analyse/jahr" lead={<RowThumb><CalendarRange aria-hidden /></RowThumb>} title={t('year.title', { year: new Date().getFullYear() })} sub={t('year.intro')} />
        <Row to="/hinweise" lead={<RowThumb><Lightbulb aria-hidden /></RowThumb>} title={t('hints.title')} sub={t('hints.summarySub')} />
        <Row to="/belastung" lead={<RowThumb><Activity aria-hidden /></RowThumb>} title={t('load.title')} sub={t('load.eyebrow')} />
        <Row to="/sportanalyse" lead={<RowThumb><Timer aria-hidden /></RowThumb>} title={t('sportAnalysis.title')} sub={t('sportAnalysis.eyebrow')} />
        <Row to="/sportmodul" lead={<RowThumb><Gauge aria-hidden /></RowThumb>} title={t('sportModule.title')} sub={t('sportModule.eyebrow')} />
        <Row to="/community" lead={<RowThumb><Users aria-hidden /></RowThumb>} title={t('analysisHome.community')} sub={t('analysisHome.communityHint')} />
      </RowGroup>

      <h2 className="mt-8 mb-3 px-1 text-[17px] font-semibold text-ink">{t('analysisHome.deepDive')}</h2>
      <AnalysisDeepDive />
    </>
  )
}

/** Performance-Profil einer Sportart (Konzept §20, §27) als Zahlen und als Diagramm. */
function SportProfilePanel({ sportId, name }: { sportId: string; name: string }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  const sport = disciplineById(sportId)
  const axes = useMemo(() => radarProfile(data.results, 'population', new Date(), sportId, ratingContextOf(data.profile)), [data.results, sportId, data.profile])
  return (
    <Panel>
      <PanelHeader title={`${t('analysisHome.profiles')} · ${name}`} subtitle={t('analysisHome.profileNote')} />
      <ScoreSummary score={performanceScore(axes)} axes={axes} />
      {/* So viele Spalten, wie Name UND Wert ungekürzt nebeneinander Platz haben. */}
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-x-4 gap-y-1 px-4 py-3 text-[13px]">
        {axes.map((axis) => (
          <li key={axis.axisId} className="flex items-baseline justify-between gap-2 border-b border-line py-1">
            <span className="min-w-0 hyphens-auto [overflow-wrap:anywhere]">{axisLabel(axis.axisId, t, locale)}</span>
            <span className="readout shrink-0" title={axis.hasData && axis.score == null ? t('overview.axisNoRating') : undefined}>
              {axis.score != null ? `${formatNumber(axis.score, locale, 0)} / 100` : axis.hasData ? t('overview.axisNoRatingShort') : '—'}
            </span>
          </li>
        ))}
      </ul>
      {/* Datenfarbe (Reihe 1) statt Aktionsfarbe. */}
      <div style={{ ['--accent' as string]: 'var(--series-1)' }}>
        <RadarProfile axes={axes} mode="population" locale={locale} disciplineWeights={sport?.dimensionWeights} disciplineLabel={name} />
      </div>
      <OutdatedNote results={data.results} />
    </Panel>
  )
}
