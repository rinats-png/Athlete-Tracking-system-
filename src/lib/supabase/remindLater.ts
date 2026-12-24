import { STORAGE_PREFIX } from '@/lib/store/migrateStorage'
import { storedUser } from './session'

/**
 * «Später entscheiden»: Der Hinweis auf Unentschiedenes ruht einen Tag, oder bis eine weitere Person betroffen ist. Es
 * wird dabei nichts entschieden, gesendet oder gelöscht; im Profil steht alles weiter da.
 */
const KEY = `${STORAGE_PREFIX}sync.later.v1`
const DAY_MS = 24 * 60 * 60_000

export function remindLater(people: string[], now = Date.now()): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ until: now + DAY_MS, people, user: storedUser()?.id }))
  } catch {
    /* Ohne Speicher steht der Hinweis beim nächsten Start wieder da. */
  }
}

export function resting(people: string[], now = Date.now()): boolean {
  try {
    const later = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { until?: unknown; people?: unknown; user?: unknown } | null
    // Eine zurückgestellte Uhr darf den Hinweis nicht länger als einen Tag verbergen.
    if (typeof later?.until !== 'number' || later.until <= now || later.until > now + DAY_MS || later.user !== storedUser()?.id) return false
    const known = Array.isArray(later.people) ? later.people : []
    return people.every((id) => known.includes(id))
  } catch {
    return false
  }
}
