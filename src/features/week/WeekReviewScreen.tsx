import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Sparkles, TrendingUp } from 'lucide-react'
import { KydonArc, KydonCurve } from '@/components/kydon/KydonFormen'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { InfoNote } from '@/components/ui/InfoNote'
import { Thumb } from '@/components/ui/PhotoCard'
import { testImageUrl } from '@/data/testImages'
import { useLocale } from '@/features/shared/useLocale'
import { reminderSettingsOf } from '@/features/shared/profileContext'
import { useAppData } from '@/lib/store/AppDataProvider'
import { weekReview } from '@/domain/weekReview'
import { getTest } from '@/data/testCatalog'
import { formatDate, formatNumber } from '@/lib/format'
import { pick } from '@/i18n/pick'

/**
 * Deine Woche — der Rückblick auf die letzten sieben Tage (Produktdoktrin §19).
 * Beschreibt, was war. Keine Streaks, keine Abzeichen, keine Ratschläge.
 */
export function WeekReviewScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, diary } = useAppData()
  const review = useMemo(
    () => weekReview({ diary, results: data.results, reminders: reminderSettingsOf(data.profile) }),
    [diary, data.results, data.profile],
  )
  const d = (day: string) => formatDate(`${day}T12:00:00Z`, locale)
  const name = (slug: string) => pick(getTest(slug)?.name, locale) ?? slug
  const win = review.win

  const firstDue = review.overdue[0] ?? null
  const restDue = review.overdue.slice(1, 3)
  const checkFrac = Math.min(1, review.checkinDays / 7)

  return (
    <div data-testid="week-review">
      <ScreenHeader eyebrow={t('week.range', { from: d(review.from), to: d(review.to) })} title={t('week.title')} />
      {/* Segmentleiste der Vorlage: echte Wege zu den bestehenden Bereichen; aktiv ist die Woche. */}
      <nav aria-label={t('week.title')} className="mb-4 -mt-1">
        <ul className="inline-flex max-w-full gap-0.5 overflow-x-auto rounded-pill border border-glass-border bg-[var(--k-track)] p-1">
          {([['segWeek', '/woche'], ['segNutrition', '/ernaehrung'], ['segTraining', '/plan'], ['segInsights', '/hinweise']] as const).map(([k, to]) => (
            <li key={k}>
              <Link to={to} aria-current={to === '/woche' ? 'page' : undefined} className={to === '/woche' ? 'flex h-10 items-center rounded-pill bg-[#FBFAF7] px-4 text-[14px] font-medium whitespace-nowrap text-[#0F172A] shadow-[0_2px_8px_rgb(0_0_0/0.10)]' : 'flex h-10 items-center rounded-pill px-3.5 text-[14px] font-medium whitespace-nowrap text-ink-secondary hover:text-ink'}>
                {t(`week.coach.${k}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="grid gap-3 lg:grid-cols-2 lg:gap-4">
        {/* Breite Wochenbilanz mit ruhiger Kurve unter der Textzone (Dekoration, keine Messkurve). */}
        <section data-testid="week-load" className="k-glass relative overflow-hidden px-5 pt-4 pb-14 lg:col-span-2">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[42%]"><KydonCurve type="week" /></div>
          <p className="flex items-center gap-2 text-[14px] text-ink-secondary"><Sparkles size={16} aria-hidden className="text-[var(--k-signal-note)]" />{t('week.coach.balance')}</p>
          <p className="mt-2 text-[15px] font-medium text-ink">{t('week.load.title')}</p>
          <p className="readout text-[34px] leading-none font-semibold text-ink">
            {formatNumber(review.load.week, locale, 0)} <span className="text-[14px] font-normal text-ink-secondary">AU</span>
          </p>
          <p className="mt-2 text-[14px] text-ink-secondary">
            {review.load.previousWeeklyMean != null ? t('week.load.compare', { mean: formatNumber(review.load.previousWeeklyMean, locale, 0) }) : t('week.load.noBaseline')}
          </p>
          <InfoNote text={t('week.load.note')} />
        </section>

        {/* Asymmetrisches Paar (≈ 54 : 46): belegter Fortschritt links, Check-ins als Ring rechts. */}
        <div className="grid grid-cols-[minmax(0,1.17fr)_minmax(0,1fr)] gap-3 lg:col-span-2">
          <section data-testid="week-win" className="k-glass flex flex-col p-4">
            <TrendingUp size={22} aria-hidden className="text-[var(--k-signal-note)]" />
            <p className="mt-2 text-[13px] text-ink-secondary">{t('week.win.title')}</p>
            {win ? (
              <>
                <p className="mt-0.5 text-[19px] leading-tight font-semibold text-ink">{name(win.slug)}</p>
                <p className="mt-1 text-[14px] text-ink-secondary">+{formatNumber(win.report.changePercent ?? 0, locale, 1)} % · {t('week.win.beyond', { detectable: formatNumber(win.report.detectablePercent ?? 0, locale, 1) })}</p>
                <InfoNote text={t('week.win.note')} />
              </>
            ) : (
              <p className="mt-1 text-[14px] leading-snug text-ink-secondary">{t('week.win.none')}</p>
            )}
            <Link to="/verlauf" aria-label={t('athleteToday.changes.all')} className="mt-auto ml-auto grid size-10 place-items-center rounded-full border border-glass-border bg-glass-strong text-ink shadow-[inset_0_1px_0_var(--glass-edge)]"><ArrowRight size={18} aria-hidden /></Link>
          </section>
          <section data-testid="week-activity" className="k-glass flex flex-col items-center p-3 text-center">
            <p className="text-[14px] font-medium text-ink">{t('week.coach.ring')}</p>
            <span className="relative mt-1 grid aspect-square w-[82%] place-items-center">
              <KydonArc fraction={checkFrac} variant="nutrition" />
              <span>
                <span className="block text-[28px] leading-none font-semibold tabular-nums text-ink">{review.checkinDays}/7</span>
              </span>
            </span>
            <p className="mt-1 text-[12.5px] leading-snug text-ink-secondary">{t('week.coach.results', { count: review.results })}</p>
          </section>
        </div>

        {/* Breite Fotofläche: der fällige Test mit seinem Bild — oder ein ruhiger Hinweis. */}
        <section data-testid="week-review-due" className="lg:col-span-2">
          {firstDue ? (
            <Link to={`/tests/${firstDue.slug}`} className="photo-card block min-h-[190px] p-5">
              <img src={testImageUrl(firstDue.slug) ?? undefined} alt="" loading="lazy" decoding="async" className="photo-card__img object-[70%_center]" />
              <span className="block text-[13.5px] text-white/85">{t('week.due.title')}</span>
              <span className="mt-0.5 block max-w-[75%] text-[24px] leading-tight font-semibold text-white">{name(firstDue.slug)}</span>
              <span className="mt-1 block text-[14px] text-white/85">{t('week.due.days', { count: Math.max(0, firstDue.overdueDays) })}</span>
              <span aria-hidden className="absolute right-4 bottom-4 grid size-11 place-items-center rounded-full bg-white/90 text-[#0F172A]"><ArrowRight size={20} /></span>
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
                  <Link to={`/tests/${o.slug}`} className="flex min-h-14 items-center gap-3 text-[14px]">
                    <Thumb src={testImageUrl(o.slug)} />
                    <span className="min-w-0 flex-1">{name(o.slug)}</span>
                    <span className="text-[12.5px] text-ink-secondary">{t('week.due.days', { count: Math.max(0, o.overdueDays) })}</span>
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
