import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Messwert: Zahl gross, Einheit klein daneben. `giant` nur einmal je Ansicht. */
export function MetricValue({ value, unit, size = 'md', className, testId }: {
  value: ReactNode
  unit?: ReactNode
  size?: 'sm' | 'md' | 'giant'
  className?: string
  testId?: string
}) {
  return (
    <span data-size={size} data-testid={testId} className={cn('k-wert block', className)}>
      {value}
      {unit && <span className="k-wert__unit"> {unit}</span>}
    </span>
  )
}

/** Dunkelgrüne Wertkarte als Fläche; in hell und dunkel gleich. */
export function DeepCard({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('deep-card relative min-w-0 overflow-hidden p-[17px] lg:p-[23px]', className)} {...rest} />
}

/**
 * Wertkarte mit grossem Messwert (Ergebnis, Leistungsprofil): Kennung, Wert mit
 * Einheit, daneben die Änderung als Etikett, darunter ein Satz zur Bedeutung,
 * der Verlauf (`children`) und eine Fussnote. Ob eine Änderung «besser» heisst,
 * entscheidet allein `domain/change.ts`; hier steht nur, was der Aufrufer reicht.
 *
 * `label` weglassen, wenn der Testname schon der Titel der Seite ist.
 */
export function MetricCard({ label, icon, value, unit, change, statement, footnote, children, className, testId }: {
  label?: ReactNode
  icon?: ReactNode
  value: ReactNode
  unit?: ReactNode
  /** Kurz: «+1,5 kg zuletzt». */
  change?: ReactNode
  /** Verständliche Deutung in einem Satz, direkt unter dem Wert. */
  statement?: ReactNode
  footnote?: ReactNode
  children?: ReactNode
  className?: string
  testId?: string
}) {
  return (
    <DeepCard className={className} data-testid={testId}>
      {(label || icon) && (
        <div className="mb-[7px] flex items-start justify-between gap-3">
          {label ? <p className="eyebrow min-w-0">{label}</p> : <span />}
          {icon && <span aria-hidden className="shrink-0 [&_svg]:size-[19px]">{icon}</span>}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <MetricValue value={value} unit={unit} size="giant" />
        {change && <StatusPill tone="ok">{change}</StatusPill>}
      </div>
      {statement && <p className="k-text mt-1.5">{statement}</p>}
      {children && <div className="mt-3">{children}</div>}
      {footnote && <p className="k-small mt-2">{footnote}</p>}
    </DeepCard>
  )
}

const TONES = {
  ok: 'bg-[var(--k-tone-ok)] text-[color:var(--k-tone-ok-ink)]',
  note: 'bg-[var(--k-tone-note)] text-[color:var(--k-tone-note-ink)]',
  stop: 'bg-[var(--k-tone-stop)] text-[color:var(--k-tone-stop-ink)]',
}

/** Etikett für Zustand oder Änderung. Die Farbe steht nie allein: der Text sagt es. */
export function StatusPill({ tone = 'ok', icon, children, className, testId }: { tone?: keyof typeof TONES; icon?: ReactNode; children: ReactNode; className?: string; testId?: string }) {
  return (
    <span data-testid={testId} className={cn('inline-flex max-w-full items-center gap-1.5 rounded-pill px-2.5 py-1.5 text-[11.5px] leading-[1.3] font-[660] forced-colors:border [&_svg]:size-3.5', TONES[tone], className)}>
      {icon}
      {children}
    </span>
  )
}
