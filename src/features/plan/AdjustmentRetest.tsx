import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { getTest } from '@/data/testCatalog'
import { goalSignals } from '@/domain/intelligence'
import { formatDate } from '@/lib/format'
import { blockEndDay } from '@/domain/trainingBlock'
import { useLocale } from '@/features/shared/useLocale'
import { pick } from '@/i18n/pick'
import { useAppData } from '@/lib/store/AppDataProvider'
import type { StoredTrainingBlock } from '@/lib/store/localStore'

/** Die Vorschau zeigt bereits im Plan festgelegte Retests. */
export function AdjustmentRetest({ block }: { block: StoredTrainingBlock }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data: { profile, results } } = useAppData()
  const tests = block.retestMetrics.map(getTest).filter((test) => test != null)
  return (
    <div className="mt-3 space-y-1 border-t border-line pt-2 text-sm text-ink-secondary" data-testid="adjust-retest">
      <p className="font-medium text-ink">{t('plan.retest.title')}</p>
      {tests.length > 0 ? (
        <>
          <p>{t('atmosphere.context.adjustmentRetestDate', { date: formatDate(`${blockEndDay(block)}T12:00:00Z`, locale) })}</p>
          <ul>
            {tests.map((test) => {
              const signal = goalSignals(profile, results, { testSlug: test.slug }).signals[0]
              const latest = signal?.latest
              return (
                <li key={test.slug}>
                  <Link to={`/tests/${test.slug}/details`} className="inline-flex min-h-11 items-center text-accent-text underline underline-offset-2">{pick(test.name, locale)}</Link>
                  {latest && <p className="pb-2 text-[13px]">{[
                    t('goalFocus.lastTest', { date: formatDate(latest.performedAt, locale) }),
                    latest.method && t('intelligence.method', { method: latest.method }),
                    latest.protocolVersion && t('protocol.version', { version: latest.protocolVersion }),
                  ].filter(Boolean).join(' · ')}</p>}
                </li>
              )
            })}
          </ul>
        </>
      ) : <p>{t('atmosphere.context.adjustmentNoRetest')}</p>}
    </div>
  )
}
