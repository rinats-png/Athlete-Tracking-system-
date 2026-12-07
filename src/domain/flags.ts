import { getTest } from '@/data/testCatalog'
import { assessQuality, isOutlier, personalComparison } from '@/domain/dataQuality'
import { isPersonalBest } from '@/lib/scoring'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Automatische Markierungen je Ergebnis (§70, §71, §72).
 *
 * Jede Markierung ist eine Beobachtung mit Beleg, keine Bewertung. Und
 * bewusst zurückhaltend formuliert: eine Verschlechterung wird genauso
 * neutral benannt wie eine Verbesserung, weil ein Athlet, der nach einer
 * Krankheit misst, keine Ermahnung braucht, sondern eine Zahl.
 *
 * Ausdrücklich KEINE Gamification: kein Konfetti, keine Abzeichen, keine
 * Serien. Eine Bestleistung wird genannt, weil sie eine Information ist.
 */

export type FlagKind =
  | 'personal_best'
  | 'significant_improvement'
  | 'significant_regression'
  | 'insufficient_data'
  | 'submaximal_effort'
  | 'missing_context'
  | 'outlier'
  | 'efficiency_gain'

export interface Flag {
  kind: FlagKind
  /** Werte für die Übersetzung — der Beleg zur Beobachtung. */
  values: Record<string, string | number>
}

/** Unterhalb dieses RPE gilt ein Maximaltest als nicht ausbelastet. */
export const SUBMAXIMAL_RPE = 8

export function flagsFor(result: StoredResult, history: StoredResult[]): Flag[] {
  const test = getTest(result.testSlug)
  const flags: Flag[] = []
  if (!test || result.score == null) return flags

  const { usable, report, cohort } = personalComparison(history, result, 'previous')
  const previous = report.previous
  const change = report.changePercent

  if (usable && !report.incompatibility && isPersonalBest(cohort, result)) {
    flags.push({
      kind: 'personal_best',
      values: previous?.score != null && change != null
        ? { previous: previous.score, changePercent: change }
        : {},
    })
  }

  if (usable && previous && change != null) {
    if (report.verdict === 'better') {
      flags.push({ kind: 'significant_improvement', values: { changePercent: change } })
    } else if (report.verdict === 'worse') {
      flags.push({ kind: 'significant_regression', values: { changePercent: change } })
    }

    // §26: Leistung und empfundene Anstrengung zusammen lesen. Mehr Leistung
    // bei geringerem RPE ist die aussagekräftigste Einzelbeobachtung, die
    // sich aus diesen beiden Zahlen machen lässt.
    const rpe = result.values.rpe
    const previousRpe = previous.values.rpe
    if (
      change > 0 &&
      typeof rpe === 'number' &&
      typeof previousRpe === 'number' &&
      rpe < previousRpe
    ) {
      flags.push({
        kind: 'efficiency_gain',
        values: { changePercent: change, rpeDelta: previousRpe - rpe },
      })
    }
  }

  if (report.verdict === 'first' && !report.incompatibility && cohort.length <= 1) {
    flags.push({ kind: 'insufficient_data', values: {} })
  }

  const rpe = result.values.rpe
  if (typeof rpe === 'number' && rpe < SUBMAXIMAL_RPE) {
    flags.push({ kind: 'submaximal_effort', values: { rpe } })
  }

  if (assessQuality(result).status === 'incomplete') {
    flags.push({ kind: 'missing_context', values: {} })
  }

  if (isOutlier(result, history)) {
    flags.push({ kind: 'outlier', values: {} })
  }

  return flags
}

/**
 * Die grösste Verschlechterung im Bestand (§71).
 *
 * Regression wird genauso prominent behandelt wie Fortschritt — der Auftrag
 * verlangt das ausdrücklich, und eine App, die nur Verbesserungen zeigt,
 * ist ein Motivationswerkzeug und keine Diagnostik.
 */
export interface RegressionNotice {
  result: StoredResult
  previous: StoredResult
  changePercent: number
  detectablePercent: number
}

export function largestRegression(results: StoredResult[]): RegressionNotice | null {
  let worst: RegressionNotice | null = null

  for (const result of results) {
    if (result.score == null) continue
    const { usable, report } = personalComparison(results, result, 'previous')
    const { previous, changePercent, detectablePercent } = report
    if (!usable || report.verdict !== 'worse' || !previous || changePercent == null || detectablePercent == null) continue

    if (!worst || changePercent < worst.changePercent) {
      worst = { result, previous, changePercent, detectablePercent }
    }
  }

  return worst
}
