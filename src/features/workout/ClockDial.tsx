import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Coffee, Hourglass, Pause, TriangleAlert, Wind, Zap } from 'lucide-react'
import { cn } from '@/lib/utils'
import { LAND_HIDE } from './Stage'

/**
 * Wertkarte der laufenden Uhr: Restanteil als Ring, darin die Restzeit, unten
 * was danach kommt. Reine Anzeige — gerechnet wird in `domain/workoutClock`.
 *
 * Die Lage steht nie nur in der Farbe: jede hat ein eigenes Zeichen, ein Wort
 * und eine eigene Spur (Pause gepunktet, angehalten gestrichelt).
 */
export type DialMode = 'work' | 'warn' | 'rest' | 'prep' | 'cooldown' | 'paused' | 'done'

const ICON = { work: Zap, warn: TriangleAlert, rest: Coffee, prep: Hourglass, cooldown: Wind, paused: Pause, done: Check }
const ARC: Record<DialMode, string> = {
  work: 'var(--k-deep-accent)',
  warn: '#FFD9A0',
  rest: 'var(--k-deep-ink)',
  prep: '#FFD9A0',
  cooldown: 'var(--k-deep-ink)',
  paused: 'var(--k-deep-soft)',
  done: 'var(--k-deep-accent)',
}
/** Spur unter dem Bogen, in Einheiten des Umfangs (100). */
const TRACK: Partial<Record<DialMode, string>> = { rest: '0.1 2.4', cooldown: '0.1 2.4', paused: '2 2' }

export function ClockDial({ mode, fraction, label, time, children, next }: {
  mode: DialMode
  /** Restanteil der laufenden Phase; ohne bekanntes Ganzes null (nur Spur). */
  fraction: number | null
  label: ReactNode
  time: string
  /** Zusätze unter der Zahl (letzte Sekunden, Seite, angehalten). */
  children?: ReactNode
  next: { label: string; value: string | null; testId?: string } | null
}) {
  const { t } = useTranslation()
  const Icon = ICON[mode]
  const p = mode === 'done' ? 1 : fraction == null ? null : Math.min(1, Math.max(0, fraction))
  const long = time.length > 5
  const unit = long ? null : time.startsWith('0:') ? t('stage.unitSec') : t('stage.unitMin')
  return (
    <div className="deep-card kt-dial flex shrink-0 flex-col items-center" data-mode={mode} style={{ background: 'var(--k-sport-hero)' }}>
      <div className="kt-dial-ring relative grid place-items-center">
        <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false" className={cn('absolute inset-0 size-full -rotate-90', LAND_HIDE)}>
          <circle data-track="" cx="50" cy="50" r="46" fill="none" pathLength="100" stroke="rgb(255 255 255 / 0.18)" strokeWidth={mode === 'rest' || mode === 'cooldown' ? 2 : 4.6} strokeDasharray={TRACK[mode]} strokeLinecap="round" />
          {p != null && p > 0 && (
            <circle data-arc="" cx="50" cy="50" r="46" fill="none" pathLength="100" stroke={ARC[mode]} strokeWidth="4.6" strokeLinecap="round"
              strokeDasharray={p >= 1 ? undefined : `${p * 100} 100`} className="transition-[stroke-dasharray] duration-300 ease-linear motion-reduce:transition-none" />
          )}
        </svg>
        <div className="relative flex max-w-[84%] flex-col items-center text-center">
          <p className={cn('flex items-center justify-center gap-1.5 text-[13px] leading-tight font-semibold tracking-[0.08em] uppercase', mode === 'warn' ? 'text-[var(--warning)]' : 'text-ink-secondary')}>
            <Icon size={15} aria-hidden className="shrink-0" />
            <span>{label}</span>
          </p>
          <p className={cn('k-value kt-dial-time mt-1 leading-none whitespace-nowrap tabular-nums', long && 'kt-dial-long', mode === 'paused' && 'text-ink-secondary')} data-testid="clock-time" aria-live="off">{time}</p>
          {unit && <p className={cn('mt-1 text-[13px] text-ink-secondary', LAND_HIDE)}>{unit}</p>}
          {children}
        </div>
      </div>
      {next && (
        <div className={cn('mt-3 flex w-full items-baseline justify-between gap-3 text-[15px] leading-snug', LAND_HIDE)} data-testid={next.testId}>
          <span className="min-w-0 text-ink-secondary">{next.label}</span>
          {next.value && <span className="shrink-0 font-semibold whitespace-nowrap tabular-nums">{next.value}</span>}
        </div>
      )}
    </div>
  )
}
