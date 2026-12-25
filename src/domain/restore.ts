import type { StoredAthlete, StoredData } from '@/lib/store/localStore'
import { isBlankPlaceholder } from '@/lib/store/placeholder'
import { birthsOf, sameHere, samePerson } from './birth'
import { withdrawnLists } from './healthConsent'
import { LIST_AREAS, entriesOf, fieldsOf, hashOf, isFieldArea, listOf, markKey, twinKey, valueOf, type Entry, type FieldArea } from './syncRecords'
import { KEPT, isEmpty, type RestoreArea, type RestoreItem, type RestorePlan } from '@/domain/restoreApply'

export * from '@/domain/restoreApply'

/**
 * Eine Sicherung zurückspielen — ergänzend, mit Vorschau, rücknehmbar.
 *
 * Verglichen wird Eintrag für Eintrag. Nichts, was nur im jetzigen Bestand
 * steht, verschwindet; Gelöschtes und Geändertes kommt nur zurück, wenn es
 * jemand ausdrücklich auswählt. Tage, Körperwerte, Profil und Pläne werden
 * dabei ergänzt: später Dazugekommenes bleibt, von der Sicherung kommen ihre
 * Angaben. Einwilligungen kommen für vorhandene Athleten nie aus einer Datei,
 * und zu einer widerrufenen Gesundheitskategorie bietet sie nichts an. Kommt ein
 * ganzer Athlet zurück, sind seine Einwilligungen unklar, bis das Gerät sie
 * wiedererkennt oder der Mensch antwortet: die Datei kann älter sein als ein Widerruf.
 *
 * Die Löschmarken führt der Speicher nach (`markDeletions`): was hier wieder
 * auftaucht, gilt damit auch für andere Geräte als ausdrücklich zurückgeholt.
 *
 * Rein: kein Speicher, kein Netz.
 */

export const restoreKey = (athleteId: string, area: RestoreArea, id: string): string => `${athleteId}/${area}/${id}`
const TWINS = new Set<string>(['results', 'observations', 'workouts'])

/** Die Sicherung ergänzt den jetzigen Eintrag: ihre Angaben gelten, alles Übrige bleibt. */
function combined(area: RestoreArea, mine: Entry, backup: Entry): Entry {
  if (area === 'person' || area === 'testDays' || !isFieldArea(area)) return backup
  const fields = fieldsOf(area, mine)
  const kept = area === 'profile' || area === 'athlete' ? KEPT[area] : null
  let differs = false
  for (const [key, value] of fieldsOf(area as FieldArea, backup)) {
    if (kept?.has(key) || (fields.has(key) && hashOf(fields.get(key)) === hashOf(value))) continue
    fields.set(key, value)
    differs = true
  }
  return differs ? { ...valueOf(area, fields, mine), ...(area === 'diary' || area === 'biometrics' || area === 'trainingBlocks' ? { id: mine.id } : {}) } : mine
}

/**
 * Kennungen werden neu vergeben, Personenkennungen nie: Wo beide eine tragen, entscheidet sie. Wer hier unter einer anderen
 * Kennung steht, wird mit sich selbst verglichen; steht unter seiner jemand anderes, kommt er als eigene Person dazu.
 * Ein zweites Mal angewandt ändert sich nichts.
 * `sameStore`: zwei Stände desselben Bestands, etwa aus zwei Fenstern. Dort hat niemand den Platz getauscht.
 */
export function byPerson(current: StoredData, backup: StoredData, sameStore = false): StoredData {
  const here = new Map(current.athletes.filter((a) => !isEmpty(a)).map((a) => [a.id, a]))
  const placeOf = new Map([...here.values()].flatMap((a) => (a.uid ? [[a.uid, a.id] as const] : [])))
  const places = new Map<string, string>()
  const taken = new Set<string>()
  const settle = (id: string, place: string) => {
    places.set(id, place)
    taken.add(place)
  }
  // Zuerst alle, die hier schon stehen: Sie können ihre Plätze untereinander getauscht haben.
  for (const { id, uid } of backup.athletes) {
    const place = uid ? placeOf.get(uid) : undefined
    if (place !== undefined && !taken.has(place)) settle(id, place)
  }
  // Dann die übrigen: am eigenen Platz, ausser er ist eben vergeben worden oder dort steht hier belegt jemand anderes. Sie kommen als
  // eigene Person dazu, auch ohne Personenkennung: Eine Person zu viel sieht man, vermischte Einheiten nicht.
  const own = new Set(backup.athletes.map((a) => a.id))
  // Trägt eine Seite keine Personenkennung, zählt der Zweifel: Er heisst anders, und auch der Anlagezeitpunkt belegt nicht, dass er es ist
  // (keiner gemeinsam, oder mehrfach vergeben). Heisst er gleich, bleibt es der Regelfall. Der Name trennt nur, verbunden wird nach ihm nie.
  const everyone = [...here.values(), ...backup.athletes]
  const other = (there: StoredAthlete, a: StoredAthlete): boolean =>
    there.uid && a.uid ? there.uid !== a.uid
      : !sameStore && there.name.trim() !== a.name.trim() && (!sameHere(there, a) || everyone.some((x) => x.id !== a.id && samePerson(x, birthsOf(a))))
  for (const a of backup.athletes) {
    if (places.has(a.id)) continue
    const there = here.get(a.id)
    if (!taken.has(a.id) && !(there && other(there, a))) {
      settle(a.id, a.id)
      continue
    }
    // Frei, oder aus derselben Datei schon einmal dorthin gekommen.
    const free = (place: string) => !taken.has(place) && !own.has(place) && (!here.has(place) || sameHere(here.get(place)!, a))
    let place = a.uid ?? `${a.id.slice(0, 60)}~datei`
    for (let n = 2; !free(place); n++) place = `${a.id.slice(0, 60)}~datei${n}`
    settle(a.id, place)
  }
  const renamed = new Map([...places].filter(([id, place]) => id !== place))
  return renamedIn(backup, renamed, (id) => here.has(id))
}

export function planRestore(
  current: StoredData,
  file: StoredData,
  options: {
    /** Zeitpunkt der Sicherung; `null` bei alten Dateien ohne Angabe. */
    createdAt: string | null
    /** Offene Entscheidungen des Abgleichs, als {@link restoreKey}. */
    open?: ReadonlySet<string>
    /** Gelöschte Athleten, deren Löschung noch nicht beim Konto ist. */
    deletedAthletes?: ReadonlySet<string>
    /** Zwei Stände desselben Bestands ({@link byPerson}). */
    sameStore?: boolean
  },
): RestorePlan {
  const backup = byPerson(current, file, options.sameStore)
  const items: RestoreItem[] = []
  const known = new Map(current.athletes.filter((a) => !isBlankPlaceholder(a)).map((a) => [a.id, a]))
  const goneTop = new Set(current.deletions.filter((m) => m.gone).map(markKey))

  const compare = (athleteId: string, area: RestoreArea, id: string, mine: Entry | undefined, theirs: Entry, gone: boolean) => {
    const key = restoreKey(athleteId, area, id)
    if (!mine) {
      items.push({ key, athleteId, area, id, state: gone ? 'deleted' : 'new', mine, backup: theirs, result: theirs })
      return
    }
    const result = combined(area, mine, theirs)
    const touched = [mine.updatedAt, mine.createdAt].some((v) => typeof v === 'string' && options.createdAt != null && v > options.createdAt)
    const state = result === mine || hashOf(result) === hashOf(mine) ? 'same' : options.open?.has(key) || touched ? 'conflict' : 'changed'
    items.push({ key, athleteId, area, id, state, mine, backup: theirs, result })
  }

  for (const theirs of backup.athletes) {
    if (isEmpty(theirs)) continue
    // Trägt die Sicherung nur ein Profil, ersetzt sie kein ausgefülltes: verglichen wird Angabe für Angabe.
    const here = current.athletes.find((a) => a.id === theirs.id)
    const mine = known.get(theirs.id) ?? (isBlankPlaceholder(theirs) && here && !isEmpty(here) ? here : undefined)
    if (!mine) {
      const gone = goneTop.has(`person/${theirs.id}`) || options.deletedAthletes?.has(theirs.id) === true
      compare(theirs.id, 'person', theirs.id, undefined, theirs as unknown as Entry, gone)
      continue
    }
    const gone = new Set(mine.deletions.filter((m) => m.gone).map(markKey))
    compare(mine.id, 'profile', '', mine.profile as unknown as Entry, theirs.profile as unknown as Entry, false)
    compare(mine.id, 'athlete', '', mine as unknown as Entry, theirs as unknown as Entry, false)
    const closed = withdrawnLists(mine.health)
    for (const area of LIST_AREAS) {
      if (closed.has(area)) continue
      const own = entriesOf(mine, area)
      const days = area === 'diary' ? new Map([...own.values()].map((e) => [e.day, e])) : null
      const twins = TWINS.has(area) ? new Map([...own.values()].map((e) => [twinKey(e), e])) : null
      for (const [id, entry] of entriesOf(theirs, area)) {
        const same = own.get(id) ?? days?.get(entry.day)
        const twin = same ? undefined : twins?.get(twinKey(entry))
        if (twin) items.push({ key: restoreKey(mine.id, area, id), athleteId: mine.id, area, id, state: 'same', mine: twin, backup: entry, result: twin })
        else compare(mine.id, area, same ? String(area === 'biometrics' ? same.measuredOn : same.id) : id, same, entry, gone.has(`${area}/${id}`))
      }
    }
  }
  for (const day of backup.testDays) {
    compare('', 'testDays', day.id, current.testDays.find((d) => d.id === day.id) as unknown as Entry | undefined, day as unknown as Entry, goneTop.has(`testDays/${day.id}`))
  }
  return { items, fresh: known.size === 0 && current.testDays.length === 0 }
}

/**
 * Eine Sicherung aus einem ANDEREN Konto: jeder Bestand beginnt mit derselben
 * Kennung. Steht hier schon eine andere Person darunter, kommt die aus der
 * Datei als eigene dazu, statt in sie hineinzufliessen. Ein ausgefülltes
 * Profil genügt: auch das ist schon ein Mensch.
 */
export function separatePersons(current: StoredData, backup: StoredData, newId: () => string): StoredData {
  const here = new Map(current.athletes.filter((a) => !isEmpty(a)).map((a) => [a.id, a]))
  const renamed = new Map(backup.athletes.filter((a) => !sameHere(a, here.get(a.id) ?? a)).map((a) => [a.id, newId()]))
  return renamedIn(backup, renamed)
}

/** `known`: Unter der neuen Kennung steht sie hier schon; dann bleibt auch, ob sie der Inhaber selbst ist. */
function renamedIn(backup: StoredData, renamed: ReadonlyMap<string, string>, known: (id: string) => boolean = () => false): StoredData {
  if (renamed.size === 0) return backup
  const of = (id: string) => renamed.get(id) ?? id
  return {
    ...backup,
    activeAthleteId: of(backup.activeAthleteId),
    athletes: backup.athletes.map((a) => ({ ...a, id: of(a.id), isSelf: renamed.has(a.id) && !known(of(a.id)) ? false : a.isSelf })),
    testDays: backup.testDays.map((d) => ({ ...d, athleteIds: d.athleteIds.map(of), absentIds: d.absentIds.map(of), skipped: d.skipped.map((x) => ({ ...x, athleteId: of(x.athleteId) })) })),
  }
}

/** Vorgabe der Auswahl: nur, was hier fehlt und nie gelöscht wurde. */
export function defaultSelection(plan: RestorePlan): Set<string> {
  return new Set(plan.items.filter((i) => i.state === 'new').map((i) => i.key))
}

/** Zahl der Einträge eines Athleten, für die Vorschau «ganzer Athlet». */
export function entryCount(athlete: StoredAthlete): number {
  return LIST_AREAS.reduce((n, area) => n + listOf(athlete, area).length, 0)
}
