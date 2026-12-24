import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react'
import { formatDifference } from '@/lib/resultView'
import type { UnitSystem } from '@/lib/format'
import type { AppLocale } from '@/types/domain'

/**
 * Der Abstand zu einer früheren Messung als Etikett auf der dunklen Wertkarte,
 * neutral: Richtung des Pfeils = Richtung des Werts. `reference` nennt, gegen
 * welche Messung gerechnet ist. «Besser/schlechter» sagt nur das Urteil aus
 * `domain/change.ts`, nie diese Zahl. Gerundet wie im Vergleichsblock.
 */
export function ChangePill({ slug, diff, near, locale, reference, units, testId, onDeep = false }: { slug: string; diff: number; near: number; locale: AppLocale; reference: string; units?: UnitSystem; testId?: string; /** Leiser Chip direkt auf der dunklen Wertkarte, ebenfalls neutral. */ onDeep?: boolean }) {
  const Icon = diff > 0 ? ArrowUpRight : diff < 0 ? ArrowDownRight : ArrowRight
  return (
    <span className={`inline-flex flex-wrap items-center gap-x-1 rounded-pill px-3 py-1.5 text-[13px] font-semibold tabular-nums ${onDeep ? 'bg-white/12 text-white' : 'bg-[#EDEFEE] text-[#1F2A24]'}`} data-testid={testId}>
      <Icon size={14} aria-hidden />
      <span>{formatDifference(slug, diff, locale, { near, units })}</span>
      <span className="font-medium">{reference}</span>
    </span>
  )
}
