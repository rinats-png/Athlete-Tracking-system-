import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { useAppData } from '@/lib/store/AppDataProvider'
import { isBlankPlaceholder } from '@/lib/store/placeholder'
import { checkStore, claimStore } from '@/lib/supabase/storeClaim'
import type { StoreVerdict } from '@/domain/storeOwner'

/**
 * Warum dieser Bestand (noch) nicht übertragen wird.
 *
 * Bestätigen lässt sich nur ein Bestand, über den nichts bekannt ist. Gehört
 * er nachweislich zu einem anderen Konto, gibt es hier keinen Knopf. Die Namen
 * stehen dabei, damit auf einem geteilten Gerät niemand blind bestätigt.
 */
export function StoreOwnerNotice() {
  const { t } = useTranslation()
  const { store } = useAppData()
  const [verdict, setVerdict] = useState<StoreVerdict | null>(null)

  useEffect(() => {
    let alive = true
    void checkStore(store).then(
      (s) => alive && setVerdict(s?.verdict ?? null),
      () => {},
    )
    return () => {
      alive = false
    }
  }, [store])

  if (verdict == null || verdict === 'own') return null
  const people = store.athletes.filter((a) => !isBlankPlaceholder(a))
  const names = [...people.slice(0, 5).map((a) => a.name || t('storeOwner.unnamed')), ...(people.length > 5 ? ['…'] : [])].join(', ') || t('storeOwner.unnamed')

  return (
    <div role="alert" data-testid="store-owner" className="border-l-2 border-warning bg-warning/10 px-3 py-2 text-[12px] leading-relaxed">
      <p className="font-medium">{t('storeOwner.title')}</p>
      <p className="mt-1">{t(`storeOwner.${verdict}`)}</p>
      <p className="mt-1 break-words">{t('storeOwner.names', { names })}</p>
      {verdict === 'unknown' && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="mt-2"
          onClick={async () => {
            await claimStore(store)
            setVerdict((await checkStore(store))?.verdict ?? null)
          }}
        >
          {t('storeOwner.confirm')}
        </Button>
      )}
    </div>
  )
}
