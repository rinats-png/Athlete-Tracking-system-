import type { StoredAthlete, StoredData } from '@/lib/store/localStore'
import { emptyAthlete } from '@/lib/store/schema'
import { isBlankPlaceholder } from '@/lib/store/placeholder'
import { DOC_AREAS, LOCAL_AREAS, SERIES_AREAS, entriesOf, fieldsOf, listOf, withList, type Entry, type ListArea } from './syncRecords'
import { GONE, changedInDocument, isShared, sharedDocument, sharedOf, type Conflict, type Shared } from './syncMerge'
import type { SeriesBase } from './syncSeries'

/** Was nie auf den Server geht und deshalb nur auf diesem Gerät steht. */
const LOCAL_ONLY: ReadonlySet<ListArea> = new Set(LOCAL_AREAS)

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

/** Seit `since` angelegt oder geändert. Ohne Angabe: nein. */
const newerThan = (entry: Entry, since: string | null): boolean =>
  since != null && [entry.updatedAt, entry.createdAt].some((v) => typeof v === 'string' && v > since)

/** Ohne gemeinsamen Stand: was nach dem letzten Abgleich entstand; `null` = der ganze Athlet. */
function keysSince(athlete: StoredAthlete, since: string | null): string[] | null {
  if (newerThan({ createdAt: athlete.createdAt }, since)) return null
  return [...DOC_AREAS, ...SERIES_AREAS].flatMap((area) => [...entriesOf(athlete, area)].filter(([, e]) => newerThan(e, since)).map(([id]) => `${area}/${id}`))
}

/**
 * Nur das Ungesendete, bevor der Bestand dieses Gerät verlässt (Team
 * verlassen, entfernt oder beigetreten): neue und geänderte Einträge, die
 * eigene Fassung offener Konflikte und was nie hochgeht — auch Testtage, die
 * auf keinem Server stehen. Alles, was schon im Konto liegt, bleibt draussen —
 * es gehört dorthin und nicht auf dieses Gerät.
 *
 * FEHLT DER GEMEINSAME STAND (Browser hat geräumt), wäre alles «ungesendet» —
 * und der ganze Bestand eines Teams bliebe bei jemandem, der es verlassen hat.
 * Dann zählt mit `lost`, was seit dem letzten Abgleich entstand; im Zweifel
 * gehört ein Eintrag dem Team.
 */
export function unsentOnly(store: StoredData, base: SharedState | null, lost?: { since: string | null }): { data: StoredData; count: number } | null {
  let count = store.testDays.length
  const athletes: StoredAthlete[] = []
  for (const athlete of store.athletes) {
    if (isBlankPlaceholder(athlete)) continue
    const keys = !base && lost ? keysSince(athlete, lost.since) : unsentKeys(athlete, base)
    if (!keys) {
      athletes.push(athlete)
      count += 1 + [...DOC_AREAS, ...SERIES_AREAS, ...LOCAL_AREAS].reduce((n, area) => n + listOf(athlete, area).length, 0)
      continue
    }
    const wanted = new Set([...keys, ...(base?.conflicts ?? []).filter((c) => c.athleteId === athlete.id).map((c) => `${c.area}/${c.id}`)])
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
    for (const area of [...DOC_AREAS, ...SERIES_AREAS, ...LOCAL_AREAS]) {
      const list = [...entriesOf(athlete, area)].filter(([id]) => LOCAL_ONLY.has(area) || wanted.has(`${area}/${id}`)).map(([, e]) => e)
      if (list.length > 0) rest = withList(rest, area, list)
      found += list.length
    }
    if (found === 0) continue
    athletes.push(rest)
    count += found
  }
  if (count === 0) return null
  // Nur Testtage: ein Bestand ohne Athleten ist nicht darstellbar.
  if (athletes.length === 0) athletes.push(emptyAthlete())
  return { data: { ...store, athletes, deletions: [], activeAthleteId: athletes[0].id }, count }
}

/**
 * Was an einem Athleten nur auf diesem Gerät steht, obwohl alles Sendbare oben
 * ist: Angaben, die ohne Einwilligung zurückbleiben, und was das Gerät nie
 * verlässt. `sent` ist der Athlet, wie er gesendet wurde. `null` = nichts.
 */
export function onlyHere(store: StoredData, athlete: StoredAthlete, sent: StoredAthlete): { data: StoredData; count: number } | null {
  const series: SeriesBase = Object.fromEntries(SERIES_AREAS.flatMap((area) => [...entriesOf(sent, area)].map(([id, e]) => [`${area}/${id}`, [0, sharedOf(area, e)] as [number, Shared]])))
  return unsentOnly({ ...store, athletes: [athlete], testDays: [] }, { documents: { [athlete.id]: { items: sharedDocument(sent) } }, series: { [athlete.id]: series }, conflicts: [] })
}
