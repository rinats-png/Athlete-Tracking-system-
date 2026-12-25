import { useEffect, useState } from 'react'
import { parseActiveWorkout, type ActiveWorkout } from '@/domain/activeWorkout'
import { foreignHere, readSyncOwner, tabAccount } from '@/lib/supabase/syncState'
import { deviceAccount } from '@/lib/deviceAccount'

/**
 * Zwischenstand der laufenden Einheit auf diesem Gerät (`domain/activeWorkout.ts`).
 *
 * Eigener Schlüssel ausserhalb des Bestands: kein Abgleich, keine Migration —
 * es ist ein Notizzettel, der beim Speichern oder Verwerfen verschwindet.
 * Jede Änderung meldet sich an alle offenen Bildschirme (gleicher Tab per
 * Ereignis, andere Tabs über `storage`), damit die Leiste «Training läuft»
 * immer stimmt.
 *
 * Er gehört zum Bestand auf dem Gerät und wechselt mit ihm den Platz
 * (`store/place.ts`). Ein Fenster, dessen Konto hier gerade nicht zu Hause ist,
 * hat seinen eigenen Zettel daneben: sonst führte es die Einheit eines anderen
 * weiter, und die vergessene landete im falschen Bestand.
 */
export const WORKOUT_KEY = 'kydon.workout.active.v1'
const EVENT = 'kydon:active-workout'

let person: string | null = null
/** Wer gerade gewählt ist: mit dieser Person beginnt die nächste Einheit. */
export function workoutPerson(id: string): void {
  person = id
}

function keyNow(): string {
  const account = tabAccount()
  const owner = readSyncOwner()
  const elsewhere = owner != null ? owner !== account : foreignHere() != null
  return account && elsewhere ? `${WORKOUT_KEY}:${account}` : WORKOUT_KEY
}

export function readActiveWorkout(): ActiveWorkout | null {
  try {
    const raw = localStorage.getItem(keyNow())
    return raw ? parseActiveWorkout(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

export function writeActiveWorkout(w: ActiveWorkout | null): void {
  try {
    if (w) localStorage.setItem(keyNow(), JSON.stringify({ ...w, athleteId: w.athleteId ?? w.parent?.athleteId ?? person ?? undefined, user: w.user ?? deviceAccount() ?? undefined }))
    else localStorage.removeItem(keyNow())
  } catch {
    // Privater Modus oder voller Speicher: die Einheit läuft weiter, übersteht nur kein Neuladen.
  }
  window.dispatchEvent(new Event(EVENT))
}

export function onActiveWorkoutChange(fn: () => void): () => void {
  const storage = (e: StorageEvent) => {
    if (e.key?.startsWith(WORKOUT_KEY)) fn()
  }
  window.addEventListener(EVENT, fn)
  window.addEventListener('storage', storage)
  return () => {
    window.removeEventListener(EVENT, fn)
    window.removeEventListener('storage', storage)
  }
}

export function useActiveWorkout(): ActiveWorkout | null {
  const [w, setW] = useState(readActiveWorkout)
  useEffect(() => onActiveWorkoutChange(() => setW(readActiveWorkout())), [])
  return w
}
