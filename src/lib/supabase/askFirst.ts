import { setWithReserve, storedUser } from './session'

/**
 * NACH EINER LÖSCHUNG KOMMT NICHTS VON SELBST ZURÜCK (Betreiberentscheid 25.12.2026).
 *
 *   server  Die Daten im Konto sind gelöscht, auf diesem Gerät liegen sie noch. Bis jemand antwortet, lädt es nichts
 *           davon hoch. Gemessen und gespeichert wird hier weiter.
 *   device  Hier wurde «Alle Daten löschen» bestätigt, im Konto kann noch eine Kopie liegen. Bis jemand antwortet, holt
 *           das Gerät nichts davon zurück.
 *
 * Die Frage steht je Konto auf dem Gerät und übersteht Neuladen und Abmelden. Ohne Import von Supabase: Der Start fragt sie ab.
 */
export type AskFirst = 'server' | 'device'
const KEY = 'kydon.sync.askFirst.v1'
const EVENT = 'kydon:ask-first'
const keyOf = (user: string): string => `${KEY}:${user}`

export function askingFirst(user: string | null | undefined = storedUser()?.id): AskFirst | null {
  if (!user) return null
  try {
    const kind = localStorage.getItem(keyOf(user))
    return kind === 'server' || kind === 'device' ? kind : null
  } catch {
    return null
  }
}

/** `false`: kein Platz, die Frage steht nicht. Dann darf auch nichts vergessen werden, was sie noch einmal auslöst. */
export function askFirst(user: string, kind: AskFirst): boolean {
  try {
    setWithReserve(keyOf(user), kind)
  } catch {
    return false
  }
  window.dispatchEvent(new Event(EVENT))
  return true
}

/** Jemand hat geantwortet. */
export function answeredFirst(user: string | null | undefined = storedUser()?.id): void {
  if (!user) return
  try {
    localStorage.removeItem(keyOf(user))
  } catch {
    /* Dann steht sie auch nicht. */
  }
  window.dispatchEvent(new Event(EVENT))
}

/** Auch, wenn ein anderes Fenster fragt oder antwortet. */
export function onAskFirst(listener: () => void): () => void {
  const other = (e: StorageEvent) => {
    if (e.key === null || e.key.startsWith(KEY)) listener()
  }
  window.addEventListener(EVENT, listener)
  window.addEventListener('storage', other)
  return () => {
    window.removeEventListener(EVENT, listener)
    window.removeEventListener('storage', other)
  }
}
