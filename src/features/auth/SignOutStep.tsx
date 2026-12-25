import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { useAppData } from '@/lib/store/AppDataProvider'
import type { StoredData } from '@/lib/store/localStore'
import { readUnsent } from '@/lib/store/unsent'
import { readActiveWorkout } from '@/lib/activeWorkout'
import { signOut } from '@/lib/supabase/auth'
import { clearAllRunDrafts } from '@/features/tests/runDraft'
import { isSupabaseConfigured } from '@/lib/supabase/client'
import { countPending, syncOnce } from '@/lib/supabase/sync'
import { syncEnabled } from '@/lib/supabase/syncPreference'
import { LIST_OF } from '@/domain/healthConsent'
import { HEALTH_CATEGORIES } from '@/lib/store/schema'
import { clearAccount } from './account'

interface Left {
  /** Einträge, die das Konto noch nicht hat. */
  pending: number
  health: boolean
  copies: boolean
  /** Eine laufende Einheit: sie steht noch in keinem Eintrag. */
  run: boolean
}

/** Was beim Abmelden nur auf diesem Gerät steht. `null`: nichts. */
function leftHere(store: StoredData): Left | null {
  const pending = countPending(store)
  const health = store.athletes.some((a) => HEALTH_CATEGORIES.some((c) => (a.health[LIST_OF[c]] as unknown[]).length > 0))
  const copies = readUnsent().length > 0
  const run = readActiveWorkout() != null
  return pending > 0 || health || copies || run ? { pending, health, copies, run } : null
}

/**
 * Abmelden. Was noch nicht im Konto steht, bleibt hier und wartet auf dieses
 * Konto (`lib/store/place.ts`). Das sagt die App, bevor jemand geht: Auf einem
 * geteilten Gerät weiss sonst niemand, dass er noch einmal hierher muss.
 */
export function SignOutStep() {
  const { t } = useTranslation()
  const { mode, foreign, currentStore, syncTarget } = useAppData()
  const [left, setLeft] = useState<Left | null>(null)
  const [busy, setBusy] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (left) box.current?.focus()
  }, [left])

  const look = () => (mode === 'demo' || foreign ? null : leftHere(currentStore()))
  const go = async () => {
    setBusy(true)
    // Auch die Sitzung beim Dienst beenden, nicht nur die lokale
    // Marke: sonst wäre man beim nächsten Start wieder angemeldet,
    // ohne es gewollt zu haben.
    // Eine begonnene Erfassung bleibt nicht für den Nächsten liegen.
    clearAllRunDrafts()
    await signOut()
    // Der Bestand bleibt liegen, also auch, was der Abgleich über ihn
    // weiss: woher er stammt, was gemeinsam war, was noch zu löschen
    // ist (`syncState.ts`).
    clearAccount()
    // Neu laden statt den Zustand zu drehen: der Ablauf beginnt beim
    // Tor, und das ist ein Programmstart, kein Bildschirmwechsel.
    window.location.assign('/')
  }
  const sync = async () => {
    setBusy(true)
    await syncOnce(syncTarget).catch(() => null)
    setBusy(false)
    setLeft(look())
  }

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={busy}
        onClick={() => {
          const here = look()
          if (here) setLeft(here)
          else void go()
        }}
      >
        {t('auth.signOut')}
      </Button>
      {left && (
        <div ref={box} tabIndex={-1} className="panel w-full space-y-2 border border-line p-3 outline-none" role="alertdialog" aria-labelledby="leave-title" data-testid="sign-out-left" data-pending={left.pending}>
          <p id="leave-title" className="text-[13px] font-semibold">{t('auth.leave.title')}</p>
          {left.pending > 0 && <p className="text-[12px] text-ink-secondary">{t('auth.leave.pending', { count: left.pending })}</p>}
          {left.run && <p className="text-[12px] text-ink-secondary">{t('auth.leave.run')}</p>}
          {left.health && <p className="text-[12px] text-ink-secondary">{t('auth.leave.health')}</p>}
          {left.copies && <p className="text-[12px] text-ink-secondary">{t('auth.leave.copies')}</p>}
          <p className="text-[12px] text-ink-secondary">{t('auth.leave.kept')}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            {left.pending > 0 && syncEnabled() && isSupabaseConfigured() && (
              <Button type="button" size="sm" variant="outline" disabled={busy} data-testid="sign-out-sync" onClick={() => void sync()}>
                {t('auth.leave.sync')}
              </Button>
            )}
            <Button type="button" size="sm" variant="outline" disabled={busy} data-testid="sign-out-go" onClick={() => void go()}>
              {t('auth.leave.go')}
            </Button>
            <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => setLeft(null)}>
              {t('auth.wipeCancel')}
            </Button>
          </div>
        </div>
      )}
    </>
  )
}
