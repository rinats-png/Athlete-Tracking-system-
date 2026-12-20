/**
 * Technik-Rückmeldung im Kamerazähler (R12.8): Einhängepunkte für
 * `CameraCounter` — Überlagerung im Bild, Zusammenfassung nach dem Satz.
 */
import type { TechniqueCriterion } from '@/data/cameraExercises'
import type { CameraVelocityLoss, CounterState } from '@/domain/repCounter'
import type { PlanMode } from '@/domain/planMode'
import { DEFAULT_SETTINGS, finishFeedback, inputFromCounter, type DetectInput, type SetSummary } from '@/domain/feedback'
import { tempoBandsFor } from '@/domain/repTempo'
import type { ReferenceRepsV1 } from '@/domain/referenceReps'
import { readFeedbackPrefs } from './prefs'

export { CameraFeedback, type FeedbackHandle } from './CameraFeedback'
export { SetFeedbackSummary } from './SetFeedbackSummary'
export { attemptText, cycleReasonText, lossLineText, referenceLineText, rejectedReasonText, referenceSummaryLines, tempoLineText, unitValue } from './hintText'

/**
 * Zusammenfassung des beendeten Satzes; null, wenn sie auf diesem Gerät abgeschaltet ist.
 * `history`: frühere Sätze derselben Regel (R12.9, `pastSetsFromWorkouts`) für den
 * Vergleich «gegen frühere Einheit»; ohne sie entfällt der Abschnitt.
 * `biomech`: Merkmale je Wiederholung, Beobachtungen und Familien aus R12.6
 * (`domain/biomech`); die Engine prüft sie gegen den Vertrag.
 * Die Messunsicherheit der Tempokenngrößen (R12.19c) wird hier einmal je Satz gerechnet.
 * `reference`: eigene Referenzwiederholungen aus der Kalibrierung (R12.19c) für
 * diese Übung, Ansicht und dieses Modell; ohne sie entfällt der Vergleich.
 */
export function setSummaryFor(done: CounterState, loss: CameraVelocityLoss | null, mode: PlanMode, criteria: readonly TechniqueCriterion[], history?: DetectInput['history'], biomech?: Pick<DetectInput, 'repFeatures' | 'observations' | 'families'>, reference?: ReferenceRepsV1 | null): SetSummary | null {
  if (!readFeedbackPrefs().summary) return null
  return finishFeedback({ ...inputFromCounter(done, loss), tempoBands: tempoBandsFor(done), reference: reference ?? null, criteria, ...(history ? { history } : {}), ...(biomech ?? {}) }, { mode, settings: DEFAULT_SETTINGS })
}
