import { useEffect, useState } from 'react'
import { parseActiveWorkout, type ActiveWorkout } from '@/domain/activeWorkout'
import { readSyncOwner } from '@/lib/supabase/syncState'

/**
 * Zwischenstand der laufenden Einheit auf diesem Gerät (`domain/activeWorkout.ts`).
 *
 * Eigener Schlüssel ausserhalb des Bestands: kein Abgleich, keine Migration —
 * es ist ein Notizzettel, der beim Speichern oder Verwerfen verschwindet.
 * Jede Änderung meldet sich an alle offenen Bildschirme (gleicher Tab per
 * Ereignis, andere Tabs über `storage`), damit die Leiste «Training läuft»
 * immer stimmt.
 *
 * Er gehört zum Bestand auf dem Gerät. Arbeitet hier ein anderes Konto, hat es
 * seinen eigenen Zettel daneben: sonst führte es die Einheit des ersten weiter,
 * und die vergessene landete im falschen Bestand.
 */
const KEY = 'kydon.workout.active.v1'
const EVENT = 'kydon:active-workout'

let account: string | null = null
/** Das Konto, unter dem dieser Reiter geöffnet wurde (`store/foreignStore.ts`). */
export function workoutsFor(user: string | null): void {
  account = user
}

let person: string | null = null
/** Wer gerade gewählt ist: mit dieser Person beginnt die nächste Einheit. */
export function workoutPerson(id: string): void {
  person = id
}

function keyNow(): string {
  const owner = readSyncOwner()
  return account && owner && owner !== account ? `${KEY}:${account}` : KEY
}

/** Der Bestand von `owner` macht dem von `user` Platz: seine laufende Einheit wartet auf ihn. */
export function handOverActiveWorkout(owner: string, user: string | null): void {
  try {
    const theirs = localStorage.getItem(KEY)
    if (theirs) localStorage.setItem(`${KEY}:${owner}`, theirs)
    const mine = user && localStorage.getItem(`${KEY}:${user}`)
    if (mine) localStorage.setItem(KEY, mine)
    else localStorage.removeItem(KEY)
    if (user) localStorage.removeItem(`${KEY}:${user}`)
  } catch {
    /* Kein Platz: der Zettel bleibt, wo er ist. */
  }
  window.dispatchEvent(new Event(EVENT))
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
    if (w) localStorage.setItem(keyNow(), JSON.stringify({ ...w, athleteId: w.athleteId ?? w.parent?.athleteId ?? person ?? undefined }))
    else localStorage.removeItem(keyNow())
  } catch {
    // Privater Modus oder voller Speicher: die Einheit läuft weiter, übersteht nur kein Neuladen.
  }
  window.dispatchEvent(new Event(EVENT))
}

export function onActiveWorkoutChange(fn: () => void): () => void {
  const storage = (e: StorageEvent) => {
    if (e.key?.startsWith(KEY)) fn()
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
