import type { StoredAthlete, StoredData } from '@/lib/store/localStore'
import { travelling } from './travelling'
import { DOC_AREAS, SERIES_AREAS, STAMPS, entriesOf, fieldsOf, hashOf, isFieldArea, withList, type Entry, type FieldArea, type RecordArea } from './syncRecords'

/**
 * Welcher Eintrag an einem Feld gilt: seine Kennung (ab Version 55).
 *
 * Geht ein Wert weg und kommt gleich wieder, sagt sein Fingerabdruck «nichts geändert». Ein Gerät, das inzwischen ohne Netz
 * etwas anderes eintrug, überschriebe das neu Eingetragene ohne Frage. Darum bekommt jede Eingabe eine Kennung, und der
 * gemeinsame Stand (`syncMerge.ts`) hält Wert UND Kennung fest. Fürs Tagebuch leisten das die Listen (`syncDay.ts`); hier
 * steht dasselbe für alles, was im Dokument des Athleten Feld für Feld verglichen wird: Körperwerte, Profil, Angaben am
 * Athleten und Pläne.
 *
 * Die Kennungen stehen am Datensatz selbst (`eintrag`) und gehen mit ihm, wohin er geht. Unter dem leeren Schlüssel steht
 * die, die für jedes ausgefüllte Feld gilt, das daneben nicht genannt ist; `''` heisst «ohne Kennung» (aus der Zeit davor).
 * Ein genanntes Feld ohne Wert ist bewusst geleert. Tragen zwei Seiten unabhängig denselben Wert ein, gelten beide
 * Kennungen nebeneinander (`a+b`): Wer nur eine davon kannte, wird gefragt.
 *
 * Was als Ganzes verglichen wird (Messergebnis, Einheit, Termin, Mahlzeit …), trägt unter demselben Namen eine einzige
 * Kennung für den ganzen Datensatz (ab Version 56).
 *
 * Hängt am selben Stück etwas, das ohne Einwilligung nicht reisen darf (`travelling.ts`), hat die Kennung zwei Hälften:
 * `reist~bleibt`. Eine rein gesundheitsnahe Eingabe ändert nur die zweite, und die verlässt das Gerät nicht ohne
 * Einwilligung. Sonst verriete das Konto, dass, wann und woran jemand etwas Gesundheitsnahes eintrug.
 *
 * Rein: kein Speicher, kein Netz. Neue Kennungen gibt der Aufrufer.
 */
const REST = ''
/** Bereiche, deren Felder Kennungen tragen. */
const STAMPED = ['biometrics', 'trainingBlocks'] as const
/** Bereiche, deren Datensätze als Ganzes eine tragen. */
const WHOLE = [...DOC_AREAS, ...SERIES_AREAS].filter((area) => !isFieldArea(area))
type Stamps = Map<string, string>

const halves = (stamp: string | undefined): [string, string] => {
  const [open = '', kept = ''] = (stamp ?? '').split('~')
  return [open, kept]
}
const stampFrom = (open: string, kept: string): string | undefined => (kept ? `${open}~${kept}` : open) || undefined
/** Nur die Hälfte, die reist. */
const openHalf = (stamp: string | undefined): string | undefined => halves(stamp)[0] || undefined
/** `stamp` samt der zurückgehaltenen Hälfte von `from`, wo sie selbst keine trägt. */
const withKept = (stamp: string | undefined, from: string | undefined): string | undefined => stampFrom(halves(stamp)[0], halves(stamp)[1] || halves(from)[1])

/** Die Kennung nach einer Eingabe an einem Vergleichsstück: je Hälfte neu, was sich dort änderte. */
function entered(area: RecordArea, key: string, was: unknown, is: unknown, stamp: string | undefined, id: () => string): string | undefined {
  if (hashOf(was) === hashOf(is)) return stamp
  if (is === undefined) return id()
  const [open, kept] = halves(stamp)
  const hides = (v: unknown) => hashOf(v) !== hashOf(travelling(area, v, key))
  const shown = hashOf(travelling(area, was, key)) !== hashOf(travelling(area, is, key))
  return stampFrom(shown ? id() : open, !shown || hides(was) || hides(is) ? id() : kept)
}

/** Die Kennung je Feld; Felder ohne Kennung fehlen. */
export function stampsOf(area: FieldArea, value: Entry, fields = fieldsOf(area, value)): Stamps {
  const raw = value[STAMPS] as Record<string, string> | undefined
  const out: Stamps = new Map()
  if (!raw) return out
  if (raw[REST]) for (const key of fields.keys()) out.set(key, raw[REST])
  for (const [key, id] of Object.entries(raw)) {
    if (key === REST) continue
    if (id) out.set(key, id)
    else out.delete(key)
  }
  return out
}

/** Der Datensatz mit genau diesen Kennungen, immer gleich geschrieben: Sonst sähe der Abgleich eine Änderung, wo keine ist. */
export function withStamps(area: FieldArea, value: Entry, stamps: Stamps): Entry {
  const { [STAMPS]: _old, ...bare } = value
  if (stamps.size === 0) return STAMPS in value ? bare : value
  const present = [...fieldsOf(area, value).keys()]
  const count = new Map<string, number>()
  for (const key of present) count.set(stamps.get(key) ?? '', (count.get(stamps.get(key) ?? '') ?? 0) + 1)
  const rest = [...count].sort(([a, n], [b, m]) => m - n || (a < b ? -1 : 1))[0]?.[0] ?? ''
  const out: Record<string, string> = rest ? { [REST]: rest } : {}
  for (const key of new Set([...present, ...stamps.keys()])) {
    const id = stamps.get(key) ?? ''
    if (id !== (present.includes(key) ? rest : '')) out[key] = id
  }
  return { ...bare, [STAMPS]: out }
}

/** Fingerabdruck je Feld: der Wert und seine Kennung. Bewusst Geleertes steht mit seiner Kennung da. */
export function printsOf(area: FieldArea, value: Entry): Map<string, string> {
  const fields = fieldsOf(area, value)
  const out = new Map([...fields].map(([key, v]) => [key, hashOf(v)]))
  for (const [key, id] of stampsOf(area, value, fields)) out.set(key, `${out.get(key) ?? ''}@${id}`)
  return out
}

// --- Als Ganzes verglichen ---

export const stampOf = (value: Entry): string | undefined => (typeof value[STAMPS] === 'string' ? value[STAMPS] : undefined) || undefined

/** Fingerabdruck eines ganzen Datensatzes: Inhalt und Kennung. Ohne Kennung ist es der Inhalt allein, wie vor Version 56. */
export const printOf = (value: Entry): string => (stampOf(value) ? `${hashOf(value)}@${stampOf(value)}` : hashOf(value))

/** Ob der Datensatz so ist, wie der gemeinsame Stand sagt. */
export const matches = (value: Entry, print: string): boolean => printOf(value) === print
/** Dasselbe nur nach dem Inhalt. */
export const sameButStamp = (value: Entry, print: string): boolean => print !== '' && hashOf(value) === print.split('@')[0]

export function withStamp(value: Entry, stamp: string | undefined): Entry {
  if (stampOf(value) === stamp) return value
  const { [STAMPS]: _old, ...bare } = value
  return stamp ? { ...bare, [STAMPS]: stamp } : bare
}

/**
 * Eine Eingabe am ganzen Datensatz. Unverändertes behält die Kennung, die es hatte. Ein neuer braucht keine, ihn kennt noch
 * niemand; `returned`: Er war gelöscht und ist wieder da.
 */
const enterWhole = (area: RecordArea, was: Entry | undefined, is: Entry, returned: () => boolean, id: () => string): Entry =>
  was || returned() ? withStamp(is, entered(area, '', was, is, was && stampOf(was), id)) : is

/** Beide Seiten tragen denselben Wert: beide Einträge gelten. */
export function joinStamps(a: string | undefined, b: string | undefined): string | undefined {
  const join = (x: string, y: string) => [...new Set([...x.split('+'), ...y.split('+')])].filter(Boolean).sort().join('+')
  const [mine, theirs] = [halves(a), halves(b)]
  return stampFrom(join(mine[0], theirs[0]), join(mine[1], theirs[1]))
}

/** Ein ganzer Datensatz ohne die Hälfte der Kennung, die hier bleibt, und das Gegenstück dazu. */
export const dropKept = <T extends object>(value: T): T => withStamp(value as Entry, openHalf(stampOf(value as Entry))) as T
export const restoreKept = <T extends object>(value: T, from: T): T => withStamp(value as Entry, withKept(stampOf(value as Entry), stampOf(from as Entry))) as T

/** Dasselbe für einen Plan, dessen Erledigungen je eine Kennung tragen. */
export function dropKeptFields<T extends object>(area: FieldArea, value: T): T {
  if (!(STAMPS in value)) return value
  return withStamps(area, value as Entry, new Map([...stampsOf(area, value as Entry)].flatMap(([key, stamp]) => (openHalf(stamp) ? [[key, openHalf(stamp)!] as const] : [])))) as T
}
export function restoreKeptFields<T extends object>(area: FieldArea, value: T, from: T): T {
  if (!(STAMPS in from)) return value
  const stamps = stampsOf(area, value as Entry)
  const there = stampsOf(area, from as Entry)
  for (const key of fieldsOf(area, value as Entry).keys()) {
    const stamp = withKept(stamps.get(key), there.get(key))
    if (stamp) stamps.set(key, stamp)
  }
  return withStamps(area, value as Entry, stamps) as T
}

/** Ohne die Kennungen dieser Felder: Was nicht reisen darf, verrät auch nicht, dass es da ist. */
export function dropStamps<T extends object>(area: FieldArea, value: T, from: T, keys: readonly string[]): T {
  if (!(STAMPS in from)) return value
  const kept = stampsOf(area, from as Entry)
  for (const key of keys) kept.delete(key)
  return withStamps(area, value as Entry, kept) as T
}

/** Gegenstück: `value` ist `bare` samt den Werten aus `from`, die `bare` nicht trägt. Diese Felder bekommen ihre Kennungen von dort. */
export function keepStamps<T extends object>(area: FieldArea, value: T, bare: T, from: T, keys: readonly string[]): T {
  if (!(STAMPS in from) && !(STAMPS in bare)) return value
  const shown = fieldsOf(area, bare as Entry)
  const own = stampsOf(area, bare as Entry, shown)
  const theirs = stampsOf(area, from as Entry)
  for (const key of keys) {
    const id = theirs.get(key)
    if (id && !shown.has(key) && !own.has(key)) own.set(key, id)
  }
  return withStamps(area, value as Entry, own) as T
}

/** Eine Handlung, eine Kennung. Kurz: Sie muss nur unter den Einträgen desselben Felds eindeutig sein. */
export function stampId(newId: () => string): () => string {
  let made: string | undefined
  return () => (made ??= newId().slice(-8))
}

/** Eine Eingabe: Was sich zwischen `was` und `is` unterscheidet, bekommt die neue Kennung. Es gelten immer die Kennungen von `was`. */
export function enterFields(area: FieldArea, was: Entry | undefined, is: Entry, id: () => string): Entry {
  const then = was ? fieldsOf(area, was) : new Map<string, unknown>()
  const now = fieldsOf(area, is)
  const changed = [...new Set([...then.keys(), ...now.keys()])].filter((key) => hashOf(then.get(key)) !== hashOf(now.get(key)))
  if (changed.length === 0 && is[STAMPS] === was?.[STAMPS]) return is
  const stamps = was ? stampsOf(area, was, then) : new Map<string, string>()
  for (const key of changed) {
    const stamp = entered(area, key, then.get(key), now.get(key), stamps.get(key), id)
    if (stamp) stamps.set(key, stamp)
  }
  return withStamps(area, is, stamps)
}

/**
 * Eine Antwort «meine Fassung» ist selbst ein Eintrag: Trüge sie die alte Kennung, sähe sie für ein drittes Gerät, das
 * dazwischen nichts mitbekam, aus wie «nichts geändert» (Startwert 970043). `fields` leer: der ganze Datensatz.
 */
export function restamp(area: RecordArea, value: Entry, fields: readonly string[], id: string): Entry {
  if (!isFieldArea(area)) return withStamp(value, withKept(id, stampOf(value)))
  const stamps = stampsOf(area, value)
  for (const key of fields.length > 0 ? fields : fieldsOf(area, value).keys()) stamps.set(key, withKept(id, stamps.get(key))!)
  return withStamps(area, value, stamps)
}

/**
 * Jede Änderung an den Feldern des Dokuments bekommt ihre Kennung: zentral, wie Löschmarken und Listen, damit es keine
 * Handlung vergessen kann. Ein neuer Athlet behält, was er mitbringt.
 */
export function stampEntries(before: StoredData, after: StoredData, newId: () => string): StoredData {
  if (before.athletes === after.athletes) return after
  const known = new Map(before.athletes.map((a) => [a.id, a]))
  const id = stampId(newId)
  let touched = false
  const athletes = after.athletes.map((athlete): StoredAthlete => {
    const old = known.get(athlete.id)
    if (!old || old === athlete) return athlete
    let next = enterFields('athlete', old as unknown as Entry, athlete as unknown as Entry, id) as unknown as StoredAthlete
    if (old.profile !== athlete.profile) {
      const profile = enterFields('profile', old.profile as unknown as Entry, athlete.profile as unknown as Entry, id) as unknown as StoredAthlete['profile']
      if (profile !== next.profile) next = { ...next, profile }
    }
    for (const area of [...STAMPED, ...WHOLE]) {
      if (old[area] === athlete[area]) continue
      const was = entriesOf(old, area)
      let any = false
      const list = [...entriesOf(athlete, area)].map(([key, entry]) => {
        const stamped = was.get(key) === entry ? entry : isFieldArea(area) ? enterFields(area, was.get(key), entry, id) : enterWhole(area, was.get(key), entry, () => old.deletions.some((m) => m.gone && m.area === area && m.id === key), id)
        any ||= stamped !== entry
        return stamped
      })
      if (any) next = withList(next, area, list)
    }
    if (next === athlete) return athlete
    touched = true
    return next
  })
  return touched ? { ...after, athletes } : after
}
