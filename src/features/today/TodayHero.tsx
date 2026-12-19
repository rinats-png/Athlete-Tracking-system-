import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Check, ChevronRight, Play } from 'lucide-react'
import type { ReactNode } from 'react'
import { KydonArc, KydonFocus } from '@/components/kydon/KydonFormen'
import { useTheme } from '@/lib/theme'
import { useLocale } from '@/features/shared/useLocale'
import type { WeekStrip } from '@/domain/weekStrip'
import { cn } from '@/lib/utils'

/**
 * Bausteine von «Heute» nach den Referenzen 63461 (Hell) und 63462 (Dunkel):
 * Landschaft hinter der Begrüßung, die große Fokuskarte mit geschwungener
 * Kante, der Ring neben drei Messzeilen (≈ 53 : 47) und die Wochenfläche.
 * Alle Werte kommen vom Aufrufer aus vorhandenen Daten.
 */

/**
 * Landschaft hinter der Begrüßung. Es gibt kein freigegebenes lokales
 * Landschaftsfoto (docs/redesign.md, «Bildlücke»); deshalb der vorgesehene
 * Rückfall: ein ruhiger Lichtverlauf mit gezeichneter Bergsilhouette, Gipfel
 * rechts — hell im Morgenlicht, dunkel im warmen Gegenlicht. Rein dekorativ.
 */
export function TodayLandscape() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-[-20px] top-[-96px] -z-10 h-[400px] overflow-hidden">
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMaxYMid slice" className="size-full">
        <defs>
          <linearGradient id="kd-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--k-sky-1)" />
            <stop offset="0.62" stopColor="var(--k-sky-2)" />
            <stop offset="1" stopColor="var(--plane)" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="kd-sun" cx="0.78" cy="0.32" r="0.5">
            <stop offset="0" stopColor="var(--k-sun)" stopOpacity="0.9" />
            <stop offset="1" stopColor="var(--k-sun)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="kd-ridge" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--k-ridge-1)" />
            <stop offset="1" stopColor="var(--k-ridge-2)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="kd-lit" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="var(--k-ridge-lit)" stopOpacity="0" />
            <stop offset="1" stopColor="var(--k-ridge-lit)" stopOpacity="0.85" />
          </linearGradient>
        </defs>
        <rect width="400" height="300" fill="url(#kd-sky)" />
        <rect width="400" height="300" fill="url(#kd-sun)" />
        {/* ferne Kette */}
        <path d="M0 190 L60 168 L104 176 L150 150 L196 166 L238 140 L276 152 L310 118 L352 140 L400 126 V300 H0 Z" fill="url(#kd-ridge)" opacity="0.45" />
        {/* Hauptgipfel rechts, Licht auf der rechten Flanke */}
        <path d="M150 230 L214 176 L246 188 L292 120 L318 82 L338 104 L362 96 L400 140 V300 H150 Z" fill="url(#kd-ridge)" opacity="0.9" />
        <path d="M318 82 L338 104 L362 96 L400 140 V180 L352 150 L336 128 Z" fill="url(#kd-lit)" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-[var(--plane)]" />
    </div>
  )
}

/** Große Fokuskarte: links Etikett, Titel, Angaben; rechts unten die runde Starttaste. */
export function TodayFocus({ chip, title, sub, extra, to, label, testId, goTestId }: {
  chip: ReactNode
  title: string
  sub?: ReactNode
  extra?: ReactNode
  to: string
  label: string
  testId?: string
  goTestId?: string
}) {
  const { resolved } = useTheme()
  return (
    <KydonFocus dark={resolved === 'dark'} className="today-focus">
      <div data-testid={testId} className="relative min-h-[150px] pr-16">
        <span className="inline-flex items-center gap-1.5 rounded-pill border border-glass-border bg-glass-strong px-3 py-1 text-[13px] font-medium text-ink shadow-[inset_0_1px_0_var(--glass-edge)]">{chip}</span>
        <h2 className="mt-3 text-[27px] leading-[1.15] font-semibold tracking-[-0.02em] text-ink">{title}</h2>
        {sub && <p className="mt-1 text-[15px] text-ink-secondary">{sub}</p>}
        {extra}
        <Link
          to={to}
          data-testid={goTestId}
          aria-label={label}
          className="absolute right-[-6px] bottom-[-4px] grid size-[58px] place-items-center rounded-pill bg-surface-raised text-ink shadow-[inset_0_1px_0_var(--glass-edge),var(--elev-2)] focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[var(--focus)]"
        >
          <Play size={22} fill="currentColor" aria-hidden className="translate-x-[1px]" />
        </Link>
      </div>
    </KydonFocus>
  )
}

/** Ring links (≈ 53 %), drei schmale Messzeilen rechts. */
export function TodayRingStack({ ring, rows }: {
  ring: { fraction: number | null; value: string; label: string; to: string; testId: string }
  rows: { icon: ReactNode; value: ReactNode; label: string; to: string; testId: string }[]
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1.13fr)_minmax(0,1fr)] gap-3">
      <Link to={ring.to} data-testid={ring.testId} className="k-glass grid place-items-center p-3">
        <span className="relative grid aspect-square w-[88%] place-items-center">
          <KydonArc fraction={ring.fraction} variant="activity" />
          {ring.fraction == null && <span aria-hidden className="absolute inset-[3%] rounded-full border-[6px] border-[var(--k-track)]" />}
          <span className="text-center">
            <span className="block text-[34px] leading-none font-semibold tracking-[-0.03em] tabular-nums text-ink">{ring.value}</span>
            <span className="mt-1 block text-[14px] text-ink-secondary">{ring.label}</span>
          </span>
        </span>
      </Link>
      <div className="grid gap-2">
        {rows.map((r) => (
          <Link key={r.testId} to={r.to} data-testid={r.testId} className="k-glass flex min-h-[58px] items-center gap-3 rounded-[var(--radius-md)] px-3.5 py-2">
            <span aria-hidden className="text-ink-secondary [&_svg]:size-[22px]">{r.icon}</span>
            <span className="min-w-0">
              <span className="block truncate text-[18px] leading-tight font-semibold tabular-nums text-ink">{r.value}</span>
              <span className="block truncate text-[13px] leading-tight text-ink-secondary">{r.label}</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  )
}

/** Wochenfläche: Titel, x / y Einheiten, ein Kreis je Tag. Antippen öffnet den Wochenrückblick. */
export function TodayWeek({ strip }: { strip: WeekStrip }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const wd = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { weekday: 'short', timeZone: 'UTC' }).replace('.', '')
  return (
    <Link to="/woche" data-testid="today-week-link" className="k-glass block px-4 pt-3.5 pb-4">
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
