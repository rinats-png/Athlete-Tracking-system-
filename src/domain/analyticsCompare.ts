import type { StoredResult, AthleteData, StoredAssessment } from '@/lib/store/localStore'
import type { RatingContext } from '@/domain/referenceSelection'
import { getTest } from '@/data/testCatalog'
import { comparableDevice, comparableResults, daysBetween, heldChange } from '@/domain/change'
import { judgedBetween } from '@/domain/performanceAssessment'
import { sameDevice } from '@/domain/reactionTime'
import { protocolKey } from '@/domain/protocolMatch'
import { ratingContextOf } from '@/domain/rating'
import type { AxisBasis } from '@/types/domain'
import { axesByBasis } from '@/domain/comparisonBasis'
import { lookupPercentile } from '@/domain/benchmark'
import type { BaselineComparison, AssessmentComparisonRow, BalanceReport } from './analytics'

/** Teil von `analytics.ts`, den der Start nicht braucht. Von dort weitergereicht. */

/**
 * Erste gegen letzte Messung je Test.
 *
 * Das ist die Frage, die ein Athlet nach einem Jahr stellt: bin ich besser
 * geworden? Nicht der Trend, sondern der Abstand zwischen Ausgangspunkt und
 * heute — und ausdrücklich mit dem Zeitraum daneben, denn 4 % in acht Wochen
 * und 4 % in zwei Jahren sind nicht dieselbe Aussage.
 */
export function baselineComparisons(results: StoredResult[], context?: RatingContext): BaselineComparison[] {
  const bySlug = new Map<string, StoredResult[]>()
  for (const result of results) {
    if (result.score == null) continue
    const list = bySlug.get(result.testSlug) ?? []
    list.push(result)
    bySlug.set(result.testSlug, list)
  }

  const out: BaselineComparison[] = []
  for (const [testSlug] of bySlug) {
    const test = getTest(testSlug)
    if (!test) continue
    // Gerätegebundene Tests: erste und letzte Messung auf demselben Gerät.
    const device = comparableDevice(results, testSlug)
    const sorted = comparableResults(results, testSlug, device)
    if (sorted.length < 2) continue
    const baseline = sorted[0]
    const current = sorted[sorted.length - 1]
    const judged = judgedBetween(results, current, [baseline], context)
    out.push({
      testSlug,
      baseline,
      current,
      changePercent: judged.changePercent,
      judged,
      held: heldChange(results, current),
      daysBetween: daysBetween(baseline.performedAt, current.performedAt),
      device,
    })
  }
  return out.sort((a, b) => (b.changePercent ?? 0) - (a.changePercent ?? 0))
}

/**
 * Zwei Termine nebeneinander.
 *
 * Tests, die nur in einem der beiden Termine vorkommen, werden nicht
 * weggelassen, sondern als solche gekennzeichnet. Ein Vergleich, der still
 * die Schnittmenge bildet, lässt einen Termin besser aussehen, als er war.
 */
export function compareAssessments(
  data: AthleteData,
  beforeId: string,
  afterId: string,
): AssessmentComparisonRow[] {
  const before = data.results.filter((r) => r.assessmentId === beforeId)
  const after = data.results.filter((r) => r.assessmentId === afterId)
  const slugs = [...new Set([...before, ...after].map((r) => r.testSlug))]

  return slugs
    .map((testSlug): AssessmentComparisonRow => {
      const test = getTest(testSlug)
      const b = before.find((r) => r.testSlug === testSlug) ?? null
      const a = after.find((r) => r.testSlug === testSlug) ?? null

      // Gerätegebunden (Reaktionszeit am Bildschirm): zwei Geräte sind zwei Messungen, kein Verlauf.
      const critical = test?.deviceBound === 'critical'
      const devB = (b?.context?.equipment ?? '').trim()
      const devA = (a?.context?.equipment ?? '').trim()
      const otherDevice = critical && b != null && a != null && (devA !== '' || devB !== '') && !sameDevice(devB, devA)

      const otherProtocol = !otherDevice && b != null && a != null && protocolKey(a) !== protocolKey(b)

      const judged = test && !otherDevice && !otherProtocol && b?.score != null && a?.score != null ? judgedBetween(data.results, a, [b], data.profile && ratingContextOf(data.profile)) : null

      return {
        testSlug,
        before: b,
        after: a,
        changePercent: judged?.changePercent ?? null,
        onlyIn: b && !a ? 'before' : a && !b ? 'after' : null,
        otherDevice,
        otherProtocol,
        judged,
      }
    })
    .sort((x, y) => (y.changePercent ?? -Infinity) - (x.changePercent ?? -Infinity))
}

/** Die beiden jüngsten abgeschlossenen Termine — der übliche Vergleich. */
export function latestComparablePair(
  assessments: StoredAssessment[],
): [StoredAssessment, StoredAssessment] | null {
  const completed = assessments
    .filter((a) => a.status === 'completed')
    .sort((a, b) => b.performedOn.localeCompare(a.performedOn))
  if (completed.length < 2) return null
  return [completed[1], completed[0]]
}

/**
 * Ausgewogenheit über die belegten Achsen.
 *
 * Ungemessene Achsen zählen ausdrücklich nicht als „schwach“. Wer nur Kraft
 * getestet hat, ist nicht unausgewogen — über seine Ausdauer ist schlicht
 * nichts bekannt, und diese beiden Aussagen dürfen nicht dieselbe Zahl
 * ergeben.
 */
export function performanceBalance(
  axes: { axisId: string; score: number | null; hasData?: boolean; basis?: AxisBasis | null }[],
): BalanceReport {
  // Ein Abstand zwischen zwei Perzentilen sagt nur innerhalb derselben Gruppe etwas.
  const scored = axesByBasis(axes)[0] ?? []
  // Gemessen ohne Referenz ist nicht «nicht gemessen».
  const unmeasured = axes.filter((a) => a.score == null && !a.hasData).map((a) => a.axisId)

  if (scored.length < 2) {
    return { balance: null, strongest: null, weakest: null, spread: null, unmeasured }
  }

  const sorted = [...scored].sort((a, b) => b.score - a.score)
  const strongest = sorted[0]
  const weakest = sorted[sorted.length - 1]
  const spread = Math.round((strongest.score - weakest.score) * 10) / 10

  // Die Skala ist 0–100, ein Abstand von 100 ist das Maximum an Unwucht.
  return {
    balance: Math.round(Math.max(0, 100 - spread) * 10) / 10,
    strongest,
    weakest,
    spread,
    unmeasured,
  }
}

// --- Perzentilverlauf --------------------------------------------------------

/**
 * Perzentil eines Ergebnisses gegen die Referenztabelle, sofern vorhanden.
 *
 * Nur noch eine Weiterleitung: die Auflösung liegt in `benchmark.ts`, weil
 * die frühere Fassung hier stur unter der primären Kennzahl suchte und beim
 * Cooper-Test deshalb nie etwas fand.
 */
export function resultPercentile(result: StoredResult, context?: RatingContext): number | null {
  return lookupPercentile(result, context)
}
