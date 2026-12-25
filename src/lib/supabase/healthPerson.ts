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

/** Wer im verschlüsselten Einwilligungsstand steht: Anlagezeitpunkt und Name. */
interface Who { c: string; n: string }

const read = <T>(key: string): Record<string, T> => {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, T> | null) ?? {}
  } catch {
    return {}
  }
}
const note = <T>(key: string, id: string, value: T) => {
  try {
    localStorage.setItem(key, JSON.stringify({ ...read<T>(key), [id]: value }))
  } catch {
    /* Dann bleibt es unklar, und unklar hält an. */
  }
}

/** Ein leeres Gerät hat die Angaben dieser Person übernommen. null: Der Server nannte sie nicht. */
const ADOPTED = 'kydon.health.who'
/** Dieses Gerät hat das Profil von «athlete-1» auf dem Server durch das eigene ersetzt. Wem das alte gehörte. */
const REPLACED = 'kydon.health.replaced'

/** Das Profil auf dem Server sagt danach nicht mehr, wem die Gesundheitszeilen gehören. Übersteht «Alle Daten löschen». */
export const noteReplaced = (uid: string, createdAt: unknown) => {
  if (typeof createdAt === 'string') note(REPLACED, uid, createdAt)
}

/** Unter wem dieses Gerät den Einwilligungsstand schreibt. Fehlt, wenn es ihn von jemand Unbenanntem übernommen hat. */
export function whoIs(uid: string, a: StoredAthlete): Who | undefined {
  const adopted = read<Who | null>(ADOPTED)[`${uid}/${a.createdAt}`]
  if (adopted === null) return a.name ? { c: a.createdAt, n: a.name } : undefined
  return { c: adopted?.c ?? a.createdAt, n: a.name || adopted?.n || '' }
}

/**
 * 'same', 'other' (oder unklar), null: Es liess sich nicht feststellen.
 * `athlete` fehlt, wenn die Person hier nicht mehr liegt.
 *
 * Zuerst zählt, was bei den Gesundheitsangaben selbst steht. Das Profil allein
 * genügt nicht: «Diesen Bestand hochladen» ersetzt es, die Gesundheitszeilen
 * bleiben die der anderen Person.
 */
export async function samePerson(supabase: Client, uid: string, key: HealthKeys | null, athleteId: string, createdAt: string, athlete?: StoredAthlete): Promise<'same' | 'other' | null> {
  if (athleteId !== FIRST_ID) return 'same'
  const { data: doc, error } = await supabase.from('athlete_documents').select('document').eq('owner_id', uid).eq('athlete_id', FIRST_ID).maybeSingle()
  if (error) return null
  const profile = doc?.document as { createdAt?: unknown; name?: unknown } | null | undefined
  const there = profile?.createdAt
  const replaced = read<string>(REPLACED)[uid]
  const overwritten = replaced != null && replaced !== createdAt
  // Ein leerer Platzhalter ist noch niemand: Er nimmt die Person vom Server an.
  const blank = athlete != null && isBlankPlaceholder(athlete) && !carriesHealth(athlete)

  if (!key) {
    if (blank) return 'same'
    if (there != null && there !== createdAt) return 'other'
    if (there != null && !overwritten) return 'same'
    // Ohne Phrase ist nur zu sehen, ob ein anderes Gerät beteiligt war.
    const { data: rows, error: rowError } = await supabase.from('health_entries').select('device_id').eq('owner_id', uid).eq('athlete_id', FIRST_ID).limit(1000)
    if (rowError) return null
    return (rows ?? []).every((r: { device_id: string }) => r.device_id === deviceId()) ? 'same' : 'other'
  }

  const id = await opaqueId(key, 'meta')
  if (!id) return null
  const { data: row, error: metaError } = await supabase.from('health_entries').select('payload, device_id, deleted_at').eq('owner_id', uid).eq('athlete_id', FIRST_ID).eq('entry_id', id).maybeSingle()
  if (metaError) return null
  const live = row && !row.deleted_at
  const who = live ? ((await decryptJson(key, row.payload)) as { d?: { who?: Partial<Who> } } | null)?.d?.who : undefined
  const named = who?.c ? { c: who.c, n: who.n ?? '' } : null

  if (blank) {
    // Profil und Gesundheitsangaben gehören verschiedenen Personen: Beide zugleich kann er nicht annehmen.
    if (there != null && named && named.c !== there && !(named.n && named.n === profile?.name)) return 'other'
    if (live) note(ADOPTED, `${uid}/${createdAt}`, named)
    return 'same'
  }
  const adopted = read<Who | null>(ADOPTED)[`${uid}/${createdAt}`]
  const open = there != null && there !== createdAt
  // Ein übernommener Stand gilt nicht mehr, wenn hier inzwischen ein anderer Name steht.
  const took = named != null && named.c === adopted?.c && !(athlete?.name && named.n && athlete.name !== named.n)
  if (named) return named.c === createdAt || took || (!open && named.n && named.n === athlete?.name) ? 'same' : 'other'
  // Der Einwilligungsstand der früheren Fassung nennt niemanden.
  if (open) return 'other'
  if (!live || row.device_id === deviceId() || adopted !== undefined) return 'same'
  return there != null && !overwritten ? 'same' : 'other'
}
