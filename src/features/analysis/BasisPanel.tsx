import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { useLocale } from '@/features/shared/useLocale'
import { basisLine } from '@/features/shared/basisLine'
import { gapLines } from '@/features/shared/gapText'
import type { BasisSummary } from '@/domain/performanceView'

/**
 * Datenlage: zählbare Angaben und je Test die benannten Lücken. Bewusst keine
 * Gesamtzahl und keine Stufe für das ganze Profil.
 */
export function BasisPanel({ basis }: { basis: BasisSummary }) {
  const { t } = useTranslation()
  const locale = useLocale()
  return (
    <Panel data-testid="basis-panel">
      <PanelHeader title={t('basis.title')} />
      <div className="px-4 pb-4">
        <p className="text-[13px]" data-testid="basis-line">{basisLine(t, basis)}</p>
        <ul className="mt-3 space-y-1">
          {basis.tests.flatMap((test) => gapLines(t, locale, test)).map((line) => (
            <li key={line} className="text-[12px] leading-relaxed text-ink-secondary">{line}</li>
          ))}
        </ul>
        <p className="mt-3 text-[11px] text-ink-muted">{t('basis.rules')}</p>
      </div>
    </Panel>
  )
}
