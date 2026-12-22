import { useTranslation } from 'react-i18next'
import { personalComparison } from '@/domain/personalComparison'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate, formatNumber, formatSigned } from '@/lib/format'
import { formatResultValue } from '@/lib/resultView'
import type { StoredResult } from '@/lib/store/localStore'

const CERTAINTY = {
  better: 'result.realChange',
  worse: 'result.realChange',
  within_noise: 'result.noiseWithin',
  unknown_error: 'result.errorUnknown',
} as const

/**
 * Erste Messung, Bestwert und Entwicklung aus eigenen, gleich gemessenen
 * Werten. Steht bei jedem Test; ohne Norm ist er die ganze Auswertung.
 */
export function PersonalComparisonBlock({ results, result, noNorm, previousId, className }: { results: StoredResult[]; result: StoredResult; noNorm: boolean; /** Steht die Veränderung zu dieser Messung schon daneben, wird sie nicht wiederholt. */ previousId?: string; className?: string }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const own = personalComparison(results, result)
  if (!own) return null
  const dated = (r: StoredResult) => `${formatResultValue(r, locale)} · ${formatDate(r.performedAt, locale)}`
  const since = own.first.id === previousId ? null : own.sinceFirst

  return (
    <div className={className} data-testid="own-comparison">
      <span className="label-tag">{t('ownCompare.title')}</span>
      <dl className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 text-[13px]">
        <dt className="text-ink-secondary">{t('ownCompare.best')}</dt>
        <dd className="readout text-right" data-testid="own-best">
          {own.isBest ? t('ownCompare.isBest') : dated(own.best)}
        </dd>
        {!own.isBest && own.percentOfBest != null && (
          <>
            <dt className="text-ink-secondary">{t('ownCompare.ofBest')}</dt>
            <dd className="readout text-right" data-testid="own-percent">{formatNumber(own.percentOfBest, locale, 1)} %</dd>
          </>
        )}
        <dt className="text-ink-secondary">{t('ownCompare.first')}</dt>
        <dd className="readout text-right">{dated(own.first)}</dd>
        {since?.changePercent != null && (
          <>
            <dt className="text-ink-secondary">{t('ownCompare.sinceFirst')}</dt>
            <dd className="text-right" data-testid="own-since" data-verdict={since.verdict}>
              <span className="readout">{formatSigned(since.changePercent, locale, 1)} %</span>
              <span className="block text-[11px] text-ink-muted">{t(CERTAINTY[since.verdict])}</span>
            </dd>
          </>
        )}
        <dt className="text-ink-secondary">{t('ownCompare.count')}</dt>
        <dd className="readout text-right">{own.count}</dd>
      </dl>
      {noNorm && <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">{t('ownCompare.noNorm')}</p>}
    </div>
  )
}
