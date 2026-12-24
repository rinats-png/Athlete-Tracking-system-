import { ratingContextOf } from '@/domain/referenceSelection'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Sparkles, TrendingDown, TrendingUp } from 'lucide-react'
import { KydonArc, KydonCurve } from '@/components/kydon/KydonFormen'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { InfoNote } from '@/components/ui/InfoNote'
import { Thumb } from '@/components/ui/PhotoCard'
import { testThumbImage } from '@/data/testImages'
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
      {/* Segmentleiste der Vorlage: echte Wege zu den bestehenden Bereichen; aktiv ist die Woche. */}
      <nav aria-label={t('week.title')} className="mb-3">
        <ul className="inline-flex max-w-full gap-0.5 overflow-x-auto rounded-pill bg-[var(--k-track)] p-1 shadow-[inset_0_1px_2px_rgb(var(--shadow-hue)/calc(var(--k-scale)*0.9))]">
          {([['segWeek', '/woche'], ['segNutrition', '/ernaehrung'], ['segTraining', '/plan'], ['segInsights', '/hinweise']] as const).map(([k, to]) => (
            <li key={k}>
              <Link to={to} aria-current={to === '/woche' ? 'page' : undefined} className={to === '/woche' ? 'flex h-10 items-center rounded-pill bg-[var(--segment-on)] px-4 text-[14px] font-semibold whitespace-nowrap text-[var(--segment-on-ink)] shadow-[inset_0_1px_0_#fff,var(--elev-1)]' : 'flex h-10 items-center rounded-pill px-3.5 text-[14px] font-medium whitespace-nowrap text-ink-secondary hover:text-ink'}>
                {t(`week.coach.${k}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {/* Persönlicher Coach nach der rechten Ansicht von 63461/63462 (R6):
          kompakte Bilanz mit kräftiger Innenwelle, darunter ein asymmetrisches
          Paar und die Fotofläche — so, dass sie bei 390 × 844 über dem Dock
          vollständig sichtbar bleibt. Daten wie bisher aus weekReview(). */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4">
        {/* Wochenbilanz: Text links (≈ 62 %), die Welle steigt rechts an (Dekoration, keine Messkurve). */}
        <section data-testid="week-load" data-depth="raised" data-light="green" className="k-glass k-shape-leaf relative min-h-[150px] overflow-hidden px-5 pt-4 pb-5 lg:col-span-2">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[30%] bottom-0 -z-10 [--k-opacity:.74]"><KydonCurve type="balance" fade /></div>
          <div className="flex items-center gap-2">
            <Sparkles size={17} aria-hidden className="shrink-0 text-[var(--k-signal-note)]" />
            <p className="min-w-0 text-[14px] text-ink-secondary">{t('week.coach.balance')}</p>
            <InfoNote text={t('week.load.note')} className="-my-3 ml-auto inline-block" />
          </div>
          <p className="mt-1 max-w-[64%] text-[14px] font-medium text-ink">{t('week.load.title')}</p>
          <p className="readout text-[clamp(30px,9vw,38px)] leading-none font-semibold text-ink">
            {formatNumber(review.load.week, locale, 0)} <span className="text-[14px] font-normal text-ink-secondary">AU</span>
          </p>
          <p className="mt-2 max-w-[62%] text-[13.5px] leading-snug text-ink-secondary">
            {review.load.previousWeeklyMean != null ? t('week.load.compare', { mean: formatNumber(review.load.previousWeeklyMean, locale, 0) }) : t('week.load.noBaseline')}
          </p>
        </section>

        {/* Asymmetrisches Paar (≈ 56 : 44) mit gegenläufigen Konturen: belegte Veränderung links, Check-ins als Ring rechts. */}
        <div className="grid grid-cols-[minmax(0,1.28fr)_minmax(0,1fr)] gap-3 lg:col-span-2">
          <section data-testid="week-win" data-light="warm" className="k-glass k-shape-drop relative flex flex-col p-4 pb-3">
            {/* Fortschritt und Rückgang stehen gleich da: sachlich, ohne Warnfarbe. */}
            {proven.map(({ kind, slug, report }) => (
              <div key={kind} data-testid={`week-${kind}`} className="mb-3">
                <p className="flex items-start gap-2 text-[13px] leading-snug text-ink-secondary">
                  {kind === 'gain' ? <TrendingUp size={20} aria-hidden className="shrink-0 text-[var(--k-signal-note)]" /> : <TrendingDown size={20} aria-hidden className="shrink-0 text-ink-secondary" />}
                  <span className="min-w-0">{t(kind === 'gain' ? 'week.win.title' : 'week.drop.title')}</span>
                </p>
                <p className="mt-2 text-[19px] leading-tight font-semibold text-ink hyphens-auto [overflow-wrap:anywhere]">{name(slug)}</p>
                <p className="mt-1 text-[13.5px] leading-snug text-ink-secondary">{formatChange(slug, report, locale)} · {t('week.win.beyond', { limit: formatLimit(slug, report, locale) })}</p>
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
          <section data-testid="week-activity" data-depth="raised" className="k-glass k-shape-leaf-r flex flex-col items-center px-2 pt-3 pb-3 text-center hyphens-auto [overflow-wrap:anywhere]">
            <p className="text-[14px] font-medium text-ink">{t('week.coach.ring')}</p>
            <span className="relative mt-1.5 grid aspect-square w-[78%] max-w-[150px] place-items-center">
              <KydonArc fraction={checkFrac} variant="nutrition" />
              <span className="block text-[26px] leading-none font-semibold tabular-nums text-ink">{review.checkinDays}/7</span>
            </span>
            <p className="mt-1.5 text-[12.5px] leading-snug text-ink-secondary">{t('week.coach.results', { count: review.results })}</p>
          </section>
        </div>

        {/* Breite Fotofläche: der fällige Test mit seinem Bild — oder ein ruhiger Hinweis. */}
        <section data-testid="week-review-due" className="lg:col-span-2">
          {firstDue ? (
            <Link to={`/tests/${firstDue.slug}`} className="photo-card k-shape-pebble block min-h-[172px] p-5 pr-20">
              <CoverImage src={testThumbImage(firstDue.slug)} className="photo-card__img" />
              <span className="block text-[13.5px] text-white/85">{t('week.due.title')}</span>
              <span className="mt-0.5 block text-[24px] leading-tight font-semibold text-white hyphens-auto [overflow-wrap:anywhere]">{name(firstDue.slug)}</span>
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
                  <Link to={`/tests/${o.slug}`} className="flex min-h-14 items-center gap-3 text-[14px]">
                    <Thumb src={testThumbImage(o.slug)} />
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
