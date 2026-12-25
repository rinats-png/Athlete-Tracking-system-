import type { StoredAthlete, StoredData } from '@/lib/store/localStore'
import { emptyAthlete } from '@/lib/store/schema'
import { fingerprint } from './fingerprint'

/**
 * Der Bestand eines Athleten als Datensätze — die gemeinsame Sprache von
 * Abgleich (`syncMerge.ts`), Löschmarken und Wiederherstellen (`restore.ts`).
 *
 * Ein BEREICH ist eine Liste eigenständiger Einträge. Drei Sorten:
 *   doc      liegen auf dem Server im Dokument des Athleten,
 *   series   liegen dort als je eine Zeile (Tagebuch, Training …),
 *   local    verlassen das Gerät auf diesem Weg nie.
 * Angaben, die es nur einmal gibt, stehen in den Bereichen `profile` und
 * `athlete` und werden Feld für Feld betrachtet.
 *
 * Rein: kein Speicher, kein Netz. Gibt neue Objekte zurück, ändert nichts.
 */

export const DOC_AREAS = ['assessments', 'results', 'observations', 'biometrics', 'trainingBlocks', 'planTemplates', 'customExercises', 'focuses', 'motionEntries', 'calibrations', 'referenceReps'] as const
export const SERIES_AREAS = ['diary', 'workouts', 'decisions', 'meals'] as const
export const LOCAL_AREAS = ['activities', 'peakWeeks', 'labs', 'symptoms', 'cycle', 'selfImage', 'meds', 'photos'] as const
export const LIST_AREAS = [...DOC_AREAS, ...SERIES_AREAS, ...LOCAL_AREAS] as const

export type DocArea = (typeof DOC_AREAS)[number]
export type SeriesArea = (typeof SERIES_AREAS)[number]
export type LocalArea = (typeof LOCAL_AREAS)[number]
export type ListArea = (typeof LIST_AREAS)[number]
/** `athlete`: Name, Notizen und Einstellungen; `person`: der Athlet als Ganzes (nur Löschungen). */
export type RecordArea = ListArea | 'profile' | 'athlete' | 'person'

export type DeletionMark = StoredData['deletions'][number]
export type Entry = Record<string, unknown>

/** Unter diesem Namen stehen an einem Datensatz die Kennungen seiner Einträge (`entryStamps.ts`). Kein Inhalt: Der Fingerabdruck übergeht sie. */
export const STAMPS = 'eintrag'

const HEALTH = new Set<string>(['labs', 'symptoms', 'cycle', 'selfImage', 'meds', 'photos'])

export function listOf(athlete: StoredAthlete, area: ListArea): Entry[] {
  const source = HEALTH.has(area) ? (athlete.health as unknown as Entry) : (athlete as unknown as Entry)
  return (source[area] as Entry[] | undefined) ?? []
}

export function withList(athlete: StoredAthlete, area: ListArea, list: Entry[]): StoredAthlete {
  if (HEALTH.has(area)) return { ...athlete, health: { ...athlete.health, [area]: list } }
  return { ...athlete, [area]: list }
}

/** Was einen Eintrag ausmacht. Körperwerte gibt es einmal je Tag; ihre Kennung ist der Tag. */
export function idOf(area: ListArea, entry: Entry): string {
  return String(area === 'biometrics' ? entry.measuredOn : entry.id)
}

/** Einträge eines Bereichs nach Kennung. Doppelte Kennungen (sehr alte Stände) gehen nicht unter. */
export function entriesOf(athlete: StoredAthlete, area: ListArea): Map<string, Entry> {
  const out = new Map<string, Entry>()
  for (const entry of listOf(athlete, area)) {
    let id = idOf(area, entry)
    for (let n = 2; out.has(id); n++) id = `${idOf(area, entry)}#${n}`
    out.set(id, entry)
  }
  return out
}

const SORTED: Partial<Record<ListArea, string>> = { biometrics: 'measuredOn', assessments: 'performedOn', results: 'performedAt' }

/** Neue Fassung einer Liste: bisherige Reihenfolge, Neues hinten; datierte Listen jüngste zuerst wie bisher. */
export function arrange(area: ListArea, order: Iterable<string>, entries: Map<string, Entry>): Entry[] {
  const out: Entry[] = []
  const placed = new Set<string>()
  for (const id of [...order, ...entries.keys()]) {
    const entry = entries.get(id)
    if (!entry || placed.has(id)) continue
    placed.add(id)
    out.push(entry)
  }
  const by = SORTED[area]
  return by ? out.sort((a, b) => String(b[by]).localeCompare(String(a[by]))) : out
}

// --- Fingerabdrücke ----------------------------------------------------------

/** Leeres zählt wie «fehlt»; Zeitstempel und verdichtete Bewegungszeilen sind kein Inhalt. */
function essence(value: unknown, top: boolean): unknown {
  if (Array.isArray(value)) return value.length === 0 ? undefined : value.map((v) => essence(v, false) ?? null)
  if (value && typeof value === 'object') {
    const out: Entry = {}
    let any = false
    for (const [key, v] of Object.entries(value)) {
      if (key === STAMPS || (top && (key === 'createdAt' || key === 'updatedAt'))) continue
      // `compactWorkoutsMotion` verdichtet ältere Sätze — eine Speicherfrage, keine Änderung.
      const e = key === 'motion' && v && typeof v === 'object' ? essence({ ...(v as Entry), reps: null, cmp: null }, false) : essence(v, false)
      if (e === undefined) continue
      out[key] = e
      any = true
    }
    return any ? out : undefined
  }
  return value == null || value === '' ? undefined : value
}

const hashes = new WeakMap<object, string>()

/** Fingerabdruck des Inhalts; leer = ''. */
export function hashOf(value: unknown): string {
  if (value && typeof value === 'object') {
    const known = hashes.get(value)
    if (known !== undefined) return known
    const e = essence(value, true)
    const hash = e === undefined ? '' : fingerprint(e)
    hashes.set(value, hash)
    return hash
  }
  const e = essence(value, true)
  return e === undefined ? '' : fingerprint(e)
}

/** Derselbe Inhalt unter anderer Kennung? Für Doppelte, die auf zwei Geräten zugleich entstanden sind. */
export function signatureOf(entry: Entry): string {
  const strip = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(strip)
    if (!v || typeof v !== 'object') return v
    return Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'id' && k !== 'assessmentId' && k !== 'diarySessionId').map(([k, x]) => [k, strip(x)]))
  }
  return hashOf(strip(entry))
}

/**
 * Technisches Doppel: gleicher Inhalt UND gleicher Erfassungszeitpunkt. Gleiche
 * Werte zu verschiedenen Zeitpunkten sind zwei Einträge und bleiben beide: ein
 * sichtbares Doppel lässt sich löschen, ein still verworfener Eintrag nicht
 * zurückholen.
 */
export const twinKey = (entry: Entry): string => `${String(entry.createdAt ?? '')}|${signatureOf(entry)}`

// --- Felder ------------------------------------------------------------------

/** Bereiche, die Feld für Feld zusammengeführt werden statt als Ganzes. */
export type FieldArea = 'diary' | 'biometrics' | 'trainingBlocks' | 'profile' | 'athlete'
export const isFieldArea = (area: RecordArea): area is FieldArea => area === 'diary' || area === 'biometrics' || area === 'trainingBlocks' || area === 'profile' || area === 'athlete'

/** Angaben am Athleten, die es nur einmal gibt. */
export const ATHLETE_FIELDS = ['name', 'notes', 'isSelf', 'shareCheckins', 'archived', 'consent', 'cockpit', 'nutrition', 'coachMaxAge', 'diaryFields'] as const

/** Je Test eine eigene Angabe: Ziele für zwei verschiedene Tests widersprechen sich nicht. */
const PER_TEST = ['testGoals', 'reminderIntervalDays'] as const
const BOOKKEEPING = new Set(['id', 'day', 'measuredOn', 'createdAt', 'updatedAt', STAMPS])
type Completion = StoredAthlete['trainingBlocks'][number]['completions'][number]
type Move = StoredAthlete['trainingBlocks'][number]['moves'][number]

/**
 * Einen Datensatz in seine Felder zerlegen. Einheiten eines Tagebuchtags,
 * Erledigungen und Verschiebungen eines Plans sind eigene Felder: wer am
 * Telefon Montag abhakt und am Rechner Dienstag, will beides.
 */
export function fieldsOf(area: FieldArea, value: Entry): Map<string, unknown> {
  const out = new Map<string, unknown>()
  const put = (key: string, v: unknown) => {
    let k = key
    for (let n = 2; out.has(k); n++) k = `${key}#${n}`
    if (hashOf(v) !== '') out.set(k, v)
  }
  if (area === 'trainingBlocks') {
    const { completions, moves, [STAMPS]: _stamps, ...core } = value
    put('core', core)
    for (const c of (completions ?? []) as Completion[]) put(`c:${c.sessionId}|${c.planDay ?? c.day}`, c)
    for (const m of (moves ?? []) as Move[]) put(`m:${m.sessionId}|${m.from}`, m)
    return out
  }
  if (area === 'athlete') {
    for (const key of ATHLETE_FIELDS) put(key, value[key])
    return out
  }
  for (const [key, v] of Object.entries(value)) {
    if (key === STAMPS || (area !== 'profile' && BOOKKEEPING.has(key))) continue
    if (area === 'profile' && PER_TEST.some((k) => k === key)) {
      for (const [slug, own] of Object.entries((v ?? {}) as Entry)) put(`${key}:${slug}`, own)
      continue
    }
    if (area === 'diary' && key === 'sessions') {
      for (const s of v as Entry[]) put(`s:${String(s.id)}`, s)
      continue
    }
    put(key, v)
  }
  return out
}

/** Gegenstück zu {@link fieldsOf}. `like` gibt Leerwerte, Kennung und Zeitstempel vor. */
export function valueOf(area: FieldArea, fields: Map<string, unknown>, like: Entry): Entry {
  const pick = (prefix: string) => [...fields].filter(([k]) => k.startsWith(prefix)).map(([, v]) => v)
  if (area === 'trainingBlocks') {
    const core = (fields.get('core') ?? like) as Entry
    return { ...like, ...core, completions: pick('c:'), moves: pick('m:') }
  }
  const out: Entry = { ...like }
  // Leer ist, was im leeren Bestand steht: Ein '' in einer Auswahl oder einem Datum macht den ganzen Athleten unlesbar, und der Abgleich steht.
  const blank: Entry | null = area === 'athlete' ? (emptyAthlete() as unknown as Entry) : area === 'profile' ? (emptyAthlete().profile as unknown as Entry) : null
  const keys = area === 'athlete' ? [...ATHLETE_FIELDS] : [...new Set([...Object.keys(like), ...fields.keys()])]
  for (const key of keys) {
    if (key === STAMPS || key.startsWith('s:') || (area !== 'profile' && area !== 'athlete' && BOOKKEEPING.has(key))) continue
    if (area === 'diary' && key === 'sessions') continue
    if (area === 'profile' && PER_TEST.some((k) => key === k || key.startsWith(`${k}:`))) continue
    out[key] = fields.has(key) ? fields.get(key) : blank && key in blank ? blank[key] : emptyLike(like[key])
  }
  if (area === 'profile') for (const key of PER_TEST) out[key] = Object.fromEntries([...fields].filter(([k]) => k.startsWith(`${key}:`)).map(([k, v]) => [k.slice(key.length + 1), v]))
  if (area === 'diary') out.sessions = pick('s:')
  return out
}

/** Der Leerwert eines Felds: Text bleibt Text, Liste bleibt Liste, Schalter bleibt Schalter. */
function emptyLike(value: unknown): unknown {
  if (typeof value === 'string') return ''
  if (Array.isArray(value)) return []
  if (typeof value === 'boolean') return value
  return value && typeof value === 'object' && hashOf(value) === '' ? value : null
}

// --- Löschmarken ---------------------------------------------------------------

/** So viele erledigte Marken hält ein Athlet; die ältesten fallen zuerst heraus. */
export const DELETIONS_KEEP = 2000
/** Mehr nimmt der Bestand nicht an (`schema.ts`): erst dann fällt auch heraus, was noch offen ist. */
const DELETIONS_MAX = 5000

export const markKey = (m: { area: string; id: string }): string => `${m.area}/${m.id}`

/**
 * Der Zähler entscheidet, nicht die Uhr; bei Gleichstand gilt die Löschung.
 *
 * Haben zwei Geräte denselben Eintrag gelöscht, unterscheiden sich die Marken
 * nur noch im Zeitpunkt. Welcher bleibt, ist einerlei — aber beide Seiten
 * müssen denselben wählen, sonst schreibt jeder Lauf seine Marke zurück und
 * kein Gerät kommt zur Ruhe. Deshalb darf nie zählen, welche Marke «die
 * eigene» ist.
 */
export function newerMark(a: DeletionMark | undefined, b: DeletionMark | undefined): DeletionMark | undefined {
  if (!a || !b) return a ?? b
  if (a.n !== b.n) return a.n > b.n ? a : b
  if (a.gone !== b.gone) return a.gone ? a : b
  return a.at >= b.at ? a : b
}

/** Was mit dem Abgleich reist. Der Rest bleibt auf dem Gerät und dient nur der Vorschau beim Wiederherstellen. */
const TRAVELS = new Set<string>([...DOC_AREAS, ...SERIES_AREAS, 'person'])

/**
 * Die Liste kürzen, ohne eine Löschung zu vergessen, die noch nicht im Konto
 * ist (`open`): sonst holte der nächste Abgleich den Eintrag zurück. Nach dem
 * Alter wird nur unter dem Erledigten gewählt — es ist die Uhr dieses Geräts,
 * und geht sie nach, sind gerade die frischen Marken die ältesten.
 *
 * `group`: nur diese Marken beurteilt der Aufrufer; die übrigen bleiben stehen
 * und zählen nicht mit.
 */
export function packMarks(marks: Iterable<DeletionMark>, open: (m: DeletionMark) => boolean = () => false, group: (m: DeletionMark) => boolean = () => true): DeletionMark[] {
  const list = [...marks]
  if (list.length <= DELETIONS_KEEP) return list
  const byAge = (a: DeletionMark, b: DeletionMark) => b.at.localeCompare(a.at) || markKey(a).localeCompare(markKey(b))
  const own = list.filter(group)
  const done = own.filter((m) => !open(m)).sort(byAge)
  const drop = new Set(done.slice(Math.max(0, DELETIONS_KEEP - (own.length - done.length))))
  const kept = drop.size === 0 ? list : list.filter((m) => !drop.has(m))
  return kept.length <= DELETIONS_MAX ? kept : kept.sort(byAge).slice(0, DELETIONS_MAX)
}

/** Marken nachführen: `removed` sind gelöscht, `added` (falls früher gelöscht) wieder da. */
export function remark(marks: DeletionMark[], area: RecordArea, removed: string[], added: string[], at: string): DeletionMark[] {
  if (removed.length === 0 && (added.length === 0 || marks.length === 0)) return marks
  const map = new Map(marks.map((m) => [markKey(m), m]))
  let changed = false
  for (const id of removed) {
    const key = markKey({ area, id })
    map.set(key, { area, id, at, n: (map.get(key)?.n ?? 0) + 1, gone: true })
    changed = true
  }
  for (const id of added) {
    const key = markKey({ area, id })
    const known = map.get(key)
    if (!known?.gone) continue
    map.set(key, { area, id, at, n: known.n + 1, gone: false })
    changed = true
  }
  // Was schon im Konto ist, weiss erst der Abgleich: hier gilt alles als offen, was dorthin gehört.
  return changed ? packMarks(map.values(), (m) => TRAVELS.has(m.area)) : marks
}

/**
 * Was eine Handlung gelöscht hat, vormerken — zentral, damit es keine Handlung
 * vergessen kann. Verglichen werden nur Listen, deren Objekt sich geändert hat.
 */
export function markDeletions(before: StoredData, after: StoredData, at = new Date().toISOString()): StoredData {
  const known = new Map(before.athletes.map((a) => [a.id, a]))
  let touched = false
  const athletes = after.athletes.map((athlete) => {
    const old = known.get(athlete.id)
    if (!old || old === athlete) return athlete
    let marks = athlete.deletions
    for (const area of LIST_AREAS) {
      const a = listOf(old, area)
      const b = listOf(athlete, area)
      if (a === b) continue
      const was = new Set(a.map((e) => idOf(area, e)))
      const is = new Set(b.map((e) => idOf(area, e)))
      marks = remark(marks, area, [...was].filter((id) => !is.has(id)), [...is].filter((id) => !was.has(id)), at)
    }
    if (marks === athlete.deletions) return athlete
    touched = true
    return { ...athlete, deletions: marks }
  })
  const present = new Set(after.athletes.map((a) => a.id))
  let top = remark(after.deletions, 'person', [...known.keys()].filter((id) => !present.has(id)), [...present].filter((id) => !known.has(id)), at)
  if (before.testDays !== after.testDays) {
    const is = new Set(after.testDays.map((d) => d.id))
    const was = new Set(before.testDays.map((d) => d.id))
    top = remark(top, 'testDays' as RecordArea, [...was].filter((id) => !is.has(id)), [...is].filter((id) => !was.has(id)), at)
  }
  if (!touched && top === after.deletions) return after
  return { ...after, athletes, deletions: top }
}
