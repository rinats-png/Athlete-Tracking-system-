import { onePerDay, earlierComparable, type ChangeJudgement } from '@/domain/change'
import { judgedChange, type PerformanceAssessment } from '@/domain/performanceAssessment'
import type { RatingContext } from '@/domain/referenceSelection'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Der EINE Kernsatz unter dem Messwert: welcher Satz steht da.
 *
 * Hier wird nichts beurteilt. Die Funktion bildet ab, was die Fachlogik schon
 * sagt (`change.ts`, `performanceAssessment.ts`, Zielauswertung), auf einen
 * Satzschlüssel `result.core.<key>`. «Besser» und «schlechter» meinen die
 * Richtung des Tests: bei «weniger ist besser» ist ein gesunkener Wert besser.
 *
 * Rangfolge: nicht vergleichbar, erste Messung, Ziel erreicht, bestätigte
 * Veränderung, Bestwert, belegtes Urteil, zu klein, unbekannt.
 */
export type CoreKey =
  | 'first'
  /** Erste Messung unter diesen Bedingungen; frühere entstanden anders. */
  | 'firstConditions'
  | 'goal'
  | 'confirmedBetter'
  | 'confirmedWorse'
  /** Bisher bester Wert und belegt besser. */
  | 'bestBetter'
  | 'best'
  | 'bestTie'
  | 'better'
  | 'worse'
  | 'noise'
  | 'unknown'
  /** Gerät oder Versuchszahl waren anders. */
  | 'conditions'
  | 'notComparable'

/** Nur bei diesen Lagen gibt es die ruhige Rückmeldung. */
const CELEBRATED: ReadonlySet<CoreKey> = new Set<CoreKey>(['first', 'firstConditions', 'goal', 'confirmedBetter', 'bestBetter', 'best'])

export interface CoreInput {
  assessment: Pick<PerformanceAssessment, 'stage' | 'otherProtocol' | 'confirmation' | 'previousConfirmation' | 'best'> & {
    reliable: Pick<PerformanceAssessment['reliable'], 'verdict' | 'reason'>
  }
  /** Ziel neu erreicht: nicht schon beim Ausgangswert erfüllt, Variante eindeutig. */
  goalReached: boolean
  /** Urteil der Messung davor; zählt nur, wenn diese sie bestätigt. */
  previousVerdict: ChangeJudgement | null
  notComparable: boolean
}

export function coreStatement({ assessment: a, goalReached, previousVerdict, notComparable }: CoreInput): { key: CoreKey; celebrate: boolean } {
  const key = keyOf()
  return { key, celebrate: CELEBRATED.has(key) }

  function keyOf(): CoreKey {
    if (notComparable) return 'notComparable'
    if (a.stage === 'first') return a.otherProtocol > 0 ? 'firstConditions' : 'first'
    if (goalReached) return 'goal'
    const { verdict, reason } = a.reliable
    if (a.confirmation === 'confirmed' && (verdict === 'better' || verdict === 'worse')) return verdict === 'better' ? 'confirmedBetter' : 'confirmedWorse'
    if (a.previousConfirmation === 'confirmed') {
      // Nie gegen das eigene Urteil dieser Messung.
      if (previousVerdict === 'better' && verdict !== 'worse') return 'confirmedBetter'
      if (previousVerdict === 'worse' && verdict !== 'better') return 'confirmedWorse'
    }
    if (a.best?.isBest && verdict === 'better') return 'bestBetter'
    if (a.best?.isBest && verdict !== 'worse') return a.best.value === a.best.before ? 'bestTie' : 'best'
    if (verdict === 'better' || verdict === 'worse') return verdict
    if (verdict === 'within_noise') return 'noise'
    return reason === 'equipment' || reason === 'attempts' ? 'conditions' : 'unknown'
  }
}

/** Das Urteil der Messung davor, wenn die jetzige es bestätigt; sonst null. */
export function previousVerdictOf(results: StoredResult[], result: StoredResult, assessment: PerformanceAssessment, context: RatingContext): ChangeJudgement | null {
  if (assessment.previousConfirmation !== 'confirmed') return null
  const before = onePerDay(earlierComparable(results, result), result).at(-1)
  if (!before) return null
  const { verdict } = judgedChange(results, before, context)
  return verdict === 'first' ? null : verdict
}
