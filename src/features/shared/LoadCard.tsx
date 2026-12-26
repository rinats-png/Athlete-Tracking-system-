import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { formatNumber } from '@/lib/format'
import { useLocale } from './useLocale'

/** Trainingslast der letzten sieben Tage als dunkle Wertkarte (Entwurf 026/054): Zahl und erfasste Tage, kein Urteil. */
export function LoadCard({ load, days, testId, action, className }: { load: number; days: number; testId?: string; action?: ReactNode; className?: string }) {
  const { t } = useTranslation()
  const locale = useLocale()
  return (
    <section className={`deep-card min-w-0 p-5 ${className ?? ''}`} data-testid={testId}>
      <div className="flex items-center gap-2">
        <h2 className="eyebrow min-w-0">{t('v17.load')}</h2>
        {action}
      </div>
      <p className="readout mt-2 text-[clamp(38px,12vw,52px)] leading-none font-bold tracking-[-0.03em]">
        {formatNumber(load, locale, 0)} <span className="text-[22px] font-semibold tracking-normal">AU</span>
      </p>
      <span aria-hidden className="mt-4 block h-1.5 overflow-hidden rounded-pill bg-white/15">
        <span className="block h-full rounded-pill bg-[var(--k-deep-accent)]" style={{ width: `${Math.min(100, (days / 7) * 100)}%` }} />
      </span>
      <p className="mt-2 text-[13px] text-[var(--k-deep-soft)]">{t('v17.loadDays', { count: days })}</p>
    </section>
  )
}
