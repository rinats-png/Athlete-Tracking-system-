import { useTranslation } from 'react-i18next'
import type { Excluded } from '@/domain/resultCoverage'

/** Eine Zeile je Grund, aus dem Ergebnisse nicht einfliessen; ohne Grund nichts. */
export function ExclusionLines({ excluded, older = 0, reasons = ['noValue', 'incomparable', 'outdated', 'method'] }: { excluded: Excluded; older?: number; reasons?: (keyof Excluded)[] }) {
  const { t } = useTranslation()
  return (
    <>
      {reasons.filter((key) => excluded[key] > 0).map((key) => (
        <span key={key} className="block font-sans text-[12px] print:text-[10px] font-normal text-ink-muted" data-testid={`excluded-${key}`}>{t(`exclusion.${key}`, { count: excluded[key] })}</span>
      ))}
      {older > 0 && <span className="block font-sans text-[12px] print:text-[10px] font-normal text-ink-muted" data-testid="excluded-older">{t('exclusion.older', { count: older })}</span>}
    </>
  )
}
