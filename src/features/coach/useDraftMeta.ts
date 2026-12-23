import { useState } from 'react'
import { peekMeta, readMeta, writeMeta, type DraftMeta } from './groupDraft'

/** Messverfahren und Variante je Station und Tag — dieselben im Testtag, Gruppentest und Kiosk. */
export function useDraftMeta(key: string, peek = false): [DraftMeta, (next: DraftMeta) => void] {
  // Der Zustand trägt die Wahl auch dann, wenn der Sitzungsspeicher fehlt.
  const [chosen, setChosen] = useState<Record<string, DraftMeta>>({})
  const meta = chosen[key] ?? (peek ? peekMeta : readMeta)(key)
  const set = (next: DraftMeta) => {
    writeMeta(key, next)
    setChosen((all) => ({ ...all, [key]: next }))
  }
  return [meta, set]
}
