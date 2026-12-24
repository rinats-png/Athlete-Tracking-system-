import { mayClaim, type StoreVerdict } from '@/domain/storeOwner'
import { isUntouched, markOwner, readOwner, verdictFor } from '@/lib/store/storeOwner'
import { adoptDeletions } from '@/lib/store/deletions'
import { importedBy, markTeamStore } from '@/lib/store/teamOrigin'
import type { StoredData } from '@/lib/store/localStore'
import { currentUser } from './auth'
import { getSupabase } from './client'
import { clearSyncState, readSyncState } from './syncState'

/** Dürfte dieser Bestand in das angemeldete Konto? Null ohne Anmeldung. Überträgt nichts. */
export async function checkStore(store: StoredData): Promise<{ me: string; verdict: StoreVerdict; claimable: boolean; team: boolean } | null> {
  const user = await currentUser()
  if (!user) return null
  const supabase = await getSupabase()
  const { data } = (await supabase?.rpc('my_pool_owner')) ?? { data: null }
  const verdict = verdictFor(user.id, typeof data === 'string' ? data : user.id, readSyncState().pool, isUntouched(store))
  return { me: user.id, verdict, claimable: mayClaim(user.id, verdict, readOwner(), importedBy()), team: typeof data === 'string' && data !== user.id }
}

/** Die ausdrückliche Bestätigung des angemeldeten Menschen. Wirkt nur, wo etwas für ihn spricht (mayClaim). */
export async function claimStore(store: StoredData): Promise<boolean> {
  const status = await checkStore(store)
  if (!status?.claimable) return false
  markOwner(status.me, true)
  adoptDeletions(status.me)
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

/** Wer im eigenen Konto auf dem Server liegt, für den ersten Abgleich. Null, wenn es nicht feststeht. Überträgt nichts von hier. */
export async function peopleOnServer(me: string): Promise<{ id: string; name: string }[] | null> {
  const supabase = await getSupabase()
  if (!supabase) return null
  const { data: pool } = await supabase.rpc('my_pool_owner')
  const { data, error } = await supabase
    .from('athlete_documents')
    .select('athlete_id, name:document->>name')
    .eq('owner_id', typeof pool === 'string' ? pool : me)
  if (error) return null
  return (data ?? []).map((r: { athlete_id: string; name?: unknown }) => ({ id: r.athlete_id, name: typeof r.name === 'string' ? r.name : '' }))
}
