/**
 * Die Engine in zwei Aufrufen (R12.8):
 *
 * - `stepFeedback` im Satz (bei jeder neuen Wiederholung bzw. jedem nicht
 *   gezählten Zyklus, dazu etwa sekündlich für das Licht): erkennen und
 *   planen; liefert höchstens einen Hinweis.
 * - `finishFeedback` nach dem Satz: Zusammenfassung mit allen belegten
 *   Hinweisen.
 *
 * Der Planungszustand gilt für einen Satz (`startFeedback` je Satz).
 *
 * Rein.
 */
import { isDegreeMeasure } from '@/data/cameraExercises'
import { counterQuality, type CameraVelocityLoss, type CounterState } from '@/domain/repCounter'
import type { PlanMode } from '@/domain/planMode'
import { detectHints, type DetectInput, type Detection } from './detect'
import { planHints, startPlan, type PlanContext, type PlanState } from './plan'
import { summarizeSet, type SetSummary } from './summary'
import type { FeedbackSettings, HeldHint, PlannedHint } from './types'

export interface FeedbackState {
  plan: PlanState
}

export const startFeedback = (): FeedbackState => ({ plan: startPlan() })

/** Eingang aus dem Zählerzustand; den Tempoverlust rechnet der Aufrufer (er ist teuer und schon da). */
export function inputFromCounter(state: CounterState, velocityLoss: CameraVelocityLoss | null): DetectInput {
  return {
    rule: state.rule,
    reps: state.reps.reps,
    skipped: state.reps.skipped,
    noise: counterQuality(state).noiseDeg,
    velocityLoss,
    t: state.reps.lastT ?? undefined,
  }
}

export function stepFeedback(state: FeedbackState, input: DetectInput, ctx: Omit<PlanContext, 'criteria'>): { state: FeedbackState; emit: PlannedHint[]; held: HeldHint[]; detection: Detection } {
  const detection = detectHints(input)
  const r = planHints(state.plan, detection.candidates, { ...ctx, criteria: input.criteria })
  return { state: { plan: r.state }, emit: r.emit, held: r.held, detection }
}

export function finishFeedback(input: DetectInput, o: { mode: PlanMode; settings: FeedbackSettings; unit?: 'deg' | 'percent' }): SetSummary {
  const detection = detectHints(input)
  const t = input.t ?? input.reps.at(-1)?.endT ?? 0
  const { emit } = planHints(startPlan(), detection.candidates, { t, moment: 'afterSet', strain: 'normal', mode: o.mode, settings: o.settings, criteria: input.criteria })
  const unit = o.unit ?? (isDegreeMeasure(input.rule.count) ? 'deg' : 'percent')
  return summarizeSet({ ruleId: input.rule.id, firstPhase: input.rule.firstPhase ?? null, tempoBands: input.tempoBands ?? null, reference: input.reference ?? null, noise: input.noise, unit, reps: input.reps, skipped: input.skipped, velocityLoss: input.velocityLoss, detection, hints: emit })
}
