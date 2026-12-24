import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { clearAccount } from './account'
import { deleteAccount } from '@/lib/supabase/auth'
import { onDeletionRecheck, pendingDeletion, recheckDeletion, resumeAccount, type PendingDeletion } from '@/lib/supabase/accountDeletion'
import { accountExists, noteResumed } from '@/lib/supabase/deletionNote'
import { onSyncPreferenceChange, syncEnabled } from '@/lib/supabase/syncPreference'
import { wipeAccount } from '@/lib/store/wipeDevice'

/** Der Hinweis nach einer abgebrochenen Löschung: was gelöscht ist, was nicht, und die beiden Wege. */
export function DeletionPending() {
  const { t } = useTranslation()
  const [state, setState] = useState<PendingDeletion | null>(null)
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const look = useCallback(() => void pendingDeletion().then(setState), [])
  useEffect(() => {
    look()
    window.addEventListener('online', look)
    const off = onDeletionRecheck(look)
    return () => {
      window.removeEventListener('online', look)
      off()
    }
  }, [look])

  const [syncOn, setSyncOn] = useState(syncEnabled)
  useEffect(() => onSyncPreferenceChange(() => setSyncOn(syncEnabled())), [])

  if (!state) return null

  const remove = async () => {
    if (!asking) return setAsking(true)
    setBusy(true)
    setError(null)
    const outcome = await deleteAccount()
    if (outcome.ok) {
      await wipeAccount(state.user)
      clearAccount()
      window.location.assign('/')
      return
    }
    setBusy(false)
    setAsking(false)
    setError(t(outcome.reason === 'unclear' ? 'auth.deletionPending.unclear' : `auth.deleteFailed.${outcome.reason}`) + (outcome.subscriptionsEnded ? ` ${t('auth.deleteFailed.subscriptionEnded')}` : ''))
    recheckDeletion()
  }

  const resume = async () => {
    setBusy(true)
    setError(null)
    if (await resumeAccount()) {
      if (state.data === 'kept') accountExists(state.user)
      else noteResumed(state.user)
    } else setError(t('auth.deletionPending.resumeFailed'))
    setBusy(false)
  }

  return (
    <div role="alert" data-testid="deletion-pending" className="mb-4 space-y-2 border-l-2 border-warning bg-warning/10 px-3 py-2 text-[13px] leading-relaxed">
      <p className="font-semibold">{t('auth.deletionPending.title')}</p>
      <p>{t(`auth.deletionPending.${state.data}`)}</p>
      {!syncOn && <p>{t('auth.deletionPending.syncOff')}</p>}
      {asking && <p className="font-semibold">{t('auth.deleteConfirmBody')}</p>}
      {error && <p className="text-critical">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" disabled={busy} data-testid="deletion-retry" onClick={() => void remove()}>
          {t(asking ? 'auth.deleteConfirm' : 'auth.deletionPending.retry')}
        </Button>
        {asking ? (
          <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => setAsking(false)}>
            {t('auth.wipeCancel')}
          </Button>
        ) : (
          <Button type="button" size="sm" variant="outline" disabled={busy} data-testid="deletion-resume" onClick={() => void resume()}>
            {t('auth.deletionPending.resume')}
          </Button>
        )}
      </div>
    </div>
  )
}
