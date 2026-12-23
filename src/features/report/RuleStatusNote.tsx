import { useTranslation } from 'react-i18next'
import { reclassification } from '@/domain/meaning'
import type { RatingContext } from '@/domain/referenceSelection'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Gedrucktes überlebt den Bildschirm: gilt die Einordnung von damals nicht
 * mehr, steht das auch im Bericht neben dem Wert.
 */
export function RuleStatusNote({ result, context }: { result: StoredResult; context: RatingContext }) {
  const { t } = useTranslation()
  const status = reclassification(result, context)
  if (!status) return null
  return (
    <span className="block text-[12px] print:text-[11px] text-ink-muted" data-testid={`rule-status-${result.testSlug}`}>
      {t(status === 'withdrawn' ? 'rating.ruleWithdrawn' : 'rating.ruleRecalculated')}
    </span>
  )
}
