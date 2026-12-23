import type { StoredAthlete, StoredData } from '@/lib/store/localStore'
import { isBlankPlaceholder } from '@/lib/store/placeholder'
import { emptyAthlete } from '@/lib/store/schema'
import { fromFile, takenBack, withdrawnLists } from './healthConsent'
import { ATHLETE_FIELDS, LIST_AREAS, entriesOf, fieldsOf, hashOf, isFieldArea, listOf, markKey, twinKey, valueOf, withList, type Entry, type FieldArea, type ListArea } from './syncRecords'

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

export type RestoreState = 'new' | 'changed' | 'conflict' | 'deleted' | 'same'
export type RestoreArea = ListArea | 'profile' | 'athlete' | 'person' | 'testDays'

export interface RestoreItem {
  key: string
  athleteId: string
  area: RestoreArea
  id: string
  state: RestoreState
  /** Fassung im jetzigen Bestand. */
  mine: Entry | undefined
  /** Fassung in der Sicherung. */
  backup: Entry
  /** Was nach dem Zurückspielen dasteht. */
  result: Entry
}

export interface RestorePlan {
  items: RestoreItem[]
  /** Der jetzige Bestand ist leer: Rolle und Branding kommen mit. */
  fresh: boolean
}

export const restoreKey = (athleteId: string, area: RestoreArea, id: string): string => `${athleteId}/${area}/${id}`

/** Was nicht aus einer Datei über einen vorhandenen Athleten kommt. */
const KEPT: Record<'profile' | 'athlete', ReadonlySet<string>> = {
  profile: new Set(['onboardingCompletedAt', 'onboardingStep', 'locale']),
  athlete: new Set(['consent', 'isSelf']),
}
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

/** Ein Athlet ohne jede Angabe. Ein ausgefülltes Profil allein ist schon eine: es kommt aus der Sicherung zurück. */
function isEmpty(a: StoredAthlete): boolean {
  if (!isBlankPlaceholder(a)) return false
  const blank = fieldsOf('profile', emptyAthlete(a.id).profile as unknown as Entry)
  return [...fieldsOf('profile', a.profile as unknown as Entry)].every(([key, value]) => KEPT.profile.has(key) || hashOf(value) === hashOf(blank.get(key)))
}

export function planRestore(
  current: StoredData,
  backup: StoredData,
  options: {
    /** Zeitpunkt der Sicherung; `null` bei alten Dateien ohne Angabe. */
    createdAt: string | null
    /** Offene Entscheidungen des Abgleichs, als {@link restoreKey}. */
    open?: ReadonlySet<string>
    /** Gelöschte Athleten, deren Löschung noch nicht beim Konto ist. */
    deletedAthletes?: ReadonlySet<string>
  },
): RestorePlan {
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
  const here = new Map(current.athletes.filter((a) => !isEmpty(a)).map((a) => [a.id, a.createdAt]))
  const renamed = new Map(backup.athletes.filter((a) => here.has(a.id) && here.get(a.id) !== a.createdAt).map((a) => [a.id, newId()]))
  if (renamed.size === 0) return backup
  const of = (id: string) => renamed.get(id) ?? id
  return {
    ...backup,
    activeAthleteId: of(backup.activeAthleteId),
    athletes: backup.athletes.map((a) => ({ ...a, id: of(a.id), isSelf: renamed.has(a.id) ? false : a.isSelf })),
    testDays: backup.testDays.map((d) => ({ ...d, athleteIds: d.athleteIds.map(of), absentIds: d.absentIds.map(of), skipped: d.skipped.map((x) => ({ ...x, athleteId: of(x.athleteId) })) })),
  }
}

/** Vorgabe der Auswahl: nur, was hier fehlt und nie gelöscht wurde. */
export function defaultSelection(plan: RestorePlan): Set<string> {
  return new Set(plan.items.filter((i) => i.state === 'new').map((i) => i.key))
}

function valueAt(store: StoredData, item: Pick<RestoreItem, 'athleteId' | 'area' | 'id'>): Entry | undefined {
  if (item.area === 'testDays') return store.testDays.find((d) => d.id === item.id) as unknown as Entry | undefined
  const athlete = store.athletes.find((a) => a.id === item.athleteId)
  if (!athlete) return undefined
  if (item.area === 'person' || item.area === 'athlete') return athlete as unknown as Entry
  if (item.area === 'profile') return athlete.profile as unknown as Entry
  return entriesOf(athlete, item.area).get(item.id)
}

const athleteFields = (value: Entry): Entry => Object.fromEntries(ATHLETE_FIELDS.map((k) => [k, value[k]]))
/** Woran sich ändern lässt, ob ein Eintrag seit dem Zurückspielen angefasst wurde. */
const stampOf = (area: RestoreArea, value: Entry | undefined): string => {
  if (!value) return ''
  if (area === 'athlete') return hashOf(athleteFields(value))
  if (area !== 'person') return `=${hashOf(value)}`
  // Löschmarken und Nachweis schreibt auch der Abgleich fort.
  const { deletions: _d, audit: _a, insightState: _i, ...rest } = value
  return `=${hashOf(rest)}`
}

function setAll(store: StoredData, changes: { athleteId: string; area: RestoreArea; id: string; value: Entry | undefined }[]): StoredData {
  let { athletes, testDays } = store
  const lists = new Map<string, Map<string, Entry>>()
  for (const c of changes) {
    if (c.area === 'testDays') {
      const rest = testDays.filter((d) => d.id !== c.id)
      testDays = c.value ? [...rest, c.value as unknown as StoredData['testDays'][number]] : rest
      continue
    }
    const index = athletes.findIndex((a) => a.id === c.athleteId)
    if (c.area === 'person') {
      const person = c.value as unknown as StoredAthlete | undefined
      if (!person) athletes = athletes.filter((_, i) => i !== index)
      else athletes = index < 0 ? [...athletes, person] : athletes.map((a, i) => (i === index ? person : a))
      continue
    }
    if (index < 0) continue
    const athlete = athletes[index]
    let next = athlete
    if (c.area === 'profile') next = { ...athlete, profile: c.value as unknown as StoredAthlete['profile'] }
    else if (c.area === 'athlete') next = { ...athlete, ...(athleteFields(c.value!) as Partial<StoredAthlete>) }
    else {
      const key = `${c.athleteId}/${c.area}`
      const entries = lists.get(key) ?? entriesOf(athlete, c.area)
      lists.set(key, entries)
      if (c.value) entries.set(c.id, c.value)
      else entries.delete(c.id)
      continue
    }
    athletes = athletes.map((a, i) => (i === index ? next : a))
  }
  for (const [key, entries] of lists) {
    const cut = key.lastIndexOf('/')
    const area = key.slice(cut + 1) as ListArea
    athletes = athletes.map((a) => (a.id === key.slice(0, cut) ? withList(a, area, sorted(area, [...entries.values()])) : a))
  }
  return { ...store, athletes, testDays }
}

function sorted(area: ListArea, list: Entry[]): Entry[] {
  const [by, dir] = ({ biometrics: ['measuredOn', -1], assessments: ['performedOn', -1], results: ['performedAt', -1], motionEntries: ['measuredAt', -1], activities: ['startedAt', 1] } as Partial<Record<ListArea, [string, number]>>)[area] ?? ['', 0]
  return dir === 0 ? list : [...list].sort((a, b) => dir * String(a[by]).localeCompare(String(b[by])))
}

/** Ein zurückgespielter Plan läuft nicht unbemerkt neben einem anderen: er kommt pausiert dazu. */
function keepOneRunning(before: StoredData, after: StoredData): StoredData {
  const was = new Map(before.athletes.map((a) => [a.id, new Set(a.trainingBlocks.filter((b) => b.status === 'active').map((b) => b.id))]))
  return {
    ...after,
    athletes: after.athletes.map((a) => {
      const running = was.get(a.id)
      if (!running || a.trainingBlocks.filter((b) => b.status === 'active').length < 2) return a
      if (!a.trainingBlocks.some((b) => b.status === 'active' && running.has(b.id))) return a
      return { ...a, trainingBlocks: a.trainingBlocks.map((b) => (b.status === 'active' && !running.has(b.id) ? { ...b, status: 'paused' as const } : b)) }
    }),
  }
}

export interface RestoreResult {
  data: StoredData
  /** Je zurückgespieltem Eintrag, wie er danach dasteht — für {@link undoRestore}. */
  applied: AppliedEntry[]
}

export interface AppliedEntry {
  athleteId: string
  area: RestoreArea
  id: string
  after: string
}

/** Die ausgewählten Einträge zurückspielen. `at`: jetzt, damit sie auch auf anderen Geräten als jüngste gelten. */
export function applyRestore(current: StoredData, backup: StoredData, plan: RestorePlan, selected: ReadonlySet<string>, at: string): RestoreResult {
  const chosen = plan.items.filter((i) => i.state !== 'same' && selected.has(i.key))
  const persons = chosen.some((i) => i.area === 'person')
  // Der leere Platzhalter weicht; ein ausgefülltes Profil nur seinem eigenen Stand aus der Sicherung.
  const base = persons ? { ...current, athletes: current.athletes.filter((a) => !isEmpty(a)) } : current
  const stamped = (i: RestoreItem): Entry => {
    const health = current.athletes.find((a) => a.id === i.athleteId)?.health
    if (i.area === 'person') return { ...i.result, health: fromFile((i.result as unknown as StoredAthlete).health) }
    const value = health ? takenBack(health, i.area, i.result, at) : i.result
    return i.state !== 'new' && typeof value.updatedAt === 'string' ? { ...value, updatedAt: at } : value
  }
  let data = keepOneRunning(base, setAll(base, chosen.map((i) => ({ athleteId: i.athleteId, area: i.area, id: i.id, value: stamped(i) }))))
  if (plan.fresh) data = { ...data, role: backup.role, branding: backup.branding, lastExportAt: backup.lastExportAt }
  if (!data.athletes.some((a) => a.id === data.activeAthleteId)) {
    data = { ...data, activeAthleteId: data.athletes.some((a) => a.id === backup.activeAthleteId) ? backup.activeAthleteId : data.athletes[0].id }
  }
  return { data, applied: chosen.map(({ athleteId, area, id }) => ({ athleteId, area, id, after: stampOf(area, valueAt(data, { athleteId, area, id })) })) }
}

/**
 * Das Zurückspielen zurücknehmen. Einträge, die seither jemand geändert hat,
 * bleiben, wie sie sind (`kept`).
 */
export function undoRestore(now: StoredData, before: StoredData, applied: AppliedEntry[]): { data: StoredData; undone: number; kept: number } {
  const back = applied.filter((a) => stampOf(a.area, valueAt(now, a)) === a.after)
  let data = setAll(now, back.map((a) => ({ athleteId: a.athleteId, area: a.area, id: a.id, value: valueAt(before, a) })))
  // Ein Bestand ohne Athleten ist nicht darstellbar: dann der von vorher.
  if (data.athletes.length === 0) data = { ...data, athletes: before.athletes, activeAthleteId: before.activeAthleteId }
  if (!data.athletes.some((a) => a.id === data.activeAthleteId)) data = { ...data, activeAthleteId: data.athletes[0].id }
  return { data, undone: back.length, kept: applied.length - back.length }
}

/** Zahl der Einträge eines Athleten, für die Vorschau «ganzer Athlet». */
export function entryCount(athlete: StoredAthlete): number {
  return LIST_AREAS.reduce((n, area) => n + listOf(athlete, area).length, 0)
}
