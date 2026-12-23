import { resultDay } from '@/domain/diary'
import type { StoredTestDay, StoredResult, StoredAthlete } from '@/lib/store/localStore'
import { getTest } from '@/data/testCatalog'
import type { RunPlan, Station, Slot, Skips, StationState, StationProgress, Attendance } from './testDay'

/** Teil von `testDay.ts`, den der Start nicht braucht. Von dort weitergereicht. */


/**
 * Teilnehmende je Testtag. Muss zu `testDaySchema.athleteIds` in
 * `lib/store/schema.ts` passen — mehr verwirft das Laden.
 */
export const MAX_PARTICIPANTS = 250

/** Grösser wird eine Gruppe an einer Station nicht sinnvoll. */
export const MAX_GROUP_SIZE = 6

/**
 * Teilt die Athleten in Gruppen — so viele, wie es Stationen gibt.
 *
 * Reihum verteilt statt blockweise: bei blockweiser Teilung stünden die
 * zuletzt hinzugefügten Athleten alle in derselben Gruppe, und wer eine
 * Liste alphabetisch pflegt, hätte das halbe Alphabet an einer Station.
 */
export function splitIntoGroups(athleteIds: string[], stationCount: number): string[][] {
  if (stationCount <= 0) return []
  const groups: string[][] = Array.from({ length: stationCount }, () => [])
  athleteIds.forEach((id, i) => groups[i % stationCount].push(id))
  return groups
}

/**
 * Der Laufplan.
 *
 * Runden = Stationen: nach so vielen Runden war jede Gruppe an jeder Station.
 */
export function runPlan(day: StoredTestDay): RunPlan {
  const stations: Station[] = day.testSlugs
    .filter((slug) => getTest(slug) != null)
    .map((slug, i) => ({ slug, number: i + 1 }))

  if (stations.length === 0) {
    return { stations: [], groups: [], slots: [], totalMinutes: 0 }
  }

  const groups = splitIntoGroups(day.athleteIds, stations.length)
  const slots: Slot[] = []

  for (let round = 0; round < stations.length; round++) {
    for (let group = 0; group < groups.length; group++) {
      // Der Rundlauf: Gruppe g steht in Runde r an Station (g + r).
      const station = stations[(group + round) % stations.length]
      slots.push({
        round: round + 1,
        startMinute: round * (day.stationMinutes + (day.breakMinutes ?? 0)),
        stationSlug: station.slug,
        athleteIds: groups[group],
      })
    }
  }

  return {
    stations,
    groups,
    slots,
    totalMinutes: stations.length * day.stationMinutes + Math.max(0, stations.length - 1) * (day.breakMinutes ?? 0),
  }
}

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * Das Zeitfenster einer Runde als Uhrzeit, oder null ohne Startzeit.
 * Runde ab 1; die Pause liegt zwischen den Runden, nicht danach.
 */
export function roundWindow(day: Pick<StoredTestDay, 'startTime' | 'stationMinutes' | 'breakMinutes'>, round: number): { start: string; end: string } | null {
  if (!day.startTime || round < 1) return null
  const [h, m] = day.startTime.split(':').map(Number)
  const startMin = h * 60 + m + (round - 1) * (day.stationMinutes + (day.breakMinutes ?? 0))
  const endMin = startMin + day.stationMinutes
  const fmt = (x: number) => `${pad(Math.floor(x / 60) % 24)}:${pad(x % 60)}`
  return { start: fmt(startMin), end: fmt(endMin) }
}

/** Wo eine Gruppe in einer bestimmten Runde steht. */
export function stationForGroup(plan: RunPlan, group: number, round: number): Station | null {
  if (plan.stations.length === 0) return null
  return plan.stations[(group + round - 2) % plan.stations.length] ?? null
}

const measuredOn = (results: StoredResult[], slug: string, day: string) =>
  results.some((r) => r.testSlug === slug && resultDay(r.performedAt) === day)

/** Ein Messwert des Tages geht vor: wer doch gemessen wurde, ist nicht ausgelassen. */
export function stationState(day: Skips & Pick<StoredTestDay, 'plannedOn'>, athlete: Pick<StoredAthlete, 'id' | 'results'>, slug: string): StationState {
  if (measuredOn(athlete.results, slug, day.plannedOn)) return 'measured'
  return (day.skipped ?? []).some((s) => s.athleteId === athlete.id && s.testSlug === slug) ? 'skipped' : 'open'
}

/**
 * Was am Testtag schon erfasst ist.
 *
 * Gezählt wird gegen den Tag des Testtags, nicht gegen einen Zeitraum: eine
 * Messung von vorletzter Woche gehört nicht zu diesem Tag, auch wenn sie
 * denselben Test trägt.
 */
export function progressOf(day: StoredTestDay, athletes: StoredAthlete[]): StationProgress[] {
  const teilnehmer = athletes.filter((a) => day.athleteIds.includes(a.id))

  return day.testSlugs.map((slug) => {
    const states = teilnehmer.map((a) => stationState(day, a, slug))
    const skipped = states.filter((s) => s === 'skipped').length
    return {
      slug,
      measured: states.filter((s) => s === 'measured').length,
      planned: teilnehmer.length - skipped,
      skipped,
    }
  })
}

/** Alles gemessen oder ausgelassen? Grundlage dafür, den Tag abschliessen zu dürfen. */
export function isComplete(day: StoredTestDay, athletes: StoredAthlete[]): boolean {
  const progress = progressOf(day, athletes)
  return progress.length > 0 && progress.every((p) => p.planned + p.skipped > 0 && p.measured === p.planned)
}

export const attendanceOf = (day: Pick<StoredTestDay, 'athleteIds' | 'absentIds'>, athleteId: string): Attendance =>
  day.athleteIds.includes(athleteId) ? 'present' : (day.absentIds ?? []).includes(athleteId) ? 'absent' : 'out'

/** Teilnahme setzen. Anwesend und abwesend schliessen sich aus. */
export function withAttendance(day: StoredTestDay, athleteId: string, next: Attendance): StoredTestDay {
  const without = (ids: string[] | undefined) => (ids ?? []).filter((id) => id !== athleteId)
  // Ein voller Testtag nimmt niemanden mehr auf: darüber würde er beim Laden verworfen.
  if (next === 'present' && without(day.athleteIds).length >= MAX_PARTICIPANTS) return day
  return {
    ...day,
    athleteIds: next === 'present' ? [...without(day.athleteIds), athleteId] : without(day.athleteIds),
    absentIds: next === 'absent' ? [...without(day.absentIds), athleteId] : without(day.absentIds),
  }
}

/** Eine Station für eine Person auslassen oder wieder aufnehmen. */
export function withSkipped(day: StoredTestDay, athleteId: string, testSlug: string, skip: boolean): StoredTestDay {
  const rest = (day.skipped ?? []).filter((s) => !(s.athleteId === athleteId && s.testSlug === testSlug))
  return { ...day, skipped: skip ? [...rest, { athleteId, testSlug }] : rest }
}

/** Alle Testtage eines Datums, an denen diese Station steht. */
export function testDaysFor(testDays: StoredTestDay[], day: string, testSlug: string): StoredTestDay[] {
  return testDays.filter((d) => d.plannedOn === day && d.testSlugs.includes(testSlug))
}

/**
 * Der gemeinte Testtag. Zwei Gruppen können am selben Tag dieselbe Station
 * haben (Vormittag Judo, Nachmittag Lauf): dann entscheidet die Kennung, sonst
 * stünden beim zweiten Testtag die Teilnehmer und Bedingungen des ersten.
 */
export function testDayFor(testDays: StoredTestDay[], day: string, testSlug: string, wantedId?: string | null): StoredTestDay | undefined {
  const matches = testDaysFor(testDays, day, testSlug)
  return matches.find((d) => d.id === wantedId) ?? matches[0]
}
