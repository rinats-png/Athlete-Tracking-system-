import { useTranslation } from 'react-i18next'
import { reclassification } from '@/domain/reclassification'
import { rateResult, type RatingContext } from '@/domain/rating'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Gedrucktes überlebt den Bildschirm: gilt die Einordnung von damals nicht
 * mehr, steht das auch im Bericht neben dem Wert. Ebenso, wenn zu einem
 * gezeigten Vergleich kein Referenzstand gespeichert ist.
 */
export function RuleStatusNote({ result, context }: { result: StoredResult; context: RatingContext }) {
  const { t } = useTranslation()
  const status = reclassification(result, context)
  const missing = !status && !result.reference && rateResult(result, context).comparison != null
  if (!status && !missing) return null
  return (
    <span className="block text-[12px] print:text-[11px] text-ink-muted" data-testid={`rule-status-${result.testSlug}`}>
      {t(missing ? 'rating.stateMissing' : status === 'withdrawn' ? 'rating.ruleWithdrawn' : 'rating.ruleRecalculated')}
    </span>
  )
}
