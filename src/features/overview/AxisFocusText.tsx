import { useTranslation } from 'react-i18next'
import { axisById, axisLabel } from '@/data/profileAxes'
import type { AxisFocus } from '@/domain/insights'
import { useLocale } from '@/features/shared/useLocale'
import { pick } from '@/i18n/pick'

/** Überschrift der Karte: «Niedrigster Stand» oder «Noch nicht gemessen». */
export function axisFocusTitle(focus: AxisFocus) {
  return focus?.kind === 'unmeasured' ? 'overview.unmeasuredTitle' : 'overview.potential'
}

/** Inhalt der Karte: Achse samt Vergleichsgruppe, oder die ungemessenen Achsen. */
export function AxisFocusText({ focus, size, meaning = false, unrated = 0 }: { focus: AxisFocus; size: string; meaning?: boolean; /** Gemessene Achsen ohne Einstufung: der Grund, wenn nichts dasteht. */ unrated?: number }) {
  const { t } = useTranslation()
  const locale = useLocale()
  if (!focus) return <p className="mt-1.5 text-[13px] text-ink-secondary">{unrated > 0 ? t('overview.unrated', { count: unrated }) : t('overview.potentialNone')}</p>
  const ids = focus.kind === 'lowest' ? [focus.axis.axisId] : focus.axisIds
  const text = meaning && ids.length === 1 ? axisById(ids[0])?.meaning : null
  return (
    <>
      <p className={`font-display font-semibold hyphens-auto [overflow-wrap:anywhere] ${size}`}>{ids.map((id) => axisLabel(id, t, locale)).join(', ')}</p>
      <p className="mt-1.5 text-[13px] text-ink-secondary">
        {focus.kind === 'lowest' ? t('overview.potentialBody', { group: pick(focus.axis.basis?.label, locale) }) : t('overview.potentialUnmeasured')}
      </p>
      {text && <p className="mt-1 text-[12px] text-ink-muted">{pick(text, locale)}</p>}
    </>
  )
}
