import { latestStand } from '@/domain/protocolMatch'
import { levelText } from '@/features/shared/levelText'
import { lazy, Suspense, useMemo, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChevronRight, Flag, Target } from 'lucide-react'
import { Disclosure, Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { sessionName } from '@/features/plan/planText'
import { planMode } from '@/domain/planMode'
import { catchUpOccurrences, occurrences, openOccurrencesOn, shownBlock } from '@/domain/blockDays'
import { lockedPlan, openPlan } from '@/domain/selfMadePlan'
import { PlanLockedNotice } from '@/features/plan/PlanLockedNotice'
import { sessionThumbImage } from '@/data/visuals'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { SportHero } from '@/components/ui/SportHero'
import { Development } from './Development'
import { StartCard } from './StartCard'
import { openGoal, startFocus, type StartFocus } from '@/domain/startFocus'
import type { StoredResult } from '@/lib/store/localStore'
import { CheckInPanel } from './CheckInPanel'
import { useActiveWorkout } from '@/lib/activeWorkout'
import { athleteToday, recentChanges } from '@/domain/performanceView'
import { ruhtText, useStaerken } from '@/features/shared/StaerkenListe'
import { basisGaps } from '@/features/shared/basisLine'
import { axisLabel } from '@/data/profileAxes'
import { disciplineById } from '@/data/sportProfiles'
import { getTest } from '@/data/testCatalog'
import { testThumbImage } from '@/data/testImages'
import { formatResultValue } from '@/lib/resultView'
import { dueTests } from '@/domain/reminders'
import { ratingContextOf, reminderSettingsOf } from '@/features/shared/profileContext'
import { pick } from '@/i18n/pick'
import { weekMinutes, weekStrip } from '@/domain/weekStrip'
import { TodayFocus, TodayWeek } from './TodayHero'
import { localDay } from '@/domain/diary'

// Das Kennzeichen «fachlich noch nicht geprüft» samt Regelregister wird
// nachgeladen — «Heute» liegt im Startpaket (Grenze 1100 KB).
const ReviewChip = lazy(() => import('@/features/plan/ReviewMark').then((m) => ({ default: m.ReviewChip })))
// Die vier Schnellstarts ebenso; der Platzhalter hält ihre Höhe, damit nichts springt.
const QuickStarts = lazy(() => import('./QuickStarts'))
// Der erste Besuch braucht Anleitungsangaben (Zeitbedarf): nachgeladen; deren Texte folgen, sobald da.
const FirstVisit = lazy(() => import('./FirstVisit'))
// Nur während einer laufenden Einheit nötig: nachgeladen (Startpaket).
const RunningCard = lazy(() => import('./RunningCard'))
const quickFallback = (className: string) => <div className={`${className} h-[106px]`} aria-hidden />

/**
 * Übersicht — die Startseite des Athleten (Produktdoktrin §7, Auftrag 13).
 *
 * Die Frage: wo stehe ich, was tue ich heute? Begrüssung, eine Hauptkarte
 * (Lage aus `domain/startFocus.ts`), «Deine Entwicklung», dann nächster Test,
 * Wettkampf und Ziel, Training heute und Woche; ab 1024 px stehen die in einer
 * Seitenspalte. Datenlage, Abdeckung und Check-in folgen unten. Ohne Ergebnis
 * mit Wert führt `FirstVisit` zum ersten Test. Jede Karte nennt ihre
 * Grundlage; keine sagt, was zu trainieren ist.
 */
export function AthleteToday() {
  const { data, coachMaxAge, workouts, trainingBlocks } = useAppData()
  const day = localDay()
  const mode = planMode(import.meta.env?.VITE_TRAINING_PLAN)
  const active = trainingBlocks.find((b) => b.status === 'active') ?? null
  const block = openPlan(active, mode)
  const locked = lockedPlan(active ?? shownBlock(trainingBlocks), mode)
  const plan = useMemo(() => {
    if (!block) return null
    const open = openOccurrencesOn(block, day)[0] ?? null
    const missed = catchUpOccurrences(block, day).at(-1) ?? null
    const upcoming = occurrences(block, day).find((o) => !o.done && o.date > day) ?? null
    return { open, missed, upcoming }
  }, [block, day])
  const today = useMemo(() => athleteToday({ profile: data.profile, results: data.results, workouts }, new Date(), coachMaxAge), [data.profile, data.results, workouts, coachMaxAge])
  const context = ratingContextOf(data.profile)
  const profil = useStaerken()
  const running = useActiveWorkout()
  const due = dueTests(data.results, reminderSettingsOf(data.profile))
  const alternative = due.find((d) => d.overdueDays >= 0) ?? null
  const runningCard = running && (
    <Suspense fallback={<div aria-hidden className="min-h-[190px]" />}>
      <RunningCard workout={running} due={alternative} />
    </Suspense>
  )
  const focus = startFocus({
    assessments: data.assessments,
    results: data.results,
    due,
    event: today.event,
    plannedToday: !!plan?.open,
    workoutDays: workouts.map((w) => w.day),
    goals: data.profile.testGoals,
    context,
    profil,
  })

  // Ohne ein Ergebnis mit Wert: erster Besuch, auch wenn eine Messung offen ist.
  if (!data.results.some((r) => r.score != null))
    return (
      <>
        <Header />
        {running ? runningCard : focus.kind === 'resume' ? (
          <StartCard focus={focus} nextSlug={null} />
        ) : (
          <Suspense fallback={<div aria-hidden className="min-h-[340px]" />}>
            <FirstVisit />
          </Suspense>
        )}
        {locked && <div className="mt-3"><PlanLockedNotice block={locked} /></div>}
        <Suspense fallback={quickFallback('mt-8')}>
          <QuickStarts className="mt-8" />
        </Suspense>
      </>
    )

  return <TodayWithData today={today} focus={focus as Exclude<StartFocus, { kind: 'first' }>} plan={plan} block={block} locked={locked} day={day} running={runningCard || null} />
}

function Header() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  const discipline = disciplineById(data.profile.disciplineId)
  const hour = new Date().getHours()
  const greeting = hour < 11 ? 'morning' : hour < 18 ? 'day' : 'evening'
  const name = data.profile.firstName || ''
  // Kurzer Wochentag ohne Punkt: die Zeile steht in Versalien.
  const date = new Date().toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'long' }).replace(/^(\p{L}+)\./u, '$1')
  return (
    <header className="mb-5 pt-1">
      <p className="eyebrow">{date}{discipline && ` · ${pick(discipline.name, locale)}`}</p>
      <h1 className="mt-1.5 font-display text-[32px] leading-[1.12] font-bold [overflow-wrap:anywhere] sm:text-[40px]">{t(`athleteToday.greeting.${greeting}`, { name: name ? `, ${name}` : '' })}</h1>
    </header>
  )
}

type Plan = { open: Occurrence | null; missed: Occurrence | null; upcoming: Occurrence | null } | null
type Occurrence = ReturnType<typeof occurrences>[number]

function TodayWithData({ today, focus, plan, block, locked, day, running }: {
  /** Die laufende Einheit: dann ist sie die Hauptaktion und nichts beginnt eine zweite. */
  running: ReactNode
  today: ReturnType<typeof athleteToday>
  focus: Exclude<StartFocus, { kind: 'first' }>
  plan: Plan
  block: ReturnType<typeof openPlan>
  locked: ReturnType<typeof lockedPlan>
  day: string
}) {
  // Ohne Befund aus einer Norm steht eine einzelne Orientierung vorn, mit eigener Bezeichnung.
  const einzeln = !today.gap && today.openGaps.length === 0 && today.orientationGaps.length === 1 ? today.orientationGaps[0] : null
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, workouts } = useAppData()
  const testName = (slug: string) => pick(getTest(slug)?.name, locale) ?? slug
  // Der nächste Test nur, wenn die Hauptkarte nicht schon zu ihm führt.
  const heroSlug = focus.kind === 'retest' ? focus.due.slug : focus.kind === 'goal' ? focus.slug : null
  const nextSlug = today.nextTest?.slug ?? null
  const nextTest = today.nextTest ? getTest(today.nextTest.slug) : null
  const staerken = useStaerken()
  const goal = focus.kind === 'goal' ? null : openGoal({ results: data.results, goals: data.profile.testGoals, profil: staerken })
  const singles = useMemo(() => {
    const newest = [...data.results].filter((r) => r.score != null && getTest(r.testSlug)).sort((a, b) => b.performedAt.localeCompare(a.performedAt))
    const latest = newest.filter((r, i) => newest.findIndex((x) => x.testSlug === r.testSlug) === i).map((r) => latestStand(newest.filter((x) => x.testSlug === r.testSlug))!)
    // Die drei neuesten; dazu jede belegte Veränderung an einem älteren Test.
    const proven = new Set(recentChanges(data.results, Infinity, ratingContextOf(data.profile)).filter((c) => c.report.verdict === 'better' || c.report.verdict === 'worse').map((c) => c.result.id))
    return latest.sort((a, b) => b.performedAt.localeCompare(a.performedAt)).filter((r, i) => i < 3 || proven.has(r.id))
  }, [data.results, data.profile])
  const shortDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', timeZone: 'UTC' })
  const strip = useMemo(() => weekStrip(day, block ? occurrences(block, day).map((o) => ({ date: o.date, done: o.done })) : null, workouts.map((w) => w.day)), [block, day, workouts])
  const minutes = useMemo(() => weekMinutes(day, workouts), [day, workouts])
  const value = (testSlug: string, score: number) => formatResultValue({ testSlug, values: {}, score } as unknown as StoredResult, locale, data.profile.unitSystem)

  const open = plan?.open ?? null
  const openSub = open ? [t(`plan.intent.${open.session.primaryIntent}`), open.session.plannedDurationMin != null ? t('athleteToday.session.minutes', { minutes: open.session.plannedDurationMin }) : null].filter(Boolean).join(' · ') : ''
  const openTime = open?.time ? <span data-testid="today-time">{` · ${t('cal.time.at', { time: open.time })}`}</span> : null
  const unreviewed = open && block ? <span className="mt-2 block"><Suspense fallback={null}><ReviewChip block={block} session={open.session} testId="today-unreviewed" /></Suspense></span> : null
  const trainingIsHero = focus.kind === 'training' && !!open
  const discipline = disciplineById(data.profile.disciplineId)

  return (
    <div data-testid="athlete-today" className="relative isolate">
      <Header />

      <div className="grid grid-cols-1 gap-y-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr] lg:gap-x-8">
        <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-start-1">
          {running ?? (trainingIsHero ? (
            <div data-testid="today-measure" data-state="training">
              <div data-testid="today-session">
                {locked && <PlanLockedNotice block={locked} />}
                <SportHero
                  testId="today-start"
                  goTestId="today-go"
                  disciplineId={discipline?.id ?? null}
                  categoryId={discipline?.categoryId ?? null}
                  chip={<>{t('athleteToday.start.planned')}{openTime}</>}
                  title={sessionName(open.session, t)}
                  sub={openSub}
                  to="/plan/heute?auto=1"
                  go={t('athleteToday.hero.start')}
                >
                  {unreviewed}
                </SportHero>
              </div>
            </div>
          ) : (
            <StartCard focus={focus.kind === 'training' ? { kind: 'state', result: singles[0] } : focus} nextSlug={nextSlug} />
          ))}
          {today.coverage && today.coverage.total > 0 && (
            <Link to="/diagnostik" data-testid="today-coverage" className="panel block min-w-0 p-[18px]">
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 text-[16px] font-bold tracking-[-0.015em]">{t('athleteToday.coverageIn', { sport: pick(discipline?.name, locale) })}</span>
                <span className="text-[16px] font-bold whitespace-nowrap tabular-nums">{today.coverage.measured} / {today.coverage.total}</span>
              </span>
              <span aria-hidden className="mt-3 block h-[7px] overflow-hidden rounded-pill bg-[var(--k-progress-track)]">
                <span className="block h-full rounded-pill bg-[var(--k-progress)]" style={{ width: `${(today.coverage.measured / today.coverage.total) * 100}%` }} />
              </span>
              <span className="mt-2.5 block text-[13px] leading-snug text-ink-secondary">
                {today.coverage.missing.length > 0 ? t('athleteToday.coverageMissing', { names: today.coverage.missing.map(testName).join(', ') }) : t('athleteToday.coverageComplete')}
              </span>
            </Link>
          )}
          <Development latest={singles} />
        </div>

        <div className="min-w-0 space-y-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <h2 className="section-title">{t('athleteToday.training.title')}</h2>

          {!running && !trainingIsHero && (
            <div data-testid="today-session">
              {locked && <PlanLockedNotice block={locked} />}
              {open ? (
                <TodayFocus
                  testId="today-start"
                  goTestId="today-go"
                  to="/plan/heute?auto=1"
                  label={t('quickStart.start')}
                  chip={<><Target size={14} aria-hidden />{t('athleteToday.hero.focus')}{openTime}</>}
                  title={sessionName(open.session, t)}
                  sub={openSub}
                  extra={unreviewed}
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
          )}

          {(plan?.missed || plan?.upcoming) && (
            <RowGroup flat testId="today-plan">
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

          <TodayWeek strip={strip} />

          {nextSlug !== heroSlug && (
            <RowGroup testId="today-timeline">
              <Row
                to={nextSlug ? `/tests/${nextSlug}` : '/diagnostik'}
                testId="today-next"
                lead={<RowThumb image={nextSlug ? testThumbImage(nextSlug) : null} />}
                title={<><span className="eyebrow mb-0.5 block">{t('athleteToday.next.title')}</span>{nextTest ? pick(nextTest.name, locale) : t('athleteToday.next.none')}</>}
                sub={nextTest && today.nextTest ? t(`overview.reasons.${today.nextTest.reasons[0] ?? 'core'}`) : undefined}
              />
            </RowGroup>
          )}

          <div className="divide-y divide-line border-b border-line">
            {today.event ? (
              <Link to="/profil" data-testid="today-event" className="flex items-center gap-4 py-3">
                <span className="font-display text-[44px] leading-none font-semibold tabular-nums">{today.event.daysLeft}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] text-ink-secondary">{t('athleteToday.start.daysLeft', { count: today.event.daysLeft })}</span>
                  <span className="block text-[15px] leading-snug font-semibold [overflow-wrap:anywhere]">
                    {today.event.name || t('athleteToday.event.unnamed')} · {new Date(`${today.event.on}T12:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' })}
                  </span>
                </span>
                <ChevronRight size={18} aria-hidden className="shrink-0 text-ink-muted" />
              </Link>
            ) : (
              <Row testId="today-event" to="/profil" lead={<RowThumb><Flag aria-hidden /></RowThumb>} title={t('athleteToday.event.set')} />
            )}
            {goal && (
              <Row
                testId="today-goal"
                to={`/tests/${goal.slug}`}
                lead={<RowThumb><Target aria-hidden /></RowThumb>}
                title={testName(goal.slug)}
                sub={[t('athleteToday.start.goal.sub', { goal: value(goal.slug, goal.progress.goal), current: value(goal.slug, goal.progress.current) }), goal.ruht && ruhtText(goal.ruht, goal.performedAt, t, locale)].filter(Boolean).join('. ')}
              />
            )}
          </div>
        </div>

        <div className="min-w-0 space-y-6 lg:col-start-1 lg:row-start-2">
          {/* Die Datenbasis, verdichtet: Kerntests, Datenlage, Trainingszeit, offene Anforderung. */}
          <RowGroup flat testId="today-data" title={t('athleteToday.dataTitle')}>
            <Row testId="today-confidence" to="/performance" title={t('athleteToday.confidenceLabel')} sub={basisGaps(t, today.basis.counts) || undefined} value={today.basis.sport ? t('athleteToday.coverage', { measured: today.basis.measured, total: today.basis.total }) : t('basis.tests', { count: today.basis.measured })} />
            {minutes != null && <Row testId="today-minutes" to="/training" title={t('athleteToday.hero.activeMinutes')} value={<span className="font-semibold tabular-nums">{minutes}</span>} />}
            <Disclosure
              testId="today-gap"
              title={today.gap ? axisLabel(today.gap.axisId, t, locale) : einzeln ? axisLabel(einzeln.axisId, t, locale) : t(today.orientationGaps.length > 1 ? 'lever.orientation' : 'athleteToday.gap.title')}
              sub={today.gap ? `${t('athleteToday.gap.title')} · ${levelText(today.gap.score, t)}` : einzeln ? `${t('lever.orientation')} · ${levelText(einzeln.score, t)}` : undefined}
            >
              <p className="max-w-[60ch] text-[14px] leading-relaxed text-ink-secondary">{today.gap ? t('athleteToday.gap.body', { level: levelText(today.gap.score, t) }) : today.openGaps.length > 1 ? t('athleteToday.gap.several', { axes: today.openGaps.map((g) => axisLabel(g.axisId, t, locale)).join(', ') }) : t(today.anyRated ? 'athleteToday.gap.none' : today.unrated > 0 ? 'overview.unrated' : 'athleteToday.gap.unknown', { count: today.unrated })}</p>
              {today.orientationGaps.length > 0 && (
                <p className="mt-1 max-w-[60ch] text-[14px] leading-relaxed text-ink-secondary" data-testid="today-gap-orientation">
                  {t('lever.orientation')}: {today.orientationGaps.map((g) => `${axisLabel(g.axisId, t, locale)} (${levelText(g.score, t)})`).join(', ')}
                </p>
              )}
              <Link to="/performance" className="mt-2 inline-flex min-h-11 items-center rounded-pill bg-surface-raised px-4 text-[14px] font-semibold">{t('athleteToday.gap.open')}</Link>
            </Disclosure>
          </RowGroup>

          <CheckInPanel />

          <Suspense fallback={quickFallback('')}>
            <QuickStarts />
          </Suspense>
        </div>
      </div>
    </div>
  )
}
