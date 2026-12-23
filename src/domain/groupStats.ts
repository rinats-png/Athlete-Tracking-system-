import { resultDay } from '@/domain/diary'
import { getTest } from '@/data/testCatalog'
import type { StoredAthlete, StoredResult } from '@/lib/store/localStore'
import { conditionValues, distanceNotStated, hasTransitions, incomparableReason, roundCount, statedMethod } from '@/domain/protocolMatch'
import { variantKeyOf } from '@/domain/testVariants'
import { comparableByProtocol } from '@/domain/protocolRevision'
import { exclude, nothingExcluded, unusableReason, type Excluded } from '@/domain/resultCoverage'

/**
 * Was eine Gruppe an einer Station gemessen hat.
 *
 * Ein Trainer will nach dem Testtag drei Dinge wissen: wo steht die Gruppe,
 * wie weit liegt sie auseinander, und wer fehlt noch. Bewusst der Median und
 * nicht das Mittel: ein einzelner Ausreisser — ein abgebrochener Versuch, ein
 * vertippter Wert — zieht ein Mittel spürbar, den Median nicht.
 *
 * Die Streuung steht als Spanne zwischen dem 1. und 3. Quartil daneben, aus
 * demselben Grund. Und jede Kennzahl trägt mit, auf wie vielen Athleten sie
 * beruht: eine «Gruppenauswertung» aus zwei Werten ist keine.
 */

/** Unter so vielen Werten wird keine Streuung ausgewiesen. */
export const MIN_FOR_SPREAD = 4

export interface GroupStats {
  testSlug: string
  /** Zahl der Athleten, deren Wert an dieser Station eingerechnet ist. */
  measured: number
  /** Werte mit anderem oder ohne angegebenes Messverfahren — nicht eingerechnet. */
  otherMethod: number
  /** Alle Athleten, deren Messung an diesem Tag nicht einfliesst, nach Grund. */
  excluded: Excluded
  /** Rundenzahl, für die Median und Werte gelten (Kampfsport-Runden); sonst null. */
  rounds: number | null
  /** Die eingerechneten Werte nennen keine Strecke; sie kann verschieden gewesen sein. */
  noDistance: boolean
  /** Zahl der Athleten in der Gruppe insgesamt. */
  total: number
  median: number | null
  best: number | null
  worst: number | null
  /** 1. und 3. Quartil — null unter {@link MIN_FOR_SPREAD} Werten. */
  q1: number | null
  q3: number | null
}

function quantile(sorted: number[], p: number): number {
  const pos = (sorted.length - 1) * p
  const low = Math.floor(pos)
  const high = Math.ceil(pos)
  if (low === high) return sorted[low]
  return sorted[low] + (sorted[high] - sorted[low]) * (pos - low)
}

/** Messverfahren, Messvariante und Vorgaben (Last, Strecke, Rundenzahl); gleicher Text = gemeinsam auswertbar, leer = nichts angegeben. */
export const methodKey = (hit: StoredResult): string =>
  [statedMethod(hit) ?? '', variantKeyOf(hit), conditionValues(hit).map((v) => v ?? '').join('/'), String(roundCount(hit) ?? ''), hasTransitions(hit) ? 'roxzone' : '']
    .filter((part) => part.replaceAll('/', '') !== '')
    .join('|')

/**
 * Handzeiten und Lichtschranke oder sitzend und stehend an einer Station
 * ergeben keinen gemeinsamen Median. Es zählt das häufigste Verfahren; bei Gleichstand ein angegebenes.
 * Ergebnisse ohne Pflichtvorgabe zählen nie mit.
 */
export function leadingMethod(hits: StoredResult[]): StoredResult[] {
  const groups = new Map<string, StoredResult[]>()
  for (const hit of hits) {
    if (incomparableReason(hit) != null) continue
    const key = methodKey(hit)
    groups.set(key, [...(groups.get(key) ?? []), hit])
  }
  const [first] = [...groups].sort(([a, x], [b, y]) => y.length - x.length || Number(a === '') - Number(b === '') || a.localeCompare(b))
  return first?.[1] ?? []
}

export function groupStats(
  athletes: StoredAthlete[],
  testSlug: string,
  performedOn: string,
): GroupStats {
  const test = getTest(testSlug)
  let noValue = 0
  const hits = athletes.flatMap((athlete) => {
    const onDay = athlete.results.filter((r) => r.testSlug === testSlug && resultDay(r.performedAt) === performedOn)
    // Ein verwendbarer Versuch geht vor einem, der nicht zählt.
    const hit = onDay.find((r) => unusableReason(r) == null) ?? onDay.find((r) => r.score != null)
    if (!hit && onDay.length > 0) noValue++
    return hit ? [hit] : []
  })
  // Am selben Tag nach zwei Anleitungen gemessen (älterer App-Stand): nicht mischen.
  const sameInstruction = comparableByProtocol(hits)
  const leading = leadingMethod(sameInstruction)
  const values = leading.map((hit) => hit.score as number)

  const excluded: Excluded = {
    ...nothingExcluded(),
    noValue,
    outdated: hits.length - sameInstruction.length,
  }
  for (const r of sameInstruction.filter((x) => incomparableReason(x) != null)) exclude(excluded, 'incomparable', r)
  excluded.method = sameInstruction.length - values.length - excluded.incomparable

  const empty: GroupStats = {
    testSlug,
    measured: values.length,
    otherMethod: excluded.method,
    excluded,
    rounds: leading.length > 0 ? roundCount(leading[0]) : null,
    noDistance: leading.length > 0 && distanceNotStated(leading[0]),
    total: athletes.length,
    median: null,
    best: null,
    worst: null,
    q1: null,
    q3: null,
  }
  if (!test || values.length === 0) return empty

  const sorted = [...values].sort((a, b) => a - b)
  const lower = test.direction === 'lower_is_better'
  const round = (n: number) => Math.round(n * 100) / 100

  return {
    ...empty,
    median: round(quantile(sorted, 0.5)),
    best: round(lower ? sorted[0] : sorted[sorted.length - 1]),
    worst: round(lower ? sorted[sorted.length - 1] : sorted[0]),
    q1: sorted.length >= MIN_FOR_SPREAD ? round(quantile(sorted, 0.25)) : null,
    q3: sorted.length >= MIN_FOR_SPREAD ? round(quantile(sorted, 0.75)) : null,
  }
}
