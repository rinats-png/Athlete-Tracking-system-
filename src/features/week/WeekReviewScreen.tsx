import { ratingContextOf } from '@/domain/referenceSelection'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, CalendarDays, ChevronRight, ClipboardList, TrendingDown, TrendingUp } from 'lucide-react'
import { IconTile, Row, RowGroup } from '@/components/ui/Row'
import { InfoCard } from '@/features/shared/InfoCard'
import { LoadCard } from '@/features/shared/LoadCard'
import { CoachSegments } from '@/features/insights/CoachSegments'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { InfoNote } from '@/components/ui/InfoNote'
import { Thumb } from '@/components/ui/PhotoCard'
import { testThumbImage } from '@/data/testImages'
import { comparedToText } from '@/features/shared/comparedTo'
import { useLocale } from '@/features/shared/useLocale'
import { situationText } from '@/features/shared/situationText'
import { reminderSettingsOf } from '@/features/shared/profileContext'
import { useAppData } from '@/lib/store/AppDataProvider'
import { situationFacts } from '@/domain/changeSituation'
import { weekReview } from '@/domain/weekReview'
import { getTest } from '@/data/testCatalog'
import { formatDate, formatNumber } from '@/lib/format'
import { formatChange, formatLimit } from '@/lib/resultView'
import { CoverImage } from '@/components/ui/CoverImage'
import { pick } from '@/i18n/pick'
import { cn } from '@/lib/utils'

/**
 * Deine Woche — der Rückblick auf die letzten sieben Tage (Produktdoktrin §19).
 * Beschreibt, was war. Keine Streaks, keine Abzeichen, keine Ratschläge.
 */
export function WeekReviewScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, diary, activities, workouts } = useAppData()
  const review = useMemo(
    () => weekReview({ diary, results: data.results, reminders: reminderSettingsOf(data.profile), activities, workouts, context: ratingContextOf(data.profile) }),
    [diary, data.results, data.profile, activities, workouts],
  )
  const d = (day: string) => formatDate(`${day}T12:00:00Z`, locale)
  const name = (slug: string) => pick(getTest(slug)?.name, locale) ?? slug
  const proven = [
    ...(review.win ? [{ kind: 'gain' as const, ...review.win }] : []),
    ...(review.drop ? [{ kind: 'drop' as const, ...review.drop }] : []),
  ]

  const firstDue = review.overdue[0] ?? null
  const restDue = review.overdue.slice(1, 3)
  const checkFrac = Math.min(1, review.checkinDays / 7)

  return (
    <div data-testid="week-review">
      <ScreenHeader className="mb-3" eyebrow={t('week.range', { from: d(review.from), to: d(review.to) })} title={t('week.title')} />
      <CoachSegments active="/woche" />

      <div data-testid="week-load">
      <LoadCard className="mb-3" load={review.load.week} days={review.checkinDays} action={<InfoNote text={t('week.load.note')} className="-my-3 ml-auto inline-block" />} />
      {review.load.previousWeeklyMean != null
        ? <p className="mb-3 px-px text-[13px] text-ink-secondary">{t('week.load.compare', { mean: formatNumber(review.load.previousWeeklyMean, locale, 0) })}</p>
        : <InfoCard className="mb-3" title={t('v17.compareOpen')} icon={<CalendarDays aria-hidden />}>{t('week.load.noBaseline')}</InfoCard>}
      </div>

      <section className="mb-3" data-testid="week-activity">
        <h2 className="section-title mb-[11px]">{t('v17.diary')}</h2>
        <Panel className="px-[18px] py-3.5">
          <p className="flex items-baseline justify-between gap-3 text-[15px] font-bold"><span>{t('v17.checkins')}</span><span className="tabular-nums">{review.checkinDays}/7</span></p>
          <span aria-hidden className="mt-3 block h-1.5 overflow-hidden rounded-pill bg-surface-sunken"><span className="block h-full rounded-pill bg-[var(--series-1)]" style={{ width: `${checkFrac * 100}%` }} /></span>
          <p className="mt-2 text-[13px] text-ink-secondary">{review.checkinDays >= 7 ? t('v17.everyDay') : t('v17.someDays', { count: review.checkinDays })} {t('week.coach.results', { count: review.results })}</p>
        </Panel>
      </section>
      <RowGroup className="mb-3">
        <Row to="/verlauf" lead={<IconTile><CalendarDays aria-hidden /></IconTile>} title={t('v17.weekHistory')} />
        <Row to="/hinweise" lead={<IconTile><ClipboardList aria-hidden /></IconTile>} title={t('v17.allHints')} />
      </RowGroup>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4">
          <section data-testid="week-win" className="panel relative flex flex-col p-4 pb-3 lg:col-span-2">
            {/* Fortschritt und Rückgang stehen gleich da: sachlich, ohne Warnfarbe. */}
            {proven.map(({ kind, slug, report }) => (
              <div key={kind} data-testid={`week-${kind}`} className="mb-3">
                <p className="flex items-start gap-2 text-[13px] leading-snug text-ink-secondary">
                  {kind === 'gain' ? <TrendingUp size={20} aria-hidden className="shrink-0 text-accent-text" /> : <TrendingDown size={20} aria-hidden className="shrink-0 text-ink-secondary" />}
                  <span className="min-w-0">{t(kind === 'gain' ? 'week.win.title' : 'week.drop.title')}</span>
                </p>
                <p className="mt-2 text-[19px] leading-tight font-semibold text-ink hyphens-auto [overflow-wrap:anywhere]">{name(slug)}</p>
                <p className="mt-1 text-[13.5px] leading-snug text-ink-secondary">{formatChange(slug, report, locale)} {comparedToText(t, report)} · {t('week.win.beyond', { limit: formatLimit(slug, report, locale) })}</p>
                {kind === 'drop' && <p className="mt-1 text-[13px] leading-snug text-ink-secondary">{t('change.repeat')}</p>}
              </div>
            ))}
            {proven.length === 0 && <p className="text-[13px] leading-snug text-ink-secondary">{t('week.change.title')}</p>}
            <div data-testid="week-counts" className={cn('space-y-1 leading-snug', proven.length > 0 ? 'text-[12px] text-ink-secondary' : 'mt-2 text-[14px] text-ink')}>
              {situationFacts(review.situations, review.held).map((f) => (
                <p key={`${f.key}-${f.params.slug ?? ''}`}>{situationText(f, t, locale)}</p>
              ))}
            </div>
            {proven.length > 0 && <InfoNote text={t('week.win.note')} />}
            <Link to="/verlauf" aria-label={t('athleteToday.changes.all')} className="k-chip mt-auto ml-auto grid size-11 place-items-center rounded-full text-ink"><ArrowRight size={18} aria-hidden /></Link>
          </section>

        {/* Breite Fotofläche: der fällige Test mit seinem Bild — oder ein ruhiger Hinweis. */}
        <section data-testid="week-review-due" className="lg:col-span-2">
          {firstDue ? (
            <Link to={`/tests/${firstDue.slug}`} className="photo-card block min-h-[172px] p-5 pr-20">
              <CoverImage src={testThumbImage(firstDue.slug)} className="photo-card__img" />
              <span className="block text-[13.5px] text-white/85">{t('week.due.title')}</span>
              <span className="mt-0.5 block text-[24px] leading-tight font-bold text-white hyphens-auto [overflow-wrap:anywhere]">{name(firstDue.slug)}</span>
              <span className="mt-1 block text-[14px] text-white/85">{t('week.due.days', { count: Math.max(0, firstDue.overdueDays) })}</span>
              <span aria-hidden className="absolute right-4 bottom-4 grid size-11 place-items-center rounded-full bg-white/90 text-[#0F172A] shadow-[inset_0_1px_0_#fff,0_6px_16px_rgb(0_0_0/0.35)]"><ArrowRight size={20} /></span>
            </Link>
          ) : (
            <Panel>
              <PanelHeader title={t('week.due.title')} />
              <p className="px-4 pb-4 text-[14px] text-ink-secondary">{t('week.due.none')}</p>
            </Panel>
          )}
          {restDue.length > 0 && (
            <ul className="panel mt-3 divide-y divide-line px-4">
              {restDue.map((o) => (
                <li key={o.slug}>
                  <Link to={`/tests/${o.slug}`} className="flex min-h-16 items-center gap-3 py-2 text-[14px]">
                    <Thumb src={testThumbImage(o.slug)} />
                    <span className="min-w-0 flex-1"><span className="block text-[16px] leading-snug font-semibold hyphens-auto [overflow-wrap:anywhere]">{name(o.slug)}</span><span className="mt-0.5 block text-[13px] text-ink-secondary">{t('week.due.days', { count: Math.max(0, o.overdueDays) })}</span></span>
                    <ChevronRight size={18} aria-hidden className="shrink-0 text-ink-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
