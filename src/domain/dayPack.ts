import type { StoredData } from '@/lib/store/localStore'
import { dayFields, type DayField, type DayLists } from './syncDay'
import { hashOf, type Entry } from './syncRecords'

/**
 * Die Listen der Tagesregel im Gerätespeicher, kurz geschrieben.
 *
 * An fast jedem Tag stehen in den Listen genau die Werte, die der Tagebucheintrag ohnehin zeigt, alle unter derselben
 * Kennung. Ausgeschrieben kostet das mehr als das Doppelte des Tagebuchs, und bei zwölf Personen mit einem Jahr wäre der
 * Gerätespeicher voll. Kurz steht unter dem leeren Schlüssel nur diese Kennung: Sie gilt für jedes Feld des Eintrags,
 * das daneben nicht ausgeschrieben ist.
 *
 * Nur im Gerätespeicher. Im Programm, im Konto, in Sicherungen und Dateien stehen die Listen ausgeschrieben.
 */
const REST = ''
type Packed = Record<string, unknown>

/** Zu jedem Verzeichnis das Kurze, solange der Eintrag derselbe ist: Gespeichert wird bei jeder Eingabe. */
const packed = new WeakMap<object, { entry: unknown; out: Packed }>()

function packDay(lists: DayLists, entry: Entry): Packed {
  const known = packed.get(lists)
  if (known?.entry === entry) return known.out
  let out: Packed = lists
  const shown = dayFields(entry)
  const plain = (key: string, f: DayField) => f.live.length === 1 && f.over.length === 0 && !f.live[0].fresh && shown.has(key) && hashOf(shown.get(key)) === hashOf(f.live[0].v)
  // Was gezeigt wird und in keiner Liste steht, gälte beim Lesen als eingetragen: Dann bleibt der Tag ausgeschrieben.
  if (!(REST in lists) && [...shown.keys()].every((key) => lists[key])) {
    const id = Object.entries(lists).find(([key, f]) => plain(key, f))?.[1].live[0].id
    if (id !== undefined) out = { [REST]: id, ...Object.fromEntries(Object.entries(lists).filter(([key, f]) => !(plain(key, f) && f.live[0].id === id))) }
  }
  packed.set(lists, { entry, out })
  return out
}

/** Der Tag und sein einziger Eintrag; bei mehreren Einträgen desselben Tages `null`. */
function byDay(diary: unknown): Map<string, Entry | null> {
  const out = new Map<string, Entry | null>()
  for (const e of Array.isArray(diary) ? (diary as (Entry | null)[]) : []) if (e && typeof e === 'object') out.set(String(e.day), out.has(String(e.day)) ? null : e)
  return out
}

export function packAthletes(athletes: unknown): unknown {
  if (!Array.isArray(athletes)) return athletes
  return (athletes as StoredData['athletes']).map((a) => {
    if (!a?.tage || Object.keys(a.tage).length === 0) return a
    const entries = byDay(a.diary)
    return { ...a, tage: Object.fromEntries(Object.entries(a.tage).map(([day, lists]) => [day, lists && entries.get(day) ? packDay(lists, entries.get(day)!) : lists])) }
  })
}

/** Aus dem Speicher kommt auch Kaputtes; das prüft danach das Schema. */
const isLists = (d: unknown): d is Packed => d != null && typeof d === 'object'

/** Gegenstück; Ausgeschriebenes bleibt, wie es ist. Fehlt der Eintrag eines kurzen Tages, fehlt auch der Tag. */
export function unpackAthletes(athletes: unknown): unknown {
  if (!Array.isArray(athletes)) return athletes
  return (athletes as ({ tage?: Record<string, Packed> | null; diary?: unknown } | null)[]).map((a) => {
    const tage = a?.tage
    if (!tage || typeof tage !== 'object' || !Object.values(tage).some((d) => isLists(d) && REST in d)) return a
    const entries = byDay(a.diary)
    return {
      ...a,
      tage: Object.fromEntries(
        Object.entries(tage).flatMap(([day, lists]) => {
          if (!isLists(lists) || !(REST in lists)) return [[day, lists]]
          const { [REST]: id, ...rest } = lists
          const entry = entries.get(day)
          if (!entry) return []
          return [[day, { ...rest, ...Object.fromEntries([...dayFields(entry)].filter(([key]) => !(key in rest)).map(([key, v]) => [key, { live: [{ id, v }], over: [] }])) }]]
        }),
      ),
    }
  })
}
