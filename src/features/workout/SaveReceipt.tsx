import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { receiptOf } from '@/domain/receipt'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'
import { useAppData } from '@/lib/store/AppDataProvider'
import { countPending, onSyncStateChange, readConflicts, readSyncState } from '@/lib/supabase/sync'
import { foreignHere, readSyncOwner } from '@/lib/supabase/syncState'

/** Wo das eben Gespeicherte steht: auf diesem Gerät oder auch bestätigt im Konto. Nur gelesen. */
export function SaveReceipt() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { store } = useAppData()
  const [, setTick] = useState(0)
  useEffect(() => onSyncStateChange(() => setTick((n) => n + 1)), [])
  const sync = readSyncState()
  const state = receiptOf({ owner: readSyncOwner(), foreign: foreignHere() != null, syncedAt: sync.lastSyncedAt, halfway: sync.halfway, pending: countPending(store), conflicts: readConflicts().length })
  return (
    <p role="status" className="mt-3 text-[13px] text-ink-secondary" data-testid="save-receipt" data-state={state}>
      {t(`workout.receipt.${state}`)}
      {state === 'local' && sync.lastSyncedAt && <> · {t('workout.receipt.last', { date: formatDate(sync.lastSyncedAt, locale) })}</>}
      {state === 'local' && <> · <Link to="/profil" className="text-accent-text underline underline-offset-2">{t('workout.receipt.open')}</Link></>}
    </p>
  )
}
