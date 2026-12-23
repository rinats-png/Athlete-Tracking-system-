import { useTranslation } from 'react-i18next'
import { outdatedMetric } from '@/domain/metricContract'
import type { StoredResult } from '@/lib/store/localStore'

/** Sagt, warum eine Achse trotz alter Zirkelmessung ohne Wert ist. */
export function OutdatedNote({ results }: { results: StoredResult[] }) {
  const { t } = useTranslation()
  if (!results.some((r) => r.metrics.fatigue_index_percent != null && outdatedMetric(r, 'fatigue_index_percent'))) return null
  return (
    <p className="mt-2 text-[12px] text-ink-muted" data-testid="outdated-note">
      {t('result.outdatedNote')}
    </p>
  )
}
