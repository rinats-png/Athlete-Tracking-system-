import type { StoredAthlete } from '@/lib/store/localStore'

/**
 * Suche und Sportartfilter über die betreuten Personen (AP-12, AP-18).
 *
 * Rein und ohne Datenmodell: eine «Gruppe» ist hier, wer dieselbe Sportart im
 * Profil trägt. Wer zwei Sportarten betreibt, steht in beiden.
 */

/** Wert des Filters für Personen ohne Sportart. */
export const NO_SPORT = 'none'

type Filterable = Pick<StoredAthlete, 'id' | 'profile'>

/** Haupt- und weitere Sportarten einer Person, ohne Doppelte. */
export function sportsOf(athlete: Filterable): string[] {
  const all = [athlete.profile.disciplineId, ...(athlete.profile.additionalDisciplineIds ?? [])]
  return [...new Set(all.filter((id): id is string => !!id))]
}

/** Gross/klein und Akzente egal; andere Schriften bleiben erhalten. */
const fold = (text: string) => text.toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu, '')

export function matchesRoster(athlete: Filterable, name: string, query: string, sport: string): boolean {
  if (sport) {
    const own = sportsOf(athlete)
    if (sport === NO_SPORT ? own.length > 0 : !own.includes(sport)) return false
  }
  const words = fold(query).split(/\s+/).filter(Boolean)
  const haystack = fold(name)
  return words.every((word) => haystack.includes(word))
}

/** Die Sportart, die alle gemeinsam als Hauptsportart tragen, sonst `null`. */
export function commonDiscipline(athletes: Filterable[]): string | null {
  const ids = new Set(athletes.map((a) => a.profile.disciplineId ?? null))
  return ids.size === 1 ? [...ids][0] : null
}

/** Ob mindestens zwei verschiedene Hauptsportarten (auch «keine») vorkommen. */
export function hasMixedDisciplines(athletes: Filterable[]): boolean {
  return new Set(athletes.map((a) => a.profile.disciplineId ?? null)).size > 1
}
