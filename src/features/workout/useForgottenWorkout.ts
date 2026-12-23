import { useEffect, useRef, useState } from 'react'
import { isForgotten } from '@/domain/activeWorkout'
import { readActiveWorkout, onActiveWorkoutChange } from '@/lib/activeWorkout'
import { useAppData } from '@/lib/store/AppDataProvider'

const ORPHAN_WAIT_MS = 3_000

/**
 * Vergessene Einheit (docs/training-starten.md, A8/F3): liegt die laufende
 * Einheit seit drei Stunden ohne Aktivität, wird sie mit der bis zur letzten
 * Aktivität erfassten Zeit gesichert und beendet (`domain/forgottenWorkout.ts`).
 *
 * Geprüft beim Öffnen der App, bei Rückkehr in den Vordergrund, bei jeder
 * Änderung der Einheit und einmal je Minute. Das Sichern selbst wird erst
 * nachgeladen, wenn es nötig ist (Startpaket).
 *
 * Ebenso, wenn es die Person nicht mehr gibt, mit der sie begonnen hat, und
 * dieser Reiter sie nicht mehr zeigt: dann bliebe sie sonst bei jemand anderem
 * stehen. Was sie enthält, liegt danach als Sicherung da.
 *
 * Ob es sie gibt, sagt auch der Bestand selbst: kommt sie eben erst an, gehört
 * ihr die Einheit schon, bevor sie auf dem Bildschirm steht.
 */
export function useForgottenWorkout(): void {
  const { mode, foreign, saveWorkout, athletes, syncTarget } = useAppData()
  const save = useRef(saveWorkout)
  save.current = saveWorkout
  const known = useRef<ReadonlySet<string> | null>(null)
  known.current = mode === 'demo' || foreign ? null : new Set(athletes.map((a) => a.id))
  const people = athletes.map((a) => a.id).join('|')
  // Nicht gleich beim Start: die Zweitschrift bringt vielleicht noch einen neueren Bestand.
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    setSettled(false)
    const id = setTimeout(() => setSettled(true), ORPHAN_WAIT_MS)
    return () => clearTimeout(id)
  }, [people, foreign, mode])
  useEffect(() => {
    let busy = false
    const orphan = (id: string | undefined) => settled && id != null && known.current?.has(id) === false && !syncTarget.read().athletes.some((a) => a.id === id)
    const check = () => {
      const w = readActiveWorkout()
      if (busy || !w || !(isForgotten(w, Date.now()) || orphan(w.athleteId))) return
      busy = true
      void import('./saveForgotten')
        .then((m) => m.saveForgotten(w, (x, opts) => save.current(x, opts)))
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
  }, [settled, syncTarget])
}
