import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Bell } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { dropPushOffer, enablePush } from '@/lib/push'
import { useLocale } from '@/features/shared/useLocale'

/**
 * Push endet mit dem Abmelden (`lib/push.ts`). Kommt dasselbe Konto wieder, geht
 * es nicht von selbst an, denn dazwischen kann das Gerät jemand anderem gehört
 * haben. Hier steht das Angebot, bis es beantwortet ist.
 */
export default function PushOffer() {
  const { t } = useTranslation()
  const locale = useLocale()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const enable = async () => {
    setBusy(true)
    setFailed(false)
    const state = await enablePush(locale).catch(() => 'off' as const)
    setBusy(false)
    setFailed(state !== 'on')
  }
  return (
    <div role="status" data-testid="push-offer" className="mb-4 rounded-2xl border border-line bg-surface px-4 py-3 text-[13px]">
      <p className="text-ink-secondary">{t('push.offer')}</p>
      {failed && <p className="mt-1">{t('push.failed')}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void enable()}>
          <Bell size={14} aria-hidden />
          {t('push.enable')}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={dropPushOffer}>
          {t('push.offerLater')}
        </Button>
      </div>
    </div>
  )
}
