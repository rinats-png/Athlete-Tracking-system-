import { entered, entriesIn, withEntered } from '@/domain/unsent'
import { printOf, readSyncState } from '@/lib/supabase/syncState'
import type { StoredData } from './localStore'
import type { RefusedFor } from './foreignStore'
import { clearedSince, clearingMark } from './backup'
import { keepUnsent, readEntering, readUnsent, unsentData, unsentSlot, writeEntering, type Entering, type UnsentCopy } from './unsent'

/**
 * Sichern, was mit einem fremden Bestand auf dem Gerät zu tun hat
 * (`foreignStore.ts`): abgewiesene Eingaben und den Bestand selbst. Ebenso, was
 * jemand für eine Person einträgt, die es hier nicht mehr gibt
 * (`domain/goneAthletes.ts`). Nachgeladen, sobald es so weit sein könnte.
 */

/** Welche Sicherung dieser Reiter führt und wer er ist — auch nach dem Neuladen dieselbe. */
const OPEN_KEY = 'kydon.unsent.open'
const TAB_KEY = 'kydon.unsent.tab'
const inTab = (key: string, value?: string): string | null => {
  try {
    if (value) sessionStorage.setItem(key, value)
    return sessionStorage.getItem(key)
  } catch {
    return null
  }
}
const tab = inTab(TAB_KEY) ?? inTab(TAB_KEY, String(Math.random())) ?? ''

type Copy = Entering['copy']
/** Eine Sicherung je Reiter, sie wächst mit. */
let kept: { copy: Copy; data: StoredData; saved: boolean; mark: number } | null = null
/** Eingaben, die in der Liste standen. Fehlt eine dort später, hat jemand sie gelöscht, vielleicht in einem anderen Fenster. */
const listed = new Set<string>()
const standsIn = (id: string): boolean => readEntering().some((e) => e.id === id)
/** Wohin die vorige Eingabe gerade unterwegs ist. */
let underway: Copy | null = null

/** Die Eingabe für `user` festhalten, sofort und ohne zu warten. `null`: es war keine, nur gelöscht oder umgestellt. */
export function noteEntered(user: string | null, owner: string | null, before: StoredData, after: StoredData, reason: RefusedFor): Entering | null {
  const kind = reason === 'gone' ? 'gone' : 'entered'
  const more = entered(before, after, user === owner)
  if (!more) return null
  if (kept && clearedSince(kept.mark, unsentSlot(kept.copy.at))) kept = null
  const same = (c: Pick<UnsentCopy, 'at' | 'user' | 'kind'> | null | undefined, at: string) => c?.at === at && c.user === (user ?? '') && c.kind === kind
  // Ist sie inzwischen verworfen, beginnt eine neue.
  const open = (at: string | null) => at != null && (same(underway, at) || (kept?.saved === false && same(kept.copy, at)) || readUnsent(user).some((c) => same(c, at)) || readEntering().some((e) => same(e.copy, at)))
  const at = [underway?.at ?? null, kept?.copy.at ?? null, inTab(OPEN_KEY)].find(open) ?? new Date().toISOString()
  const pool = user === owner ? readSyncState().pool : null
  underway = { at, user: user ?? '', owner: printOf(pool ?? user ?? ''), kind }
  const entry: Entering = { id: `${at}/${Math.random()}`, copy: underway, more, tab, since: Date.now() }
  if (user != null) writeEntering([...readEntering(), entry])
  if (standsIn(entry.id)) listed.add(entry.id)
  return entry
}

/** Das Festgehaltene in seine Sicherung legen. */
export async function keepEntered(entry: Entering | null): Promise<'kept' | 'lost' | 'blocked'> {
  if (!entry) return 'blocked'
  const deleted = () => listed.has(entry.id) && !standsIn(entry.id)
  if (deleted()) return 'blocked'
  const { copy, more } = entry
  const mine = kept?.copy.at === copy.at ? kept : null
  const earlier = mine?.data ?? (await unsentData(copy.at))
  const data = earlier ? withEntered(earlier, more) : more
  if (deleted()) return 'blocked'
  const mark = clearingMark()
  const saved = copy.user !== '' && (await keepUnsent({ ...copy, count: entriesIn(data) }, data))
  kept = { copy, data, saved: saved || (mine?.saved ?? false), mark }
  if (underway === copy) underway = null
  if (!saved) return 'lost'
  inTab(OPEN_KEY, copy.at)
  writeEntering(readEntering().filter((e) => e.id !== entry.id))
  return 'kept'
}

/** So lange gilt: der Reiter, in dem es eingetragen wurde, ist vielleicht noch dran. */
const PATIENCE = 10_000

/** Beim Start: was beim letzten Mal nicht mehr in seine Sicherung kam. */
export async function finishEntered(): Promise<void> {
  const due = (e: Entering) => e.tab === tab || Date.now() - e.since > PATIENCE
  for (const entry of readEntering().filter(due)) {
    listed.add(entry.id)
    await keepEntered(entry)
  }
  if (readEntering().some((e) => e.tab !== tab)) setTimeout(() => void finishEntered(), PATIENCE + 1_000)
}

/** Den ganzen Bestand für sein Konto beiseitelegen; der Zeitpunkt der Sicherung, `null`: nicht gesichert. */
export async function keepStore(owner: string, data: StoredData): Promise<string | null> {
  const at = new Date().toISOString()
  return (await keepUnsent({ at, count: entriesIn(data), user: owner, owner: printOf(readSyncState().pool ?? owner), kind: 'store' }, data)) ? at : null
}
