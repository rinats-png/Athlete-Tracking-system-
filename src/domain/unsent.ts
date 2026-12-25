import type { StoredAthlete, StoredData } from '@/lib/store/localStore'
import { emptyAthlete, emptyData } from '@/lib/store/schema'
import { isBlankPlaceholder } from '@/lib/store/placeholder'
import { DOC_AREAS, LIST_AREAS, LOCAL_AREAS, SERIES_AREAS, entriesOf, fieldsOf, hashOf, idOf, listOf, signatureOf, valueOf, withList, type Entry, type ListArea } from './syncRecords'
import { GONE, changedInDocument, isShared, sharedDocument, sharedOf, type Conflict, type Shared } from './syncMerge'
import type { SeriesBase } from './syncSeries'
import { sentDays, unsentDays } from './syncDays'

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
  // Das Tagebuch vergleicht je Tag die Listen, nicht je Zeile den Inhalt.
  out.push(...unsentDays(athlete, series).filter((key) => !open.has(key)))
  for (const area of SERIES_AREAS) {
    if (area === 'diary') continue
    for (const [id, entry] of entriesOf(athlete, area)) {
      const key = `${area}/${id}`
      if (!open.has(key) && !isShared(area, entry, series[key]?.[1])) out.push(key)
    }
  }
  for (const m of athlete.deletions) {
    if (m.area === 'diary') continue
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
  const series: SeriesBase = Object.assign(sentDays(sent), Object.fromEntries(SERIES_AREAS.flatMap((area) => [...entriesOf(sent, area)].map(([id, e]) => [`${area}/${id}`, [0, sharedOf(area, e)] as [number, Shared]]))))
  return unsentOnly({ ...store, athletes: [athlete], testDays: [] }, { documents: { [athlete.id]: { items: sharedDocument(sent) } }, series: { [athlete.id]: series }, conflicts: [] })
}

/**
 * Was EINE Handlung eingetragen hat, wenn dieser Bestand sie nicht annimmt
 * (er gehört einem anderen Konto): nur das Neue, sonst nichts aus dem Bestand.
 * Von einem schon vorhandenen Tag (Tagebuch, Körperwerte) nur die geänderten
 * Felder. Andere vorhandene Einträge, die jemand geändert hat, nur mit `own` —
 * sonst läge eine fremde Einheit in der Sicherung eines anderen Kontos.
 * `null`: nichts eingetragen (gelöscht, umgestellt, Profil geändert).
 */
export function entered(before: StoredData, after: StoredData, own: boolean): StoredData | null {
  const known = new Map(before.athletes.map((a) => [a.id, a]))
  const athletes: StoredAthlete[] = []
  for (const athlete of after.athletes) {
    const old = known.get(athlete.id)
    if (old === athlete) continue
    let rest: StoredAthlete = old ? { ...emptyAthlete(athlete.id), name: athlete.name, isSelf: athlete.isSelf, createdAt: athlete.createdAt } : athlete
    let found = old || !athlete.name ? 0 : 1
    for (const area of LIST_AREAS) {
      const had = old ? entriesOf(old, area) : new Map<string, Entry>()
      const list: Entry[] = []
      for (const [id, entry] of entriesOf(athlete, area)) {
        const was = had.get(id)
        if (was && hashOf(was) === hashOf(entry)) continue
        if (!was || (own && !byDay(area))) list.push(entry)
        else if (byDay(area)) {
          const past = fieldsOf(area, was)
          list.push(valueOf(area, new Map([...fieldsOf(area, entry)].filter(([k, v]) => hashOf(v) !== hashOf(past.get(k)))), entry))
        }
      }
      rest = withList(rest, area, list)
      found += list.length
    }
    if (found > 0) athletes.push(rest)
  }
  const days = new Map(before.testDays.map((d) => [d.id, hashOf(d)]))
  const testDays = after.testDays.filter((d) => days.get(d.id) !== hashOf(d) && (own || !days.has(d.id)))
  if (athletes.length === 0 && testDays.length === 0) return null
  if (athletes.length === 0) athletes.push(emptyAthlete())
  return { ...emptyData(), role: after.role, testDays, athletes, activeAthleteId: athletes[0].id }
}

const byDay = (area: ListArea): area is 'diary' | 'biometrics' => area === 'diary' || area === 'biometrics'

/** Weitere Eingaben zu den schon gesicherten: derselbe Eintrag in neuer Fassung, derselbe Tag zusammengeführt, dieselbe Eingabe noch einmal nur einmal. */
export function withEntered(kept: StoredData, more: StoredData): StoredData {
  const athletes = kept.athletes.filter((a) => !isBlankPlaceholder(a) || more.athletes.some((b) => b.id === a.id))
  for (const athlete of more.athletes) {
    const at = athletes.findIndex((a) => a.id === athlete.id)
    if (at < 0) {
      if (athletes.length === 0 || !isBlankPlaceholder(athlete)) athletes.push(athlete)
      continue
    }
    for (const area of LIST_AREAS) {
      const list = [...listOf(athletes[at], area)]
      for (const entry of listOf(athlete, area)) {
        const same = list.findIndex((e) => (area === 'diary' ? e.day === entry.day : idOf(area, e) === idOf(area, entry)) || signatureOf(e) === signatureOf(entry))
        if (same < 0) list.push(entry)
        else list[same] = byDay(area) ? valueOf(area, new Map([...fieldsOf(area, list[same]), ...fieldsOf(area, entry)]), list[same]) : entry
      }
      athletes[at] = withList(athletes[at], area, list)
    }
    // Name, Notiz, Profil: Angabe für Angabe die neuere. Was `more` nicht führt, steht dort als Leerwert und zählt nicht.
    const blank = emptyAthlete(athlete.id)
    const newer = (area: 'athlete' | 'profile', of: (a: StoredAthlete) => Entry): Entry => {
      const empty = fieldsOf(area, of(blank))
      return valueOf(area, new Map([...fieldsOf(area, of(athletes[at])), ...[...fieldsOf(area, of(athlete))].filter(([k, v]) => hashOf(v) !== hashOf(empty.get(k)))]), of(athletes[at]))
    }
    athletes[at] = { ...athletes[at], ...newer('athlete', (a) => a as unknown as Entry), profile: newer('profile', (a) => a.profile as unknown as Entry) } as StoredAthlete
  }
  const testDays = [...kept.testDays.filter((d) => !more.testDays.some((m) => m.id === d.id)), ...more.testDays]
  return { ...kept, athletes, testDays, activeAthleteId: athletes[0].id }
}

/** Einträge eines Bestands, für die Anzeige einer Sicherung. */
export const entriesIn = (data: StoredData): number =>
  data.testDays.length + data.athletes.reduce((n, a) => n + LIST_AREAS.reduce((m, area) => m + listOf(a, area).length, 0), 0)
