import { athleteNames } from '@/domain/athleteName'
import { getTest } from '@/data/testCatalog'
import { radarProfile } from '@/lib/scoring'
import { axisIdsFor, touchesAxis } from '@/lib/scoring'
import { axisById } from '@/data/profileAxes'
import type { RadarAxis } from '@/types/domain'
import type { StoredAthlete, StoredResult } from '@/lib/store/localStore'
import { leadingMethod, methodKey } from '@/domain/groupStats'
import { distanceNotStated, incomparableReason } from '@/domain/protocolMatch'
import { comparableByProtocol, isOutdatedProtocol } from '@/domain/protocolRevision'
import { exclude, nothingExcluded, unusableReason, type Excluded } from '@/domain/resultCoverage'

/**
 * Athleten nebeneinander (§37, §38).
 *
 * Der teuerste Fehler eines Vergleichs ist nicht eine falsche Reihenfolge,
 * sondern eine Reihenfolge, die es gar nicht gibt: zwei Sprintzeiten auf
 * verschiedenem Untergrund, mit verschiedener Zeitnahme, aus verschiedenen
 * Jahreszeiten. Sie lassen sich untereinander schreiben, aber sie messen
 * nicht dasselbe.
 *
 * Deshalb vergleicht dieses Modul nur, was denselben Test trägt, nennt zu
 * jedem Vergleich, wie viele der Ausgewählten ihn überhaupt haben, und hält
 * fest, wo die festgehaltenen Bedingungen auseinandergehen. Ein Rang ohne
 * diese Angaben wäre eine Behauptung (§81).
 */

/** Wie weit zwei Messungen zeitlich auseinanderliegen dürfen, in Tagen. */
export const COMPARABLE_WINDOW_DAYS = 180

/** Wählbare Zeiträume in Tagen; null = alle Messungen. Eine Altersgrenze gibt es nicht. */
export const RANK_PERIODS = [null, 30, 90, 180, 365] as const

export interface RankPeriod {
  /** Nur Messungen, die höchstens so alt sind; fehlt oder null = alle. */
  sinceDays?: number | null
  asOf?: Date
}

const ageInDays = (performedAt: string, asOf: Date) => Math.max(0, Math.floor((asOf.getTime() - new Date(performedAt).getTime()) / 86_400_000))

const inPeriod = (result: StoredResult, { sinceDays, asOf = new Date() }: RankPeriod) => sinceDays == null || ageInDays(result.performedAt, asOf) <= sinceDays

export type ContextGap = 'method' | 'surface' | 'equipment' | 'time_of_day' | 'age_spread' | 'no_distance'

export interface CompareEntry {
  athleteId: string
  name: string
  /** Der Rohwert in der Einheit des Tests. */
  value: number
  performedAt: string
  /** Alter der Messung in ganzen Tagen. */
  ageDays: number
  /** Es gibt eine neuere Messung dieses Tests, die nicht zählt. */
  newerNotCounted: boolean
  /** Rang innerhalb der Ausgewählten, 1 ist der beste. Gleiche Werte teilen den Rang. */
  rank: number
  /** Anteil am besten Wert der Gruppe, 0–100. Kein Perzentil und keine Norm. */
  shareOfBest: number
}

export interface TestComparison {
  slug: string
  /** Wie viele der Ausgewählten im Vergleich stehen. */
  covered: number
  /** Wie viele den Test anders gemessen haben (Verfahren oder Variante) und deshalb nicht im Rang stehen. */
  otherMethod: number
  /** Wie viele ausgewählt waren. Der Nenner gehört neben jede Zahl. */
  selected: number
  entries: CompareEntry[]
  /**
   * Womit der Vergleich zu nehmen ist: auseinandergehende Bedingungen oder
   * ein zu weiter Zeitraum. Leer heisst nicht «geprüft», sondern nur: in dem,
   * was festgehalten wurde, kein Unterschied.
   */
  gaps: ContextGap[]
  /** Spanne der Messdaten in Tagen. */
  spreadDays: number
}

export interface AxisComparison {
  axisId: string
  /** Ein Eintrag je Ausgewähltem; `score` ist null, wo nicht gemessen wurde. */
  /** `unused`: gemessen, aber keine Messung dieser Achse fliesst ein. */
  scores: { athleteId: string; name: string; score: number | null; measured: boolean; unused: boolean }[]
  /** Wie viele der Ausgewählten auf dieser Achse etwas haben. */
  covered: number
  /** Wie viele gemessen haben, auch ohne Zahl. */
  measured: number
  selected: number
}

function latestFor(results: StoredResult[], slug: string): StoredResult | null {
  const forTest = results
    .filter((r) => r.testSlug === slug && r.score != null)
    .sort((a, b) => b.performedAt.localeCompare(a.performedAt))
  // Fehlt der jüngsten eine Pflichtangabe, zählt die jüngste gültige ältere – wie bei ganz entfallenen.
  return forTest.find((r) => incomparableReason(r) == null) ?? forTest[0] ?? null
}

function daysBetween(a: string, b: string): number {
  return Math.abs(new Date(a).getTime() - new Date(b).getTime()) / 86_400_000
}

/**
 * Die Tests, die mindestens zwei der Ausgewählten gemessen haben.
 *
 * Ein Test, den nur eine Person hat, ist kein Vergleich — er stünde als
 * einzelne Zeile da und sähe aus wie ein Ergebnis von allen.
 */
export function comparableTests(athletes: StoredAthlete[]): string[] {
  const count = new Map<string, number>()
  for (const athlete of athletes) {
    const slugs = new Set(athlete.results.filter((r) => r.score != null && incomparableReason(r) == null).map((r) => r.testSlug))
    for (const slug of slugs) count.set(slug, (count.get(slug) ?? 0) + 1)
  }
  return [...count.entries()]
    .filter(([, n]) => n >= 2)
    .map(([slug]) => slug)
    .sort((a, b) => (getTest(a)?.sortOrder ?? 0) - (getTest(b)?.sortOrder ?? 0))
}

/**
 * Ein Test über die Ausgewählten hinweg.
 *
 * Verglichen wird die jeweils jüngste Messung. Nicht die beste: die beste
 * Messung eines Athleten kann drei Jahre alt sein, und der Vergleich hiesse
 * dann «damals gegen heute».
 *
 * Rang und Anteil gibt es nur unter gleich Gemessenem: es zählt das häufigste
 * Verfahren samt Messvariante, mit `like` das dieser Messung. Wer anders
 * gemessen hat, steht nicht im Rang, sondern in `otherMethod`.
 */
export function compareOnTest(slug: string, athletes: StoredAthlete[], like?: StoredResult, period: RankPeriod = {}): TestComparison | null {
  const test = getTest(slug)
  if (!test) return null

  // Hat jemand schon nach der berichtigten Anleitung gemessen, zählen die
  // Werte nach der früheren auch zwischen Personen nicht mehr.
  const renewed = athletes.some((a) => a.results.some((r) => r.testSlug === slug && r.score != null && !isOutdatedProtocol(r)))
  const current = athletes.map((athlete) => ({ athlete, results: athlete.results.filter((r) => inPeriod(r, period) && !(renewed && isOutdatedProtocol(r))) }))
  const all = current.flatMap(({ athlete, results }) => {
    // Mit Vorgabe die jüngste gleich gemessene, sonst die jüngste überhaupt.
    const result = (like && latestFor(results.filter((r) => methodKey(r) === methodKey(like)), slug)) ?? latestFor(results, slug)
    return result ? [{ athlete, result }] : []
  })
  if (all.length === 0) return null
  const known = all.filter((r) => incomparableReason(r.result) == null)
  const lead = like ?? leadingMethod(known.map((r) => r.result))[0]
  // Ohne Pflichtvorgabe (Last, Bahnlänge …) gibt es keinen Rang.
  if (!lead || incomparableReason(lead) != null) return null
  const key = methodKey(lead)
  const raw = known.filter((r) => methodKey(r.result) === key)
  if (raw.length === 0) return null

  const higher = test.direction === 'higher_is_better'
  const values = raw.map((r) => r.result.score as number)
  const best = higher ? Math.max(...values) : Math.min(...values)

  const sorted = [...raw].sort((a, b) => {
    const av = a.result.score as number
    const bv = b.result.score as number
    return higher ? bv - av : av - bv
  })

  const names = athleteNames(athletes)
  const entries: CompareEntry[] = sorted.map((r, i) => {
    const value = r.result.score as number
    // Gleiche Werte teilen den Rang — sonst behauptete die Liste einen
    // Unterschied, den die Messung nicht hergibt.
    const previous = i > 0 ? (sorted[i - 1].result.score as number) : null
    const rank = previous != null && previous === value ? -1 : i + 1
    return {
      athleteId: r.athlete.id,
      name: names.get(r.athlete.id) ?? '',
      value,
      performedAt: r.result.performedAt,
      ageDays: ageInDays(r.result.performedAt, period.asOf ?? new Date()),
      newerNotCounted: r.athlete.results.some((x) => x.testSlug === slug && x.performedAt > r.result.performedAt),
      rank,
      shareOfBest: best === 0 ? 0 : Math.round((higher ? value / best : best / value) * 100),
    }
  })
  // Geteilte Ränge nachtragen: -1 übernimmt den Rang des Vorgängers.
  for (let i = 1; i < entries.length; i++) {
    if (entries[i].rank === -1) entries[i].rank = entries[i - 1].rank
  }

  const dates = entries.map((e) => e.performedAt).sort()
  const spreadDays = Math.round(daysBetween(dates[0], dates[dates.length - 1]))

  const gaps: ContextGap[] = []
  const distinct = (pick: (r: StoredResult) => string | null) =>
    new Set(raw.map((r) => pick(r.result)).filter((v) => v != null && v !== '')).size > 1
  // Auch «angegeben» gegen «unbekannt» trennt.
  if (all.length > raw.length) gaps.push('method')
  if (raw.some((r) => distanceNotStated(r.result))) gaps.push('no_distance')
  if (distinct((r) => r.context.surface)) gaps.push('surface')
  if (distinct((r) => r.context.equipment)) gaps.push('equipment')
  if (distinct((r) => r.context.timeOfDay)) gaps.push('time_of_day')
  if (spreadDays > COMPARABLE_WINDOW_DAYS) gaps.push('age_spread')

  return { slug, covered: raw.length, otherMethod: all.length - raw.length, selected: athletes.length, entries, gaps, spreadDays }
}

/**
 * Wer im Rang eines Tests fehlt, und warum (Grund seiner jüngsten Messung).
 * `older`: im Rang steht eine ältere Messung, weil die jüngste nicht zählt.
 * `outside`: gemessen, aber nicht im gewählten Zeitraum.
 */
export function coverageOnTest(slug: string, athletes: StoredAthlete[], like?: StoredResult, period: RankPeriod = {}): { excluded: Excluded; older: number; outside: number } {
  const entries = compareOnTest(slug, athletes, like, period)?.entries ?? []
  const used = new Set(entries.map((e) => e.athleteId))
  const excluded = nothingExcluded()
  let outside = 0
  for (const athlete of athletes) {
    const latest = athlete.results.filter((r) => r.testSlug === slug).sort((a, b) => b.performedAt.localeCompare(a.performedAt))[0]
    if (!latest || used.has(athlete.id)) continue
    if (!inPeriod(latest, period)) outside++
    else exclude(excluded, unusableReason(latest) ?? (isOutdatedProtocol(latest) ? 'outdated' : 'method'), latest)
  }
  return { excluded, older: entries.filter((e) => e.newerNotCounted).length, outside }
}

/**
 * Die Profilachsen über die Ausgewählten hinweg.
 *
 * Eine fehlende Achse bleibt null und wird nicht als Null gezeichnet: nicht
 * gemessen und schlecht sind zwei verschiedene Aussagen (§89).
 */
export function compareOnAxes(
  athletes: StoredAthlete[],
  disciplineId: string | null,
  asOf: Date = new Date(),
): AxisComparison[] {
  const profiles = new Map<string, RadarAxis[]>(
    athletes.map((a) => [a.id, radarProfile(comparableByProtocol(a.results), 'personal_best', asOf, disciplineId)]),
  )

  const names = athleteNames(athletes)
  return axisIdsFor(disciplineId).map((axisId) => {
    const scores = athletes.map((athlete) => {
      const axis = profiles.get(athlete.id)?.find((x) => x.axisId === axisId)
      return {
        athleteId: athlete.id,
        name: names.get(athlete.id) ?? '',
        score: axis?.hasData ? axis.score : null,
        measured: axis?.hasData === true,
        unused: axis?.hasData !== true && athlete.results.some((r) => unusableReason(r) != null && touchesAxis(r.testSlug, axisId)),
      }
    })
    return {
      axisId,
      scores,
      covered: scores.filter((s) => s.score != null).length,
      measured: scores.filter((s) => s.measured).length,
      selected: athletes.length,
    }
  })
}

export interface GroupAxisStat {
  axisId: string
  label: { de: string; en: string } | null
  covered: number
  measured: number
  selected: number
  /** Median über die belegten Achsen. Null, wenn keine belegt ist. */
  median: number | null
  min: number | null
  max: number | null
}

/**
 * Die Achsen einer Gruppe als Verteilung.
 *
 * Median statt Mittelwert: ein einzelner Ausreisser verschiebt den
 * Mittelwert. Und immer mit dem Nenner daneben — ein Median über zwei von zwölf
 * ist keine Aussage über die Gruppe.
 */
export function groupAxisStats(
  athletes: StoredAthlete[],
  disciplineId: string | null,
  asOf: Date = new Date(),
): GroupAxisStat[] {
  return compareOnAxes(athletes, disciplineId, asOf).map((axis) => {
    const values = axis.scores
      .map((s) => s.score)
      .filter((s): s is number => s != null)
      .sort((a, b) => a - b)
    const median =
      values.length === 0
        ? null
        : values.length % 2 === 1
          ? values[(values.length - 1) / 2]
          : (values[values.length / 2 - 1] + values[values.length / 2]) / 2
    return {
      axisId: axis.axisId,
      label: axisById(axis.axisId)?.name ?? null,
      covered: axis.covered,
      measured: axis.measured,
      selected: axis.selected,
      median,
      min: values[0] ?? null,
      max: values[values.length - 1] ?? null,
    }
  })
}
