import { useTranslation } from 'react-i18next'
import { axisById, axisLabel } from '@/data/profileAxes'
import type { AxisFocus } from '@/domain/insights'
import { useLocale } from '@/features/shared/useLocale'
import { pick } from '@/i18n/pick'

/** Überschrift der Karte: «Niedrigster Stand» oder «Noch nicht gemessen» (bzw. «gemessen, ohne Wert»). */
export function axisFocusTitle(focus: AxisFocus) {
  if (focus?.kind !== 'unmeasured') return 'overview.potential'
  return focus.axisIds.length > 0 ? 'overview.unmeasuredTitle' : 'performance.dimensions.unvalued'
}

/** Inhalt der Karte: Achse samt Vergleichsgruppe, oder die Achsen ohne Messung bzw. ohne Wert. */
export function AxisFocusText({ focus, size, meaning = false, unrated = 0 }: { focus: AxisFocus; size: string; meaning?: boolean; /** Gemessene Achsen ohne Einstufung: der Grund, wenn nichts dasteht. */ unrated?: number }) {
  const { t } = useTranslation()
  const locale = useLocale()
  if (!focus) return <p className="mt-1.5 text-[13px] text-ink-secondary">{unrated > 0 ? t('overview.unrated', { count: unrated }) : t('overview.potentialNone')}</p>
  // Nie gemessene Achsen stehen vorn; die ohne Wert bekommen ihren eigenen Satz.
  const unvalued = focus.kind === 'unmeasured' ? focus.unvaluedIds : []
  const onlyUnvalued = focus.kind === 'unmeasured' && focus.axisIds.length === 0
  const ids = focus.kind === 'lowest' ? [focus.axis.axisId] : onlyUnvalued ? unvalued : focus.axisIds
  const names = (list: string[]) => list.map((id) => axisLabel(id, t, locale)).join(', ')
  const text = meaning && ids.length === 1 ? axisById(ids[0])?.meaning : null
  return (
    <>
      <p className={`font-display font-semibold hyphens-auto [overflow-wrap:anywhere] ${size}`}>{names(ids)}</p>
      <p className="mt-1.5 text-[13px] text-ink-secondary">
        {focus.kind === 'lowest' ? t('overview.potentialBody', { group: pick(focus.axis.basis?.label, locale) }) : t(onlyUnvalued ? 'overview.potentialUnvalued' : 'overview.potentialUnmeasured')}
      </p>
      {!onlyUnvalued && unvalued.length > 0 && <p className="mt-1 text-[13px] text-ink-secondary">{t('analysis.unvaluedNote', { axes: names(unvalued) })}</p>}
      {text && <p className="mt-1 text-[12px] text-ink-muted">{pick(text, locale)}</p>}
    </>
  )
}
