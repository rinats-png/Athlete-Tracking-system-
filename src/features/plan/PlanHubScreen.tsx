import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ReviewMark, useReviewState } from '@/features/plan/ReviewMark'
import { CalendarRange, Check, ClipboardList, Dumbbell, Flag, Library, ListPlus, MessageSquareText, Play, Timer, TrendingUp, Upload, Users, Video } from 'lucide-react'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { Panel } from '@/components/ui/Panel'
import { EmptyState } from '@/components/ui/EmptyState'
import { InfoNote } from '@/components/ui/InfoNote'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { planMode } from '@/domain/planMode'
import { planAssignEnabled } from '@/lib/planAssign'
import { PlanOffersPanel } from '@/features/plan/PlanOffersPanel'
import { addDays, blockEndDay, blockWeek, mondayOf, occurrences, openSessionsOn, sessionInWeek, weekChecks } from '@/domain/trainingBlock'
import { Button } from '@/components/ui/Button'
import { sessionImage } from '@/data/visuals'
import { sessionName } from '@/features/plan/planText'
import { daysTo } from '@/domain/weeklyPlan'
import { getTest } from '@/data/testCatalog'
import { pick } from '@/i18n/pick'
import { cn } from '@/lib/utils'
import { QuickStarts } from '@/features/today/QuickStarts'

import './terra-planning.css'

const chip = 'inline-flex min-h-6 items-center gap-1 rounded-pill border border-line px-2.5 py-0.5 text-[11px] text-ink-secondary'

export function PlanHubScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, trainingBlocks, role } = useAppData()
  const mode = planMode(import.meta.env?.VITE_TRAINING_PLAN)
  const today = new Date().toISOString().slice(0, 10)
  const block = trainingBlocks.find((b) => b.status === 'active') ?? null
  const review = useReviewState(block)

  const view = useMemo(() => {
    if (!block) return null
    const week = blockWeek(block, today)
    const checks = weekChecks(block, today)
    const current = typeof week === 'number' ? checks.find((c) => c.week === week) ?? { week, planned: block.sessions.filter((s) => !s.removed && sessionInWeek(s, week, block.weeks)).length, done: 0 } : null
    const open = openSessionsOn(block, today)
    const intents = [...new Set(block.sessions.filter((s) => !s.removed).map((s) => s.primaryIntent))]
    const strengths = [...new Set(block.sessions.filter((s) => !s.removed).map((s) => s.evidenceStrength).filter((x): x is NonNullable<typeof x> => x != null))]
    const monday = mondayOf(today)
    const sunday = addDays(monday, 6)
    const week7 = occurrences(block, today).filter((o) => o.date >= monday && o.date <= sunday).sort((a, b) => a.date.localeCompare(b.date))
    return { week, current, open, intents, strengths, week7, endsIn: daysTo(blockEndDay(block), new Date()) }
  }, [block, today])

  const manualWorkspace = (
    <RowGroup className="mb-4" title={t('atmosphere.training.workspace')} testId="hub-workspace">
      <Row to="/plan/frei/neu" lead={<RowThumb><ListPlus aria-hidden /></RowThumb>} title={t('atmosphere.training.builder')} />
      <Row to="/plan/importieren" lead={<RowThumb><Upload aria-hidden /></RowThumb>} title={t('workoutBoard.open')} />
      <Row to="/plan/benchmarks" lead={<RowThumb><TrendingUp aria-hidden /></RowThumb>} title={t('atmosphere.training.benchmarks')} />
      <Row to="/wettkampf" lead={<RowThumb><Flag aria-hidden /></RowThumb>} title={t('atmosphere.training.competition')} />
      <Row to="/plan/pfade" lead={<RowThumb><ClipboardList aria-hidden /></RowThumb>} title={t('atmosphere.training.pathways')} />
    </RowGroup>
  )

  if (mode === 'off') return (
    <div className="space-y-4">
      <ScreenHeader title={t('planHub.title')} eyebrow={t('planHub.eyebrow')} />
      <QuickStarts />
      {manualWorkspace}
      <EmptyState title={t('plan.title')} body={t('plan.off')} />
    </div>
  )

  const competition = data.profile.competition
  const toGo = competition ? daysTo(competition.on, new Date()) : null
  const intentText = (list: string[]) => list.map((i) => t(`plan.intent.${i}`)).join(' · ')
  const weekday = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { weekday: 'short', timeZone: 'UTC' })
  const retestName = block?.retestMetrics[0] ? pick(getTest(block.retestMetrics[0])?.name, locale) ?? block.retestMetrics[0] : null

  const todays = view?.open[0] ?? null
  return (
    <div className="planning-layout" data-testid="plan-hub">
      <ScreenHeader eyebrow={t('planHub.eyebrow')} title={t('planHub.title')} intro={competition ? t('planHub.competition', { name: competition.name || t('planHub.competitionUnnamed') }) : undefined} />

      <PlanOffersPanel />

      <section className="planning-feature mb-4" data-testid="hub-start-card">
        <div className="planning-feature-copy">
          <p className="planning-kicker">{todays ? t('planHub.today') : t('quickStart.freeLabel')}</p>
          <h2>{todays ? sessionName(todays, t) : t('quickStart.freeTitle')}</h2>
          {todays && typeof view?.week === 'number' && block && (
            <p className="text-sm text-ink-secondary">{t('planHub.weekOf', { week: view.week, weeks: block.weeks, phase: t(`plan.phase.${block.phase}`) })}</p>
          )}
          <div className="planning-feature-actions">
            <Button asChild size="lg" variant="primary">
              <Link to={todays ? '/plan/heute?auto=1' : '/plan/frei/neu'} data-testid="hub-go">
                <Play size={18} aria-hidden /> {t('quickStart.start')}
              </Link>
            </Button>
            <Button asChild variant="ghost">
              <Link to="/plan/start" data-testid="hub-start-training">{t('quickStart.otherDays')}</Link>
            </Button>
          </div>
        </div>
        {todays && <img className="planning-feature-image" src={sessionImage(todays)} alt="" decoding="async" />}
      </section>
      <QuickStarts className="mb-4" />
      {manualWorkspace}

      {!block || !view ? (
        <Panel className="mb-4" data-testid="hub-empty">
          <div className="px-4 py-4">
            <div className="flex items-center gap-1">
              <h2 className="text-[17px] font-semibold">{t('planHub.empty.title')}</h2>
              <InfoNote text={t('planHub.empty.body')} title={t('planHub.empty.title')} className="ml-2" />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Link to="/plan/programme" data-testid="hub-ready" className="inline-flex min-h-11 items-center rounded-pill bg-accent px-5 text-[14px] font-semibold text-accent-ink">
                {t('planHub.empty.ready')}
              </Link>
              <Link to="/plan/waehlen" data-testid="hub-choose" className="inline-flex min-h-11 items-center rounded-pill bg-surface-raised px-4 text-[14px] font-semibold">
                {t('planHub.empty.otherWays')}
              </Link>
            </div>
          </div>
        </Panel>
      ) : (
        <div className="planning-dashboard">
          <section className="planning-cycle panel" data-testid="hub-block">
            <span className="label-tag" data-testid="hub-week">
              {typeof view.week === 'number' ? t('planHub.weekOf', { week: view.week, weeks: block.weeks, phase: t(`plan.phase.${block.phase}`) }) : view.week === 'before' ? t('planHub.notStarted') : t('planHub.over')}
            </span>
            <h2 className="font-display text-[26px] leading-tight font-bold">{intentText(view.intents.slice(0, 2))}</h2>
            <progress className="my-3 block h-1.5 w-full" aria-label={t('planHub.shortcut.plan')} max={Math.max(1, block.weeks)} value={typeof view.week === 'number' ? view.week - 1 : view.week === 'after' ? block.weeks : 0} />
            <span className="mt-2 flex flex-wrap gap-1.5" data-testid="hub-retest">
              <span className={chip}>
                <Timer size={12} aria-hidden /> {retestName ? `${retestName} · ` : ''}{t('planHub.retestIn', { count: Math.max(0, view.endsIn) })}
              </span>
              {toGo != null && toGo >= 0 && (
                <span className={chip}>
                  <Flag size={12} aria-hidden /> {t('planHub.competitionIn', { count: toGo })}
                </span>
              )}
              <ReviewMark state={review} testId="hub-unreviewed" />
            </span>
          </section>

          {/* Diese Woche: jede Einheit mit Bild und Stand. */}
          <Panel className="planning-week" data-testid="hub-weekcount">
            <div className="flex items-baseline justify-between px-4 pt-4">
              <h2 className="text-base font-semibold">{t('planHub.thisWeek')}</h2>
              <span className="readout text-[13px] text-ink-secondary">
                {view.current?.done ?? 0} {t('planHub.ofCount', { count: view.current?.planned ?? 0 })}
              </span>
            </div>
            <ul className="divide-y divide-line px-4" data-testid="hub-today">
              {view.week7.length === 0 && <li className="py-3 text-[14px] text-ink-secondary">{t('planHub.todayNone')}</li>}
              {view.week7.map((o, i) => {
                const isToday = o.date === today && !o.done
                const firstToday = isToday && view.week7.findIndex((x) => x.date === today && !x.done) === i
                const missed = !o.done && o.date < today
                return (
                  <li key={`${o.session.id}|${o.planned}`} className="flex min-h-16 items-center gap-3 py-2">
                    <img src={sessionImage(o.session)} alt="" loading="lazy" decoding="async" className="thumb" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px]">{weekday(o.date)} · {sessionName(o.session, t)}</span>
                      <span className="block text-[12px] text-ink-secondary">
                        {missed ? t('cal.missed') : t(`plan.intent.${o.session.primaryIntent}`)}
                        {o.session.plannedDurationMin != null && !missed && ` · ${t('cal.minutes', { n: o.session.plannedDurationMin })}`}
                      </span>
                    </span>
                    {o.done ? (
                      <span className="inline-flex size-7 items-center justify-center rounded-pill bg-accent-quiet text-accent-text" aria-label={t('cal.done')}><Check size={14} aria-hidden /></span>
                    ) : isToday ? (
                      <Link to="/plan/heute" data-testid={firstToday ? 'hub-start' : undefined} className="inline-flex min-h-11 items-center rounded-pill bg-accent px-4 text-[13px] font-semibold text-accent-ink">{t('player.start')}</Link>
                    ) : missed ? (
                      <Link to={`/plan/heute?s=${encodeURIComponent(o.session.id)}&d=${o.planned}`} className="inline-flex min-h-11 items-center rounded-pill border border-warning px-3 text-[12px] font-semibold text-warning">{t('look.hub.catchUp')}</Link>
                    ) : (
                      <Link to={`/plan/heute?s=${encodeURIComponent(o.session.id)}&d=${o.planned}`} className="inline-flex min-h-11 items-center rounded-pill border border-accent px-3 text-[12px] font-semibold text-accent-text">{t('player.start')}</Link>
                    )}
                  </li>
                )
              })}
            </ul>
          </Panel>

          <details className="planning-why panel min-w-0" data-testid="hub-why">
            <summary className="flex min-h-12 cursor-pointer list-none flex-wrap items-center gap-2 px-4 py-2">
              <span className="font-display text-[15px] font-bold">{t('planHub.why.title')}</span>
              <span className="flex flex-wrap gap-1.5" data-testid="hub-goal">
                {view.strengths.map((s) => (
                  <span key={s} className={cn(chip, 'border-accent text-accent-text')}>
                    {t('plan.evidence.strength', { level: t(`plan.strength.${s}`) })}
                  </span>
                ))}
                <ReviewMark state={review} />
              </span>
            </summary>
            <div className="space-y-2 px-4 pb-3">
              <p className="text-[13px] leading-relaxed text-ink-secondary">{t('planHub.why.text', { intents: intentText(view.intents) })}</p>
              <Link to="/plan/block" className="inline-flex min-h-11 items-center text-[13px] font-semibold text-accent-text">
                {t('planHub.why.link')}
              </Link>
            </div>
          </details>
        </div>
      )}

      <RowGroup className="mb-4" testId="hub-links">
        <Row to="/plan/programme" testId="hub-to-programs" lead={<RowThumb><Library aria-hidden /></RowThumb>} title={t('prog.title')} />
        <Row to="/plan/uebungen" testId="hub-to-exercises" lead={<RowThumb><Dumbbell aria-hidden /></RowThumb>} title={t('look.hub.exercises')} />
        <Row to="/plan/eigen" testId="hub-to-own" lead={<RowThumb><ListPlus aria-hidden /></RowThumb>} title={t('look.hub.own')} />
        <Row to="/plan/kalender" testId="hub-to-calendar" lead={<RowThumb><CalendarRange aria-hidden /></RowThumb>} title={t('cal.link')} />
      </RowGroup>
      <RowGroup title={t('planHub.more')} testId="hub-shortcuts">
        <Row to="/plan/entwicklung" testId="hub-to-development" lead={<RowThumb><TrendingUp aria-hidden /></RowThumb>} title={t('dev.link')} />
        <Row to="/plan/hantelweg" testId="hub-to-bar-path" lead={<RowThumb><Video aria-hidden /></RowThumb>} title={t('barPath.entry')} sub={t('barPath.entrySub')} />
        <Row to="/plan/block" lead={<RowThumb><CalendarRange aria-hidden /></RowThumb>} title={t('planHub.shortcut.plan')} />
        <Row to="/diagnostik" lead={<RowThumb><ClipboardList aria-hidden /></RowThumb>} title={t('planHub.shortcut.tests')} />
        <Row to="/training" lead={<RowThumb><Library aria-hidden /></RowThumb>} title={t('planHub.shortcut.library')} />
        <Row to="/fragen" lead={<RowThumb><MessageSquareText aria-hidden /></RowThumb>} title={t('planHub.shortcut.ask')} />
        {role === 'coach' && planAssignEnabled() && <Row to="/plan/zuweisen" testId="hub-to-assign" lead={<RowThumb><Users aria-hidden /></RowThumb>} title={t('assign.link')} />}
      </RowGroup>
    </div>
  )
}
