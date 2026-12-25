import { Link } from 'react-router-dom'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { updateNow } from '@/lib/pwaUpdate'
import { remindLater, resting } from '@/lib/supabase/remindLater'
import { readSyncState } from '@/lib/supabase/syncState'
import type { SyncAttention } from './useAutoSync'

/**
 * Was der automatische Abgleich nicht allein lösen kann — als schmale Zeile
 * über dem Inhalt: abgelaufene Anmeldung, fremder Bestand, zwei Fassungen
 * desselben Eintrags, zwei laufende Pläne, ein voller Gerätespeicher, oder
 * etwas im Konto, das diese App nicht lesen kann, oder eine App-Fassung, die der
 * Server nicht mehr annimmt. Alles andere (kein Netz, Server kurz weg) holt der
 * Abgleich von selbst nach.
 */
export function SyncAttentionNotice({ attention }: { attention: SyncAttention }) {
  const { t } = useTranslation()
  const [updating, setUpdating] = useState(false)
  const [, setLater] = useState(0)
  if (!attention || (attention === 'conflict' && resting(readSyncState().conflicts))) return null

  const signInAgain = async () => {
    const [{ signOut }, { clearAccount }] = await Promise.all([
      import('@/lib/supabase/auth'),
      import('@/features/auth/account'),
    ])
    // Der Bestand bleibt liegen; nach der Anmeldung gleicht er weiter ab.
    await signOut()
    clearAccount()
    window.location.assign('/')
  }

  return (
    <div
      role="status"
      data-testid="sync-attention"
      data-kind={attention}
      className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[var(--radius-sm)] border border-warning/35 bg-warning/10 px-3 py-2 text-[13px] text-ink-secondary"
    >
      <p className="min-w-0 flex-1">{t(`syncAttention.${attention}`)}</p>
      {attention === 'signedOut' ? (
        <Button type="button" size="sm" variant="outline" onClick={() => void signInAgain()}>
          {t('syncAttention.signIn')}
        </Button>
      ) : attention === 'updateRequired' ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={updating}
          onClick={() => {
            setUpdating(true)
            void updateNow()
          }}
        >
          {t(updating ? 'syncAttention.updating' : 'syncAttention.update')}
        </Button>
      ) : (
        <Link
          to={attention === 'plans' ? '/plan' : '/profil#sync'}
          className="inline-flex min-h-11 items-center font-medium text-accent-text underline underline-offset-2"
        >
          {t(attention === 'plans' ? 'syncAttention.openPlans' : 'syncAttention.open')}
        </Link>
      )}
      {attention === 'conflict' && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          data-testid="sync-later"
          onClick={() => {
            remindLater(readSyncState().conflicts)
            setLater((n) => n + 1)
          }}
        >
          {t('syncAttention.later')}
        </Button>
      )}
    </div>
  )
}
