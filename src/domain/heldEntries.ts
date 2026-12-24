import type { StoredAthlete } from '@/lib/store/localStore'
import { GONE, conflictKey, copyOf, isShared, type Choice, type Conflict, type Shared } from './syncMerge'
import { KIND_OF, type SeriesBase, type SeriesKind } from './syncSeries'
import { SERIES_AREAS, entriesOf, hashOf, type Entry, type SeriesArea } from './syncRecords'

/**
 * Aufgehobene Eingaben: Was eine App älterer Fassung an einer neueren Zeile ändern wollte, hat der Server nicht
 * übernommen, sondern daneben gelegt (`athlete_series_held`, docs/sprint/SERVERSCHUTZ.md). Ob es gilt, entscheidet ein
 * Mensch; bis dahin bleibt es liegen, auf dem Server und für jedes Gerät.
 *
 * Rein: kein Speicher, kein Netz.
 */
export interface HeldEntry {
  /** Kennung des Vermerks. Gelöscht wird immer nach ihr: Zu demselben Eintrag kann ein weiterer dazugekommen sein. */
  id: string
  athleteId: string
  area: SeriesArea
  entryId: string
  value: Entry
}

/** Entschieden, aber noch nicht zurückgeschrieben: je Vermerk der Eintrag, der dafür erst im Konto stehen muss (`null`: keiner). */
export type Settling = Record<string, { athleteId: string; key: string | null }>

const areaOf = Object.fromEntries(SERIES_AREAS.map((area) => [KIND_OF[area], area])) as Record<SeriesKind, SeriesArea>
export const heldArea = (kind: string): SeriesArea | undefined => (kind === 'diary' ? undefined : areaOf[kind as SeriesKind])

/**
 * Wonach zu fragen ist, je Eintrag eine Frage: `rows` in der Reihenfolge, in der sie aufgehoben wurden. Steht zu dem
 * Eintrag oder der Person schon etwas offen, wartet die Eingabe. `same`: Hier steht schon derselbe Inhalt.
 */
export function askHeld(athletes: StoredAthlete[], rows: HeldEntry[], open: Conflict[], settling: Settling, blocked: ReadonlySet<string>): { conflicts: Conflict[]; same: HeldEntry[] } {
  const asked = new Set(open.map(conflictKey))
  const conflicts: Conflict[] = []
  const same: HeldEntry[] = []
  for (const row of rows) {
    const athlete = athletes.find((a) => a.id === row.athleteId)
    const question = { athleteId: row.athleteId, area: row.area, id: row.entryId }
    if (!athlete || settling[row.id] || blocked.has(conflictKey(question)) || asked.has(conflictKey(question)) || asked.has(conflictKey({ athleteId: row.athleteId, area: 'person', id: row.athleteId }))) continue
    const mine = entriesOf(athlete, row.area).get(row.entryId)
    if (mine && hashOf(mine) === hashOf(row.value)) {
      same.push(row)
      continue
    }
    asked.add(conflictKey(question))
    conflicts.push({ ...question, fields: [], theirs: row.value, mineGone: !mine, markN: 0, revision: null, held: [row.id] })
  }
  return { conflicts, same }
}

/** Was nach der Antwort erst im Konto stehen muss, ehe der Vermerk geht. */
export function settledBy(c: Conflict, choice: Choice): Settling {
  const entry = choice === 'mine' ? null : choice === 'both' ? String(copyOf(c).id) : c.id
  return Object.fromEntries((c.held ?? []).map((id) => [id, { athleteId: c.athleteId, key: entry === null ? null : `${c.area}/${entry}` }]))
}

/** Ob die Antwort im Konto angekommen ist: Der Eintrag steht dort so wie hier, oder er ist seither auf beiden Seiten gelöscht. */
export function heldIsDone(settled: Settling[string], athletes: StoredAthlete[], base: Record<string, SeriesBase>, open: Conflict[]): boolean {
  const { athleteId, key } = settled
  if (key === null) return true
  const athlete = athletes.find((a) => a.id === athleteId)
  if (!athlete || open.some((c) => c.athleteId === athleteId && (c.area === 'person' || `${c.area}/${c.id}` === key))) return false
  const [area, ...id] = key.split('/')
  const mine = entriesOf(athlete, area as SeriesArea).get(id.join('/'))
  const shared: Shared | undefined = base[athleteId]?.[key]?.[1]
  return mine ? isShared(area as SeriesArea, mine, shared) : shared === undefined || shared === GONE
}
