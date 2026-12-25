import type { StoredAthlete, StoredData } from '@/lib/store/localStore'
import { isBlankPlaceholder } from '@/lib/store/placeholder'
import { emptyAthlete } from '@/lib/store/schema'
import { fromFile, takenBack } from './healthConsent'
import { ATHLETE_FIELDS, entriesOf, fieldsOf, hashOf, withList, type Entry, type ListArea } from './syncRecords'

/**
 * Eine ausgewählte Sicherung einspielen und zurücknehmen. Eigene Datei: Der
 * Bestand braucht beim Start nur das hier, nicht den Vergleich für die Vorschau
 * (`restore.ts`, dort stehen auch die Regeln).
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

/** Was nicht aus einer Datei über einen vorhandenen Athleten kommt. */
export const KEPT: Record<'profile' | 'athlete', ReadonlySet<string>> = {
  profile: new Set(['onboardingCompletedAt', 'onboardingStep', 'locale']),
  athlete: new Set(['consent', 'isSelf']),
}

/** Ein Athlet ohne jede Angabe. Ein ausgefülltes Profil allein ist schon eine: es kommt aus der Sicherung zurück. */
export function isEmpty(a: StoredAthlete): boolean {
  if (!isBlankPlaceholder(a)) return false
  const blank = fieldsOf('profile', emptyAthlete(a.id).profile as unknown as Entry)
  return [...fieldsOf('profile', a.profile as unknown as Entry)].every(([key, value]) => KEPT.profile.has(key) || hashOf(value) === hashOf(blank.get(key)))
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
  // Löschmarken, Nachweis und die Listen des Tagebuchs schreibt auch der Abgleich fort.
  const { deletions: _d, audit: _a, insightState: _i, tage: _t, ...rest } = value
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
