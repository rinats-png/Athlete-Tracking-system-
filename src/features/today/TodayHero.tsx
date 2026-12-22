import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Check, ChevronRight, Play } from 'lucide-react'
import type { ReactNode } from 'react'
import { KydonFocus } from '@/components/kydon/KydonFormen'
import { useTheme } from '@/lib/theme'
import { useLocale } from '@/features/shared/useLocale'
import type { WeekStrip } from '@/domain/weekStrip'
import { cn } from '@/lib/utils'

/**
 * Bausteine der Übersicht (Marke 17B): die Bildkarte der nächsten Messung,
 * die Fokuskarte der Trainingseinheit und die Wochenfläche. Alle Werte kommen
 * vom Aufrufer aus vorhandenen Daten.
 */

/**
 * Hauptkarte «Nächste Messung» (Vorschau 17B): dunkles Testbild, Kennung,
 * Titel, Angaben und eine Limetten-Taste mit sichtbarer Beschriftung. Fehlt
 * das Bild (offline, noch nie geladen), trägt die dunkle Fläche allein.
 */
export function MeasureHero({ chip, title, sub, to, go, image, testId, goTestId, titleAs: Title = 'h2' }: {
  chip: ReactNode
  title: string
  sub?: ReactNode
  to: string
  /** Sichtbare Beschriftung der Taste. */
  go: string
  image?: string | null
  testId?: string
  goTestId?: string
  /** `p`, wenn die Karte vor der H1 der Seite steht. */
  titleAs?: 'h2' | 'p'
}) {
  return (
    <div data-testid={testId} className="measure-hero flex min-h-[220px] flex-col items-start justify-between gap-4 p-5 sm:p-6">
      {image && <img src={image} alt="" decoding="async" className="measure-hero__img" />}
      <div className="max-w-[32ch]">
        <p className="eyebrow">{chip}</p>
        <Title className="mt-2 text-[clamp(24px,7.4vw,32px)] leading-[1.12] font-bold tracking-[-0.02em] [overflow-wrap:anywhere] hyphens-auto">{title}</Title>
        {sub && <p className="mt-1.5 text-[15px] text-[#DCE9DF]">{sub}</p>}
      </div>
      <Link
        to={to}
        data-testid={goTestId}
        className="inline-flex min-h-12 max-w-full items-center gap-2.5 rounded-pill bg-[#B8F694] px-5 py-2 text-[15px] leading-tight font-semibold text-[#13261A] focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#B8F694]"
      >
        {go}
        <ArrowRight size={18} aria-hidden className="shrink-0" />
      </Link>
    </div>
  )
}

/** Große Fokuskarte: links Etikett, Titel, Angaben; rechts unten die runde Starttaste. */
export function TodayFocus({ chip, title, sub, extra, to, label, testId, goTestId, titleAs: Title = 'h2' }: {
  chip: ReactNode
  title: string
  sub?: ReactNode
  extra?: ReactNode
  to: string
  label: string
  testId?: string
  goTestId?: string
  /** `p`, wenn die Karte vor der H1 der Seite steht. */
  titleAs?: 'h2' | 'p'
}) {
  const { resolved } = useTheme()
  return (
    <KydonFocus dark={resolved === 'dark'} className="today-focus">
      <div data-testid={testId} className="relative min-h-[150px] pr-16">
        <span className="k-chip inline-flex items-center gap-1.5 rounded-pill px-3 py-1 text-[13px] font-medium text-ink">{chip}</span>
        <Title className="mt-3 text-[clamp(24px,7vw,30px)] leading-[1.12] font-semibold tracking-[-0.02em] [overflow-wrap:anywhere] hyphens-auto text-ink">{title}</Title>
        {sub && <p className="mt-1 text-[15px] text-ink-secondary">{sub}</p>}
        {extra}
        <Link
          to={to}
          data-testid={goTestId}
          aria-label={label}
          className="k-chip absolute right-[-6px] bottom-[-4px] grid size-[58px] place-items-center rounded-pill text-ink shadow-[var(--k-inner),var(--elev-2)] focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[var(--focus)]"
        >
          <Play size={22} fill="currentColor" aria-hidden className="translate-x-[1px]" />
        </Link>
      </div>
    </KydonFocus>
  )
}

/** Wochenfläche: Titel, x / y Einheiten, ein Kreis je Tag. Antippen öffnet den Wochenrückblick. */
export function TodayWeek({ strip }: { strip: WeekStrip }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const wd = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { weekday: 'short', timeZone: 'UTC' }).replace('.', '')
  return (
    <Link to="/woche" data-testid="today-week-link" className="k-glass k-shape-pebble block px-4 pt-3.5 pb-4">
      <span className="flex items-baseline justify-between gap-3">
        <span className="flex items-center gap-1 text-[17px] font-semibold text-ink">
          {t('athleteToday.hero.weekTitle')}
          <ChevronRight size={16} aria-hidden className="text-ink-muted" />
        </span>
        <span className="text-[14px] text-ink-secondary tabular-nums" data-testid="today-week-count">
          {strip.planned != null ? t('athleteToday.hero.weekCount', { done: strip.done, planned: strip.planned }) : t('athleteToday.hero.weekCountNoPlan', { done: strip.done })}
        </span>
      </span>
      <span className="mt-3 grid grid-cols-7 gap-1.5">
        {strip.days.map((d) => {
          const done = d.done > 0
          return (
            <span
              key={d.date}
              data-done={done || undefined}
              data-today={d.isToday || undefined}
              className={cn(
                'flex h-[52px] flex-col items-center justify-center rounded-[var(--radius-sm)] text-[13px]',
                done ? 'bg-[color-mix(in_oklab,var(--k-green)_16%,transparent)] text-ink' : d.isToday ? 'bg-[color-mix(in_oklab,var(--k-signal-note)_18%,transparent)] text-ink' : 'bg-[var(--k-track)] text-ink-secondary',
              )}
            >
              <span className="font-medium">{wd(d.date)}</span>
              {done ? <Check size={14} strokeWidth={2.6} className="mt-0.5 text-[var(--good)]" aria-label={t('athleteToday.hero.weekCountNoPlan', { done: d.done })} /> : d.isToday ? <span aria-hidden className="mt-1 size-1.5 rounded-full bg-[var(--k-signal-note)]" /> : d.planned > 0 ? <span aria-hidden className="mt-1 size-1.5 rounded-full bg-ink-muted/50" /> : <span className="mt-1 h-1.5" />}
            </span>
          )
        })}
      </span>
    </Link>
  )
}
