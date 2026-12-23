import type { ActiveWorkout } from '@/domain/activeWorkout'
import { localDay } from '@/domain/diary'
import { reportedFinish, setsOf } from '@/domain/forgottenWorkout'
import { isRecordedCompletion, planDayFor } from '@/domain/trainingBlock'
import { parseHrSummary } from '@/domain/workoutResume'
import { diaryKindOf } from '@/features/plan/planText'
import type { SetLoggerState } from '@/features/plan/SetLogger'
import { syncAssignedCompletions } from '@/lib/assignSync'
import type { useAppData } from '@/lib/store/AppDataProvider'

/**
 * Eine begonnene Planeinheit mit eingetragenen Beschwerden oder Rückmeldung
 * wie beim Abschluss speichern: nur die Erledigung trägt diese Angaben, und
 * nur sie sperrt Steigerungen (`domain/adaptation.ts`). Die Einheit gilt
 * damit im Plan als erledigt. `false`: keine passende Planeinheit, oder ihr
 * Termin ist schon erledigt; dann sichert der Aufrufer nur ins Trainingslog.
 */
export function bookUnit(app: Pick<ReturnType<typeof useAppData>, 'athletes' | 'activeAthleteId' | 'completePlannedSession'>, unit: ActiveWorkout, { rpe, minutes }: { rpe: number; minutes: number }, note: string): boolean {
  const query = new URLSearchParams(unit.path.split('?')[1] ?? '')
  const sessionId = query.get('s')
  const athlete = app.athletes.find((a) => a.id === unit.athleteId) ?? app.athletes.find((a) => a.id === app.activeAthleteId)
  const block = athlete?.trainingBlocks.find((b) => b.sessions.some((s) => s.id === sessionId))
  const session = block?.sessions.find((s) => s.id === sessionId)
  const report = reportedFinish(unit.data)
  if (unit.kind !== 'plan' || !athlete || !block || !session || !report) return false
  const day = localDay(new Date(unit.lastActiveAt ?? unit.startedAt))
  const planDay = planDayFor(block, query.get('d') ?? day, day)
  if (isRecordedCompletion(block, { sessionId: session.id, day, durationMin: minutes, rpe, diarySessionId: null, avgHr: null, maxHr: null, feedback: null, pain: false, planDay, sets: [], swaps: [] })) return false
  const data = unit.data as { logger?: SetLoggerState; hr?: unknown }
  const hr = parseHrSummary(data.hr)
  const sets = setsOf(unit.data)
  const logged = data.logger?.swaps ?? []
  const swaps = logged.map(({ part, from, to, toName }) => ({ part, from, to, toName }))
  const completion = { sessionId: session.id, day, durationMin: minutes, rpe, diarySessionId: null, avgHr: hr?.avg ?? null, maxHr: hr?.max ?? null, ...report, planDay, sets, swaps }
  app.completePlannedSession({
    blockId: block.id,
    athleteId: athlete.id,
    sessionId: session.id,
    day,
    durationMin: minutes,
    rpe,
    kind: diaryKindOf(session.primaryIntent),
    hr: hr ? { avg: hr.avg, max: hr.max } : null,
    ...report,
    planDay: query.get('d'),
    sets,
    swaps,
    title: unit.title,
    substitutions: logged.filter((x) => x.keep).map(({ from, fromName, to, toName }) => ({ from, fromName, to, toName })),
    note,
  })
  if (block.assignmentId) void syncAssignedCompletions({ ...block, completions: [...block.completions, completion] })
  return true
}
