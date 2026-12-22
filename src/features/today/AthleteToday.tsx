import { lazy, Suspense, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowDown, ArrowUp, ClipboardList, Clock, Flag, Gauge, Target, TrendingUp } from 'lucide-react'
import { Disclosure, Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { sessionName } from '@/features/plan/planText'
import { planMode } from '@/domain/planMode'
import { missedOccurrences, occurrences, openOccurrencesOn } from '@/domain/trainingBlock'
import { sessionThumbImage } from '@/data/visuals'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { OverviewScreen } from '@/features/overview/OverviewScreen'
import { CheckInPanel } from './CheckInPanel'
import { athleteToday, type ConfidenceLevel } from '@/domain/performanceView'
import { axisLabel } from '@/data/profileAxes'
import { disciplineById } from '@/data/sportProfiles'
import { getTest } from '@/data/testCatalog'
import { testThumbImage } from '@/data/testImages'
import { formatDate, formatSigned } from '@/lib/format'
import { formatResultValue } from '@/lib/resultView'
import { diagnosticFocus } from '@/domain/nextTest'
import { dueTests } from '@/domain/reminders'
import { assessmentProgress, resultsForAssessment } from '@/domain/assessment'
import { reminderSettingsOf } from '@/features/shared/profileContext'
import { pick } from '@/i18n/pick'
import { cn } from '@/lib/utils'
import { weekMinutes, weekStrip } from '@/domain/weekStrip'
import { TodayFocus, TodayLandscape, TodayRingStack, TodayWeek } from './TodayHero'
import { localDay } from '@/domain/diary'

// Das Kennzeichen «fachlich noch nicht geprüft» samt Regelregister wird
// nachgeladen — «Heute» liegt im Startpaket (Grenze 1100 KB).
const ReviewChip = lazy(() => import('@/features/plan/ReviewMark').then((m) => ({ default: m.ReviewChip })))
// Die vier Schnellstarts ebenso; der Platzhalter hält ihre Höhe, damit nichts springt.
const QuickStarts = lazy(() => import('./QuickStarts'))
const quickFallback = (className: string) => <div className={`${className} h-[106px]`} aria-hidden />

/**
 * Übersicht — die Startseite des Athleten (Produktdoktrin §7).
 *
 * Diagnostik zuerst (Umbau W3, 22.12.2026; löst «Training starten zuerst» vom
 * 13.10.2026 ab): die Hauptkarte zeigt in dieser Rangfolge die offene Messung,
 * die fällige Wiederholung oder den aktuellen Stand (`diagnosticFocus`), ohne
 * Ergebnisse «Ersten Test wählen». Darunter Abdeckung, Veränderungen über der
 * Messschwankung, nächster Test und größte messbare Lücke. Das Training folgt
 * danach: Einheit des Tages, Woche, Schnellstarts — weiter ein Tipp bis zur
 * laufenden Uhr. Jede Karte nennt ihre Grundlage; keine sagt, was zu
 * trainieren ist.
 */
export function AthleteToday() {
  const { data } = useAppData()
  if (!data.results.some((r) => r.score != null))
    return (
      <>
        {/* Vor der H1 der Übersicht: der Kartentitel ist hier keine Überschrift. */}
        <div className="mb-5">
          <MeasureCard titleAs="p" />
        </div>
        <OverviewScreen />
        <Suspense fallback={quickFallback('mt-5')}>
          <QuickStarts className="mt-5" />
        </Suspense>
      </>
    )
  return <TodayWithData />
}

/** Die Hauptkarte: offene Messung, fällige Wiederholung, aktueller Stand oder erster Test. */
function MeasureCard({ titleAs }: { titleAs?: 'h2' | 'p' }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  const focus = diagnosticFocus(data.assessments, data.results, dueTests(data.results, reminderSettingsOf(data.profile)))
  const testName = (slug: string) => pick(getTest(slug)?.name, locale) ?? slug

  let to = '/diagnostik'
  let title = t('athleteToday.measure.first.title')
  let sub = t('athleteToday.measure.first.sub')
  let label = title
  if (focus.kind === 'resume') {
    const progress = assessmentProgress(focus.assessment, resultsForAssessment(data, focus.assessment.id))
    to = `/diagnostik/${focus.assessment.id}`
    title = label = t('athleteToday.measure.resume.title')
    sub = [
      focus.assessment.title ?? formatDate(focus.assessment.performedOn, locale),
      progress.planned.length > 0 ? t('athleteToday.measure.resume.progress', { done: progress.completed.length, total: progress.planned.length }) : null,
    ].filter(Boolean).join(' · ')
  } else if (focus.kind === 'retest') {
    to = `/tests/${focus.due.slug}`
    title = testName(focus.due.slug)
    sub = t('athleteToday.measure.retest.sub', { date: formatDate(focus.due.lastPerformedAt, locale), days: focus.due.intervalDays })
    label = t('athleteToday.measure.retest.go')
  } else if (focus.kind === 'state') {
    to = `/ergebnis/${focus.result.id}`
    title = testName(focus.result.testSlug)
    sub = `${formatResultValue(focus.result, locale)} · ${formatDate(focus.result.performedAt, locale)}`
    label = t('athleteToday.measure.state.go')
  }

  return (
    <div data-testid="today-measure" data-state={focus.kind}>
      <TodayFocus
        titleAs={titleAs}
        testId="today-measure-card"
        goTestId="today-measure-go"
        to={to}
        label={label}
        chip={<><ClipboardList size={14} aria-hidden />{t(`athleteToday.measure.${focus.kind}.chip`)}</>}
        title={title}
        sub={sub}
      />
    </div>
  )
}

export function confidenceTone(level: ConfidenceLevel): string {
  return level === 'HIGH' ? 'text-accent-text' : level === 'MODERATE' ? 'text-ink' : 'text-ink-secondary'
}

function TodayWithData() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, workouts, trainingBlocks } = useAppData()
  const today = useMemo(() => athleteToday({ profile: data.profile, results: data.results, workouts }), [data.profile, data.results, workouts])
  const discipline = disciplineById(data.profile.disciplineId)
  const hour = new Date().getHours()
  const greeting = hour < 11 ? 'morning' : hour < 18 ? 'day' : 'evening'
  const name = data.profile.firstName || ''
  const nextTest = today.nextTest ? getTest(today.nextTest.slug) : null
  const testName = (slug: string) => pick(getTest(slug)?.name, locale) ?? slug

  // Der Plan des Tages (aktiver Block): heute offen, zuletzt verpasst, als Nächstes.
  const day = localDay()
  const block = planMode(import.meta.env?.VITE_TRAINING_PLAN) === 'off' ? null : trainingBlocks.find((b) => b.status === 'active') ?? null
  const plan = useMemo(() => {
    if (!block) return null
    const open = openOccurrencesOn(block, day)[0] ?? null
    const missed = missedOccurrences(block, day).at(-1) ?? null
    const upcoming = occurrences(block, day).find((o) => !o.done && o.date > day) ?? null
    return { open, missed, upcoming }
  }, [block, day])
  const shortDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', timeZone: 'UTC' })

  const strip = useMemo(() => weekStrip(day, block ? occurrences(block, day).map((o) => ({ date: o.date, done: o.done })) : null, workouts.map((w) => w.day)), [block, day, workouts])
  const minutes = useMemo(() => weekMinutes(day, workouts), [day, workouts])
  const eventLabel = today.event
    ? `${today.event.name || t('athleteToday.event.unnamed')} · ${new Date(`${today.event.on}T12:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' })}`
    : t('athleteToday.event.set')

  return (
    <div data-testid="athlete-today" className="relative isolate">
      {/* Begrüßung vor der Landschaft (Vorlage 63461/63462). */}
      <TodayLandscape />
      <header className="mb-4 pt-6">
        <h1 className="font-display text-[31px] leading-[1.12] font-semibold sm:text-[38px]">{t(`athleteToday.greeting.${greeting}`, { name: name ? `, ${name}` : '' })}</h1>
        <p className="mt-2 text-[15px] text-ink-secondary">{t('athleteToday.hero.ready')}</p>
        <p className="mt-0.5 text-[13px] text-ink-secondary">
          {new Date().toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}
          {discipline && ` · ${pick(discipline.name, locale)}`}
        </p>
      </header>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
        {/* Die eine große Aktion: messen. */}
        <div className="md:col-span-2">
          <MeasureCard />
        </div>

        {/* Ring neben drei Messzeilen (≈ 53 : 47) — nur vorhandene Werte. */}
        <div className="md:col-span-2">
          <TodayRingStack
            ring={{
              fraction: today.coverage && today.coverage.total > 0 ? today.coverage.measured / today.coverage.total : null,
              value: today.coverage ? `${today.coverage.measured}/${today.coverage.total}` : '–',
              label: t('athleteToday.coverageLabel'),
              to: '/diagnostik',
              testId: 'today-coverage',
            }}
            rows={[
              { testId: 'today-confidence', to: '/performance', icon: <Gauge />, value: <span className={confidenceTone(today.confidence.level)}>{t(`performance.level.${today.confidence.level}`)}</span>, label: t('athleteToday.confidenceLabel') },
              { testId: 'today-event', to: '/profil', icon: <Flag />, value: today.event ? t('athleteToday.event.daysShort', { count: today.event.daysLeft }) : '–', label: eventLabel },
              { testId: 'today-minutes', to: '/training', icon: <Clock />, value: minutes != null ? `${minutes}` : '–', label: t('athleteToday.hero.activeMinutes') },
            ]}
          />
        </div>

        {/* Veränderungen: eine Zeile je Test, der Messfehler als Etikett; antippen erklärt.
            Ab Tablet teilen sie sich die Zeile mit dem Check-in. */}
        <RowGroup
          testId="today-changes"
          title={t('athleteToday.changes.title')}
          action={<Link to="/verlauf" className="inline-flex min-h-11 items-center text-[14px] text-accent-text">{t('athleteToday.changes.all')}</Link>}
        >
          {today.changes.length === 0 ? (
            <p className="py-4 text-[14px] text-ink-secondary">{t('athleteToday.changes.none')}</p>
          ) : (
            today.changes.map((c) => {
              const v = c.report.verdict
              const Icon = v === 'better' ? ArrowUp : v === 'worse' ? ArrowDown : null
              const tone = v === 'better' ? 'text-accent-text' : v === 'worse' ? 'text-critical' : 'text-ink'
              const unsure = v === 'unknown_error' || v === 'within_noise'
              return (
                <Disclosure
                  key={c.slug}
                  testId={`change-${c.slug}`}
                  title={testName(c.slug)}
                  value={
                    <span className="inline-flex items-center gap-2">
                      {unsure && <span className="rounded-md bg-surface-raised px-1.5 py-0.5 text-[11px] font-semibold text-ink-secondary" title={t(`athleteToday.changes.verdict.${v}`)}>± ?</span>}
                      <span className={cn('inline-flex items-center gap-1 font-display text-[22px] leading-none font-semibold', tone)}>
                        {Icon && <Icon size={16} aria-hidden />}
                        {c.report.changePercent != null ? `${formatSigned(c.report.changePercent, locale, 1)} %` : '–'}
                      </span>
                    </span>
                  }
                >
                  <p className="text-[14px] text-ink-secondary">{t(`athleteToday.changes.verdict.${v}`)} · {t('athleteToday.changes.sub')}</p>
                  <Link to="/verlauf" className="mt-2 inline-flex min-h-11 items-center rounded-pill bg-surface-raised px-4 text-[14px] font-semibold">{t('athleteToday.changes.all')}</Link>
                </Disclosure>
              )
            })
          )}
        </RowGroup>

        <CheckInPanel />

        {/* Als Nächstes: nächster Test und größte messbare Lücke. */}
        <RowGroup testId="today-timeline" className="md:col-span-2" title={t('athleteToday.nextTitle')}>
          <Row
            to={today.nextTest ? `/tests/${today.nextTest.slug}` : '/diagnostik'}
            testId="today-next"
            lead={<RowThumb image={today.nextTest ? testThumbImage(today.nextTest.slug) : null} />}
            title={nextTest ? pick(nextTest.name, locale) : t('athleteToday.next.none')}
            sub={nextTest && today.nextTest ? `${t('athleteToday.next.title')} · ${t(`overview.reasons.${today.nextTest.reasons[0] ?? 'core'}`)}` : t('athleteToday.next.title')}
          />
          <Disclosure
            testId="today-gap"
            lead={<RowThumb><TrendingUp aria-hidden /></RowThumb>}
            title={today.gap ? axisLabel(today.gap.axisId, t, locale) : t('athleteToday.gap.title')}
            sub={today.gap ? `${t('athleteToday.gap.title')} · ${t('look.today.percentile', { score: Math.round(today.gap.score ?? 0) })}` : t('athleteToday.gap.title')}
          >
            <p className="max-w-[60ch] text-[14px] leading-relaxed text-ink-secondary">{today.gap ? t('athleteToday.gap.body', { score: Math.round(today.gap.score ?? 0) }) : t('athleteToday.gap.none')}</p>
            <Link to="/performance" className="mt-2 inline-flex min-h-11 items-center rounded-pill bg-surface-raised px-4 text-[14px] font-semibold">{t('athleteToday.gap.open')}</Link>
          </Disclosure>
        </RowGroup>

        {/* Ab hier Training: die Einheit des Tages als Fokuskarte. */}
        <div data-testid="today-session" className="md:col-span-2">
          {plan?.open ? (
            <TodayFocus
              testId="today-start"
              goTestId="today-go"
              to="/plan/heute?auto=1"
              label={t('quickStart.start')}
              chip={<><Target size={14} aria-hidden />{t('athleteToday.hero.focus')}{plan.open.time && <span data-testid="today-time">{` · ${t('cal.time.at', { time: plan.open.time })}`}</span>}</>}
              title={sessionName(plan.open.session, t)}
              sub={[t(`plan.intent.${plan.open.session.primaryIntent}`), plan.open.session.plannedDurationMin != null ? t('athleteToday.session.minutes', { minutes: plan.open.session.plannedDurationMin }) : null].filter(Boolean).join(' · ')}
              extra={<span className="mt-2 block"><Suspense fallback={null}><ReviewChip block={block} session={plan.open.session} testId="today-unreviewed" /></Suspense></span>}
            />
          ) : today.workoutToday ? (
            <TodayFocus
              to="/training"
              label={t('athleteToday.session.open')}
              chip={<><Target size={14} aria-hidden />{t('athleteToday.session.title')}</>}
              title={today.workoutToday.title || t('athleteToday.session.untitled')}
              sub={today.workoutToday.durationMin != null ? t('athleteToday.session.minutes', { minutes: today.workoutToday.durationMin }) : undefined}
            />
          ) : (
            <TodayFocus
              testId="today-free"
              goTestId="today-start-training"
              to="/plan/frei/neu"
              label={t('quickStart.start')}
              chip={<><Target size={14} aria-hidden />{t('athleteToday.session.title')}</>}
              title={t('quickStart.freeTitle')}
              sub={t('quickStart.freeSub')}
            />
          )}
        </div>

        {(plan?.missed || plan?.upcoming) && (
          <RowGroup testId="today-plan" className="md:col-span-2" title={t('athleteToday.training.title')}>
            {plan?.missed && (
              <Row
                to="/plan/kalender"
                testId="tl-missed"
                lead={<RowThumb image={sessionThumbImage(plan.missed.session)} />}
                title={<span className="text-warning">{sessionName(plan.missed.session, t)}</span>}
                sub={`${shortDay(plan.missed.date)} · ${t('look.today.missed')}`}
              />
            )}
            {plan?.upcoming && (
              <Row
                to="/plan/kalender"
                testId="tl-next"
                lead={<RowThumb image={sessionThumbImage(plan.upcoming.session)} />}
                title={sessionName(plan.upcoming.session, t)}
                sub={[shortDay(plan.upcoming.date), plan.upcoming.time ? t('cal.time.at', { time: plan.upcoming.time }) : null, t(`plan.intent.${plan.upcoming.session.primaryIntent}`), plan.upcoming.session.plannedDurationMin != null ? t('athleteToday.session.minutes', { minutes: plan.upcoming.session.plannedDurationMin }) : null].filter(Boolean).join(' · ')}
              />
            )}
          </RowGroup>
        )}

        <div className="md:col-span-2">
          <TodayWeek strip={strip} />
        </div>

        <div className="md:col-span-2">
          <Suspense fallback={quickFallback('')}>
            <QuickStarts />
          </Suspense>
        </div>

      </div>
    </div>
  )
}
