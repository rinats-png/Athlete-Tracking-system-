import { mergeConsents } from '@/domain/healthConsent'
import type { LocalArea } from '@/domain/syncRecords'
import { rowId } from '@/lib/supabase/healthRowId'
import { setWithReserve } from '@/lib/supabase/session'
import { isUnowned, newUnowned, noteUnownedAs, occupant, QUARANTINE_KEY, readLeft, readSyncOwner, readSyncState, writeLeft, writeSyncOwner, writeSyncState, type LegacyState } from '@/lib/supabase/syncState'
import { STORAGE_KEY } from './localStore'
import { CURRENT_SCHEMA_VERSION, parseStoredData } from './schema'

/**
 * Was die Sofortkorrektur (Dezember 2026, Bestandsfassung 42 oder,
 * auf der ausgelieferten Fassung, 48) neben dem Bestand
 * hinterliess, geht hier einmal in die Stellen über, an denen diese Fassung
 * dasselbe führt: wem der Bestand gehört, was gelöscht und widerrufen ist und
 * der Server noch nicht weiss, was schon einmal im Konto stand.
 *
 * WOZU: Ohne das wäre nach der Aktualisierung vergessen, was jemand gelöscht
 * hat, und der nächste Abgleich holte es zurück. Und ein Bestand, der belegt
 * jemand anderem gehört, bekäme der, der gerade angemeldet ist.
 *
 * Läuft vor dem ersten Lesen des Bestands (`App.tsx`). Der alte Vermerk geht
 * erst, wenn der neue steht: Bricht es ab, kommt der nächste Start noch einmal.
 */
const OWNER = 'kydon.store.owner'
const IMPORTED = 'kydon.store.imported'
const TEAM = 'kydon.team.store'
const MARKS = 'kydon.deletions.v1'
const KNOWN = 'kydon.sync.known'
const DROP = 'kydon.health.drop'
/** Bezogen sich allein auf den Ablauf dort; der Widerruf selbst steht am Bestand. */
const SPENT = ['kydon.health.purged', 'kydon.health.erased', 'kydon.health.who', 'kydon.health.replaced']
/** Für welches Konto die Zweitschrift noch zu widerrufen ist (`dropPending` in `healthSync.ts`). */
export const DROP_PENDING = 'kydon.health.drop.v1'

interface Mark {
  o: string | null
  a: string
  c: string
  k: string
  w?: unknown
}
type Raw = Record<string, unknown>

const HEALTH: Record<string, LocalArea> = { lab: 'labs', symptom: 'symptoms', cycle: 'cycle', self: 'selfImage', med: 'meds', photo: 'photos', peak: 'peakWeeks' }
const SERIES = { diary: 'diary', workout: 'workouts', decision: 'decisions', meal: 'meals' } as const
type Kind = keyof typeof SERIES

function json(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
const isRaw = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v)
const list = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter(isRaw) : [])

export function takeOverSofort(now = new Date().toISOString()): void {
  try {
    if (![OWNER, IMPORTED, TEAM, MARKS, KNOWN, DROP, ...SPENT].some((key) => localStorage.getItem(key) != null) && !quarantineIsOld()) return
    const owner = json(OWNER) as { id?: unknown; proven?: unknown } | null
    const proven = typeof owner?.id === 'string' && owner.proven === true && localStorage.getItem(IMPORTED) == null ? owner.id : null
    const team = localStorage.getItem(TEAM)
    // Dieselbe Reihenfolge wie dort (`ownerNow`): Daran hängen die Vermerke.
    const pool = readSyncState().pool ?? team ?? (typeof owner?.id === 'string' ? owner.id : null)

    if (occupant() == null && owner) {
      if (proven) writeSyncOwner(proven)
      // Unbelegt oder aus einer Datei: Das fragt `OwnerQuestion`, bevor etwas gezeigt oder gesendet wird.
      else if (localStorage.getItem(STORAGE_KEY) != null) noteUnownedAs(newUnowned())
    }
    if (team && readSyncState().pool == null) writeSyncState({ ...readSyncState(), pool: team })
    const user = isUnowned(readSyncOwner()) ? null : (readSyncOwner() ?? (team || pool == null ? null : pool))

    takeKnown(pool)
    takeGone(pool)
    takeQuarantine()
    const drop = localStorage.getItem(DROP)
    if (drop) setWithReserve(`${DROP_PENDING}:${drop}`, now)
    const open = takeMarks(pool, user, now)
    if (open.length > 0) setWithReserve(MARKS, JSON.stringify(open))
    else localStorage.removeItem(MARKS)
    for (const key of [OWNER, IMPORTED, TEAM, KNOWN, DROP, ...SPENT]) localStorage.removeItem(key)
  } catch {
    /* Kein Platz oder kein Speicher: Die alten Vermerke liegen noch, der nächste Start versucht es wieder. */
  }
}

/** Wer schon im Konto stand: Fehlt er dort, ist er anderswo gelöscht worden. Das fragt der Abgleich, statt ihn neu hochzuladen. */
function takeKnown(pool: string | null): void {
  const known = json(KNOWN) as { o?: unknown; a?: unknown } | null
  if (!known || pool == null || known.o !== pool || !isRaw(known.a)) return
  const here = list((json(STORAGE_KEY) as Raw | null)?.athletes)
  const seen = Object.entries(known.a).filter(([id, at]) => here.some((a) => a.id === id && a.createdAt === at))
  if (seen.length === 0) return
  const state = readSyncState()
  const legacy = state.legacy ?? NONE
  writeSyncState({ ...state, pool: state.pool ?? pool, legacy: { ...legacy, seen: { ...Object.fromEntries(seen.map(([id]) => [id, ''])), ...legacy.seen } } })
}
/** Anderswo verschwunden, hier noch unbeantwortet (`gone` am alten Abgleichstand): Danach fragt der Abgleich weiter, statt sie neu anzulegen. */
function takeGone(pool: string | null): void {
  const raw = json('kydon.sync.v1')
  const gone = isRaw(raw) && Array.isArray(raw.gone) ? raw.gone.filter((id): id is string => typeof id === 'string') : []
  if (gone.length === 0) return
  const state = readSyncState()
  const legacy = state.legacy ?? NONE
  writeSyncState({ ...state, pool: state.pool ?? pool, legacy: { ...legacy, seen: { ...Object.fromEntries(gone.map((id) => [id, ''])), ...legacy.seen } } })
}
const NONE: LegacyState = { seen: {}, base: {}, seriesSyncedAt: null, seriesPushedAt: null, deletedEntries: [] }

/** Gibt zurück, was sich noch nicht zuordnen liess: Es wartet, bis feststeht, wem der Bestand gehört. */
function takeMarks(pool: string | null, user: string | null, now: string): Mark[] {
  const marks = list(json(MARKS)).filter((m): m is Raw & Mark => typeof m.a === 'string' && typeof m.k === 'string')
  if (marks.length === 0) return []
  const data = json(STORAGE_KEY)
  // Aus einer neueren Fassung: Den schreibt hier niemand um. Die Vermerke warten mit ihm.
  if (isRaw(data) && Number(data.version) > CURRENT_SCHEMA_VERSION) return marks
  const people = isRaw(data) ? list(data.athletes) : []
  const waiting: Mark[] = []
  const gone = (area: string, id: string) => ({ area, id, at: now, n: 1, gone: true })
  /** Marken an Personen, die hier liegen. */
  const here = new Map<string, Raw[]>()
  const persons: string[] = []
  const entries: LegacyState['deletedEntries'] = []

  for (const m of marks) {
    const present = m.o == null || m.o === pool
    const account = present ? user : m.o
    /** Unter der Kennung im Konto. In einem anderen Bestand als diesem heisst sie dort, wie sie heisst. */
    const row = present ? rowId(m.a) : rowId(m.a, null, null)
    const cut = m.k.indexOf(':')
    const [kind, id] = cut < 0 ? [m.k, ''] : [m.k.slice(0, cut), m.k.slice(cut + 1)]
    const person = present ? people.find((a) => a.id === m.a) : undefined
    const same = person != null && person.createdAt === m.c

    if (kind === 'withdrawal') {
      // Liegt die Person hier, trägt ihr Bestand den Widerruf selbst.
      if (same) continue
      if (account) rememberWithdrawal(account, row, m)
      else waiting.push(m)
      continue
    }
    if (m.k === 'person') {
      // Unter der Kennung steht hier inzwischen jemand: zurückgeholt, oder ein anderer Mensch. Beides löscht niemanden.
      if (person) continue
      if (present) persons.push(m.a)
      else {
        const left = readLeft(m.o!)
        if (left.pool == null || left.pool === m.o) writeLeft(m.o!, { ...left, pool: m.o, deleted: { ...left.deleted, [m.a]: now } })
      }
      continue
    }
    const area = SERIES[kind as Kind] ?? HEALTH[kind]
    if (!area || !id) continue
    if (same) {
      // Wieder da, etwa aus einer Datei: gilt nicht mehr als gelöscht.
      const holder = kind in HEALTH && kind !== 'peak' ? (isRaw(person.health) ? person.health : {}) : person
      if (list(holder[area]).some((e) => e.id === id)) continue
      if (kind in SERIES) entries.push({ athlete_id: m.a, kind: kind as Kind, entry_id: id, at: now })
      here.set(m.a, [...(here.get(m.a) ?? []), gone(area, id)])
    } else if (account) {
      const left = readLeft(account)
      const old = (left.marks[row] ?? []).filter((x) => x.area !== area || x.id !== id)
      writeLeft(account, { ...left, marks: { ...left.marks, [row]: [...old, gone(area, id) as (typeof old)[number]] } })
    } else waiting.push(m)
  }

  if (isRaw(data) && (here.size > 0 || persons.length > 0)) {
    // Durch die übliche Anhebung: Sie leitet weitere Marken aus dem Änderungsnachweis ab, die sonst fehlten.
    const lifted = parseStoredData(data).data
    const known = (id: string) => (lifted?.athletes.find((a) => a.id === id)?.deletions ?? []) as unknown as Raw[]
    const next = {
      ...data,
      deletions: [...list(data.deletions), ...persons.map((id) => gone('person', id))],
      athletes: (data.athletes as unknown[]).map((a) => (isRaw(a) && here.has(String(a.id)) ? { ...a, deletions: [...known(String(a.id)).filter((x) => !here.get(String(a.id))!.some((m) => m.area === x.area && m.id === x.id)), ...here.get(String(a.id))!] } : a)),
    }
    setWithReserve(STORAGE_KEY, JSON.stringify(next))
  }
  if (persons.length > 0 || entries.length > 0) {
    const state = readSyncState()
    const legacy = entries.length > 0 ? { ...(state.legacy ?? NONE), deletedEntries: [...(state.legacy?.deletedEntries ?? []), ...entries] } : state.legacy
    writeSyncState({ ...state, pool: state.pool ?? pool, legacy, deleted: { ...Object.fromEntries(persons.map((id) => [id, now])), ...state.deleted } })
  }
  return waiting
}

/** Ein Widerruf, dessen Person nicht mehr hier liegt: ins Gedächtnis des Kontos (`healthMemory.ts`). Kommt sie zurück, gilt er. */
function rememberWithdrawal(user: string, row: string, m: Mark): void {
  if (!isRaw(m.w)) return
  const key = `kydon.health.memory.v1:${user}`
  const read = parseStoredData({ version: 42, activeAthleteId: 'x', testDays: [], athletes: [{ id: 'x', name: '', createdAt: m.c, health: { consents: [m.w] } }] }).data
  const consents = read?.athletes[0]?.health.consents ?? []
  if (consents.length === 0) return
  const all = (isRaw(json(key)) ? json(key) : {}) as Record<string, { consents: typeof consents; shares: unknown[] }>
  const old = all[row] ?? { consents: [], shares: [] }
  setWithReserve(key, JSON.stringify({ ...all, [row]: { ...old, consents: mergeConsents(old.consents, consents) } }))
}

/** Dort trug ein Eintrag `path` und `at`, auf Fassung 48 dazu schon Art und Kennung; hier Art, Kennung und Fassung (`quarantine.ts`). Zurückgeholt wird daraus nichts von selbst. */
const isOld = (e: Raw): boolean => typeof e.path === 'string' && typeof e.savedAt !== 'string'
const quarantineIsOld = (): boolean => list(json(QUARANTINE_KEY)).some(isOld)
function takeQuarantine(): void {
  const held = list(json(QUARANTINE_KEY))
  if (!held.some(isOld)) return
  const data = json(STORAGE_KEY)
  const schemaVersion = isRaw(data) && typeof data.version === 'number' ? Math.min(data.version, CURRENT_SCHEMA_VERSION) : 42
  const next = held.map((e) => {
    if (!isOld(e)) return e
    const rest = { reason: String(e.reason ?? ''), raw: e.raw, savedAt: String(e.at ?? ''), schemaVersion }
    if (typeof e.kind === 'string' && typeof e.id === 'string') return { kind: e.kind, id: e.id, ...rest }
    const id = isRaw(e.raw) && typeof e.raw.id === 'string' ? `/${e.raw.id}` : ''
    const kind = String(e.path).split('.').filter((step) => !/^\d+$/.test(step) && step !== 'athletes').join('.')
    return { kind: kind || 'athletes', id: `${String(e.athleteId ?? '')}${id}`, ...rest }
  })
  setWithReserve(QUARANTINE_KEY, JSON.stringify(next))
}
