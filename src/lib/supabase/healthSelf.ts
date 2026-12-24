import type { SupabaseClient } from '@supabase/supabase-js'
import { samePerson } from '@/domain/samePerson'
import { FIRST, standing, teamPool } from './healthRowId'
import { storedUser } from './session'
import { readSyncState, writeSyncState } from './syncState'

/**
 * Wer im Team die eigene erste Person ist (`SyncState.self`), wenn dieses Gerät
 * sie nicht selbst mitgenommen hat: ein zweites Gerät, ein Beitritt nach einem
 * früheren, ein Stand aus einer Fassung ohne dieses Merkmal. Es vergleicht die
 * erste Person des eigenen Kontos mit denen des Teams.
 *
 * «Niemand» gilt nur bis zum nächsten Nachsehen: Das Gerät, das den Bestand
 * mitnimmt, kommt vielleicht erst nach diesem ins Team.
 *
 * `false`: keine Antwort, und es wurde noch nie nachgesehen. Dann darf niemand
 * Gesundheitszeilen anfassen: Ein Widerruf träfe die falschen.
 */
export async function findSelf(supabase: SupabaseClient, uid: string): Promise<boolean> {
  const pool = teamPool()
  const known = readSyncState().self
  if (!pool || known) return true
  const before = standing()
  const documents = () => supabase.from('athlete_documents').select('athlete_id, document').is('deleted_at', null)
  const { data, error } = await documents().eq('owner_id', uid).eq('athlete_id', FIRST)
  const mine = data?.[0]?.document as { createdAt?: unknown } | undefined
  // Nur, wer zur selben Zeit angelegt ist: Ein Team kann viele Personen haben.
  const found = typeof mine?.createdAt === 'string' ? await documents().eq('owner_id', pool).eq('document->>createdAt', mine.createdAt) : { data: [], error }
  if (storedUser()?.id !== uid || standing() !== before) return false
  if (error || found.error || !found.data) return known != null
  const same = found.data.flatMap((row) => (samePerson(mine, row.document) ? [String(row.athlete_id)] : []))
  const self = same.includes(FIRST) ? FIRST : (same.sort()[0] ?? '')
  if (self !== known) writeSyncState({ ...readSyncState(), self })
  return true
}
