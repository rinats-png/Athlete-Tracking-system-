import type { StoredAthlete, StoredData } from '@/lib/store/localStore'
import { LIST_AREAS, idOf, listOf, withList, type DeletionMark } from '@/domain/syncRecords'

const idsGone = (marks: DeletionMark[], area: string): Set<string> => new Set(marks.filter((m) => m.gone && String(m.area) === area).map((m) => m.id))

/** Eine Zeile je geltender Löschung: Ändert sie sich, ist etwas dazugekommen. */
export const goneKey = (data: StoredData): string =>
  [data.deletions, ...data.athletes.map((a) => a.deletions)].map((marks) => marks.filter((m) => m.gone).map((m) => `${m.area}/${m.id}`).join()).join('|')

/**
 * Eine ältere Abschrift desselben Bestands ohne das, was in `now` gelöscht ist.
 * `copy` selbst: nichts davon steht darin; `null`: danach bliebe niemand übrig.
 *
 * Nur nach Kennung, nie nach der Uhr: Steht der Eintrag in `now` wieder da,
 * bleibt er. Die Abschrift kann aus jeder Fassung stammen; was sie nicht führt, fehlt.
 */
export function withoutGone(copy: StoredData, now: StoredData): StoredData | null {
  if (!Array.isArray(copy.athletes)) return copy
  const here = new Map(now.athletes.map((a) => [a.id, a]))
  const people = idsGone(now.deletions, 'person')
  const days = idsGone(now.deletions, 'testDays')
  const daysHere = new Set(now.testDays.map((d) => d.id))
  const staying = copy.athletes.filter((a) => here.has(a.id) || !people.has(a.id))
  if (staying.length === 0 && copy.athletes.length > 0) return null
  const athletes = staying.map((old) => {
    const mine = here.get(old.id)
    if (!mine || mine.deletions.every((m) => !m.gone)) return old
    return LIST_AREAS.reduce((a: StoredAthlete, area) => {
      const gone = idsGone(mine.deletions, area)
      if (gone.size === 0 || !a.health || !Array.isArray(listOf(a, area))) return a
      const present = new Set(listOf(mine, area).map((e) => idOf(area, e)))
      const kept = listOf(a, area).filter((e) => present.has(idOf(area, e)) || !gone.has(idOf(area, e)))
      return kept.length < listOf(a, area).length ? withList(a, area, kept) : a
    }, old)
  })
  const testDays = Array.isArray(copy.testDays) ? copy.testDays.filter((d) => daysHere.has(d.id) || !days.has(d.id)) : copy.testDays
  if (athletes.length === copy.athletes.length && athletes.every((a, i) => a === copy.athletes[i]) && testDays?.length === copy.testDays?.length) return copy
  return { ...copy, athletes, testDays, activeAthleteId: athletes.some((a) => a.id === copy.activeAthleteId) ? copy.activeAthleteId : athletes[0].id }
}
