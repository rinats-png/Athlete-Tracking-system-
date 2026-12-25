import { getSupabase, isSupabaseConfigured } from './client'
import { markTeamStore } from '@/lib/store/teamOrigin'
import { readOwner, verdictFor } from '@/lib/store/storeOwner'
import { heldConsent } from '@/lib/store/quarantine'
import { pushedThrough, readSyncState } from './syncState'
import { deviceId } from './device'
import { getHealthKey, putHealthKey } from '@/lib/store/backup'
import { checkVerifier, decryptJson, deriveKey, encryptJson, makeVerifier, newSalt, opaqueId, type HealthKeys } from '@/lib/health/crypto'
import { categoryOf, healthRecords, mayLeave, mergeHealth, planHealthPush, type IncomingHealth, type RemoteHealthRow } from '@/lib/health/sync'
import { consentFor, mergeConsents } from '@/domain/health'
import { callHealth, erasedId, eraseHealth, eraseRows, pendingErasures, readErased, settleAllHealth, withdrawnHere, writeErased, type EraseResult } from './healthErase'
import { samePerson, whoIs } from './healthPerson'
import { FIRST_ID, openDeletions } from '@/lib/store/deletions'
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
 * mit: verschlüsselt wird `{ e: Kennung, d: Datensatz }`. Ein Löschvermerk
 * trägt nur noch die Kennung, nie den Inhalt (healthErase.ts).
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
  /** Noch kein Schlüssel angelegt. `withdrawnAt`: Die Zweitschrift ist gelöscht und gesperrt, bis der Mensch sie wieder erlaubt. */
  | { state: 'none'; withdrawnAt?: string }
  /** Auf dem Server liegt ein Salz, auf diesem Gerät kein Schlüssel. */
  | { state: 'locked'; salt: string }
  | { state: 'unlocked'; key: HealthKeys; userId: string }

interface Account {
  id: string
  salt: string | null
  verifier: string | null
  /** Falsch: Die Zeile liess sich nicht lesen, das Fehlen des Salzes sagt nichts. */
  known: boolean
}

async function account(): Promise<Account | null> {
  if (!isSupabaseConfigured()) return null
  const supabase = await getSupabase()
  if (!supabase) return null
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user) return null
  const { data, error } = await supabase.from('accounts').select('health_salt, health_verifier').eq('id', auth.user.id).maybeSingle()
  return {
    id: auth.user.id,
    known: !error,
    salt: typeof data?.health_salt === 'string' ? data.health_salt : null,
    verifier: typeof data?.health_verifier === 'string' ? data.health_verifier : null,
  }
}

/**
 * Was der Server nach einem Widerruf nicht mehr annimmt: für '' das ganze
 * Konto, sonst eine Person. Er überspringt solche Zeilen, ohne einen Fehler zu
 * melden; darum fragt der Abgleich vorher. Null: Es liess sich nicht feststellen.
 */
async function serverLocks(supabase: NonNullable<Awaited<ReturnType<typeof getSupabase>>>): Promise<((athleteId: string) => string | null) | 'unsupported' | null> {
  const { data, error } = await supabase.rpc('my_health_state')
  if (error) return error.code === 'PGRST202' ? 'unsupported' : null
  const list = (data as { withdrawals?: { athlete_id: string; withdrawn_at: string; lifted_at: string | null }[] } | null)?.withdrawals
  if (!Array.isArray(list)) return null
  const all = list.find((w) => w.athlete_id === '' && !w.lifted_at)?.withdrawn_at ?? null
  // Dieselbe Regel wie `health_withdrawn_at`: Eine jüngere Erlaubnis für die Person geht vor.
  return (athleteId) => {
    const own = athleteId === '' ? undefined : list.find((w) => w.athlete_id === athleteId)
    if (own && !own.lifted_at) return all && Date.parse(all) > Date.parse(own.withdrawn_at) ? all : own.withdrawn_at
    return all && (!own?.lifted_at || Date.parse(all) > Date.parse(own.lifted_at)) ? all : null
  }
}

/**
 * Nach einem Widerruf wieder erlauben. Nur für das Anlegen eines neuen
 * Schlüssels nach «Zweitschrift löschen», nie als eigener Knopf: Was vor dem
 * Widerruf gelöscht wurde, hat danach keinen Vermerk mehr.
 */
export async function allowHealthAgain(locks: { athleteId: string; at: string }[]): Promise<boolean> {
  const supabase = await getSupabase()
  if (!supabase) return false
  for (const l of locks) {
    if ((await callHealth(supabase, 'allow_health', { p_athlete_id: l.athleteId || null, p_seen: l.at })).state !== 'ok') return false
  }
  // Der Server hat davon nichts mehr: Der nächste Abgleich schreibt alles neu.
  writeHealthSyncedAt(null)
  return true
}

/** Wo steht der Schlüssel gerade? Fragt Server und Gerät, in dieser Reihenfolge. */
export async function keyState(): Promise<KeyState> {
  if (!isSupabaseConfigured()) return { state: 'unavailable' }
  const acc = await account()
  if (!acc) return { state: 'not_signed_in' }
  if (!acc.salt || !acc.verifier) {
    const supabase = await getSupabase()
    const locks = supabase && (await serverLocks(supabase))
    return { state: 'none', ...(locks && locks !== 'unsupported' && locks('') ? { withdrawnAt: locks('')! } : {}) }
  }
  const key = await getHealthKey(acc.id)
  if (key && (await checkVerifier(key, acc.verifier))) return { state: 'unlocked', key, userId: acc.id }
  return { state: 'locked', salt: acc.salt }
}

export type KeyOutcome = { ok: true; key: HealthKeys } | { ok: false; reason: 'unavailable' | 'not_signed_in' | 'wrong_phrase' | 'exists' | 'withdrawn' | 'team' | 'foreign' | 'unknown_store' | 'failed' }

/**
 * Einen Schlüssel anlegen: Salz erzeugen, ableiten, Probe schreiben.
 *
 * Bricht ab, wenn schon ein Salz am Konto steht — ein zweites überschriebe
 * den Schlüssel, mit dem die vorhandenen Zeilen verschlüsselt sind, und die
 * wären damit unlesbar. Wer neu anfangen will, nimmt `resetHealthKey`, und
 * das verschlüsselt alles neu.
 */
export async function createHealthKey(phrase: string, seen?: string): Promise<KeyOutcome> {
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
  // Nach einem Widerruf nur, wenn der Mensch ihn gesehen hat: Der neue Schlüssel ist die neue Erlaubnis.
  const locks = await serverLocks(supabase)
  if (!locks) return { ok: false, reason: 'failed' }
  if (locks !== 'unsupported' && locks('') && (!seen || !(await allowHealthAgain([{ athleteId: '', at: seen }])))) return { ok: false, reason: 'withdrawn' }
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

const DROP_KEY = 'kydon.health.drop'

/** Für welches Konto die ganze Zweitschrift noch weg muss. */
function pendingDrop(): string | null {
  try {
    return localStorage.getItem(DROP_KEY)
  } catch {
    return null
  }
}

/**
 * Die ganze Zweitschrift löschen und widerrufen, samt Abschriften für Trainer.
 * Ohne Phrase möglich. Der Server nimmt danach nichts mehr an, bis der Mensch
 * einen neuen Schlüssel anlegt. Klappt es nicht, bleibt es vorgemerkt.
 */
export async function dropHealthOnServer(store: StoredData): Promise<boolean> {
  const supabase = await getSupabase()
  const uid = (await supabase?.auth.getSession())?.data.session?.user.id
  if (!supabase || !uid) return false
  try {
    localStorage.setItem(DROP_KEY, uid)
  } catch {
    /* Dann gilt es nur für diesen Versuch. */
  }
  const r = await callHealth(supabase, 'withdraw_health', { p_athlete_id: null })
  if (r.state === 'failed') return false
  if (r.state === 'unsupported') {
    // Wie bisher unmittelbar. Alles auf einmal darf das Konto auch ohne die Funktion löschen.
    for (const table of ['health_shares', 'health_entries']) {
      const { error } = await supabase.from(table).delete().eq('owner_id', uid)
      if (error) return false
    }
  }
  // Nachgesehen, nicht geglaubt.
  for (const table of ['health_shares', 'health_entries']) {
    const { data, error } = await supabase.from(table).select('athlete_id').eq('owner_id', uid).limit(1)
    if (error || (data ?? []).length > 0) return false
  }
  const { error } = await supabase.from('accounts').update({ health_salt: null, health_verifier: null }).eq('id', uid)
  if (error) return false
  try {
    localStorage.removeItem(DROP_KEY)
  } catch {
    /* Ein zweites Mal schadet nicht. */
  }
  // Offene Löschungen und Widerrufe dieses Bestands sind damit vollzogen.
  if (!(await blockedStore(supabase, uid))) settleAllHealth(uid, store)
  writeHealthSyncedAt(null)
  return true
}

/** Zurückgehaltenes: Personenkennung und stumme Kennung. Muss später noch als «neu» gelten. */
/** `pushedAt`: bis zu welcher Zeit dieses Geräts Einträge hinaufgegangen sind (`pushedThrough`). `absent`: Athleten, deren Angaben schon auf dem Server lagen, bevor es sie hier gab. */
function readHealthState(): { at: string | null; pushedAt: string | null; withheld: string[]; caughtUp: boolean; absent: string[] } {
  try {
    const state = JSON.parse(localStorage.getItem(STATE_KEY) ?? '{}') as { at?: string; pushedAt?: string; withheld?: string[]; caughtUp?: boolean; absent?: string[] }
    return { at: state.at ?? null, pushedAt: state.pushedAt ?? null, withheld: Array.isArray(state.withheld) ? state.withheld : [], caughtUp: state.caughtUp === true, absent: Array.isArray(state.absent) ? state.absent : [] }
  } catch {
    return { at: null, pushedAt: null, withheld: [], caughtUp: false, absent: [] }
  }
}

function writeHealthSyncedAt(at: string | null, withheld: string[] = [], absent: string[] = [], pushedAt: string | null = null): void {
  try {
    if (at == null) localStorage.removeItem(STATE_KEY)
    else localStorage.setItem(STATE_KEY, JSON.stringify({ at, ...(pushedAt ? { pushedAt } : {}), caughtUp: true, ...(withheld.length ? { withheld } : {}), ...(absent.length ? { absent } : {}) }))
  } catch {
    /* Ohne Speicher gilt der Stand für diese Sitzung. */
  }
}

export type EraseNow = { pending: number; state: 'idle' | EraseResult['state'] | 'offline' | 'blocked'; erased: number; shares: number }

/**
 * Löschungen und Widerrufe gleich vollziehen, ohne sonst etwas zu übertragen.
 * Ruft der Gesundheitsbereich nach jeder Änderung auf.
 */
export async function eraseHealthNow(store: StoredData): Promise<EraseNow | null> {
  if (!isSupabaseConfigured()) return null
  const supabase = await getSupabase()
  const uid = (await supabase?.auth.getSession())?.data.session?.user.id
  if (!supabase || !uid) return null
  const drop = pendingDrop() === uid
  if (drop && (await dropHealthOnServer(store).catch(() => false))) return { pending: 0, state: 'done', erased: 0, shares: 0 }
  const pending = pendingErasures(uid, store) + (drop ? 1 : 0)
  if (drop) return { pending, state: 'offline', erased: 0, shares: 0 }
  const idle = { pending, erased: 0, shares: 0 }
  if (pending === 0) return { ...idle, state: 'idle' }
  const acc = await account().catch(() => null)
  if (!acc) return { ...idle, state: 'offline' }
  const blocked = await blockedStore(supabase, uid)
  if (blocked) return { ...idle, state: blocked === 'failed' ? 'offline' : 'blocked' }
  const stored = acc.salt && acc.verifier ? await getHealthKey(uid) : null
  const key = stored && acc.verifier && (await checkVerifier(stored, acc.verifier)) ? stored : null
  const r = await eraseHealth(supabase, uid, store, key)
  if (r.state === 'locked' && acc.known && !acc.salt) {
    // Nie eine Zweitschrift angelegt oder sie schon gelöscht: Dort liegt nichts.
    settleAllHealth(uid, store)
    return { pending: 0, state: r.shares > 0 ? 'done' : 'idle', erased: 0, shares: r.shares }
  }
  return { pending: pendingErasures(uid, store), state: r.state, erased: r.erased, shares: r.shares }
}

export interface HealthSyncReport {
  ok: boolean
  pushed: number
  pulled: number
  /** Zeilen, die sich nicht entschlüsseln liessen — fremder Schlüssel oder beschädigt. */
  unreadable: number
  /** Einträge ohne gültige Einwilligung — auf dem Gerät geblieben. */
  withheld: number
  /** Vom Server nach einem Widerruf gesperrt, mit dessen Zeitpunkt. '' = ganzes Konto. */
  locks: { athleteId: string; at: string }[]
  /** Der Server führt unter derselben Kennung vielleicht jemand anderen: angehalten, bis der Abgleich im Profil es klärt. */
  apart: string[]
  /** Auf dem Server gelöschte Einträge und entfernte Abschriften für Trainer. */
  erased: number
  shares: number
  reason: null | 'unavailable' | 'not_signed_in' | 'withdrawn' | 'locked' | 'team' | 'foreign' | 'unknown_store' | 'failed'
}

const fail = (reason: HealthSyncReport['reason']): HealthSyncReport => ({ ok: false, pushed: 0, pulled: 0, unreadable: 0, withheld: 0, erased: 0, shares: 0, locks: [], apart: [], reason })

/**
 * Einmal abgleichen — holen, einarbeiten, schreiben.
 *
 * Reihenfolge wie beim Dokument: erst holen. Wer auf einem zweiten Gerät
 * einen Befund eingetragen hat, soll ihn sehen, bevor sein eigener Stand
 * hochgeht.
 */
export async function syncHealthOnce(store: StoredData, key: HealthKeys, onMerge: (athleteId: string, incoming: IncomingHealth[]) => number): Promise<HealthSyncReport> {
  if (!isSupabaseConfigured()) return fail('unavailable')
  // Was später entsteht, kennt dieser Lauf nicht: Es geht beim nächsten hinauf.
  const begun = new Date().toISOString()
  const supabase = await getSupabase()
  if (!supabase) return fail('unavailable')
  const { data: auth } = await supabase.auth.getUser()
  const uid = auth.user?.id
  if (!uid) return fail('not_signed_in')

  // Vor dem ersten Holen: weder lesen noch schreiben.
  const blocked = await blockedStore(supabase, uid)
  if (blocked) return fail(blocked)

  // Vor dem Holen, sonst käme das hier Gelöschte gleich wieder herein.
  const marksBefore = openDeletions(uid, store)
  const erasure = await eraseHealth(supabase, uid, store, key)
  if (erasure.state === 'failed' || erasure.state === 'locked') return { ...fail('failed'), erased: erasure.erased, shares: erasure.shares }
  let erased = erasure.erased
  // Kennt der Server die Funktion nicht, stehen Löschungen noch aus: Sie kommen trotzdem nicht wieder herein.
  const waitingMarks = openDeletions(uid, store)
  // Während dieses Laufs gelöscht: `store` ist älter und trägt es noch. Es geht nicht wieder hinauf.
  const deletedHere = new Set([...marksBefore, ...waitingMarks].map((m) => `${m.a}/${m.c}/${m.k}`))

  const first = store.athletes.find((a) => a.id === FIRST_ID)
  const who = first ? await samePerson(supabase, uid, key, first.id, first.createdAt, first) : 'same'
  if (who === null) return { ...fail('failed'), erased, shares: erasure.shares }
  const apart = who === 'other' ? [FIRST_ID] : []

  const serverLock = await serverLocks(supabase)
  if (!serverLock) return { ...fail('failed'), erased, shares: erasure.shares }
  const lockOf = (id: string) => (serverLock === 'unsupported' ? null : serverLock(id))
  if (lockOf('')) return { ...fail('withdrawn'), erased, shares: erasure.shares, locks: [{ athleteId: '', at: lockOf('')! }] }
  const locks = store.athletes.flatMap((a) => (lockOf(a.id) ? [{ athleteId: a.id, at: lockOf(a.id)! }] : []))

  // Löschvermerke vor dem Holen gelesen: Was danach dazukommt, gilt hier noch nicht als gesehen.
  const { data: tombs, error: tombError } = await supabase.from('health_entries').select('athlete_id, entry_id').eq('owner_id', uid).gt('deleted_at', '1970-01-01')
  if (tombError) return { ...fail('failed'), erased, shares: erasure.shares }
  const buried = new Set((tombs ?? []).map((r: { athlete_id: string; entry_id: string }) => `${r.athlete_id}/${r.entry_id}`))

  const { at: since, pushedAt, withheld: before, caughtUp, absent } = readHealthState()
  // Die Serverzeit am Ende eines Laufs ist jünger als alles, was währenddessen erfasst wurde.
  const pushedUntil = since != null && pushedAt != null && pushedAt < since ? pushedAt : since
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
    // Ein Vermerk ohne lesbare Kennung, ganz geleert oder von einem früheren Schlüssel: Verloren ist daran nichts.
    if (row.deleted_at && typeof envelope?.e !== 'string') continue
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
  // Von diesem Gerät, aber aus der Fassung, die noch nicht dazuschrieb, wem er gehört: einmal nachtragen.
  const unnamed = new Set<string>()
  for (const row of metaRows.filter((r) => !r.deleted_at)) {
    const data = ((await decryptJson(key, row.payload)) as { d?: { consents?: unknown; who?: unknown } } | null)?.d
    if (!Array.isArray(data?.consents)) continue
    if (data.who == null && row.device_id === device) unnamed.add(row.athlete_id)
    consentsOnServer.set(row.athlete_id, data.consents as StoredHealthConsent[])
    byAthlete.set(row.athlete_id, [...(byAthlete.get(row.athlete_id) ?? []), { entryId: 'meta', deleted: false, data: { consents: data.consents } }])
  }
  for (const id of apart) byAthlete.delete(id)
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
    const erasedHere = readErased()
    const ended = withdrawnHere(uid, store, athleteId)
    const entriesHere = new Set(athlete ? healthRecords(athlete).map((r) => r.entryId) : [])
    const allowed = incoming.filter((r) => {
      const category = categoryOf(r.entryId)
      if (waitingMarks.some((m) => m.a === athleteId && m.k === r.entryId)) return false
      // Hier gelöscht und danach neu erfasst: Der eigene Vermerk nimmt es nicht wieder weg.
      if (r.deleted && entriesHere.has(r.entryId) && erasedHere.includes(erasedId(uid, athleteId, r.entryId))) return false
      if (late.has(r) && (!category || own.some((c) => c.category === category))) return false
      if (!r.deleted && category && ended.includes(category)) return false
      return r.deleted || !health || !category || consentFor(health, category).state !== 'withdrawn'
    })
    // Von einem Gerät, das den Widerruf noch nicht kannte: Es gehört auch dort nicht mehr hin.
    for (const category of new Set(incoming.map((r) => categoryOf(r.entryId)))) {
      if (!health || !category || consentFor(health, category).state !== 'withdrawn') continue
      const rows = incoming.filter((r) => !r.deleted && categoryOf(r.entryId) === category)
      if (rows.length === 0) continue
      const r = await eraseRows(supabase, uid, key, athleteId, rows, 'withdrawn', category)
      erased += r.erased
      if (r.state === 'failed') return { ...fail('failed'), erased, shares: erasure.shares }
    }
    byAthlete.set(athleteId, allowed)
    pulled += onMerge(athleteId, allowed)
  }

  const stop = (): HealthSyncReport => ({ ok: false, pushed, pulled, unreadable, withheld, erased, shares: erasure.shares, locks, apart, reason: 'failed' })

  // --- 3. Schreiben ---------------------------------------------------------
  // Auf einem anderen Gerät gelöschte Personen: Bis der Mensch hier entschieden hat, geht nichts wieder hinauf.
  const { gone } = readSyncState()
  const changedAt: unknown[] = []
  // Angehalten: Was hier liegt, muss danach noch als neu gelten.
  for (const athlete of store.athletes.filter((a) => apart.includes(a.id))) {
    for (const record of healthRecords(athlete)) later.push(`${athlete.id}/${await opaqueId(key, record.entryId)}`)
  }
  for (const athlete of store.athletes.filter((a) => !gone.includes(a.id) && !apart.includes(a.id) && !deletedHere.has(`${a.id}/${a.createdAt}/person`) && !locks.some((l) => l.athleteId === a.id))) {
    const merged = mergeHealth(athlete, byAthlete.get(athlete.id) ?? []).athlete
    const records = []
    changedAt.push(...healthRecords(merged).map((r) => r.updatedAt))
    for (const record of healthRecords(merged)) {
      if (deletedHere.has(`${athlete.id}/${athlete.createdAt}/${record.entryId}`)) continue
      const remoteId = await opaqueId(key, record.entryId)
      if (!remoteId) return stop()
      records.push({ ...record, remoteId })
    }
    const plan = planHealthPush(records, remote, athlete.id, pushedUntil)
    const mark = (r: { remoteId?: string; entryId: string }) => `${athlete.id}/${r.remoteId ?? r.entryId}`
    const known = consentsOnServer.get(athlete.id)
    const outdated = known != null && mergeConsents(known, merged.health.consents) !== known
    const again = records.filter((r) => !plan.upserts.includes(r) && (before.includes(mark(r)) || (r.kind === 'meta' && (outdated || (unnamed.has(athlete.id) && whoIs(uid, athlete) != null)))))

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
      const payload = await encryptJson(key, { e: record.entryId, d: record.kind === 'meta' ? { ...(record.data as object), who: whoIs(uid, athlete) } : record.data })
      if (!payload) return stop()
      batch.push({ owner_id: uid, athlete_id: athlete.id, entry_id: record.remoteId ?? record.entryId, payload, device_id: device, deleted_at: null })
    }
    // Neu erfasst unter einer Kennung, die auf dem Server als gelöscht steht (manche heissen nach dem Tag).
    const reentered = batch.map((r) => r.entry_id).filter((id) => buried.has(`${athlete.id}/${id}`))
    if (reentered.length > 0) {
      if ((await callHealth(supabase, 'reopen_health_entries', { p_athlete_id: athlete.id, p_ids: reentered })).state === 'failed') return stop()
      const back = records.filter((r) => reentered.includes(r.remoteId)).map((r) => erasedId(uid, athlete.id, r.entryId))
      writeErased(readErased().filter((id) => !back.includes(id)))
    }
    for (let i = 0; i < batch.length; i += 100) {
      const part = batch.slice(i, i + 100)
      const { data: written, error: upsertError } = await supabase.from('health_entries').upsert(part, { onConflict: 'owner_id,athlete_id,entry_id' }).select('entry_id')
      pushed += written?.length ?? 0
      // Der Server überspringt Gesperrtes ohne Fehler. Was er nicht bestätigt, gilt nicht als hochgeladen.
      if (upsertError || (written?.length ?? 0) < part.length) return stop()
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
  writeHealthSyncedAt(newest?.updated_at ?? since, later, [...waiting].filter((id) => !here(id) || apart.includes(id)), pushedThrough(begun, changedAt))

  return { ok: true, pushed, pulled, unreadable, withheld, erased, shares: erasure.shares, locks, apart, reason: null }
}
