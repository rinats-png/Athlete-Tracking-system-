import { onePerDay, earlierComparable, type ChangeJudgement } from '@/domain/change'
import { incomparableReason, notAborted } from '@/domain/protocolMatch'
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
 * Rangfolge: nicht vergleichbar, erste Messung, Ziel erstmals erreicht (nicht,
 * solange zwei Messungen schwächer lagen), bestätigte Veränderung, andere Bedingungen (Gerät, Versuche), Bestwert, belegtes
 * Urteil, zu klein, unbekannt.
 */
export type CoreKey =
  | 'first'
  /** Erste Messung unter diesen Bedingungen; frühere entstanden anders. */
  | 'firstConditions'
  | 'goal'
  /** Ziel erreicht, aber der Abstand ist kleiner als die Messschwankung. */
  | 'goalClose'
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

/** Die Stellung einer Messung ohne vergleichbare frühere. */
export type Standing =
  /** Die erste Messung dieses Tests überhaupt. */
  | 'first'
  /** Erste unter diesen Bedingungen; frühere wurden anders gemessen. */
  | 'firstConditions'
  /** Wird mit keiner anderen verglichen: kein Ausgangswert. */
  | 'notComparable'

/**
 * Die EINE Quelle für den Satz zur Stellung einer Messung (Start,
 * Leistungsprofil, Testwerte, Analyse, Bericht). null: es gibt eine
 * vergleichbare frühere Messung.
 */
export function standingOf(results: StoredResult[], result: StoredResult): Standing | null {
  if (incomparableReason(result)) return 'notComparable'
  if (earlierComparable(results, result).length > 0) return null
  const earlier = results.some((r) => r.testSlug === result.testSlug && r.score != null && r.id !== result.id && notAborted(r) && r.performedAt < result.performedAt)
  return earlier ? 'firstConditions' : 'first'
}

/** Nur bei diesen Lagen gibt es die ruhige Rückmeldung: erste Messung, Ziel oder belegtes Urteil, nie ein blosser Bestwert. */
const CELEBRATED: ReadonlySet<CoreKey> = new Set<CoreKey>(['first', 'firstConditions', 'goal', 'confirmedBetter', 'bestBetter'])

export interface CoreInput {
  assessment: Pick<PerformanceAssessment, 'stage' | 'otherProtocol' | 'confirmation' | 'previousConfirmation' | 'best'> & {
    reliable: Pick<PerformanceAssessment['reliable'], 'verdict' | 'reason'>
  }
  /** Ziel erstmals erreicht: keine frühere Messung erfüllte es, Variante eindeutig. */
  goalReached: boolean
  /** Der Abstand zum Ziel liegt innerhalb der Messschwankung. */
  goalClose?: boolean
  /** Urteil der Messung davor; zählt nur, wenn diese sie bestätigt. */
  previousVerdict: ChangeJudgement | null
  notComparable: boolean
}

export function coreStatement({ assessment: a, goalReached, previousVerdict, goalClose, notComparable }: CoreInput): { key: CoreKey; celebrate: boolean } {
  const key = keyOf()
  return { key, celebrate: CELEBRATED.has(key) }

  function keyOf(): CoreKey {
    if (notComparable) return 'notComparable'
    if (a.stage === 'first') return a.otherProtocol > 0 ? 'firstConditions' : 'first'
    const { verdict, reason } = a.reliable
    const weaker = (a.confirmation === 'confirmed' && verdict === 'worse') || (a.previousConfirmation === 'confirmed' && previousVerdict === 'worse' && verdict !== 'better')
    if (goalReached && !weaker) return goalClose ? 'goalClose' : 'goal'
    if (a.confirmation === 'confirmed' && (verdict === 'better' || verdict === 'worse')) return verdict === 'better' ? 'confirmedBetter' : 'confirmedWorse'
    if (a.previousConfirmation === 'confirmed') {
      // Nie gegen das eigene Urteil dieser Messung.
      if (previousVerdict === 'better' && verdict !== 'worse') return 'confirmedBetter'
      if (previousVerdict === 'worse' && verdict !== 'better') return 'confirmedWorse'
    }
    // Anderes Gerät oder andere Versuchszahl geht vor «bester Wert».
    if (reason === 'equipment' || reason === 'attempts') return 'conditions'
    if (a.best?.isBest && verdict === 'better') return 'bestBetter'
    if (a.best?.isBest && verdict !== 'worse') return a.best.value === a.best.before ? 'bestTie' : 'best'
    if (verdict === 'better' || verdict === 'worse') return verdict
    if (verdict === 'within_noise') return 'noise'
    return 'unknown'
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
