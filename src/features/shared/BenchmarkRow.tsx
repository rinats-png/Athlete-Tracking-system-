import { RuleStatusNote } from '@/features/shared/RuleStatusNote'
import type { RatingContext } from '@/domain/referenceSelection'
import type { StoredResult } from '@/lib/store/localStore'
import { useTranslation } from 'react-i18next'
import { RatingWord } from './RatingScale'
import { useLocale } from './useLocale'
import { ratingFromPercentile } from '@/domain/rating'
import { isModelPercentile } from '@/domain/referenceSelection'
import { formatNumber } from '@/lib/format'
import type { ReferenceComparison } from '@/data/references'
import { readByAi } from '@/data/referencesBase'
import { pick } from '@/i18n/pick'
import { centerLine, DeviationNote, personsText, standingText } from './standing'

export { centerLabel, centerLine, centerText, DeviationNote, personsText, standingText } from './standing'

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
