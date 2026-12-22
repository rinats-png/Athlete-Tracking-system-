import { useTranslation } from 'react-i18next'
import type { ReferenceComparison } from '@/data/references'
import { isModelPercentile, ratingFromBand, ratingFromPercentile } from '@/domain/referenceSelection'
import { percentileLabel } from '@/features/shared/BenchmarkRow'
import { RatingWord } from '@/features/shared/RatingScale'
import { useLocale } from '@/features/shared/useLocale'
import { formatNumber, formatSigned } from '@/lib/format'
import { pick } from '@/i18n/pick'

/** Eine Referenzgruppe mit dem eigenen Ergebnis darin; Modellschätzungen mit ≈. */
export function BenchmarkLine({ comparison }: { comparison: ReferenceComparison }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { entry } = comparison
  // Nur zur Orientierung: Perzentil ja, Stufe nein — samt Protokollhinweis.
  const level = entry.orientationOnly ? null : comparison.percentile != null ? ratingFromPercentile(comparison.percentile) : comparison.band ? ratingFromBand(comparison) : null
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5">
      <span className="min-w-0">
        <span className="label-tag">{t(`result.groups.${entry.cohort}`)}</span>
        <span className="block text-[13px]">{pick(entry.cohortLabel, locale)}</span>
        <span className="block text-[11px] text-ink-muted">
          {t('result.quality', { quality: entry.quality })} · {entry.source.study}
          {isModelPercentile(comparison) && ` · ${t('result.modelPercentile')}`}
        </span>
        {entry.orientationOnly && entry.protocolNote && (
          <span className="block text-[11px] text-ink-secondary" data-testid="orientation-note">
            {t('result.protocolNote', { note: pick(entry.protocolNote, locale) })}
          </span>
        )}
      </span>
      <span className="flex items-center gap-3">
        {comparison.sdFromMean != null && (
          <span className="text-[12px] text-ink-secondary">{t('result.sdFromMean', { sd: formatNumber(comparison.sdFromMean, locale, 1) })}</span>
        )}
        <span className="readout text-[14px]">
          <Standing comparison={comparison} />
        </span>
        <RatingWord level={level} />
      </span>
    </li>
  )
}

/** Wo der Wert in der Gruppe liegt, in einer Angabe: Perzentil (≈ bei Modell), Band oder Abstand. */
export function Standing({ comparison }: { comparison: ReferenceComparison }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { percentile, band, percentFromMedian, percentOfAnchor } = comparison
  if (comparison.entry.orientationOnly) {
    const orientation = comparison.orientationPercentile
    return <>{orientation == null ? '—' : t('rating.orientationPercentile', { percentile: percentileLabel(orientation, locale) })}</>
  }
  if (percentile != null) {
    const text = percentile >= 99.5 ? t('result.percentileTop') : t('result.percentile', { percentile: percentileLabel(percentile, locale) })
    return <>{isModelPercentile(comparison) ? `≈ ${text}` : text}</>
  }
  if (band) return <>{pick(band.label, locale)}</>
  if (percentFromMedian != null) return <>{t('result.percentFromMedian', { percent: formatSigned(percentFromMedian, locale, 0) })}</>
  if (percentOfAnchor != null) return <>{t('result.percentOfAnchor', { percent: formatNumber(percentOfAnchor, locale, 0) })}</>
  return <>—</>
}
