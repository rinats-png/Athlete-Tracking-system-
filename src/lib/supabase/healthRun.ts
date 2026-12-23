import { healthRecords, type ServerMeta } from '@/lib/health/sync'
import type { StoredAthlete } from '@/lib/store/localStore'

const STATE_KEY = 'kydon.health.sync.v1'
const CHANGED = 'kydon-health-run'

/**
 * Was dieses Gerät vom Server weiss, je Athlet und Zeile — kein Zeitpunkt des
 * letzten Laufs. Eine Zeile gilt als neu, wenn ihr `updated_at` ein anderes ist
 * als das gemerkte; so fehlt auch keine, die in der Lücke zwischen Lesen und
 * Merken kam, und die Uhr des Geräts spielt nicht mit. `updated_at` setzt der
 * Server bei jeder Änderung selbst (`touch_updated_at`).
 */
export interface KnownRow {
  /** `updated_at` der Zeile. */
  at: string
  /** Welche Fassung des Eintrags darin steht: dessen `updatedAt`; `''`: gelöscht. */
  mine: string
  /** Der Eintrag war hier und fehlt; die Kennung, bis der Mensch sagt, was gilt ({@link HealthState.since}). */
  held?: string
  /**
   * Zu `held`: die Zeiten des Servers belegen, dass er schon dort war, als dieses
   * Gerät zuletzt alles gesehen hatte. Fehlt es, kann er neu sein, und «Endgültig
   * löschen» trifft ihn nur, wenn der Mensch ihn einzeln ankreuzt.
   */
  sure?: true
  /** Zu `held`: sein Tag, `''` ohne; damit der Mensch weiss, wonach gefragt ist. Fehlt er, liest ihn der nächste Lauf. */
  day?: string
}
export interface Known {
  meta: ServerMeta | null
  rows: Record<string, KnownRow>
  /** Die Person ist gelöscht und auf dem Server geräumt (`healthPerson.ts`). Kommt sie zurück, entfällt das. */
  gone?: true
}
export type HealthRun = Record<string, Known>

/**
 * DER FEHLER, DEN `since` BEHEBT: bis Schema 42 schickte die App das Löschen eines
 * einzelnen Eintrags nie an den Server, und einen Widerruf nicht in jedem Fall.
 * Ihr Merkstand war ein Zeitpunkt (`{ at }`): bis dahin hatte das Gerät alles
 * gesehen. Er wurde verworfen, der erste Abgleich nach dem Aktualisieren hielt
 * das Gerät für leer und holte alles Gelöschte zurück.
 *
 * Jetzt gilt er für den ersten Lauf noch: was der Server davor schon hatte und
 * hier fehlt, wird weder geholt noch gelöscht, sondern erfragt (`held`). `at` und
 * die Zeit der Zeile kommen beide vom Server, die Uhr des Geräts spielt nicht mit.
 * Was sich so nicht einordnen lässt, wird auch erfragt, zählt aber nicht als `sure`.
 */
interface HealthState {
  athletes: HealthRun
  since?: string
  /** Je Person die Zeilen, die der Mensch wiederhaben will: der nächste Lauf holt sie. */
  back?: Record<string, string[]>
  /** Solange `since` gilt: von wem hier damals Gesundheitsangaben lagen. Wer erst seither kam, dem fehlt nichts. */
  seen?: string[]
  /** Solange `since` gilt, je Person, was hier lag, als ihr Bestand das Gerät verliess: das fehlt nicht. */
  had?: Record<string, string[]>
}

function read(key = STATE_KEY): HealthState {
  try {
    const state = JSON.parse(localStorage.getItem(key) ?? 'null') as (Partial<HealthState> & { at?: unknown }) | null
    if (state?.athletes) return { ...state, athletes: state.athletes }
    return { athletes: {}, ...(typeof state?.at === 'string' ? { since: state.at } : {}) }
  } catch {
    return { athletes: {} }
  }
}
function write(state: HealthState | null, key = STATE_KEY): void {
  try {
    if (state == null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(state))
  } catch {
    /* Ohne Speicher gilt der Stand für diese Sitzung. */
  }
  window.dispatchEvent(new Event(CHANGED))
}

export const readHealthRun = (): HealthRun => read().athletes
export function writeHealthRun(run: HealthRun | null): void {
  if (run == null) return write(null)
  const { back = {}, ...state } = read()
  // Was inzwischen da ist oder dort gelöscht wurde, ist nicht mehr zu holen.
  const open = Object.entries(back).flatMap(([id, rows]) => {
    const left = rows.filter((row) => run[id]?.rows[row]?.held)
    return left.length > 0 ? [[id, left] as const] : []
  })
  write({ ...state, athletes: run, ...(open.length > 0 ? { back: Object.fromEntries(open) } : {}) })
}

/** Bis wann eine ältere Fassung hier alles gesehen hatte. `null`: es gab keine, oder der erste Lauf ist durch. */
export const seenBefore = (): string | null => read().since ?? null
const peopleIn = (athletes: StoredAthlete[]): string[] => athletes.flatMap((a) => (a.health.consents.length > 0 || healthRecords(a).length > 1 ? [a.id] : []))
/** Vor dem ersten Lauf festhalten, von wem hier schon etwas lag: danach bringt er allen ihre Einwilligungen. */
export function notePeople(athletes: StoredAthlete[]): void {
  const state = read()
  if (state.since != null && !state.seen) write({ ...state, seen: peopleIn(athletes) })
}
export const seenHere = (athleteId: string): boolean => read().seen?.includes(athleteId) ?? false
export const leftHere = (athleteId: string): ReadonlySet<string> => new Set(read().had?.[athleteId])
export function endSeenBefore(): void {
  const { since, seen: _s, had: _h, ...state } = read()
  if (since != null) write(state)
}

// --- Was hier fehlt ------------------------------------------------------------

/** Was von einer Person zurückgehalten ist und noch keine Antwort hat (`healthMissing.ts`). */
export function heldRows(athleteId: string): { row: string; entryId: string; sure: boolean; day: string; at: string }[] {
  const { athletes, back } = read()
  const wanted = new Set(back?.[athleteId])
  return Object.entries(athletes[athleteId]?.rows ?? {}).flatMap(([row, { held, sure = false, day = '', at }]) => (held && !wanted.has(row) ? [{ row, entryId: held, sure, day, at }] : []))
}
export const wantedBack = (athleteId: string): ReadonlySet<string> => new Set(read().back?.[athleteId])
export function wantBack(athleteId: string, rows: string[]): void {
  const state = read()
  write({ ...state, back: { ...state.back, [athleteId]: [...new Set([...(state.back?.[athleteId] ?? []), ...rows])] } })
}
/** Für `useSyncExternalStore`: der Merkstand als Text, und wann er sich ändert. */
export const healthRunText = (): string | null => {
  try {
    return localStorage.getItem(STATE_KEY)
  } catch {
    return null
  }
}
export function onHealthRun(changed: () => void): () => void {
  window.addEventListener(CHANGED, changed)
  window.addEventListener('storage', changed)
  return () => {
    window.removeEventListener(CHANGED, changed)
    window.removeEventListener('storage', changed)
  }
}

// --- Wechsel des Bestands ------------------------------------------------------

const both = (a: Record<string, string[]> = {}, b: Record<string, string[]> = {}): Record<string, string[]> =>
  Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((id) => [id, [...new Set([...(a[id] ?? []), ...(b[id] ?? [])])]]))

/**
 * Der Bestand von `owner` verlässt das Gerät. Was je Zeile gemerkt ist, galt für
 * ihn: sonst fehlte dem nächsten alles Ältere. Offene Fragen warten auf ihr Konto,
 * ohne den Tag des Eintrags: der gehört nicht auf das Gerät eines anderen.
 */
export function parkHealthRun(owner: string | null, leaving: StoredAthlete[]): void {
  if (owner) unparkHealthRun(owner)
  notePeople(leaving)
  const { athletes, since, seen, back, had } = read()
  const held = Object.entries(athletes).flatMap(([id, { rows }]) => {
    const open = Object.entries(rows).flatMap(([row, { day: _, ...known }]) => (known.held ? [[row, known] as const] : []))
    return open.length > 0 ? [[id, { meta: null, rows: Object.fromEntries(open) }] as const] : []
  })
  const here = Object.fromEntries(leaving.map((a) => [a.id, healthRecords(a).flatMap((record) => (record.kind === 'meta' ? [] : [record.entryId]))]))
  if (owner && (since != null || held.length > 0)) write({ athletes: Object.fromEntries(held), ...(since != null ? { since, seen, had: both(had, here) } : {}), ...(back ? { back } : {}) }, `${STATE_KEY}:${owner}`)
  write(null)
}
/** Das Konto ist zurück: seine offenen Fragen gelten wieder. */
export function unparkHealthRun(user: string): void {
  const key = `${STATE_KEY}:${user}`
  const parked = read(key)
  if (parked.since == null && Object.keys(parked.athletes).length === 0) return
  const now = read()
  const athletes = { ...now.athletes }
  for (const [id, { rows }] of Object.entries(parked.athletes)) athletes[id] = { ...(athletes[id] ?? { meta: null }), rows: { ...rows, ...athletes[id]?.rows } }
  const since = now.since ?? parked.since
  const seen = parked.seen && [...new Set([...parked.seen, ...(now.seen ?? [])])]
  write({ ...now, athletes, ...(since != null ? { since, ...(seen ? { seen } : {}), had: both(parked.had, now.had) } : {}), back: both(parked.back, now.back) })
  write(null, key)
}
