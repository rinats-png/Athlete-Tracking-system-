import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Check, ChevronRight, Play } from 'lucide-react'
import type { ReactNode } from 'react'
import { KydonArc, KydonFocus } from '@/components/kydon/KydonFormen'
import { useTheme } from '@/lib/theme'
import { useLocale } from '@/features/shared/useLocale'
import type { WeekStrip } from '@/domain/weekStrip'
import { cn } from '@/lib/utils'
import landscapeLight from '@/assets/foto/landschaft-hell-a.webp'
import landscapeDark from '@/assets/foto/landschaft-dunkel-a.webp'

/**
 * Bausteine von «Heute» nach den Referenzen 63461 (Hell) und 63462 (Dunkel):
 * Landschaftsfoto hinter der Begrüßung, die große Fokuskarte mit
 * geschwungener Kante, der Ring neben drei Messzeilen und die Wochenfläche.
 * Alle Werte kommen vom Aufrufer aus vorhandenen Daten.
 */

/**
 * Landschaft hinter der Begrüßung (R6): Foto statt Zeichnung — Hell alpine
 * Landschaft im Morgenlicht, Dunkel im warmen Gegenlicht, Gipfel jeweils
 * rechts. Das Foto läuft nach unten in den Grund aus (Maske) und liegt unter
 * der Fokuskarte, deren Glas es weichgezeichnet durchscheinen lässt — so geht
 * die Landschaft in die geschwungene Kante über. Ein Schleier links hält die
 * Begrüßung lesbar. Rein dekorativ; je Modus wird nur ein Bild geladen.
 */
export function TodayLandscape() {
  const { resolved } = useTheme()
  return (
    <div aria-hidden className="today-landscape pointer-events-none absolute inset-x-[-20px] top-[-96px] -z-10 overflow-hidden">
      <img src={resolved === 'dark' ? landscapeDark : landscapeLight} alt="" decoding="async" fetchPriority="high" className="size-full object-cover" />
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

/** Ring links, drei schmale Messzeilen rechts. Keine Beschriftung wird
 * abgeschnitten (R6): die Zeilen brechen kontrolliert um und wachsen in der
 * Höhe; lange Wörter trennen bzw. brechen, statt mit «…» zu enden. */
export function TodayRingStack({ ring, rows }: {
  ring: { fraction: number | null; value: string; label: string; to: string; testId: string }
  rows: { icon: ReactNode; value: ReactNode; label: string; to: string; testId: string }[]
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1.04fr)_minmax(0,1fr)] gap-3">
      <Link to={ring.to} data-testid={ring.testId} data-light="green" data-depth="raised" className="k-glass k-shape-leaf grid place-items-center p-3">
        <span className="relative grid aspect-square w-[90%] max-w-[220px] place-items-center">
          <KydonArc fraction={ring.fraction} variant="activity" />
          {ring.fraction == null && <span aria-hidden className="absolute inset-[3%] rounded-full border-[6px] border-[var(--k-track)]" />}
          <span className="text-center">
            <span className="block text-[clamp(28px,8.6vw,36px)] leading-none font-semibold tracking-[-0.03em] tabular-nums text-ink">{ring.value}</span>
            <span className="mt-1 block text-[14px] text-ink-secondary">{ring.label}</span>
          </span>
        </span>
      </Link>
      <div className="grid auto-rows-fr gap-2">
        {rows.map((r, i) => (
          <Link key={r.testId} to={r.to} data-testid={r.testId} className={cn('k-glass k-tile flex min-h-[58px] items-center gap-2.5 px-3 py-2', i === 0 ? 'k-shape-drop' : '')}>
            <span aria-hidden className="shrink-0 text-ink-secondary [&_svg]:size-[20px]">{r.icon}</span>
            <span className="min-w-0 hyphens-auto [overflow-wrap:anywhere]">
              <span className="block text-[17px] leading-tight font-semibold tabular-nums text-ink">{r.value}</span>
              <span className="block text-[12.5px] leading-[1.25] text-ink-secondary">{r.label}</span>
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
