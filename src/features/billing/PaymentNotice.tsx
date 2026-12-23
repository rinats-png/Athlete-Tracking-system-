import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { useBilling } from '@/features/billing/BillingProvider'
import { paymentGraceEnd } from '@/domain/entitlement'
import { openBillingPortal, paymentGraceDays } from '@/lib/billing'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'

/** Eine Zahlung ist gescheitert: sofort sagen, was gilt, und wohin es geht. */
export function PaymentNotice() {
  const { t } = useTranslation()
  const locale = useLocale()
  const billing = useBilling()
  const [error, setError] = useState<string | null>(null)
  const failed = billing.enabled ? billing.state.entitlements.find((e) => e.status === 'past_due') : undefined
  if (!failed) return null
  const until = paymentGraceEnd(failed, paymentGraceDays())

  return (
    <div role="alert" data-testid="payment-failed" className="mb-4 space-y-2 border-l-2 border-warning bg-warning/10 px-3 py-2 text-[13px]">
      <p>
        {t('billing.paymentFailed')}{' '}
        {until && until.getTime() > Date.now() ? t('billing.paymentGraceUntil', { date: formatDate(until.toISOString(), locale) }) : t('billing.paymentPaused')}
      </p>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={async () => {
          setError(null)
          const r = await openBillingPortal()
          if (r.ok) window.location.assign(r.url)
          else setError(t(`billing.${r.reason === 'offline' ? 'offline' : r.reason === 'not_signed_in' ? 'signInFirst' : 'failed'}`))
        }}
      >
        {t('billing.manage')}
      </Button>
      {error && <p className="text-[12px] text-warning">{error}</p>}
    </div>
  )
}
