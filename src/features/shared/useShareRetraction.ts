import { useEffect, useMemo } from 'react'
import { useAppData } from '@/lib/store/AppDataProvider'
import { isSupabaseConfigured } from '@/lib/supabase/client'
import { hasStoredSession } from '@/lib/supabase/session'
import { withdrawalsOf } from '@/lib/supabase/retractionQueue'

/**
 * Nach einem Widerruf die Freigabe an den Trainer zurückziehen: sofort, beim
 * nächsten Start, sobald das Netz zurück ist und, blieb etwas offen, wenn die
 * App wieder nach vorn kommt (`lib/supabase/shareRetraction.ts`).
 *
 * Nachgeladen, weil im Startpaket der Platz fehlt (rund 20 KB): beim Start mit
 * Konto, also vor jedem Widerruf, ohne Netz aus dem Vorrat des Service Workers.
 * Kommt es nicht an, bleibt es offen wie ohne Netz und lädt beim nächsten Anlass
 * erneut (`lib/bausteine.ts`).
 */
export function useShareRetraction(): void {
  const { mode, store, syncTarget, foreign } = useAppData()
  const withdrawals = useMemo(() => withdrawalsOf(store), [store])
  useEffect(() => {
    if (mode === 'demo' || !isSupabaseConfigured() || !hasStoredSession()) return
    let done = false
    const run = async () => {
      done = await import('@/lib/supabase/shareRetraction').then((m) => m.retractShares(syncTarget.read)).catch(() => false)
    }
    const visible = () => {
      if (!done && document.visibilityState === 'visible') void run()
    }
    void run()
    window.addEventListener('online', run)
    document.addEventListener('visibilitychange', visible)
    return () => {
      window.removeEventListener('online', run)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [mode, withdrawals, foreign, syncTarget])
}
