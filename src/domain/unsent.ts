import type { StoredAthlete, StoredData } from '@/lib/store/localStore'
import { emptyAthlete } from '@/lib/store/schema'
import { isBlankPlaceholder } from '@/lib/store/placeholder'
import { DOC_AREAS, LOCAL_AREAS, SERIES_AREAS, entriesOf, fieldsOf, listOf, withList, type ListArea } from './syncRecords'
import { GONE, changedInDocument, isShared, type Conflict, type Shared } from './syncMerge'
import type { SeriesBase } from './syncSeries'

/**
 * Was dieses Gerät noch nicht übertragen hat — als Unterschied zum letzten
 * gemeinsamen Stand, nicht als eigene Liste: das stimmt auch nach einem Absturz.
 *
 * Rein: kein Speicher, kein Netz.
 */
export interface SharedState {
  documents: Record<string, { items: Record<string, Shared> }>
  series: Record<string, SeriesBase>
  conflicts: Conflict[]
}

/** Abweichende Datensätze eines Athleten als «Bereich/Kennung»; `null` = der Athlet war noch nie oben. */
export function unsentKeys(athlete: StoredAthlete, base: SharedState | null): string[] | null {
  const known = base?.documents[athlete.id]
  if (!known) return null
  const out = changedInDocument(athlete, known.items)
  const series = base!.series[athlete.id] ?? {}
  const open = new Set(base!.conflicts.filter((c) => c.athleteId === athlete.id).map((c) => `${c.area}/${c.id}`))
  for (const area of SERIES_AREAS) {
    for (const [id, entry] of entriesOf(athlete, area)) {
      const key = `${area}/${id}`
      const shared = series[key]?.[1]
      if (shared === undefined && area === 'diary' && fieldsOf('diary', entry).size === 0) continue
      if (!open.has(key) && !isShared(area, entry, shared)) out.push(key)
    }
  }
  for (const m of athlete.deletions) {
    const key = `${m.area}/${m.id}`
    if (m.gone && (series[key]?.[1] ?? GONE) !== GONE && !open.has(key)) out.push(key)
  }
  return out
}

/**
 * Nur das Ungesendete, bevor der Bestand dieses Gerät verlässt (Team
 * verlassen, entfernt oder beigetreten): neue und geänderte Einträge, die
 * eigene Fassung offener Konflikte und was nie hochgeht. Alles, was schon im
 * Konto liegt, bleibt draussen — es gehört dorthin und nicht auf dieses Gerät.
 */
export function unsentOnly(store: StoredData, base: SharedState | null): { data: StoredData; count: number } | null {
  let count = 0
  const athletes: StoredAthlete[] = []
  for (const athlete of store.athletes) {
    if (isBlankPlaceholder(athlete)) continue
    const keys = unsentKeys(athlete, base)
    if (!keys) {
      athletes.push(athlete)
      count += 1 + [...DOC_AREAS, ...SERIES_AREAS, ...LOCAL_AREAS].reduce((n, area) => n + listOf(athlete, area).length, 0)
      continue
    }
    const wanted = new Set([...keys, ...base!.conflicts.filter((c) => c.athleteId === athlete.id).map((c) => `${c.area}/${c.id}`)])
    const own = wanted.has('athlete/') || wanted.has('profile/')
    let rest: StoredAthlete = {
      ...emptyAthlete(athlete.id),
      name: athlete.name,
      isSelf: athlete.isSelf,
      createdAt: athlete.createdAt,
      ...(wanted.has('profile/') ? { profile: athlete.profile } : {}),
      ...(wanted.has('athlete/') ? { notes: athlete.notes, cockpit: athlete.cockpit, nutrition: athlete.nutrition, coachMaxAge: athlete.coachMaxAge, diaryFields: athlete.diaryFields, archived: athlete.archived } : {}),
    }
    let found = own ? 1 : 0
    const take = (area: ListArea, all: boolean) => {
      const list = [...entriesOf(athlete, area)].filter(([id]) => all || wanted.has(`${area}/${id}`)).map(([, e]) => e)
      if (list.length > 0) rest = withList(rest, area, list)
      found += list.length
    }
    for (const area of [...DOC_AREAS, ...SERIES_AREAS]) take(area, false)
    for (const area of LOCAL_AREAS) take(area, true)
    if (found === 0) continue
    athletes.push(rest)
    count += found
  }
  return athletes.length > 0 ? { data: { ...store, athletes, testDays: [], deletions: [], activeAthleteId: athletes[0].id }, count } : null
}
