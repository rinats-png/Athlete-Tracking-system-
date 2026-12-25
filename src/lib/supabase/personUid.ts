import type { SupabaseClient } from '@supabase/supabase-js'
import { birthsIn } from '@/domain/birth'
import { through } from './outgoing'

/** Die Spalte `athlete_documents.person_uid` (Migration `person_uid`): was daran für jede Abfrage gleich ist. */

/** Der Server kennt die Spalte noch nicht: beim Lesen (42703), beim Schreiben (PGRST204). */
export const lacksUid = (error: { code?: string } | null): boolean => error?.code === '42703' || error?.code === 'PGRST204'

/** `value`: die Kennung, `null`: die Zeile trägt keine. `gone`: Dort steht niemand (mehr). */
export type RowUid = { ok: true; value: string | null; gone: boolean; births: string[] } | { ok: false; why: 'failed' | 'column' | 'missing' }

export async function uidOf(supabase: SupabaseClient, owner: string, athleteId: string): Promise<RowUid> {
  const { data, error } = await supabase.from('athlete_documents').select('person_uid, createdAt:document->createdAt, origins:document->origins, deleted_at').eq('owner_id', owner).eq('athlete_id', athleteId)
  if (error || !data) return { ok: false, why: lacksUid(error) ? 'column' : 'failed' }
  if (!data[0]) return { ok: false, why: 'missing' }
  return { ok: true, value: (data[0].person_uid as string | null | undefined) ?? null, gone: data[0].deleted_at != null, births: birthsIn(data[0]) }
}

/** Einer lebenden Zeile ohne Kennung diese geben. Zurück kommt, welche danach dort steht: Es kann jemand schneller gewesen sein. */
export async function claimUid(supabase: SupabaseClient, me: string, owner: string, athleteId: string, uid: string): Promise<string | null> {
  const out = { send: through('store', supabase, me) }
  const { data, error } = await out.send((s) => s.from('athlete_documents').update({ person_uid: uid }).eq('owner_id', owner).eq('athlete_id', athleteId).is('person_uid', null).is('deleted_at', null).select('person_uid'))
  if (error || !data) return null
  if (data[0]) return uid
  const now = await uidOf(supabase, owner, athleteId)
  return now.ok && !now.gone ? now.value : null
}
