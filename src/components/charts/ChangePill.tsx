import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react'
import { formatDifference } from '@/lib/resultView'
import type { UnitSystem } from '@/lib/format'
import type { AppLocale } from '@/types/domain'

/**
 * Der Abstand zu einer früheren Messung als Etikett auf der dunklen Wertkarte
 * (`deep`: durchscheinend in Limette, zweizeilig), neutral: Richtung des Pfeils = Richtung des Werts. `reference` nennt, gegen
 * welche Messung gerechnet ist. «Besser/schlechter» sagt nur das Urteil aus
 * `domain/change.ts`, nie diese Zahl. Gerundet wie im Vergleichsblock.
 */
export function ChangePill({ slug, diff, near, locale, reference, units, testId, deep = false }: { /** Leiser Chip auf der dunklen Wertkarte, ebenfalls neutral. */ deep?: boolean; slug: string; diff: number; near: number; locale: AppLocale; reference: string; units?: UnitSystem; testId?: string }) {
  const Icon = diff > 0 ? ArrowUpRight : diff < 0 ? ArrowDownRight : ArrowRight
  // Auf der Wertkarte zweizeilig: so steht das Etikett auch auf dem Telefon neben dem grossen Wert.
  if (deep) return (
    <span className="ml-auto inline-block rounded-[16px] bg-white/10 px-2.5 py-1.5 text-right text-[12px] leading-tight text-[var(--k-deep-soft)] tabular-nums" data-testid={testId}>
      <span className="flex items-center justify-end gap-1 text-[13px] font-bold text-[var(--k-deep-accent)]"><Icon size={14} aria-hidden />{formatDifference(slug, diff, locale, { near, units })}</span>
      <span className="block">{reference}</span>
    </span>
  )
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1 rounded-pill bg-[#EDEFEE] px-3 py-1 text-[13px] font-semibold text-[#1F2A24] tabular-nums" data-testid={testId}>
      <Icon size={14} aria-hidden />
      <span>{formatDifference(slug, diff, locale, { near, units })}</span>
      <span className="font-medium">{reference}</span>
    </span>
  )
}
