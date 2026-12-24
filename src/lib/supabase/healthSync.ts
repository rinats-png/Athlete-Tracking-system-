import { getSupabase, isSupabaseConfigured } from './client'
import { markTeamStore } from '@/lib/store/teamOrigin'
import { readOwner, verdictFor } from '@/lib/store/storeOwner'
import { heldConsent } from '@/lib/store/quarantine'
import { readSyncState } from './syncState'
import { deviceId } from './device'
import { getHealthKey, putHealthKey } from '@/lib/store/backup'
import { checkVerifier, decryptJson, deriveKey, encryptJson, makeVerifier, newSalt, opaqueId, type HealthKeys } from '@/lib/health/crypto'
import { categoryOf, healthRecords, mayLeave, mergeHealth, planHealthPush, type IncomingHealth, type RemoteHealthRow } from '@/lib/health/sync'
import { consentFor, mergeConsents } from '@/domain/health'
import type { StoredData, StoredHealthConsent } from '@/lib/store/localStore'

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
 *
 * NUR WAS ERLAUBT IST. Einträge einer Kategorie ohne gültige Einwilligung
 * bleiben auf dem Gerät und werden gezählt. Gemerkt werden sie mit ihrer
 * stummen Kennung, der Zeitstand rückt trotzdem vor.
 *
 * DER EINWILLIGUNGSSTAND WIRD IMMER GANZ GELESEN, nicht nur, was seit dem
 * letzten Mal neu ist, und nach der jüngeren Handlung zusammengeführt. Trägt
 * der Server den älteren, wird er berichtigt.
 *
 * NUR DER EIGENE BESTAND, belegt durch den Vermerk des Kontos
 * (domain/storeOwner.ts). Ein Abgleich der Dokumente ist dafür nicht nötig.
 *
 * NICHT MIT EINEM TEAM-BESTAND. Die Zeilen hängen am eigenen Konto und an der
 * Personenkennung. Im Team heisst die erste Person ebenfalls `athlete-1`,
 * ist aber jemand anderes: Ihr Stand überschriebe die eigene Einwilligung.
 */

const STATE_KEY = 'kydon.health.sync.v1'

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

export type KeyOutcome = { ok: true; key: HealthKeys } | { ok: false; reason: 'unavailable' | 'not_signed_in' | 'wrong_phrase' | 'exists' | 'team' | 'foreign' | 'unknown_store' | 'failed' }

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

type Blocked = 'team' | 'foreign' | 'unknown_store' | 'failed'

/** Null, wenn der Bestand belegt der eigene ist. Greift auf keine Tabelle zu. */
async function blockedStore(supabase: NonNullable<Awaited<ReturnType<typeof getSupabase>>>, uid: string): Promise<Blocked | null> {
  // Beides zählt: was der Server über die Mitgliedschaft sagt, und wessen
  // Bestand noch hier liegt (Team verlassen, Dokumente noch nicht abgeglichen).
  const { data: owner, error } = await supabase.rpc('my_pool_owner')
  if (error) return 'failed'
  const pool = readSyncState().pool
  // Liegt hier erkennbar ein Team-Bestand, das auch nach dem Abmelden merken.
  if (pool != null && pool !== uid && (readOwner()?.id ?? uid) === uid) markTeamStore(pool)
  const verdict = verdictFor(uid, uid, pool, false)
  if (verdict === 'foreign') return 'foreign'
  if ((typeof owner === 'string' && owner !== uid) || (pool != null && pool !== uid) || verdict === 'team') return 'team'
  return verdict === 'unknown' ? 'unknown_store' : null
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

  // Vor dem Löschen: Dürfte dieser Bestand nicht hinaus, gäbe es keinen Ersatz.
  const blocked = await blockedStore(supabase, acc.id)
  if (blocked) return { ok: false, reason: blocked }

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
  writeHealthSyncedAt(null)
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
  writeHealthSyncedAt(null)
  return true
}

/** Zurückgehaltenes: Personenkennung und stumme Kennung. Muss später noch als «neu» gelten. */
/** `absent`: Athleten, deren Angaben schon auf dem Server lagen, bevor es sie hier gab. */
function readHealthState(): { at: string | null; withheld: string[]; caughtUp: boolean; absent: string[] } {
  try {
    const state = JSON.parse(localStorage.getItem(STATE_KEY) ?? '{}') as { at?: string; withheld?: string[]; caughtUp?: boolean; absent?: string[] }
    return { at: state.at ?? null, withheld: Array.isArray(state.withheld) ? state.withheld : [], caughtUp: state.caughtUp === true, absent: Array.isArray(state.absent) ? state.absent : [] }
  } catch {
    return { at: null, withheld: [], caughtUp: false, absent: [] }
  }
}

function writeHealthSyncedAt(at: string | null, withheld: string[] = [], absent: string[] = []): void {
  try {
    if (at == null) localStorage.removeItem(STATE_KEY)
    else localStorage.setItem(STATE_KEY, JSON.stringify({ at, caughtUp: true, ...(withheld.length ? { withheld } : {}), ...(absent.length ? { absent } : {}) }))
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
  /** Einträge ohne gültige Einwilligung — auf dem Gerät geblieben. */
  withheld: number
  reason: null | 'unavailable' | 'not_signed_in' | 'locked' | 'team' | 'foreign' | 'unknown_store' | 'failed'
}

const fail = (reason: HealthSyncReport['reason']): HealthSyncReport => ({ ok: false, pushed: 0, pulled: 0, unreadable: 0, withheld: 0, reason })

/**
 * Einmal abgleichen — holen, einarbeiten, schreiben.
 *
 * Reihenfolge wie beim Dokument: erst holen. Wer auf einem zweiten Gerät
 * einen Befund eingetragen hat, soll ihn sehen, bevor sein eigener Stand
 * hochgeht.
 */
export async function syncHealthOnce(store: StoredData, key: HealthKeys, onMerge: (athleteId: string, incoming: IncomingHealth[]) => number): Promise<HealthSyncReport> {
  if (!isSupabaseConfigured()) return fail('unavailable')
  const supabase = await getSupabase()
  if (!supabase) return fail('unavailable')
  const { data: auth } = await supabase.auth.getUser()
  const uid = auth.user?.id
  if (!uid) return fail('not_signed_in')

  // Vor dem ersten Holen: weder lesen noch schreiben.
  const blocked = await blockedStore(supabase, uid)
  if (blocked) return fail(blocked)

  const { at: since, withheld: before, caughtUp, absent } = readHealthState()
  const here = (id: string) => store.athletes.some((a) => a.id === id)
  const arrived = absent.filter(here)
  const later: string[] = []
  const device = deviceId()
  let pushed = 0
  let pulled = 0
  let unreadable = 0
  let withheld = 0

  // --- 1. Holen -------------------------------------------------------------
  let query = supabase.from('health_entries').select('athlete_id, entry_id, payload, device_id, updated_at, deleted_at').eq('owner_id', uid)
  if (since) query = query.gt('updated_at', since)
  const { data: rows, error } = await query
  if (error) return fail('failed')
  const remote = (rows ?? []) as RemoteHealthRow[]
  // Eine frühere Fassung hielt Zeilen anderer Geräte für eigene und liess beim
  // Löschen aller Daten den Zeitstand stehen. Einmal nachholen, aber nur in
  // Kategorien, in die hier nie eingewilligt wurde: Sonst kann das Fehlen eine
  // Löschung sein. Ebenso, sobald ein Athlet erst nach seinen Angaben ankam.
  // Nicht in `remote`, sonst würden diese Zeilen zu Grabsteinen.
  const missed: RemoteHealthRow[] = []
  if (since && (!caughtUp || arrived.length > 0)) {
    const { data, error: missedError } = await supabase
      .from('health_entries')
      .select('athlete_id, entry_id, payload, device_id, updated_at, deleted_at')
      .eq('owner_id', uid)
    if (missedError) return fail('failed')
    missed.push(...((data ?? []) as RemoteHealthRow[]).filter((r) => (r.updated_at ?? '') <= since && (!caughtUp || arrived.includes(r.athlete_id))))
  }
  // Ohne Person gibt es keinen Einwilligungsstand, der zu prüfen wäre.
  const metaRows: RemoteHealthRow[] = []
  if (store.athletes.length > 0) {
    const metaId = await opaqueId(key, 'meta')
    if (!metaId) return fail('failed')
    const { data, error: metaError } = await supabase
      .from('health_entries')
      .select('athlete_id, entry_id, payload, device_id, updated_at, deleted_at')
      .eq('owner_id', uid)
      .eq('entry_id', metaId)
    if (metaError) return fail('failed')
    metaRows.push(...((data ?? []) as RemoteHealthRow[]))
  }

  // --- 2. Entschlüsseln und einarbeiten ------------------------------------
  const byAthlete = new Map<string, IncomingHealth[]>()
  const late = new Set<IncomingHealth>()
  for (const row of [...missed, ...remote.filter((r) => !r.device_id || r.device_id !== device)]) {
    const plain = await decryptJson(key, row.payload)
    const envelope = plain as { e?: unknown; d?: unknown } | null
    if (!envelope || typeof envelope.e !== 'string') {
      // Ein fremder Schlüssel oder ein beschädigter Block. Nicht abbrechen:
      // die übrigen Zeilen sind davon unberührt, und der Bildschirm nennt
      // die Zahl, statt sie zu verschweigen.
      unreadable += 1
      continue
    }
    const list = byAthlete.get(row.athlete_id) ?? []
    const entry = { entryId: envelope.e, deleted: Boolean(row.deleted_at), data: row.deleted_at ? null : envelope.d }
    if (missed.includes(row) && !arrived.includes(row.athlete_id)) late.add(entry)
    list.push(entry)
    byAthlete.set(row.athlete_id, list)
  }
  const consentsOnServer = new Map<string, StoredHealthConsent[]>()
  for (const row of metaRows.filter((r) => !r.deleted_at)) {
    const data = ((await decryptJson(key, row.payload)) as { d?: { consents?: unknown } } | null)?.d
    if (!Array.isArray(data?.consents)) continue
    consentsOnServer.set(row.athlete_id, data.consents as StoredHealthConsent[])
    byAthlete.set(row.athlete_id, [...(byAthlete.get(row.athlete_id) ?? []), { entryId: 'meta', deleted: false, data: { consents: data.consents } }])
  }
  for (const [athleteId, incoming] of byAthlete) {
    // Liegt der hiesige Stand unlesbar beiseite, war er vielleicht ein Widerruf:
    // Dann erteilt der Server nichts, was der Mensch hier nicht neu erteilt.
    const own = store.athletes.find((a) => a.id === athleteId)?.health.consents ?? []
    if (heldConsent(athleteId, own)) {
      for (const row of incoming) {
        const meta = row.data as { consents?: StoredHealthConsent[] } | null
        if (row.entryId !== 'meta' || !Array.isArray(meta?.consents)) continue
        row.data = { ...meta, consents: meta.consents.filter((c) => c.withdrawnAt != null || own.some((o) => o.category === c.category)) }
      }
    }
    // Was widerrufen ist, kommt nicht vom Server zurück: Der Widerruf hat es hier gelöscht.
    const athlete = store.athletes.find((a) => a.id === athleteId)
    const health = athlete && mergeHealth(athlete, incoming.filter((r) => r.entryId === 'meta')).athlete.health
    const allowed = incoming.filter((r) => {
      const category = categoryOf(r.entryId)
      if (late.has(r) && (!category || own.some((c) => c.category === category))) return false
      return r.deleted || !health || !category || consentFor(health, category).state !== 'withdrawn'
    })
    byAthlete.set(athleteId, allowed)
    pulled += onMerge(athleteId, allowed)
  }

  // --- 3. Schreiben ---------------------------------------------------------
  for (const athlete of store.athletes) {
    const merged = mergeHealth(athlete, byAthlete.get(athlete.id) ?? []).athlete
    const records = []
    for (const record of healthRecords(merged)) {
      const remoteId = await opaqueId(key, record.entryId)
      if (!remoteId) return { ok: false, pushed, pulled, unreadable, withheld, reason: 'failed' }
      records.push({ ...record, remoteId })
    }
    const plan = planHealthPush(records, remote, athlete.id, since)
    const mark = (r: { remoteId?: string; entryId: string }) => `${athlete.id}/${r.remoteId ?? r.entryId}`
    const known = consentsOnServer.get(athlete.id)
    const outdated = known != null && mergeConsents(known, merged.health.consents) !== known
    const again = records.filter((r) => !plan.upserts.includes(r) && (before.includes(mark(r)) || (r.kind === 'meta' && outdated)))

    const batch: { owner_id: string; athlete_id: string; entry_id: string; payload: string; device_id: string; deleted_at: null }[] = []
    for (const record of [...plan.upserts, ...again]) {
      // Ein beiseitegelegter Einwilligungsstand darf den heilen auf dem Server nicht ersetzen.
      if (record.kind === 'meta' && heldConsent(athlete.id, merged.health.consents)) {
        later.push(mark(record))
        continue
      }
      if (!mayLeave(record.kind, merged.health)) {
        withheld += 1
        later.push(mark(record))
        continue
      }
      const payload = await encryptJson(key, { e: record.entryId, d: record.data })
      if (!payload) return { ok: false, pushed, pulled, unreadable, withheld, reason: 'failed' }
      batch.push({ owner_id: uid, athlete_id: athlete.id, entry_id: record.remoteId ?? record.entryId, payload, device_id: device, deleted_at: null })
    }
    for (let i = 0; i < batch.length; i += 100) {
      const { error: upsertError } = await supabase.from('health_entries').upsert(batch.slice(i, i + 100), { onConflict: 'owner_id,athlete_id,entry_id' })
      if (upsertError) return { ok: false, pushed, pulled, unreadable, withheld, reason: 'failed' }
      pushed += Math.min(100, batch.length - i)
    }
    for (const entryId of plan.tombstones) {
      const { error: tombError } = await supabase
        .from('health_entries')
        // Auch der Grabstein braucht eine Nutzlast, die der Form genügt —
        // der Inhalt ist bedeutungslos, die Zeile ist die Nachricht.
        .update({ deleted_at: new Date().toISOString(), device_id: device })
        .eq('owner_id', uid)
        .eq('athlete_id', athlete.id)
        .eq('entry_id', entryId)
      if (tombError) return { ok: false, pushed, pulled, unreadable, withheld, reason: 'failed' }
      pushed += 1
    }
  }

  const { data: newest } = await supabase
    .from('health_entries')
    .select('updated_at')
    .eq('owner_id', uid)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  const waiting = new Set([...absent, ...remote.filter((r) => !r.deleted_at).map((r) => r.athlete_id)])
  writeHealthSyncedAt(newest?.updated_at ?? since, later, [...waiting].filter((id) => !here(id)))

  return { ok: true, pushed, pulled, unreadable, withheld, reason: null }
}
