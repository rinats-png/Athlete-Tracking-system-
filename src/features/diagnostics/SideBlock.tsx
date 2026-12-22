import { useTranslation } from 'react-i18next'
import { sideDifference } from '@/domain/sideDifference'
import { useLocale } from '@/features/shared/useLocale'
import { formatMeasurement } from '@/lib/format'
import type { StoredResult } from '@/lib/store/localStore'

/** Beide Seiten einer Messung und ob ihr Unterschied mehr ist als Schwankung (`domain/sideDifference.ts`). */
export function SideBlock({ results, result }: { results: StoredResult[]; result: StoredResult }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const side = sideDifference(results, result)
  if (!side) return null
  const time = (value: number) => {
    const { value: text, unit } = formatMeasurement(value, 's', locale)
    return `${text}\u00a0${unit}`
  }
  return (
    <section className="mt-3 border-t border-line pt-3 text-[13px]" data-testid="side-difference" data-verdict={side.verdict} aria-label={t('sides.title')}>
      <h3 className="label-tag">{t('sides.title')}</h3>
      <dl className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1">
        <dt className="text-ink-secondary">{t('sides.left')}</dt>
        <dd className="readout text-right">{time(side.left)}</dd>
        <dt className="text-ink-secondary">{t('sides.right')}</dt>
        <dd className="readout text-right">{time(side.right)}</dd>
      </dl>
      <p className="mt-2 leading-relaxed">
        {t(side.verdict === 'open' && side.past ? 'sides.open_past' : `sides.${side.verdict}`, { difference: time(side.difference), limit: side.limit == null ? '' : time(side.limit), count: side.missing })}
      {side.reversed && ` ${t('sides.reversed')}`}
      </p>
      <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">{t('sides.note')}</p>
    </section>
  )
}
