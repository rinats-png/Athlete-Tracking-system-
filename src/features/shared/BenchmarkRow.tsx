import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { RatingWord } from './RatingScale'
import { useLocale } from './useLocale'
import { ratingFromBand, ratingFromPercentile } from '@/domain/rating'
import { isModelPercentile } from '@/domain/referenceSelection'
import { formatNumber, formatSigned } from '@/lib/format'
import { formatReferenceValue } from '@/lib/resultView'
import type { ReferenceComparison } from '@/data/references'
import { readByAi } from '@/data/referencesBase'
import type { AppLocale } from '@/i18n/locales'
import { pick } from '@/i18n/pick'
import { protocolDeviationKey } from '@/domain/protocolDeviation'

/** Perzentile über 99 werden nicht als «100» gezeigt: das Perzentil ist geklemmt, nicht gemessen. */
export function percentileLabel(percentile: number, locale: AppLocale): string {
  return percentile >= 99.5 ? '>99' : formatNumber(percentile, locale, 0)
}

/** «Median der Gruppe» oder «Mittel», je nachdem, was die Quelle nennt. */
export const centerLabel = (kind: 'median' | 'mean', t: TFunction): string =>
  kind === 'median' ? t('result.groupMedian') : t('result.groupMean', { group: '' }).trim()

/** Wo der Wert in der Gruppe liegt, in einer Angabe: Perzentil (≈ bei Modell), Bereich, Band oder Abstand. */
export function standingText(comparison: ReferenceComparison, t: TFunction, locale: AppLocale): string {
  const { percentile, percentileRange: range, band, percentFromMedian, percentFromMean, percentOfAnchor, smallSample, quarter, nearCenter } = comparison
  if (smallSample) {
    const text = t('result.smallSample', {
      center: centerLabel(smallSample.kind, t),
      value: centerText(comparison.entry, smallSample.value, t, locale),
      n: comparison.shown?.persons,
    })
    return nearCenter ? `${text} · ${t('result.nearCenter')}` : text
  }
  const distance = nearCenter
    ? t('result.nearCenter')
    : percentFromMedian != null
      ? t('result.percentFromMedian', { percent: formatSigned(percentFromMedian, locale, 0) })
      : percentFromMean != null
        ? t('result.percentFromMean', { percent: formatSigned(percentFromMean, locale, 0) })
        : null
  const rangeText = !range
    ? null
    : range.to == null
      ? t('result.rangeAbove', { percentile: range.from })
      : range.from == null
        ? t('result.rangeBelow', { percentile: range.to })
        : t('result.rangeBetween', { from: range.from, to: range.to })
  if (comparison.entry.orientationOnly) {
    const orientation = comparison.orientationPercentile
    if (quarter != null) {
      const place = t(`result.fieldQuarter.${quarter}`)
      return orientation == null ? place : `${place} · ${t('result.percentile', { percentile: percentileLabel(orientation, locale) })}`
    }
    if (rangeText) return t('rating.orientationRange', { range: rangeText })
    if (orientation == null) return distance == null ? '—' : t('rating.orientationRange', { range: distance })
    return t('rating.orientationPercentile', { percentile: percentileLabel(orientation, locale) })
  }
  if (percentile != null) {
    const text = percentile >= 99.5 ? t('result.percentileTop') : t('result.percentile', { percentile: percentileLabel(percentile, locale) })
    return isModelPercentile(comparison) ? `≈ ${text}` : text
  }
  if (rangeText) return rangeText
  if (band) return pick(band.label, locale)
  if (distance) return distance
  if (percentOfAnchor != null) return t('result.percentOfAnchor', { percent: formatNumber(percentOfAnchor, locale, 0) })
  return '—'
}

/** Mittelpunkt der Gruppe, mit seinem 95-%-Intervall, wo es bekannt ist. */
export function centerText(entry: ReferenceComparison['entry'], value: number, t: TFunction, locale: AppLocale): string {
  const mitte = formatReferenceValue(entry, value, locale)
  if (!entry.medianCi) return mitte
  const [from, to] = entry.medianCi.map((x) => formatReferenceValue(entry, x, locale))
  return t('result.centerRange', { value: mitte, from, to })
}

/** «Median 141 kg (95-%-Bereich 137 bis 145)»: gehört zum Abstand dazu. `null`, wo ein Rang steht oder die kleine Stichprobe ihn schon nennt. */
export function centerLine({ entry, shown, smallSample }: ReferenceComparison, t: TFunction, locale: AppLocale): string | null {
  if (!shown?.center || smallSample || shown.percentiles.length || shown.bands.length) return null
  return `${centerLabel(shown.center.kind, t)} ${centerText(entry, shown.center.value, t, locale)}`
}

/** «n = 120», bei einer belegten Untergrenze «mindestens 120 Personen». */
export const personsText = (entry: ReferenceComparison['entry'], t: TFunction): string =>
  entry.persons != null
    ? t('testInfo.nAtLeast', { n: entry.persons })
    : entry.source.n != null
      ? t('testInfo.n', { n: entry.source.n })
      : t('testInfo.nUnknown')

/** Eine Zeile, welche Einzelheit im Ablauf der Quelle abweicht. Steht sichtbar am Vergleich, nie nur im Aufklappteil. */
export function DeviationNote({ entry }: { entry: ReferenceComparison['entry'] }) {
  const { t } = useTranslation()
  const key = protocolDeviationKey(entry)
  return key && <span className="mt-1 block text-[12px] text-ink" data-testid="protocol-deviation">{t(key)}</span>
}

/** Eine Referenzgruppe mit dem eigenen Ergebnis darin (Konzept §17, §18). */
export function BenchmarkRow({ comparison }: { comparison: ReferenceComparison }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { entry } = comparison
  const center = centerLine(comparison, t, locale)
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
        {center && <span className="block text-[12px] text-ink-secondary">{center}</span>}
        <DeviationNote entry={entry} />
        <span className="block text-[11px] text-ink-muted">
          {t('result.quality', { quality: entry.quality })} · {entry.source.study} · {personsText(entry, t)}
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
