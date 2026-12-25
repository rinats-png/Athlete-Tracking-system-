import type { StoredAthlete, StoredData } from '@/lib/store/localStore'
import { dayFields, enter, idsShowing, type DayLists } from './syncDay'
import { stampEntries } from './entryStamps'
import { hashOf, type Entry } from './syncRecords'

/**
 * Jede Änderung am Tagebuch in die Listen eintragen — zentral, wie die Löschmarken (`markDeletions`): Keine Handlung kann
 * es vergessen. Abgelöst wird, was eben noch dastand (T1); stand daneben ein zweiter Wert, den niemand sah, bleibt er stehen.
 *
 * Ein Bestand, der noch nicht mit dem Konto verglichen ist (`tage: null`), bekommt hier keine Listen: Sonst wüsste
 * niemand mehr, was davon schon dort stand. Wer neu dazukommt (Datei, Sicherung), beginnt ebenso: Welche Einträge das
 * Konto inzwischen kennt, weiss eine Datei nicht.
 *
 * Dieselbe Eingabe an Körperwerten, Profil, Athlet und Plänen bekommt hier ihre Kennung (`entryStamps.ts`).
 *
 * Eigene kleine Datei: Der Bestand braucht sie bei jeder Eingabe, der Vergleich (`syncDays.ts`) lädt erst mit dem Abgleich.
 *
 * Rein: kein Speicher, kein Netz. Neue Kennungen gibt der Aufrufer.
 */
export function trackDays(before: StoredData, after: StoredData, newId: () => string): StoredData {
  return stampEntries(before, trackLists(before, after, newId), newId)
}

function trackLists(before: StoredData, after: StoredData, newId: () => string): StoredData {
  const known = new Map(before.athletes.map((a) => [a.id, a]))
  let touched = false
  const athletes = after.athletes.map((athlete): StoredAthlete => {
    const old = known.get(athlete.id)
    if (old === athlete) return athlete
    if (!old) {
      const tage = athlete.diary.length > 0 ? null : {}
      if (athlete.tage === null ? tage === null : Object.keys(athlete.tage).length === 0 && tage !== null) return athlete
      touched = true
      return { ...athlete, tage }
    }
    if (old.diary === athlete.diary && athlete.tage === old.tage) return athlete
    // Es gelten immer die Listen dieses Geräts, nie die aus einer Datei (`restoreApply.ts`).
    if (old.tage === null) {
      if (athlete.tage === null) return athlete
      touched = true
      return { ...athlete, tage: null }
    }
    const was = new Map(old.diary.map((e) => [e.day, e as unknown as Entry]))
    const is = new Map(athlete.diary.map((e) => [e.day, e as unknown as Entry]))
    let { tage } = old
    for (const day of new Set([...was.keys(), ...is.keys()])) {
      const a = was.get(day)
      const b = is.get(day)
      if (a === b) continue
      // Ein Tag ohne Listen, den es schon gab: Den klärt der nächste Vergleich mit dem Konto.
      if (a && !tage[day]) continue
      const then = dayFields(a ?? {})
      const now = dayFields(b ?? {})
      const changed = new Set([...then.keys(), ...now.keys()].filter((key) => hashOf(then.get(key)) !== hashOf(now.get(key))))
      // Wer an einer Einheit etwas Gesundheitsnahes ändert, will die Einheit behalten: Gegen ein Löschen anderswo steht sie dann als geändert.
      for (const key of [...changed]) if (/^[gf]:/.test(key) && now.has(`s:${key.slice(2)}`)) changed.add(`s:${key.slice(2)}`)
      if (changed.size === 0) continue
      const id = newId()
      let lists: DayLists = tage[day] ?? {}
      for (const key of changed) lists = enter(lists, key, now.get(key) ?? null, idsShowing(lists[key], then.get(key)), id)
      const { [day]: _old, ...rest } = tage
      tage = Object.keys(lists).length > 0 ? { ...rest, [day]: lists } : rest
    }
    if (tage === athlete.tage) return athlete
    touched = true
    return { ...athlete, tage }
  })
  return touched ? { ...after, athletes } : after
}
