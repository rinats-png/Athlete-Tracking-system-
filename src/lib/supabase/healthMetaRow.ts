import type { SupabaseClient } from '@supabase/supabase-js'
import { checkVerifier, decryptJson, encryptJson, opaqueId, type HealthKeys } from '@/lib/health/crypto'
import { metaData, metaOf, type HealthMeta } from '@/lib/health/sync'
import { getHealthKey } from '@/lib/store/healthKeyStore'
import { deviceId } from './device'
import { rowId } from './healthRowId'
import type { Outgoing } from './outgoing'

/**
 * Die eine Zeile mit den Einwilligungen einer Person, ausserhalb des Abgleichs:
 * eine Freigabe schreibt ihren Vermerk hinein, ein Entzug schlägt darin nach.
 */
export interface MetaRow {
  meta: HealthMeta
  /** `updated_at`; `null`: es gibt noch keine. */
  at: string | null
}

/**
 * Ob am Konto noch dieser Schlüssel gilt. `null`: keine Antwort. Gewechselt oder
 * gelöscht wird er vielleicht gerade auf einem anderen Gerät, und mit dem alten
 * Geschriebenes könnte niemand mehr lesen.
 */
export async function keyStands(supabase: SupabaseClient, uid: string, key: HealthKeys): Promise<boolean | null> {
  const { data, error } = await supabase.from('accounts').select('health_verifier').eq('id', uid).maybeSingle()
  if (error) return null
  return !data || (typeof data.health_verifier === 'string' && (await checkVerifier(key, data.health_verifier)))
}

/** Der Schlüssel dieses Geräts, wenn er noch der des Kontos ist. `null`: keiner. */
async function usableKey(supabase: SupabaseClient, uid: string): Promise<{ key: HealthKeys; metaId: string } | null | 'failed'> {
  const key = await getHealthKey(uid)
  if (!key) return null
  const stands = await keyStands(supabase, uid, key)
  if (stands == null) return 'failed'
  if (!stands) return null
  const metaId = await opaqueId(key, 'meta')
  return metaId ? { key, metaId } : null
}

/** `null`: ohne Phrase nicht zu lesen, oder beschädigt. */
export async function readServerMeta(supabase: SupabaseClient, uid: string, athleteId: string): Promise<MetaRow | null | 'failed'> {
  const found = await usableKey(supabase, uid)
  if (!found || found === 'failed') return found
  const { data, error } = await supabase.from('health_entries').select('payload, updated_at').eq('owner_id', uid).eq('athlete_id', rowId(athleteId)).eq('entry_id', found.metaId)
  if (error || !data) return 'failed'
  if (!data[0]) return { meta: { consents: [], trainingKcalPerDay: null }, at: null }
  const meta = metaOf(((await decryptJson(found.key, String(data[0].payload))) as { d?: unknown } | null)?.d)
  return meta && { meta, at: String(data[0].updated_at) }
}

/** Schreiben, wenn sie noch so dasteht wie gelesen. `null`: jemand war schneller. */
export async function writeServerMeta(out: Outgoing, athleteId: string, { at }: MetaRow, next: HealthMeta): Promise<true | null | 'failed'> {
  const found = await usableKey(out.supabase, out.userId)
  if (!found || found === 'failed') return 'failed'
  const payload = await encryptJson(found.key, { e: 'meta', d: metaData(next) })
  if (!payload) return 'failed'
  const row = { payload, device_id: deviceId() }
  const { data, error } = await (at
    ? out.send((db) => db.from('health_entries').update(row).eq('owner_id', out.userId).eq('athlete_id', rowId(athleteId)).eq('entry_id', found.metaId).eq('updated_at', at).select('updated_at'))
    : out.send((db) => db.from('health_entries').upsert({ owner_id: out.userId, athlete_id: rowId(athleteId), entry_id: found.metaId, ...row, deleted_at: null }, { onConflict: 'owner_id,athlete_id,entry_id', ignoreDuplicates: true }).select('updated_at')))
  // Eine neue Zeile, und inzwischen ein neuer Schlüssel: sie geht wieder (wie in `healthSync.ts`).
  if (!at && (await keyStands(out.supabase, out.userId, found.key)) === false) {
    await out.send((db) => db.from('health_entries').delete().eq('owner_id', out.userId).eq('athlete_id', rowId(athleteId)).eq('entry_id', found.metaId))
    return 'failed'
  }
  return error || !data ? 'failed' : data.length > 0 ? true : null
}
