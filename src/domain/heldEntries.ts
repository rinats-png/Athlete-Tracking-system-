import type { StoredAthlete } from '@/lib/store/localStore'
import { answerDay, dayStamp } from './syncDays'
import { dayEntry, dayFields } from './syncDay'
import { GONE, conflictKey, copyOf, isShared, type Choice, type Conflict, type Shared } from './syncMerge'
import { KIND_OF, type SeriesBase, type SeriesKind } from './syncSeries'
import { SERIES_AREAS, entriesOf, hashOf, type Entry, type SeriesArea } from './syncRecords'

/**
 * Aufgehobene Eingaben: Was eine App älterer Fassung an einer neueren Zeile ändern wollte, hat der Server nicht
 * übernommen, sondern daneben gelegt (`athlete_series_held`, docs/sprint/SERVERSCHUTZ.md). Ob es gilt, entscheidet ein
 * Mensch; bis dahin bleibt es liegen, auf dem Server und für jedes Gerät.
 *
 * Es kann auch gar keine Zeile dazu geben: Unter «athlete-1» stand früher jemand, der gelöscht und geräumt ist, und der
 * Server weiss nicht, wem der Eintrag gehört. Auch ganze Tage des Tagebuchs liegen so hier. Dann heisst die Frage: Gehört
 * das zu dieser Person?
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
  /** Es gehören gesundheitsnahe Angaben dazu, die dieses Gerät ohne Einwilligung nicht zeigt. Gefragt wird nach dem Rest, und die Frage sagt es. */
  partly?: true
}

/**
 * Entschieden, aber noch nicht zurückgeschrieben: je Vermerk der Eintrag, der dafür erst im Konto stehen muss (`null`: keiner).
 * `answered`: der Eintrag, nach dem gefragt war, und die Fingerabdrücke beider Fassungen. Antwortet ein anderes Gerät auf
 * dieselbe Frage anders, ist keine der beiden Antworten die richtige: Dann bleiben beide Fassungen (`syncSeries.ts`).
 */
export type Settling = Record<string, { athleteId: string; key: string | null; answered?: { key: string; kept: string; held: string } }>

const areaOf = Object.fromEntries(SERIES_AREAS.map((area) => [KIND_OF[area], area])) as Record<SeriesKind, SeriesArea>
export const heldArea = (kind: string): SeriesArea | undefined => areaOf[kind as SeriesKind]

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
    // Ein Tag heisst, wie er hier heisst: Auf jedem Gerät kann er unter einer anderen Kennung stehen.
    const day = row.area === 'diary' ? String(row.value.day) : undefined
    const today = day === undefined ? undefined : athlete?.diary.find((e) => e.day === day)
    const question = { athleteId: row.athleteId, area: row.area, id: today?.id ?? row.entryId }
    if (!athlete || settling[row.id] || blocked.has(conflictKey(question)) || asked.has(conflictKey(question)) || asked.has(conflictKey({ athleteId: row.athleteId, area: 'person', id: row.athleteId }))) continue
    if (day !== undefined) {
      const [here, there] = [dayFields((today ?? {}) as Entry), dayFields(row.value)]
      const fields = [...there.keys()].filter((key) => hashOf(here.get(key)) !== hashOf(there.get(key))).sort()
      if (fields.length === 0 && !row.partly) {
        same.push(row)
        continue
      }
      asked.add(conflictKey(question))
      const like = { ...((today as Entry | undefined) ?? row.value), id: question.id, sessions: [...((today?.sessions ?? []) as Entry[]), ...((row.value.sessions ?? []) as Entry[])] }
      conflicts.push({ ...question, fields, theirs: dayEntry(new Map([...here, ...there]), like), mineGone: false, markN: 0, revision: null, day, seen: {}, held: [row.id], ...(row.partly ? { partly: true as const } : {}) })
      continue
    }
    const mine = entriesOf(athlete, row.area).get(row.entryId)
    if (mine && !row.partly && hashOf(mine) === hashOf(row.value)) {
      same.push(row)
      continue
    }
    asked.add(conflictKey(question))
    conflicts.push({ ...question, fields: [], theirs: row.value, mineGone: !mine, markN: 0, revision: null, held: [row.id], ...(row.partly ? { partly: true as const } : {}) })
  }
  return { conflicts, same }
}

/** Was nach der Antwort erst im Konto stehen muss, ehe der Vermerk geht. */
export function settledBy(c: Conflict, choice: Choice, mine: Entry | undefined): Settling {
  const entry = choice === 'mine' && !mine ? null : c.area === 'diary' ? c.day! : choice === 'both' ? String(copyOf(c).id) : c.id
  const answered = mine && c.theirs && c.area !== 'diary' ? { key: `${c.area}/${c.id}`, kept: hashOf(mine), held: hashOf(c.theirs) } : undefined
  return Object.fromEntries((c.held ?? []).map((id) => [id, { athleteId: c.athleteId, key: entry === null ? null : `${c.area}/${entry}`, ...(answered ? { answered } : {}) }]))
}

/** Einen Tag behalten, wie er hier steht: als eigene Eingabe. Sonst löste ihn still ab, wer auf einem anderen Gerät anders antwortet. */
export const keepDay = (athlete: StoredAthlete, c: Conflict, id: string, at: string): StoredAthlete | null => (athlete.tage?.[c.day!] ? answerDay(athlete, c, 'mine', id, at) : athlete)

/** Einen aufgehobenen Tag übernehmen: seine Angaben, und was hier sonst an dem Tag steht, bleibt. */
export const takeHeldDay = (athlete: StoredAthlete, c: Conflict, id: string, at: string): StoredAthlete | null =>
  // Steht der Tag hier noch ohne Listen, bringt sie der nächste Abgleich.
  !athlete.tage?.[c.day!] && athlete.diary.some((e) => e.day === c.day) ? null : answerDay({ ...athlete, tage: { ...athlete.tage, [c.day!]: athlete.tage?.[c.day!] ?? {} } }, c, 'theirs', id, at)

/** Wohin der Vermerk gehört, wenn hier schon dasselbe steht. */
export const heldKey = (row: HeldEntry): string => `${row.area}/${row.area === 'diary' ? String(row.value.day) : row.entryId}`

/** Ob die Antwort im Konto angekommen ist: Der Eintrag steht dort so wie hier, oder er ist seither auf beiden Seiten gelöscht. */
export function heldIsDone(settled: Settling[string], athletes: StoredAthlete[], base: Record<string, SeriesBase>, open: Conflict[]): boolean {
  const { athleteId, key, answered } = settled
  if (key === null) return true
  if (answered && answered.key !== key && !heldIsDone({ athleteId, key: answered.key }, athletes, base, open)) return false
  const athlete = athletes.find((a) => a.id === athleteId)
  if (!athlete || open.some((c) => c.athleteId === athleteId && (c.area === 'person' || `${c.area}/${c.id}` === key))) return false
  const [area, ...id] = key.split('/')
  if (area === 'diary') {
    const lists = athlete.tage?.[id[0]]
    if (open.some((c) => c.athleteId === athleteId && c.area === 'diary' && c.day === id[0])) return false
    return !lists || Object.keys(lists).length === 0 || Object.entries(base[athleteId] ?? {}).some(([k, [, shared]]) => k.startsWith('diary/') && shared === dayStamp(id[0], lists))
  }
  const mine = entriesOf(athlete, area as SeriesArea).get(id.join('/'))
  const shared: Shared | undefined = base[athleteId]?.[key]?.[1]
  return mine ? isShared(area as SeriesArea, mine, shared) : shared === undefined || shared === GONE
}
