import { useEffect, useState } from 'react'
import { parseActiveWorkout, type ActiveWorkout } from '@/domain/activeWorkout'
import { accountHere, handOverKey, keyHere } from '@/lib/supabase/syncState'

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

let person: string | null = null
/** Wer gerade gewählt ist: mit dieser Person beginnt die nächste Einheit. */
export function workoutPerson(id: string): void {
  person = id
}

/** Der Bestand von `owner` macht dem von `user` Platz: seine laufende Einheit wartet auf ihn. */
export function handOverActiveWorkout(owner: string, user: string | null): void {
  handOverKey(KEY, owner, user)
  window.dispatchEvent(new Event(EVENT))
}

/**
 * Der Zettel dieses Kontos. Ein Bestand ohne Besitzer (noch leer) hat nur einen
 * Platz für alle: was dort ein anderes Konto begann, wartet auf dieses
 * (`KEY:<Konto>`), statt hier weiterzulaufen oder gesichert zu werden.
 */
function ownRaw(): string | null {
  const key = keyHere(KEY)
  const me = accountHere()
  const raw = localStorage.getItem(key)
  if (!me) return raw
  const user = raw ? parseActiveWorkout(JSON.parse(raw))?.user : undefined
  if (user && user !== me) {
    localStorage.setItem(`${KEY}:${user}`, raw!)
    localStorage.removeItem(key)
  } else if (raw) return raw
  const waiting = key === KEY ? localStorage.getItem(`${KEY}:${me}`) : null
  if (waiting) {
    localStorage.setItem(KEY, waiting)
    localStorage.removeItem(`${KEY}:${me}`)
  }
  return waiting
}

export function readActiveWorkout(): ActiveWorkout | null {
  try {
    const raw = ownRaw()
    return raw ? parseActiveWorkout(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

export function writeActiveWorkout(w: ActiveWorkout | null): void {
  try {
    if (w) localStorage.setItem(keyHere(KEY), JSON.stringify({ ...w, athleteId: w.athleteId ?? w.parent?.athleteId ?? person ?? undefined, user: w.user ?? accountHere() ?? undefined }))
    else localStorage.removeItem(keyHere(KEY))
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
