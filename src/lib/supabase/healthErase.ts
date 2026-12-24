import type { getSupabase } from './client'
import { deviceId } from './device'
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
  /** 'unsupported': Dieser Server kennt die Funktion nicht, nichts ist gelöscht. 'locked': Es gibt etwas zu löschen, aber ohne Phrase sind die Zeilen nicht erkennbar. */
  state: 'done' | 'locked' | 'failed' | 'unsupported'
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

const openWithdrawals = (uid: string, store: StoredData) => {
  const purged = readPurged()
  return store.athletes.flatMap((a) =>
    HEALTH_CATEGORIES.filter((c) => consentFor(a.health, c).state === 'withdrawn' && !purged.includes(purgeId(uid, a, c))).map((category) => ({ athlete: a, category })),
  )
}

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
export const pendingErasures = (uid: string, store: StoredData): number => openDeletions(uid, store).filter(isHealthMark).length + openPersons(uid, store).length + openWithdrawals(uid, store).length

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
  const entries = openDeletions(uid, store).filter(isHealthMark)
  const withdrawals = openWithdrawals(uid, store)
  let erased = 0
  let shares = 0
  // Der Widerruf nimmt die Einträge auch hier weg. Im Nachweis soll er als Widerruf stehen, nicht als Löschung.
  const reasonFor = (athleteId: string, category: HealthCategory | undefined) => {
    const athlete = store.athletes.find((a) => a.id === athleteId)
    return athlete && category && consentFor(athlete.health, category).state === 'withdrawn' ? 'withdrawn' : 'deleted'
  }
  const done = (state: EraseResult['state']): EraseResult => ({ state, erased, shares })

  for (const m of openPersons(uid, store)) {
    if (!(await erasePerson(supabase, uid, m.a))) return done('failed')
    notePurged([personId(uid, m)])
  }

  if (entries.length + withdrawals.length === 0) return done('done')

  if (!key) {
    // Die Abschriften für Trainer fallen auch ohne Phrase, sofort.
    const touched = new Map<string, [string, HealthCategory, 'deleted' | 'withdrawn']>()
    for (const m of entries) {
      const category = categoryOf(m.k)
      if (category) touched.set(`${m.a}/${category}`, [m.a, category, reasonFor(m.a, category)])
    }
    for (const w of withdrawals) touched.set(`${w.athlete.id}/${w.category}`, [w.athlete.id, w.category, 'withdrawn'])
    for (const [athleteId, category, reason] of touched.values()) {
      const { data, error } = await supabase.from('health_shares').select('category').eq('owner_id', uid).eq('athlete_id', athleteId).eq('category', category)
      if (error) return done('failed')
      if (!data?.length) continue
      const r = await eraseRows(supabase, null, athleteId, [], reason, category)
      if (r.state !== 'ok') return done(r.state)
      shares += r.shares
    }
    return done('locked')
  }

  const groups = new Map<string, DeletionMark[]>()
  for (const m of entries) {
    const group = `${m.a}/${categoryOf(m.k) ?? ''}`
    groups.set(group, [...(groups.get(group) ?? []), m])
  }
  for (const list of groups.values()) {
    const r = await eraseRows(supabase, key, list[0].a, list.map((m) => ({ entryId: m.k })), reasonFor(list[0].a, categoryOf(list[0].k)), categoryOf(list[0].k) ?? null)
    erased += r.erased
    shares += r.shares
    if (r.state !== 'ok') return done(r.state)
    noteErased(uid, list)
    settleDeletions(list)
  }

  for (const athlete of new Set(withdrawals.map((w) => w.athlete))) {
    const mine = withdrawals.filter((w) => w.athlete === athlete).map((w) => w.category)
    // Zuerst der Einwilligungsstand: Hat ein anderes Gerät seither neu eingewilligt,
    // wird nichts gelöscht. Sonst erfährt es hier vom Widerruf, bevor es wieder schreibt.
    const metaId = await opaqueId(key, 'meta')
    if (!metaId) return done('failed')
    const { data: row, error } = await supabase.from('health_entries').select('payload, deleted_at').eq('owner_id', uid).eq('athlete_id', athlete.id).eq('entry_id', metaId).maybeSingle()
    if (error) return done('failed')
    const meta = row && !row.deleted_at ? ((await decryptJson(key, row.payload)) as { d?: { consents?: StoredHealthConsent[] } } | null)?.d : null
    let consents = athlete.health.consents
    if (Array.isArray(meta?.consents)) {
      consents = mergeConsents(meta.consents, consents)
      if (consents !== meta.consents) {
        const payload = await encryptJson(key, { e: 'meta', d: { ...meta, consents } })
        if (!payload) return done('failed')
        const { error: metaError } = await supabase
          .from('health_entries')
          .update({ payload, device_id: deviceId() })
          .eq('owner_id', uid)
          .eq('athlete_id', athlete.id)
          .eq('entry_id', metaId)
        if (metaError) return done('failed')
      }
    }
    const gone = mine.filter((c) => consentFor({ ...athlete.health, consents }, c).state === 'withdrawn')
    if (gone.length > 0) {
      // Die Kategorie steht nur im Chiffrat. In kleinen Schritten, wegen der Fotos.
      const PAGE = 25
      const found = new Map<HealthCategory, { entryId: string; remoteId: string }[]>(gone.map((c) => [c, []]))
      for (let last = ''; ; ) {
        const { data, error: readError } = await supabase
          .from('health_entries')
          .select('entry_id, payload, deleted_at')
          .eq('owner_id', uid)
          .eq('athlete_id', athlete.id)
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
        const r = await eraseRows(supabase, key, athlete.id, rows, 'withdrawn', category)
        erased += r.erased
        shares += r.shares
        if (r.state !== 'ok') return done(r.state)
        notePurged([purgeId(uid, athlete, category)])
      }
    }
  }
  return done('done')
}

/** Es liegt nichts mehr auf dem Server: Damit ist auch alles Offene vollzogen. */
export function settleAllHealth(uid: string, store: StoredData): void {
  settleDeletions(openDeletions(uid, store).filter(isHealthMark))
  notePurged(openWithdrawals(uid, store).map((w) => purgeId(uid, w.athlete, w.category)))
}
