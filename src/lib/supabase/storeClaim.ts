import { mayClaim, type StoreVerdict } from '@/domain/storeOwner'
import { isUntouched, markOwner, readOwner, verdictFor } from '@/lib/store/storeOwner'
import { importedBy, markTeamStore } from '@/lib/store/teamOrigin'
import type { StoredData } from '@/lib/store/localStore'
import { currentUser } from './auth'
import { getSupabase } from './client'
import { clearSyncState, readSyncState } from './syncState'

/** Dürfte dieser Bestand in das angemeldete Konto? Null ohne Anmeldung. Überträgt nichts. */
export async function checkStore(store: StoredData): Promise<{ me: string; verdict: StoreVerdict; claimable: boolean } | null> {
  const user = await currentUser()
  if (!user) return null
  const supabase = await getSupabase()
  const { data } = (await supabase?.rpc('my_pool_owner')) ?? { data: null }
  const verdict = verdictFor(user.id, typeof data === 'string' ? data : user.id, readSyncState().pool, isUntouched(store))
  return { me: user.id, verdict, claimable: mayClaim(user.id, verdict, readOwner(), importedBy()) }
}

/** Die ausdrückliche Bestätigung des angemeldeten Menschen. Wirkt nur, wo etwas für ihn spricht (mayClaim). */
export async function claimStore(store: StoredData): Promise<boolean> {
  const status = await checkStore(store)
  if (!status?.claimable) return false
  markOwner(status.me, true)
  return true
}

/**
 * Nach «Alle Daten löschen»: Der Bestand ist leer. Was ab jetzt entsteht,
 * gehört zum angemeldeten Konto. Ohne Netz, die Anmeldung liegt auf dem Gerät.
 */
export async function noteCleared(): Promise<void> {
  const supabase = await getSupabase()
  const me = (await supabase?.auth.getSession())?.data.session?.user.id
  if (me && !importedBy()) markOwner(me, true)
  // Niemand angemeldet: Ein alter Abgleichstand darf das Neue niemandem zuschreiben.
  if (supabase && !me) clearSyncState()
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
