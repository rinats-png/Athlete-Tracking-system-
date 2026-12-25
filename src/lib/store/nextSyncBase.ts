import { fingerprint } from '@/domain/fingerprint'
import { packAthletes } from '@/domain/dayPack'

const BASE_KEY = 'kydon.sync.base.v1'
export const NEXT_KEY = 'kydon.sync.next.v1'

/**
 * Bestand und gemeinsamer Stand liegen unter zwei Schlüsseln, und zwischen zwei Schreibvorgängen kann die Seite
 * schliessen. Darum steht der neue gemeinsame Stand zuerst hier, mit dem Fingerabdruck des Bestands, zu dem er gehört.
 * Gültig wird er erst, wenn genau dieser Bestand gespeichert ist: Das belegt der Bestand selbst, nicht dieser Vermerk.
 */
const markOf = (d: { athletes: unknown; deletions?: unknown }) => fingerprint(JSON.stringify([packAthletes(d.athletes), d.deletions ?? []]))
export function announceSyncBase(base: unknown, store: { athletes: unknown; deletions?: unknown }): void {
  try {
    localStorage.setItem(NEXT_KEY, JSON.stringify({ of: markOf(store), base }))
  } catch {
    dropAnnounced()
  }
}
export function dropAnnounced(): void {
  try {
    localStorage.removeItem(NEXT_KEY)
  } catch {
    /* Ohne Speicher gibt es nichts zu entfernen. */
  }
}
/** Beim Start, VOR der ersten Eingabe und vor jeder Migration: `raw` ist der Bestand, wie er gespeichert ist. */
export function settleSyncBase(raw: string | null): void {
  try {
    const next = localStorage.getItem(NEXT_KEY)
    if (!next) return
    const { of, base } = JSON.parse(next) as { of: string; base: unknown }
    if (raw && markOf(JSON.parse(raw) as { athletes: unknown }) === of) localStorage.setItem(BASE_KEY, JSON.stringify(base))
  } catch {
    /* Unlesbar oder kein Platz: dann gilt der bisherige Stand. */
  }
  dropAnnounced()
}
