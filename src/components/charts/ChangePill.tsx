import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react'
import { formatMeasurement, formatNumber } from '@/lib/format'
import type { AppLocale } from '@/types/domain'

/**
 * Der Abstand zur Vormessung als Etikett auf der dunklen Wertkarte, neutral:
 * Richtung des Pfeils = Richtung des Werts. «Besser/schlechter» sagt nur das
 * Urteil aus `domain/change.ts`, nie diese Zahl.
 */
export function ChangePill({ diff, value, unit, locale, testId }: { diff: number; value: number; unit: string; locale: AppLocale; testId?: string }) {
  const amount = Math.abs(diff)
  // Die Differenz in derselben Einheit wie der Wert (5 m Unterschied im Lauf sind keine 500 cm).
  const measured = unit === 'm' && value >= 10 ? { value: formatNumber(amount, locale, 0), unit: 'm' } : formatMeasurement(amount, unit, locale)
  const Icon = diff > 0 ? ArrowUpRight : diff < 0 ? ArrowDownRight : ArrowRight
  return (
    <span className="inline-flex items-center gap-1 rounded-pill bg-[#E3F5DF] px-3 py-1 text-[13px] font-semibold text-[#155A36] tabular-nums" data-testid={testId}>
      <Icon size={14} aria-hidden />
      {diff > 0 ? '+' : diff < 0 ? '−' : '±'}{measured.value}{measured.unit ? ` ${measured.unit}` : ''}
    </span>
  )
}
