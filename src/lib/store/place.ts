import { PARKED, clearingOpen } from './backup'
import { readRaw } from './localStore'
import { STORAGE_PREFIX } from './migrateStorage'
import { WORKOUT_KEY } from '@/lib/activeWorkout'
import { MOVING_KEY, isUnowned, newUnowned, noteUnownedAs, occupant } from '@/lib/supabase/syncState'
import { hasStoredSession, sessionLost, setWithReserve, storedUser } from '@/lib/supabase/session'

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

/** Die Kennung am Ende eines Schlüssels: der Eintrag gehört diesem Konto, nicht dem Bestand. */
export const accountOf = (key: string): string | undefined => /:([\da-f]{8}-[\da-f-]{27})$/i.exec(key)?.[1]

/** Erst sammeln, dann ändern: beim Entfernen verschiebt sich `localStorage.key(i)`. */
export const allKeys = (): string[] => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? '')

/** Wer zu welchem Bestand ohne Konto schon geantwortet hat; gilt bis zur nächsten Anmeldung. */
const ASKED_KEY = `${STORAGE_PREFIX}unowned.v1`
export function wasAsked(user: string, id: string): boolean {
  try {
    const asked = JSON.parse(localStorage.getItem(ASKED_KEY) ?? 'null') as { user?: unknown; ids?: unknown } | null
    return asked?.user === user && Array.isArray(asked.ids) && asked.ids.includes(id)
  } catch {
    return false
  }
}
export function noteAsked(user: string, id: string): void {
  try {
    const asked = JSON.parse(localStorage.getItem(ASKED_KEY) ?? 'null') as { user?: unknown; ids?: string[] } | null
    setWithReserve(ASKED_KEY, JSON.stringify({ user, ids: [...(asked?.user === user ? (asked.ids ?? []) : []), id] }))
  } catch {
    /* Dann fragt der nächste Start noch einmal. */
  }
}

/**
 * Vor dem Tor, bei jedem Start ohne Anmeldung: Liegt hier ein Bestand, der kein
 * Konto nennt, weiss niemand, ob er dem gehört, der sich gleich anmeldet.
 *
 * DER FEHLER, DEN DAS BEHEBT: Die bis Dezember 2026 ausgelieferte Fassung
 * vermerkte keinen Besitzer. Wer sich dort abgemeldet hatte, dessen Bestand
 * bekam nach der Aktualisierung das nächste Konto, zu sehen und ins eigene
 * Konto. Wer über die Aktualisierung hinweg angemeldet bleibt, wird nicht
 * gefragt: Seinen Bestand hat er vor sich.
 *
 * `account`: Steht das Gerätekonto noch? Die Sitzung allein sagt es nicht. Wer
 * sich dort ohne Netz abmeldete, dessen abgelaufene Sitzung blieb liegen.
 */
export function noteUnowned(account: boolean): void {
  try {
    if (account && (hasStoredSession() || sessionLost())) return
    // Eine neue Anmeldung fragt neu: So lässt sich eine falsche Antwort berichtigen.
    localStorage.removeItem(ASKED_KEY)
    if (occupant() == null && localStorage.getItem(MOVING_KEY) == null && !clearingOpen() && (readRaw() != null || localStorage.getItem(WORKOUT_KEY) != null)) noteUnownedAs(newUnowned())
  } catch {
    /* Ohne Speicher liegt hier auch kein Bestand. */
  }
}

/** Ob vor dem ersten Lesen des Bestands etwas umzuräumen ist, oder es sein könnte. */
export function placeDue(): boolean {
  try {
    if (localStorage.getItem(MOVING_KEY) != null) return true
    const user = storedUser()?.id
    if (!user) return false
    const here = occupant()
    const open = allKeys().some((key) => key.startsWith(`${PARKED_KEY}:`) && isUnowned(accountOf(key)) && !wasAsked(user, accountOf(key)!))
    if (open || here != null) return open || here !== user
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
