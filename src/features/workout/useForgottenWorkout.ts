import { useEffect, useRef, useState } from 'react'
import { isForgotten, type ActiveWorkout } from '@/domain/activeWorkout'
import { readActiveWorkout, onActiveWorkoutChange, useActiveWorkout } from '@/lib/activeWorkout'
import { onceAcrossWindows, personShown, useShowsPerson } from '@/lib/personShown'
import { useAppData } from '@/lib/store/AppDataProvider'
import { isWriteLocked } from '@/lib/store/localStore'

const DELETED_WAIT_MS = 3_000

/**
 * Vergessene Einheit (docs/training-starten.md, A8/F3): liegt die laufende
 * Einheit seit drei Stunden ohne Aktivität, wird sie mit der bis zur letzten
 * Aktivität erfassten Zeit gesichert und beendet (`domain/forgottenWorkout.ts`).
 *
 * Geprüft beim Öffnen der App, bei Rückkehr in den Vordergrund, bei jeder
 * Änderung der Einheit und einmal je Minute. Das Sichern selbst wird erst
 * nachgeladen, wenn es nötig ist (Startpaket).
 *
 * Ebenso, wenn die Person gelöscht wurde, mit der sie begonnen hat, und kein
 * Fenster sie mehr zeigt: dann bliebe sie sonst bei jemand anderem stehen. Was
 * sie enthält, liegt danach als Sicherung da.
 *
 * Dass die Person im Bestand fehlt, genügt dafür NICHT: sie kommt vielleicht
 * eben erst an, das Gerät war frisch und weiss noch nicht, für wen begonnen
 * wurde, oder der Bestand lässt sich gerade nicht lesen. Es braucht ihre
 * Löschmarke. Im Zweifel bleibt die Einheit liegen.
 */
export function useForgottenWorkout(): void {
  const data = useAppData()
  const { mode, foreign, athletes, syncTarget, activeAthleteId } = data
  useShowsPerson(useActiveWorkout() ? activeAthleteId : null)
  const app = useRef(data)
  app.current = data
  const own = mode !== 'demo' && !foreign
  const people = athletes.map((a) => a.id).join('|')
  // Nicht gleich beim Start: die Zweitschrift bringt vielleicht noch einen neueren Bestand.
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    setSettled(false)
    const id = setTimeout(() => setSettled(true), DELETED_WAIT_MS)
    return () => clearTimeout(id)
  }, [people, foreign, mode])
  useEffect(() => {
    let busy = false
    /** Die Sicherung liess sich nicht schreiben: nicht jede Minute von neuem versuchen und melden. */
    let stuck: number | null = null
    const here = (id: string | undefined) => id == null || syncTarget.read().athletes.some((a) => a.id === id)
    const deleted = async ({ athleteId: id, undecided }: ActiveWorkout) => {
      // Offen, wem sie gehört: die Kennung des Platzhalters kann im Konto einmal jemand anderes getragen haben.
      if (!settled || !own || undecided || id == null || here(id)) return false
      return syncTarget.read().deletions.some((m) => m.area === 'person' && m.id === id && m.gone) && !(await personShown(id))
    }
    const look = async () => {
      const w = readActiveWorkout()
      // Aus einer neueren Fassung: gespeichert würde nichts, beendet wird dann auch nichts.
      if (!w || w.startedAt === stuck || isWriteLocked() ) return
      const gone = await deleted(w)
      if (!gone && !isForgotten(w, Date.now())) return
      const m = await import('./saveForgotten')
      if (!(await onceAcrossWindows(`kydon-forgotten:${w.startedAt}`, () => m.saveForgotten(w, (x, opts) => app.current.saveWorkout(x, opts), { app: app.current, here, deleted: gone })))) stuck = w.startedAt
    }
    const check = () => {
      if (busy) return
      busy = true
      void look()
        .catch(() => {})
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
    // Die Änderung kann mitten im Schreiben des Bestands gemeldet werden: erst danach nachsehen.
    const off = onActiveWorkoutChange(() => queueMicrotask(check))
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', visible)
      off()
    }
  }, [settled, own, syncTarget])
}
