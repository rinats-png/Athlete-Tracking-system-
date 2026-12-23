import { useTranslation } from 'react-i18next'
import { ShieldAlert } from 'lucide-react'
import { SAFETY_KINDS, safetyCautions, type SafetyKind } from '@/domain/exerciseCaution'
import { cn } from '@/lib/utils'

/**
 * Sicherheitshinweis zu einer oder mehreren Übungen (`domain/exerciseCaution`).
 * Reine Anzeige ohne Eingabefeld: KYDON fragt und speichert keine
 * Gesundheitsangabe. Ohne zugeordnete Übung steht nichts da.
 */
export function SafetyNote({ ids, own, testId = 'safety-note', className }: { ids: readonly (string | null | undefined)[]; own?: readonly string[]; testId?: string; className?: string }) {
  const { t } = useTranslation()
  const found = new Set<SafetyKind>(ids.flatMap((id) => safetyCautions(id, own)))
  if (found.size === 0) return null
  return (
    <div data-testid={testId} className={cn('rounded-[14px] bg-[var(--k-tone-note)] px-3 py-2 text-[13px] text-[var(--k-tone-note-ink)]', className)}>
      <p className="mb-1 flex items-center gap-2 font-semibold"><ShieldAlert size={16} aria-hidden className="shrink-0 text-warning" />{t('lib.safetyTitle')}</p>
      <ul className="space-y-1 text-ink-secondary">{SAFETY_KINDS.filter((k) => found.has(k)).map((k) => <li key={k} data-caution={k}>{t(`lib.caution.${k}`)}</li>)}</ul>
      <p className="mt-1 text-[12px] text-ink-muted">{t('lib.safetyRule')}</p>
    </div>
  )
}

/** Kurzschilder an einer Übung in Listen; den vollen Text zeigt `SafetyNote` daneben oder im Detail. */
export function SafetyTags({ id, own, pregnancy = true }: { id: string | null | undefined; own?: readonly string[]; pregnancy?: boolean }) {
  const { t } = useTranslation()
  const kinds = safetyCautions(id, own).filter((k) => pregnancy || k !== 'pregnancy')
  if (!id || kinds.length === 0) return null
  return (
    <span data-testid={`safety-tags-${id}`} className="inline-flex max-w-full flex-wrap gap-1.5 text-[12px]">
      {kinds.map((k) => <span key={k} className="max-w-full hyphens-auto rounded-pill bg-[var(--k-tone-note)] px-2 py-0.5 text-[var(--k-tone-note-ink)]">{t(`lib.cautionShort.${k}`)}</span>)}
    </span>
  )
}
