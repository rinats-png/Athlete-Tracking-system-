import { categoryOf, healthRecords, type ServerMeta } from '@/lib/health/sync'
import type { StoredAthlete } from '@/lib/store/localStore'
import type { HealthCategory } from '@/lib/store/schema'
import { isElsewhere, localId, rowId, teamPool } from './healthRowId'
import { readSyncState } from './syncState'
import { setWithReserve, storedUser } from './session'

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
  /**
   * Zu `held`, umgekehrt: der Eintrag liegt hier, und seine Zeile fehlt auf dem Server. Sie wurde wohl auf einem anderen
   * Gerät gelöscht, und auch der Vermerk davon ist dort nach 90 Tagen geräumt (`purge_expired`). DER FEHLER, DEN DAS
   * BEHEBT: ein so lange abwesendes Gerät hielt den Eintrag für neu und legte ihn wieder an.
   */
  lost?: true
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
  /**
   * Je Person die Zeilen, die er endgültig löschen will, mit der Fassung (`at`), die er vor sich hatte. Steht dort
   * inzwischen eine andere, trifft die Antwort sie nicht: sie wird noch einmal erfragt.
   */
  drop?: Record<string, Record<string, string>>
  /** Solange `since` gilt: von wem hier damals Gesundheitsangaben lagen. Wer erst seither kam, dem fehlt nichts. */
  seen?: string[]
  /** Solange `since` gilt, je Person, was hier lag, als sie zuletzt das Gerät verliess: das fehlt nicht. */
  had?: Record<string, string[]>
  /** In welchem Team dieser Stand entstand; fehlt es, im eigenen Bestand. Die erste Person ist dort jemand anderes, ausser {@link SyncState.self} nennt sie. */
  pool?: string
  self?: string
}

function read(): HealthState {
  try {
    const state = JSON.parse(localStorage.getItem(STATE_KEY) ?? 'null') as (Partial<HealthState> & { at?: unknown }) | null
    if (state?.athletes) return asHere({ ...state, athletes: state.athletes })
    return { athletes: {}, ...(typeof state?.at === 'string' ? { since: state.at } : {}) }
  } catch {
    return { athletes: {} }
  }
}
const stand = () => ({ pool: teamPool() ?? undefined, self: (teamPool() && readSyncState().self) || undefined })
/** Der Bestand wechselte: Wer hier als erste Person steht, ist vielleicht nicht mehr dieselbe, und die eigene heisst vielleicht anders. */
function asHere(state: HealthState): HealthState {
  const now = stand()
  if (state.pool === now.pool && state.self === now.self) return state
  const { athletes, back, drop, had, seen, pool = null, self = null, ...others } = state
  const here = (id: string) => localId(rowId(id, pool, self))
  const rest = <T,>(map: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(map).flatMap(([id, x]) => (isElsewhere(here(id)) ? [] : [[here(id), x] as const])))
  return { ...others, ...now, athletes: rest(athletes), ...(back && { back: rest(back) }), ...(drop && { drop: rest(drop) }), ...(had && { had: rest(had) }), ...(seen && { seen: seen.map(here).filter((id) => !isElsewhere(id)) }) }
}
function write(state: HealthState | null): void {
  try {
    if (state == null) localStorage.removeItem(STATE_KEY)
    else localStorage.setItem(STATE_KEY, JSON.stringify({ ...state, ...stand() }))
  } catch {
    /* Ohne Speicher gilt der Stand für diese Sitzung. */
  }
  window.dispatchEvent(new Event(CHANGED))
}

export const readHealthRun = (): HealthRun => read().athletes
export function writeHealthRun(run: HealthRun | null): void {
  if (run == null) {
    // Neuer Schlüssel oder dort alles gelöscht: auch das Weggelegte gilt nicht mehr.
    writeParked(storedUser()?.id ?? '', {})
    return write(null)
  }
  const { back = {}, drop = {}, ...state } = read()
  // Was inzwischen da ist oder dort gelöscht wurde, ist weder zu holen noch zu löschen.
  const held = (id: string, row: string) => run[id]?.rows[row]?.held != null
  const open = Object.entries(back).flatMap(([id, rows]) => {
    const left = rows.filter((row) => held(id, row))
    return left.length > 0 ? [[id, left] as const] : []
  })
  const going = Object.entries(drop).flatMap(([id, rows]) => {
    const left = Object.entries(rows).filter(([row]) => held(id, row))
    return left.length > 0 ? [[id, Object.fromEntries(left)] as const] : []
  })
  write({ ...state, athletes: run, ...(open.length > 0 ? { back: Object.fromEntries(open) } : {}), ...(going.length > 0 ? { drop: Object.fromEntries(going) } : {}) })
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

// --- Der Bestand verlässt das Gerät, das Konto bleibt -----------------------------

/** Je Person, was beim Verlassen noch offen war ({@link HealthState}). Ohne den Tag eines Eintrags: ihn bringt der nächste Lauf wieder mit. */
interface Parked {
  rows: Record<string, KnownRow>
  back?: string[]
  drop?: Record<string, string>
  since?: string
  seen?: boolean
  had?: string[]
}
function readParked(user: string): Record<string, Parked> {
  try {
    return (JSON.parse(localStorage.getItem(`${STATE_KEY}:${user}`) ?? 'null') as Record<string, Parked> | null) ?? {}
  } catch {
    return {}
  }
}
function writeParked(user: string, parked: Record<string, Parked>): void {
  try {
    if (Object.keys(parked).length === 0) localStorage.removeItem(`${STATE_KEY}:${user}`)
    else setWithReserve(`${STATE_KEY}:${user}`, JSON.stringify(parked))
  } catch {
    /* Kein Platz: dann fragt nach der Rückkehr niemand. */
  }
}

/**
 * Der Bestand von `user` macht einem anderen Platz, im selben Konto: ein Wechsel
 * ins Team, «Alle Daten löschen». Beim Kontowechsel geht dieser Stand mit dem Bestand.
 *
 * DER FEHLER, DEN DAS BEHEBT: Nach der Rückkehr war vergessen, wonach hier
 * gefragt war, und der nächste Lauf holte in der alten App Gelöschtes still wieder.
 */
export function parkHealthRun(user: string, leaving: StoredAthlete[]): void {
  unparkHealthRun(user, leaving.map((a) => a.id))
  notePeople(leaving)
  const { athletes, since, seen, back, drop, had } = read()
  const parked = readParked(user)
  for (const a of leaving) {
    const rows = Object.fromEntries(Object.entries(athletes[a.id]?.rows ?? {}).flatMap(([row, { day: _, ...known }]) => (known.held ? [[row, known] as const] : [])))
    if (since == null && Object.keys(rows).length === 0) continue
    const here = healthRecords(a).flatMap((r) => (r.kind === 'meta' ? [] : [r.entryId]))
    parked[rowId(a.id)] = { rows, back: back?.[a.id], drop: drop?.[a.id], ...(since == null ? {} : { since, seen: seen?.includes(a.id), had: [...new Set([...(had?.[a.id] ?? []), ...here])] }) }
  }
  writeParked(user, parked)
  write(null)
}
/** Diese Personen sind wieder hier: ihre offenen Fragen gelten wieder. Wer noch fehlt, wartet weiter. */
export function unparkHealthRun(user: string, here: string[]): void {
  const parked = readParked(user)
  const back = here.filter((id) => parked[rowId(id)])
  if (back.length === 0) return
  const state = read()
  for (const id of back) {
    const p = parked[rowId(id)]
    delete parked[rowId(id)]
    state.athletes[id] = { ...(state.athletes[id] ?? { meta: null }), rows: { ...p.rows, ...state.athletes[id]?.rows } }
    if (p.back) state.back = { ...state.back, [id]: [...new Set([...p.back, ...(state.back?.[id] ?? [])])] }
    if (p.drop) state.drop = { ...state.drop, [id]: { ...p.drop, ...state.drop?.[id] } }
    if (p.since == null) continue
    state.since ??= p.since
    state.seen = [...(state.seen ?? []), ...(p.seen ? [id] : [])]
    state.had = { ...state.had, [id]: p.had ?? [] }
  }
  write(state)
  writeParked(user, parked)
}

// --- Was hier fehlt ------------------------------------------------------------

export interface HeldRow {
  /** Kennung der Zeile. */
  row: string
  /** Kennung des Eintrags, mit seiner Art. */
  entryId: string
  /** Er war hier, als dieses Gerät zuletzt alles gesehen hatte. Sonst kann ihn seither ein anderes erfasst haben. */
  sure: boolean
  /** Sein Tag, `''` ohne. */
  day: string
  /** Wann der Server die Zeile zuletzt bekam: ihre Fassung. */
  at: string
  /** Der Eintrag ist hier, die Zeile fehlt ({@link KnownRow.lost}). */
  lost: boolean
}
/** Was von einer Person zurückgehalten ist und nicht wieder her soll (`healthMissing.ts`). */
export function heldRows(athleteId: string): HeldRow[] {
  const { athletes, back } = read()
  const wanted = new Set(back?.[athleteId])
  return Object.entries(athletes[athleteId]?.rows ?? {}).flatMap(([row, { held, sure = false, day = '', at, lost = false }]) => (held && !wanted.has(row) ? [{ row, entryId: held, sure, day, at, lost }] : []))
}
/** Einträge dieser Art, die hier liegen und im Konto vielleicht gelöscht sind: sie gehen in keine Abschrift. */
export const lostEntries = (athleteId: string, category: HealthCategory): ReadonlySet<string> =>
  new Set(heldRows(athleteId).flatMap(({ entryId, lost }) => (lost && categoryOf(entryId) === category ? [entryId.slice(entryId.indexOf(':') + 1)] : [])))
export const wantedBack = (athleteId: string): ReadonlySet<string> => new Set(read().back?.[athleteId])
export function wantBack(athleteId: string, rows: string[]): void {
  const state = read()
  write({ ...state, back: { ...state.back, [athleteId]: [...new Set([...(state.back?.[athleteId] ?? []), ...rows])] } })
}
/** Vor der Löschmarke zu rufen: eine Marke ohne die Fassung dazu träfe jede. */
export function dropAsSeen(athleteId: string, rows: Pick<HeldRow, 'row' | 'at'>[]): void {
  const state = read()
  write({ ...state, drop: { ...state.drop, [athleteId]: { ...state.drop?.[athleteId], ...Object.fromEntries(rows.map(({ row, at }) => [row, at])) } } })
}
/** Ob die Zeile in dieser Fassung (`at`) eine andere ist als die, zu der «Endgültig löschen» gesagt wurde. */
export function changedSinceDrop(athleteId: string): (row: string, at: string | undefined) => boolean {
  const seen = read().drop?.[athleteId] ?? {}
  return (row, at) => seen[row] != null && seen[row] !== at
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
