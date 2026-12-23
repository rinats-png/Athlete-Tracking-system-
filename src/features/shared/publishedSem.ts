import { earlierComparable, judgeAgainst, type JudgedComparison } from '@/domain/change'
import { publishedErrorFor } from '@/domain/performanceAssessment'
import type { RatingContext } from '@/domain/rating'
import type { StoredResult } from '@/lib/store/localStore'

/** Der veröffentlichte Messfehler, der zu diesem Ergebnis passt — wie am Ergebnisbildschirm. */
export function publishedSem(results: StoredResult[], result: StoredResult, context: RatingContext): number | null {
  return publishedErrorFor(result, context, earlierComparable(results, result).length)?.sem ?? null
}

/** Ein Vergleich aus `domain/analytics.ts`, mit demselben Messfehler beurteilt wie das Ergebnis. */
export function judgedWithSem(results: StoredResult[], judged: JudgedComparison, current: StoredResult, base: StoredResult, context: RatingContext): JudgedComparison {
  const sem = publishedSem(results, current, context)
  return sem == null ? judged : judgeAgainst(results, current, [base], { sem })
}
