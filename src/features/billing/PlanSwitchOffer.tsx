import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { useBilling } from '@/features/billing/BillingProvider'
import { useLocale } from '@/features/shared/useLocale'
import { applyPlanChange, previewPlanChange, type PlanChangeError, type PlanChangePreview, type SwitchablePlan } from '@/lib/coachStatus'
import { formatDate } from '@/lib/format'

/**
 * Wechsel statt zweitem Abo (M-06).
 *
 * Erscheint auf der Preisseite, wenn der Server die Kasse mit
 * `use_change_plan` ablehnt: es läuft schon ein Abo derselben Art (Plus und
 * jetzt Pro gewählt). Statt eines zweiten Abos dieselbe Vorschau wie beim
 * Trainerwechsel — erst der Betrag von Stripe, dann der Knopf. Liefert Stripe
 * keinen Betrag, gibt es keinen Knopf: nie ein Knopf, der Geld bewegt, ohne
 * dass die Zahl daneben steht.
 */
export function PlanSwitchOffer({
  plan,
  name,
  yearly,
  monthly,
  money,
  onClose,
}: {
  plan: SwitchablePlan
  name: string
  yearly: number | null
  monthly: number | null
  money: (v: number) => string
  onClose: () => void
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const billing = useBilling()
  const [preview, setPreview] = useState<PlanChangePreview | null>(null)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState<PlanChangeError | null>(null)
  const [done, setDone] = useState<'up' | 'down' | null>(null)

  useEffect(() => {
    let live = true
    void previewPlanChange(plan).then((r) => {
      if (!live) return
      setBusy(false)
      if (r.ok) setPreview(r.preview)
      else setError(r.reason)
    })
    return () => {
      live = false
    }
  }, [plan])

  const confirm = async () => {
    if (!preview) return
    setBusy(true)
    const r = await applyPlanChange(plan)
    setBusy(false)
    if (!r.ok) {
      setError(r.reason)
      return
    }
    setDone(preview.direction)
    setPreview(null)
    void billing.refresh()
  }

  const price = preview?.interval === 'monthly' ? monthly : yearly
  const noAmount = preview?.direction === 'up' && preview.amountEur == null

  return (
    <div className="panel space-y-2 border border-line p-3 text-[13px] leading-relaxed" role="alertdialog" data-testid="plan-switch-offer">
      <p>{t('billing.useChangePlan')}</p>
      {preview && !noAmount && (
        <>
          <p data-testid="plan-switch-preview">
            {preview.direction === 'up'
              ? t('coachPlan.previewUp', { tier: name, amount: money(preview.amountEur ?? 0) })
              : t('coachPlan.previewDown', { tier: name, date: preview.effectiveAt ? formatDate(preview.effectiveAt, locale) : '—' })}
          </p>
          {price != null && (
            <p className="text-[12px] text-ink-muted">
              {t('coachPlan.thenYearly', {
                amount: money(price),
                unit: preview.interval === 'monthly' ? t('coachPlan.perMonth') : t('coachPlan.perYear'),
              })}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" disabled={busy} onClick={() => void confirm()} data-testid="plan-switch-confirm">
              {preview.direction === 'up' ? t('coachPlan.confirmUp') : t('coachPlan.confirmDown')}
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={onClose}>
              {t('coachPlan.cancel')}
            </Button>
          </div>
        </>
      )}
      {noAmount && (
        <p role="alert" className="text-[12px] text-warning">
          {t('billing.switchNoAmount')}
        </p>
      )}
      {done && (
        <p role="status" className="rounded-[var(--radius-sm)] border border-good/35 bg-good/10 px-3 py-2">
          {done === 'up' ? t('coachPlan.doneUp') : t('coachPlan.doneDown')}
        </p>
      )}
      {error && (
        <p role="alert" className="text-[12px] text-warning">
          {t(`coachPlan.error.${error}`)}
        </p>
      )}
      <p className="text-[12px] text-ink-muted">{t('coachPlan.rules')}</p>
    </div>
  )
}
