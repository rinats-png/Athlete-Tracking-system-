import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { planMode } from '@/domain/planMode'
import { openPlan } from '@/domain/selfMadePlan'
import { loadExtra } from '@/i18n'
import { useAppData } from '@/lib/store/AppDataProvider'
import { isSupabaseConfigured } from '@/lib/supabase/client'
import { hasStoredSession } from '@/lib/supabase/session'
import { CALENDAR_FEED_CHANGED, feedActiveHere } from '@/lib/supabase/calendarFeedState'

/** Ruhe nach einer Änderung, bevor das Abo nachgeführt wird. */
const SETTLE_MS = 15_000

/**
 * Kalender-Abo nachführen, wenn sich der Plan ändert (auch durch den
 * Abgleich von einem anderen Gerät) — nur auf dem Gerät, das das Abo kennt,
 * mit Konto und Netz. Der Kalendertext und das Netz werden erst bei Bedarf
 * nachgeladen; die App-Hülle trägt nur diese Steuerung. Ist der Text gleich,
 * wird nichts übertragen; öfter als einmal je Minute nie.
 */
export function useCalendarFeedRefresh(): void {
  const { t } = useTranslation()
  const { trainingBlocks, mode, foreign } = useAppData()
  const [active, setActive] = useState(feedActiveHere)
  useEffect(() => {
    const bump = () => setActive(feedActiveHere())
    window.addEventListener(CALENDAR_FEED_CHANGED, bump)
    return () => window.removeEventListener(CALENDAR_FEED_CHANGED, bump)
  }, [])
  // Ohne Plan-Schalter zählen nur selbst erstellte Pläne (`domain/selfMadePlan.ts`).
  const block = openPlan(trainingBlocks.find((b) => b.status === 'active') ?? null, planMode(import.meta.env?.VITE_TRAINING_PLAN))

  useEffect(() => {
    if (!active || foreign || mode === 'demo' || !isSupabaseConfigured() || !hasStoredSession()) return
    let alive = true
    let timer: number | null = null
    const run = async () => {
      if (!alive || navigator.onLine === false) return
      try {
        await loadExtra()
        const { refreshCalendarFeed } = await import('@/features/plan/calendarFeedEvents')
        if (!alive) return
        const r = await refreshCalendarFeed(block, t)
        if (alive && r.status === 'wait') timer = window.setTimeout(() => void run(), r.ms + 1_000)
      } catch {
        /* Ein Fehler beim Nachführen darf die App nicht stören; beim nächsten Anlass erneut. */
      }
    }
    timer = window.setTimeout(() => void run(), SETTLE_MS)
    const online = () => {
      if (timer != null) window.clearTimeout(timer)
      timer = window.setTimeout(() => void run(), 2_000)
    }
    window.addEventListener('online', online)
    return () => {
      alive = false
      if (timer != null) window.clearTimeout(timer)
      window.removeEventListener('online', online)
    }
  }, [active, foreign, mode, block, t])
}
