import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { useAppData } from '@/lib/store/AppDataProvider'
import { isBlankPlaceholder } from '@/lib/store/placeholder'
import { checkStore, claimStore } from '@/lib/supabase/storeClaim'

/**
 * Warum dieser Bestand (noch) nicht übertragen wird.
 *
 * Bestätigen lässt sich nur, wo etwas für den angemeldeten Menschen spricht
 * (domain/storeOwner.ts, mayClaim). Sonst gibt es hier keinen Knopf. Die Namen
 * stehen dabei, damit auf einem geteilten Gerät niemand blind bestätigt.
 */
export function StoreOwnerNotice({ onClaim }: { onClaim?: () => void }) {
  const { t } = useTranslation()
  const { store } = useAppData()
  const [status, setStatus] = useState<Awaited<ReturnType<typeof checkStore>>>(null)

  useEffect(() => {
    let alive = true
    void checkStore(store).then(
      (s) => alive && setStatus(s),
      () => {},
    )
    return () => {
      alive = false
    }
  }, [store])

  if (status == null || status.verdict === 'own') return null
  const people = store.athletes.filter((a) => !isBlankPlaceholder(a))
  const names = [...people.slice(0, 5).map((a) => a.name || t('storeOwner.unnamed')), ...(people.length > 5 ? ['…'] : [])].join(', ') || t('storeOwner.unnamed')

  return (
    <div role="alert" data-testid="store-owner" className="border-l-2 border-warning bg-warning/10 px-3 py-2 text-[12px] leading-relaxed">
      <p className="font-medium">{t('storeOwner.title')}</p>
      <p className="mt-1">{t(`storeOwner.${status.claimable ? 'claimable' : status.verdict}`)}</p>
      <p className="mt-1 break-words">{t('storeOwner.names', { names })}</p>
      {status.claimable && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="mt-2"
          onClick={async () => {
            await claimStore(store)
            setStatus(await checkStore(store))
            onClaim?.()
          }}
        >
          {t('storeOwner.confirm')}
        </Button>
      )}
    </div>
  )
}
