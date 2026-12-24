import { notAborted } from '@/domain/protocolMatch'
import { standingOf } from '@/domain/coreStatement'
import type { RatingContext } from '@/domain/referenceSelection'
import { judgedChange } from '@/domain/performanceAssessment'
import { getTest } from '@/data/testCatalog'
import { deviceStated, directedPercent, type ChangeReport } from '@/domain/change'
import { sameProtocol } from '@/domain/protocolMatch'
import { assessQuality, isOutlier, type QualityPerson } from '@/domain/dataQuality'
import { isPersonalBest } from '@/lib/scoring'
import type { StoredResult } from '@/lib/store/localStore'
import { lowEffortIsFine, SUBMAXIMAL_RPE } from '@/domain/testEffort'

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

/*
 * Ab wann eine Veränderung als bedeutsam gilt, entscheidet NICHT diese Datei,
 * sondern `changeReport` aus `src/domain/change.ts` (Regel 7): nur was über
 * der eigenen Schwankung des Athleten in diesem Test liegt, heisst
 * «Verbesserung» oder «Verschlechterung». Unter fünf Messungen ist sie
 * unbekannt — dann wird gar nichts bewertet.
 *
 * Bis R11.4 stand hier eine feste Schwelle von 5 % ohne Quelle. Sie war für
 * Sprints (typische Abweichung etwa 1–2 %) viel zu grob und für Sprung- oder
 * Ausdauertests mit grösserer Streuung zu fein: eine Tagesschwankung konnte
 * als «deutliche Verschlechterung» erscheinen.
 */

export function flagsFor(result: StoredResult, history: StoredResult[], person?: QualityPerson, context?: RatingContext): Flag[] {
  const test = getTest(result.testSlug)
  const flags: Flag[] = []
  if (!test || result.score == null) return flags

  const earlier = history
    .filter(
      (r) =>
        r.testSlug === result.testSlug &&
        r.id !== result.id &&
        r.score != null &&
        r.performedAt < result.performedAt &&
        sameProtocol(r, result),
    )
    .sort((a, b) => b.performedAt.localeCompare(a.performedAt))

  const previous = earlier[0] ?? null

  // «Vorher» ist die beste frühere Messung, nicht die letzte. Eingestellt ist nicht verbessert: dann keine «neue» Bestleistung.
  const scores = earlier.map((r) => r.score as number)
  const best = scores.length === 0 ? null : test.direction === 'lower_is_better' ? Math.min(...scores) : Math.max(...scores)
  if (isPersonalBest(history, result) && best !== result.score) {
    flags.push({
      kind: 'personal_best',
      values: best == null ? {} : { previous: best, ...numbers(directedPercent(result.testSlug, best, result.score), result.score - best) },
    })
  }

  if (previous) {
    const report = judgedChange(history, result, context)
    const values = numbers(report.changePercent, report.difference ?? 0)
    if (report.verdict === 'better') flags.push({ kind: 'significant_improvement', values })
    else if (report.verdict === 'worse') flags.push({ kind: 'significant_regression', values })

    // §26: Leistung und empfundene Anstrengung zusammen lesen. Mehr Leistung
    // bei geringerem RPE ist die aussagekräftigste Einzelbeobachtung, die
    // sich aus diesen beiden Zahlen machen lässt — «mehr Leistung» aber nur,
    // wenn sie über der eigenen Streuung liegt (Regel 7).
    const rpe = result.values.rpe
    const previousRpe = previous.values.rpe
    if (report.verdict === 'better' && typeof rpe === 'number' && typeof previousRpe === 'number' && rpe < previousRpe) {
      flags.push({ kind: 'efficiency_gain', values: { ...values, rpeDelta: previousRpe - rpe } })
    }
  }

  if (earlier.length === 0) {
    // Welcher Satz dazu passt, sagt dieselbe Quelle wie überall.
    const standing = standingOf(history, result)
    flags.push({ kind: 'insufficient_data', values: standing && standing !== 'first' ? { [standing]: 1 } : {} })
  }

  const rpe = result.values.rpe
  if (typeof rpe === 'number' && rpe < SUBMAXIMAL_RPE && !lowEffortIsFine(result.testSlug)) {
    flags.push({ kind: 'submaximal_effort', values: { rpe } })
  }

  if (assessQuality(result, person).status === 'incomplete') {
    flags.push({ kind: 'missing_context', values: {} })
  }

  if (isOutlier(result, history)) {
    flags.push({ kind: 'outlier', values: {} })
  }

  return flags
}

/** Differenz wie gemessen, dazu Prozent in Testrichtung, wo sie etwas bedeuten. */
const numbers = (percent: number | null, difference: number): Record<string, number> => ({ difference, ...(percent != null && { changePercent: Math.round(percent * 10) / 10 }) })

/**
 * Die grösste Verschlechterung der jüngsten Messungen (§71): je Test die
 * letzte gegen den Zeitraum davor. Über die ganze Geschichte aller Tests
 * gesucht, fände sich auch ohne Veränderung fast immer eine
 * (docs/sprint/ENTWICKLUNG-PRUEFUNG.md). Darum steht dabei, wie viele Tests
 * verglichen wurden.
 *
 * Regression wird genauso prominent behandelt wie Fortschritt — der Auftrag
 * verlangt das ausdrücklich, und eine App, die nur Verbesserungen zeigt,
 * ist ein Motivationswerkzeug und keine Diagnostik.
 */
export interface RegressionNotice {
  result: StoredResult
  report: ChangeReport
  /** Tests, deren jüngste Messung sich beurteilen liess. */
  compared: number
}

export function largestRegression(
  results: StoredResult[],
  context?: RatingContext,
  /** Nur diese Tests können genannt werden: die Rückschritte aus `staerken.ts`. */
  nur?: ReadonlySet<string>,
): RegressionNotice | null {
  let worst: Omit<RegressionNotice, 'compared'> | null = null
  let compared = 0
  // Über Tests hinweg lässt sich nur Prozent vergleichen; ein Test ohne Prozentangabe steht zurück.
  const size = (n: Pick<RegressionNotice, 'report'>) => n.report.changePercent ?? 0

  const latest = new Map<string, StoredResult>()
  for (const r of results) {
    if (r.score == null || !getTest(r.testSlug) || !notAborted(r)) continue
    const known = latest.get(r.testSlug)
    if (!known || r.performedAt >= known.performedAt) latest.set(r.testSlug, r)
  }

  for (const result of latest.values()) {
    if (!deviceStated(result)) continue
    // Nur was über der eigenen Schwankung liegt, ist eine Verschlechterung
    // (Regel 7, `change.ts`) — eine Tagesschwankung gehört nicht hierher.
    const report = judgedChange(results, result, context)
    if (report.verdict !== 'unknown_error' && report.verdict !== 'first') compared++
    if (report.verdict !== 'worse' || (nur && !nur.has(result.testSlug))) continue
    if (!worst || size({ report }) < size(worst)) worst = { result, report }
  }

  return worst && { ...worst, compared }
}
