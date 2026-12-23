import { useEffect, useRef } from 'react'
import { isForgotten } from '@/domain/activeWorkout'
import { readActiveWorkout, onActiveWorkoutChange } from '@/lib/activeWorkout'
import { useAppData } from '@/lib/store/AppDataProvider'

/**
 * Vergessene Einheit (docs/training-starten.md, A8/F3): liegt die laufende
 * Einheit seit drei Stunden ohne Aktivität, wird sie mit der bis zur letzten
 * Aktivität erfassten Zeit gesichert und beendet (`domain/forgottenWorkout.ts`).
 *
 * Geprüft beim Öffnen der App, bei Rückkehr in den Vordergrund, bei jeder
 * Änderung der Einheit und einmal je Minute. Das Sichern selbst wird erst
 * nachgeladen, wenn es nötig ist (Startpaket).
 */
export function useForgottenWorkout(): void {
  const data = useAppData()
  const app = useRef(data)
  app.current = data
  useEffect(() => {
    let busy = false
    const check = () => {
      const w = readActiveWorkout()
      if (busy || !w || !isForgotten(w, Date.now())) return
      busy = true
      void import('./saveForgotten')
        .then((m) => m.saveForgotten(w, (x, opts) => app.current.saveWorkout(x, opts), { app: app.current }))
        .finally(() => {
          busy = false
        })
    }
    check()
    const id = setInterval(check, 60_000)
    const visible = () => {
      if (document.visibilityState === 'visible') check()
    }
    document.addEventListener('visibilitychange', visible)
    const off = onActiveWorkoutChange(check)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', visible)
      off()
    }
  }, [])
}
