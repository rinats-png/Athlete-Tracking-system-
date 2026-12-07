import { lazy, Suspense, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowDown, ArrowRight, ArrowUp, CalendarDays, ClipboardList, Flag, Play, TrendingUp } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import { Disclosure, Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { sessionName } from '@/features/plan/planText'
import { planMode } from '@/domain/planMode'
import { addDays, blockWeek, calendarDays, missedOccurrences, mondayOf, occurrences, openOccurrencesOn } from '@/domain/trainingBlock'
import { TrainingPhoto } from '@/components/signature/TrainingPhoto'
import { sessionImage } from '@/data/visuals'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { CheckInPanel } from './CheckInPanel'
import { athleteToday, type ConfidenceLevel } from '@/domain/performanceView'
import { goalProgress } from '@/domain/testGoal'
import { axisLabel } from '@/data/profileAxes'
import { disciplineById } from '@/data/sportProfiles'
import { getTest } from '@/data/testCatalog'
import { testImageUrl } from '@/data/testImages'
import { formatMeasurement, formatNumber } from '@/lib/format'
import { formatResultValue } from '@/lib/resultView'
import { useActiveWorkout } from '@/lib/activeWorkout'
import { localNow } from '@/lib/trainingReminders'
import { pick } from '@/i18n/pick'
import { cn } from '@/lib/utils'

// Das Kennzeichen «fachlich noch nicht geprüft» samt Regelregister wird
// nachgeladen — «Heute» liegt im Startpaket (Grenze 1100 KB).
const ReviewChip = lazy(() => import('@/features/plan/ReviewMark').then((m) => ({ default: m.ReviewChip })))
// Die vier Schnellstarts ebenso; der Platzhalter hält ihre Höhe, damit nichts springt.
const QuickStarts = lazy(() => import('./QuickStarts'))
const GoalSignals = lazy(() => import('@/features/shared/GoalSignals').then((m) => ({ default: m.GoalSignals })))
const SessionCoachCard = lazy(() => import('./SessionCoachCard').then((m) => ({ default: m.SessionCoachCard })))
const quickFallback = (className: string) => <div className={`${className} h-[106px]`} aria-hidden />

/** Fällige Aufgaben, persönliche Messpunkte und Termine aus dem Athletenbestand. */
export function confidenceTone(level: ConfidenceLevel): string {
  return level === 'HIGH' ? 'text-accent-text' : level === 'MODERATE' ? 'text-ink' : 'text-ink-secondary'
}

export function AthleteToday() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, workouts, trainingBlocks, trainingContext } = useAppData()
  const activeWorkout = useActiveWorkout()
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const today = useMemo(() => athleteToday({ profile: data.profile, results: data.results, workouts, trainingContext }), [data.profile, data.results, workouts, trainingContext])
  const discipline = disciplineById(data.profile.disciplineId)
  const hour = new Date().getHours()
  const greeting = hour < 11 ? 'morning' : hour < 18 ? 'day' : 'evening'
  const name = data.profile.firstName || ''
  const nextTest = today.nextTest ? getTest(today.nextTest.slug) : null
  const testName = (slug: string) => pick(getTest(slug)?.name, locale) ?? slug

  // Der Plan des Tages (aktiver Block): heute offen, zuletzt verpasst, als Nächstes.
  const day = localNow().slice(0, 10)
  const plansEnabled = planMode(import.meta.env?.VITE_TRAINING_PLAN) !== 'off'
  const block = plansEnabled ? trainingBlocks.find((b) => b.status === 'active') ?? null : null
  const plan = useMemo(() => {
    if (!block) return null
    const open = openOccurrencesOn(block, day)[0] ?? null
    const missed = missedOccurrences(block, day).at(-1) ?? null
    const upcoming = occurrences(block, day).find((o) => !o.done && o.date > day) ?? null
    const days = calendarDays(block, mondayOf(day), 7, day)
    return { open, missed, upcoming, days }
  }, [block, day])
  const shortDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', timeZone: 'UTC' })

  const rest = block != null && typeof blockWeek(block, day) === 'number' && !plan?.days.find((d) => d.date === day)?.items.length
  const onCalendar = data.assessments.filter((a) => a.status === 'planned' || a.status === 'in_progress')
  const todayAssessment = onCalendar.find((a) => a.performedOn === day)
  const nextAssessment = onCalendar.filter((a) => a.performedOn > day).sort((a, b) => a.performedOn.localeCompare(b.performedOn))[0]
  const lastResult = data.results.reduce<typeof data.results[number] | null>((latest, result) =>
    result.score != null && (!latest || result.performedAt > latest.performedAt) ? result : latest, null)
  const goalFocus = trainingContext?.goalFocus
  const goalSlug = [...(goalFocus ?? []).map(({ testSlug }) => testSlug), nextTest?.slug, lastResult?.testSlug, ...Object.keys(data.profile.testGoals)]
    .find((slug) => slug && data.profile.testGoals[slug] != null && getTest(slug))
  const goalTest = goalSlug ? getTest(goalSlug) : null
  const goal = goalSlug ? goalProgress(data.results, goalSlug, data.profile.testGoals[goalSlug]) : null
  const goalValue = (value: number) => {
    const formatted = formatMeasurement(value, goalTest?.primaryUnit ?? '', locale, data.profile.unitSystem)
    return [formatted.value, formatted.unit].filter(Boolean).join(' ')
  }
  const action = activeWorkout
    ? { title: activeWorkout.title, label: t('terra.resume'), link: activeWorkout.path }
    : plan?.open
      ? { title: sessionName(plan.open.session, t), label: t('quickStart.start'), link: '/plan/heute?auto=1' }
      : todayAssessment
        ? { title: todayAssessment.title || t('athleteToday.next.title'), label: t('athleteToday.next.open'), link: `/diagnostik/${todayAssessment.id}` }
        : today.workoutToday
          ? { title: today.workoutToday.title || t('athleteToday.session.untitled'), label: t('athleteToday.session.open'), link: '/training' }
          : rest
            ? { title: t('terra.rest'), label: t('terra.calendar'), link: '/plan/kalender' }
            : nextTest
              ? { title: pick(nextTest.name, locale), label: t('athleteToday.next.open'), link: `/tests/${nextTest.slug}/details` }
              : !today.hasData
                ? { title: t('overview.startTests'), label: t('nav.diagnostics'), link: '/diagnostik' }
                : !block && plansEnabled && discipline
                  ? { title: t('atmosphereToday.prepareTraining'), label: t('nav.athletePlan'), link: '/plan' }
                : { title: t('quickStart.freeTitle'), label: t('quickStart.start'), link: '/plan/frei/neu' }

  return (
    <div data-testid="athlete-today" className="space-y-6">
      <header className="space-y-1">
        <p className="text-[13px] text-ink-secondary">
          {new Date().toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}
          {discipline && ` · ${pick(discipline.name, locale)}`}
        </p>
        <h1 className="kydon-title">{t(`athleteToday.greeting.${greeting}`, { name: name ? `, ${name}` : '' })}</h1>
      </header>

      <div className="kydon-workbench">
        <section className="kydon-stage scope-dark relative isolate grid min-h-[12rem] content-end gap-3 overflow-hidden p-4 sm:p-6" data-testid="today-session">
          <TrainingPhoto className="kydon-stage__art" />
          <p className="text-[13px] font-medium text-accent-text">
            {plan?.open && !activeWorkout ? t('look.today.label') : t('athleteToday.nextTitle')}
            {plan?.open?.time && !activeWorkout && <span data-testid="today-time">{` · ${t('cal.time.at', { time: plan.open.time })}`}</span>}
          </p>
          <h2 className="text-[26px] leading-tight font-bold sm:text-[30px]">{action.title}</h2>
          {plan?.open && !activeWorkout ? (
            <div className="space-y-2 text-sm text-ink-secondary">
              <p>{t(`plan.intent.${plan.open.session.primaryIntent}`)}
                {plan.open.session.plannedDurationMin != null && ` · ${t('athleteToday.session.minutes', { minutes: plan.open.session.plannedDurationMin })}`}
              </p>
              <Suspense fallback={null}><ReviewChip block={block} session={plan.open.session} onImage testId="today-unreviewed" /></Suspense>
            </div>
          ) : nextTest && action.link.endsWith('/details') && today.nextTest ? (
            <p className="text-sm text-ink-secondary">{t(`overview.reasons.${today.nextTest.reasons[0] ?? 'core'}`)}</p>
          ) : null}
          <Button asChild size="lg" variant="primary" className="mt-1 w-full sm:w-fit sm:justify-self-start">
            <Link to={action.link} data-testid={action.link.startsWith('/plan/heute') ? 'today-go' : action.link === '/plan/frei/neu' ? 'today-start-training' : 'today-primary'}>
              {action.link.startsWith('/plan/heute') ? <Play size={16} aria-hidden /> : <ArrowRight size={16} aria-hidden />}
              {action.label}
            </Link>
          </Button>
        </section>

        <section className="kydon-data mineral-surface space-y-3" aria-labelledby="today-goal-title">
          <h2 id="today-goal-title" className="text-lg font-semibold">{goalTest ? t('goal.title') : t('terra.latest')}</h2>
          {goalTest ? (
            <>
              <p className="text-[13px] font-medium text-ink-secondary">{pick(goalTest.name, locale)}</p>
              <dl className="grid grid-cols-3 gap-2">
                {[{ label: t('terra.startValue'), value: goal ? goalValue(goal.start) : '–' },
                  { label: t('terra.latest'), value: goal ? goalValue(goal.current) : '–' },
                  { label: t('goal.title'), value: goalValue(data.profile.testGoals[goalTest.slug]) }].map(({ label, value }) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-[12px] text-ink-secondary">{label}</dt>
                    <dd className="readout break-words font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
              <Link to={`/verlauf/test/${goalTest.slug}`} className="kydon-button text-accent-text underline-offset-4 hover:underline">{t('athleteToday.changes.all')} <ArrowRight className="ml-1" size={16} aria-hidden /></Link>
            </>
          ) : lastResult ? (
            <>
              <p className="text-[13px] font-medium text-ink-secondary">{testName(lastResult.testSlug)}</p>
              <p className="readout text-[clamp(1.7rem,5vw,2.4rem)] leading-tight font-medium">{formatResultValue(lastResult, locale, data.profile.unitSystem)}</p>
              <Link to={`/ergebnis/${lastResult.id}`} className="kydon-button text-accent-text underline-offset-4 hover:underline">{t('terra.measurementDetails')} <ArrowRight className="ml-1" size={16} aria-hidden /></Link>
            </>
          ) : <p className="text-sm text-ink-secondary">{t('terra.noMeasurement')}</p>}
        </section>
      </div>

      <ol className="kydon-week" aria-label={t('athleteToday.week.link')}>
        {Array.from({ length: 7 }, (_, index) => {
          const date = addDays(mondayOf(day), index)
          const midday = new Date(`${date}T12:00:00Z`)
          const hasAppointment = plan?.days[index]?.items.length || onCalendar.some((item) => item.performedOn === date)
          return (
            <li key={date}>
              <button type="button" className="kydon-week__date" aria-current={date === day ? 'date' : undefined} aria-haspopup="dialog"
                aria-label={midday.toLocaleDateString(locale, { dateStyle: 'full', timeZone: 'UTC' })} onClick={() => setSelectedDay(date)}>
                <time dateTime={date}>
                  <span>{midday.toLocaleDateString(locale, { weekday: 'short', timeZone: 'UTC' })}</span>
                  <span className="readout">{midday.getUTCDate()}</span>
                </time>
                <span className={cn('kydon-week__marker', Boolean(hasAppointment) && 'bg-accent')} aria-hidden />
              </button>
            </li>
          )
        })}
      </ol>
      <Sheet open={selectedDay != null} onClose={() => setSelectedDay(null)} title={selectedDay ? shortDay(selectedDay) : undefined} testId="today-week-day">
        {selectedDay && (
          <div className="space-y-2">
            {plan?.days.find((d) => d.date === selectedDay)?.items.map((item) => (
              <Row key={`${item.session.id}|${item.planned}`} title={sessionName(item.session, t)} sub={item.time ?? undefined} to="/plan/kalender" />
            ))}
            {onCalendar.filter((item) => item.performedOn === selectedDay).map((item) => (
              <Row key={item.id} title={item.title || t('athleteToday.next.title')} to={`/diagnostik/${item.id}`} />
            ))}
            <Row to={block ? '/plan/kalender' : '/woche'} title={block ? t('terra.calendar') : t('athleteToday.week.link')} />
          </div>
        )}
      </Sheet>

      {(goalTest || !!goalFocus?.length || (discipline && data.results.length > 0)) && (
        <Suspense fallback={null}><GoalSignals profile={data.profile} results={data.results} goalFocus={goalFocus} limit={2} /></Suspense>
      )}
      {block?.completions.some((entry) => entry.day === day) && (
        <Suspense fallback={null}><SessionCoachCard block={block} day={day} /></Suspense>
      )}

      <div className="kydon-workbench">
        <Suspense fallback={quickFallback('')}>
          <QuickStarts />
        </Suspense>
        <CheckInPanel />
      </div>

      <div className="kydon-workbench">
        {/* Veränderungen: eine Zeile je Test, der Messfehler als Etikett; antippen erklärt. */}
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
                      <span className={cn('inline-flex items-center gap-1 font-display text-[22px] leading-none font-bold', tone)}>
                        {Icon && <Icon size={16} aria-hidden />}
                        {c.report.changePercent != null ? `${c.report.changePercent > 0 ? '+' : ''}${formatNumber(c.report.changePercent, locale, 1)} %` : '–'}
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

        {/* Als Nächstes: verpasst, nächste Einheit, nächster Test, größte Lücke, Woche — als Zeilen. */}
        <RowGroup testId="today-timeline" title={t('athleteToday.nextTitle')}>
          {nextAssessment && (
            <Row to={`/diagnostik/${nextAssessment.id}`} title={nextAssessment.title || t('athleteToday.next.title')}
              sub={shortDay(nextAssessment.performedOn)} lead={<RowThumb><ClipboardList aria-hidden /></RowThumb>} />
          )}
          {plan?.missed && (
            <Row
              to="/plan/kalender"
              testId="tl-missed"
              lead={<RowThumb image={sessionImage(plan.missed.session)} />}
              title={<span className="text-warning">{sessionName(plan.missed.session, t)}</span>}
              sub={`${shortDay(plan.missed.date)} · ${t('look.today.missed')}`}
            />
          )}
          {plan?.upcoming && (
            <Row
              to="/plan/kalender"
              testId="tl-next"
              lead={<RowThumb image={sessionImage(plan.upcoming.session)} />}
              title={sessionName(plan.upcoming.session, t)}
              sub={[shortDay(plan.upcoming.date), plan.upcoming.time ? t('cal.time.at', { time: plan.upcoming.time }) : null, t(`plan.intent.${plan.upcoming.session.primaryIntent}`), plan.upcoming.session.plannedDurationMin != null ? t('athleteToday.session.minutes', { minutes: plan.upcoming.session.plannedDurationMin }) : null].filter(Boolean).join(' · ')}
            />
          )}
          <Row
            to={today.nextTest ? `/tests/${today.nextTest.slug}/details` : '/diagnostik'}
            testId="today-next"
            lead={<RowThumb image={today.nextTest ? testImageUrl(today.nextTest.slug) : null} />}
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
          <Row
            to="/woche"
            testId="today-week-link"
            lead={<RowThumb><CalendarDays aria-hidden /></RowThumb>}
            title={t('athleteToday.week.link')}
          />
        </RowGroup>
      </div>
      <RowGroup>
        <Row testId="today-confidence" to="/performance" title={t('athleteToday.confidenceLabel')} value={t(`performance.level.${today.confidence.level}`)} />
        <Row testId="today-coverage" to="/diagnostik" title={t('athleteToday.coverageLabel')} value={today.coverage ? `${today.coverage.measured}/${today.coverage.total}` : '–'} />
        <Row testId="today-event" to={today.event ? '/wettkampf' : '/profil'} title={today.event?.name || t('athleteToday.event.set')} sub={today.event ? shortDay(today.event.on) : undefined} lead={<RowThumb><Flag aria-hidden /></RowThumb>} />
        <Row to="/uebersicht" title={t('nav.overview')} />
      </RowGroup>
    </div>
  )
}
