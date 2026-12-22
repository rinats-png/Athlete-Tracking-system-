import { getTest } from '@/data/testCatalog'
import { comparableResults, judgeChange, otherProtocolCount, typicalErrorOfSeries, type ChangeJudgement } from '@/domain/change'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Der Vergleich mit sich selbst — für jeden Test, auch ohne jede Norm.
 *
 * Er braucht nur eigene Messungen unter demselben Protokoll
 * (`protocolMatch.ts`): erste Messung, Bestwert, Anteil am Bestwert und die
 * Veränderung seit dem Anfang. «Besser» und «schlechter» sagt auch hier nur
 * `judgeChange` gegen den eigenen Messfehler.
 */
export interface PersonalComparison {
  /** Vergleichbare Messungen, diese eingeschlossen. */
  count: number
  /** Messungen desselben Tests unter anderen Bedingungen — nicht verglichen. */
  otherProtocol: number
  first: StoredResult
  best: StoredResult
  /** Diese Messung erreicht den Bestwert. */
  isBest: boolean
  /** Anteil am Bestwert, 100 = Bestwert; null, wenn sich kein Verhältnis bilden lässt (Null oder negative Werte). */
  percentOfBest: number | null
  /** Seit der ersten Messung; null, wenn dies die erste ist. */
  sinceFirst: {
    /** Differenz in der Einheit des Tests, Vorzeichen wie gemessen. */
    difference: number
    /** Richtungsbereinigt, positiv heisst besser; null bei erster Messung 0. */
    changePercent: number | null
    verdict: ChangeJudgement
  } | null
}

/** null: kein Wert oder keine zweite vergleichbare Messung — dann gibt es nichts gegenüberzustellen. */
export function personalComparison(results: StoredResult[], result: StoredResult): PersonalComparison | null {
  const test = getTest(result.testSlug)
  if (!test || result.score == null) return null
  const series = comparableResults(results, result.testSlug, undefined, result)
  if (series.length < 2) return null

  const lower = test.direction === 'lower_is_better'
  const score = result.score
  const first = series[0]
  const from = first.score as number
  // Bei Gleichstand die frühere: dann wurde der Bestwert zuerst erreicht.
  const best = series.reduce((a, b) => (lower ? (b.score as number) < (a.score as number) : (b.score as number) > (a.score as number)) ? b : a)
  const top = best.score as number

  const raw = from === 0 ? null : ((score - from) / Math.abs(from)) * 100
  const changePercent = raw == null ? null : Math.round((lower ? -raw : raw) * 10) / 10

  return {
    count: series.length,
    otherProtocol: otherProtocolCount(results, result.testSlug, series),
    first,
    best,
    isBest: score === top,
    percentOfBest: score > 0 && top > 0 ? Math.round((lower ? top / score : score / top) * 1000) / 10 : null,
    sinceFirst:
      first.id === result.id
        ? null
        : {
            difference: score - from,
            changePercent,
            verdict: changePercent == null ? 'unknown_error' : judgeChange(changePercent, typicalErrorOfSeries(series.map((r) => r.score as number))).verdict,
          },
  }
}
