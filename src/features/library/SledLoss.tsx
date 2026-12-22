import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { NumberField } from '@/components/ui/NumberField'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { sledLoss } from '@/domain/sledLoss'
import { formatNumber } from '@/lib/format'
import type { AppLocale } from '@/types/domain'

/** Rechner zur Schlittenübung (Methode 12). Nichts davon wird gespeichert. */
export function SledLoss() {
  const { t, i18n } = useTranslation()
  const [free, setFree] = useState<number | null>(null)
  const [sled, setSled] = useState<number | null>(null)
  const r = sledLoss(free, sled)
  return (
    <Panel className="mb-4" data-testid="sled-loss">
      <PanelHeader title={t('lib.sled.title')} />
      <div className="space-y-3 px-4 pb-4 text-[14px]">
        <p className="text-ink-secondary">{t('lib.sled.intro')}</p>
        <div className="grid grid-cols-2 gap-3">
          <NumberField label={t('lib.sled.free')} unit="s" value={free} onChange={setFree} min={0} step={0.01} />
          <NumberField label={t('lib.sled.with')} unit="s" value={sled} onChange={setSled} min={0} step={0.01} />
        </div>
        <p role="status" data-testid="sled-result" className="font-semibold">
          {r.state === 'ok' ? t('lib.sled.result', { percent: formatNumber(r.percent, i18n.language as AppLocale, 1) }) : r.state === 'faster' ? t('lib.sled.faster') : ''}
        </p>
        <p className="text-[12px] text-ink-secondary">{t('lib.sled.note')}</p>
      </div>
    </Panel>
  )
}
