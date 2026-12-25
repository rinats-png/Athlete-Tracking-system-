import { REFUSED, getSupabase, isSupabaseConfigured, versionRefusals } from './client'
import { outgoing, through, type Outgoing } from './outgoing'
import { halfDeleted } from './deletionNote'
import { keyStands } from './healthMetaRow'
import { clearPeople, gonePeople, scopeOf } from './healthPerson'
import { localId, rowId, standing } from './healthRowId'
import { findSelf } from './healthSelf'
import { EMPTIED, eraseEntry, healthProof, refusedByWithdrawal, reopenEntries, withdrawHealth } from './healthWithdrawal'
import { keyChange, othersKnow, readMemory, remember, rememberKeyChange } from './healthMemory'
import { changedSinceDrop, endSeenBefore, leftHere, notePeople, readHealthRun, seenBefore, seenHere, unparkHealthRun, wantedBack, writeHealthRun, type KnownRow } from './healthRun'
import type { HealthCategory } from '@/lib/store/schema'
import { noteRetraction } from './retractionQueue'
import { claimStore, foreignHere, readEpoch, renewEpoch } from './syncState'
import { setWithReserve, storedUser } from './session'
import { deviceId } from './device'
import { DROP_PENDING } from '@/lib/store/legacySofort'
import { getHealthKey, putHealthKey } from '@/lib/store/healthKeyStore'
import { checkVerifier, decryptJson, deriveKey, encryptJson, makeVerifier, newSalt, opaqueId, type HealthKeys } from '@/lib/health/crypto'
import { birthsOf, namedOther } from '@/domain/birth'
import { doubtMissing, doubtUnconfirmed, labelled, mergeConsents, recognised, rewritten, waitsFromFile } from '@/domain/healthConsent'
import { asStored, categoryOf, dayOf, deletedEntries, forServer, healthRecords, lacksGrant, mergeHealth, metaData, metaOf, planHealthPush, recordStanding, restoredEntries, sameContent, sameMeta, settleMeta, type HealthRecord, type IncomingHealth, type ServerMeta } from '@/lib/health/sync'
import { purgeWithdrawn, type HealthTable } from '@/lib/health/withdrawn'
import { changedBy, holdsVersion, isVersionCopy, knewRow, unknownToDeleter, versionsAside, withoutRevoked, type SentRow, type VersionCopy } from '@/lib/health/bothVersions'
import { copiesHere, dropUnsent, keepUnsent, readUnsent, unsentData } from '@/lib/store/unsent'
import type { StoredAthlete, StoredData } from '@/lib/store/localStore'
import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Die Gesundheitsschicht über das Netz — verschlüsselt.
 *
 * DER ABLAUF: Einwilligungen klären, holen, einarbeiten, schreiben, Grabsteine
 * setzen. Vor dem Schreiben wird verschlüsselt, nach dem Holen entschlüsselt.
 * Was der Server sieht, ist eine Kennung, ein Zeitstempel und ein Block Chiffrat.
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

  const out = await outgoing('account')
  if (!out.ok || out.userId !== acc.id) return { ok: false, reason: 'failed' }
  const { error } = await out.send((supabase) => supabase.from('accounts').update({ health_salt: salt, health_verifier: verifier }).eq('id', acc.id))
  if (error) return { ok: false, reason: 'failed' }
  await putHealthKey(acc.id, key)
  // Ausdrücklich neu begonnen: Ein früheres «löschen» gilt nicht der neuen Zweitschrift.
  noteDrop(acc.id, false)
  await confirmHere(acc.id, key)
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
 * Bevor der Serverstand geleert wird: was dort über Einwilligungen und Widerrufe
 * steht, ins Gedächtnis dieses Geräts (`healthMemory.ts`). Sonst wüsste nach der
 * neuen Phrase niemand mehr von einem Widerruf, den dieses Gerät nicht kannte.
 * Ohne den bisherigen Schlüssel ist es nicht zu lesen. `false`: keine Antwort.
 */
async function keepConsents(supabase: SupabaseClient, uid: string): Promise<boolean> {
  const key = await getHealthKey(uid)
  const stands = key && (await keyStands(supabase, uid, key))
  if (key && stands == null) return false
  const metaId = key && stands ? await opaqueId(key, 'meta') : null
  if (!key || !metaId) return true
  // Jede Seite beginnt hinter der letzten Person: nach Position gelesen fiele eine aus, wenn dazwischen eine Zeile geht.
  for (let last: string | null = null; ; ) {
    const query = supabase.from('health_entries').select('athlete_id, payload').eq('owner_id', uid).eq('entry_id', metaId)
    const { data, error: failed }: { data: { athlete_id: unknown; payload: unknown }[] | null; error: unknown } = await (last == null ? query : query.gt('athlete_id', last)).order('athlete_id').limit(PAYLOADS)
    if (failed || !data) return false
    if (data.length === 0) return true
    last = String(data[data.length - 1].athlete_id)
    for (const row of data) {
      const meta = metaOf(((await decryptJson(key, String(row.payload))) as { d?: unknown } | null)?.d)
      if (meta) remember(localId(String(row.athlete_id)), { consents: meta.consents, shares: meta.shares }, uid)
    }
  }
}
/** Dieses Gerät hat den Schlüssel gewechselt: was es als gültig kennt, gilt danach auf jedem Gerät weiter. */
async function confirmHere(uid: string, key: HealthKeys): Promise<void> {
  const metaId = await opaqueId(key, 'meta')
  if (metaId) rememberKeyChange(uid, metaId)
}

/**
 * Noch einmal leeren, nachdem der neue Schlüssel gilt: ein Gerät, das gerade
 * abgleicht, hat vielleicht zwischen dem Leeren und dem Wechsel Zeilen mit dem
 * alten angelegt. Was danach kommt, räumt es selbst (`insert`). Scheitert es,
 * gilt der neue Schlüssel trotzdem.
 */
const sweepOld = (out: Outgoing) => out.send((supabase) => supabase.from('health_entries').delete().eq('owner_id', out.userId))

/**
 * Eine neue Phrase, wenn die alte verloren ist.
 *
 * DER WEG AUS DER SACKGASSE: Solange die Daten auf dem Gerät liegen, ist
 * nichts verloren — es wird ein neues Salz erzeugt, alles neu verschlüsselt
 * und der alte Serverstand vollständig ersetzt. Nur wer Phrase UND Gerät
 * verliert, verliert die Daten; dafür gibt es den Export (§32).
 */
export async function resetHealthKey(phrase: string): Promise<KeyOutcome> {
  // Geleert wird der Serverstand, weil alles noch auf dem Gerät liegt. Vor dem Bestand eines anderen Kontos stimmt das nicht.
  const out = await outgoing('store')
  if (!out.ok) return { ok: false, reason: out.reason === 'foreign' ? 'failed' : out.reason }

  const salt = newSalt()
  const key = await deriveKey(phrase, salt)
  if (!key) return { ok: false, reason: 'failed' }
  const verifier = await makeVerifier(key)
  if (!verifier) return { ok: false, reason: 'failed' }

  if (!(await keepConsents(out.supabase, out.userId))) return { ok: false, reason: 'failed' }
  // Erst die alten Zeilen weg — sie sind mit dem alten Schlüssel
  // verschlüsselt und nach dem Wechsel für niemanden mehr lesbar.
  const { error: wipeError } = await out.send((supabase) => supabase.from('health_entries').delete().eq('owner_id', out.userId))
  if (wipeError) return { ok: false, reason: 'failed' }
  const { error } = await out.send((supabase) => supabase.from('accounts').update({ health_salt: salt, health_verifier: verifier }).eq('id', out.userId))
  if (error) return { ok: false, reason: 'failed' }
  await sweepOld(out)
  await putHealthKey(out.userId, key)
  noteDrop(out.userId, false)
  await confirmHere(out.userId, key)
  // Der nächste Abgleich schreibt alles neu: ohne Stand gilt «alles ist neu».
  writeHealthRun(null)
  return { ok: true, key }
}

/**
 * Die Zweitschrift widerrufen: alle verschlüsselten Zeilen auf dem Server löschen — ohne Phrase möglich. Führt der Server
 * den Widerruf (`healthWithdrawal.ts`), nimmt er danach von keinem Gerät mehr etwas an; sonst wird nur gelöscht.
 */
export async function dropHealthOnServer(): Promise<boolean> {
  // Vorgemerkt, bis es bestätigt ist: Ohne Netz holt es der nächste Lauf nach, statt danach wieder hochzuladen.
  noteDrop(storedUser()?.id, true)
  const out = await outgoing('account')
  if (!out.ok || !(await keepConsents(out.supabase, out.userId))) return false
  if ((await withdrawHealth(out)) === false) return false
  const { error } = await out.send((supabase) => supabase.from('health_entries').delete().eq('owner_id', out.userId))
  if (error) return false
  await out.send((supabase) => supabase.from('accounts').update({ health_salt: null, health_verifier: null }).eq('id', out.userId))
  await sweepOld(out)
  writeHealthRun(null)
  noteDrop(out.userId, false)
  return true
}

/** Hat dieses Konto hier gesagt, die Zweitschrift solle weg, und der Server hat es noch nicht bestätigt? */
export function dropPending(userId = storedUser()?.id): boolean {
  try {
    return userId != null && localStorage.getItem(`${DROP_PENDING}:${userId}`) != null
  } catch {
    return false
  }
}
/** Wieder erlaubt: Was vorgemerkt war, gilt nicht mehr. */
export const forgetDrop = (): void => noteDrop(storedUser()?.id, false)
function noteDrop(userId: string | undefined, open: boolean): void {
  if (!userId) return
  try {
    if (open) setWithReserve(`${DROP_PENDING}:${userId}`, new Date().toISOString())
    else localStorage.removeItem(`${DROP_PENDING}:${userId}`)
  } catch {
    /* Dann gilt es nur für diesen Versuch. */
  }
}

/** Der Inhalt einzelner Zeilen, nur zum Anzeigen: nichts davon kommt auf das Gerät. `null`: der Server hat nicht geantwortet. */
export async function readHealthRows(key: HealthKeys, athleteId: string, ids: string[]): Promise<Map<string, { at: string; data: unknown }> | null> {
  const out = await outgoing('store')
  if (!out.ok) return null
  const found = new Map<string, { at: string; data: unknown }>()
  for (let i = 0; i < ids.length; i += PAYLOADS) {
    const { data, error } = await out.supabase.from('health_entries').select('entry_id, payload, updated_at').eq('owner_id', out.userId).eq('athlete_id', rowId(athleteId)).in('entry_id', ids.slice(i, i + PAYLOADS))
    if (error || !data) return null
    for (const row of data) found.set(String(row.entry_id), { at: String(row.updated_at), data: ((await decryptJson(key, String(row.payload))) as { d?: unknown } | null)?.d })
  }
  return found
}

export interface HealthSyncReport {
  ok: boolean
  pushed: number
  pulled: number
  /** Zeilen, die sich nicht entschlüsseln liessen — fremder Schlüssel oder beschädigt. */
  unreadable: number
  /** Sicherungen mit der anderen Fassung eines Eintrags, die noch niemand gespeichert oder verworfen hat: so lange ist nicht alles abgeglichen. */
  kept: number
  /**
   * `other_account`: der Bestand auf diesem Gerät gehört zu einem anderen Konto — wie beim Abgleich (`sync.ts`).
   * `locked`: am Konto gilt inzwischen ein anderer Schlüssel oder keiner.
   * `update_required`: der Server nimmt von dieser App-Fassung nichts mehr an.
   * `withdrawn`: die Zweitschrift ist widerrufen, für das Konto oder eine Person. Dafür geht nichts hinaus und nichts herein.
   * `person_other`: unter der Kennung einer Person liegen dort die Angaben eines anderen Menschen. Für sie ruht es, alle anderen sind abgeglichen.
   * `person_waits`: zu einer Person nimmt das Konto nichts an, weil es sie dort nicht gibt. Alle anderen sind abgeglichen.
   */
  reason: null | 'unavailable' | 'not_signed_in' | 'locked' | 'failed' | 'other_account' | 'update_required' | 'self_unknown' | 'person_waits' | 'person_other' | 'withdrawn'
}

const keptHere = (): number => readUnsent().filter(isVersionCopy).length
const fail = (reason: HealthSyncReport['reason']): HealthSyncReport => ({ ok: false, pushed: 0, pulled: 0, unreadable: 0, kept: keptHere(), reason })

/** Eine Zeile ohne ihren Inhalt. */
interface Head {
  athlete_id: string
  entry_id: string
  updated_at: string
  deleted_at: string | null
  device_id: string
}
/** Eine lebende Zeile, geöffnet. */
interface Opened {
  id: string
  at: string
  entryId: string
  data: unknown
}

const HEADS = 1000
/** Mit Inhalt: ein Foto kann 256 kB gross sein. */
const PAYLOADS = 20
/** So oft beginnt ein Lauf von vorn, wenn ihm ein anderes Gerät dazwischenschreibt. */
const PASSES = 6

/**
 * Einmal abgleichen.
 *
 * ZWEI GERÄTE ZUGLEICH sind der Normalfall, nicht die Ausnahme. Darum schreibt
 * ein Lauf eine Zeile nur, wenn sie noch so dasteht, wie er sie gelesen hat;
 * sonst liest er neu und führt wieder zusammen. Geht das nach `PASSES`
 * Durchgängen nicht auf, meldet er einen Fehler, statt still aufzuhören.
 *
 * DIE EINWILLIGUNG ZUERST: ein Widerruf steht auf dem Server, bevor dieses
 * Gerät die Zeilen liest, die er räumt; und wer Einträge geschrieben hat, sieht
 * danach nach, ob inzwischen ein Widerruf kam. Eines von beiden trifft immer.
 * Was unter eine unklare Zusage fällt, bleibt, wo es ist (`domain/healthConsent.ts`).
 *
 * GELÖSCHTES gilt, bis der Server es weiss: bis dahin holt keine Zeile den
 * Eintrag zurück, die so dasteht, wie dieses Gerät sie kannte.
 * Danach heisst eine lebende Zeile, dass ihn jemand zurückgeholt hat.
 *
 * BEIDE GEÄNDERT: keine Fassung geht verloren (`health/bothVersions.ts`). Die hiesige
 * bleibt, die andere wird erst gesichert und dann überschrieben. Eine Löschung gilt
 * der Fassung, die der Löschende kannte; hat jemand den Eintrag inzwischen geändert,
 * bleibt er. Nicht zu sichern oder unter unklarer Zusage: dann bleibt alles, wie es ist.
 *
 * GELÖSCHTE PERSONEN gleicht der Lauf nicht mehr ab, auch wenn dieses Gerät sie
 * noch führt; ihre Zeilen räumt er am Ende (`healthPerson.ts`).
 *
 * `read` gibt den Bestand, wie er gerade ist: der Mensch arbeitet weiter,
 * während der Lauf auf das Netz wartet.
 */
export async function syncHealthOnce(read: () => StoredData, key: HealthKeys, onMerge: (athleteId: string, incoming: IncomingHealth[]) => number): Promise<HealthSyncReport> {
  const before = versionRefusals()
  const report = await syncHealth(read, key, onMerge)
  return !report.ok && report.reason !== 'other_account' && versionRefusals() > before ? { ...report, reason: 'update_required' } : report
}

async function syncHealth(read: () => StoredData, key: HealthKeys, onMerge: (athleteId: string, incoming: IncomingHealth[]) => number): Promise<HealthSyncReport> {
  if (!isSupabaseConfigured()) return fail('unavailable')
  const supabase = await getSupabase()
  if (!supabase) return fail('unavailable')
  const { data: auth } = await supabase.auth.getUser()
  const uid = auth.user?.id
  if (!uid) return fail('not_signed_in')
  if (foreignHere()) return fail('other_account')
  if (await halfDeleted(supabase, auth.user)) return fail('failed')
  // Zuerst, was der Mensch schon gesagt hat.
  if (dropPending(uid)) return fail((await dropHealthOnServer()) ? 'locked' : 'failed')
  // Auf einem anderen Gerät neu angelegt oder gelöscht: mit dem alten Schlüssel Geschriebenes könnte niemand mehr lesen.
  if ((await keyStands(supabase, uid, key)) === false) return fail('locked')
  // Fehlen dort Zeilen, weil jemand widerrufen hat, hat sie niemand «dort gelöscht»: Hier bleibt alles, und es geht nichts hinaus.
  const gate = { send: through('store', supabase, uid) }
  const proof = await healthProof(gate)
  if (proof === 'failed') return fail('failed')
  if (proof?.at && read().athletes.every((a) => proof.of(a.id))) return fail('withdrawn')
  claimStore(uid)
  // Abgemeldet oder alles gelöscht, während der Lauf wartet: dann rührt er nichts mehr an.
  const epoch = readEpoch() ?? renewEpoch()
  const look = await findSelf(supabase, uid, read)
  if (look !== 'ok') return fail(look === 'unsure' ? 'self_unknown' : 'failed')
  const people = standing()
  // Auch nicht, wenn inzwischen ein anderer Bestand hier liegt: dort heisst die erste Person gleich.
  const holds = () => readEpoch() === epoch && storedUser()?.id === uid && standing() === people

  const device = deviceId()
  unparkHealthRun(uid, read().athletes.map((a) => a.id))
  notePeople(read().athletes)
  const known = readHealthRun()
  const metaId = await opaqueId(key, 'meta')
  if (!metaId) return fail('failed')
  const report = { pushed: 0, pulled: 0 }
  const unreadable = new Set<string>()
  /** Während des Laufs hat ein anderes Gerät den Schlüssel gewechselt oder gelöscht. */
  let locked = false
  /** Ein Widerruf kam während des Laufs: Der Server weist ab. */
  let withdrawn = false
  /** Eine andere Fassung liess sich nicht sichern. Überschrieben ist nichts, abgeglichen aber auch nicht. */
  let stuck = false
  /** Personen, zu denen der Server nichts annimmt, solange ihr Dokument dort fehlt (409). Hier bleibt alles, wie es ist. */
  const refusedPeople = new Set<string>()
  /** Davon: Unter ihrer Kennung liegen dort die Angaben eines anderen Menschen. Zu ihr geht nichts hinaus und nichts herein. */
  const otherPeople = new Set<string>()

  const scope = scopeOf(supabase, uid, read, holds)
  const table = () => supabase.from('health_entries')
  /** Mit der Zusage an jedem Eintrag, auch an denen einer älteren Fassung. */
  const athlete = (id: string) => {
    const found = read().athletes.find((a) => a.id === id)
    return found && { ...found, health: labelled(found.health) }
  }
  const seal = (entryId: string, data: unknown) => encryptJson(key, { e: entryId, d: data })
  // Nur, was dieser Lauf abgleicht: der Abgleich der Dokumente räumt daneben vielleicht eine gelöschte Person.
  const save = () => holds() && writeHealthRun({ ...readHealthRun(), ...Object.fromEntries(read().athletes.flatMap((a) => (known[a.id] ? [[a.id, known[a.id]]] : []))) })

  /** Eine Zeile schreiben, wenn sie noch so dasteht wie gelesen. Gibt ihr neues `updated_at`; `null`: jemand war schneller. */
  const rewrite = async (athleteId: string, id: string, seen: string, change: { payload?: string; deleted_at?: null }): Promise<string | null | 'failed'> => {
    if (!holds()) return 'failed'
    const { data, error } = await table().update({ ...change, device_id: device }).eq('owner_id', uid).eq('athlete_id', rowId(athleteId)).eq('entry_id', id).eq('updated_at', seen).select('updated_at')
    withdrawn ||= refusedByWithdrawal(error)
    return error || !data ? 'failed' : data[0] ? String(data[0].updated_at) : null
  }
  const keyHolds = async (): Promise<boolean> => {
    const stands = await keyStands(supabase, uid, key)
    locked = stands === false
    return stands === true
  }
  /**
   * Zeilen anlegen, die es noch nicht gibt. Zurück kommt, welche es wurden.
   *
   * DER SCHLÜSSEL wird davor und danach geprüft: legt ein anderes Gerät gerade
   * eine neue Phrase fest, leert es den Server, und was dieser Lauf danach noch
   * anlegte, könnte niemand mehr lesen. Kommt der Wechsel genau während des
   * Schreibens, räumt der Lauf seine Zeilen wieder; ihre Kennungen stammen aus
   * dem alten Schlüssel, also trifft das keine neuen. Nur hier entstehen Zeilen:
   * alles andere ändert solche, die nach dem Wechsel weg sind.
   */
  const insert = async (athleteId: string, rows: { entry_id: string; payload: string; deleted_at?: string }[]): Promise<Map<string, string> | null> => {
    // Während des Laufs gelöscht: die Zeile mit dem Schlüssel kann dann fehlen, und das hiesse sonst «gilt».
    if (await halfDeleted(supabase, (await supabase.auth.getUser()).data.user)) return null
    if (!(await keyHolds()) || !holds()) return null
    const { data, error } = await table()
      .upsert(rows.map((row) => ({ owner_id: uid, athlete_id: rowId(athleteId), deleted_at: null, ...row, device_id: device })), { onConflict: 'owner_id,athlete_id,entry_id', ignoreDuplicates: true })
      .select('entry_id, updated_at, deleted_at')
    if (!(await keyHolds())) {
      if (locked && holds()) await table().delete().eq('owner_id', uid).eq('athlete_id', rowId(athleteId)).in('entry_id', rows.map((row) => row.entry_id))
      return null
    }
    withdrawn ||= refusedByWithdrawal(error)
    if (error?.code === REFUSED) refusedPeople.add(athleteId)
    // Statt der Zeile kann ein früherer Vermerk dastehen (gelöscht vor einem Widerruf): Das ist nicht angelegt, der nächste Durchgang liest ihn.
    const buried = new Set(rows.flatMap((row) => (row.deleted_at ? [row.entry_id] : [])))
    return error || !data ? null : new Map(data.filter((row) => row.deleted_at == null || buried.has(String(row.entry_id))).map((row) => [String(row.entry_id), String(row.updated_at)]))
  }
  const open = async (athleteId: string, ids: string[]) => {
    const { data, error } = await table().select('entry_id, payload, updated_at, deleted_at').eq('owner_id', uid).eq('athlete_id', rowId(athleteId)).in('entry_id', ids)
    return error || !data ? null : data.map((row) => ({ id: String(row.entry_id), payload: String(row.payload), at: String(row.updated_at), deleted: row.deleted_at != null }))
  }
  /** Alle Zeilen des Kontos ohne Inhalt, seitenweise: der Server gibt auf einmal nur einen Teil heraus. */
  const allHeads = async (): Promise<Map<string, Map<string, Head>> | null> => {
    const out = new Map<string, Map<string, Head>>()
    for (let n = 0; ; ) {
      const { data, error } = await table().select('athlete_id, entry_id, updated_at, deleted_at, device_id').eq('owner_id', uid).order('athlete_id').order('entry_id').range(n, n + HEADS - 1)
      if (error || !data) return null
      if (data.length === 0) return out
      n += data.length
      for (const head of data as Head[]) {
        const id = localId(head.athlete_id)
        out.set(id, (out.get(id) ?? new Map<string, Head>()).set(head.entry_id, head))
      }
    }
  }

  /** Ob der Bestand das Eingearbeitete angenommen hat. Sonst (kein Platz, inzwischen fremd) ginge gleich der alte Stand hinaus. */
  const arrived = (athleteId: string, expected: StoredAthlete): boolean => {
    const now = athlete(athleteId)
    if (!now || !sameMeta(now.health, expected.health)) return false
    const versions = new Map(healthRecords(now).map((record) => [record.entryId, record.updatedAt]))
    const wanted = healthRecords(expected).filter((record) => record.kind !== 'meta')
    return versions.size === wanted.length + 1 && wanted.every((record) => versions.get(record.entryId) === record.updatedAt)
  }

  const versionCopies = () => readUnsent(uid).filter(isVersionCopy)
  /** Was inzwischen widerrufen ist, geht auch aus diesen Sicherungen, und leere bleiben nicht liegen. */
  const tidyCopies = async () => {
    for (const copy of versionCopies()) {
      const data = await unsentData(copy.at)
      if (!data) continue
      const left = withoutRevoked(data, read().athletes)
      if (left.count === 0) await dropUnsent(copy.at)
      else if (left.data !== data) await keepUnsent({ ...copy, count: left.count }, left.data)
    }
  }
  /** Die fremden Fassungen auf diesem Gerät sichern, jede einmal. `false`: es ging nicht. */
  const keepVersions = async (owner: StoredAthlete, rows: Opened[]): Promise<boolean> => {
    const kept = (await Promise.all(versionCopies().map((copy) => unsentData(copy.at)))).filter((data) => data != null)
    const fresh = rows.filter((row) => !kept.some((data) => holdsVersion(data, owner.id, row)))
    const aside = fresh.length > 0 ? versionsAside(owner, fresh) : null
    if (!aside) return fresh.length === 0
    let time = Date.now()
    while (copiesHere().some((copy) => copy.at === new Date(time).toISOString())) time += 1
    const copy: VersionCopy = { at: new Date(time).toISOString(), count: aside.count, user: uid, owner: '', health: true }
    const saved = await keepUnsent(copy, aside.data)
    // Halb Gesichertes bleibt nicht liegen, und nichts, wenn inzwischen jemand abgemeldet oder alles gelöscht hat.
    if (!saved || !holds()) await dropUnsent(copy.at)
    return saved && holds()
  }

  type Step = 'ok' | 'again' | 'failed'

  /** Von wem der Datensatz ist, verschlüsselt darin mitgeführt: Name und Anlagezeitpunkte. */
  const whoOf = (data: unknown): unknown => (data as { who?: unknown } | null)?.who ?? null
  /** Personen, deren Datensatz das noch nicht sagt. */
  const unsigned = new Set<string>()

  /** Einwilligungen und Einstellungen eines Athleten: überall derselbe Stand, bevor ein Eintrag gelesen oder geschrieben wird. */
  const settle = async (athleteId: string, heads: ReadonlyMap<string, Head>): Promise<Step> => {
    const head = heads.get(metaId)
    // Die Person war im Konto geräumt und kommt zurück (`healthPerson.ts`): dass Zeilen fehlen, heisst dann nichts.
    if ((!head || head.deleted_at) && known[athleteId]) known[athleteId].rows = Object.fromEntries(Object.entries(known[athleteId].rows).filter(([id, row]) => row.mine === '' || heads.has(id)))
    if (head?.deleted_at) {
      // Eine zurückgeholte Person. Was ein Gerät ohne Phrase mit ihr zusammen als gelöscht vermerkt hat, lebt wieder.
      if (!holds()) return 'failed'
      // Was der Server davon schon geleert hat, geht ganz: Als Vermerk hiesse es «gelöscht», und es ginge auch hier.
      const { data: empty, error: stuckThere } = await table().delete().eq('owner_id', uid).eq('athlete_id', rowId(athleteId)).eq('deleted_at', head.deleted_at).eq('payload', EMPTIED).neq('entry_id', metaId).select('entry_id')
      if (stuckThere || !empty) return 'failed'
      for (const row of empty) delete known[athleteId]?.rows[String(row.entry_id)]
      const { data, error } = await table().update({ deleted_at: null, device_id: device }).eq('owner_id', uid).eq('athlete_id', rowId(athleteId)).eq('deleted_at', head.deleted_at).neq('entry_id', metaId).select('entry_id')
      if (error || !data) return 'failed'
    }
    const last = known[athleteId]?.meta ?? null
    let theirs: ServerMeta | null = head && last?.at === head.updated_at ? last : null
    let seen = head?.updated_at ?? null
    if (head && !theirs) {
      const rows = await open(athleteId, [metaId])
      if (!rows) return 'failed'
      if (!rows[0]) return 'again'
      seen = rows[0].at
      const data = ((await decryptJson(key, rows[0].payload)) as { d?: unknown } | null)?.d
      const meta = metaOf(data)
      // Dieses Gerät hatte mit der Zeile noch nichts gemeinsam: Gehört sie derselben Person? Jeder frische Bestand nennt seine
      // erste gleich. Steht es nicht dabei (ältere App), sagt es das Dokument im Konto, falls es eines gibt.
      const now = last ? undefined : athlete(athleteId)
      if (now) {
        let owner = whoOf(data)
        if (!owner) {
          const { data: found, error } = await supabase.from('athlete_documents').select('document').eq('owner_id', uid).eq('athlete_id', rowId(athleteId)).maybeSingle()
          if (error) return 'failed'
          owner = (found as { document?: unknown } | null)?.document ?? null
          unsigned.add(athleteId)
        }
        if (namedOther(now, owner)) {
          refusedPeople.add(athleteId)
          otherPeople.add(athleteId)
          return 'ok'
        }
      }
      // Beschädigt: was hier steht, ersetzt es.
      if (!meta) {
        if (rows[0].payload !== EMPTIED) unreadable.add(`${athleteId}/${metaId}`)
      }
      else theirs = { ...meta, at: seen }
    }
    const mine = athlete(athleteId)
    if (!mine) return 'ok'
    // Fehlt hier eine Einwilligung, die schon gemeinsam war, dann war die Person weg und ist neu gekommen: der
    // gemerkte Stand ist der von damals und sagt nicht, was sich hier geändert hat.
    const was = last?.consents.some((c) => !mine.health.consents.some((x) => x.category === c.category)) ? null : last
    // Dieses Gerät vergisst nicht, was es einmal wusste, gleich was der Bestand oder der Server davon noch trägt.
    const memories = readMemory(uid)
    const memory = memories[athleteId]
    let consents = mergeConsents(mergeConsents(mine.health.consents, memory?.consents ?? []), last?.consents ?? [])
    // Ein neuer Schlüssel hat den Serverstand ersetzt: was dort nicht bestätigt ist, könnte widerrufen sein.
    if (memory?.key && memory.key !== metaId) consents = doubtUnconfirmed(consents, theirs?.consents ?? [], keyChange(metaId))
    // Als Kopie aus einer Datei aufgenommen: ein Widerruf am Original trifft auch sie.
    if (waitsFromFile(consents)) consents = recognised(consents, othersKnow(memories, athleteId))
    if (theirs && (memory?.key || last)) {
      const notes = [...(memory?.shares ?? []), ...(theirs.shares ?? [])]
      for (const c of theirs.consents) if (rewritten(consents.find((x) => x.category === c.category), c)) noteRetraction(athleteId, c.category, notes.flatMap((n) => (n.category === c.category ? [n.e] : [])))
    }
    const here = { consents, shares: memory?.shares, trainingKcalPerDay: mine.health.trainingKcalPerDay, updatedAt: mine.health.updatedAt }
    const next = theirs ? settleMeta(here, was, theirs) : here
    let moved = false
    if (!holds()) return 'failed'
    const incoming: IncomingHealth[] = [{ entryId: 'meta', deleted: false, data: metaData(next) }]
    const expected = mergeHealth(mine, incoming)
    if (expected.changed > 0) {
      report.pulled += onMerge(athleteId, incoming)
      if (!arrived(athleteId, expected.athlete)) return 'failed'
      moved = true
      // Was dabei ging, hat hier niemand gelöscht: ein Widerruf hat es geräumt. Die Marke dafür ist keine Löschung,
      // die der Server noch erfahren müsste — sonst träfe sie, was nach neuer Einwilligung dort steht.
      const left = new Set(healthRecords(expected.athlete).map((record) => record.entryId))
      const rows = { ...known[athleteId]?.rows }
      for (const { entryId } of healthRecords(mine)) {
        const id = left.has(entryId) ? null : await opaqueId(key, entryId)
        if (id) rows[id] = { at: rows[id]?.at ?? '', mine: '' }
      }
      known[athleteId] = { meta: was, rows }
      save()
    }
    // Auch, wenn nur eine zurückgeholte Person noch als gelöscht vermerkt ist.
    const shared = forServer(next)
    if (!theirs || !asStored(shared, theirs) || head?.deleted_at || unsigned.has(athleteId)) {
      const person = athlete(athleteId) ?? mine
      const payload = await seal('meta', { ...metaData(shared), who: { name: person.name, createdAt: person.createdAt, origins: birthsOf(person) } })
      if (!payload) return 'failed'
      const at = seen ? await rewrite(athleteId, metaId, seen, { payload, deleted_at: null }) : ((await insert(athleteId, [{ entry_id: metaId, payload }])) ?? 'failed')
      if (at === 'failed') return at
      const written = typeof at === 'string' ? at : at?.get(metaId)
      if (!written) return 'again'
      seen = written
      unsigned.delete(athleteId)
      report.pushed += 1
      moved = true
    }
    known[athleteId] = { rows: known[athleteId]?.rows ?? {}, meta: { ...metaData(shared), at: seen! } }
    remember(athleteId, { ...next, key: metaId }, uid)
    save()
    return moved ? 'again' : 'ok'
  }

  /** Die Einträge eines Athleten. `wrote`: hier wurde etwas geschrieben, das ein Widerruf von anderswo treffen könnte. */
  const exchange = async (athleteId: string, heads: Map<string, Head>): Promise<Step | 'wrote'> => {
    const last: Record<string, SentRow> = known[athleteId]?.rows ?? {}
    const wantedAgain = wantedBack(athleteId)
    const ids = new Map<string, string>()
    const idOf = async (entryId: string) => {
      const id = ids.get(entryId) ?? (await opaqueId(key, entryId))
      if (id) ids.set(entryId, id)
      return id
    }
    const before = athlete(athleteId)
    if (!before) return 'ok'
    const here = new Map<string, string>()
    for (const { entryId } of healthRecords(before)) {
      const id = await idOf(entryId)
      if (!id) return 'failed'
      here.set(id, entryId)
    }

    // --- Holen: was neu ist oder hier fehlt. Eine gelöschte Zeile braucht dafür nicht geöffnet zu werden. ---
    /** Welche Fassung jede Zeile auf dem Server trägt. */
    const there = new Map<string, KnownRow>()
    const buried: { id: string; entryId: string; at: string }[] = []
    const wanted: string[] = []
    const noteBuried = (id: string, at: string) => {
      there.set(id, { at, mine: '' })
      if (last[id]?.at !== at && here.has(id)) buried.push({ id, entryId: here.get(id)!, at })
    }
    for (const [id, head] of heads) {
      if (id === metaId) continue
      if (head.deleted_at) noteBuried(id, head.updated_at)
      else if (last[id]?.at === head.updated_at && (here.has(id) || (last[id].held && last[id].day != null && !wantedAgain.has(id)))) there.set(id, last[id])
      else wanted.push(id)
    }
    const opened: Opened[] = []
    for (let i = 0; i < wanted.length; i += PAYLOADS) {
      const rows = await open(athleteId, wanted.slice(i, i + PAYLOADS))
      if (!rows) return 'failed'
      for (const { id, payload, at, deleted } of rows) {
        if (deleted) {
          noteBuried(id, at)
          continue
        }
        const envelope = (await decryptJson(key, payload)) as { e?: unknown; d?: unknown } | null
        // Ein fremder Schlüssel oder ein beschädigter Block. Nicht abbrechen: die übrigen Zeilen sind davon unberührt,
        // und der Bildschirm nennt die Zahl, statt sie zu verschweigen.
        if (!envelope || typeof envelope.e !== 'string') {
          unreadable.add(`${athleteId}/${id}`)
          there.set(id, { at, mine: '?' })
          continue
        }
        opened.push({ id, at, entryId: envelope.e, data: envelope.d })
        there.set(id, { at, mine: String((envelope.d as { updatedAt?: unknown } | null)?.updatedAt ?? '?') })
      }
    }

    // --- Sichern: was hier UND dort geändert wurde. Vor dem Einarbeiten, denn das darf nicht warten. ---
    const ready = athlete(athleteId)
    if (!ready) return 'ok'
    // Der Kopf wurde früher gelesen als der Inhalt: hat inzwischen jemand anderes die Zeile geschrieben, ist nicht bekannt, wer.
    const writer = (id: string, at: string): string => (heads.get(id)!.updated_at === at ? heads.get(id)!.device_id : '')
    const byUs = (id: string, at: string): boolean => writer(id, at) === device
    /** Ob dieser Eintrag hier und dort verschieden geändert ist. */
    const clash = (owner: StoredAthlete, { id, at, entryId, data }: Opened): boolean => {
      const own = healthRecords(owner).find((record) => record.entryId === entryId)
      return own != null && changedBy(last[id], own.updatedAt, at, there.get(id)!.mine, byUs(id, at)) === 'both' && !sameContent(own.data, data)
    }
    const valid = (owner: StoredAthlete, entryId: string, data: unknown) => recordStanding(owner.health, entryId, data) === 'valid'
    const aside = opened.filter((row) => clash(ready, row) && valid(ready, row.entryId, row.data))
    const saved = new Set((await keepVersions(ready, aside)) ? aside : [])
    // Während des Sicherns widerrufen: dann bleibt es auch dort nicht.
    if (aside.length > 0) await tidyCopies()

    // --- Einarbeiten: ab hier ohne Warten, gegen den Bestand, wie er jetzt ist. ---
    const now = athlete(athleteId)
    if (!now) return 'ok'
    if (!holds()) return 'failed'
    const marks = deletedEntries(now)
    const back = restoredEntries(now)
    const otherVersion = changedSinceDrop(athleteId)
    const local = new Map(healthRecords(now).map((record) => [record.entryId, record.updatedAt]))
    /** Zeilen, an denen dieser Lauf nichts ändert: es ist noch nicht entschieden, oder die andere Fassung ist nicht gesichert. */
    const waiting = new Set<string>()
    let late = false
    const incoming: IncomingHealth[] = []
    // Beim ersten Lauf nach einer älteren Fassung: was hier schon einmal war (`healthRun.ts`). Belegt ist es, wenn die
    // Zeile von damals ist oder von diesem Gerät; das sagt der Server. Bei einer späteren von einem anderen Gerät bleibt
    // ein Verdacht: es hat auch hochgeladen, was hier unverändert liegt, schickte also wohl alles noch einmal, oder ihr
    // Eintrag gibt sich als älter aus. Diese Zeit setzt die Uhr jenes Geräts, sie belegt nichts: der Eintrag kann neu
    // sein. Ein Verdacht reicht zum Fragen, nie zum Löschen.
    const since = seenBefore()
    const repeats = new Set(opened.flatMap(({ id, at, entryId }) => (since != null && at > since && there.get(id)!.mine === local.get(entryId) ? [writer(id, at)] : [])).filter(Boolean))
    const seen = seenHere(athleteId)
    const wasHere = ({ id, at, entryId, data }: Opened): 'proven' | 'repeated' | 'perhaps' | null => {
      // Eine Peak Week braucht keine Einwilligung und hinterlässt sonst keine Spur.
      if (since == null || last[id] || !(seen || categoryOf(entryId) == null)) return null
      const by = writer(id, at)
      if (at <= since || (by !== '' && by === device)) return 'proven'
      if (repeats.has(by)) return 'repeated'
      return String((data as { updatedAt?: unknown } | null)?.updatedAt ?? '') > since ? null : 'perhaps'
    }
    const left = leftHere(athleteId)
    const missing = new Set<HealthCategory>()
    // Gelöscht dort, und hier danach ausdrücklich zurückgeholt: dann gilt das.
    // Ebenso, wenn er hier seit dem gemeinsamen Stand geändert wurde: wer dort löschte, kannte diese Fassung nicht.
    for (const { id, entryId, at } of buried) {
      if (!unknownToDeleter(last[id], local.get(entryId)) && !((back.get(entryId) ?? '') > at)) incoming.push({ entryId, deleted: true, data: null })
    }
    for (const row of opened) {
      const { id, at, entryId, data } = row
      // Hat jemand die Zeile geändert, seit hier «Endgültig löschen» gesagt wurde, galt das nicht ihr.
      const gone = otherVersion(id, at) ? undefined : marks.get(entryId)
      const was = wasHere(row)
      // Ohne Stand entscheidet der Zeitpunkt der Zeile; im Zweifel bleibt der Eintrag.
      const version = there.get(id)!.mine
      // Dort geändert, seit dieses Gerät die Zeile kannte: gelöscht wurde hier eine andere Fassung.
      const unseen = last[id] != null && !last[id].held && !knewRow(last[id], at, version, byUs(id, at))
      if (gone && unseen) {
        const standing = recordStanding(now.health, entryId, data)
        // Unter einem Widerruf räumt ihn der Schritt unten; ist die Zusage unklar, bleibt er dort, bis der Mensch antwortet.
        if (standing === 'open') waiting.add(id)
        if (standing === 'valid') incoming.push({ entryId, deleted: false, data })
        continue
      }
      if (gone && (last[id] ? last[id].mine !== '' || last[id].sent?.includes(version) : gone > at || was === 'proven' || was === 'repeated')) continue
      // Hier fehlt es, und niemand weiss, warum. Unter einem Widerruf räumt es der Schritt unten.
      if (!gone && !local.has(entryId) && !wantedAgain.has(id) && (last[id]?.held || (was && !left.has(entryId)))) {
        if (recordStanding(now.health, entryId, data) === 'ended') continue
        // Hat seit der Frage jemand die Zeile geändert, ist auch sie nicht mehr die von damals.
        const sure = last[id]?.held ? last[id].sure && last[id].at === at : was === 'proven'
        there.set(id, { at, mine: '?', held: entryId, day: dayOf(data), ...(sure ? { sure } : {}) })
        const category = categoryOf(entryId)
        if (!last[id] && category) missing.add(category)
        continue
      }
      if (clash(now, row)) {
        const own = healthRecords(now).find((record) => record.entryId === entryId)!
        const standing = recordStanding(now.health, entryId, data)
        if (standing === 'open' || !valid(now, entryId, own.data)) {
          waiting.add(id)
          continue
        }
        if (standing === 'valid' && !saved.has(row)) {
          waiting.add(id)
          // Erst während des Sicherns hier geändert: der nächste Durchgang sichert es.
          if (aside.includes(row)) stuck = true
          else late = true
          continue
        }
        // Die hiesige geht gleich hinaus, auch wenn beide dieselbe Zeit tragen.
        there.set(id, { at, mine: '?' })
      }
      const by = local.has(entryId) ? changedBy(last[id], local.get(entryId) ?? null, at, version, byUs(id, at)) : 'there'
      const same = by === 'both' && !clash(now, row)
      incoming.push({ entryId, deleted: false, data, ...(same ? {} : { wins: by === 'there' }) })
    }
    // Fehlt eine Kategorie ganz, war es vielleicht ein Widerruf, den die ältere Fassung wieder verlor: ihre Einwilligung
    // ist hier unklar. Wer sie erst seither leer gemacht hat, Eintrag für Eintrag, hat nicht widerrufen.
    const kept = new Set([...local.keys(), ...marks.keys(), ...incoming.flatMap((row) => (row.deleted ? [] : [row.entryId]))].map(categoryOf))
    const doubted = doubtMissing(now.health, [...missing].filter((category) => !kept.has(category)), since ?? '')
    if (doubted !== now.health) incoming.push({ entryId: 'meta', deleted: false, data: { consents: doubted.consents, trainingKcalPerDay: doubted.trainingKcalPerDay } })
    const expected = mergeHealth(now, incoming)
    if (expected.changed > 0) {
      report.pulled += onMerge(athleteId, incoming)
      if (!arrived(athleteId, expected.athlete)) return 'failed'
    }
    // Sofort gemerkt, nicht erst nach dem Schreiben: reisst der Lauf dabei ab, weiss der nächste sonst nicht, welche
    // Fassung dieses Gerät vor sich hatte, und eine Löschung träfe auch eine spätere, die hier nie zu sehen war.
    const taken = new Map(healthRecords(athlete(athleteId) ?? now).map((record) => [record.entryId, record.updatedAt]))
    const shared = opened.flatMap(({ id, at, entryId }): [string, SentRow][] => {
      const row = there.get(id)!
      return !waiting.has(id) && !row.held && row.mine !== '?' && taken.get(entryId) === row.mine ? [[id, { at, mine: row.mine }]] : []
    })
    const note = (rows: [string, SentRow][]) => {
      if (rows.length === 0) return
      known[athleteId] = { ...known[athleteId], rows: { ...known[athleteId]?.rows, ...Object.fromEntries(rows) } }
      save()
    }
    note(shared)

    // --- Schreiben: was der Server nicht so hat wie dieses Gerät. ---
    const own = athlete(athleteId)
    if (!own) return 'ok'
    const served = new Map(opened.map((row) => [row.entryId, row]))
    for (const record of healthRecords(own)) {
      const row = served.get(record.entryId)
      if (row && lacksGrant(record, row.data)) there.set(row.id, { at: row.at, mine: '?' })
    }
    const versions = new Map<string, string>()
    const records = healthRecords(own).filter((record) => record.kind !== 'meta' && recordStanding(own.health, record.entryId, record.data) === 'valid')
    for (const { entryId } of records) {
      const id = await idOf(entryId)
      if (!id) return 'failed'
      if (there.has(id)) versions.set(entryId, there.get(id)!.mine)
    }
    let again = late
    let wrote = 0
    // Was hier liegt und beim letzten Lauf auch dort stand, und jetzt fehlt die Zeile (`healthRun.ts`): das erfragt, wer
    // antworten kann, statt dass es still wiederkommt.
    const lost = new Map<string, KnownRow>()
    for (const { kind, entryId, data } of healthRecords(own)) {
      const id = kind === 'meta' ? null : await idOf(entryId)
      const was = id && !heads.has(id) && !there.has(id) ? last[id] : undefined
      if (id && was && was.mine !== '') lost.set(id, { at: was.at, mine: was.mine, held: entryId, lost: true, day: dayOf(data) })
    }
    // Die Seiten der Köpfe können sich beim Lesen verschieben: erst nachsehen, dann fragen.
    const unasked = [...lost.keys()].filter((id) => !last[id].lost)
    for (let i = 0; i < unasked.length; i += 100) {
      const { data, error } = await table().select('entry_id').eq('owner_id', uid).eq('athlete_id', rowId(athleteId)).in('entry_id', unasked.slice(i, i + 100))
      if (error || !data) return 'failed'
      if (data.length > 0) return 'again'
    }
    const fresh: HealthRecord[] = []
    const plan = planHealthPush(records, versions).filter((record) => !waiting.has(ids.get(record.entryId)!))
    // Vor dem Schreiben gemerkt: geht die Antwort verloren, erkennt der nächste Lauf dort die eigene Fassung.
    const sending = plan.flatMap((record): [string, SentRow][] => {
      const id = ids.get(record.entryId)!
      if (!record.updatedAt || lost.has(id)) return []
      const was: SentRow = known[athleteId]?.rows[id] ?? { at: '', mine: '' }
      const stood = (served.get(record.entryId)?.data as { updatedAt?: unknown } | null | undefined)?.updatedAt
      return [[id, { ...was, sent: [...new Set([...(was.sent ?? []), ...(typeof stood === 'string' ? [stood] : []), record.updatedAt])] }]]
    })
    note(sending)
    /** Abgeschickt, aber nicht angenommen: es gilt weiter der Stand von vorher. */
    const refused = new Map(sending)
    // Was dort ausdrücklich gelöscht ist und hier neu erfasst: erst den Vermerk aufheben, dann neu anlegen.
    const closed = proof ? plan.map((record) => ids.get(record.entryId)!).filter((id) => there.get(id)?.mine === '') : []
    for (let i = 0; i < closed.length; i += 100) {
      const some = closed.slice(i, i + 100)
      if (!(await reopenEntries(gate, athleteId, some))) return 'failed'
      const { data, error } = await table().select('entry_id').eq('owner_id', uid).eq('athlete_id', rowId(athleteId)).in('entry_id', some)
      if (error || !data) return 'failed'
      for (const id of some) if (!data.some((row) => row.entry_id === id)) there.delete(id)
    }
    for (const record of plan) {
      const id = ids.get(record.entryId)!
      const row = there.get(id)
      if (!row) {
        if (!lost.has(id) || wantedAgain.has(id)) fresh.push(record)
        continue
      }
      const payload = await seal(record.entryId, record.data)
      if (!payload) return 'failed'
      const at = await rewrite(athleteId, id, row.at, { payload, deleted_at: null })
      if (at === 'failed') return at
      if (at === null) again = true
      else {
        there.set(id, { at, mine: record.updatedAt ?? '?' })
        refused.delete(id)
        wrote += 1
      }
    }
    for (let i = 0; i < fresh.length; i += 100) {
      const rows: { entry_id: string; payload: string }[] = []
      for (const record of fresh.slice(i, i + 100)) {
        const payload = await seal(record.entryId, record.data)
        if (!payload) return 'failed'
        rows.push({ entry_id: ids.get(record.entryId)!, payload })
      }
      const made = await insert(athleteId, rows)
      if (!made) return 'failed'
      if (made.size < rows.length) again = true
      for (const record of fresh.slice(i, i + 100)) {
        const at = made.get(ids.get(record.entryId)!)
        if (!at) continue
        there.set(ids.get(record.entryId)!, { at, mine: record.updatedAt ?? '?' })
        refused.delete(ids.get(record.entryId)!)
      }
      wrote += made.size
    }
    // Danach gefragt und hier gelöscht: der Vermerk kommt wieder hin, sonst fragte das nächste lange abwesende Gerät auch.
    const marked = deletedEntries(own)
    const buriedAgain: { entry_id: string; payload: string; deleted_at: string }[] = []
    for (const [id, { held, lost: asked }] of Object.entries(last)) {
      if (!held || !asked || !marked.has(held) || lost.has(id) || heads.has(id)) continue
      const payload = await seal(held, null)
      if (!payload) return 'failed'
      buriedAgain.push({ entry_id: id, payload, deleted_at: new Date().toISOString() })
    }
    for (let i = 0; i < buriedAgain.length; i += 100) {
      const rows = buriedAgain.slice(i, i + 100)
      const made = await insert(athleteId, rows)
      if (!made) return 'failed'
      if (made.size < rows.length) again = true
      for (const [id, at] of made) {
        there.set(id, { at, mine: '' })
        // Direkt geschrieben trägt ein Vermerk am Server nichts, auch nicht, was gelöscht ist.
        if (proof && (await eraseEntry(gate, athleteId, id, rows.find((row) => row.entry_id === id)!.payload, 'deleted')) === false) return 'failed'
      }
      wrote += made.size
    }
    report.pushed += wrote

    // --- Widerruf und Löschungen: auf dem Server bleibt kein Inhalt. ---
    const rows: HealthTable = {
      liveIds: async () => [...there].filter(([, row]) => row.mine !== '').map(([id]) => id),
      payloads: open,
      bury: async (_, id, payload, seenOnly) => {
        if (!holds()) return false
        const row = there.get(id)
        // Gelöscht wird die Fassung, die dieses Gerät gelesen hat oder nach der gefragt war: der Server vergleicht.
        const exact = row != null && (seenOnly || (row.held != null && !changedSinceDrop(athleteId)(id, row.at)))
        if (proof) {
          // `delete_health_entries` vergleicht nicht. Darum zuerst die Zeile belegen, wenn sie noch so dasteht: Wer sie vorher gelesen
          // hat, kommt danach nicht mehr dazwischen und liest neu. Offen bleibt nur, wer genau zwischen beiden Aufrufen liest UND schreibt.
          if (exact) {
            const at = await rewrite(athleteId, id, row.at, {})
            if (at === 'failed') return false
            if (at === null) {
              again = true
              return true
            }
            there.set(id, { ...row, at })
          }
          const erased = await eraseEntry(gate, athleteId, id, payload, seenOnly || row?.held ? 'deleted' : 'withdrawn')
          if (erased) there.set(id, { at: '', mine: '' })
          if (erased != null) return erased
        }
        const change = table().update({ payload, deleted_at: new Date().toISOString(), device_id: device }).eq('owner_id', uid).eq('athlete_id', rowId(athleteId)).eq('entry_id', id)
        const { data, error } = await (exact ? change.eq('updated_at', there.get(id)!.at) : change).select('updated_at')
        if (error || !data) return false
        if (data[0]) there.set(id, { at: String(data[0].updated_at), mine: '' })
        else again = true
        return true
      },
      spared: (id) => waiting.has(id) || changedSinceDrop(athleteId)(id, there.get(id)?.at),
    }
    const swept = await purgeWithdrawn(athlete(athleteId) ?? own, key, rows)
    if (swept == null) return 'failed'
    report.pushed += swept

    // Gemerkt wird, was hier und dort gleich steht oder dort gelöscht ist. Alles andere liest der nächste Lauf wieder.
    const stored = new Set(ids.values())
    // Was noch wartet, hat dieses Gerät nicht zur Kenntnis genommen: es gilt weiter der Stand von vorher.
    for (const id of waiting) {
      if (last[id]) there.set(id, last[id])
      else there.delete(id)
    }
    known[athleteId] = { ...known[athleteId], rows: Object.fromEntries([...lost, ...[...there].filter(([id, row]) => row.mine === '' || row.held || stored.has(id)), ...refused]) }
    save()
    return again ? 'again' : wrote > 0 ? 'wrote' : 'ok'
  }

  /** Ob die Einwilligungen noch so stehen, wie dieser Lauf sie kennt: dort für die Athleten, deren Einträge er schrieb, und hier. */
  const unchanged = async (athletes: string[], written: string[]): Promise<boolean | null> => {
    for (let i = 0; i < written.length; i += 100) {
      const some = written.slice(i, i + 100)
      const { data, error } = await table().select('athlete_id, updated_at').eq('owner_id', uid).eq('entry_id', metaId).in('athlete_id', some.map((id) => rowId(id)))
      if (error || !data) return null
      if (some.some((id) => !data.some((row) => localId(String(row.athlete_id)) === id && String(row.updated_at) === known[id].meta?.at))) return false
    }
    return athletes.every((id) => {
      const [a, meta] = [athlete(id), known[id]?.meta]
      return !a || (meta != null && sameMeta(forServer(a.health), meta))
    })
  }

  const run = async (): Promise<Step> => {
    const heads = await allHeads()
    if (!heads) return 'failed'
    const here = read().athletes.map((a) => a.id)
    const people = [...new Set([...here, ...heads.keys()])]
    const gone = await gonePeople(scope, people)
    if (!gone) return 'failed'
    const athletes = here.filter((id) => !gone.has(id) && !proof?.of(id))
    let again = false
    refusedPeople.clear()
    otherPeople.clear()
    /** Eine abgewiesene Person hält die übrigen nicht auf. Was dieser Lauf über sie gelernt hätte, gilt nicht. */
    const each = async (id: string, work: typeof settle | typeof exchange) => {
      const before = structuredClone(known[id])
      const step = await work(id, heads.get(id) ?? new Map())
      if (!refusedPeople.has(id)) return step
      if (before) known[id] = before
      else delete known[id]
      return 'ok'
    }
    for (const id of athletes) {
      const step = await each(id, settle)
      if (step === 'failed') return step
      again ||= step === 'again'
    }
    // Nach einer Änderung an den Einwilligungen gelten die gelesenen Zeilen nicht mehr.
    if (again) return 'again'
    const written: string[] = []
    for (const id of athletes) {
      if (refusedPeople.has(id)) continue
      const step = await each(id, exchange)
      if (step === 'failed') return step
      again ||= step === 'again'
      if (step === 'wrote') written.push(id)
    }
    if (again) return 'again'
    const calm = await unchanged(athletes.filter((id) => !refusedPeople.has(id)), written)
    if (!calm) return calm == null ? 'failed' : 'again'
    return (await clearPeople(scope, [...gone], async () => key)) ? 'ok' : 'failed'
  }

  for (let i = 0; i < PASSES; i++) {
    stuck = false
    const step = await run()
    if (step === 'failed') break
    if (step === 'ok' && holds()) {
      endSeenBefore()
      await tidyCopies()
    }
    if (step === 'ok' && stuck) break
    if (step === 'ok' && otherPeople.size > 0) return { ok: false, ...report, unreadable: unreadable.size, kept: keptHere(), reason: 'person_other' }
    if (step === 'ok' && refusedPeople.size > 0) return { ok: false, ...report, unreadable: unreadable.size, kept: keptHere(), reason: 'person_waits' }
    if (step === 'ok' && read().athletes.some((a) => proof?.of(a.id))) return { ok: false, ...report, unreadable: unreadable.size, kept: keptHere(), reason: 'withdrawn' }
    if (step === 'ok') return { ok: true, ...report, unreadable: unreadable.size, kept: keptHere(), reason: null }
  }
  return { ok: false, ...report, unreadable: unreadable.size, kept: keptHere(), reason: locked ? 'locked' : withdrawn ? 'withdrawn' : 'failed' }
}
