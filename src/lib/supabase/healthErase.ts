import type { getSupabase } from './client'
import { deviceId } from './device'
import { samePerson } from './healthPerson'
import { decryptJson, encryptJson, opaqueId, type HealthKeys } from '@/lib/health/crypto'
import { categoryOf } from '@/lib/health/sync'
import { consentFor, mergeConsents } from '@/domain/health'
import { FIRST_ID, isHealthMark, openDeletions, settleDeletions, type DeletionMark } from '@/lib/store/deletions'
import { HEALTH_CATEGORIES, type HealthCategory } from '@/lib/store/schema'
import type { StoredAthlete, StoredData, StoredHealthConsent } from '@/lib/store/localStore'

/**
 * Löschung und Widerruf der Gesundheitsangaben auf dem Server.
 *
 * LÖSCHUNG betrifft einzelne Einträge: Der Mensch hat sie hier gelöscht, dafür
 * gibt es einen Vermerk (store/deletions.ts). WIDERRUF betrifft eine ganze
 * Kategorie: Er steht im Einwilligungsstand und gilt auch für Einträge, die
 * dieses Gerät nie gesehen hat.
 *
 * GELÖSCHT IST, WAS DER SERVER BESTÄTIGT. Er löscht auf ausdrückliche Ansage und
 * führt darüber Buch (20261224130000_health_delete_withdraw.sql). Kennt er die
 * Funktion nicht, oder fehlt das Netz, bleibt alles offen und wird wiederholt.
 *
 * WAS ÜBRIG BLEIBT, ist ein Löschvermerk ohne Inhalt. Das Chiffrat wird
 * überschrieben, darin steht nur noch, WELCHER Eintrag weg ist: Ohne das
 * wüsste kein zweites Gerät, was es entfernen soll. Die Aufbewahrungsfrist
 * dafür ist offen; `purge_expired` bleibt unverändert.
 *
 * ABSCHRIFTEN FÜR TRAINER enthalten die gelöschten Einträge noch. Sie werden
 * in den betroffenen Kategorien entfernt, nicht aufgefrischt: Neues gibt nur
 * der Mensch frei. Das geht auch ohne Phrase.
 */

type Client = NonNullable<Awaited<ReturnType<typeof getSupabase>>>

export interface EraseResult {
  /** 'unclear': Der Server führt unter dieser Kennung vielleicht jemand anderen; angehalten. 'unsupported': Dieser Server kennt die Funktion nicht, nichts ist gelöscht. 'locked': Es gibt etwas zu löschen, aber ohne Phrase sind die Zeilen nicht erkennbar. */
  state: 'done' | 'locked' | 'failed' | 'unsupported' | 'unclear'
  erased: number
  /** Entfernte Abschriften für Trainer. */
  shares: number
}

const PURGED_KEY = 'kydon.health.purged'

/** Widerrufe, die auf dem Server schon vollzogen sind: Person, Kategorie, Zeitpunkt. */
function readPurged(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(PURGED_KEY) ?? '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

const withdrawnAt = (a: StoredAthlete, c: HealthCategory) => a.health.consents.find((x) => x.category === c)?.withdrawnAt
const purgeId = (uid: string, a: StoredAthlete, c: HealthCategory) => `${uid}/${a.id}/${c}/${withdrawnAt(a, c)}`

function notePurged(ids: string[]): void {
  try {
    localStorage.setItem(PURGED_KEY, JSON.stringify([...new Set([...readPurged(), ...ids])]))
  } catch {
    /* Dann wird beim nächsten Mal noch einmal nachgesehen. */
  }
}

interface Withdrawal {
  athleteId: string
  createdAt: string
  /** Fehlt, wenn die Person hier nicht mehr liegt, etwa nach «Alle Daten löschen». */
  athlete?: StoredAthlete
  consent: StoredHealthConsent
  /** Unter welchen Kennungen er danach als vollzogen gilt. */
  purge: string[]
  marks: DeletionMark[]
}

/** Aus dem Bestand und aus den Vermerken; derselbe Widerruf nur einmal. */
function openWithdrawals(uid: string, store: StoredData): Withdrawal[] {
  const purged = readPurged()
  const marks = openDeletions(uid, store).filter((m) => m.w)
  const list: Withdrawal[] = store.athletes.flatMap((a) =>
    HEALTH_CATEGORIES.filter((c) => consentFor(a.health, c).state === 'withdrawn' && !purged.includes(purgeId(uid, a, c))).map((c) => ({
      athleteId: a.id, createdAt: a.createdAt, athlete: a, consent: a.health.consents.find((x) => x.category === c)!, purge: [purgeId(uid, a, c)], marks: [],
    })),
  )
  for (const m of marks) {
    const known = list.find((w) => w.athleteId === m.a && w.createdAt === m.c && w.consent.category === m.w!.category)
    if (known) known.marks.push(m)
    else list.push({ athleteId: m.a, createdAt: m.c, athlete: store.athletes.find((a) => a.id === m.a && a.createdAt === m.c), consent: m.w!, purge: [], marks: [m] })
  }
  return list
}

/** Kategorien einer Person, deren Widerruf noch nicht vollzogen ist: Von dort kommt nichts wieder herein. */
export const withdrawnHere = (uid: string, store: StoredData, athleteId: string): string[] => openWithdrawals(uid, store).filter((w) => w.athleteId === athleteId).map((w) => w.consent.category)

const isEntryMark = (m: DeletionMark) => isHealthMark(m) && !m.w

const personId = (uid: string, m: DeletionMark) => `${uid}/${m.a}/${m.c}/person`
/** Eine eindeutige Kennung genügt. Die erste Person heisst überall gleich: Für sie gelten die einzelnen Einträge. */
const openPersons = (uid: string, store: StoredData) => {
  const purged = readPurged()
  return openDeletions(uid, store).filter((m) => m.k === 'person' && m.a !== FIRST_ID && !purged.includes(personId(uid, m)))
}

const ERASED_KEY = 'kydon.health.erased'

/** Was dieses Gerät auf dem Server gelöscht hat. Steht es hier wieder, hat der Mensch es neu erfasst. */
export function readErased(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(ERASED_KEY) ?? '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}
export const erasedId = (uid: string, athleteId: string, entryId: string) => `${uid}/${athleteId}/${entryId}`
export function writeErased(ids: string[]): void {
  try {
    if (ids.length) localStorage.setItem(ERASED_KEY, JSON.stringify([...new Set(ids)]))
    else localStorage.removeItem(ERASED_KEY)
  } catch {
    /* Dann gilt der Vermerk des Servers. */
  }
}
const noteErased = (uid: string, marks: DeletionMark[]) => writeErased([...readErased(), ...marks.map((m) => erasedId(uid, m.a, m.k))])

/** Wie viele Löschungen und Widerrufe der Server noch nicht kennt. */
export const pendingErasures = (uid: string, store: StoredData): number => openDeletions(uid, store).filter(isEntryMark).length + openPersons(uid, store).length + openWithdrawals(uid, store).length

/** Die Nutzlast eines Löschvermerks: die Kennung, sonst nichts. */
const tombstone = (key: HealthKeys, entryId: string) => encryptJson(key, { e: entryId, d: null })

type Answer = { state: 'ok'; data: Record<string, unknown> } | { state: 'unsupported' | 'failed' }

/** Ruft eine Funktion des Servers auf. 'ok' nur, wenn er es selbst sagt. */
export async function callHealth(supabase: Client, name: string, args: Record<string, unknown> = {}): Promise<Answer> {
  const { data, error } = await supabase.rpc(name, args)
  // Dieser Server kennt die Funktion (noch) nicht.
  if (error) return { state: error.code === 'PGRST202' ? 'unsupported' : 'failed' }
  const answer = data as Record<string, unknown> | null
  return answer?.status === 'ok' ? { state: 'ok', data: answer } : { state: 'failed' }
}

const count = (v: unknown) => (typeof v === 'number' ? v : 0)

/** Leert Zeilen auf dem Server und entfernt auf Wunsch die Abschriften einer Kategorie. */
export async function eraseRows(
  supabase: Client,
  uid: string,
  key: HealthKeys | null,
  athleteId: string,
  rows: { entryId: string; remoteId?: string }[],
  reason: 'deleted' | 'withdrawn',
  share: HealthCategory | null,
): Promise<{ state: 'ok' | 'unsupported' | 'failed'; erased: number; shares: number }> {
  const entries: { id: string; payload: string }[] = []
  for (const r of key ? rows : []) {
    const id = r.remoteId ?? (await opaqueId(key!, r.entryId))
    const payload = await tombstone(key!, r.entryId)
    if (!id || !payload) return { state: 'failed', erased: 0, shares: 0 }
    entries.push({ id, payload })
  }
  let erased = 0
  let shares = 0
  for (let i = 0; i === 0 || i < entries.length; i += 200) {
    const r = await callHealth(supabase, 'delete_health_entries', { p_athlete_id: athleteId, p_entries: entries.slice(i, i + 200), p_reason: reason, p_share: share })
    if (r.state === 'unsupported' && share) {
      // Die Abschrift für den Trainer darf das Konto selbst entfernen. Sofort, nicht erst mit der Funktion.
      const { data, error } = await supabase.from('health_shares').delete().eq('owner_id', uid).eq('athlete_id', athleteId).eq('category', share).select('category')
      if (error) return { state: 'failed', erased, shares }
      shares += data?.length ?? 0
    }
    if (r.state !== 'ok') return { state: r.state, erased, shares }
    erased += count(r.data.deleted)
    shares += count(r.data.shares)
  }
  return { state: 'ok', erased, shares }
}

/**
 * Alle Gesundheitszeilen einer gelöschten Person, auch ohne Phrase: Die Zeilen
 * werden ganz geleert, die Vermerke bleiben. Kein `withdraw_health`: Es wirft
 * frühere Löschvermerke weg, und nach einer neuen Erlaubnis brächte ein altes
 * Gerät Gelöschtes zurück.
 */
export async function erasePerson(supabase: Client, uid: string, athleteId: string): Promise<boolean> {
  const { data: shares, error: shareError } = await supabase.from('health_shares').select('category').eq('owner_id', uid).eq('athlete_id', athleteId)
  if (shareError) return false
  const categories = [...new Set((shares ?? []).map((r: { category: string }) => r.category))]
  for (;;) {
    const { data: rows, error } = await supabase.from('health_entries').select('entry_id').eq('owner_id', uid).eq('athlete_id', athleteId).is('deleted_at', null).order('entry_id').limit(200)
    if (error) return false
    const ids = (rows ?? []).map((r: { entry_id: string }) => r.entry_id)
    if (ids.length === 0 && categories.length === 0) return true
    const r = await callHealth(supabase, 'delete_health_entries', { p_athlete_id: athleteId, p_entries: ids.map((id) => ({ id })), p_reason: 'deleted', p_share: categories.pop() ?? null })
    if (r.state === 'failed' || (r.state === 'ok' && ids.length > 0 && count(r.data.deleted) === 0)) return false
    if (r.state === 'unsupported') {
      // Ganze Personen darf das Konto auch ohne die Funktion löschen. Danach nachsehen.
      for (const table of ['health_shares', 'health_entries']) {
        const { error: failed } = await supabase.from(table).delete().eq('owner_id', uid).eq('athlete_id', athleteId)
        if (failed) return false
        const { data: left, error: unread } = await supabase.from(table).select('athlete_id').eq('owner_id', uid).eq('athlete_id', athleteId).limit(1)
        if (unread || (left ?? []).length > 0) return false
      }
      return true
    }
  }
}

/**
 * Alles Offene vollziehen. Der Aufrufer hat geprüft, dass der Bestand belegt
 * zu `uid` gehört. `key` ist null, solange die Phrase fehlt.
 */
export async function eraseHealth(supabase: Client, uid: string, store: StoredData, key: HealthKeys | null): Promise<EraseResult> {
  const entries = openDeletions(uid, store).filter(isEntryMark)
  const withdrawals = openWithdrawals(uid, store)
  let erased = 0
  let shares = 0
  /** Was offen bleibt, ohne das Übrige aufzuhalten. */
  let open: 'unsupported' | 'unclear' | null = null
  // Der Widerruf nimmt die Einträge auch hier weg. Im Nachweis soll er als Widerruf stehen, nicht als Löschung.
  const reasonFor = (athleteId: string, category: HealthCategory | undefined) => (withdrawals.some((w) => w.athleteId === athleteId && w.consent.category === category) ? 'withdrawn' : 'deleted')
  const done = (state: EraseResult['state']): EraseResult => ({ state, erased, shares })

  for (const m of openPersons(uid, store)) {
    if (!(await erasePerson(supabase, uid, m.a))) return done('failed')
    notePurged([personId(uid, m)])
  }

  if (entries.length + withdrawals.length === 0) return done('done')

  const checked = new Map<string, 'same' | 'other' | null>()
  const same = async (athleteId: string, createdAt: string) => {
    const id = `${athleteId}/${createdAt}`
    if (!checked.has(id)) checked.set(id, await samePerson(supabase, uid, key, athleteId, createdAt, store.athletes.find((a) => a.id === athleteId && a.createdAt === createdAt)))
    return checked.get(id)!
  }

  const groups = new Map<string, DeletionMark[]>()
  for (const m of entries) {
    const group = `${m.a}/${m.c}/${categoryOf(m.k) ?? ''}`
    groups.set(group, [...(groups.get(group) ?? []), m])
  }
  for (const list of groups.values()) {
    const [{ a, c, k }] = list
    const category = categoryOf(k) ?? null
    const who = await same(a, c)
    if (who === null) return done('failed')
    if (who === 'other') {
      open = 'unclear'
      continue
    }
    if (!key && !(await hasShare(supabase, uid, a, category))) continue
    const r = await eraseRows(supabase, uid, key, a, list.map((m) => ({ entryId: m.k })), reasonFor(a, category ?? undefined), category)
    erased += r.erased
    shares += r.shares
    if (r.state === 'failed') return done('failed')
    if (r.state === 'unsupported') open = 'unsupported'
    else if (key) {
      noteErased(uid, list)
      settleDeletions(list)
    }
  }

  for (const person of new Set(withdrawals.map((w) => `${w.athleteId}/${w.createdAt}`))) {
    const mine = withdrawals.filter((w) => `${w.athleteId}/${w.createdAt}` === person)
    const [{ athleteId, createdAt, athlete }] = mine
    const who = await same(athleteId, createdAt)
    if (who === null) return done('failed')
    if (who === 'other') {
      open = 'unclear'
      continue
    }
    if (!key) {
      // Die Abschriften für Trainer fallen auch ohne Phrase, sofort.
      for (const { consent } of mine) {
        if (!(await hasShare(supabase, uid, athleteId, consent.category))) continue
        const r = await eraseRows(supabase, uid, null, athleteId, [], 'withdrawn', consent.category)
        shares += r.shares
        if (r.state === 'failed') return done('failed')
      }
      continue
    }
    // Zuerst der Einwilligungsstand: Hat ein anderes Gerät seither neu eingewilligt,
    // wird nichts gelöscht. Sonst erfährt es hier vom Widerruf, bevor es wieder schreibt.
    const metaId = await opaqueId(key, 'meta')
    if (!metaId) return done('failed')
    const { data: row, error } = await supabase.from('health_entries').select('payload, deleted_at').eq('owner_id', uid).eq('athlete_id', athleteId).eq('entry_id', metaId).maybeSingle()
    if (error) return done('failed')
    const meta = row && !row.deleted_at ? ((await decryptJson(key, row.payload)) as { d?: { consents?: StoredHealthConsent[] } } | null)?.d : null
    let consents = mergeConsents(athlete?.health.consents ?? [], mine.map((w) => w.consent))
    if (Array.isArray(meta?.consents)) {
      consents = mergeConsents(meta.consents, consents)
      if (consents !== meta.consents) {
        const payload = await encryptJson(key, { e: 'meta', d: { ...meta, consents } })
        if (!payload) return done('failed')
        const { error: metaError } = await supabase
          .from('health_entries')
          .update({ payload, device_id: deviceId() })
          .eq('owner_id', uid)
          .eq('athlete_id', athleteId)
          .eq('entry_id', metaId)
        if (metaError) return done('failed')
      }
    }
    const gone = mine.map((w) => w.consent.category).filter((c) => consents.some((x) => x.category === c && x.grantedAt != null && x.withdrawnAt != null))
    // Seither neu eingewilligt: Der Widerruf ist überholt.
    settleDeletions(mine.filter((w) => !gone.includes(w.consent.category)).flatMap((w) => w.marks))
    if (gone.length > 0) {
      // Die Kategorie steht nur im Chiffrat. In kleinen Schritten, wegen der Fotos.
      const PAGE = 25
      const found = new Map<HealthCategory, { entryId: string; remoteId: string }[]>(gone.map((c) => [c, []]))
      for (let last = ''; ; ) {
        const { data, error: readError } = await supabase
          .from('health_entries')
          .select('entry_id, payload, deleted_at')
          .eq('owner_id', uid)
          .eq('athlete_id', athleteId)
          .gt('entry_id', last)
          .order('entry_id')
          .limit(PAGE)
        if (readError) return done('failed')
        for (const r of data ?? []) {
          if (r.entry_id > last) last = r.entry_id
          if (r.deleted_at) continue
          const entryId = ((await decryptJson(key, r.payload)) as { e?: unknown } | null)?.e
          const category = typeof entryId === 'string' ? categoryOf(entryId) : undefined
          if (category) found.get(category)?.push({ entryId: entryId as string, remoteId: r.entry_id })
        }
        if ((data?.length ?? 0) < PAGE) break
      }
      for (const [category, rows] of found) {
        const r = await eraseRows(supabase, uid, key, athleteId, rows, 'withdrawn', category)
        erased += r.erased
        shares += r.shares
        if (r.state === 'failed') return done('failed')
        if (r.state === 'unsupported') {
          open = 'unsupported'
          continue
        }
        const settled = mine.filter((w) => w.consent.category === category)
        notePurged(settled.flatMap((w) => w.purge))
        settleDeletions(settled.flatMap((w) => w.marks))
      }
    }
  }
  return done(open ?? (key ? 'done' : 'locked'))
}

async function hasShare(supabase: Client, uid: string, athleteId: string, category: HealthCategory | null): Promise<boolean> {
  if (!category) return false
  // Lässt es sich nicht feststellen, wird es versucht.
  const { data, error } = await supabase.from('health_shares').select('category').eq('owner_id', uid).eq('athlete_id', athleteId).eq('category', category).limit(1)
  return error != null || (data ?? []).length > 0
}

/** Es liegt nichts mehr auf dem Server: Damit ist auch alles Offene vollzogen. */
export function settleAllHealth(uid: string, store: StoredData): void {
  notePurged(openWithdrawals(uid, store).flatMap((w) => w.purge))
  settleDeletions(openDeletions(uid, store).filter(isHealthMark))
}
