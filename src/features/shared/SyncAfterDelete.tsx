import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { noteResumed } from '@/lib/supabase/deletionNote'
import { storedUser } from '@/lib/supabase/session'
import { setSyncEnabled } from '@/lib/supabase/syncPreference'
import { forgetSharedState } from '@/lib/supabase/syncState'

/**
 * Den Abgleich nach einer begonnenen Löschung einschalten: erst sagen, was passiert. Ein Baustein für jeden Weg,
 * der ihn einschaltet (Profil, Team-Beitritt).
 */
export function SyncAfterDelete({ onDone, onCancel }: { onDone?: () => void; onCancel?: () => void }) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  return (
    <div role="alertdialog" data-testid="sync-after-delete" className="space-y-2 border-l-2 border-warning bg-warning/10 px-3 py-2">
      <p>{t('auth.syncAfterDelete.warning')}</p>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          data-testid="sync-after-delete-confirm"
          onClick={() => {
            setBusy(true)
            // Ohne gemeinsamen Stand hält der Abgleich nichts auf dem Gerät für anderswo gelöscht.
            forgetSharedState()
            const user = storedUser()?.id
            if (user) noteResumed(user)
            setSyncEnabled(true)
            onDone?.()
          }}
        >
          {t('auth.syncAfterDelete.confirm')}
        </Button>
        {onCancel && (
          <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
            {t('auth.wipeCancel')}
          </Button>
        )}
      </div>
    </div>
  )
}
