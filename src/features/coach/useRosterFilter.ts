import { useMemo, useState } from 'react'
import { matchesRoster, sportsOf } from '@/domain/rosterFilter'
import type { StoredAthlete } from '@/lib/store/localStore'

/** Erst darüber lohnt ein Suchfeld; kleine Gruppen sehen die Liste wie bisher. */
export const SEARCH_FROM = 10

export function useRosterFilter<T extends Pick<StoredAthlete, 'id' | 'profile'>>(athletes: T[], nameOf: (id: string) => string) {
  const [query, setQuery] = useState('')
  const [sport, setSport] = useState('')
  const sports = useMemo(() => [...new Set(athletes.flatMap(sportsOf))], [athletes])
  const hasNone = athletes.some((a) => sportsOf(a).length === 0)
  const showSearch = athletes.length > SEARCH_FROM
  const showSport = sports.length + (hasNone ? 1 : 0) > 1
  // Ein Filter, dessen Feld nicht mehr sichtbar ist, darf nichts verstecken.
  const q = showSearch ? query : ''
  const s = showSport ? sport : ''
  const filtered = q || s ? athletes.filter((a) => matchesRoster(a, nameOf(a.id), q, s)) : athletes
  return {
    query: q,
    setQuery,
    sport: s,
    setSport,
    sports,
    hasNone,
    showSearch,
    showSport,
    filtered,
    active: !!(q || s),
    total: athletes.length,
  }
}

export type RosterFilterState = ReturnType<typeof useRosterFilter>
