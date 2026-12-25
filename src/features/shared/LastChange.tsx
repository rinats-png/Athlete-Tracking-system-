import { ChartNoAxesCombined } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { formatDifference } from '@/lib/resultView'
import type { UnitSystem } from '@/lib/format'
import type { ChangeJudgement, NoVerdictReason } from '@/domain/change'
import { useLocale } from './useLocale'

/** Kennung der dunklen Wertkarte mit dem Zeichen zum ganzen Verlauf (Entwurf 007/056). */
export function CardHead({ name, to, heading = false }: { name: string; to?: string; /** Die Kennung ist die Überschrift der Karte (Verlauf). */ heading?: boolean }) {
  const { t } = useTranslation()
  const Name = heading ? 'h2' : 'span'
  const Box = heading ? 'div' : 'span'
  return (
    <Box className="flex items-start justify-between gap-3">
      <Name className="eyebrow min-w-0 flex-1 hyphens-auto [overflow-wrap:anywhere]">{name}</Name>
      {to ? (
        <Link to={to} aria-label={t('result.toHistory')} className="-m-3 grid size-11 shrink-0 place-items-center rounded-pill text-white">
          <ChartNoAxesCombined size={20} aria-hidden />
        </Link>
      ) : <ChartNoAxesCombined size={20} aria-hidden className="shrink-0" />}
    </Box>
  )
}

/** «+1,5 kg zuletzt»: der Abstand zur vergleichbaren Messung davor, ohne Urteil (das steht darunter, aus `domain`). */
export function LastPill({ slug, diff, near, units, testId, neutral = false }: { slug: string; diff: number; near: number; units: UnitSystem; testId?: string; /** Ohne Urteil «besser» steht das Etikett grau (Regel 7). */ neutral?: boolean }) {
  const { t } = useTranslation()
  const locale = useLocale()
  return (
    <span className={`ml-auto inline-block rounded-pill px-3 py-1.5 text-[13px] font-bold tabular-nums ${neutral ? 'bg-[#EDEFEE] text-[#1F2A24]' : 'bg-white/10 text-[var(--k-deep-accent)]'}`} data-testid={testId}>
      {/* Entwurf 056: beim Index ohne Einheit, sie steht schon am Wert. */}
      {t('result.pillLast', { amount: formatDifference(slug, diff, locale, { near, units }).replace(/\s+Index$/, '') })}
    </span>
  )
}

export interface VerdictInput {
  verdict: ChangeJudgement | null
  reason: NoVerdictReason | 'first' | null
}

/**
 * «Was sagt der Unterschied?» — Satzwahl aus dem Urteil der Fachlogik; hier
 * wird nichts beurteilt. Gerät, Versuche und derselbe Tag nennen ihren Grund.
 */
export function verdictSentence(t: ReturnType<typeof useTranslation>['t'], { verdict, reason }: VerdictInput, against: string): string {
  if (verdict === 'better' || verdict === 'worse' || verdict === 'within_noise') return t(`performance.trend.${verdict}`, { against })
  if (reason === 'equipment' || reason === 'attempts' || reason === 'same_day') return t(`development.unknown.${reason}`)
  return t('result.needMore')
}
