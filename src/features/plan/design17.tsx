/**
 * Bausteine der Designgruppe 17B «Training» (Ansichten 027–053, 072). Nur
 * Darstellung; was mehrere Bildschirme zeigen, steht hier einmal.
 */
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, BookOpen, CalendarDays, CalendarPlus, CheckCheck, ChevronLeft, ChevronRight, Layers, Library, PenLine, Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Notice } from '@/components/ui/Notice'
import { Panel } from '@/components/ui/Panel'
import { PhotoHero } from '@/components/ui/PhotoHero'
import { motivFuer } from '@/data/motive'
import { IconTile, Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { InfoCard } from '@/features/shared/InfoCard'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import type { StoredWorkout } from '@/lib/store/localStore'
import { workoutSetCount } from '@/domain/training'
import { exerciseByKey } from '@/data/exercises'
import { exerciseThumbUrl } from '@/data/exerciseImages'
import { formatDate } from '@/lib/format'
import { pick } from '@/i18n/pick'
import { localDay } from '@/domain/diary'
import { cn } from '@/lib/utils'

/** Die zwei Wege zu einem Plan (027, 028, 034, 041, 046). */
export function PlanWays({ readyId, ownId, title, action, children, className }: { readyId?: string; ownId?: string; title?: string; action?: ReactNode; children?: ReactNode; className?: string }) {
  const { t } = useTranslation()
  return (
    <RowGroup title={title} action={action} className={className}>
      <Row to="/plan/programme" testId={readyId} lead={<IconTile><Library aria-hidden /></IconTile>} title={t('tr17.wayReady')} sub={t('tr17.wayReadySub')} />
      <Row to="/plan/eigen" testId={ownId} lead={<IconTile><PenLine aria-hidden /></IconTile>} title={t('tr17.wayOwn')} sub={t('tr17.wayOwnSub')} />
      {children}
    </RowGroup>
  )
}

/** Hinweis «Planentwurf» (Regel 11): ergänzt das Prüfzeichen, ersetzt es nicht. */
export function DraftNote({ className, testId }: { className?: string; testId?: string }) {
  const { t } = useTranslation()
  return <Notice className={className} testId={testId}>{t('tr17.draftNote')}</Notice>
}

/** Name einer eingetragenen Einheit: Titel, sonst die ersten zwei Übungen. */
export function useWorkoutName() {
  const { t } = useTranslation()
  const locale = useLocale()
  return (w: StoredWorkout) =>
    w.title || w.exercises.slice(0, 2).map((e) => pick(exerciseByKey(e.exerciseKey)?.name, locale) ?? e.customName).filter(Boolean).join(' · ') || t('training.untitled')
}

/** Zuletzt trainiert (043, 053, 072): nur lesen, die Zeile führt ins Trainingslog. */
export function RecentWorkouts({ title, action, testId, className, count = 3, children }: { title: string; action?: ReactNode; testId?: string; className?: string; count?: number; children?: ReactNode }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const name = useWorkoutName()
  const { workouts } = useAppData()
  const recent = [...workouts].sort((a, b) => b.day.localeCompare(a.day) || b.createdAt.localeCompare(a.createdAt)).slice(0, count)
  if (recent.length === 0 && !children) return null
  return (
    <RowGroup title={title} action={action} testId={testId} className={className}>
      {recent.map((w) => (
        <Row
          key={w.id}
          to="/training"
          lead={<RowThumb image={w.exercises.map((x) => exerciseThumbUrl(x.exerciseKey)).find(Boolean)} />}
          title={name(w)}
          sub={`${formatDate(`${w.day}T12:00:00Z`, locale)} · ${t('tr17.sets', { count: workoutSetCount(w) })}`}
          value={w.durationMin && w.rpe ? `${w.durationMin * w.rpe} AU` : undefined}
        />
      ))}
      {children}
    </RowGroup>
  )
}

/** «Heute trainieren» ohne aktiven Block (043). */
export function NoSessionToday() {
  const { t } = useTranslation()
  const locale = useLocale()
  const date = new Date().toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'long' })
  return (
    <div data-testid="player-empty" className="lg:max-w-[640px]">
      <ScreenHeader eyebrow={date} title={t('tr17.todayTitle')} />
      <PhotoHero short to="/plan/start" motiv={motivFuer({ bereich: 'strength', ansicht: 'held' })} chip={t('tr17.today')} title={t('tr17.yourTraining')} />
      <InfoCard title={t('tr17.noActiveBlock')} icon={<CalendarDays aria-hidden />} className="mt-3">{t('tr17.noUnitBody')}</InfoCard>
      <Button asChild variant="primary" size="lg" className="mt-3 w-full">
        <Link to="/plan/frei/neu">{t('tr17.createFree')}<Plus size={18} aria-hidden /></Link>
      </Button>
      <Button asChild variant="secondary" size="lg" className="mt-3 w-full">
        <Link to="/plan/block">{t('tr17.seeBlock')}<Layers size={18} aria-hidden /></Link>
      </Button>
      <RecentWorkouts title={t('tr17.lastTrained')} className="mt-5" />
    </div>
  )
}

/** «Zusammenfassung» ohne offene Einheit (053). */
export function NoOpenUnit() {
  const { t } = useTranslation()
  return (
    <div data-testid="summary-empty" className="lg:max-w-[640px]">
      <ScreenHeader eyebrow={t('tr17.train')} title={t('tr17.summary')} />
      <InfoCard title={t('tr17.noOpenUnit')} icon={<CheckCheck aria-hidden />}>{t('tr17.noOpenUnitBody')}</InfoCard>
      <Button asChild variant="primary" size="lg" className="mt-3 w-full">
        <Link to="/tagebuch">{t('tr17.toDiary')}<BookOpen size={18} aria-hidden /></Link>
      </Button>
      <RecentWorkouts title={t('tr17.recentUnits')} className="mt-5" />
    </div>
  )
}

/** Plankalender ohne aktiven Plan (032): Monatsblatt, Hinweis, ein Weg. */
export function NoBlockCalendar() {
  const { t } = useTranslation()
  const locale = useLocale()
  const today = localDay()
  const [month, setMonth] = useState(() => today.slice(0, 7))
  const first = new Date(`${month}-01T12:00:00Z`)
  const lead = (first.getUTCDay() + 6) % 7
  const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  const shift = (n: number) => setMonth(new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + n, 1)).toISOString().slice(0, 7))
  const arrow = 'inline-grid size-11 place-items-center rounded-full'
  return (
    <div data-testid="cal-empty" className="lg:max-w-[560px]">
      <ScreenHeader eyebrow={t('tr17.train')} title={t('cal.title')} />
      <Panel className="px-3 pt-2 pb-4">
        <div className="flex items-center justify-between">
          <button type="button" className={arrow} onClick={() => shift(-1)} aria-label={t('cal.prevMonth')}><ChevronLeft size={18} aria-hidden /></button>
          <h2 className="k-h3">{first.toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' })}</h2>
          <button type="button" className={arrow} onClick={() => shift(1)} aria-label={t('cal.nextMonth')}><ChevronRight size={18} aria-hidden /></button>
        </div>
        <ol className="grid grid-cols-7 gap-y-1.5 text-center text-[13px]">
          {[1, 2, 3, 4, 5, 6, 7].map((d) => <li key={d} className="k-small" aria-hidden>{t(`plan.day.${d}`)}</li>)}
          {Array.from({ length: days }, (_, i) => {
            const iso = `${month}-${String(i + 1).padStart(2, '0')}`
            return (
              <li key={iso} style={i === 0 ? { gridColumnStart: lead + 1 } : undefined} aria-current={iso === today ? 'date' : undefined}
                className={cn('mx-auto grid h-8 w-10 max-w-full place-items-center rounded-[10px] tabular-nums', iso === today && '[background:var(--k-action)] font-bold text-[color:var(--k-action-ink)]')}>
                {i + 1}
              </li>
            )
          })}
        </ol>
      </Panel>
      <InfoCard title={t('tr17.noActivePlan')} icon={<CalendarPlus aria-hidden />} className="mt-3">{t('tr17.noActivePlanBody')}</InfoCard>
      <Button asChild variant="primary" size="lg" className="mt-3 w-full">
        <Link to="/plan/waehlen" data-testid="cal-choose">{t('tr17.choosePlan')}<ArrowRight size={18} aria-hidden /></Link>
      </Button>
    </div>
  )
}
