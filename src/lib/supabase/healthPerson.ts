import type { SupabaseClient } from '@supabase/supabase-js'
import { getHealthKey } from '@/lib/store/backup'
import { checkVerifier, decryptJson, encryptJson, opaqueId, type HealthKeys } from '@/lib/health/crypto'
import { serverMetaOf, withdrawalsOnly } from '@/lib/health/sync'
import type { StoredData } from '@/lib/store/localStore'
import { getSupabase } from './client'
import { deviceId } from './device'
import { readHealthRun, writeHealthRun } from './healthRun'
import { mayLeave, type Outgoing } from './outgoing'
import { storedUser } from './session'
import { readEpoch, readSyncState } from './syncState'

/**
 * Eine gelöschte Person: in `health_entries` bleibt von ihr kein Inhalt.
 *
 * DER FEHLER, DEN DAS BEHEBT: der verschlüsselte Abgleich geht die Athleten
 * dieses Geräts durch. Wer gelöscht ist, kommt darin nicht mehr vor, und seine
 * Zeilen blieben mit vollem Inhalt stehen.
 *
 * GELÖSCHT IST, wessen Dokument im Konto den Grabstein trägt, oder wen dieses
 * Gerät gelöscht hat und von dem das Konto kein lebendes Dokument (mehr) hat.
 * Solange dort eines lebt, ist die Löschung nicht entschieden: jemand kann sie
 * beim Abgleich zurücknehmen.
 *
 * DIE ZEILEN WERDEN ENTFERNT, nicht als gelöscht vermerkt. Dass eine Zeile
 * fehlt, löscht auf keinem Gerät etwas: wird die Person zurückgeholt, schreibt
 * jedes Gerät, das ihre Angaben noch hat, sie wieder hin. Den Vermerk trägt das
 * Dokument; ein Gerät, das die Person noch führt, lässt ihre Zeilen in Ruhe.
 *
 * WAS BLEIBT: welche Einwilligungen widerrufen waren, verschlüsselt und ohne
 * Angaben, in einer als gelöscht vermerkten Zeile, und auf den Geräten, die es
 * wussten. Sonst brächte eine alte Sicherung Widerrufenes zurück. Dafür braucht
 * es den Schlüssel; zum Entfernen nicht.
 */
export interface Scope {
  supabase: SupabaseClient
  uid: string
  read: () => StoredData
  /** Gilt dieser Lauf noch: dasselbe Konto, derselbe Bestand. */
  holds: () => boolean
  /** Schreiben, wie am Tor (`outgoing.ts`): unmittelbar vor der Anfrage geprüft. */
  send: Outgoing['send']
}
export const scopeOf = (supabase: SupabaseClient, uid: string, read: () => StoredData, holds: () => boolean): Scope => ({
  supabase,
  uid,
  read,
  holds,
  send: async (request) => (holds() ? request(supabase) : { data: null, error: new Error('superseded') }),
})

/** So viele Kennungen je Anfrage: sie stehen in der Adresse. */
const GROUP = 100
const groups = (list: string[]): string[][] => Array.from({ length: Math.ceil(list.length / GROUP) }, (_, i) => list.slice(i * GROUP, (i + 1) * GROUP))

const personMarks = (store: StoredData, gone: boolean) => store.deletions.filter((m) => m.area === 'person' && m.gone === gone)

/** Welche dieser Personen gelöscht sind (siehe oben). `null`: keine Antwort. */
export async function gonePeople({ supabase, uid, read }: Scope, ids: string[]): Promise<Set<string> | null> {
  /** Kennung → ob das Dokument lebt. */
  const documents = new Map<string, boolean>()
  const pool = readSyncState().pool ?? uid
  for (const group of groups(ids)) {
    const { data, error } = await supabase.from('athlete_documents').select('athlete_id, deleted_at').eq('owner_id', pool).in('athlete_id', group)
    if (error || !data) return null
    for (const row of data) documents.set(String(row.athlete_id), row.deleted_at == null)
  }
  const store = read()
  const here = new Set(store.athletes.map((a) => a.id))
  const back = new Set(personMarks(store, false).map((m) => m.id))
  const deleted = new Set(personMarks(store, true).map((m) => m.id))
  return new Set(ids.filter((id) => (here.has(id) ? documents.get(id) === false && !back.has(id) : documents.get(id) === false || (deleted.has(id) && !documents.has(id)))))
}

/** Die Zeilen dieser gelöschten Personen räumen. `false`: es blieb etwas offen. */
export async function clearPeople(scope: Scope, ids: string[], unlock: () => Promise<HealthKeys | null | 'failed'>): Promise<boolean> {
  const { supabase, uid, read, holds } = scope
  const absent = ids.filter((id) => !read().athletes.some((a) => a.id === id))
  if (absent.length === 0) return true
  let key: HealthKeys | null | undefined
  const done = new Set<string>()

  const clear = async (id: string): Promise<boolean> => {
    if (key === undefined) {
      const found = await unlock()
      if (found === 'failed') return false
      key = found
    }
    let keep = withdrawalsOnly(null, readHealthRun()[id]?.meta ?? null)
    const metaId = key && (await opaqueId(key, 'meta'))
    if (key && metaId) {
      const { data, error } = await supabase.from('health_entries').select('payload, updated_at, deleted_at').eq('owner_id', uid).eq('athlete_id', id).eq('entry_id', metaId)
      if (error || !data) return false
      const row = data[0] as { payload: string; updated_at: string; deleted_at: string | null } | undefined
      const there = row ? serverMetaOf(((await decryptJson(key, row.payload)) as { d?: unknown } | null)?.d, String(row.updated_at)) : null
      keep = withdrawalsOnly(there, keep)
      const same = row?.deleted_at != null && there != null && JSON.stringify(withdrawalsOnly(there, null)) === JSON.stringify(keep)
      if (keep && !same) {
        const { at: _, ...rest } = keep
        const payload = await encryptJson(key, { e: 'meta', d: rest })
        if (!payload) return false
        const buried = { payload, deleted_at: new Date().toISOString(), device_id: deviceId() }
        const wrote = row
          ? await scope.send((db) => db.from('health_entries').update(buried).eq('owner_id', uid).eq('athlete_id', id).eq('entry_id', metaId).eq('updated_at', row.updated_at).select('updated_at'))
          : await scope.send((db) =>
              db.from('health_entries').upsert({ owner_id: uid, athlete_id: id, entry_id: metaId, ...buried }, { onConflict: 'owner_id,athlete_id,entry_id', ignoreDuplicates: true }).select('updated_at'),
            )
        if (wrote.error || !wrote.data?.[0]) return false
        keep = { ...keep, at: String(wrote.data[0].updated_at) }
      }
    }
    const { error } = await scope.send((db) => db.from('health_entries').delete().eq('owner_id', uid).eq('athlete_id', id).is('deleted_at', null))
    if (error || !holds()) return false
    // Was hier als gelöscht bekannt war, bleibt gemerkt: bringt eine Sicherung es zurück, war das Absicht.
    const run = readHealthRun()
    const rows = Object.fromEntries(Object.entries(run[id]?.rows ?? {}).filter(([, row]) => row.mine === ''))
    const { [id]: _known, ...others } = run
    writeHealthRun(keep || Object.keys(rows).length > 0 ? { ...others, [id]: { meta: keep, rows, ...(key ? { gone: true as const } : {}) } } : others)
    done.add(id)
    return true
  }

  // Zuerst, wovon noch etwas dasteht. Eine Antwort nennt vielleicht nicht alle: fertig ist es, wenn keine mehr kommt.
  for (let left = absent.length; ; left--) {
    const live = new Set<string>()
    for (const group of groups(absent)) {
      const { data, error } = await supabase.from('health_entries').select('athlete_id').eq('owner_id', uid).is('deleted_at', null).in('athlete_id', group)
      if (error || !data) return false
      for (const row of data) live.add(String(row.athlete_id))
    }
    if (live.size === 0) break
    if (left < 0) return false
    for (const id of live) if (!(await clear(id))) return false
  }
  // Dann, was nur noch dieses Gerät weiss: einen Widerruf, dessen Zeile jemand anders schon entfernt hat.
  for (const id of absent) {
    const known = readHealthRun()[id]
    if (known && !known.gone && !done.has(id) && !(await clear(id))) return false
  }
  return true
}

/** Für welche Löschungen dieser Reiter schon nachgesehen hat. */
let cleared = ''

/**
 * Nach einem Abgleich der Dokumente: hat das Konto Personen verloren, gehen ihre
 * Gesundheitszeilen mit, auch von Personen, die eine ältere Fassung gelöscht hat.
 * Ohne Phrase und ohne Zutun; je Start und nach jeder weiteren Löschung einmal.
 */
export async function clearGonePeople(read: () => StoredData): Promise<boolean> {
  const uid = storedUser()?.id
  const epoch = readEpoch()
  if (!uid || !mayLeave('store', uid) || personMarks(read(), true).length === 0) return true
  const marks = personMarks(read(), true)
  const asked = `${uid}/${epoch}/${marks.map((m) => `${m.id}@${m.at}`).join()}`
  if (asked === cleared) return true
  const supabase = await getSupabase()
  if (!supabase) return false
  const scope = scopeOf(supabase, uid, read, () => readEpoch() === epoch && mayLeave('store', uid))
  const gone = await gonePeople(scope, marks.map((m) => m.id))
  if (!gone) return false
  const ok = await clearPeople(scope, [...gone], async () => {
    const key = await getHealthKey(uid)
    if (!key) return null
    const { data, error } = await supabase.from('accounts').select('health_verifier').eq('id', uid).maybeSingle()
    if (error) return 'failed'
    return !data || (typeof data.health_verifier === 'string' && (await checkVerifier(key, data.health_verifier))) ? key : null
  })
  if (ok && gone.size === marks.filter((m) => !read().athletes.some((a) => a.id === m.id)).length) cleared = asked
  return ok
}
