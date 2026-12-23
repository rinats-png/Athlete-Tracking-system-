import { lazy, Suspense, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Play } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { SportArt } from '@/components/signature/SportArt'
import { RatingWord } from '@/features/shared/RatingScale'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { describeTest } from '@/domain/testModel'
import { testThumbImage } from '@/data/testImages'
import { useLocale } from '@/features/shared/useLocale'
import { ratingContextOf, reminderSettingsOf } from '@/features/shared/profileContext'
import { useAppData } from '@/lib/store/AppDataProvider'
import { disciplineById } from '@/data/sportProfiles'
import { axisLabel, axisById } from '@/data/profileAxes'
import { getTest } from '@/data/testCatalog'
import { radarProfile } from '@/lib/scoring'
import { limiters, strengths } from '@/domain/insights'
import { nextTests } from '@/domain/nextTest'
import { overdueTests } from '@/domain/reminders'
import { ratingFromPercentile } from '@/domain/rating'
import { buildDiagnosticProfile } from '@/domain/diagnosticProfile'
import { formatDate, formatNumber } from '@/lib/format'
import { formatResultValue } from '@/lib/resultView'
import { OutdatedMark } from '@/features/shared/OutdatedMark'
import { cn } from '@/lib/utils'
import { ScoreSummary } from '@/features/shared/ScoreSummary'
import { ValueCard } from '@/components/signature/ValueCard'
import { NextTestCard } from '@/components/signature/NextTestCard'
import { changeReport } from '@/domain/change'
import { performanceScore } from '@/domain/performanceScore'
import { requirementGap } from '@/domain/requirementGap'
import { LeverPanel } from './LeverPanel'
import { BetweenTestsPanel } from './BetweenTestsPanel'
import { DiaryTodayCard } from './DiaryTodayCard'
// Hinweise und Tageskontext werden nachgeladen: Regelwerk und Rechnungen
// gehören nicht ins Startpaket (tests/loading.spec.ts), und beide Karten
// erscheinen ohnehin erst, wenn es etwas zu zeigen gibt.
const InsightsSummary = lazy(() => import('@/features/insights/InsightsSummary').then((m) => ({ default: m.InsightsSummary })))
const ReadinessContextPanel = lazy(() => import('@/features/readiness/ReadinessContextPanel').then((m) => ({ default: m.ReadinessContextPanel })))
import { pick } from '@/i18n/pick'
// Das Netz ist Zeichnung, kein erster Text: es kommt nach, sein Platz bleibt frei.
const RadarProfile = lazy(() => import('@/components/charts/RadarProfile').then((m) => ({ default: m.RadarProfile })))

const Schwerpunkte = lazy(() => import('@/features/profil/Schwerpunkte').then((m) => ({ default: m.Schwerpunkte })))

// Die Wettkampfkarte steht weit unten und erscheint verzögert (rise 600 ms) —
// sie wird nachgeladen, damit das Startpaket unter 1100 KB bleibt.
const CompetitionPanel = lazy(() => import('./CompetitionPanel').then((m) => ({ default: m.CompetitionPanel })))

/**
 * Die Übersicht (Konzept §6): nur das Wichtigste.
 *
 *   Performance-Profil der Hauptsportart
 *   Stärken · grösstes Potenzial
 *   nächster empfohlener Test — mit dem Grund
 *   letzte Ergebnisse
 *
 * Alles hier ist eine Zusammenfassung; jede Zahl führt dorthin, wo sie
 * herkommt. Die Achsenwerte sind normalisierte Darstellungen (0–100), keine
 * Messwerte — der Messwert bleibt in der Ergebnisliste und im Verlauf
 * sichtbar (§20).
 */
export function OverviewScreen({ lead }: { /** Hauptkarte direkt unter dem Seitentitel («Übersicht» ohne Ergebnisse). */ lead?: React.ReactNode } = {}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, observations } = useAppData()
  const profile = data.profile
  const discipline = disciplineById(profile.disciplineId)
  const reminders = reminderSettingsOf(profile)

  const axes = useMemo(
    () => radarProfile(data.results, 'population', new Date(), profile.disciplineId, ratingContextOf(profile)),
    [data.results, profile],
  )
  const strong = useMemo(() => strengths(axes, data.results), [axes, data.results])
  const weak = useMemo(() => limiters(axes, data.results), [axes, data.results])
  const suggestions = useMemo(
    () =>
      nextTests({
        disciplineId: profile.disciplineId,
        additionalDisciplineIds: profile.additionalDisciplineIds,
        goalKey: profile.goalKey,
        sex: profile.sex,
        birthDate: profile.birthDate,
        reminderIntervalDays: profile.reminderIntervalDays,
        results: data.results,
      }),
    [profile, data.results],
  )
  const overdue = useMemo(() => overdueTests(data.results, reminders), [data.results, reminders])
  const next = suggestions[0] ?? null
  const nextTest = next ? getTest(next.slug) : null

  // Grösstes Potenzial: eine auffällig schwache Achse, sonst eine leere,
  // sonst die niedrigste. Stärken: die auffälligen, sonst die zwei besten.
  const lowest = [...axes].filter((a) => a.score != null).sort((a, b) => (a.score ?? 0) - (b.score ?? 0))[0] ?? null
  const potential = weak[0] ?? axes.find((a) => !a.hasData) ?? lowest
  const shownStrengths =
    strong.length > 0
      ? strong.slice(0, 3)
      : [...axes]
          .filter((a) => a.score != null)
          .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
          .slice(0, 2)
          .map((a) => ({ axisId: a.axisId, score: a.score as number }))
  const score = useMemo(() => performanceScore(axes), [axes])
  const gap = useMemo(() => requirementGap(axes, profile.disciplineId), [axes, profile.disciplineId])
  /** Wertkarten: nur belegte Achsen, stärkste zuerst. Eigene Werte ohne Vergleich stehen unter «Letzte Ergebnisse». */
  const ratedAxes = useMemo(
    () => axes.flatMap((a) => (a.score == null ? [] : [{ axisId: a.axisId, score: a.score }])).sort((a, b) => b.score - a.score).slice(0, 3),
    [axes],
  )
  const latestResults = data.results.filter((r) => r.score != null).slice(0, 5)
  const name = profile.firstName || (pick(discipline?.name, locale) ?? t('overview.noSport'))

  if (data.results.length === 0) {
    const plan = buildDiagnosticProfile({
      disciplineId: profile.disciplineId,
      sex: profile.sex,
      birthDate: profile.birthDate,
      results: data.results,
    })
    return (
      <>
        <ScreenHeader eyebrow={t('overview.eyebrow')} title={pick(discipline?.name, locale) ?? t('overview.title')} intro={t('overview.emptyBody')} />
        {lead && <div className="mb-7">{lead}</div>}
        {/* Bildliste statt Karten: noch ohne Werte hätte jede Karte nur leere Felder. */}
        <RowGroup flat title={t('overview.startTests')} testId="overview-start">
          {plan.recommendedStart.map((entry) => {
            const model = describeTest(entry.slug)
            if (!model) return null
            return (
              <Row
                key={entry.slug}
                to={`/tests/${entry.slug}`}
                lead={<RowThumb image={testThumbImage(entry.slug)} />}
                title={pick(model.test.name, locale)}
                sub={`${t(`categories.${model.test.category}`)} · ${t(`testCard.mode.${model.mode}`)}`}
              />
            )
          })}
        </RowGroup>
        {/* Der leere Bestand ist der Moment, in dem die tägliche Gewohnheit
            beginnt — nicht erst nach der ersten Messung. */}
        <DiaryTodayCard className="mt-6 md:max-w-sm" />
      </>
    )
  }

  /** Eigene Werte mit der vergleichbaren Messung davor. Ohne belegte Achse stehen sie an erster Stelle. */
  const recent = (
    <Panel data-testid="overview-recent" className={ratedAxes.length > 0 ? undefined : 'rise mb-4'}>
      <PanelHeader
        title={t('overview.recent')}
        action={
          <Button asChild variant="ghost" size="sm">
            <Link to="/verlauf/werte">{t('overview.seeAll')}</Link>
          </Button>
        }
      />
      <ul className="divide-y divide-line">
        {latestResults.map((result) => {
          const test = getTest(result.testSlug)
          if (!test) return null
          // Vergleichbare Messung davor, ohne Urteil: das steht nur im Ergebnis, gegen den Messfehler.
          const previous = changeReport(data.results, result).previous
          return (
            <li key={result.id}>
              <Link to={`/ergebnis/${result.id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-accent-quiet">
                <span className="min-w-0">
                  <span className="block text-[14px] leading-snug font-medium [overflow-wrap:anywhere]">{pick(test.name, locale)}</span>
                  <span className="block text-[12px] text-ink-muted">
                  {formatDate(result.performedAt, locale)}
                  {previous && ` · ${t('analysis.before')} ${formatResultValue(previous, locale)}`}
                </span>
                  <OutdatedMark result={result} />
                </span>
                <span className={cn('readout shrink-0 text-[16px]')}>{formatResultValue(result, locale)}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </Panel>
  )

  return (
    <>
      <ScreenHeader
        eyebrow={t('overview.eyebrow')}
        title={name}
        intro={discipline ? pick(discipline.name, locale) : undefined}
        art={
          discipline && (
            <SportArt
              disciplineId={discipline.id}
              categoryId={discipline.categoryId}
              className="float size-16 shrink-0 rounded-[var(--radius-md)]"
            />
          )
        }
        action={
          nextTest && (
            <Button asChild variant="primary">
              <Link to={`/tests/${nextTest.slug}`}>
                <Play size={14} strokeWidth={2.5} aria-hidden />
                {t('overview.testNow')}
              </Link>
            </Button>
          )
        }
      />
      {lead && <div className="mb-7">{lead}</div>}

      {overdue.length > 0 && (
        <Link to="/verlauf/erinnerungen" className="mb-4 flex min-h-12 items-center justify-between gap-3 rounded-[14px] bg-[var(--k-tone-note)] text-[var(--k-tone-note-ink)] px-4 py-2 text-[13px]">
          <span>{t('overview.overdue', { count: overdue.length })}</span>
          <ArrowRight size={16} aria-hidden />
        </Link>
      )}

      {ratedAxes.length === 0 && recent}

      {/*
       * Leistungsprofil: nur belegte Achsen bekommen eine Länge, unbelegte sind
       * schraffiert; ohne jede belegte Achse steht Text statt einer Form.
       */}
      <Panel className="rise mb-4" data-testid="overview-profile">
        <Suspense fallback={<div aria-hidden className={ratedAxes.length > 0 ? 'min-h-80' : 'min-h-28'} />}>
          <RadarProfile axes={axes} mode="population" locale={locale} />
        </Suspense>
        <div className="border-t border-line"><ScoreSummary score={score} axes={axes} /></div>
      </Panel>
      {ratedAxes.length > 0 && (
        <ul className="mb-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] gap-2 sm:gap-3">
          {ratedAxes.map((axis, i) => (
            <li key={axis.axisId}>
              <ValueCard
                className="rise w-full"
                style={{ ['--rise-delay' as string]: `${150 + i * 90}ms` }}
                label={axisLabel(axis.axisId, t, locale)}
                value={formatNumber(axis.score, locale, 0)}
              />
            </li>
          ))}
        </ul>
      )}

      {next && nextTest && (
        <NextTestCard
          className="rise mb-4"
          style={{ ['--rise-delay' as string]: '420ms' }}
          title={pick(nextTest.name, locale)}
          reasons={next.reasons.slice(0, 2).map((r) => t(`overview.reasons.${r}`))}
          to={`/tests/${nextTest.slug}`}
        />
      )}

      <Suspense fallback={null}>
        <InsightsSummary className="rise mb-4" style={{ ['--rise-delay' as string]: '480ms' }} />
        <ReadinessContextPanel compact className="rise mb-4" />
      </Suspense>

      {/*
       * Der unfaire Vorteil, in zwei Flächen: WO die Zeit hingehört (die
       * Anforderungslücke) und WANN sie gemessen wird (der Wettkampf als
       * Rahmen). Beides sagt nicht, WAS zu tun ist — §81.
       */}
      <div className="mb-4 grid gap-4 md:grid-cols-2 md:items-start">
        <LeverPanel gap={gap} compact className="rise" style={{ ['--rise-delay' as string]: '520ms' }} />
        {/* Kann der Fremdvergleich nichts reihen, stehen die eigenen Schwerpunkte dabei. */}
        {gap.ranked.length === 0 && <Suspense fallback={null}><Schwerpunkte compact /></Suspense>}
        <Suspense fallback={null}>
          <CompetitionPanel data={data} className="rise" style={{ ['--rise-delay' as string]: '600ms' }} />
        </Suspense>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="grid gap-4">
          <Panel>
            <PanelHeader title={t('overview.strengths')} />
            {shownStrengths.length === 0 ? (
              <p className="px-4 py-3 text-[13px] text-ink-secondary">{t('overview.noStrengths')}</p>
            ) : (
              <ul className="divide-y divide-line">
                {shownStrengths.map((finding) => (
                  <li key={finding.axisId} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <span className="text-[14px] font-medium">{axisLabel(finding.axisId, t, locale)}</span>
                    <RatingWord level={ratingFromPercentile(finding.score)} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel>
            <PanelHeader title={t('overview.potential')} />
            <div className="px-4 py-3">
              {potential ? (
                <>
                  <p className="font-display text-[22px] leading-tight font-semibold hyphens-auto [overflow-wrap:anywhere]">
                    {axisLabel(potential.axisId, t, locale)}
                  </p>
                  <p className="mt-1.5 text-[13px] text-ink-secondary">
                    {'hasData' in potential && !potential.hasData ? t('overview.potentialUnmeasured') : t('overview.potentialBody')}
                  </p>
                  {axisById(potential.axisId) && (
                    <p className="mt-1 text-[12px] text-ink-muted">{pick(axisById(potential.axisId)!.meaning, locale)}</p>
                  )}
                </>
              ) : (
                <p className="text-[13px] text-ink-secondary">{t('overview.axisUnmeasured')}</p>
              )}
              <Button asChild variant="outline" size="sm" className="mt-3">
                <Link to="/analyse">
                  {t('overview.openAnalysis')}
                  <ArrowRight size={14} aria-hidden />
                </Link>
              </Button>
            </div>
          </Panel>

          <DiaryTodayCard />
          <BetweenTestsPanel observations={observations} />
        </div>

        {ratedAxes.length > 0 && recent}
      </div>
    </>
  )
}
