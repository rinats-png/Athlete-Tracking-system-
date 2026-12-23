import type { ActiveWorkout } from '@/domain/activeWorkout'
import { reportedFinish, setsOf } from '@/domain/forgottenWorkout'
import { planTarget, reportCompletion } from '@/domain/pendingReport'
import { parseHrSummary } from '@/domain/workoutResume'
import { diaryKindOf } from '@/features/plan/planText'
import type { SetLoggerState } from '@/features/plan/SetLogger'
import { syncAssignedCompletions } from '@/lib/assignSync'
import type { useAppData } from '@/lib/store/AppDataProvider'

export type Booker = Pick<ReturnType<typeof useAppData>, 'athletes' | 'activeAthleteId' | 'completePlannedSession' | 'addPlanReport' | 'foreign' | 'syncTarget'>

/** Wem die begonnene Einheit gehört und wohin ihre Angaben gehören. */
export function unitPlan(app: Pick<Booker, 'athletes' | 'activeAthleteId'>, unit: ActiveWorkout) {
  // Gibt es die Person hier nicht (mehr), gehören die Angaben trotzdem ihr und nie der gewählten.
  const own = unit.athleteId ?? app.activeAthleteId
  const athlete = app.athletes.find((a) => a.id === own)
  return { athleteId: own, ...planTarget(athlete?.trainingBlocks ?? [], unit) }
}

/** Sätze und Tausche der Einheit, wie die Erledigung sie führt. */
export function unitLog(unit: ActiveWorkout) {
  const logged = (unit.data as { logger?: SetLoggerState }).logger?.swaps ?? []
  return { sets: setsOf(unit.data), swaps: logged.map(({ part, from, to, toName }) => ({ part, from, to, toName })).slice(0, 12), logged }
}

/**
 * Eine begonnene Planeinheit mit eingetragenen Beschwerden oder Rückmeldung
 * speichern: nur die Erledigung trägt diese Angaben, und nur sie sperrt
 * Steigerungen (`domain/adaptation.ts`).
 *
 * `booked`: wie beim Abschluss gespeichert, samt Sätzen. `noted`: der Termin
 * war schon erledigt, die Angaben sind dort ergänzt; die Sätze sichert der
 * Aufrufer. `false`: die Planeinheit gibt es nicht mehr.
 */
export function bookUnit(app: Booker, unit: ActiveWorkout, { rpe, minutes }: { rpe: number; minutes: number }, note: string): 'booked' | 'noted' | false {
  const { athleteId, block, sessionId, slot, day, recorded } = unitPlan(app, unit)
  const report = reportedFinish(unit.data)
  const session = block?.sessions.find((s) => s.id === sessionId)
  if (unit.kind !== 'plan' || !block || !session || !report) return false
  const { sets, swaps, logged } = unitLog(unit)
  const hr = parseHrSummary((unit.data as { hr?: unknown }).hr)
  const completion = { ...reportCompletion(block, { sessionId, slot, day, minutes, sets, swaps, ...report }, rpe), avgHr: hr?.avg ?? null, maxHr: hr?.max ?? null }
  if (recorded) app.addPlanReport(athleteId, block.id, completion)
  else {
    app.completePlannedSession({
      blockId: block.id,
      athleteId,
      sessionId,
      day,
      durationMin: minutes,
      rpe,
      kind: diaryKindOf(session.primaryIntent),
      hr: hr ? { avg: hr.avg, max: hr.max } : null,
      ...report,
      planDay: slot,
      sets,
      swaps,
      title: unit.title,
      substitutions: logged.filter((x) => x.keep).map(({ from, fromName, to, toName }) => ({ from, fromName, to, toName })),
      note,
    })
  }
  if (block.assignmentId) void syncAssignedCompletions({ ...block, completions: [...block.completions, completion] })
  return recorded ? 'noted' : 'booked'
}
