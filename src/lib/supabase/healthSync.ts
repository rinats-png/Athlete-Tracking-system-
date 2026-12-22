import { getSupabase, isSupabaseConfigured } from './client'
import { HEALTH_SYNC_KEY as STATE_KEY, claimStore, readEpoch, renewEpoch, storeIsForeign } from './syncState'
import { storedUser } from './session'
import { deviceId } from './device'
import { getHealthKey, putHealthKey } from '@/lib/store/backup'
import { checkVerifier, decryptJson, deriveKey, encryptJson, makeVerifier, newSalt, opaqueId, type HealthKeys } from '@/lib/health/crypto'
import { deletedEntries, healthRecords, mergeHealth, planHealthPush, type IncomingHealth } from '@/lib/health/sync'
import { purgeWithdrawn, type HealthTable } from '@/lib/health/withdrawn'
import type { StoredData } from '@/lib/store/localStore'

/**
 * Die Gesundheitsschicht über das Netz — verschlüsselt.
 *
 * DER ABLAUF IST DERSELBE wie bei den Zeitreihen: holen, einarbeiten,
 * schreiben, Grabsteine setzen. Der Unterschied steckt in zwei Zeilen: vor
 * dem Schreiben wird verschlüsselt, nach dem Holen entschlüsselt. Was der
 * Server sieht, ist eine Kennung, ein Zeitstempel und ein Block Chiffrat.
 *
 * DIE KENNUNG IST STUMM. Lokal heisst ein Datensatz `photo:3f2a…`; auf dem
 * Server steht dort der HMAC davon. Sonst verriete schon die Tabelle, dass
 * jemand Körperfotos oder Zyklusdaten führt — selbst ein Datum nach Art. 9.
 * Weil ein HMAC nicht umkehrbar ist, reist die lokale Kennung IM Chiffrat
 * mit: verschlüsselt wird `{ e: Kennung, d: Datensatz }`. Auch ein Grabstein
 * behält deshalb seine Nutzlast — ohne sie wüsste kein zweites Gerät, was
 * gelöscht wurde.
 *
 * OHNE SCHLÜSSEL PASSIERT NICHTS. Kein Teilabgleich, kein «wir schieben schon
 * mal die Metadaten hoch». Wer die Phrase nicht eingegeben hat, gleicht
 * diese Schicht nicht ab — und der Bildschirm sagt das.
 */

export type KeyState =
  | { state: 'unavailable' }
  | { state: 'not_signed_in' }
  /** Noch kein Schlüssel angelegt. */
  | { state: 'none' }
  /** Auf dem Server liegt ein Salz, auf diesem Gerät kein Schlüssel. */
  | { state: 'locked'; salt: string }
  | { state: 'unlocked'; key: HealthKeys; userId: string }

interface Account {
  id: string
  salt: string | null
  verifier: string | null
}

async function account(): Promise<Account | null> {
  if (!isSupabaseConfigured()) return null
  const supabase = await getSupabase()
  if (!supabase) return null
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user) return null
  const { data } = await supabase.from('accounts').select('health_salt, health_verifier').eq('id', auth.user.id).maybeSingle()
  return {
    id: auth.user.id,
    salt: typeof data?.health_salt === 'string' ? data.health_salt : null,
    verifier: typeof data?.health_verifier === 'string' ? data.health_verifier : null,
  }
}

/** Wo steht der Schlüssel gerade? Fragt Server und Gerät, in dieser Reihenfolge. */
export async function keyState(): Promise<KeyState> {
  if (!isSupabaseConfigured()) return { state: 'unavailable' }
  const acc = await account()
  if (!acc) return { state: 'not_signed_in' }
  if (!acc.salt || !acc.verifier) return { state: 'none' }
  const key = await getHealthKey(acc.id)
  if (key && (await checkVerifier(key, acc.verifier))) return { state: 'unlocked', key, userId: acc.id }
  return { state: 'locked', salt: acc.salt }
}

export type KeyOutcome = { ok: true; key: HealthKeys } | { ok: false; reason: 'unavailable' | 'not_signed_in' | 'wrong_phrase' | 'exists' | 'failed' }

/**
 * Einen Schlüssel anlegen: Salz erzeugen, ableiten, Probe schreiben.
 *
 * Bricht ab, wenn schon ein Salz am Konto steht — ein zweites überschriebe
 * den Schlüssel, mit dem die vorhandenen Zeilen verschlüsselt sind, und die
 * wären damit unlesbar. Wer neu anfangen will, nimmt `resetHealthKey`, und
 * das verschlüsselt alles neu.
 */
export async function createHealthKey(phrase: string): Promise<KeyOutcome> {
  const acc = await account()
  if (!acc) return { ok: false, reason: isSupabaseConfigured() ? 'not_signed_in' : 'unavailable' }
  if (acc.salt && acc.verifier) return { ok: false, reason: 'exists' }

  const salt = newSalt()
  const key = await deriveKey(phrase, salt)
  if (!key) return { ok: false, reason: 'failed' }
  const verifier = await makeVerifier(key)
  if (!verifier) return { ok: false, reason: 'failed' }

  const supabase = await getSupabase()
  if (!supabase) return { ok: false, reason: 'unavailable' }
  const { error } = await supabase.from('accounts').update({ health_salt: salt, health_verifier: verifier }).eq('id', acc.id)
  if (error) return { ok: false, reason: 'failed' }
  await putHealthKey(acc.id, key)
  return { ok: true, key }
}

/** Eine eingetippte Phrase gegen die Probe prüfen und den Schlüssel ablegen. */
export async function unlockHealthKey(phrase: string): Promise<KeyOutcome> {
  const acc = await account()
  if (!acc) return { ok: false, reason: isSupabaseConfigured() ? 'not_signed_in' : 'unavailable' }
  if (!acc.salt || !acc.verifier) return { ok: false, reason: 'failed' }
  const key = await deriveKey(phrase, acc.salt)
  if (!key) return { ok: false, reason: 'failed' }
  if (!(await checkVerifier(key, acc.verifier))) return { ok: false, reason: 'wrong_phrase' }
  await putHealthKey(acc.id, key)
  return { ok: true, key }
}

/**
 * Eine neue Phrase, wenn die alte verloren ist.
 *
 * DER WEG AUS DER SACKGASSE: Solange die Daten auf dem Gerät liegen, ist
 * nichts verloren — es wird ein neues Salz erzeugt, alles neu verschlüsselt
 * und der alte Serverstand vollständig ersetzt. Nur wer Phrase UND Gerät
 * verliert, verliert die Daten; dafür gibt es den Export (§32).
 */
export async function resetHealthKey(phrase: string): Promise<KeyOutcome> {
  const acc = await account()
  if (!acc) return { ok: false, reason: isSupabaseConfigured() ? 'not_signed_in' : 'unavailable' }
  const supabase = await getSupabase()
  if (!supabase) return { ok: false, reason: 'unavailable' }

  const salt = newSalt()
  const key = await deriveKey(phrase, salt)
  if (!key) return { ok: false, reason: 'failed' }
  const verifier = await makeVerifier(key)
  if (!verifier) return { ok: false, reason: 'failed' }

  // Erst die alten Zeilen weg — sie sind mit dem alten Schlüssel
  // verschlüsselt und nach dem Wechsel für niemanden mehr lesbar.
  const { error: wipeError } = await supabase.from('health_entries').delete().eq('owner_id', acc.id)
  if (wipeError) return { ok: false, reason: 'failed' }
  const { error } = await supabase.from('accounts').update({ health_salt: salt, health_verifier: verifier }).eq('id', acc.id)
  if (error) return { ok: false, reason: 'failed' }
  await putHealthKey(acc.id, key)
  // Der nächste Abgleich schreibt alles neu: ohne Stand gilt «alles ist neu».
  writeHealthRun(null)
  return { ok: true, key }
}

/** Alle verschlüsselten Zeilen auf dem Server löschen — ohne Phrase möglich. */
export async function dropHealthOnServer(): Promise<boolean> {
  const acc = await account()
  if (!acc) return false
  const supabase = await getSupabase()
  if (!supabase) return false
  const { error } = await supabase.from('health_entries').delete().eq('owner_id', acc.id)
  if (error) return false
  await supabase.from('accounts').update({ health_salt: null, health_verifier: null }).eq('id', acc.id)
  writeHealthRun(null)
  return true
}

/**
 * Der letzte vollständige Lauf. `at`: die jüngste Zeile, die er auf dem Server
 * sah (dessen Uhr). `local` und `merged`: wann er begann und wann Fremdes
 * eingearbeitet war, nach der Uhr dieses Geräts — nur damit lassen sich eigene
 * Änderungen und Löschungen vergleichen. Eine Löschung, die der Lauf selbst
 * eingearbeitet hat, kennt der Server schon. Beide fehlen bei Ständen von vor
 * dem 22.12.2026.
 */
interface HealthRun {
  at: string | null
  local: string | null
  merged: string | null
}

function readHealthRun(): HealthRun {
  try {
    const run = JSON.parse(localStorage.getItem(STATE_KEY) ?? 'null') as Partial<HealthRun> | null
    return { at: run?.at ?? null, local: run?.local ?? null, merged: run?.merged ?? null }
  } catch {
    return { at: null, local: null, merged: null }
  }
}

function writeHealthRun(run: HealthRun | null): void {
  try {
    if (run == null) localStorage.removeItem(STATE_KEY)
    else localStorage.setItem(STATE_KEY, JSON.stringify(run))
  } catch {
    /* Ohne Speicher gilt der Stand für diese Sitzung. */
  }
}

export interface HealthSyncReport {
  ok: boolean
  pushed: number
  pulled: number
  /** Zeilen, die sich nicht entschlüsseln liessen — fremder Schlüssel oder beschädigt. */
  unreadable: number
  /** `other_account`: der Bestand auf diesem Gerät gehört zu einem anderen Konto — wie beim Abgleich (`sync.ts`). */
  reason: null | 'unavailable' | 'not_signed_in' | 'locked' | 'failed' | 'other_account'
}

const fail = (reason: HealthSyncReport['reason']): HealthSyncReport => ({ ok: false, pushed: 0, pulled: 0, unreadable: 0, reason })

/** Eine Zeile ohne ihren Inhalt. */
interface Head {
  athlete_id: string
  entry_id: string
  device_id: string
  updated_at: string
  deleted_at: string | null
}

const HEADS = 1000
/** Mit Inhalt: ein Foto kann 256 kB gross sein. */
const PAYLOADS = 20

/**
 * Einmal abgleichen — holen, einarbeiten, schreiben.
 *
 * Reihenfolge wie beim Dokument: erst holen. Wer auf einem zweiten Gerät
 * einen Befund eingetragen hat, soll ihn sehen, bevor sein eigener Stand
 * hochgeht.
 *
 * Was hier gelöscht wurde, gilt, bis der Server es weiss: bis dahin holt keine
 * Zeile den Eintrag zurück, auch keine, die ein anderes Gerät inzwischen
 * geändert hat. Danach heisst eine neue Zeile, dass ihn jemand zurückgeholt hat.
 */
export async function syncHealthOnce(store: StoredData, key: HealthKeys, onMerge: (athleteId: string, incoming: IncomingHealth[]) => number): Promise<HealthSyncReport> {
  const started = new Date().toISOString()
  if (!isSupabaseConfigured()) return fail('unavailable')
  const supabase = await getSupabase()
  if (!supabase) return fail('unavailable')
  const { data: auth } = await supabase.auth.getUser()
  const uid = auth.user?.id
  if (!uid) return fail('not_signed_in')
  if (storeIsForeign()) return fail('other_account')
  claimStore(uid)
  // Abgemeldet oder alles gelöscht, während der Lauf wartet: dann rührt er nichts mehr an.
  const epoch = readEpoch() ?? renewEpoch()
  const holds = () => readEpoch() === epoch && storedUser()?.id === uid

  const last = readHealthRun()
  const device = deviceId()
  let pushed = 0
  let pulled = 0
  let unreadable = 0
  const stop = (): HealthSyncReport => ({ ok: false, pushed, pulled, unreadable, reason: 'failed' })

  // --- 1. Holen -------------------------------------------------------------
  // Erst alle Zeilen ohne Inhalt: der Server gibt auf einmal nur einen Teil
  // heraus, und fürs Löschen zählen auch die alten.
  const heads: Head[] = []
  for (;;) {
    const { data, error } = await supabase.from('health_entries').select('athlete_id, entry_id, device_id, updated_at, deleted_at').eq('owner_id', uid).order('athlete_id').order('entry_id').range(heads.length, heads.length + HEADS - 1)
    if (error || !data) return fail('failed')
    if (data.length === 0) break
    heads.push(...(data as Head[]))
  }
  const table: HealthTable = {
    liveIds: async (athleteId) => heads.filter((h) => h.athlete_id === athleteId && !h.deleted_at).map((h) => h.entry_id),
    payloads: async (athleteId, ids) => {
      const { data, error } = await supabase.from('health_entries').select('entry_id, payload').eq('owner_id', uid).eq('athlete_id', athleteId).in('entry_id', ids)
      return error || !data ? null : data.map((r) => ({ id: String(r.entry_id), payload: String(r.payload) }))
    },
    bury: async (athleteId, id, payload) => {
      if (!holds()) return false
      const { error } = await supabase.from('health_entries').update({ payload, deleted_at: new Date().toISOString(), device_id: device }).eq('owner_id', uid).eq('athlete_id', athleteId).eq('entry_id', id)
      return !error
    },
  }

  // --- 2. Entschlüsseln und einarbeiten ------------------------------------
  // Ein Gerät ohne Stand kennt auch seine eigenen Zeilen nicht mehr.
  const news = new Map<string, Head[]>()
  for (const h of heads) if (last.at == null || (h.updated_at > last.at && h.device_id !== device)) news.set(h.athlete_id, [...(news.get(h.athlete_id) ?? []), h])
  const byAthlete = new Map<string, IncomingHealth[]>()
  for (const [athleteId, rows] of news) {
    const athlete = store.athletes.find((a) => a.id === athleteId)
    const deleted = athlete ? deletedEntries(athlete) : new Map<string, string>()
    const byId = new Map(rows.map((h) => [h.entry_id, h]))
    const incoming: IncomingHealth[] = []
    for (let i = 0; i < rows.length; i += PAYLOADS) {
      const payloads = await table.payloads(athleteId, rows.slice(i, i + PAYLOADS).map((h) => h.entry_id))
      if (!payloads) return stop()
      for (const { id, payload } of payloads) {
        const row = byId.get(id)!
        const envelope = (await decryptJson(key, payload)) as { e?: unknown; d?: unknown } | null
        if (!envelope || typeof envelope.e !== 'string') {
          // Ein fremder Schlüssel oder ein beschädigter Block. Nicht abbrechen:
          // die übrigen Zeilen sind davon unberührt, und der Bildschirm nennt
          // die Zahl, statt sie zu verschweigen.
          unreadable += 1
          continue
        }
        const gone = deleted.get(envelope.e)
        // Ohne Stand entscheidet der Zeitpunkt der Zeile; im Zweifel bleibt der Eintrag.
        if (gone && !row.deleted_at && gone > (last.merged ?? row.updated_at)) continue
        incoming.push({ entryId: envelope.e, deleted: Boolean(row.deleted_at), data: row.deleted_at ? null : envelope.d })
      }
    }
    byAthlete.set(athleteId, incoming)
  }
  if (!holds()) return fail('failed')
  for (const [athleteId, incoming] of byAthlete) pulled += onMerge(athleteId, incoming)
  const merged = new Date().toISOString()

  // --- 3. Schreiben ---------------------------------------------------------
  for (const athlete of store.athletes) {
    const own = mergeHealth(athlete, byAthlete.get(athlete.id) ?? []).athlete
    const batch: { owner_id: string; athlete_id: string; entry_id: string; payload: string; device_id: string; deleted_at: null }[] = []
    for (const record of planHealthPush(healthRecords(own), last.local ?? last.at)) {
      const entryId = await opaqueId(key, record.entryId)
      const payload = await encryptJson(key, { e: record.entryId, d: record.data })
      if (!entryId || !payload) return stop()
      batch.push({ owner_id: uid, athlete_id: athlete.id, entry_id: entryId, payload, device_id: device, deleted_at: null })
    }
    for (let i = 0; i < batch.length; i += 100) {
      if (!holds()) return stop()
      const { error } = await supabase.from('health_entries').upsert(batch.slice(i, i + 100), { onConflict: 'owner_id,athlete_id,entry_id' })
      if (error) return stop()
      pushed += Math.min(100, batch.length - i)
    }

    // --- 4. Widerruf und Löschungen -----------------------------------------
    const buried = await purgeWithdrawn(own, key, table)
    if (buried == null) return stop()
    pushed += buried
  }

  // Nur bis zu dem, was dieser Lauf gesehen hat: was ein anderes Gerät
  // währenddessen schrieb, kommt beim nächsten Mal.
  const at = heads.reduce<string | null>((max, h) => (max == null || h.updated_at > max ? h.updated_at : max), last.at)
  if (holds()) writeHealthRun({ at, local: started, merged })

  return { ok: true, pushed, pulled, unreadable, reason: null }
}
