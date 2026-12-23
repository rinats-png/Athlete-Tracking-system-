import { useEffect } from 'react'

/**
 * Welches Fenster gerade wen zeigt, solange eine Einheit läuft. Jedes hält eine
 * geteilte Sperre auf den Namen seiner Person; der Browser gibt sie frei, sobald
 * das Fenster zu ist. Ein Eintrag im Speicher bliebe nach einem Absturz stehen,
 * und niemand wüsste, ob er noch gilt.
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

const DONE_MS = 60_000

/**
 * Nur ein Fenster, und nur einmal. Dass ein anderes schon fertig ist, lässt sich am
 * Gerätespeicher nicht sicher ablesen: seine Änderungen kommen in den übrigen
 * Fenstern erst einen Augenblick später an. Wer fertig ist (`true`), behält darum
 * noch eine Weile eine zweite Sperre. Ohne Sperren im Browser gilt das alles nicht,
 * gearbeitet wird trotzdem.
 */
export async function onceAcrossWindows(name: string, work: () => Promise<boolean>): Promise<boolean> {
  if (!navigator.locks) return work()
  const done = `${name}:done`
  return navigator.locks.request(name, async () => {
    const { held } = await navigator.locks.query()
    if (held?.some((lock) => lock.name === done)) return true
    const ok = await work()
    if (ok) {
      await new Promise<void>((got) => {
        void navigator.locks.request(done, () => {
          got()
          return new Promise((over) => setTimeout(over, DONE_MS))
        })
      })
    }
    return ok
  })
}
