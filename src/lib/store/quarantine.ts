import type { SetAside } from './salvage'

/**
 * Was beim Laden aus dem Bestand genommen wurde, liegt hier — nicht gelöscht.
 *
 * Solange die Ablage nicht gelingt (Speicher voll), darf der Bestand nicht
 * überschrieben werden: `saveData` fragt vorher `flushQuarantine`.
 */
export const QUARANTINE_KEY = 'kydon.quarantine.v1'

export interface Quarantined extends SetAside {
  at: string
}

let pending: SetAside[] = []

export function readQuarantine(): Quarantined[] {
  try {
    const list = JSON.parse(localStorage.getItem(QUARANTINE_KEY) ?? '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

const identity = (e: SetAside) => JSON.stringify([e.athleteId, e.path, e.raw])

export function flushQuarantine(): boolean {
  if (pending.length === 0) return true
  try {
    const list = readQuarantine()
    const known = new Set(list.map(identity))
    for (const entry of pending) {
      if (!known.has(identity(entry))) list.push({ ...entry, at: new Date().toISOString() })
      known.add(identity(entry))
    }
    localStorage.setItem(QUARANTINE_KEY, JSON.stringify(list))
    pending = []
    return true
  } catch {
    return false
  }
}

export function setAsideEntries(entries: SetAside[] | undefined): boolean {
  if (entries?.length) pending = pending.concat(entries)
  return flushQuarantine()
}

/** Ein gelöschter Athlet nimmt auch das Beiseitegelegte mit. */
export function dropQuarantine(athleteId?: string): void {
  pending = athleteId ? pending.filter((e) => e.athleteId !== athleteId) : []
  try {
    const rest = athleteId ? readQuarantine().filter((e) => e.athleteId !== athleteId) : []
    if (rest.length) localStorage.setItem(QUARANTINE_KEY, JSON.stringify(rest))
    else localStorage.removeItem(QUARANTINE_KEY)
  } catch {
    /* Ohne Speicher gibt es nichts zu räumen. */
  }
}

/** Kennungen beiseitegelegter Einträge: ihr Fehlen ist keine Löschung. */
export function quarantinedIds(athleteId: string): Set<string> {
  const ids = new Set<string>()
  const add = (raw: unknown) => {
    if (Array.isArray(raw)) return raw.forEach(add)
    const id = (raw as { id?: unknown } | null)?.id
    if (typeof id === 'string') ids.add(id)
  }
  for (const entry of readQuarantine()) if (entry.athleteId === athleteId) add(entry.raw)
  return ids
}
