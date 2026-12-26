import { lazy, Suspense, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowDown, ArrowUp, CalendarDays, Flag, TrendingUp } from 'lucide-react'
import { Disclosure, Row, RowGroup, RowThumb, Stat } from '@/components/ui/Row'
import { PhotoCard } from '@/components/ui/PhotoCard'
import { sessionName } from '@/features/plan/planText'
import { planMode } from '@/domain/planMode'
import { missedOccurrences, occurrences, openOccurrencesOn } from '@/domain/trainingBlock'
import { intentImage, sessionImage } from '@/data/visuals'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { OverviewScreen } from '@/features/overview/OverviewScreen'
import { CheckInPanel } from './CheckInPanel'
import { AREA_IMAGES } from '@/data/visuals'
import { Play } from 'lucide-react'
import { athleteToday, type ConfidenceLevel } from '@/domain/performanceView'
import { axisLabel } from '@/data/profileAxes'
import { disciplineById } from '@/data/sportProfiles'
import { getTest } from '@/data/testCatalog'
import { testImageUrl } from '@/data/testImages'
import { formatNumber } from '@/lib/format'
import { pick } from '@/i18n/pick'
import { cn } from '@/lib/utils'

// Das Kennzeichen «fachlich noch nicht geprüft» samt Regelregister wird
// nachgeladen — «Heute» liegt im Startpaket (Grenze 1100 KB).
const ReviewChip = lazy(() => import('@/features/plan/ReviewMark').then((m) => ({ default: m.ReviewChip })))
// Die vier Schnellstarts ebenso; der Platzhalter hält ihre Höhe, damit nichts springt.
const QuickStarts = lazy(() => import('./QuickStarts'))
const quickFallback = (className: string) => <div className={`${className} h-[106px]`} aria-hidden />

/**
 * Heute — die Startseite des Athleten (Produktdoktrin §7).
 *
 * Wenige, belegte Aussagen: was sich über der Messschwankung verändert hat,
 * die größte messbare Lücke im vorhandenen Profil, die heutige Einheit, der
 * nächste Test, der Wettkampf. Jede Karte nennt ihre Grundlage; keine sagt,
 * was zu trainieren ist. Oben steht die Einheit des Tages aus dem aktiven
 * Block als Fotokarte («Los geht’s» → Player), darunter eine kurze Zeitleiste
 * (verpasst, als Nächstes, Wettkampf); Erklärungen liegen hinter einem ⓘ.
 * Ohne Messung zeigt die Seite den Einstieg der
 * bisherigen Übersicht, der Schritt für Schritt zur ersten Messung führt.
 *
 * TRAINING STARTEN ist immer die erste Fläche (Entscheidung 13.10.2026,
 * Mockup Variante A): mit offener Planeinheit deren Fotokarte mit
 * «Training starten», sonst «Freies Training starten»; darunter die vier
 * Schnellstarts. Ein Tipp vom Öffnen der App bis zur laufenden Uhr.
 */
export function AthleteToday() {
  const { data } = useAppData()
  if (!data.results.some((r) => r.score != null))
    return (
      <>
        <Suspense fallback={quickFallback('mb-5')}>
          <QuickStarts className="mb-5" />
        </Suspense>
        <OverviewScreen />
      </>
    )
  return <TodayWithData />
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
  const day = new Date().toISOString().slice(0, 10)
  const block = planMode(import.meta.env?.VITE_TRAINING_PLAN) === 'off' ? null : trainingBlocks.find((b) => b.status === 'active') ?? null
  const plan = useMemo(() => {
    if (!block) return null
    const open = openOccurrencesOn(block, day)[0] ?? null
    const missed = missedOccurrences(block, day).at(-1) ?? null
    const upcoming = occurrences(block, day).find((o) => !o.done && o.date > day) ?? null
    return { open, missed, upcoming }
  }, [block, day])
  const shortDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', timeZone: 'UTC' })

  return (
    <div data-testid="athlete-today">
      <header className="mb-5">
        <p className="text-[13px] text-ink-secondary">
          {new Date().toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}
          {discipline && ` · ${pick(discipline.name, locale)}`}
        </p>
        <h1 className="mt-1 font-display text-[32px] leading-tight font-bold sm:text-[38px]">{t(`athleteToday.greeting.${greeting}`, { name: name ? `, ${name}` : '' })}</h1>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Startkarte: die Einheit des Tages als Bild, ein Knopf. */}
        <div data-testid="today-session" className="lg:col-span-2">
          {plan?.open ? (
            <PhotoCard image={sessionImage(plan.open.session)} className="min-h-[250px] p-4" data-testid="today-start">
              <span className="label-tag">
                {t('look.today.label')}
                {plan.open.time && <span data-testid="today-time">{` · ${t('cal.time.at', { time: plan.open.time })}`}</span>}
                {plan.open.session.plannedDurationMin != null && ` · ${t('athleteToday.session.minutes', { minutes: plan.open.session.plannedDurationMin })}`}
              </span>
              <span className="mt-1 font-display text-[34px] leading-none font-bold">{sessionName(plan.open.session, t)}</span>
              <span className="mt-1 text-[13px] text-[#B9CCC7]">{t(`plan.intent.${plan.open.session.primaryIntent}`)}</span>
              <span className="mt-2">
                <Suspense fallback={null}>
                  <ReviewChip block={block} session={plan.open.session} onImage testId="today-unreviewed" />
                </Suspense>
              </span>
              <Link to="/plan/heute?auto=1" data-testid="today-go" className="mt-3 flex min-h-14 items-center justify-center gap-2 rounded-pill bg-[#7FE5B5] text-[17px] font-semibold text-[#08231A]">
                <Play size={18} aria-hidden fill="currentColor" />
                {t('quickStart.start')}
              </Link>
            </PhotoCard>
          ) : today.workoutToday ? (
            <PhotoCard image={intentImage(null)} className="min-h-[180px] p-4">
              <span className="label-tag">{t('athleteToday.session.title')}</span>
              <span className="mt-1 font-display text-[28px] leading-none font-bold">{today.workoutToday.title || t('athleteToday.session.untitled')}</span>
              {today.workoutToday.durationMin != null && <span className="mt-1 text-[13px] text-[#B9CCC7]">{t('athleteToday.session.minutes', { minutes: today.workoutToday.durationMin })}</span>}
              <Link to="/training" className="mt-3 flex min-h-12 items-center justify-center rounded-pill bg-[#F4FBF8] text-[15px] font-semibold text-[#101A18]">
                {t('athleteToday.session.open')}
              </Link>
            </PhotoCard>
          ) : (
            <PhotoCard image={AREA_IMAGES.training} className="min-h-[200px] p-4" data-testid="today-free">
              <span className="label-tag">{t('athleteToday.session.title')}</span>
              <span className="mt-1 font-display text-[30px] leading-none font-bold">{t('quickStart.freeTitle')}</span>
              <span className="mt-1 text-[13px] text-[#B9CCC7]">{t('quickStart.freeSub')}</span>
              <Link to="/plan/frei/neu" data-testid="today-start-training" className="mt-3 flex min-h-14 items-center justify-center gap-2 rounded-pill bg-[#7FE5B5] text-[17px] font-semibold text-[#08231A]">
                <Play size={18} aria-hidden fill="currentColor" />
                {t('quickStart.start')}
              </Link>
            </PhotoCard>
          )}
          <Suspense fallback={quickFallback('mt-4')}>
            <QuickStarts className="mt-4" />
          </Suspense>
        </div>

        {/* Drei Kennzahlen statt Sätzen (ruhiges Design): Datenlage, Kerntests, Wettkampf. */}
        <div className="grid grid-cols-3 gap-2 lg:col-span-2">
          <div data-testid="today-confidence">
            <Stat value={<span className={confidenceTone(today.confidence.level)}>{t(`performance.level.${today.confidence.level}`)}</span>} label={t('athleteToday.confidenceLabel')} to="/performance" />
          </div>
          <div data-testid="today-coverage">
            <Stat value={today.coverage ? `${today.coverage.measured}/${today.coverage.total}` : '–'} label={t('athleteToday.coverageLabel')} to="/diagnostik" />
          </div>
          <div data-testid="today-event">
            <Stat value={today.event ? t('athleteToday.event.daysShort', { count: today.event.daysLeft }) : <Flag size={22} aria-hidden />} label={today.event ? `${today.event.name || t('athleteToday.event.unnamed')} · ${new Date(`${today.event.on}T12:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' })}` : t('athleteToday.event.set')} to="/profil" />
          </div>
        </div>

        {/* Veränderungen: eine Zeile je Test, der Messfehler als Etikett; antippen erklärt. */}
        <RowGroup
          testId="today-changes"
          className="lg:col-span-2"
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

        <CheckInPanel className="lg:col-span-2" />

        {/* Als Nächstes: verpasst, nächste Einheit, nächster Test, größte Lücke, Woche — als Zeilen. */}
        <RowGroup testId="today-timeline" className="lg:col-span-2" title={t('athleteToday.nextTitle')}>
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
            to={today.nextTest ? `/tests/${today.nextTest.slug}` : '/diagnostik'}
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
    </div>
  )
}
