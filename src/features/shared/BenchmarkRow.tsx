import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { RatingWord } from './RatingScale'
import { useLocale } from './useLocale'
import { ratingFromBand, ratingFromPercentile } from '@/domain/rating'
import { isModelPercentile } from '@/domain/referenceSelection'
import { formatNumber, formatSigned } from '@/lib/format'
import type { ReferenceComparison } from '@/data/references'
import { readByAi } from '@/data/referencesBase'
import type { AppLocale } from '@/i18n/locales'
import { pick } from '@/i18n/pick'

/** Perzentile über 99 werden nicht als «100» gezeigt: das Perzentil ist geklemmt, nicht gemessen. */
export function percentileLabel(percentile: number, locale: AppLocale): string {
  return percentile >= 99.5 ? '>99' : formatNumber(percentile, locale, 0)
}

/** Wo der Wert in der Gruppe liegt, in einer Angabe: Perzentil (≈ bei Modell), Bereich, Band oder Abstand. */
export function standingText(comparison: ReferenceComparison, t: TFunction, locale: AppLocale): string {
  const { percentile, percentileRange: range, band, percentFromMedian, percentFromMean, percentOfAnchor } = comparison
  const rangeText = !range
    ? null
    : range.to == null
      ? t('result.rangeAbove', { percentile: range.from })
      : range.from == null
        ? t('result.rangeBelow', { percentile: range.to })
        : t('result.rangeBetween', { from: range.from, to: range.to })
  if (comparison.entry.orientationOnly) {
    if (rangeText) return t('rating.orientationRange', { range: rangeText })
    const orientation = comparison.orientationPercentile
    return orientation == null ? '—' : t('rating.orientationPercentile', { percentile: percentileLabel(orientation, locale) })
  }
  if (percentile != null) {
    const text = percentile >= 99.5 ? t('result.percentileTop') : t('result.percentile', { percentile: percentileLabel(percentile, locale) })
    return isModelPercentile(comparison) ? `≈ ${text}` : text
  }
  if (rangeText) return rangeText
  if (band) return pick(band.label, locale)
  if (percentFromMedian != null) return t('result.percentFromMedian', { percent: formatSigned(percentFromMedian, locale, 0) })
  if (percentFromMean != null) return t('result.percentFromMean', { percent: formatSigned(percentFromMean, locale, 0) })
  if (percentOfAnchor != null) return t('result.percentOfAnchor', { percent: formatNumber(percentOfAnchor, locale, 0) })
  return '—'
}

/** Eine Referenzgruppe mit dem eigenen Ergebnis darin (Konzept §17, §18). */
export function BenchmarkRow({ comparison }: { comparison: ReferenceComparison }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { entry } = comparison
  // Nur zur Orientierung: Perzentil ja, Stufe nein.
  const level = entry.orientationOnly
    ? null
    : comparison.percentile != null
      ? ratingFromPercentile(comparison.percentile)
      : comparison.band
        ? ratingFromBand(comparison)
        : null
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5">
      <span className="min-w-0 [overflow-wrap:anywhere]">
        <span className="label-tag">{t(`result.groups.${entry.cohort}`)}</span>
        <span className="block text-[13px]">{pick(entry.cohortLabel, locale)}</span>
        <span className="block text-[11px] text-ink-muted">
          {t('result.quality', { quality: entry.quality })} · {entry.source.study}
          {isModelPercentile(comparison) && ` · ${t('result.modelPercentile')}`}
        </span>
        {/* Was die Quelle anders macht, steht immer beim Vergleich, nicht erst im Aufklappteil. */}
        {entry.protocolNote && (
          <span className="block text-[11px] text-ink-secondary" data-testid="orientation-note">
            {t('result.protocolNote', { note: pick(entry.protocolNote, locale) })}
          </span>
        )}
        {readByAi(entry) && <span className="block text-[11px] text-ink-muted" data-testid="read-by-ai">{t('result.readByAi')}</span>}
      </span>
      <span className="flex min-w-0 flex-wrap items-center gap-3">
        {comparison.sdFromMean != null && (
          <span className="text-[12px] text-ink-secondary">{t('result.sdFromMean', { sd: formatNumber(comparison.sdFromMean, locale, 1) })}</span>
        )}
        <span className="readout text-[14px]">{standingText(comparison, t, locale)}</span>
        <RatingWord level={level} />
      </span>
    </li>
  )
}
