import { useTranslation } from 'react-i18next'
import { AlertTriangle } from 'lucide-react'
import { withheldReason } from '@/domain/withheldPlans'
import { cn } from '@/lib/utils'

/** Hinweis an einem begonnenen, inzwischen zurückgehaltenen Bibliotheksplan. Er sperrt nichts. */
export function WithheldPlanNote({ planId, className }: { planId: string | null | undefined; className?: string }) {
  const { t } = useTranslation()
  const reason = withheldReason(planId)
  if (!reason) return null
  return (
    <p role="note" data-testid="plan-withheld-note" className={cn('flex gap-2 rounded-xl border border-warning px-3 py-2 text-[13px]', className)}>
      <AlertTriangle size={16} aria-hidden className="mt-0.5 shrink-0 text-warning" />
      <span>{t(`prog.withheld.why.${reason}`)} {t('prog.withheld.running')}</span>
    </p>
  )
}
