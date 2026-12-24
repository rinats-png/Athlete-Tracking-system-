import type { getSupabase } from './client'
import { deviceId } from './device'
import { decryptJson, opaqueId, type HealthKeys } from '@/lib/health/crypto'
import { FIRST_ID } from '@/lib/store/deletions'
import { carriesHealth } from '@/lib/store/adopt'
import { isBlankPlaceholder } from '@/lib/store/placeholder'
import type { StoredAthlete } from '@/lib/store/localStore'

/**
 * Meinen Gerät und Server mit «athlete-1» dieselbe Person?
 *
 * Jeder frische Bestand nennt seine erste Person so. Zwei Geräte eines Kontos
 * können darum zwei Menschen unter einer Kennung führen, und ein Widerruf der
 * einen löschte die Angaben der anderen. Solange es nicht feststeht, wird für
 * diese Person nichts übertragen und nichts gelöscht. Alle übrigen Kennungen
 * sind eindeutig.
 */
type Client = NonNullable<Awaited<ReturnType<typeof getSupabase>>>

/** Wen der Server unter dieser Kennung führt. Steht im verschlüsselten Einwilligungsstand. */
export const whoIs = (a: StoredAthlete) => ({ c: a.createdAt, n: a.name })

/** 'same', 'other' (oder unklar), null: Es liess sich nicht feststellen. `athlete` fehlt, wenn die Person hier nicht mehr liegt. */
export async function samePerson(supabase: Client, uid: string, key: HealthKeys | null, athleteId: string, createdAt: string, athlete?: StoredAthlete): Promise<'same' | 'other' | null> {
  if (athleteId !== FIRST_ID) return 'same'
  // Ein leerer Platzhalter ist noch niemand: Er nimmt die Person vom Server an.
  if (athlete && isBlankPlaceholder(athlete) && !carriesHealth(athlete)) return 'same'
  const { data: doc, error } = await supabase.from('athlete_documents').select('document').eq('owner_id', uid).eq('athlete_id', FIRST_ID).maybeSingle()
  if (error) return null
  const there = (doc?.document as { createdAt?: unknown } | null | undefined)?.createdAt
  if (there != null) return there === createdAt ? 'same' : 'other'
  // Ohne Dokument auf dem Server zählt nur ein Beleg. Fehlt er, ist es unklar, und unklar hält an.
  if (!key) {
    // Ohne Phrase ist nur zu sehen, ob ein anderes Gerät beteiligt war.
    const { data: rows, error: rowError } = await supabase.from('health_entries').select('device_id').eq('owner_id', uid).eq('athlete_id', FIRST_ID).limit(1000)
    if (rowError) return null
    return (rows ?? []).every((r: { device_id: string }) => r.device_id === deviceId()) ? 'same' : 'other'
  }
  const id = await opaqueId(key, 'meta')
  if (!id) return null
  const { data: row, error: metaError } = await supabase.from('health_entries').select('payload, device_id, deleted_at').eq('owner_id', uid).eq('athlete_id', FIRST_ID).eq('entry_id', id).maybeSingle()
  if (metaError) return null
  if (!row || row.deleted_at || row.device_id === deviceId()) return 'same'
  const who = ((await decryptJson(key, row.payload)) as { d?: { who?: Partial<ReturnType<typeof whoIs>> } } | null)?.d?.who
  // Zwei Geräte ohne Dokumentenabgleich vergeben auch für denselben Menschen verschiedene Anlagezeitpunkte: Dann zählt der Name.
  return who?.c === createdAt || (who?.n && who.n === athlete?.name) ? 'same' : 'other'
}
