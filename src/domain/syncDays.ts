import type { StoredAthlete } from '@/lib/store/localStore'
import { isDiaryDay } from '@/lib/store/schema'
import { attempted, dayEntry, dayFields, derivedId, disputed, enter, idsShowing, isSensitiveKey, lift, listsHash, only, rowPayload, shownFields, union, LISTS, type DayField, type DayLists } from './syncDay'
import { hashOf, markKey, type DeletionMark, type Entry } from './syncRecords'
import { OPEN, isShared, learned, type Choice, type Conflict, type Shared } from './syncMerge'
import type { SeriesBase, SeriesPush } from './syncSeries'

/**
 * Das Tagebuch abgleichen — nach der Tagesregel (`syncDay.ts`, docs/sync/TAGESREGEL.md).
 *
 * Ein Tag ist der Datensatz, nicht die Zeile. Haben zwei Geräte denselben Tag angelegt, stehen im Konto zwei Zeilen; gelesen
 * wird ihre Vereinigung, geschrieben in die lebende mit der kleinsten Kennung, und die übrigen gehen erst, wenn jene
 * bestätigt alles trägt. `athlete.tage` führt die Listen, `athlete.diary` zeigt, was daraus folgt.
 *
 * Der gemeinsame Stand hält je lebender Zeile «Tag|Fingerabdruck ihrer Listen». Er sagt nur, ob noch etwas zu schreiben
 * ist. Wer was kannte, steht in den Listen; geht er verloren, geht nichts still verloren.
 *
 * Eingaben tragen sich in `trackDays.ts` ein.
 *
 * Rein: kein Speicher, kein Netz. Uhr und neue Kennungen gibt der Aufrufer.
 */

type Diary = StoredAthlete['diary'][number]
/** Welche Einträge ein Mensch bei einer Frage vor sich hatte, je Feld. */
type SeenDay = Record<string, string[]>

const asEntry = (e: Diary | undefined): Entry | undefined => e as unknown as Entry | undefined
/** Der gemeinsame Stand einer Zeile; Gesundheitsnahes noch einmal je Feld, damit ein Räumen danach erkennbar ist (`wasCleared`). */
export const dayStamp = (day: string, lists: DayLists): string => [day, listsHash(lists), ...Object.keys(lists).filter(isSensitiveKey).sort().map((key) => fieldStamp(key, lists[key]))].join('|')
const fieldStamp = (key: string, field: DayField): string => `${key}=${listsHash({ [key]: field })}`
export const stampDay = (shared: Shared | undefined): string | null => (typeof shared === 'string' && shared[10] === '|' ? shared.slice(0, 10) : null)
const PREFIX = 'diary/'

// --- Vergleichen ---------------------------------------------------------------------------

/** Eine gelesene Zeile des Tagebuchs, mit allem, was dort steht. */
export interface DayRow {
  id: string
  revision: number
  /** Auch an einer gelöschten Zeile. */
  day: string | null
  /** `null` = dort gelöscht. */
  entry: Entry | null
  lists: DayLists
  /** Zuletzt schrieb dieses Gerät. */
  own: boolean
}

export interface DaysPlan {
  diary: StoredAthlete['diary']
  tage: Record<string, DayLists>
  deletions: DeletionMark[]
  base: SeriesBase
  pushes: SeriesPush[]
  conflicts: Conflict[]
  pulled: number
  /** Hier ist etwas zu speichern. */
  changed: boolean
  /** Gleich noch einmal: weitere Zeilen eines Tages sind erst zu löschen, wenn die bleibende bestätigt ist. */
  repeat: boolean
  /** Der gemeinsame Stand stammt aus der Zeit vor den Listen, und gelesen ist nicht alles. */
  incomplete: boolean
  /** Ein Tag liesse sich zusammengeführt nicht mehr lesen; er blieb, wie er ist. */
  unreadable: boolean
  /** Dasselbe, aber nur seiner Einheiten wegen: Danach ist gefragt, das Übrige ist zusammengeführt. Bis zur Antwort jedes Mal alles lesen. */
  crowded: boolean
}

/** Neben einer Angabe, von der offen ist, ob ihr Inhaber sie geräumt hat: ein leerer Eintrag, der das Gerät nie verlässt. */
const DOUBT = '~?'
const isDoubt = (id: string): boolean => id.startsWith(DOUBT)
/** Bis zur Antwort geht das Feld nicht hinaus; danach löst diese den leeren Eintrag ab. */
const withheld = (f: DayField | undefined): boolean => f?.live.some((e) => isDoubt(e.id)) === true

export function reconcileDays(own: StoredAthlete, rows: DayRow[], base: SeriesBase, options: {
  owner: string
  now: string
  newId: () => string
  full: boolean
  purgedThrough: number
  /** Welche Felder dieses Gerät senden und vergleichen darf. */
  visible: (key: string) => boolean
  /** Der Bestand gehört jemand anderem (Trainer im Team): Was dort nach einem Widerruf geräumt ist, geht auch hier. */
  foreign?: boolean
  /** Räumen nach einem Widerruf: Was dort Gesundheitsnahes steht, geht weg und bleibt hier. */
  strip?: boolean
  /** Der Athlet wird ausdrücklich zurückgeholt: seine Grabsteine gelten nicht. */
  revive?: boolean
  held?: ReadonlySet<string>
  /** Tage mit einer Zeile, die diese Fassung nicht lesen kann. */
  heldDays?: ReadonlySet<string>
  /** Dieses Gerät hat noch nie mit einem Konto abgeglichen: Nichts von dort war hier je bekannt. */
  stranger?: boolean
  /** Der gemeinsame Stand ging verloren: Was hier gelöscht ist und dort noch steht, entscheidet ein Mensch. */
  unsure?: boolean
  /** Unterwegs und ohne Antwort, aus der Zeit vor den Listen. */
  sent?: Record<string, Shared>
  /** Tage aus einem alten Dokument, die in keiner Zeile stehen. */
  embedded?: Entry[]
  /** Einträge («diary/Kennung»), die dort ohne Grabstein fehlen: Ob ihr Tag gelöscht ist, entscheidet ein Mensch. */
  absent?: ReadonlySet<string>
}): DaysPlan {
  const { owner, now, newId, full, visible } = options
  const plan: DaysPlan = { diary: own.diary, tage: own.tage ?? {}, deletions: own.deletions, base: { ...base }, pushes: [], conflicts: [], pulled: 0, changed: own.tage === null, repeat: false, incomplete: false, unreadable: false, crowded: false }
  const read = new Map(rows.map((r) => [r.id, r]))
  const marks = new Map(own.deletions.filter((m) => m.area === 'diary').map((m) => [m.id, m]))

  // --- Welche Zeilen leben? ---
  const alive = new Map<string, { id: string; revision: number; stamp: string }[]>()
  const live = (day: string, id: string, revision: number, stamp: string) => void alive.set(day, [...(alive.get(day) ?? []), { id, revision, stamp }])
  const gone = new Map<string, { id: string; revision: number; stamp?: string }[]>()
  const lost = (day: string, id: string, revision: number, stamp?: string) => void gone.set(day, [...(gone.get(day) ?? []), { id, revision, stamp }])
  /** Der gemeinsame Stand aus der Zeit vor den Listen, je Zeile. */
  const old = new Map<string, [number, Shared]>()
  for (const [key, [revision, shared]] of Object.entries(base)) {
    if (!key.startsWith(PREFIX) || options.held?.has(key)) continue
    const id = key.slice(PREFIX.length)
    const day = stampDay(shared)
    const row = read.get(id)
    if (day === null) {
      if (!full && !row) return { ...plan, base, changed: false, incomplete: true }
      old.set(id, [revision, shared])
    }
    if (!row && !full) live(day!, id, revision, shared as string)
    else delete plan.base[key]
    const there = day ?? own.diary.find((e) => e.id === id)?.day
    if (!row && full && revision <= options.purgedThrough && there) lost(there, id, revision, day ? (shared as string) : undefined)
  }
  for (const r of rows) {
    if (r.day === null) continue
    const before = base[PREFIX + r.id]?.[1]
    if (!r.entry) {
      lost(r.day, r.id, r.revision, typeof before === 'string' ? before : undefined)
      continue
    }
    const stamp = dayStamp(r.day, only(r.lists, visible))
    live(r.day, r.id, r.revision, stamp)
    plan.base[PREFIX + r.id] = [r.revision, stamp]
  }

  // --- Tag für Tag ---
  const group = <T extends { day: string | null }>(list: T[]) => {
    const out = new Map<string, T[]>()
    for (const x of list) if (x.day !== null) out.set(x.day, [...(out.get(x.day) ?? []), x])
    return out
  }
  const entriesOn = group(own.diary)
  const rowsOn = group(rows.filter((r) => r.entry))
  const embeddedOn = group((options.embedded ?? []) as (Entry & { day: string })[])
  const out = new Map<string, Diary | null>()
  const tage: Record<string, DayLists> = {}

  for (const day of new Set([...Object.keys(own.tage ?? {}), ...entriesOn.keys(), ...alive.keys(), ...embeddedOn.keys()])) {
    let was: DayLists | undefined = own.tage?.[day]
    if (options.heldDays?.has(day)) {
      if (was) tage[day] = was
      continue
    }
    const entries = (entriesOn.get(day) ?? []).slice().sort((a, b) => (a.id < b.id ? -1 : 1))
    const there = (rowsOn.get(day) ?? []).slice().sort((a, b) => (a.id < b.id ? -1 : 1))
    const standing = (alive.get(day) ?? []).slice().sort((a, b) => (a.id < b.id ? -1 : 1))
    // Nichts gelesen, und hier steht, was dort steht: Dieser Tag ist fertig, und so ist es an fast allen Tagen.
    let dort = there.reduce<DayLists>((l, r) => union(l, only(r.lists, visible)), {})
    let hidden: DayLists = {}
    for (const e of embeddedOn.get(day) ?? []) {
      // Steht der Tag hier, gilt das Hiesige; aus dem alten Dokument kommt nur dazu, was hier nicht zu sehen sein darf.
      const known = entries.some((x) => x.id === e.id)
      // Dasselbe alte Dokument lesen alle: Die Kennung folgt aus der Zeile, damit überall derselbe Eintrag entsteht.
      const all: DayLists = Object.fromEntries([...dayFields(e)].map(([key, v]) => [key, { live: [{ id: `~doc.${String(e.id)}`.slice(0, 80), v }], over: [] }]))
      if (!known) dort = union(dort, only(all, visible))
      hidden = union(hidden, only(all, (key) => !visible(key)))
    }
    // Beim Räumen geht es nicht mit, sondern bleibt hier: Mit dem alten Dokument verschwände es sonst ganz.
    const rescued = options.strip ? hidden : {}
    if (options.strip) hidden = {}
    // Von diesem Tag lebt im Konto nichts mehr: Den hat eine App ohne Listen gelöscht. Das leert, was sie kannte.
    const removed = standing.length === 0 && !options.revive ? (gone.get(day) ?? []).slice().sort((a, b) => b.revision - a.revision).find((g) => base[PREFIX + g.id] !== undefined || entries.some((e) => e.id === g.id)) : undefined
    const emptied = removed && derivedId(owner, removed.revision)

    // Ein Feld verschwindet nur durch das Räumen nach einem Widerruf ganz aus einer Zeile; geleert bliebe es darin stehen.
    // Was dieses Gerät nur kannte, käme sonst mit der nächsten Vereinigung wieder hinauf.
    const cleared = new Set(options.foreign && was ? Object.keys(was).filter((key) => wasCleared(key, was![key], there)) : [])
    if (was && cleared.size > 0) was = only(was, (key) => !cleared.has(key))

    // Fehlt im Team eine Angabe dort, und der gemeinsame Stand dazu fehlt auch (App eben erst aktualisiert, Stand verloren):
    // Dann hat ihr Inhaber sie vielleicht geräumt. Sie geht erst hinauf, wenn ein Mensch es sagt.
    const doubted = new Set<string>()
    const absent = (key: string) => options.foreign === true && isSensitiveKey(key) && visible(key) && there.length > 0 && !there.some((r) => r.lists[key])
    if (was && there.every((r) => base[PREFIX + r.id] === undefined)) for (const [key, f] of Object.entries(was)) if (absent(key) && f.live.some((e) => e.v !== null && !e.fresh)) doubted.add(key)

    let lists: DayLists
    if (was) {
      lists = union(was, dort)
      if (removed && emptied) {
        const untouched = removed.stamp === dayStamp(day, only(was, visible))
        for (const [key, f] of Object.entries(lists)) {
          if (!visible(key) || f.live.length === 0 || f.over.includes(emptied) || f.live.some((e) => e.id === emptied)) continue
          lists = enter(lists, key, null, untouched ? f.live.map((e) => e.id) : [], emptied)
        }
      }
      // Was angezeigt wird und in keiner Liste steht, kam an ihnen vorbei: Es gilt, neben dem, was dasteht.
      for (const e of entries) for (const [key, v] of dayFields(asEntry(e)!)) {
        if (cleared.has(key)) continue
        const f = lists[key]
        if (f?.live.some((x) => hashOf(x.v) === hashOf(v)) || (f && was[key]?.live.some((x) => hashOf(x.v) === hashOf(v)))) continue
        lists = enter(lists, key, v, [], newId())
      }
    } else {
      lists = dort
      if (removed && emptied) {
        const keys = new Set([...entries.flatMap((e) => [...dayFields(asEntry(e)!).keys()]), ...(typeof old.get(removed.id)?.[1] === 'object' ? Object.keys(old.get(removed.id)![1] as object) : [])])
        lists = Object.fromEntries([...keys].filter(visible).map((key) => [key, { live: [{ id: emptied, v: null }], over: [] }]))
      }
      const known = (id: string) => knownAt(id)
      for (const e of entries) {
        const shared = known(e.id)
        const mine = dayFields(asEntry(e)!)
        for (const key of mine.keys()) if (absent(key) && (shared === undefined || shared.fields[key] === OPEN)) doubted.add(key)
        lists = lift(mine, lists, shared, newId())
      }
      // Hier gelöscht, bevor es Listen gab, und dort steht es noch.
      for (const r of there) if (marks.get(r.id)?.gone && (old.has(r.id) || options.unsure || options.sent?.[PREFIX + r.id] !== undefined) && !entries.some((e) => e.id === r.id)) lists = lift(new Map(), lists, known(r.id), newId())
    }
    if (there.length === 0 && entries.some((e) => options.absent?.has(PREFIX + e.id))) for (const key of Object.keys(lists)) if (visible(key)) doubted.add(key)
    lists = union(lists, rescued)
    if (options.strip) for (const r of there) if (was || !marks.get(r.id)?.gone) lists = union(lists, only(r.lists, (key) => !visible(key)))

    // Steht dort inzwischen wieder etwas, ist es eine gewöhnliche Frage.
    for (const [key, f] of Object.entries(lists)) if (withheld(f) && dort[key]) lists = { ...lists, [key]: { ...f, live: f.live.filter((e) => !isDoubt(e.id)) } }
    for (const key of doubted) if (lists[key] && !withheld(lists[key])) lists = { ...lists, [key]: { ...lists[key], live: [...lists[key].live, { id: DOUBT + newId(), v: null }] } }

    // --- Was hinausgeht, und wohin ---
    let mine = only(lists, (key) => visible(key) && !withheld(lists[key]))
    // Aus einem alten Dokument mit seiner Kennung: Dasselbe Dokument teilen vielleicht mehrere Geräte auf.
    const target = standing[0]?.id ?? entries[0]?.id ?? embeddedOn.get(day)?.map((e) => String(e.id)).sort()[0] ?? gone.get(day)?.[0].id ?? newId()

    // --- Anzeigen ---
    const before = entries.length > 0 ? dayFields(asEntry(entries[0])!) : new Map<string, unknown>()
    const fields = shownFields(lists, before)
    const same = fields.size === before.size && entries.length < 2 && [...fields].every(([key, v]) => before.has(key) && hashOf(before.get(key)) === hashOf(v))
    const newest = [...entries.map((e) => e.updatedAt), ...there.map((r) => String(r.entry!.updatedAt))].reduce((a, b) => (a > b ? a : b), '') || now
    const like: Entry = { ...((asEntry(entries[0]) ?? there[0]?.entry ?? embeddedOn.get(day)?.[0] ?? { createdAt: now }) as Entry), id: target, day, updatedAt: newest }
    // Ein Tag, an dem nichts steht, ist keiner: geleert und gelöscht ist hier dasselbe.
    let shown = fields.size === 0 ? null : same && entries[0]?.id === target ? entries[0] : ((same ? { ...entries[0], id: target } : dayEntry(fields, like)) as unknown as Diary)
    let question: Conflict | null = null
    if (shown && shown !== entries[0] && !isDiaryDay(shown)) {
      const apart = keepApart(own.id, lists, was, dort, before, like, visible, newId, read.get(target)?.revision ?? null)
      if (!apart) {
        if (was) tage[day] = was
        plan.unreadable = true
        continue
      }
      ;({ lists, mine, shown, question } = apart)
      plan.crowded = true
    }
    if (!same) plan.pulled += 1

    const stamp = dayStamp(day, mine)
    const clears = options.strip === true && there.some((r) => r.id === target && Object.keys(r.lists).some((key) => !visible(key)))
    const writes = clears || Object.keys(hidden).length > 0 || (Object.keys(mine).length > 0 && standing[0]?.stamp !== stamp)
    // Hier zusammengeführt und gleich gesendet: Für eine App ohne Listen gilt der jüngere Eintrag, also dieser.
    // Ein geleerter Tag bekommt immer eine neue Zeit, sonst zeigte jene App ihn weiter.
    const at = same && shown ? newest : now
    if (writes && !same && shown) shown = { ...shown, updatedAt: at }
    if (shown !== (entries[0] ?? null) || entries.length > 1) out.set(day, shown)

    if (writes) {
      // T2: Was gleich hinausgeht, kann danach jeder kennen. Gespeichert wird das vorher.
      const tried = attempted(mine)
      if (tried !== mine) lists = question ? attempted(lists) : { ...lists, ...tried }
      mine = tried
      const payload = rowPayload(mine, { ...like, ...(shown ?? {}), id: target, day, updatedAt: at })
      const expected = read.get(target)?.revision ?? standing[0]?.revision ?? null
      plan.pushes.push({ area: 'diary', id: target, value: payload, expected, shared: stamp, ...(Object.keys(hidden).length > 0 ? { hidden } : {}) })
      if (standing.length > 1) plan.repeat = true
    } else for (const s of standing.slice(1)) plan.pushes.push({ area: 'diary', id: s.id, value: null, expected: s.revision, shared: null, into: target })

    if (Object.keys(lists).length > 0) {
      tage[day] = was && listsHash(was) === listsHash(lists) && attempted(was) === was ? was : lists
    }

    // Was dieses Gerät gerade nicht vergleichen darf, danach fragt es auch nicht: Die Frage ruht.
    question ??= questionOf(own.id, target, only(lists, visible), fields, like, standing[0]?.revision ?? null)
    if (question) plan.conflicts.push(question)
  }

  const days = Object.keys(tage)
  if (own.tage && days.length === Object.keys(own.tage).length && days.every((day) => tage[day] === own.tage![day])) plan.tage = own.tage
  else {
    plan.tage = tage
    plan.changed = true
  }
  if (out.size > 0) {
    plan.changed = true
    const placed = new Set<string>()
    plan.diary = [
      ...own.diary.flatMap((e) => {
        if (!out.has(e.day)) return [e]
        if (placed.has(e.day)) return []
        placed.add(e.day)
        return out.get(e.day) ?? []
      }),
      ...[...out].flatMap(([day, e]) => (placed.has(day) || !e ? [] : [e])),
    ]
    plan.deletions = markDays(own.deletions, own.diary, plan.diary, now)
  }
  return plan

  /** Ob das Feld, so wie es hier steht, in einer Zeile stand und seither aus ihr geräumt ist. Hier Geändertes bleibt. */
  function wasCleared(key: string, field: DayField, there: DayRow[]): boolean {
    if (!isSensitiveKey(key) || there.some((r) => r.lists[key])) return false
    return there.some((r) => {
      const before = base[PREFIX + r.id]
      return before !== undefined && before[0] !== r.revision && typeof before[1] === 'string' && before[1].split('|').includes(fieldStamp(key, field))
    })
  }

  /** Was dieses Gerät ohne Listen von der Zeile `id` kannte (`lift`). */
  function knownAt(id: string): Parameters<typeof lift>[2] {
    const row = read.get(id)
    const before = old.get(id)
    // Diese Zeile kennt das Konto nicht: Dann kann auch niemand sie geändert haben.
    if (!row && !(gone.get(own.diary.find((e) => e.id === id)?.day ?? '') ?? []).some((g) => g.id === id)) return { fields: {}, ids: [] }
    const legacy = before !== undefined && before[0] < 0
    const { [PREFIX + id]: way } = options.sent ?? {}
    // Seit es Listen gibt, steht hier ihr Fingerabdruck; hier zählt nur, was die Fassung davor vermerkte.
    const sent = typeof way === 'object' || way === '' ? way : undefined
    const shared = legacy ? before[1] : learned('diary', row?.entry ?? undefined, before?.[1], sent, before !== undefined && row?.revision !== before[0])
    if (typeof shared !== 'object') return options.stranger ? { fields: {}, ids: [] } : undefined
    const plain = dayFields(row?.entry ?? {})
    // Welche Einträge es kannte, sagt die Kennung, nicht der Wert: die gelesenen, sonst nur die der eigenen Fassung.
    const last = [...(before && before[0] >= 0 ? [derivedId(owner, before[0])] : []), ...(row?.own ? [derivedId(owner, row.revision)] : [])]
    const all = row !== undefined && (row.revision === before?.[0] || (legacy && !row.own))
    // Damals galt eine Einheit als ein Feld, mit allem, was an ihr steht: Ist sie noch dieselbe, ist es auch jeder Teil.
    const fields = { ...shared }
    for (const s of (own.diary.find((e) => e.id === id)?.sessions ?? []) as unknown as Entry[]) {
      if (shared[`s:${String(s.id)}`] !== hashOf(s)) continue
      for (const [key, v] of dayFields({ sessions: [s] })) fields[key] = hashOf(v)
    }
    // Was es gerade nicht vergleichen darf, bleibt hier als eigener Eintrag.
    for (const key of Object.keys(fields)) if (!visible(key)) delete fields[key]
    return { fields, ids: (key) => (shared[key] === '?' ? [] : all ? idsShowing(row.lists[key], plain.get(key)) : last) }
  }
}

/** Die Marken nach dem Vergleich: Was ein anderes Gerät leerte, gilt als gelöscht, was es brachte, als da. */
function markDays(marks: DeletionMark[], before: Diary[], after: Diary[], at: string): DeletionMark[] {
  const was = new Set(before.map((e) => e.day))
  const is = new Set(after.map((e) => e.day))
  const map = new Map(marks.map((m) => [markKey(m), m]))
  let changed = false
  const set = (id: string, gone: boolean) => {
    const known = map.get(PREFIX + id)
    if (gone ? known?.gone : !known?.gone) return
    map.set(PREFIX + id, { area: 'diary', id, at, n: (known?.n ?? 0) + 1, gone })
    changed = true
  }
  for (const e of before) if (!is.has(e.day)) set(e.id, true)
  for (const e of after) if (!was.has(e.day)) set(e.id, false)
  return changed ? [...map.values()] : marks
}

// --- Fragen ----------------------------------------------------------------------------------

/** Verschiedene Werte gelten zugleich: Was hier steht, gegen den ersten anderen. */
function questionOf(athleteId: string, id: string, lists: DayLists, shown: Map<string, unknown>, like: Entry, revision: number | null): Conflict | null {
  const fields = disputed(lists).filter((key) => !/^[gf]:/.test(key) || lists[`s:${key.slice(2)}`]?.live.some((e) => e.v !== null))
  if (fields.length === 0) return null
  const theirs = new Map(shown)
  const seen: SeenDay = {}
  for (const key of fields) {
    const other = lists[key].live.find((e) => hashOf(e.v) !== hashOf(shown.get(key)))!.v
    if (other === null) theirs.delete(key)
    else theirs.set(key, other)
    seen[key] = [...idsShowing(lists[key], shown.get(key)), ...idsShowing(lists[key], other)]
  }
  return { athleteId, area: 'diary', id, fields, theirs: theirs.size > 0 ? dayEntry(theirs, like) : null, mineGone: shown.size === 0, markN: 0, revision, seen, day: String(like.day) }
}

/**
 * Beide Fassungen eines Tages sind lesbar, zusammen haben sie zu viele Einheiten: Hier bleiben die hiesigen, dort die
 * dortigen, alles andere ist zusammengeführt. Welche Einheiten gelten, entscheidet ein Mensch.
 */
function keepApart(athleteId: string, lists: DayLists, was: DayLists | undefined, dort: DayLists, before: Map<string, unknown>, like: Entry, visible: (key: string) => boolean, newId: () => string, revision: number | null) {
  const ofSession = (key: string) => /^[sgf]:/.test(key)
  const rest = only(lists, (key) => !ofSession(key))
  const here = was ? only(was, ofSession) : lift(new Map([...before].filter(([key]) => ofSession(key))), {}, { fields: {}, ids: [] }, newId())
  const mineAll: DayLists = { ...rest, ...here }
  const there: DayLists = { ...only(rest, (key) => visible(key) && !withheld(rest[key])), ...only(dort, ofSession) }
  const fields = shownFields(mineAll, before)
  const other = shownFields(there, before)
  const shown = dayEntry(fields, like) as unknown as Diary
  const theirs = dayEntry(other, like)
  if (!isDiaryDay(shown) || !isDiaryDay(theirs)) return null
  const c = questionOf(athleteId, String(like.id), only(rest, visible), fields, like, revision)
  const seen = { ...c?.seen }
  for (const key of new Set([...fields.keys(), ...other.keys()])) {
    if (!ofSession(key) || !visible(key) || hashOf(fields.get(key)) === hashOf(other.get(key))) continue
    seen[key] = [...idsShowing(here[key], fields.get(key)), ...idsShowing(there[key], other.get(key))]
  }
  const versus = new Map([...[...(c?.theirs ? dayFields(c.theirs) : fields)].filter(([key]) => !ofSession(key)), ...[...other].filter(([key]) => ofSession(key))])
  const question: Conflict = { athleteId, area: 'diary', id: String(like.id), fields: Object.keys(seen).sort(), theirs: dayEntry(versus, like), mineGone: false, markN: 0, revision, seen, day: String(like.day) }
  return { lists: mineAll, mine: there, shown, question }
}

/**
 * Eine liegengebliebene Frage, seit dieses Gerät weniger vergleichen darf (Widerruf). Nach dem Zurückgehaltenen fragt sie
 * nicht mehr, und die Antwort «dort» leert es hier nicht: An seiner Stelle steht auf beiden Seiten das Hiesige.
 * `null`: Es bleibt nichts zu fragen.
 */
export function visibleQuestion(c: Conflict, mine: Diary | undefined, visible: (key: string) => boolean): Conflict | null {
  const fields = c.fields.filter(visible)
  if (fields.length === 0) return null
  const own = [...dayFields(asEntry(mine) ?? {})].filter(([key]) => !visible(key))
  const theirs = c.theirs && dayEntry(new Map([...[...dayFields(c.theirs)].filter(([key]) => visible(key)), ...own]), c.theirs)
  return { ...c, fields, theirs, ...(c.seen ? { seen: Object.fromEntries(Object.entries(c.seen).filter(([key]) => visible(key))) } : {}) }
}

/** Die Antwort auf eine Frage zum Tagebuch: Sie löst ab, was der Mensch dabei vor sich hatte, und sonst nichts. */
export function answerDay(athlete: StoredAthlete, c: Conflict, choice: Choice, id: string, at: string): StoredAthlete | null {
  const day = c.day
  const lists = day === undefined ? undefined : athlete.tage?.[day]
  if (!day || !lists || choice === 'both') return null
  const mine = athlete.diary.find((e) => e.day === day)
  const shown = dayFields(asEntry(mine) ?? {})
  const other = dayFields(c.theirs ?? {})
  let next: DayLists = lists
  const fields = new Map(shown)
  for (const key of c.fields) {
    const v = choice === 'mine' ? shown.get(key) : other.get(key)
    next = enter(next, key, v ?? null, [...new Set([...(c.seen?.[key] ?? []), ...idsShowing(lists[key], shown.get(key))])], id)
    if (v === undefined) fields.delete(key)
    else fields.set(key, v)
  }
  const like = { ...(asEntry(mine) ?? c.theirs ?? { createdAt: at }), id: c.id, day, updatedAt: at }
  const entry = fields.size === 0 ? null : (dayEntry(shownFields(next, fields), like) as unknown as Diary)
  const diary = [...athlete.diary.flatMap((e) => (e.day !== day ? [e] : entry ? [entry] : [])), ...(!mine && entry ? [entry] : [])]
  return { ...athlete, tage: { ...athlete.tage, [day]: next }, diary, deletions: markDays(athlete.deletions, athlete.diary, diary, at) }
}

// --- Was noch nicht oben ist ---------------------------------------------------------------------

/** Tage, deren Stand in keiner Zeile des Kontos steht, als «diary/Kennung». `athlete` trägt nur, was gesendet werden darf. */
export function unsentDays(athlete: StoredAthlete, base: SeriesBase): string[] {
  const stamps = new Set(Object.entries(base).filter(([key]) => key.startsWith(PREFIX)).map(([, [, shared]]) => shared))
  const ids = new Map(athlete.diary.map((e) => [e.day, e.id]))
  const out = Object.entries(athlete.tage ?? {}).flatMap(([day, lists]) => (Object.keys(lists).length === 0 || stamps.has(dayStamp(day, lists)) ? [] : [PREFIX + (ids.get(day) ?? day)]))
  for (const e of athlete.diary) {
    if (athlete.tage?.[e.day] || dayFields(asEntry(e)!).size === 0) continue
    if (!isShared('diary', asEntry(e)!, base[PREFIX + e.id]?.[1])) out.push(PREFIX + e.id)
  }
  // Aus der Zeit vor den Listen: hier gelöscht, dort noch da.
  if (athlete.tage === null) for (const m of athlete.deletions) if (m.area === 'diary' && m.gone && typeof base[markKey(m)]?.[1] === 'object') out.push(markKey(m))
  return out
}

/** Der gemeinsame Stand, wenn alles von diesem Athleten oben wäre. */
export const sentDays = (athlete: StoredAthlete): SeriesBase => Object.fromEntries(Object.entries(athlete.tage ?? {}).map(([day, lists]) => [PREFIX + day, [0, dayStamp(day, lists)] as [number, Shared]]))

// --- Was dieses Gerät nicht sehen darf ------------------------------------------------------------

export const hiddenLists = (lists: DayLists): DayLists => only(lists, isSensitiveKey)

/** Eine Nutzlast ohne gesundheitsnahe Angaben, dazu die, die dort schon stehen (`raw`: der Klartext jener Zeile). */
export function withHiddenLists(value: Entry, hidden: DayLists, raw: Entry | undefined): Entry {
  const lists = union((value[LISTS] ?? {}) as DayLists, hidden)
  const shown = new Map([...[...dayFields(raw ?? {})].filter(([key]) => isSensitiveKey(key)), ...dayFields(value)])
  return { ...dayEntry(shownFields(lists, shown), value), [LISTS]: attempted(lists) }
}
