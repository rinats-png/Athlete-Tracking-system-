/**
 * Technik-Rückmeldung im Kamerazähler (R12.8): Einhängepunkte für
 * `CameraCounter` — Überlagerung im Bild, Zusammenfassung nach dem Satz.
 */
import type { TechniqueCriterion } from '@/data/cameraExercises'
import type { CameraVelocityLoss, CounterState } from '@/domain/repCounter'
import type { PlanMode } from '@/domain/planMode'
import { DEFAULT_SETTINGS, finishFeedback, inputFromCounter, type DetectInput, type SetSummary } from '@/domain/feedback'
import { readFeedbackPrefs } from './prefs'

export { CameraFeedback, type FeedbackHandle } from './CameraFeedback'
export { SetFeedbackSummary } from './SetFeedbackSummary'

/**
 * Zusammenfassung des beendeten Satzes; null, wenn sie auf diesem Gerät abgeschaltet ist.
 * `history`: frühere Sätze derselben Regel (R12.9, `pastSetsFromWorkouts`) für den
 * Vergleich «gegen frühere Einheit»; ohne sie entfällt der Abschnitt.
 */
export function setSummaryFor(done: CounterState, loss: CameraVelocityLoss | null, mode: PlanMode, criteria: readonly TechniqueCriterion[], history?: DetectInput['history']): SetSummary | null {
  if (!readFeedbackPrefs().summary) return null
  return finishFeedback({ ...inputFromCounter(done, loss), criteria, ...(history ? { history } : {}) }, { mode, settings: DEFAULT_SETTINGS })
}
