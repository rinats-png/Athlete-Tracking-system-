import { useTranslation } from 'react-i18next'
import type { Excluded } from '@/domain/resultCoverage'

/** Eine Zeile je Grund, aus dem Ergebnisse nicht einfliessen; ohne Grund nichts. */
export function ExclusionLines({ excluded, older = 0, reasons = ['noValue', 'incomparable', 'outdated', 'method'] }: { excluded: Excluded; older?: number; reasons?: Exclude<keyof Excluded, 'why'>[] }) {
  const { t } = useTranslation()
  const line = (key: string, testId: string, text: string) => (
    <span key={key} className="block font-sans text-[11px] font-normal text-ink-muted" data-testid={testId}>{text}</span>
  )
  return (
    <>
      {reasons.filter((key) => excluded[key] > 0).flatMap((key) =>
        key === 'incomparable' && excluded.why
          ? Object.entries(excluded.why).map(([kind, count]) => line(`incomparable-${kind}`, 'excluded-incomparable', t('exclusion.incomparableBecause', { count, reason: t(`exclusion.why.${kind}`) })))
          : [line(key, `excluded-${key}`, t(`exclusion.${key}`, { count: excluded[key] }))],
      )}
      {older > 0 && <span className="block font-sans text-[11px] font-normal text-ink-muted" data-testid="excluded-older">{t('exclusion.older', { count: older })}</span>}
    </>
  )
}
