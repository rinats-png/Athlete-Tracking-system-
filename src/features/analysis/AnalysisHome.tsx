import { latestStand } from '@/domain/protocolMatch'
import { levelText } from '@/features/shared/levelText'
import { OutdatedNote } from '@/features/shared/OutdatedNote'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, CalendarRange, Gauge, Play, Users, Activity, Lightbulb, Target, Timer } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Tabs } from '@/components/ui/SegmentedControl'
import { LatestTrend } from '@/features/performance/LatestTrend'
import { TestValueRow } from '@/features/shared/TestRows'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { RadarProfile } from '@/components/charts/RadarProfile'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { unratedAxesBlocking } from '@/domain/performanceScore'
import { BenchmarkRow } from '@/features/shared/BenchmarkRow'
import { useLocale } from '@/features/shared/useLocale'
import { ratingContextOf, disciplineIdsOf } from '@/features/shared/profileContext'
import { AnalysisDeepDive } from './AnalysisScreen'
import { AnalysisTabs } from '@/features/runs/AnalysisTabs'
import { useAppData } from '@/lib/store/AppDataProvider'
import { disciplineById } from '@/data/sportProfiles'
import { getTest } from '@/data/testCatalog'
import { axisLabel } from '@/data/profileAxes'
import { Schwerpunkte } from '@/features/profil/Schwerpunkte'
import { radarProfile } from '@/lib/scoring'
import { AussagenListe, leerText } from '@/features/shared/StaerkenListe'
import { useStaerken } from '@/features/shared/useStaerken'
import type { Aussage } from '@/domain/staerken'
import { requirementGapOf } from '@/domain/requirementGap'


import { LeverPanel } from '@/features/overview/LeverPanel'
import { nextTests } from '@/domain/nextTest'
import { rateResult } from '@/domain/rating'
import { EmptyState } from '@/components/ui/EmptyState'
import { pick } from '@/i18n/pick'

/**
 * Die Analyse (Konzept §19–§20): Stärken, niedrigster Stand, die Empfehlung mit
 * Begründung, das Performance-Profil je Sportart und das Benchmarking.
 * Darunter die vertiefte Auswertung des bisherigen Analysebereichs —
 * Belastbarkeit, Ausgewogenheit, Terminvergleich —, die weiter gilt.
 */
export function AnalysisHome() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, coachMaxAge } = useAppData()
  const profile = data.profile
  const navigate = useNavigate()
  const context = ratingContextOf(profile)
  const sports = disciplineIdsOf(profile).map((id) => disciplineById(id)).filter((d): d is NonNullable<typeof d> => d != null)

  const axes = useMemo(() => radarProfile(data.results, 'population', new Date(), profile.disciplineId, ratingContextOf(profile)), [data.results, profile])
  const profil = useStaerken()
  const gap = useMemo(() => requirementGapOf(data.results, profile.disciplineId, context, new Date(), coachMaxAge), [data.results, profile, coachMaxAge])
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
  const latest = activeSlug ? latestStand(data.results.filter((r) => r.testSlug === activeSlug && r.score != null)) : null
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
  return (
    <>
      <ScreenHeader eyebrow={sports[0] ? t('v17.analyseEyebrow', { sport: pick(sports[0].name, locale) }) : t('analysisHome.eyebrow')} title={t('v17.analyseTitle')} />
      {/* Ziele und Vergleich liegen im Leistungsprofil: der Reiter führt dorthin, nichts steht doppelt. */}
      <Tabs<'entwicklung' | 'ziele' | 'vergleich'>
        className="mb-4"
        label={t('v17.analyseTitle')}
        value="entwicklung"
        onChange={(v) => { if (v !== 'entwicklung') navigate(`/performance?ansicht=${v}`) }}
        tabs={[
          { value: 'entwicklung', label: t('profilBezug.option.development') },
          { value: 'ziele', label: t('profilBezug.option.goal') },
          { value: 'vergleich', label: t('profilBezug.option.population') },
        ]}
      >
        {() => (
          <>
            <LatestTrend results={data.results} asCard />
            <RowGroup className="mt-4" title={t('v17.chooseFocus')}>
              {suggestedTest && <TestValueRow slug={suggestedTest.slug} to={`/tests/${suggestedTest.slug}`} detail={t('v17.dueAgain')} />}
              <Row to="/performance?ansicht=ziele" lead={<RowThumb><Target aria-hidden /></RowThumb>} title={t('v17.addGoal')} />
            </RowGroup>
          </>
        )}
      </Tabs>
      <AnalysisTabs active="profile" />

      {/* Ein Blickfang: die Entwicklungsmöglichkeiten. Darunter Stärken und Empfehlung. */}
      <section className="panel mb-3 pt-[18px] pb-2" data-testid="analysis-potential">
        <h2 className="eyebrow px-4">{t('staerken.moeglichkeiten')}</h2>
        <AussagenListe aussagen={profil.moeglichkeiten} leer={leerText(profil, t)} />
        {profil.naechsterSchritt && unrated > 0 && <p className="px-4 pb-3 text-[13px] text-ink-secondary">{t('overview.unrated', { count: unrated })}</p>}
      </section>

      <Schwerpunkte neben className="mb-3" />

      <div className="grid gap-3 md:grid-cols-2 md:items-start md:gap-4">
        <Panel>
          <PanelHeader title={t('overview.strengths')} />
          <AussagenListe aussagen={profil.staerken} leer={t('staerken.keine')} />
        </Panel>
        <Panel float>
          <PanelHeader title={t('analysisHome.recommendation')} />
          {suggestion && suggestedTest ? (
            <div className="px-4 py-3">
              <p className="text-[21px] leading-tight font-semibold tracking-[-0.01em] hyphens-auto [overflow-wrap:anywhere]">{pick(suggestedTest.name, locale)}</p>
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

      {[['staerken.fortschritte', profil.fortschritte], ['staerken.lagen', profil.lagen], ['staerken.offen', profil.offen]].map(([key, list]) =>
        (list as Aussage[]).length ? (
          <Panel className="mt-4" key={key as string}>
            <PanelHeader title={t(key as string)} />
            <AussagenListe aussagen={list as Aussage[]} />
          </Panel>
        ) : null,
      )}
      <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">{t('staerken.methode')}</p>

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
                className="h-11 max-w-full rounded-pill border border-line bg-surface-sunken px-3 text-[16px]"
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
              <BenchmarkRow key={i} comparison={c} rated={i === 0 && latest ? { result: latest, context } : null} />
            ))}
          </ul>
        )}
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
      <RowGroup className="mt-4 hyphens-auto [overflow-wrap:anywhere]">
        <Row to="/analyse/jahr" lead={<RowThumb><CalendarRange aria-hidden /></RowThumb>} title={t('year.title', { year: new Date().getFullYear() })} sub={t('year.intro')} />
        <Row to="/hinweise" lead={<RowThumb><Lightbulb aria-hidden /></RowThumb>} title={t('hints.title')} sub={t('hints.summarySub')} />
        <Row to="/belastung" lead={<RowThumb><Activity aria-hidden /></RowThumb>} title={t('load.title')} sub={t('load.eyebrow')} />
        <Row to="/sportanalyse" lead={<RowThumb><Timer aria-hidden /></RowThumb>} title={t('sportAnalysis.title')} sub={t('sportAnalysis.eyebrow')} />
        <Row to="/sportmodul" lead={<RowThumb><Gauge aria-hidden /></RowThumb>} title={t('sportModule.title')} sub={t('sportModule.eyebrow')} />
        <Row to="/community" lead={<RowThumb><Users aria-hidden /></RowThumb>} title={t('analysisHome.community')} sub={t('analysisHome.communityHint')} />
      </RowGroup>

      <h2 className="section-title mt-8">{t('analysisHome.deepDive')}</h2>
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
      {/* So viele Spalten, wie Name UND Wert ungekürzt nebeneinander Platz haben. */}
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-x-4 gap-y-1 px-4 py-3 text-[13px]">
        {axes.map((axis) => (
          <li key={axis.axisId} className="flex items-baseline justify-between gap-2 border-b border-line py-1">
            <span className="min-w-0 hyphens-auto [overflow-wrap:anywhere]">{axisLabel(axis.axisId, t, locale)}</span>
            <span className="shrink-0" title={axis.hasData && axis.score == null ? t('overview.axisNoRating') : undefined}>
              {axis.score != null ? levelText(axis.score, t) : axis.hasData ? t('overview.axisNoRatingShort') : '—'}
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
