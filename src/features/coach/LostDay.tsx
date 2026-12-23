import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Panel } from '@/components/ui/Panel'
import { variantFieldsOf } from '@/domain/testVariants'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'
import type { StoredTestDay } from '@/lib/store/localStore'
import type { DraftMeta } from './groupDraft'

/** Der Testtag, auf dem man steht, ist weg: sagen, was offen ist, und den Weg wählen lassen. */
export function LostDay({
  slug,
  deleted,
  open,
  meta,
  others,
  onChoose,
  keepLabel,
  onKeep,
  onDiscard,
}: {
  slug: string
  deleted: boolean
  /** Offene Werte, je Person eine Zeile. */
  open: { id: string; name: string; text: string }[]
  meta: DraftMeta
  others: StoredTestDay[]
  onChoose: (id: string) => void
  keepLabel: string
  onKeep: () => void
  onDiscard?: () => void
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const device = [
    ...(meta.method ? [`${t('protocol.method')}: ${t(`protocol.methods.${meta.method}`)}`] : []),
    ...variantFieldsOf(slug).flatMap((f) => (meta.variant[f.key] == null ? [] : [`${t(`fields.${f.key}`)}: ${t(`variants.${f.key}.${meta.variant[f.key]}`)}`])),
  ].join(' · ')
  const button = 'min-h-11 max-w-full whitespace-normal [overflow-wrap:anywhere]'
  return (
    <Panel className="p-[18px]" data-testid="testday-lost">
      <div role="alert">
        <h2 className="section-title">{t(deleted ? 'group.lostDeleted' : 'group.lostChanged')}</h2>
        {open.length > 0 && <p className="mt-1 text-[13px] leading-snug text-ink-secondary">{t('group.lostHint')}</p>}
      </div>
      {open.length > 0 && (
        <ul className="mt-2 divide-y divide-line text-[15px]">
          {open.map((row) => (
            <li key={row.id} className="flex flex-wrap justify-between gap-x-3 py-1.5">
              <span className="min-w-0 [overflow-wrap:anywhere]">{row.name}</span>
              <span className="readout font-semibold">{row.text}</span>
            </li>
          ))}
        </ul>
      )}
      {device && <p className="mt-2 text-[13px] text-ink-secondary">{device}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {others.map((d, i) => {
          const title = d.title || `${formatDate(`${d.plannedOn}T12:00:00Z`, locale)} (${i + 1})`
          return (
            <Button key={d.id} variant="outline" size="sm" className={button} onClick={() => onChoose(d.id)}>
              {t('group.openElsewhereGo', { day: title })}
            </Button>
          )
        })}
        <Button variant="outline" size="sm" className={button} onClick={onKeep}>
          {keepLabel}
        </Button>
        {onDiscard && (
          <Button variant="ghost" size="sm" className={button} onClick={onDiscard}>
            {t('group.lostDiscard')}
          </Button>
        )}
      </div>
    </Panel>
  )
}
