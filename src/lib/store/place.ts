import { PARKED, clearingOpen } from './backup'
import { readRaw } from './localStore'
import { STORAGE_PREFIX } from './migrateStorage'
import { occupant } from '@/lib/supabase/syncState'
import { storedUser } from '@/lib/supabase/session'

/**
 * Jedes Konto hat auf diesem Gerät seinen eigenen Platz.
 *
 * Im Gerätespeicher liegt immer der Bestand dessen, der hier arbeitet. Meldet
 * sich ein anderes Konto an, kommt der vorige mit allem, was zu ihm gehört, auf
 * den Platz seines Kontos (`parkedStore.ts`), und der des neuen rückt nach.
 *
 * DER FEHLER, DEN DAS BEHEBT: der Bestand blieb nach dem Abmelden offen liegen.
 * Das nächste Konto las die Messwerte des ersten, bis es einen eigenen begann,
 * und das erste fand seine danach nur noch als Datei zum Einspielen.
 *
 * Gewechselt wird, bevor die App den Bestand zum ersten Mal liest (`App.tsx`),
 * und erst, wenn wirklich jemand anderes kommt: Wer sich abmeldet und wieder
 * anmeldet, findet alles, wie es war, auch ohne IndexedDB.
 */

/** Steht mit der Kennung am Ende da, solange für dieses Konto etwas wartet. */
export const PARKED_KEY = `${STORAGE_PREFIX}parked.v1`
/** Und unter diesem Namen liegt es in IndexedDB. */
export const parkedSlot = (user: string): string => PARKED + user
/** Ein Wechsel ist begonnen und vielleicht nicht zu Ende. */
export const MOVING_KEY = `${STORAGE_PREFIX}moving.v1`

/** Die Kennung am Ende eines Schlüssels: der Eintrag gehört diesem Konto, nicht dem Bestand. */
export const accountOf = (key: string): string | undefined => /:([\da-f]{8}-[\da-f-]{27})$/i.exec(key)?.[1]

/** Erst sammeln, dann ändern: beim Entfernen verschiebt sich `localStorage.key(i)`. */
export const allKeys = (): string[] => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? '')

/** Ob vor dem ersten Lesen des Bestands etwas umzuräumen ist, oder es sein könnte. */
export function placeDue(): boolean {
  try {
    if (localStorage.getItem(MOVING_KEY) != null) return true
    const user = storedUser()?.id
    if (!user) return false
    const here = occupant()
    if (here != null) return here !== user
    // Nach einer Räumung des Gerätespeichers weiss nur noch IndexedDB, für wen etwas da ist.
    return localStorage.getItem(`${PARKED_KEY}:${user}`) != null || (readRaw() == null && !clearingOpen())
  } catch {
    return false
  }
}

/** Wartet auf diesem Gerät etwas für andere Konten? */
export function parkedForOthers(user: string): boolean {
  try {
    return allKeys().some((key) => key.startsWith(`${PARKED_KEY}:`) && accountOf(key) !== user)
  } catch {
    return false
  }
}
