import { OWNER_KEY, SYNC_USER_KEY, teamOfStore } from './teamOrigin'
import { newlyWithdrawn } from '@/domain/health'
import type { StoredAthlete, StoredData, StoredHealthConsent } from './localStore'

/**
 * Ausdrückliche Löschungen, die der Server noch nicht kennt.
 *
 * WARUM VERMERKE und kein Vergleich «fehlt hier, also gelöscht»: Fehlen kann
 * ein Eintrag auch, weil er beim Laden beiseitegelegt, der Speicher geräumt
 * oder der Bestand ersetzt wurde. Auf dem Server gelöscht wird nur, was ein
 * Mensch in dieser App gelöscht hat.
 *
 * Ein Vermerk trägt Kennungen, nie einen Inhalt. Er steht neben dem Bestand,
 * übersteht «Alle Daten löschen» und fällt weg, sobald der Server gelöscht hat.
 */
export interface DeletionMark {
  /** Zu welchem Konto der Bestand gehörte. null: stand noch nicht fest. */
  o: string | null
  /** Person und ihr Anlagezeitpunkt: 'athlete-1' heisst in jedem Bestand jemand. */
  a: string
  c: string
  /** 'person', oder die Kennung des Eintrags wie im Abgleich ('diary:…', 'symptom:…'). */
  k: string
  /** Bei einem Widerruf (k = 'withdrawal:<Kategorie>'): die Einwilligung mit ihrem Ende. Der Bestand kann geleert sein, bevor der Server davon weiss. */
  w?: StoredHealthConsent
}

export const DELETIONS_KEY = 'kydon.deletions.v1'

/** Die Kennung, die jeder frische Bestand für seine erste Person vergibt. */
export const FIRST_ID = 'athlete-1'

export const SERIES = ['diary', 'workout', 'decision', 'meal']

const same = (x: DeletionMark, y: DeletionMark) => x.o === y.o && x.a === y.a && x.c === y.c && x.k === y.k

function readAll(): DeletionMark[] {
  try {
    const list = JSON.parse(localStorage.getItem(DELETIONS_KEY) ?? '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

function write(list: DeletionMark[]): void {
  try {
    if (list.length) localStorage.setItem(DELETIONS_KEY, JSON.stringify(list))
    else localStorage.removeItem(DELETIONS_KEY)
  } catch {
    /* Ohne Speicher gibt es auch keinen Bestand, der wiederkäme. */
  }
}

/** Alle Einträge mit eigener Zeile auf dem Server. */
export function entryKeys(a: StoredAthlete): string[] {
  const of = (kind: string, list: { id: string }[]) => list.map((e) => `${kind}:${e.id}`)
  const h = a.health
  return [
    ...of('diary', a.diary), ...of('workout', a.workouts), ...of('decision', a.decisions), ...of('meal', a.meals),
    ...of('lab', h.labs), ...of('symptom', h.symptoms), ...of('cycle', h.cycle), ...of('self', h.selfImage), ...of('med', h.meds), ...of('photo', h.photos),
    ...of('peak', a.peakWeeks),
  ]
}

const LISTS = ['diary', 'workouts', 'decisions', 'meals', 'health', 'peakWeeks'] as const

function ownerNow(): string | null {
  try {
    return JSON.parse(localStorage.getItem('kydon.sync.v1') ?? '{}').pool ?? teamOfStore() ?? JSON.parse(localStorage.getItem(OWNER_KEY) ?? 'null')?.id ?? localStorage.getItem(SYNC_USER_KEY)
  } catch {
    return null
  }
}

export const PURGED_KEY = 'kydon.health.purged'
/** Widerrufe, die auf dem Server schon vollzogen sind: Person, Kategorie, Zeitpunkt. */
export function readPurged(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(PURGED_KEY) ?? '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

/**
 * Widerrufe aus einer früheren Fassung stehen nur am Bestand. Beim Laden, und
 * damit vor jedem Leeren und Einlesen, bekommen sie ihren Vermerk: Sonst holte
 * der nächste Abgleich Einwilligung und Einträge zurück.
 */
export function noteOpenWithdrawals(store: StoredData): void {
  if (teamOfStore() != null) return
  const o = ownerNow()
  const purged = readPurged()
  const list = readAll()
  const fresh = store.athletes.flatMap((a) =>
    a.health.consents
      .filter((w) => w.grantedAt != null && w.withdrawnAt != null)
      .filter((w) => !purged.some((p) => (o == null ? p.endsWith(`/${a.id}/${w.category}/${w.withdrawnAt}`) : p === `${o}/${a.id}/${w.category}/${w.withdrawnAt}`)))
      .map((w): DeletionMark => ({ o, a: a.id, c: a.createdAt, k: `withdrawal:${w.category}`, w })),
  )
  const missing = fresh.filter((m) => !list.some((x) => same(x, m)))
  if (missing.length) write([...list.filter((x) => !(x.o == null && missing.some((m) => same({ ...x, o: m.o }, m)))), ...missing])
}

/** Vergleicht zwei Stände derselben Sitzung. Nur für Handlungen des Menschen aufrufen, nie nach einem Abgleich. */
export function noteDeletions(before: StoredData, after: StoredData): void {
  const marks: Omit<DeletionMark, 'o'>[] = []
  for (const a of before.athletes) {
    const next = after.athletes.find((x) => x.id === a.id)
    if (next && LISTS.every((l) => next[l] === a[l])) continue
    const add = (k: string) => marks.push({ a: a.id, c: a.createdAt, k })
    for (const c of next ? newlyWithdrawn(a.health, next.health) : []) marks.push({ a: a.id, c: a.createdAt, k: `withdrawal:${c}`, w: next!.health.consents.find((x) => x.category === c) })
    if (!next) add('person')
    // Die erste Person heisst überall gleich. Lässt sie sich auf dem Server nicht erkennen, gelten ihre einzelnen Einträge.
    if (!next && a.id !== FIRST_ID) continue
    const left = new Set(next && entryKeys(next))
    for (const k of entryKeys(a)) if (!left.has(k)) add(k)
  }
  if (!marks.length) return
  const o = ownerNow()
  const list = readAll()
  // Vom selben Widerruf gilt der jüngste.
  write([...list.filter((x) => !marks.some((m) => same(x, { ...m, o }))), ...marks.map((m) => ({ ...m, o }))])
}

/** Die Einträge jeder Person im GESPEICHERTEN Bestand, unter Kennung und Anlagezeitpunkt. null: nicht lesbar. */
function storedKeys(): Map<string, Set<string>> | null {
  try {
    const raw = JSON.parse(localStorage.getItem('kydon.data.v1') ?? 'null') as StoredData | null
    return raw ? new Map(raw.athletes.map((a) => [`${a.id}/${a.createdAt}`, new Set(entryKeys(a))])) : null
  } catch {
    return null
  }
}

/** Offene Löschungen dieses Kontos. Was wieder da ist, etwa aus einem Export, gilt nicht mehr als gelöscht. */
export function openDeletions(owner: string, store: StoredData): DeletionMark[] {
  const list = readAll()
  const here = new Map(store.athletes.map((a) => [a.id, a]))
  const back = (m: DeletionMark) => {
    const a = here.get(m.a)
    if (m.w) return a != null && a.createdAt === m.c && a.health.consents.some((c) => c.category === m.w!.category && c.withdrawnAt == null && (c.grantedAt ?? '') > (m.w!.withdrawnAt ?? ''))
    return a != null && a.createdAt === m.c && (m.k === 'person' || entryKeys(a).includes(m.k))
  }
  let stored: ReturnType<typeof storedKeys> | undefined
  /**
   * `store` ist der Stand, mit dem der Lauf begann. Löscht jemand währenddessen,
   * steht der Eintrag dort noch. «Wieder da» ist er nur, wenn er auch jetzt
   * gespeichert ist; sonst ginge der Vermerk verloren und das Gelöschte käme zurück.
   */
  const now = (m: DeletionMark) => {
    if (m.w) return true
    if (stored === undefined) stored = storedKeys()
    if (stored == null) return true
    const keys = stored.get(`${m.a}/${m.c}`)
    return keys != null && (m.k === 'person' || keys.has(m.k))
  }
  const rest = list.filter((m) => m.o !== owner || !back(m) || !now(m))
  if (rest.length !== list.length) write(rest)
  return rest.filter((m) => m.o === owner)
}

/** Wie viele Löschungen hier noch auf den Server warten, gleich welches Konto. */
export const countDeletions = (): number => readAll().length

/** Erledigt: Der Server hat gelöscht, oder es gibt dort nichts mehr. */
export function settleDeletions(done: DeletionMark[]): void {
  if (done.length) write(readAll().filter((m) => !done.some((d) => same(m, d))))
}

/** Der Mensch hat den Bestand als seinen bestätigt: Das gilt auch für das, was er vorher darin gelöscht hat. */
export function adoptDeletions(owner: string): void {
  write(readAll().map((m) => (m.o == null ? { ...m, o: owner } : m)))
}

export const isSeriesMark = (m: DeletionMark) => SERIES.includes(m.k.split(':')[0])
export const isHealthMark = (m: DeletionMark) => m.k !== 'person' && !isSeriesMark(m)

// --- Was schon einmal auf dem Server lag ------------------------------------

/** Übersteht das Abmelden. Fehlt eine solche Person später auf dem Server, wurde sie anderswo gelöscht. */
const KNOWN_KEY = 'kydon.sync.known'

export function readKnown(owner: string): Record<string, string> {
  try {
    const value = JSON.parse(localStorage.getItem(KNOWN_KEY) ?? 'null') as { o?: string; a?: Record<string, string> } | null
    return value?.o === owner && value.a ? value.a : {}
  } catch {
    return {}
  }
}

export function writeKnown(owner: string, athletes: Record<string, string>): void {
  try {
    localStorage.setItem(KNOWN_KEY, JSON.stringify({ o: owner, a: athletes }))
  } catch {
    /* Dann fragt der nächste Abgleich nicht nach. */
  }
}

export function clearKnown(): void {
  try {
    localStorage.removeItem(KNOWN_KEY)
  } catch {
    /* Nichts zu räumen. */
  }
}
