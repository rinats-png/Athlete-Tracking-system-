import type { StoredAthlete } from '@/lib/store/localStore'
import { joinStamps, matches, printOf, printsOf, sameButStamp, stampOf, stampsOf, withStamp, withStamps } from './entryStamps'
import { emptyAthlete, parseAthlete } from '@/lib/store/schema'
import { birthsOf, joinBirths } from './birth'
import {
  DELETIONS_KEEP,
  DOC_AREAS,
  STAMPS,
  arrange,
  entriesOf,
  fieldsOf,
  hashOf,
  isFieldArea,
  markKey,
  newerMark,
  packMarks,
  twinKey,
  valueOf,
  withList,
  type DeletionMark,
  type DocArea,
  type Entry,
  type FieldArea,
  type RecordArea,
} from './syncRecords'

/**
 * Zwei Geräte, ein Bestand: der Drei-Wege-Vergleich.
 *
 * Verglichen werden immer drei Stände desselben Datensatzes: der letzte
 * GEMEINSAME (als Fingerabdruck), der hiesige und der vom Server. Daraus folgt:
 *
 *   nur eine Seite hat geändert  → deren Fassung gilt, auf beiden Seiten
 *   beide gleich                 → erledigt
 *   beide verschieden            → KONFLIKT: hier bleibt die hiesige Fassung,
 *                                  auf dem Server die dortige, und ein Mensch
 *                                  entscheidet. Überschrieben wird nichts.
 *   gelöscht gegen geändert      → ebenfalls Konflikt
 *
 * Keine Uhr entscheidet. Messergebnisse werden als Ganzes übertragen und nie
 * neu gerechnet — Punktzahl, Referenzstempel und Alter am Messtag bleiben, wie
 * sie bei der Messung gespeichert wurden.
 *
 * Rein: kein Speicher, kein Netz.
 */

/** Der gemeinsame Stand eines Datensatzes: ein Fingerabdruck oder einer je Feld. */
export type Shared = string | Record<string, string>
/** Hier steht ein ungelöster Konflikt: kein gemeinsamer Stand, bis jemand entscheidet. */
export const OPEN = '?'
/** Zeitreihen: die Zeile ist dort gelöscht, und das ist hier bekannt. */
export const GONE = ''

export interface Conflict {
  athleteId: string
  area: RecordArea
  id: string
  /** Bei feldweise geführten Datensätzen: die strittigen Felder. */
  fields: string[]
  /** Die Fassung auf dem Server; `null` = dort gelöscht. */
  theirs: Entry | null
  /** Hier gelöscht, dort geändert. */
  mineGone: boolean
  /** Zählerstand der dortigen Löschmarke. */
  markN: number
  /** Revision, auf der `theirs` steht (Zeitreihen und ganze Athleten). */
  revision: number | null
  /** Ganze Athleten: die verschlüsselten Einträge dort, die dieses Gerät nicht kannte, als Fingerabdruck. */
  health?: string
  /** Tagebuch: der Tag, und welche Einträge beim Fragen zu sehen waren, je Feld (`syncDays.ts`). */
  day?: string
  seen?: Record<string, string[]>
  /** Die dortige Fassung kommt von einer älteren App und liegt neben der Zeile (`heldEntries.ts`): die Vermerke, nach denen hier gefragt ist. */
  held?: string[]
  /** Zu ihr gehören gesundheitsnahe Angaben, die dieses Gerät ohne Einwilligung nicht zeigt. */
  partly?: true
  /** Ganze Athleten: Diese Person war nie im Konto; dort steht unter ihrer Kennung der Grabstein einer, die es war. */
  stranger?: true
}

export const conflictKey = (c: Pick<Conflict, 'athleteId' | 'area' | 'id'>): string => `${c.athleteId}/${c.area}/${c.id}`

export interface Verdict {
  /** Was hier stehen soll; `undefined` = nichts. */
  local: Entry | undefined
  /** Was auf dem Server stehen soll; `undefined` = nichts. */
  server: Entry | undefined
  conflict: { fields: string[]; theirs: Entry | null; mineGone: boolean } | null
}

/** Der gemeinsame Stand, wenn beide Seiten `value` tragen — strittige Felder ausgenommen. */
export function sharedOf(area: RecordArea, value: Entry, open: string[] = []): Shared {
  // Steht der ganze Datensatz in Frage, gilt auch kein einzelnes Feld als gemeinsam: sonst überschriebe, wer hier neu
  // einträgt, was dort steht, ohne dass jemand gefragt wird.
  if (!isFieldArea(area) || open.includes(OPEN)) return open.length > 0 ? OPEN : printOf(value)
  const out: Record<string, string> = {}
  for (const [key, print] of printsOf(area, value)) out[key] = print
  for (const key of open) out[key] = OPEN
  return out
}

/**
 * Der gemeinsame Stand, wenn niemand festgehalten hat, was diese Seite von der dortigen Fassung kannte: Gleiches ist
 * gemeinsam, Verschiedenes offen. `added`: Hier hat seither niemand etwas geändert, also ist, was nur dort steht, dort
 * dazugekommen. Umgekehrt gilt das nicht: Was nur hier steht, kann dort jemand geleert haben.
 */
export function sharedAsFarAsKnown(area: RecordArea, mine: Entry, theirs: Entry, added: boolean): Shared {
  if (!isFieldArea(area)) return hashOf(mine) === hashOf(theirs) ? printOf(theirs) : OPEN
  const here = printsOf(area, mine)
  const there = printsOf(area, theirs)
  const out: Record<string, string> = {}
  for (const key of new Set([...here.keys(), ...there.keys()])) {
    if (there.has(key) && here.get(key) === there.get(key)) out[key] = there.get(key)!
    else if (here.has(key) || !added) out[key] = OPEN
  }
  return out
}

/** Ob `value` noch der gemeinsame Stand ist. */
export function isShared(area: RecordArea, value: Entry, base: Shared | undefined): boolean {
  if (base === undefined || base === OPEN || base === GONE) return false
  if (typeof base === 'string') return !isFieldArea(area) && matches(value, base)
  if (!isFieldArea(area)) return false
  const prints = printsOf(area, value)
  const keys = Object.keys(base)
  return keys.length === prints.size && keys.every((k) => prints.get(k) === base[k])
}

/**
 * DIE EINE REGEL: Ersetzt wird ein Wert nur, wenn belegt ist, dass die Seite, die
 * ihn ersetzt, ihn kannte. Belegt ist es durch den INHALT: Er steht im gemeinsamen
 * Stand, oder dieses Gerät hat ihn selbst gesendet (`sent`) und er steht so dort.
 * Wer die Zeile geschrieben hat, wie hoch ein Zähler steht oder welche Uhr später
 * geht, belegt nichts: Ein Gerät kann auf einem älteren Stand stehen als sein
 * eigenes letztes Schreiben. Ohne Beleg wird gefragt.
 *
 * Diese Funktion ergänzt den gemeinsamen Stand um das Gesendete, dessen Antwort
 * ausblieb — auch dann, wenn inzwischen ein anderes Gerät an demselben Eintrag
 * etwas anderes geändert hat.
 *
 * `later`: Dort wurde seit dem gemeinsamen Stand geschrieben. Steht dort nicht das
 * Gesendete, ist offen, ob es nie ankam oder ob jemand es gesehen und geändert,
 * geleert oder zurückgestellt hat. Beides sieht gleich aus, also gilt der alte
 * gemeinsame Stand hier nicht mehr als Beleg: Weicht das Eigene ab, wird gefragt.
 */
export function learned(area: RecordArea, theirs: Entry | undefined, base: Shared | undefined, sent: Shared | undefined, later = false): Shared | undefined {
  if (sent === undefined || base === OPEN) return base
  // Die eigene Löschung ist angekommen: Was hier wieder steht, ist danach zurückgeholt.
  if (!theirs) return sent === GONE ? GONE : later ? OPEN : base
  if (base === GONE) return base
  if (sent === GONE) return later ? OPEN : base
  if (!isFieldArea(area) || typeof sent !== 'object') return isShared(area, theirs, sent) ? sent : later ? OPEN : base
  const there = printsOf(area, theirs)
  const old = typeof base === 'object' ? base : {}
  const out: Record<string, string> = { ...old }
  let changed = false
  if (later) {
    for (const key of new Set([...Object.keys(old), ...Object.keys(sent)])) {
      const now = there.get(key)
      if (old[key] === OPEN || sent[key] === old[key] || now === sent[key]) continue
      // Offen gesendet, und dort steht nicht mehr das Alte: Die Frage ist angekommen, also bleibt sie offen.
      if (sent[key] === OPEN && now === old[key]) continue
      out[key] = OPEN
      changed = true
    }
  }
  for (const [key, hash] of Object.entries(sent)) {
    if (hash === OPEN || out[key] === OPEN || out[key] === hash || there.get(key) !== hash) continue
    out[key] = hash
    changed = true
  }
  // Hier geleert und gesendet, und dort steht nichts mehr: auch das ist angekommen.
  for (const key of Object.keys(out)) {
    if (key in sent || there.has(key)) continue
    delete out[key]
    changed = true
  }
  return changed ? out : base
}

/** Dasselbe für ein ganzes Dokument, je Datensatz («Bereich/Kennung»). */
export function learnedDocument(remote: StoredAthlete, base: Record<string, Shared> | undefined, sent: Record<string, Shared>, later = false): Record<string, Shared> | undefined {
  const out = { ...base }
  let changed = false
  const look = (area: RecordArea, id: string, theirs: Entry) => {
    const key = `${area}/${id}`
    const now = learned(area, theirs, base?.[key], sent[key], later)
    if (now === undefined || now === base?.[key]) return
    out[key] = now
    changed = true
  }
  for (const area of DOC_AREAS) {
    const there = entriesOf(remote, area)
    for (const [id, entry] of there) look(area, id, entry)
    // Hier gelöscht und gesendet, und dort steht es nicht mehr: angekommen.
    for (const key of Object.keys(out)) {
      if (!key.startsWith(`${area}/`) || there.has(key.slice(area.length + 1))) continue
      if (!(key in sent)) delete out[key]
      // Hier geändert und gesendet, und dort hat es jemand gelöscht: Ob er das Geänderte vor sich hatte, weiss niemand.
      else if (later && out[key] !== OPEN && hashOf(out[key]) !== hashOf(sent[key])) out[key] = OPEN
      else continue
      changed = true
    }
  }
  look('profile', '', remote.profile as unknown as Entry)
  look('athlete', '', remote as unknown as Entry)
  return changed ? out : base
}

/** Felder, die kein Mensch entscheiden muss: Einrichtungsstand, Schalterlisten. */
function settle(area: FieldArea, key: string, mine: unknown, theirs: unknown): unknown {
  if (area === 'profile' && key === 'onboardingCompletedAt') return [mine, theirs].filter(Boolean).sort()[0]
  if (area === 'profile' && key === 'onboardingStep') return Math.max(Number(mine) || 0, Number(theirs) || 0)
  if (area === 'athlete' && key === 'diaryFields') return [...new Set([...((mine as string[]) ?? []), ...((theirs as string[]) ?? [])])].sort()
  if (area === 'athlete' && key === 'isSelf') return Boolean(mine) || Boolean(theirs)
  return undefined
}

/** Ein Tagebuchtag oder Körperwert, an dem nichts steht. Gegen eine Löschung steht dann nichts: gefragt wird nicht. */
const isEmptyDay = (area: RecordArea, value: Entry): boolean => (area === 'diary' || area === 'biometrics') && fieldsOf(area, value).size === 0

/** Ob der Bestand einen Datensatz dieses Bereichs annimmt (`schema.ts`). */
export function isReadable(area: FieldArea, value: Entry): boolean {
  const blank = emptyAthlete()
  return parseAthlete(area === 'profile' ? { ...blank, profile: value } : area === 'athlete' ? { ...blank, ...onlyFields(value) } : { ...blank, [area]: [value] }) !== null
}

/** `asked`: Zum ganzen Datensatz steht eine Frage offen. Dann ist auch ein leeres Feld eine Aussage: Es kann hier oder dort bewusst geleert sein. */
function mergeFields(area: FieldArea, mine: Entry, theirs: Entry, base: Record<string, string> | undefined, asked: boolean): Verdict {
  const m = fieldsOf(area, mine)
  const t = fieldsOf(area, theirs)
  const local = new Map<string, unknown>()
  const server = new Map<string, unknown>()
  // Verglichen wird mit dem gemeinsamen Stand samt Kennung: Gleicher Wert, neu eingetragen, ist eine Änderung.
  const mp = printsOf(area, mine)
  const tp = printsOf(area, theirs)
  const ms = stampsOf(area, mine, m)
  const ts = stampsOf(area, theirs, t)
  /** Kennungen, auf die sich beide Seiten einigen. */
  const agreed = new Map<string, string | undefined>()
  const open: string[] = []
  /** Was von selbst entschieden wurde, obwohl die Seiten verschieden sind. */
  const taken = new Map<string, unknown>()
  const put = (into: Map<string, unknown>, key: string, v: unknown) => void (v === undefined ? into.delete(key) : into.set(key, v))
  const both = (key: string, v: unknown, stamp: string | undefined) => {
    agreed.set(key, stamp)
    if (hashOf(m.get(key)) !== hashOf(t.get(key))) taken.set(key, v)
    put(local, key, v)
    put(server, key, v)
  }
  for (const key of new Set([...mp.keys(), ...tp.keys()])) {
    const mv = m.get(key)
    const tv = t.get(key)
    const mh = m.has(key) ? hashOf(mv) : undefined
    const th = t.has(key) ? hashOf(tv) : undefined
    const bh = base?.[key]
    // Derselbe Wert: Hat nur eine Seite ihn neu eingetragen, gilt deren Eintrag, sonst gelten beide. Fehlt einer Seite die Kennung, hat eine App geschrieben, die sie nicht kennt.
    if (mh === th) {
      const known = base !== undefined && ms.has(key) && ts.has(key)
      both(key, mv, known && mp.get(key) === bh ? ts.get(key) : known && tp.get(key) === bh ? ms.get(key) : joinStamps(ms.get(key), ts.get(key)))
    }
    // Ohne gemeinsamen Stand ist ein leeres Feld kein Widerspruch.
    else if (!base && !asked && (mh === undefined || th === undefined)) both(key, mv ?? tv, mh === undefined ? ts.get(key) : ms.get(key))
    else if (base && mp.get(key) === bh) both(key, tv, ts.get(key))
    else if (base && tp.get(key) === bh) both(key, mv, ms.get(key))
    else {
      const settled = settle(area, key, mv, tv)
      if (settled !== undefined) {
        both(key, settled, joinStamps(ms.get(key), ts.get(key)))
        continue
      }
      if (mv !== undefined) local.set(key, mv)
      if (tv !== undefined) server.set(key, tv)
      open.push(key)
    }
  }
  const id = String(mine.id) < String(theirs.id) ? mine.id : theirs.id
  const build = (fields: Map<string, unknown>, like: Entry) => {
    const stamps = new Map(like === mine ? ms : ts)
    for (const [key, stamp] of agreed) {
      if (open.includes(key)) continue
      if (stamp) stamps.set(key, stamp)
      else stamps.delete(key)
    }
    const value = valueOf(area, fields, like)
    // Geleert heisst: so, wie es die Seite führt, die geleert hat. Geraten wird der Leerwert nicht.
    for (const [key, v] of taken) {
      const emptied = m.has(key) ? theirs : mine
      if (v === undefined && !fields.has(key) && key in emptied) value[key] = emptied[key]
    }
    return withStamps(area, area === 'biometrics' ? { ...value, id } : value, stamps)
  }
  /*
   * Fangnetz: Beide Seiten waren lesbar, das Zusammengeführte muss es auch
   * sein — sonst stünde der Abgleich dieses Athleten auf jedem Gerät still.
   * Ist es das nicht, behält jede Seite das betroffene Feld, wie es bei ihr
   * steht, und ein Mensch entscheidet. Alles Übrige geht durch.
   */
  const fits = () => isReadable(area, build(local, mine)) && isReadable(area, build(server, theirs))
  if (taken.size > 0 && !fits()) {
    const apart = (key: string) => {
      put(local, key, m.get(key))
      put(server, key, t.get(key))
    }
    for (const key of taken.keys()) apart(key)
    for (const [key, v] of taken) {
      put(local, key, v)
      put(server, key, v)
      if (fits()) continue
      apart(key)
      open.push(key)
    }
  }
  return { local: build(local, mine), server: build(server, theirs), conflict: open.length > 0 ? { fields: open, theirs, mineGone: false } : null }
}

/** Was mit einem Datensatz geschieht. `mm`/`tm`: die Löschmarken beider Seiten. */
export function decide(
  area: RecordArea,
  mine: Entry | undefined,
  theirs: Entry | undefined,
  base: Shared | undefined,
  mm?: DeletionMark,
  tm?: DeletionMark,
  /** Dem Server fehlen Marken (Stand einer älteren App, volle Liste): was fehlt, ist gelöscht. */
  trustAbsence = false,
): Verdict {
  if (mine && theirs) {
    if (isFieldArea(area)) return mergeFields(area, mine, theirs, typeof base === 'object' ? base : undefined, base === OPEN)
    const here = isShared(area, mine, base)
    const there = isShared(area, theirs, base)
    if (printOf(mine) === printOf(theirs)) return { local: mine, server: theirs, conflict: null }
    if (hashOf(mine) === hashOf(theirs)) {
      // Derselbe Inhalt, verschieden eingetragen: wie bei den Feldern (`mergeFields`).
      const [ms, ts] = [stampOf(mine), stampOf(theirs)]
      const stamp = ms && ts && here ? ts : ms && ts && there ? ms : joinStamps(ms, ts)
      return { local: withStamp(mine, stamp), server: withStamp(theirs, stamp), conflict: null }
    }
    if (here) return { local: theirs, server: theirs, conflict: null }
    if (there) return { local: mine, server: mine, conflict: null }
    return { local: mine, server: theirs, conflict: { fields: [], theirs, mineGone: false } }
  }
  if (mine) {
    // Stand der Eintrag schon gemeinsam da, ist die Löschung dort die jüngere Aussage; was die Zähler sagen, zählt
    // jedes Gerät für sich. Nur ohne gemeinsamen Stand sagen sie, ob er hier nach der Löschung zurückgeholt wurde.
    // Ist offen, ob er dort gelöscht ist, bleibt es offen, bis jemand antwortet, auch ohne Marke.
    // War die Löschung selbst der gemeinsame Stand, steht der Eintrag hier, WEIL ihn danach jemand zurückgeholt hat.
    const goneThere = (tm?.gone === true && (mm == null || mm.gone || (base !== undefined && base !== GONE) || tm.n > mm.n)) || (trustAbsence && base !== undefined) || base === OPEN
    if (!goneThere) return { local: mine, server: mine, conflict: null }
    // Hier geändert und zurückgestellt, bevor es jemand erfuhr: Es steht noch da, was der Löschende kannte.
    const asKnown = !isFieldArea(area) && typeof base === 'string' && sameButStamp(mine, base)
    if (asKnown || isShared(area, mine, base) || isEmptyDay(area, mine)) return { local: undefined, server: undefined, conflict: null }
    return { local: mine, server: undefined, conflict: { fields: [], theirs: null, mineGone: false } }
  }
  if (theirs) {
    const goneHere = mm?.gone === true && (base !== undefined || mm.n > (tm?.n ?? 0))
    if (!goneHere) return { local: theirs, server: theirs, conflict: null }
    if (isShared(area, theirs, base) || isEmptyDay(area, theirs)) return { local: undefined, server: undefined, conflict: null }
    return { local: undefined, server: theirs, conflict: { fields: [], theirs, mineGone: true } }
  }
  return { local: undefined, server: undefined, conflict: null }
}

// --- Das Dokument eines Athleten --------------------------------------------------

export interface MergedDocument {
  /** Der Stand für dieses Gerät. Zeitreihen und Gesundheitsschicht sind die von `own`. */
  local: StoredAthlete
  /** Der Stand für den Server, noch mit den Zeitreihen von `own` (der Aufrufer entfernt sie). */
  server: StoredAthlete
  /** Der gemeinsame Stand mit dem, was JETZT auf dem Server steht (`remote`). */
  base: Record<string, Shared>
  conflicts: Conflict[]
}

/** Bereiche, in denen derselbe Inhalt unter zwei Kennungen ein Doppel ist und kein zweiter Eintrag. */
const TWINS = new Set<string>(['results', 'observations'])

const docMark = (m: DeletionMark) => (DOC_AREAS as readonly string[]).includes(m.area)

type Audit = StoredAthlete['audit'][number]
type Insight = StoredAthlete['insightState'][number]

const later = (a: string | null, b: string | null): string | null => (a == null ? b : b == null ? a : a > b ? a : b)

/** Merkstände der Hinweise: kein Streitfall. Was irgendwo bestätigt oder verworfen wurde, gilt. */
function joinInsights(a: Insight[], b: Insight[]): Insight[] {
  const out = new Map(a.map((s) => [s.key, s]))
  for (const s of b) {
    const own = out.get(s.key)
    if (!own) out.set(s.key, s)
    else if (hashOf(own) !== hashOf(s)) {
      // Bei gleicher Zeit darf nicht zählen, welche Seite die eigene ist.
      const lead = own.lastSeenAt !== s.lastSeenAt ? (own.lastSeenAt > s.lastSeenAt ? own : s) : own.ruleVersion >= s.ruleVersion ? own : s
      out.set(s.key, {
        ...lead,
        firstSeenAt: own.firstSeenAt < s.firstSeenAt ? own.firstSeenAt : s.firstSeenAt,
        acknowledgedAt: later(own.acknowledgedAt, s.acknowledgedAt),
        dismissedAt: later(own.dismissedAt, s.dismissedAt),
        cooldownUntil: later(own.cooldownUntil, s.cooldownUntil),
      })
    }
  }
  // Feste Reihenfolge: sonst sähe jedes Gerät eine Änderung, wo keine ist.
  return [...out.values()].sort((x, y) => x.key.localeCompare(y.key)).slice(0, 500)
}

function joinAudit(a: Audit[], b: Audit[], keep: number): Audit[] {
  const out = new Map([...b, ...a].map((e) => [e.id, e]))
  return [...out.values()].sort((x, y) => y.at.localeCompare(x.at) || x.id.localeCompare(y.id)).slice(0, keep)
}

/**
 * Zwei Dokumente zusammenführen. `own` und `remote` sind beide schon um das
 * bereinigt, was dieses Gerät nicht senden darf. `base` ist der gemeinsame
 * Stand je Datensatz («Bereich/Kennung»); fehlt er ganz, kennt dieses Gerät
 * den Serverstand noch nicht.
 */
export function mergeDocuments(own: StoredAthlete, remote: StoredAthlete, base: Record<string, Shared> | undefined, options: {
  trustAbsence?: boolean
  auditKeep?: number
  /** Datensätze («Bereich/Kennung»), die dort ohne Marke fehlen: Ob sie gelöscht sind, entscheidet ein Mensch. */
  absent?: ReadonlySet<string>
} = {}): MergedDocument {
  let local = own
  let server: StoredAthlete = { ...remote, diary: own.diary, workouts: own.workouts, decisions: own.decisions, meals: own.meals, activities: own.activities, health: own.health, peakWeeks: own.peakWeeks }
  const nextBase: Record<string, Shared> = {}
  const conflicts: Conflict[] = []

  const mineMarks = new Map(own.deletions.map((m) => [markKey(m), m]))
  const theirMarks = new Map(remote.deletions.filter(docMark).map((m) => [markKey(m), m]))
  const localMarks = new Map(mineMarks)
  const serverMarks = new Map(theirMarks)
  for (const [key, mark] of mineMarks) if (docMark(mark)) serverMarks.set(key, newerMark(mark, theirMarks.get(key))!)
  for (const [key, mark] of theirMarks) localMarks.set(key, newerMark(mineMarks.get(key), mark)!)
  // Ist die Liste dort voll, kann die Marke zu einer Löschung schon verdrängt
  // sein. Was gemeinsam da war und dort fehlt, ist dann gelöscht.
  const trustAbsence = options.trustAbsence || (base !== undefined && theirMarks.size >= DELETIONS_KEEP)
  const there = new Set(DOC_AREAS.flatMap((area) => [...entriesOf(remote, area).keys()].map((id) => `${area}/${id}`)))
  /** Noch nicht im Konto: hier gelöscht, dort noch da — oder hier zurückgeholt, dort noch gelöscht. */
  const open = (m: DeletionMark) => (m.gone ? there.has(markKey(m)) : theirMarks.get(markKey(m))?.gone === true)

  const report = (area: RecordArea, id: string, v: Verdict) => {
    if (!v.conflict) return
    const key = `${area}/${id}`
    conflicts.push({ athleteId: own.id, area, id, ...v.conflict, markN: theirMarks.get(key)?.n ?? 0, revision: null })
    // Solange niemand entschieden hat, behält jede Seite ihre eigene Marke.
    const restore = (into: Map<string, DeletionMark>, mark: DeletionMark | undefined) => (mark ? into.set(key, mark) : into.delete(key))
    restore(localMarks, mineMarks.get(key))
    restore(serverMarks, theirMarks.get(key))
  }

  /** Die Marke sagt danach, was entschieden wurde — auch, wenn die mit dem höheren Zähler es anders sagte. */
  const agree = (key: string, alive: boolean) => {
    const top = localMarks.get(key)
    if (!top || top.gone === !alive) return
    const mark = { ...top, at: [mineMarks.get(key), theirMarks.get(key)].find((m) => m?.gone === !alive)?.at ?? top.at, n: top.n + 1, gone: !alive }
    localMarks.set(key, mark)
    serverMarks.set(key, mark)
  }

  for (const area of DOC_AREAS) {
    const m = entriesOf(own, area)
    const t = entriesOf(remote, area)
    if (TWINS.has(area)) dropTwins(area, m, t, base, localMarks, serverMarks)
    const localOut = new Map<string, Entry>()
    const serverOut = new Map<string, Entry>()
    for (const id of new Set([...m.keys(), ...t.keys()])) {
      const key = `${area}/${id}`
      const theirs = t.get(id)
      const v = decide(area, m.get(id), theirs, !theirs && !trustAbsence && options.absent?.has(key) ? OPEN : base?.[key], mineMarks.get(key), theirMarks.get(key), trustAbsence)
      if (v.local) localOut.set(id, v.local)
      if (v.server) serverOut.set(id, v.server)
      if (!v.conflict) agree(key, v.local !== undefined)
      if (theirs) nextBase[key] = sharedOf(area, theirs, v.conflict ? (isFieldArea(area) && v.conflict.fields.length > 0 ? v.conflict.fields : [OPEN]) : [])
      else if (v.conflict) nextBase[key] = OPEN
      report(area, id, v)
    }
    local = withList(local, area, arrange(area, m.keys(), localOut))
    server = withList(server, area, arrange(area, t.keys(), serverOut))
  }

  for (const area of ['profile', 'athlete'] as const) {
    const pick = (a: StoredAthlete) => (area === 'profile' ? a.profile : a) as unknown as Entry
    const v = decide(area, pick(own), pick(remote), base?.[`${area}/`])
    nextBase[`${area}/`] = sharedOf(area, pick(remote), v.conflict?.fields)
    if (area === 'profile') {
      local = { ...local, profile: v.local as unknown as StoredAthlete['profile'] }
      server = { ...server, profile: v.server as unknown as StoredAthlete['profile'] }
    } else {
      local = { ...local, ...onlyFields(v.local!) }
      server = { ...server, ...onlyFields(v.server!) }
    }
    if (v.conflict) v.conflict.theirs = area === 'athlete' ? onlyFields(v.conflict.theirs!) : v.conflict.theirs
    report(area, '', v)
  }

  const audit = joinAudit(own.audit, remote.audit, options.auditKeep ?? 200)
  const insightState = joinInsights(own.insightState, remote.insightState)
  const born = joinBirths(own, birthsOf(remote))
  return {
    local: { ...local, audit, insightState, ...born, deletions: packMarks(localMarks.values(), open, docMark) },
    server: { ...server, audit, insightState, ...born, deletions: packMarks(serverMarks.values(), open) },
    base: nextBase,
    conflicts,
  }
}

function onlyFields(value: Entry): Entry {
  const { name, notes, isSelf, shareCheckins, archived, consent, cockpit, nutrition, coachMaxAge, diaryFields } = value
  // Immer genannt: Hat der zusammengeführte Stand keine Kennungen, bleiben auch keine alten stehen.
  return { name, notes, isSelf, shareCheckins, archived, consent, cockpit, nutrition, coachMaxAge, diaryFields, [STAMPS]: value[STAMPS] }
}

/**
 * Dieselbe Messung unter zwei Kennungen (`twinKey`), beide neu. Es bleibt einer —
 * auf jedem Gerät derselbe (die kleinere Kennung).
 */
function dropTwins(
  area: DocArea,
  mine: Map<string, Entry>,
  theirs: Map<string, Entry>,
  base: Record<string, Shared> | undefined,
  localMarks: Map<string, DeletionMark>,
  serverMarks: Map<string, DeletionMark>,
): void {
  const fresh = (own: Map<string, Entry>, other: Map<string, Entry>) => [...own].filter(([id]) => !other.has(id) && base?.[`${area}/${id}`] === undefined && !localMarks.get(`${area}/${id}`)?.gone)
  const bySignature = new Map(fresh(theirs, mine).map(([id, e]) => [twinKey(e), id]))
  if (bySignature.size === 0) return
  for (const [id, entry] of fresh(mine, theirs)) {
    const signature = twinKey(entry)
    const twin = bySignature.get(signature)
    if (!twin) continue
    bySignature.delete(signature)
    const gone = id < twin ? twin : id
    ;(gone === id ? mine : theirs).delete(gone)
    const mark: DeletionMark = { area, id: gone, at: entry.createdAt ? String(entry.createdAt) : new Date(0).toISOString(), n: 1, gone: true }
    localMarks.set(markKey(mark), mark)
    serverMarks.set(markKey(mark), mark)
  }
}

/** Der gemeinsame Stand eines Dokuments, wenn beide Seiten `athlete` tragen. */
export function sharedDocument(athlete: StoredAthlete): Record<string, Shared> {
  const out: Record<string, Shared> = {}
  for (const area of DOC_AREAS) for (const [id, entry] of entriesOf(athlete, area)) out[`${area}/${id}`] = sharedOf(area, entry)
  out['profile/'] = sharedOf('profile', athlete.profile as unknown as Entry)
  out['athlete/'] = sharedOf('athlete', athlete as unknown as Entry)
  return out
}

/** Datensätze des Dokuments, die vom gemeinsamen Stand abweichen (Neues, Geändertes, Gelöschtes). */
export function changedInDocument(athlete: StoredAthlete, base: Record<string, Shared>): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  const check = (area: RecordArea, id: string, value: Entry) => {
    const key = `${area}/${id}`
    seen.add(key)
    if (!isShared(area, value, base[key]) && !isOpen(base[key])) out.push(key)
  }
  for (const area of DOC_AREAS) for (const [id, entry] of entriesOf(athlete, area)) check(area, id, entry)
  check('profile', '', athlete.profile as unknown as Entry)
  check('athlete', '', athlete as unknown as Entry)
  const gone = new Set(athlete.deletions.filter((m) => m.gone).map(markKey))
  for (const key of Object.keys(base)) if (!seen.has(key) && gone.has(key) && !isOpen(base[key])) out.push(key)
  return out
}

export function isOpen(base: Shared | undefined): boolean {
  return base === OPEN || (typeof base === 'object' && Object.values(base).includes(OPEN))
}

/**
 * Ob `athlete` an einer Stelle etwas trägt, zu der eine Frage offen ist. {@link changedInDocument} zählt das nicht mit,
 * weil es ohne Antwort nicht hinausgeht. Geht der ganze Athlet, zählt es: Die hiesige Fassung war nie im Konto, und von
 * der dortigen ist nicht belegt, dass sie hier jemand gesehen hat.
 */
export function holdsDisputed(athlete: StoredAthlete, base: Record<string, Shared>): boolean {
  return Object.entries(base).some(([key, shared]) => {
    if (!isOpen(shared)) return false
    const at = key.indexOf('/')
    const area = key.slice(0, at) as DocArea | 'profile' | 'athlete'
    const mine = area === 'profile' ? (athlete.profile as unknown as Entry) : area === 'athlete' ? (athlete as unknown as Entry) : entriesOf(athlete, area).get(key.slice(at + 1))
    if (!mine || typeof shared === 'string' || !isFieldArea(area)) return mine !== undefined
    const fields = fieldsOf(area, mine)
    return Object.keys(shared).some((field) => shared[field] === OPEN && fields.has(field))
  })
}

// --- Einen Konflikt entscheiden ------------------------------------------------------

export type Choice = 'mine' | 'theirs' | 'both'

const COPYABLE = new Set<string>(['results', 'observations', 'planTemplates', 'focuses', 'motionEntries', 'trainingBlocks', 'workouts', 'decisions', 'meals'])

/** «Beide behalten» nur, wo zwei Einträge nebeneinander einen Sinn ergeben. */
export function canKeepBoth(c: Conflict, mine: Entry | undefined): boolean {
  if (!c.theirs || c.mineGone || !mine) return false
  if (c.area === 'athlete') return c.fields.length === 1 && c.fields[0] === 'notes'
  return COPYABLE.has(c.area)
}

/**
 * Die andere Fassung als eigener Eintrag. Die Kennung folgt aus dem Inhalt:
 * entscheiden zwei Geräte gleich, entsteht dieselbe Kopie, nicht zwei. Ein Plan
 * kommt pausiert dazu — es läuft nie unbemerkt ein zweiter.
 */
export function copyOf(c: Pick<Conflict, 'area' | 'id' | 'theirs'>): Entry {
  const theirs = c.theirs!
  const id = `${c.id.slice(0, 50)}~${hashOf(theirs).split('-').slice(1).join('')}`
  if (c.area === 'trainingBlocks') return { ...theirs, id, status: theirs.status === 'active' ? 'paused' : theirs.status, assignmentId: null }
  // Die Last steht schon an der Tagebuch-Einheit der eigenen Fassung.
  if (c.area === 'workouts') return { ...theirs, id, diarySessionId: null }
  return { ...theirs, id }
}

/** Die strittigen Felder aus `theirs` in den hiesigen Datensatz übernehmen, oder ihn ganz ersetzen. */
export function takeTheirs(c: Conflict, mine: Entry | undefined): Entry | undefined {
  if (!c.theirs) return undefined
  if (!mine || !isFieldArea(c.area) || c.fields.length === 0) return c.theirs
  const theirs = fieldsOf(c.area, c.theirs)
  const fields = fieldsOf(c.area, mine)
  for (const key of c.fields) {
    if (theirs.has(key)) fields.set(key, theirs.get(key))
    else fields.delete(key)
  }
  const value = valueOf(c.area, fields, mine)
  for (const key of c.fields) if (!theirs.has(key) && key in c.theirs) value[key] = c.theirs[key]
  // Mit dem Wert kommt sein Eintrag: Sonst stünde hier derselbe Wert als eigene Eingabe.
  const stamps = stampsOf(c.area, mine)
  const there = stampsOf(c.area, c.theirs)
  for (const key of c.fields) {
    if (there.has(key)) stamps.set(key, there.get(key)!)
    else stamps.delete(key)
  }
  return withStamps(c.area, value, stamps)
}

/**
 * Was auf dem Server steht, soweit dieses Gerät es weiss: der gemeinsame Stand,
 * und wo eine Frage offen ist, die Fassung, nach der gefragt wird.
 */
export function standing(area: RecordArea, base: Shared | undefined, theirs: Entry | null): Shared | undefined {
  if (!theirs || !isOpen(base)) return base
  const there = sharedOf(area, theirs)
  if (typeof base !== 'object' || typeof there !== 'object') return there
  const out = { ...base }
  for (const key of Object.keys(base)) {
    if (base[key] !== OPEN) continue
    if (key in there) out[key] = there[key]
    else delete out[key]
  }
  return out
}

/** Der gemeinsame Stand nach der Entscheidung: der Serverstand ist gesehen, strittig ist nichts mehr. */
export function settleShared(c: Conflict, base: Shared | undefined): Shared | undefined {
  if (!c.theirs) return undefined
  if (!isFieldArea(c.area) || c.fields.length === 0) return sharedOf(c.area, c.theirs)
  const theirs = printsOf(c.area, c.theirs)
  const out: Record<string, string> = typeof base === 'object' ? { ...base } : (sharedOf(c.area, c.theirs) as Record<string, string>)
  for (const key of c.fields) {
    if (theirs.has(key)) out[key] = theirs.get(key)!
    else delete out[key]
  }
  return out
}
