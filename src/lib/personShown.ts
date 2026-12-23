import { useEffect } from 'react'

/**
 * Welches Fenster gerade wen zeigt, solange eine Einheit läuft. Jedes hält eine
 * geteilte Sperre auf den Namen seiner Person; der Browser gibt sie frei, sobald das Fenster zu ist. Ein Eintrag
 * im Speicher bliebe nach einem Absturz stehen, und niemand wüsste, ob er noch gilt.
 */
const nameOf = (id: string) => `kydon-person:${id}`

export function useShowsPerson(id: string | null): void {
  useEffect(() => {
    if (id == null || !navigator.locks) return
    let release = () => {}
    const waiting = new AbortController()
    const shown = new Promise<void>((done) => {
      release = done
    })
    navigator.locks.request(nameOf(id), { mode: 'shared', signal: waiting.signal }, () => shown).catch(() => {})
    return () => {
      waiting.abort()
      release()
    }
  }, [id])
}

/** Zeigt sie irgendein Fenster? Lässt es sich nicht feststellen: ja. */
export async function personShown(id: string): Promise<boolean> {
  try {
    const { held } = await navigator.locks.query()
    return !held || held.some((lock) => lock.name === nameOf(id))
  } catch {
    return true
  }
}

/** Nur ein Fenster zugleich. Ohne Sperren im Browser gilt das nicht, gearbeitet wird trotzdem. */
export const oneWindow = <T,>(name: string, work: () => Promise<T>): Promise<T> => (navigator.locks ? (navigator.locks.request(name, work) as Promise<T>) : work())
