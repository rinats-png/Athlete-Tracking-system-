import { useEffect, useRef, useState } from 'react'
import { isForgotten } from '@/domain/activeWorkout'
import { readActiveWorkout, onActiveWorkoutChange, useActiveWorkout } from '@/lib/activeWorkout'
import { oneWindow, personShown, useShowsPerson } from '@/lib/personShown'
import { useAppData } from '@/lib/store/AppDataProvider'
import { isWriteLocked } from '@/lib/store/localStore'
import { isBlankPlaceholder } from '@/lib/store/placeholder'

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
  const { mode, foreign, saveWorkout, athletes, syncTarget, activeAthleteId, gone } = useAppData()
  useShowsPerson(useActiveWorkout() ? activeAthleteId : null)
  const save = useRef(saveWorkout)
  save.current = saveWorkout
  const left = useRef(gone.people)
  left.current = gone.people
  const own = mode !== 'demo' && !foreign
  const people = athletes.map((a) => a.id).join('|')
  /** Wen dieses Fenster schon im Bestand hatte. Der leere Platzhalter zählt nicht: seine Kennung kann im Konto einmal jemand anderes getragen haben. */
  const met = useRef(new Set<string>())
  useEffect(() => {
    for (const a of syncTarget.read().athletes) if (!isBlankPlaceholder(a)) met.current.add(a.id)
  }, [people, syncTarget])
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
    const deleted = async (id: string | undefined) => {
      if (!settled || !own || id == null || here(id)) return false
      if (!met.current.has(id) && !left.current.some((p) => p.id === id && !isBlankPlaceholder(p))) return false
      return syncTarget.read().deletions.some((m) => m.area === 'person' && m.id === id && m.gone) && !(await personShown(id))
    }
    const look = async () => {
      const w = readActiveWorkout()
      // Aus einer neueren Fassung: gespeichert würde nichts, beendet wird dann auch nichts.
      if (!w || w.startedAt === stuck || isWriteLocked() || !(isForgotten(w, Date.now()) || (await deleted(w.athleteId)))) return
      const m = await import('./saveForgotten')
      if (!(await oneWindow('kydon-forgotten', () => m.saveForgotten(w, (x, opts) => save.current(x, opts), here)))) stuck = w.startedAt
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
