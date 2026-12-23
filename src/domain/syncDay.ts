import { hashOf, type Entry } from './syncRecords'

/**
 * Die Tagesregel: je Tag und Feld steht fest, was gilt und was abgelöst ist.
 *
 * Einen Tag im Tagebuch gibt es genau einmal, aber zwei Geräte legen ihn
 * unabhängig voneinander an und ändern ihn, bevor sie voneinander wissen. Aus
 * dem Vergleich dreier Stände (`syncMerge.ts`) lässt sich dann nicht immer
 * erkennen, wer was kannte. Darum bekommt hier jeder eingetragene Wert eine
 * eigene Kennung, und wer ihn ändert, leert oder eine Frage beantwortet, hält
 * fest, WELCHE Werte er damit ersetzt:
 *
 *   live   die geltenden Einträge. «Leer» ist auch ein Wert (`v: null`);
 *          nie eingetragen heisst: kein Eintrag.
 *   over   Kennungen abgelöster Einträge, ohne ihre Werte.
 *
 * Zwei Fassungen zusammenführen heisst vereinigen. Reihenfolge, Wiederholung
 * und verlorene Antworten ändern daran nichts. Stehen danach verschiedene
 * Werte nebeneinander, entscheidet ein Mensch.
 *
 * DIE FÜNF REGELN (docs/sync/VORSCHLAG-TAGESENTSCHEIDUNG.md):
 *   T1  Abgelöst wird, was beim BEGINN der Eingabe zu sehen war (`seen`).
 *   T2  «Nie gesendet» (`fresh`) endet mit dem Versuch. Danach gehört jede
 *       abgelöste Kennung in `over`.
 *   T3  Eine Zeile ohne Listen hat eine App geschrieben, die sie nicht kennt.
 *       Ihre Einträge heissen nach Bestand und Revision: jedes Schreiben ein
 *       neuer Eintrag, und jedes Gerät leitet denselben ab.
 *   T4  Der abgeleitete Eintrag gilt neben den bisherigen, bis ein Mensch
 *       entscheidet. Gleiche Werte stellen keine Frage.
 *   T5  «Leer» leitet nur ab, wer die vorige Fassung DERSELBEN Zeile kennt.
 *       Das ist der Server (Migration `…_day_lists.sql`).
 *
 * Rein: kein Speicher, kein Netz, keine Uhr. Neue Kennungen gibt der Aufrufer.
 */

export interface DayValue {
  id: string
  /** `null` = bewusst leer. */
  v: unknown
  /** Hier entstanden und noch nie zu senden versucht: Wird er ersetzt, braucht sich das niemand zu merken. */
  fresh?: true
}
export interface DayField {
  live: DayValue[]
  over: string[]
}
/** Je Feld eines Tages. */
export type DayLists = Record<string, DayField>

/** Unter diesem Namen reisen die Listen in der Zeile mit. Fehlt er, hat eine App geschrieben, die sie nicht kennt. */
export const LISTS = 'felder'
/** Vom Server gesetzt: zuletzt schrieb eine App, die die Listen nicht kennt. */
export const FOREIGN = 'alt'

// --- Felder eines Tages -------------------------------------------------------------

const NO_FIELD = new Set(['id', 'day', 'createdAt', 'updatedAt', 'sessions', LISTS, FOREIGN])
/** Gesundheitsnahe Angaben an einer Einheit: eigene Felder, damit die Einwilligung je Feld gilt. */
const SPLIT = { giScore: 'g:', energyFeel: 'f:' } as const
const SENSITIVE = new Set(['sleepHours', 'sleepQuality', 'energy', 'stress', 'soreness'])
/** Ob ein Feld nur mit Einwilligung in den Abgleich darf (`sensitiveData.ts`). */
export const isSensitiveKey = (key: string): boolean => SENSITIVE.has(key) || key.startsWith('g:') || key.startsWith('f:')

/** Ein Tag in seinen Feldern; nur, was nicht leer ist. Jede Einheit ist ein eigenes Feld. */
export function dayFields(entry: Entry): Map<string, unknown> {
  const out = new Map<string, unknown>()
  const put = (key: string, v: unknown) => void (hashOf(v) !== '' && out.set(key, v))
  for (const [key, v] of Object.entries(entry)) if (!NO_FIELD.has(key)) put(key, v)
  for (const session of (entry.sessions ?? []) as Entry[]) {
    const { giScore, energyFeel, ...rest } = session
    put(`s:${String(session.id)}`, rest)
    put(`${SPLIT.giScore}${String(session.id)}`, giScore)
    put(`${SPLIT.energyFeel}${String(session.id)}`, energyFeel)
  }
  return out
}

/** Gegenstück zu {@link dayFields}. `like` gibt Kennung, Tag und Zeitstempel vor; Einheiten behalten seine Reihenfolge. */
export function dayEntry(fields: Map<string, unknown>, like: Entry): Entry {
  const out: Entry = { id: like.id, day: like.day, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, note: '', createdAt: like.createdAt, updatedAt: like.updatedAt }
  for (const [key, v] of fields) if (!key.includes(':')) out[key] = v
  const order = ((like.sessions ?? []) as Entry[]).map((s) => String(s.id))
  const ids = [...fields.keys()].filter((k) => k.startsWith('s:')).map((k) => k.slice(2)).sort()
  out.sessions = [...order.filter((id) => ids.includes(id)), ...ids.filter((id) => !order.includes(id))].map((id) => {
    const session: Entry = { ...(fields.get(`s:${id}`) as Entry) }
    for (const [name, prefix] of Object.entries(SPLIT)) if (fields.has(prefix + id)) session[name] = fields.get(prefix + id)
    return session
  })
  return out
}

// --- Vereinigen und eintragen ---------------------------------------------------------

const byId = (a: DayValue, b: DayValue) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
const same = (a: unknown, b: unknown) => hashOf(a) === hashOf(b)

/** Zwei Fassungen werden eine. In beliebiger Reihenfolge und beliebig oft mit demselben Ergebnis. */
export function union(a: DayLists, b: DayLists): DayLists {
  // An fast jedem Tag kommt nichts dazu: Dann bleibt es dasselbe Verzeichnis, samt seinem gemerkten Fingerabdruck.
  if (a === b || Object.keys(b).length === 0) return a
  const out: DayLists = {}
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[key]
    const y = b[key]
    if (!x || !y) {
      out[key] = x ?? y
      continue
    }
    const over = [...new Set([...x.over, ...y.over])].sort()
    const gone = new Set(over)
    // Steht ein Eintrag schon anderswo, war er unterwegs: Die Fassung ohne `fresh` gilt.
    const live = new Map([...x.live, ...y.live].filter((e) => !gone.has(e.id)).map((e) => [e.id, e]))
    for (const e of [...x.live, ...y.live]) if (!e.fresh && live.has(e.id)) live.set(e.id, e)
    out[key] = { live: [...live.values()].sort(byId), over }
  }
  return out
}

/** Die Kennungen, für die ein angezeigter Wert steht; `undefined` und `null` stehen für «leer». */
export const idsShowing = (field: DayField | undefined, shown: unknown): string[] => (field?.live ?? []).filter((e) => same(e.v, shown)).map((e) => e.id)

/** T1: `v` eintragen (`null` = leeren) und genau das ablösen, was beim Beginn zu sehen war. */
export function enter(lists: DayLists, key: string, v: unknown, seen: readonly string[], id: string): DayLists {
  const { live, over } = lists[key] ?? { live: [], over: [] }
  const value = v === undefined || hashOf(v) === '' ? null : v
  const replaced = live.filter((e) => seen.includes(e.id))
  const rest = live.filter((e) => !seen.includes(e.id))
  // Nie eingetragen und wieder nichts: keine Aussage.
  if (value === null && live.length === 0 && seen.length === 0) return lists
  // T2: Gemerkt wird, was jemand anders kennen kann — auch, was hier schon nicht mehr gilt.
  const noted = seen.filter((x) => !replaced.some((e) => e.id === x && e.fresh))
  // Nur Eigenes, das niemand kennt, und nun wieder leer: als wäre nie etwas gewesen.
  if (value === null && rest.length === 0 && noted.length === 0 && over.length === 0) {
    const { [key]: _never, ...others } = lists
    return others
  }
  return { ...lists, [key]: { live: [...rest, { id, v: value, fresh: true as const }].sort(byId), over: [...new Set([...over, ...noted])].sort() } }
}

/** T2: Ab jetzt kann jeder diese Einträge kennen. Dauerhaft speichern, BEVOR etwas hinausgeht. */
export function attempted(lists: DayLists): DayLists {
  if (!Object.values(lists).some((f) => f.live.some((e) => e.fresh))) return lists
  return Object.fromEntries(Object.entries(lists).map(([key, f]) => [key, { live: f.live.map(({ id, v }) => ({ id, v })), over: f.over }]))
}

/** Nur die Felder, die `keep` zulässt. */
export const only = (lists: DayLists, keep: (key: string) => boolean): DayLists => (Object.keys(lists).every(keep) ? lists : Object.fromEntries(Object.entries(lists).filter(([key]) => keep(key))))

/** Felder, in denen verschiedene Werte gelten: hier entscheidet ein Mensch. */
export const disputed = (lists: DayLists): string[] => Object.keys(lists).filter((key) => new Set(lists[key].live.map((e) => hashOf(e.v))).size > 1).sort()

/**
 * Was angezeigt wird. Der bisher gezeigte Wert bleibt, solange er gilt; bei einer offenen Frage behält so jedes Gerät
 * seinen eigenen. Sonst gilt überall derselbe: der mit der kleinsten Kennung, der nicht leer ist.
 */
export function shownFields(lists: DayLists, before: Map<string, unknown> = new Map()): Map<string, unknown> {
  const out = new Map<string, unknown>()
  for (const key of Object.keys(lists).sort()) {
    const { live } = lists[key]
    const pick = live.find((e) => same(e.v, before.get(key))) ?? live.find((e) => e.v !== null) ?? live[0]
    if (pick && pick.v !== null) out.set(key, pick.v)
  }
  // Ohne ihre Einheit steht eine Angabe an ihr nirgends.
  for (const key of [...out.keys()]) if (/^[gf]:/.test(key) && !out.has(`s:${key.slice(2)}`)) out.delete(key)
  return out
}

const prints = new WeakMap<DayLists, string>()
/** Fingerabdruck dessen, was reist. */
export function listsHash(lists: DayLists): string {
  const known = prints.get(lists)
  if (known !== undefined) return known
  const print = hashOf(Object.fromEntries(Object.entries(lists).filter(([, f]) => f.live.length + f.over.length > 0).map(([key, f]) => [key, { live: f.live.map((e) => [e.id, e.v]), over: f.over }])))
  prints.set(lists, print)
  return print
}

// --- Die Zeile auf dem Server -----------------------------------------------------------

/** T3: Die Kennung für alles, was mit dieser Revision geschrieben wurde. Revisionen zählen je Bestand. */
export const derivedId = (owner: string, revision: number): string => `~${owner.slice(0, 8)}.${revision}`

/** Die Listen einer gelesenen Zeile; ohne Listen: je Feld, das dasteht, der abgeleitete Eintrag. */
export function listsOfRow(payload: Entry, owner: string, revision: number): DayLists {
  const lists = payload[LISTS]
  if (lists && typeof lists === 'object') return lists as DayLists
  const id = derivedId(owner, revision)
  return Object.fromEntries([...dayFields(payload)].map(([key, v]) => [key, { live: [{ id, v }], over: [] }]))
}

/** Die Nutzlast einer Zeile: die Listen, und daneben die Felder in Klartext für Apps, die Listen nicht kennen. */
export const rowPayload = (lists: DayLists, like: Entry): Entry => ({ ...dayEntry(shownFields(lists, dayFields(like)), like), [LISTS]: attempted(lists) })

// --- Ein Tag aus der Zeit vor den Listen ---------------------------------------------------

/**
 * Ein Tag, den dieses Gerät noch ohne Listen führt, trifft auf die Listen des Kontos.
 *
 * `known`: der gemeinsame Stand, soweit belegt: je Feld der Fingerabdruck (ein leeres Verzeichnis heisst «damals stand hier
 * nichts») und die Kennungen, unter denen er im Konto steht. `undefined` heisst «unbekannt»: Dann gilt auch ein Feld, das
 * hier fehlt, als vielleicht hier geleert. Abgelöst wird nach Kennung, nie nach dem Wert: Denselben Wert kann inzwischen
 * jemand anders bewusst gewählt haben.
 *
 * Steht hier noch das Gemeinsame, gilt das Konto. Wurde hier geändert und dort nicht, löst das Hiesige ab, was dort
 * steht. Sonst stehen beide nebeneinander, und ein Mensch entscheidet. Auch ein gleicher Wert bekommt dann seinen Eintrag
 * (T4): Löst jemand den fremden ab, der den hiesigen nie sah, bleibt dieser stehen.
 */
export function lift(mine: Map<string, unknown>, there: DayLists, known: { fields: Record<string, string>; ids: readonly string[] | ((key: string) => readonly string[]) } | undefined, id: string): DayLists {
  const idsOf = (key: string) => (known === undefined ? [] : typeof known.ids === 'function' ? known.ids(key) : known.ids)
  let out = there
  for (const key of new Set([...mine.keys(), ...Object.keys(there), ...Object.keys(known?.fields ?? {})])) {
    const here = mine.get(key)
    const live = there[key]?.live ?? []
    if (known && hashOf(here) === (known.fields[key] ?? '')) continue
    if (here === undefined && live.length === 0) continue
    out = enter(out, key, here ?? null, live.filter((e) => idsOf(key).includes(e.id)).map((e) => e.id), id)
  }
  return out
}
