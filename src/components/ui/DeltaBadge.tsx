import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatDelta } from '@/lib/format'
import type { AppLocale } from '@/types/domain'

/**
 * Veränderung gegenüber der Vormessung.
 *
 * Angezeigt wird die Veränderung der *Leistung*, nicht die der Rohzahl. Der
 * Wert kommt schon gerichtet an (`deltaPercent`, `directedPercent`: positiv
 * heisst besser) — hier wird nichts mehr umgedreht, sonst stünde eine
 * langsamere Zeit grün mit Plus da.
 *
 * Die Richtung trägt zusätzlich ein Icon; Farbe allein darf die Aussage nicht
 * transportieren.
 */
export function DeltaBadge({
  value,
  locale,
  className,
}: {
  value: number | null
  locale: AppLocale
  className?: string
}) {
  if (value == null || !Number.isFinite(value)) {
    return <span className={cn('text-[12px] text-ink-muted', className)}>—</span>
  }

  const unchanged = Math.abs(value) < 0.05
  const improved = value > 0
  const Icon = unchanged ? Minus : improved ? ArrowUpRight : ArrowDownRight

  return (
    <span
      className={cn(
        'readout inline-flex items-center gap-1 text-[12px]',
        unchanged ? 'text-ink-muted' : improved ? 'text-delta-up' : 'text-delta-down',
        className,
      )}
    >
      <Icon size={13} strokeWidth={2.4} aria-hidden />
      {formatDelta(value, locale)}
    </span>
  )
}
