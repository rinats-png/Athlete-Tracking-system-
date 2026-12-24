import type { StoreVerdict } from '@/domain/storeOwner'
import { isUntouched, markOwner, readOwner, verdictFor } from '@/lib/store/storeOwner'
import { markTeamStore } from '@/lib/store/teamOrigin'
import type { StoredData } from '@/lib/store/localStore'
import { currentUser } from './auth'
import { getSupabase } from './client'
import { readSyncState } from './syncState'

/** Dürfte dieser Bestand in das angemeldete Konto? Null ohne Anmeldung. Überträgt nichts. */
export async function checkStore(store: StoredData): Promise<{ me: string; verdict: StoreVerdict } | null> {
  const user = await currentUser()
  if (!user) return null
  const supabase = await getSupabase()
  const { data } = (await supabase?.rpc('my_pool_owner')) ?? { data: null }
  return { me: user.id, verdict: verdictFor(user.id, typeof data === 'string' ? data : user.id, readSyncState().pool, isUntouched(store)) }
}

/** Die ausdrückliche Bestätigung des angemeldeten Menschen. Wirkt nur, solange nichts dagegen spricht. */
export async function claimStore(store: StoredData): Promise<boolean> {
  const status = await checkStore(store)
  if (status?.verdict !== 'unknown') return false
  markOwner(status.me, true)
  return true
}

/**
 * Vor dem Austritt vermerken, dass hier ein Team-Bestand liegt. Eine frühere
 * Fassung schrieb den Vermerk nicht, und ohne ihn bliebe der Bestand liegen.
 */
export async function noteLeavingTeam(): Promise<void> {
  const me = (await currentUser())?.id
  const pool = readSyncState().pool
  if (me && pool && pool !== me && (readOwner()?.id ?? me) === me) markTeamStore(pool)
}
