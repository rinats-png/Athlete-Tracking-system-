import type { RatingContext } from '@/domain/referenceSelection'
import { judgedBetween } from '@/domain/performanceAssessment'
import { comparableResults, type ChangeJudgement } from '@/domain/change'
import { getTest } from '@/data/testCatalog'
import type { StoredResult } from '@/lib/store/localStore'
import { incomparableReason } from '@/domain/protocolMatch'
import { comparableByProtocol } from '@/domain/protocolRevision'
import { procedureKeys, roundCount, sameProtocol, statedMethod } from '@/domain/protocolMatch'
import { comparedVariant } from '@/domain/testVariants'

/**
 * Der selbst gesetzte Zielwert eines Tests.
 *
 * Warum das eigene Ziel und nicht «Elite»: für die meisten Sportarten haben
 * wir gar keine Elitereferenz, es stünde also fast nirgends etwas. Und ein
 * Fortschrittsbalken auf einen fremden Bestwert ist bei Jugendlichen ein
 * Anreiz, den diese App nicht setzt. Ein selbst gesetztes Ziel ist
 * erreichbar, und der Fortschritt darauf ist eine ehrliche Aussage: er misst
 * den eigenen Weg, nicht den Abstand zu jemand anderem.
 *
 * Gerechnet wird vom Ausgangspunkt, nicht von null. «72 % erreicht» heisst:
 * 72 % der Strecke zwischen deiner ersten Messung und deinem Ziel. Von null
 * gerechnet stünde bei einer Sprintzeit von 3,4 s mit Ziel 3,2 s immer über
 * 90 %, und der Balken wäre bedeutungslos.
 */

/** Ein Zielwert oder ein Zielbereich (Grenzen eingeschlossen), in der Einheit des Tests. */
export type Goal = number | { min: number; max: number }

export interface GoalProgress {
  /** Der Zielwert; bei einem Bereich die Grenze, die dem Stand am nächsten liegt. */
  goal: number
  /** Der gesetzte Zielbereich; `null` bei einem Einzelziel. */
  range: { min: number; max: number } | null
  current: number
  /** Die erste vergleichbare Messung — der Ausgangspunkt der Strecke. */
  start: number
  /** Vergleichbare Messungen, auf denen der Stand beruht. */
  count: number
  /**
   * 0–100, geklemmt; 100 nur, wenn erreicht. `null`, wenn es keine Strecke gibt: nur eine Messung oder
   * das Ziel war schon bei der ersten erfüllt.
   */
  percent: number | null
  reached: boolean
  /** Schon die erste Messung erfüllte das Ziel: kein Fortschritt darauf, nur ein Stand. */
  metAtStart: boolean
  /** Was in der Einheit des Tests noch fehlt; 0 wenn erreicht. */
  remaining: number
  /** Auf welcher Seite eines Zielbereichs der Stand liegt; `null` bei Einzelziel oder im Bereich. */
  side: 'below' | 'above' | null
  /**
   * Ist die Veränderung seit der ersten Messung mehr als Schwankung? Dieselbe
   * Regel wie überall (`change.ts`); `null` bei nur einer Messung. Der Balken
   * zeigt Zahlen, dieses Feld sagt, was sie tragen.
   */
  sinceStart: ChangeJudgement | null
}

const round2 = (v: number) => Math.round(v * 100) / 100

/** Wie weit ein Wert vom Ziel entfernt ist; 0 heisst erfüllt. */
function distance(value: number, goal: Goal, lower: boolean): number {
  if (typeof goal !== 'number') return Math.max(0, goal.min - value, value - goal.max)
  return Math.max(0, lower ? value - goal : goal - value)
}

const validGoal = (goal: Goal | undefined): goal is Goal =>
  goal != null &&
  (typeof goal === 'number' ? Number.isFinite(goal) : Number.isFinite(goal.min) && Number.isFinite(goal.max) && goal.min <= goal.max)

/**
 * Fortschritt auf das Ziel. `null`, wenn kein Ziel gesetzt ist oder es zu
 * diesem Test noch keine vergleichbare Messung gibt.
 */
export function goalProgress(
  results: StoredResult[],
  testSlug: string,
  goal: Goal | undefined,
  context?: RatingContext,
): GoalProgress | null {
  const test = getTest(testSlug)
  if (!test || !validGoal(goal)) return null

  // Abgebrochene Messungen zählen weder als Start noch als Stand.
  const series = comparableResults(results.filter(notAborted), testSlug).filter((r) => incomparableReason(r) == null)
  if (series.length === 0) return null

  const first = series[0]
  const latest = series[series.length - 1]
  const start = first.score as number
  const current = latest.score as number
  const lower = test.direction === 'lower_is_better'

  const before = distance(start, goal, lower)
  const now = distance(current, goal, lower)
  const reached = now === 0
  const metAtStart = before === 0
  // Rückschritt gegenüber dem Start zählt als 0, nicht als negativer Balken.
  const percent =
    series.length < 2 || metAtStart ? null : reached ? 100 : Math.max(0, Math.min(99, Math.round(((before - now) / before) * 100)))

  const range = typeof goal === 'number' ? null : goal

  return {
    goal: typeof goal === 'number' ? goal : current < (goal.min + goal.max) / 2 ? goal.min : goal.max,
    range,
    current,
    start,
    count: series.length,
    percent,
    reached,
    metAtStart,
    remaining: round2(now),
    side: !range || reached ? null : current < range.min ? 'below' : 'above',
    sinceStart: series.length < 2 ? null : judgedBetween(results, latest, [first], context).verdict,
  }
}

/**
 * Liegt der Test in nachweislich verschiedenen Ausführungen vor (andere Last,
 * Strecke, Seite, Variante, Rundenzahl oder ein anderes angegebenes
 * Messverfahren)? Das Ziel wird je Test gespeichert, nicht je Ausführung; dann
 * ist offen, für welche es gilt, und «erreicht» wäre unbelegt.
 *
 * Nur Angegebenes zählt: Fehlt eine Angabe, ist eine Messung vermerkt oder
 * abgebrochen, ändert das am Ziel nichts.
 */
export function goalVariantUnclear(results: StoredResult[], result: StoredResult): boolean {
  const all = results.filter(
    (r) => r.testSlug === result.testSlug && r.score != null && (r.id === result.id || (!r.protocol?.abortReason?.trim() && !r.protocol?.deviation?.trim())),
  )
  const differ = (read: (r: StoredResult) => unknown) => new Set(all.map(read).filter((v) => v != null)).size > 1
  return differ(statedMethod) || differ(roundCount) || procedureKeys(result.testSlug).some((key) => differ((r) => comparedVariant(r.values, key)))
}

/** Ein abgebrochener Versuch ist kein Stand: er erfüllt nichts und ersetzt nichts. */
export const notAborted = (r: StoredResult): boolean => !r.protocol?.abortReason?.trim()

/** Messungen dieses Tests, die nicht wie `result` erfasst sind und deshalb für sein Ziel nicht zählen. */
export function goalOtherCount(results: StoredResult[], result: StoredResult): number {
  return results.filter((r) => r.testSlug === result.testSlug && r.score != null && r.id !== result.id && notAborted(r) && !sameProtocol(r, result)).length
}

/**
 * Ist dieser Zielwert überhaupt plausibel?
 *
 * Ein Ziel, das schlechter ist als der aktuelle Wert, ist fast immer ein
 * Vertipper — bei Tests, wo kleiner besser ist, verwechselt man leicht die
 * Richtung. Die App weist darauf hin, verbietet es aber nicht: nach einer
 * Verletzung kann ein niedrigeres Ziel richtig sein.
 */
export function goalLooksReversed(
  results: StoredResult[],
  testSlug: string,
  goal: number,
): boolean {
  const test = getTest(testSlug)
  const latest = comparableByProtocol(results.filter(notAborted))
    .filter((r) => r.testSlug === testSlug && r.score != null && incomparableReason(r) == null)
    .sort((a, b) => b.performedAt.localeCompare(a.performedAt))[0]
  if (!test || !latest || latest.score == null) return false
  return test.direction === 'lower_is_better' ? goal > latest.score : goal < latest.score
}
