import { entered, entriesIn, withEntered } from '@/domain/unsent'
import { printOf, readSyncState } from '@/lib/supabase/syncState'
import type { StoredData } from './localStore'
import type { RefusedFor } from './foreignStore'
import { keepUnsent, readUnsent, unsentData } from './unsent'

/**
 * Sichern, was mit einem fremden Bestand auf dem Gerät zu tun hat
 * (`foreignStore.ts`): abgewiesene Eingaben und den Bestand selbst. Ebenso, was
 * jemand für eine Person einträgt, die es hier nicht mehr gibt
 * (`domain/goneAthletes.ts`). Nachgeladen, sobald es so weit sein könnte.
 */

/** Welche Sicherung dieser Reiter führt — auch nach dem Neuladen dieselbe. */
const OPEN_KEY = 'kydon.unsent.open'
const openCopy = (at?: string): string | null => {
  try {
    if (at) sessionStorage.setItem(OPEN_KEY, at)
    return sessionStorage.getItem(OPEN_KEY)
  } catch {
    return null
  }
}

/** Eine Sicherung je Reiter, sie wächst mit. */
let kept: { at: string; data: StoredData; saved: boolean } | null = null

/** Die Eingabe für `user` sichern. `blocked`: es war keine, nur gelöscht oder umgestellt. */
export async function keepEntered(user: string | null, owner: string | null, before: StoredData, next: StoredData, reason: RefusedFor): Promise<'kept' | 'lost' | 'blocked'> {
  const kind = reason === 'gone' ? 'gone' : 'entered'
  const more = entered(before, next, user === owner)
  if (!more) return 'blocked'
  const listed = (at: string) => readUnsent(user).some((c) => c.at === at && c.kind === kind)
  if (!kept) {
    const at = openCopy()
    const earlier = at && listed(at) ? await unsentData(at) : null
    if (at && earlier) kept = { at, data: earlier, saved: true }
  }
  // Inzwischen verworfen: dann beginnt eine neue.
  const open = kept && (!kept.saved || listed(kept.at)) ? kept : null
  const data = open ? withEntered(open.data, more) : more
  const at = open?.at ?? new Date().toISOString()
  const pool = user === owner ? readSyncState().pool : null
  const saved = user != null && (await keepUnsent({ at, count: entriesIn(data), user, owner: printOf(pool ?? user), kind }, data))
  kept = { at, data, saved: saved || (open?.saved ?? false) }
  if (saved) openCopy(at)
  return saved ? 'kept' : 'lost'
}

/** Den ganzen Bestand für sein Konto beiseitelegen; der Zeitpunkt der Sicherung, `null`: nicht gesichert. */
export async function keepStore(owner: string, data: StoredData): Promise<string | null> {
  const at = new Date().toISOString()
  return (await keepUnsent({ at, count: entriesIn(data), user: owner, owner: printOf(readSyncState().pool ?? owner), kind: 'store' }, data)) ? at : null
}
