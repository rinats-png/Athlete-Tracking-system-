import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ReviewMark, useReviewState } from '@/features/plan/ReviewMark'
import { CalendarDays, ArrowUpFromLine, CalendarRange, Check, ClipboardList, Flag, Library, MessageSquareText, Timer, TrendingUp, Users, Video } from 'lucide-react'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { BookOpen, Dumbbell, PenLine, Route } from 'lucide-react'
import { InfoNote } from '@/components/ui/InfoNote'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { adviceMode } from '@/lib/adviceMode'
import { planMode } from '@/domain/planMode'
import { absoluteVisible } from '@/domain/barPath'
import { JUMP_VALIDATION } from '@/data/jumpValidation'
import { teamGoalsEnabled } from '@/lib/supabase/teamGoals'
import { planAssignEnabled } from '@/lib/planAssign'
import { PlanOffersPanel } from '@/features/plan/PlanOffersPanel'
import { addDays, blockWeek, daysToRetest, mondayOf, occurrences, openSessionsOn, sessionInWeek, shownBlock, weekChecks } from '@/domain/trainingBlock'
import { Thumb, PhotoCard, Segments } from '@/components/ui/PhotoCard'
import { intentImage, sessionImage } from '@/data/visuals'
import { sessionName } from '@/features/plan/planText'
import { daysTo } from '@/domain/weeklyPlan'
import { getTest } from '@/data/testCatalog'
import { pick } from '@/i18n/pick'
import { cn } from '@/lib/utils'
import { QuickStarts } from '@/features/today/QuickStarts'
import { TrainingHero } from './TrainingHero'
import { PlanChoice } from './PlanChoice'
import { PlanWays } from './design17'
import { PhotoTile } from '@/components/ui/PhotoHero'
import { IconTile } from '@/components/ui/Row'
import { motivFuer } from '@/data/motive'
import { openQuickTimer } from '@/lib/quickTimer'
import { Camera, Hourglass } from 'lucide-react'
import { PlanLockedNotice } from './PlanLockedNotice'
import { WithheldPlanNote } from '@/features/plan/WithheldPlanNote'
import { lockedPlan, openPlan } from '@/domain/selfMadePlan'
import { localDay } from '@/domain/diary'

/**
 * Training-Hub (Tab «Training», bis 13.10.2026 «Plan»): in drei Sekunden
 * erkennen, was heute dran ist, wo man im Block steht und worauf er zielt.
 *
 * Ganz oben die eine Bildkarte mit genau einer Limettentaste: läuft ein Plan
 * und ist heute etwas offen, startet sie diese Einheit; sonst führt sie zu
 * «Training starten». Darunter die Schnellstarts, dann Plan und Woche, die
 * Wege als Zeilen. Ab 1024 px zwei Spalten. Kein Ziel steht zweimal da.
 */
/** Etikett auf dem Foto: helle Bildschrift auf leiser Glasur (wie .photo-card). */
const chipOnImage = 'inline-flex min-h-6 items-center gap-1 rounded-pill bg-[color-mix(in_oklab,var(--k-image-ink)_16%,transparent)] px-2.5 py-0.5 text-[12px] text-[var(--k-image-ink)]'
const chip = 'inline-flex min-h-6 items-center gap-1 rounded-pill border border-line px-2.5 py-0.5 text-[12px] text-ink-secondary'

export function PlanHubScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, trainingBlocks, role } = useAppData()
  const mode = planMode(import.meta.env?.VITE_TRAINING_PLAN)
  const today = localDay()
  // Ohne Plan-Schalter (`off`): nur selbst erstellte Pläne, keine Wege auf Gesperrtes.
  const off = mode === 'off'
  const active = trainingBlocks.find((b) => b.status === 'active') ?? null
  const block = openPlan(active, mode)
  const locked = lockedPlan(active ?? shownBlock(trainingBlocks), mode)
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
    const first = block.sessions.find((s) => !s.removed)
    const image = first ? sessionImage(first) : intentImage(null)
    return { week, current, open, intents, strengths, week7, image, endsIn: daysToRetest(block, today) }
  }, [block, today])

  const competition = data.profile.competition
  const toGo = competition ? daysTo(competition.on, new Date()) : null
  const intentText = (list: string[]) => list.map((i) => t(`plan.intent.${i}`)).join(' · ')
  const weekday = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { weekday: 'short', timeZone: 'UTC' })
  const retestName = block?.retestMetrics[0] ? pick(getTest(block.retestMetrics[0])?.name, locale) ?? block.retestMetrics[0] : null

  // Ansicht 027: ohne Plan stehen freie Einheit, Lauf, Runden, Wege und Bibliothek vorn.
  const unplanned = !block && !locked

  return (
    <div data-testid="plan-hub">
      <ScreenHeader eyebrow={t('tr17.devEyebrow')} title={t('tr17.devTitle')} intro={competition ? t('planHub.competition', { name: competition.name || t('planHub.competitionUnnamed') }) : undefined} />

      {/* Annehmen hiesse in `off` die Regeln verwerfen: Angebote bleiben unangetastet liegen. */}
      {!off && <PlanOffersPanel />}
      <PlanChoice />

      <div className="lg:grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start lg:gap-6">
      <div className="min-w-0">
      {/* Der eine Blickfang: die Einheit von heute, sonst «Training starten». */}
      {(() => {
        const todays = view?.open[0] ?? null
        const doneToday = !todays && (view?.week7.some((o) => o.date === today && o.done) ?? false)
        return (
          <div className="mb-5">
            <TrainingHero
              testId="hub-start-card"
              to={todays ? '/plan/heute?auto=1' : '/plan/start'}
              go={todays ? t('planHub.start') : unplanned ? t('tr17.startUnit') : t('quickStart.start')}
              goTestId={todays ? 'hub-go' : 'hub-start-training'}
              goInnerTestId={todays ? undefined : 'hub-go'}
              chip={todays ? t('planHub.today') : doneToday ? `${t('planHub.today')} · ${t('cal.done')}` : block ? t('planHub.todayNone') : t('tr17.noPlanChip')}
              title={todays ? sessionName(todays, t) : unplanned ? t('tr17.freeTitle') : t('quickStart.freeTitle')}
              sub={todays && typeof view?.week === 'number' && block ? t('planHub.weekOf', { week: view.week, weeks: block.weeks, phase: t(`plan.phase.${block.phase}`) }) : unplanned ? t('tr17.freeSub') : undefined}
            />
            {todays && (
              <Link to="/plan/start" data-testid="hub-start-training" className="mt-1 flex min-h-11 items-center justify-center text-[14px] font-semibold text-ink-secondary underline underline-offset-4">
                {t('quickStart.otherDays')}
              </Link>
            )}
          </div>
        )
      })()}
      {unplanned ? (
        <div className="mb-5 grid grid-cols-2 gap-3" data-testid="quick-starts">
          <PhotoTile to="/plan/lauf" testId="quick-run" motiv={motivFuer({ sport: 'run_5k_discipline', ansicht: 'kachel' })} title={t('tr17.run')} />
          <PhotoTile to="/plan/uhr" testId="quick-clock" motiv={motivFuer({ sport: 'boxing', ansicht: 'kachel' })} title={t('tr17.roundTimer')} />
        </div>
      ) : (
        <QuickStarts tiles className="mb-5" />
      )}

      {locked && <PlanLockedNotice block={locked} />}

      {block && view && (
        <>
          {/* Der laufende Plan als Bild: Woche, Fortschritt, Termine. */}
          <PhotoCard image={view.image} className="mb-4 min-h-[180px] gap-1 p-4" data-testid="hub-block">
            <span className="label-tag" data-testid="hub-week">
              {typeof view.week === 'number' ? t('planHub.weekOf', { week: view.week, weeks: block.weeks, phase: t(`plan.phase.${block.phase}`) }) : view.week === 'before' ? t('planHub.notStarted') : t('planHub.over')}
            </span>
            <h2 className="text-[24px] leading-tight font-semibold">{intentText(view.intents.slice(0, 2))}</h2>
            <Segments total={block.weeks} done={typeof view.week === 'number' ? view.week - 1 : view.week === 'after' ? block.weeks : 0} current={typeof view.week === 'number' ? view.week - 1 : undefined} className="mt-1" />
            <span className="mt-2 flex flex-wrap gap-1.5" data-testid="hub-retest">
              <span className={chipOnImage}>
                <Timer size={12} aria-hidden /> {retestName ? `${retestName} · ` : ''}{t('planHub.retestIn', { count: Math.max(0, view.endsIn) })}
              </span>
              {toGo != null && toGo >= 0 && (
                <span className={chipOnImage}>
                  <Flag size={12} aria-hidden /> {t('planHub.competitionIn', { count: toGo })}
                </span>
              )}
              <ReviewMark state={review} onImage testId="hub-unreviewed" />
            </span>
          </PhotoCard>

          <WithheldPlanNote planId={block.libraryPlanId} className="mb-4" />

          {/* Diese Woche: jede Einheit mit Bild und Stand. */}
          <section className="mb-4" data-testid="hub-weekcount">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="section-title">{t('planHub.thisWeek')}</h2>
              <span className="readout text-[13px] text-ink-secondary">
                {view.current?.done ?? 0} {t('planHub.ofCount', { count: view.current?.planned ?? 0 })}
              </span>
            </div>
            <ul className="divide-y divide-line border-b border-line" data-testid="hub-today">
              {view.week7.length === 0 && <li className="py-3 text-[14px] text-ink-secondary">{t('planHub.todayNone')}</li>}
              {view.week7.map((o, i) => {
                const isToday = o.date === today && !o.done
                const firstToday = isToday && view.week7.findIndex((x) => x.date === today && !x.done) === i
                const missed = !o.done && o.date < today
                return (
                  <li key={`${o.session.id}|${o.planned}`} className="flex min-h-16 items-center gap-3 py-2">
                    <Thumb src={sessionImage(o.session)} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] leading-snug hyphens-auto [overflow-wrap:anywhere]">{weekday(o.date)} · {sessionName(o.session, t)}</span>
                      <span className="block text-[12px] text-ink-secondary">
                        {missed ? t('cal.missed') : t(`plan.intent.${o.session.primaryIntent}`)}
                        {o.session.plannedDurationMin != null && !missed && ` · ${t('cal.minutes', { n: o.session.plannedDurationMin })}`}
                      </span>
                    </span>
                    {o.done ? (
                      <span className="inline-flex size-7 items-center justify-center rounded-pill bg-accent-quiet text-accent-text" aria-label={t('cal.done')}><Check size={14} aria-hidden /></span>
                    ) : isToday ? (
                      <Link to="/plan/heute" data-testid={firstToday ? 'hub-start' : undefined} className="inline-flex min-h-11 items-center rounded-pill border border-accent bg-accent-quiet px-4 text-[13px] font-semibold text-accent-text">{t('player.start')}</Link>
                    ) : missed ? (
                      <Link to={`/plan/heute?s=${encodeURIComponent(o.session.id)}&d=${o.planned}`} className="inline-flex min-h-11 items-center rounded-pill border border-warning px-3 text-[12px] font-semibold text-warning">{t('look.hub.catchUp')}</Link>
                    ) : (
                      <Link to={`/plan/heute?s=${encodeURIComponent(o.session.id)}&d=${o.planned}`} className="inline-flex min-h-11 items-center rounded-pill border border-accent px-3 text-[12px] font-semibold text-accent-text">{t('player.start')}</Link>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>

          <details className="panel mb-4 min-w-0" data-testid="hub-why">
            <summary className="flex min-h-12 cursor-pointer list-none flex-wrap items-center gap-2 px-4 py-2">
              <span className="font-display text-[15px] font-semibold">{t('planHub.why.title')}</span>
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
              <p className="text-[13px] leading-relaxed text-ink-secondary">{t(off ? 'planOff.why' : 'planHub.why.text', { intents: intentText(view.intents) })}</p>
              <Link to="/plan/block" className="inline-flex min-h-11 items-center text-[13px] font-semibold text-accent-text">
                {t('planHub.why.link')}
              </Link>
            </div>
          </details>
        </>
      )}
      </div>

      <div className="min-w-0">
      {/* Ohne Plan zuerst die Wege zu einem Plan — flach auf dem Grund, keine leere Karte. */}
      {unplanned && (
        <div data-testid="hub-empty" className="mb-5">
          <PlanWays title={t('tr17.planning')} readyId="hub-ready" ownId="hub-build" action={<InfoNote text={t(off ? 'planOff.emptyBody' : 'planHub.empty.body')} title={t('tr17.planning')} />}>
            {!off && <Row to="/plan/waehlen" testId="hub-choose" lead={<RowThumb><Route aria-hidden /></RowThumb>} title={t(adviceMode() === 'off' ? 'planWay.title' : 'planHub.empty.otherWays')} />}
          </PlanWays>
        </div>
      )}
      {/* Pläne, Kalender, Übungen. Was oben schon als Weg steht, fehlt hier. */}
      <nav className="mb-6" aria-label={t('planHub.more')} data-testid="hub-links">
        <RowGroup flat title={unplanned ? t('tr17.library') : undefined}>
          {!unplanned && !off && <Row to="/plan/programme" testId="hub-to-programs" lead={<RowThumb><BookOpen aria-hidden /></RowThumb>} title={t('prog.title')} />}
          {!unplanned && <Row to="/plan/eigen" testId="hub-to-own" lead={<RowThumb><PenLine aria-hidden /></RowThumb>} title={t('look.hub.own')} />}
          {!unplanned && <Row to="/plan/kalender" testId="hub-to-calendar" lead={<RowThumb><CalendarDays aria-hidden /></RowThumb>} title={t('cal.link')} />}
          <Row to="/plan/uebungen" testId="hub-to-exercises" lead={<IconTile><Dumbbell aria-hidden /></IconTile>} title={t('tr17.exercises')} sub={t('tr17.exercisesSub')} />
        </RowGroup>
      </nav>
      {/* Weitere Wege als ruhige Zeilen. */}
      <RowGroup flat title={t('planHub.more')} testId="hub-shortcuts">
        {unplanned && <Row to="/plan/kalender" testId="hub-to-calendar" lead={<RowThumb><CalendarDays aria-hidden /></RowThumb>} title={t('cal.link')} />}
        {unplanned && <Row to="/plan/frei/neu" testId="quick-strength" lead={<RowThumb><Dumbbell aria-hidden /></RowThumb>} title={t('quickStart.strength')} />}
        {unplanned && <Row to="/plan/kamera" testId="quick-camera" lead={<RowThumb><Camera aria-hidden /></RowThumb>} title={t('quickStart.camera')} />}
        {unplanned && <Row onClick={openQuickTimer} testId="quick-timer" lead={<RowThumb><Hourglass aria-hidden /></RowThumb>} title={t('quickStart.timer')} />}
        {!off && <Row to="/plan/entwicklung" testId="hub-to-development" lead={<RowThumb><TrendingUp aria-hidden /></RowThumb>} title={t('dev.link')} />}
        {!off && <Row to="/plan/hantelweg" testId="hub-to-bar-path" lead={<RowThumb><Video aria-hidden /></RowThumb>} title={t('barPath.entry')} sub={t('barPath.entrySub')} />}
        {/* Sprung per Kamera: experimentell, nur im Vorschaubau (R12.12) */}
        {absoluteVisible(JUMP_VALIDATION.review, mode) && <Row to="/plan/sprung" testId="hub-to-jump" lead={<RowThumb><ArrowUpFromLine aria-hidden /></RowThumb>} title={t('jump.entry')} sub={t('jump.entrySub')} />}
        <Row to="/plan/block" lead={<RowThumb><CalendarRange aria-hidden /></RowThumb>} title={t('planHub.shortcut.plan')} />
        <Row to="/diagnostik" lead={<RowThumb><ClipboardList aria-hidden /></RowThumb>} title={t('planHub.shortcut.tests')} />
        <Row to="/training" lead={<RowThumb><Library aria-hidden /></RowThumb>} title={t('planHub.shortcut.library')} />
        <Row to="/fragen" lead={<RowThumb><MessageSquareText aria-hidden /></RowThumb>} title={t('planHub.shortcut.ask')} />
        {teamGoalsEnabled() && <Row to="/team-ziel" testId="hub-to-team-goals" lead={<RowThumb><Users aria-hidden /></RowThumb>} title={t('teamGoals.link')} />}
        {!off && role === 'coach' && planAssignEnabled() && <Row to="/plan/zuweisen" testId="hub-to-assign" lead={<RowThumb><Users aria-hidden /></RowThumb>} title={t('assign.link')} />}
      </RowGroup>
      </div>
      </div>
    </div>
  )
}
