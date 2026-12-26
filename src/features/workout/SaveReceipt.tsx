import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { receiptOf } from '@/domain/receipt'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'
import { readSensitiveMode } from '@/lib/sensitiveConsent'
import { useAppData } from '@/lib/store/AppDataProvider'
import { isSupabaseConfigured } from '@/lib/supabase/client'
import { countPending, onSyncStateChange, readConflicts, readSyncState, syncOnce } from '@/lib/supabase/sync'
import { syncEnabled } from '@/lib/supabase/syncPreference'
import { foreignHere, readSyncOwner } from '@/lib/supabase/syncState'

/** Wo das eben Gespeicherte steht: auf diesem Gerät oder auch bestätigt im Konto. Nur gelesen. */
export function SaveReceipt() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { store, syncTarget } = useAppData()
  const [, setTick] = useState(0)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => onSyncStateChange(() => setTick((n) => n + 1)), [])
  const sync = readSyncState()
  const state = receiptOf({ owner: readSyncOwner(), foreign: foreignHere() != null, syncedAt: sync.lastSyncedAt, halfway: sync.halfway, pending: countPending(store), conflicts: readConflicts().length })
  // Derselbe Lauf wie «Abgleichen» im Profil; hier nur noch einmal angestossen.
  const retry = async () => {
    setBusy(true)
    setFailed(false)
    const ok = await syncOnce(syncTarget).then((r) => r.ok, () => false)
    setBusy(false)
    setFailed(!ok)
    setTick((n) => n + 1)
  }
  // Die Gesundheitsangaben haben ihren eigenen Abgleich: ohne Freigabe zählt die Bestätigung sie nicht mit.
  const text = state === 'confirmed' && readSensitiveMode() !== 'with' ? 'confirmedPartly' : state
  return (
    <div role="status" className="mt-3 text-[13px] text-ink-secondary" data-testid="save-receipt" data-state={state}>
      {t(`workout.receipt.${text}`)}
      {state === 'local' && sync.lastSyncedAt && <> · {t('workout.receipt.last', { date: formatDate(sync.lastSyncedAt, locale) })}</>}
      {state === 'local' && <> · <Link to="/profil" className="text-accent-text underline underline-offset-2">{t('workout.receipt.open')}</Link></>}
      {state === 'local' && failed && <p role="alert" className="mt-1 text-warning">{t('workout.receipt.failed')}</p>}
      {state === 'local' && isSupabaseConfigured() && syncEnabled() && (
        <button type="button" data-testid="save-receipt-retry" disabled={busy} onClick={() => void retry()} className="mt-1 block min-h-11 text-accent-text underline underline-offset-2 disabled:opacity-50">
          {t(failed ? 'workout.receipt.retry' : 'workout.receipt.now')}
        </button>
      )}
    </div>
  )
}
