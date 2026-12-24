import type { SupabaseClient } from '@supabase/supabase-js'
import { getHealthKey } from '@/lib/store/healthKeyStore'
import { decryptJson, encryptJson, opaqueId, type HealthKeys } from '@/lib/health/crypto'
import { asStored, metaData, metaOf, withdrawalsOnly } from '@/lib/health/sync'
import type { StoredData } from '@/lib/store/localStore'
import { getSupabase } from './client'
import { deviceId } from './device'
import { readMemory, remember } from './healthMemory'
import { keyStands } from './healthMetaRow'
import { localId, rowId, standing, teamPool } from './healthRowId'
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
 * das erste Gerät, das ihre Angaben noch hat, sie wieder hin; ein weiteres fragt
 * nach denen, die dort dann noch fehlen (`KnownRow.lost`). Den Vermerk trägt das
 * Dokument; ein Gerät, das die Person noch führt, lässt ihre Zeilen in Ruhe.
 *
 * WAS BLEIBT: welche Einwilligungen widerrufen waren, verschlüsselt und ohne
 * Angaben, in einer als gelöscht vermerkten Zeile, und auf den Geräten, die es
 * wussten. Sonst brächte eine alte Sicherung Widerrufenes zurück.
 *
 * DAFÜR BRAUCHT ES DEN SCHLÜSSEL: ohne ihn ist nicht zu erkennen, welche Zeile
 * die Einwilligungen trägt. Ein Gerät ohne Phrase vermerkt darum alle ihre
 * Zeilen als gelöscht, in einem Zug mit demselben Zeitpunkt, und entfernt keine.
 * Ihr Chiffrat räumt das nächste Gerät mit Phrase, spätestens der Server nach 90
 * Tagen (`purge_expired`). Kommt die Person vorher zurück, leben sie wieder auf
 * (`settle` in `healthSync.ts`).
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

/**
 * Aus dem Team gelöscht heisst nicht aus dem eigenen Bestand: Wer ihn mitgenommen hat, hat dort dieselbe Person noch,
 * und die Zeilen gehören zu ihr. `null`: keine Antwort.
 */
async function livingAtHome({ supabase, uid }: Scope, ids: string[]): Promise<Set<string> | null> {
  const living = new Set<string>()
  if (!teamPool()) return living
  for (const group of groups(ids)) {
    const { data, error } = await supabase.from('athlete_documents').select('athlete_id').eq('owner_id', uid).is('deleted_at', null).in('athlete_id', group.map((id) => rowId(id)))
    if (error || !data) return null
    for (const row of data) living.add(String(row.athlete_id))
  }
  return living
}

/** Die Zeilen dieser gelöschten Personen räumen. `false`: es blieb etwas offen. */
export async function clearPeople(scope: Scope, ids: string[], unlock: () => Promise<HealthKeys | null | 'failed'>): Promise<boolean> {
  const { supabase, uid, read, holds } = scope
  const missing = ids.filter((id) => !read().athletes.some((a) => a.id === id))
  const home = await livingAtHome(scope, missing)
  if (!home) return false
  const absent = missing.filter((id) => !home.has(rowId(id)))
  if (absent.length === 0) return true
  let key: HealthKeys | null | undefined
  let metaId: string | null = null

  /** Ohne Schlüssel: alles vermerken, nichts entfernen. */
  const bury = async (id: string): Promise<boolean> => {
    const { error } = await scope.send((db) => db.from('health_entries').update({ deleted_at: new Date().toISOString(), device_id: deviceId() }).eq('owner_id', uid).eq('athlete_id', rowId(id)).is('deleted_at', null))
    return !error && holds()
  }

  const clear = async (id: string): Promise<boolean> => {
    if (!key || !metaId) return bury(id)
    const { data, error } = await supabase.from('health_entries').select('payload, updated_at, deleted_at').eq('owner_id', uid).eq('athlete_id', rowId(id)).eq('entry_id', metaId)
    if (error || !data) return false
    const row = data[0] as { payload: string; updated_at: string; deleted_at: string | null } | undefined
    const there = row ? metaOf(((await decryptJson(key, row.payload)) as { d?: unknown } | null)?.d) : null
    if (there) remember(id, there, uid)
    const keep = withdrawalsOnly(there, readMemory(uid)[id] && { ...readMemory(uid)[id], trainingKcalPerDay: null }, readHealthRun()[id]?.meta)
    let at = row?.updated_at ?? ''
    if (keep && !(row?.deleted_at != null && there && asStored(keep, { ...there, at }))) {
      const payload = await encryptJson(key, { e: 'meta', d: metaData(keep) })
      if (!payload) return false
      const buried = { payload, deleted_at: row?.deleted_at ?? new Date().toISOString(), device_id: deviceId() }
      const entry_id = metaId
      const wrote = row
        ? await scope.send((db) => db.from('health_entries').update(buried).eq('owner_id', uid).eq('athlete_id', rowId(id)).eq('entry_id', entry_id).eq('updated_at', row.updated_at).select('updated_at'))
        : await scope.send((db) =>
            db.from('health_entries').upsert({ owner_id: uid, athlete_id: rowId(id), entry_id, ...buried }, { onConflict: 'owner_id,athlete_id,entry_id', ignoreDuplicates: true }).select('updated_at'),
          )
      if (wrote.error || !wrote.data?.[0]) return false
      at = String(wrote.data[0].updated_at)
    }
    const { error: failed } = await scope.send((db) => db.from('health_entries').delete().eq('owner_id', uid).eq('athlete_id', rowId(id)).is('deleted_at', null))
    if (failed) return false
    if (row?.deleted_at) {
      const { deleted_at, updated_at } = row
      const entry_id = metaId
      // Mit ihr zusammen als gelöscht vermerkt, ohne dass ihr Inhalt geleert wurde (`bury`).
      const { error: left } = await scope.send((db) => db.from('health_entries').delete().eq('owner_id', uid).eq('athlete_id', rowId(id)).eq('deleted_at', deleted_at).neq('entry_id', entry_id))
      if (left) return false
      // Nichts festzuhalten: dann geht auch sie.
      if (!keep && (await scope.send((db) => db.from('health_entries').delete().eq('owner_id', uid).eq('athlete_id', rowId(id)).eq('entry_id', entry_id).eq('updated_at', updated_at))).error) return false
    }
    if (!holds()) return false
    // Was hier als gelöscht bekannt war, bleibt gemerkt: bringt eine Sicherung es zurück, war das Absicht.
    const run = readHealthRun()
    const rows = Object.fromEntries(Object.entries(run[id]?.rows ?? {}).filter(([, known]) => known.mine === ''))
    writeHealthRun({ ...run, [id]: { meta: keep && { ...keep, at }, rows, gone: true } })
    return true
  }

  // Eine Antwort nennt vielleicht nicht alle: fertig ist es, wenn keine Zeile mehr lebt und keine vermerkte mehr Inhalt trägt.
  for (let left = absent.length; ; left--) {
    const open = new Set<string>()
    for (const group of groups(absent)) {
      const { data, error } = await supabase.from('health_entries').select('athlete_id').eq('owner_id', uid).is('deleted_at', null).in('athlete_id', group.map((id) => rowId(id)))
      if (error || !data) return false
      for (const row of data) open.add(localId(String(row.athlete_id)))
    }
    if (key === undefined) {
      const found = await unlock()
      if (found === 'failed') return false
      key = found
      metaId = key && (await opaqueId(key, 'meta'))
    }
    if (key && metaId) {
      const run = readHealthRun()
      const buried = new Map<string, string>()
      for (const group of groups(absent)) {
        const { data, error } = await supabase.from('health_entries').select('athlete_id, updated_at').eq('owner_id', uid).eq('entry_id', metaId).in('athlete_id', group.map((id) => rowId(id)))
        if (error || !data) return false
        for (const row of data) buried.set(localId(String(row.athlete_id)), String(row.updated_at))
      }
      // Eine Zeile, die nicht dieses Gerät so hinterliess, oder ein Widerruf, dessen Zeile jemand anders entfernt hat.
      for (const id of absent) if (buried.has(id) ? run[id]?.meta?.at !== buried.get(id) : run[id]?.gone !== true && (run[id] || readMemory(uid)[id])) open.add(id)
    }
    if (open.size === 0) return true
    if (left < 0) return false
    for (const id of open) if (!(await clear(id))) return false
  }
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
  const people = standing()
  if (!uid || !mayLeave('store', uid) || personMarks(read(), true).length === 0) return true
  const marks = personMarks(read(), true)
  const asked = `${uid}/${epoch}/${marks.map((m) => `${m.id}@${m.at}`).join()}`
  if (asked === cleared) return true
  const supabase = await getSupabase()
  if (!supabase) return false
  const scope = scopeOf(supabase, uid, read, () => readEpoch() === epoch && standing() === people && mayLeave('store', uid))
  const gone = await gonePeople(scope, marks.map((m) => m.id))
  if (!gone) return false
  const ok = await clearPeople(scope, [...gone], async () => {
    const key = await getHealthKey(uid)
    if (!key) return null
    const stands = await keyStands(supabase, uid, key)
    return stands == null ? 'failed' : stands ? key : null
  })
  if (ok && gone.size === marks.filter((m) => !read().athletes.some((a) => a.id === m.id)).length) cleared = asked
  return ok
}
