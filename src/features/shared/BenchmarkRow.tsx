import { RuleStatusNote } from '@/features/shared/RuleStatusNote'
import type { RatingContext } from '@/domain/referenceSelection'
import type { StoredResult } from '@/lib/store/localStore'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { RatingWord } from './RatingScale'
import { useLocale } from './useLocale'
import { ratingFromPercentile } from '@/domain/rating'
import { isModelPercentile } from '@/domain/referenceSelection'
import { formatNumber, formatSigned } from '@/lib/format'
import { formatReferenceValue } from '@/lib/resultView'
import type { ReferenceComparison } from '@/data/references'
import { readByAi } from '@/data/referencesBase'
import type { AppLocale } from '@/i18n/locales'
import { pick } from '@/i18n/pick'
import { attemptsDiffer, protocolAssumed, protocolDeviationKey } from '@/domain/protocolDeviation'
import { shownRank } from '@/domain/rankDisplay'
import { isModelled, isSimulated } from '@/domain/referenceClass'

/** «Median der Gruppe» oder «Mittel», je nachdem, was die Quelle nennt. */
export const centerLabel = (kind: 'median' | 'mean', t: TFunction): string =>
  kind === 'median' ? t('result.groupMedian') : t('result.groupMean', { group: '' }).trim()

/** Wo der Wert in der Gruppe liegt, in einer Angabe: Viertel, belegter Bereich, Band oder Abstand. */
export function standingText(comparison: ReferenceComparison, t: TFunction, locale: AppLocale): string {
  const { band, percentFromMedian, percentFromMean, percentOfAnchor, smallSample, nearCenter } = comparison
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
  // Nie ein einzelner Rang: nur Marken der Quelle und die Bereiche dazwischen.
  const { range, quarters } = shownRank(comparison)
  const place = !range
    ? null
    : range.to == null
      ? t('result.rangeAbove', { percentile: range.from })
      : range.from == null
        ? t('result.rangeBelow', { percentile: range.to })
        : t('result.rangeBetween', { from: range.from, to: range.to })
  if (quarters.length) {
    const words = quarters.length === 2
      ? t(`result.quarterEdge.${quarters[0]}`, { persons: comparison.shown!.persons })
      : t(`result.fieldQuarter.${quarters[0]}`)
    // Bis 199 Personen ist das Viertel selbst der belegte Bereich.
    return comparison.shown?.tier === 'quartiles' || quarters.length === 2 ? words : `${words} · ${place}`
  }
  if (comparison.entry.orientationOnly) {
    const text = place ?? distance
    return text == null ? '—' : t(isModelled(comparison.entry) ? 'result.modelledRange' : 'rating.orientationRange', { range: text })
  }
  if (place) return place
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

/** Was jeder Vergleich offen sagen muss: Art der Werte, abweichender oder angenommener Ablauf, zugeordnetes Leistungsniveau, andere Zahl an Versuchen. Nie nur im Aufklappteil. */
export function DeviationNote({ entry }: { entry: ReferenceComparison['entry'] }) {
  const { t } = useTranslation()
  const key = protocolDeviationKey(entry)
  const attempts = attemptsDiffer(entry)
  const levels = entry.requires?.performanceLevels
  const kind = isSimulated(entry) ? 'simulated' : isModelled(entry) ? 'modelled' : null
  return (
    <>
      {kind && <span className="mt-1 block text-[12px] text-ink" data-testid="reference-class" data-class={kind}>{t(`evaluation.class.${kind}`)}</span>}
      {key && <span className="mt-1 block text-[12px] text-ink" data-testid="protocol-deviation">{t(key)}{protocolAssumed(entry) && ` ${t('evaluation.deviationAssumed')}`}</span>}
      {levels && <span className="mt-1 block text-[12px] text-ink" data-testid="level-assigned">{t('evaluation.levelAssigned', { levels: levels.map((l) => t(`profile.level.${l}`)).join(' / ') })}</span>}
      {attempts && <span className="mt-1 block text-[12px] text-ink" data-testid="attempts-deviation">{t('evaluation.attempts', attempts)}</span>}
    </>
  )
}

/**
 * Eine Referenzgruppe mit dem eigenen Ergebnis darin (Konzept §17, §18).
 *
 * `rated` ist Pflicht, damit keine Stelle den Hinweis auf den Referenzstand
 * vergisst: das eingeordnete Ergebnis, oder `null`, wenn er schon danebensteht.
 */
export function BenchmarkRow({ comparison, rated }: { comparison: ReferenceComparison; rated: { result: StoredResult; context: RatingContext } | null }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { entry } = comparison
  const center = centerLine(comparison, t, locale)
  // Nur zur Orientierung: Platz ja, Stufe nein. Ein Band der Quelle ist keine Stufe.
  const level = entry.orientationOnly ? null : ratingFromPercentile(comparison.percentile)
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5">
      <span className="min-w-0 [overflow-wrap:anywhere]">
        <span className="label-tag">{t(`result.groups.${entry.cohort}`)}</span>
        <span className="block text-[13px]">{pick(entry.cohortLabel, locale)}</span>
        {center && <span className="block text-[12px] text-ink-secondary">{center}</span>}
        <DeviationNote entry={entry} />
        <span className="block text-[12px] text-ink-muted">
          {t('result.quality', { quality: entry.quality })} · {entry.source.study} · {personsText(entry, t)}
          {isModelPercentile(comparison) && ` · ${t('result.modelPercentile')}`}
        </span>
        {/* Was die Quelle anders macht, steht immer beim Vergleich, nicht erst im Aufklappteil. */}
        {entry.protocolNote && (
          <span className="block text-[12px] text-ink-secondary" data-testid="orientation-note">
            {t('result.protocolNote', { note: pick(entry.protocolNote, locale) })}
          </span>
        )}
        {readByAi(entry) && <span className="block text-[12px] text-ink-muted" data-testid="read-by-ai">{t('result.readByAi')}</span>}
        {rated && <RuleStatusNote result={rated.result} context={rated.context} />}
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
