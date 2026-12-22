import type { StoredData } from './localStore'
import { STORAGE_PREFIX } from './migrateStorage'
import { dropSnapshot, readSnapshot, writeSnapshot } from './backup'

/**
 * Ungesendetes, das auf diesem Gerät gesichert wurde, bevor es dort nicht mehr
 * stünde (`domain/unsent.ts`): beim Wechsel des Bestands, oder weil ein anderes
 * Gerät den Athleten gelöscht hat. Der Inhalt liegt in IndexedDB, hier steht nur,
 * dass es ihn gibt. Er wird nie abgeglichen: als Datei speichern oder
 * verwerfen entscheidet der Mensch, für den er gesichert wurde.
 */
export interface UnsentCopy {
  at: string
  count: number
  /** Konto, das beim Wechsel angemeldet war. */
  user: string
  /** Fingerabdruck des Kontos, zu dem der Bestand gehört (für die Datei). */
  owner: string
  /** Anderswo gelöscht: wer, und der Fingerabdruck des gesicherten Stands — ein zweiter Anlauf legt nichts doppelt ab. */
  deleted?: { id: string; name: string; print: string }
}

const KEY = `${STORAGE_PREFIX}unsent.v1`
const EVENT = 'kydon:unsent'
const slot = (at: string) => `unsent:${at}`

export function readUnsent(user: string | null): UnsentCopy[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]') as UnsentCopy[]
    return Array.isArray(list) ? list.filter((c) => user != null && c.user === user) : []
  } catch {
    return []
  }
}

function writeList(change: (list: UnsentCopy[]) => UnsentCopy[]): boolean {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]') as UnsentCopy[]
    localStorage.setItem(KEY, JSON.stringify(change(Array.isArray(list) ? list : [])))
    window.dispatchEvent(new Event(EVENT))
    return true
  } catch {
    return false
  }
}

/** Erst der Inhalt, dann der Eintrag. `false`: nicht gesichert — dann darf der Bestand nicht geräumt werden. */
export async function keepUnsent(copy: UnsentCopy, data: StoredData): Promise<boolean> {
  return (await writeSnapshot(slot(copy.at), data)) && writeList((list) => [...list, copy])
}

export const unsentData = (at: string): Promise<StoredData | null> => readSnapshot<StoredData>(slot(at))

export async function dropUnsent(at: string): Promise<void> {
  await dropSnapshot(slot(at))
  writeList((list) => list.filter((c) => c.at !== at))
}

export function onUnsentChange(listener: () => void): () => void {
  window.addEventListener(EVENT, listener)
  return () => window.removeEventListener(EVENT, listener)
}
