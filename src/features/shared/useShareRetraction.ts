import { useEffect, useMemo } from 'react'
import { useAppData } from '@/lib/store/AppDataProvider'
import { isSupabaseConfigured } from '@/lib/supabase/client'
import { hasStoredSession } from '@/lib/supabase/session'
import { retractShares, withdrawalsOf } from '@/lib/supabase/shareRetraction'

/**
 * Nach einem Widerruf die Freigabe an den Trainer zurückziehen: sofort, beim
 * nächsten Start, sobald das Netz zurück ist und, blieb etwas offen, wenn die
 * App wieder nach vorn kommt (`lib/supabase/shareRetraction.ts`).
 */
export function useShareRetraction(): void {
  const { mode, store, syncTarget, foreign } = useAppData()
  const withdrawals = useMemo(() => withdrawalsOf(store), [store])
  useEffect(() => {
    if (mode === 'demo' || !isSupabaseConfigured() || !hasStoredSession()) return
    let done = false
    const run = async () => {
      done = await retractShares(syncTarget.read)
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
