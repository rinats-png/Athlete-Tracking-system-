import { getTest } from '@/data/testCatalog'
import { disciplineById } from '@/data/sportProfiles'
import { assessQuality } from '@/domain/dataQuality'
import { changeReport, comparableResults, deviceOf, MIN_POINTS_FOR_ERROR, repeatedDecline, type ChangeReport } from '@/domain/change'
import { dueTests } from '@/domain/reminders'
import type { StoredResult } from '@/lib/store/localStore'
import type { ValidatedProfile } from '@/lib/store/schema'

export type GoalProfile = Pick<ValidatedProfile, 'testGoals' | 'remindersEnabled' | 'reminderIntervalDays'>
  & Partial<Pick<ValidatedProfile, 'disciplineId' | 'additionalDisciplineIds'>>
export type GoalState = 'unmeasured' | 'first' | 'questionable' | 'uncertain' | 'within_noise' | 'better' | 'worse' | 'repeated_decline' | NonNullable<ChangeReport['incompatibility']>
export type GoalAction = 'baseline_test' | 'review_protocol' | 'open_retest' | 'open_history'

interface GoalMeasurement {
  id: string
  score: number | null
  performedAt: string
  protocolVersion: string | null
  method: string | null
}

export interface GoalSignal {
  slug: string
  target: number | null
  unit: string
  state: GoalState
  direction: 'higher_is_better' | 'lower_is_better'
  baseline: GoalMeasurement | null
  latest: GoalMeasurement | null
  report: Omit<ChangeReport, 'previous'> | null
  missingForError: number
  action: GoalAction
  retestOn: string | null
}

const measurement = (result: StoredResult | null): GoalMeasurement | null => result && ({
  id: result.id, score: result.score, performedAt: result.performedAt,
  protocolVersion: result.protocol?.version ?? null, method: result.protocol?.method ?? null,
})

export function trackedGoalTests(profile: GoalProfile, results: StoredResult[]): string[] {
  const measured = new Set(results.filter((r) => r.score != null).map((r) => r.testSlug))
  const sports = [profile.disciplineId ?? null, ...(profile.additionalDisciplineIds ?? [])]
  const core = sports.flatMap((id) => disciplineById(id)?.tests ?? [])
    .filter((entry) => entry.role === 'core' && measured.has(entry.slug))
    .map((entry) => entry.slug)
  return [...new Set([...Object.keys(profile.testGoals), ...core])]
}

export function goalSignals(profile: GoalProfile, results: StoredResult[], options: { testSlug?: string; evidence?: StoredResult; asOf?: Date } = {}) {
  const { testSlug, evidence, asOf = new Date() } = options
  const slugs = testSlug ? [testSlug] : trackedGoalTests(profile, results)
  const due = profile.remindersEnabled ? dueTests(results, profile, asOf) : []
  const signals: GoalSignal[] = []

  for (const slug of slugs) {
    const test = getTest(slug)
    if (!test) continue
    const measurements = results.filter((r) => r.testSlug === slug && (evidence ? r.performedAt <= evidence.performedAt : Date.parse(r.performedAt) <= asOf.getTime()))
    const latest = evidence?.testSlug === slug ? evidence : measurements.filter((r) => r.score != null).sort((a, b) => b.performedAt.localeCompare(a.performedAt))[0] ?? null
    const target = profile.testGoals[slug] ?? null

    if (latest?.score == null) {
      signals.push({ slug, target, unit: test.primaryUnit, direction: test.direction, state: 'unmeasured', baseline: null, latest: measurement(latest), report: null, missingForError: MIN_POINTS_FOR_ERROR, action: 'baseline_test', retestOn: null })
      continue
    }

    const isUsable = (r: StoredResult) => assessQuality(r).status !== 'questionable'
    const history = measurements.filter((r) => r.id !== latest.id && r.performedAt < latest.performedAt && isUsable(r))
    const report = changeReport(history, latest, 'baseline')
    const cohort = comparableResults([...history, latest].filter(isUsable), slug, deviceOf(latest))
    const retest = due.find((item) => item.slug === slug && item.lastPerformedAt === latest.performedAt)
    let state: GoalState = report.incompatibility ?? (report.verdict === 'unknown_error' ? 'uncertain' : report.verdict)
    if (!isUsable(latest)) state = 'questionable'
    else if (repeatedDecline(cohort, test.direction === 'lower_is_better')) state = 'repeated_decline'

    const action: GoalAction = retest && retest.overdueDays >= 0 ? 'open_retest'
      : state === 'better' || state === 'within_noise' || state === 'repeated_decline' ? 'open_history' : 'review_protocol'

    const { previous, ...facts } = report
    signals.push({ slug, target, unit: test.primaryUnit, direction: test.direction, state, baseline: measurement(previous ?? cohort[0] ?? null), latest: measurement(latest), report: facts, missingForError: Math.max(0, MIN_POINTS_FOR_ERROR - report.points), action, retestOn: retest?.dueOn ?? null })
  }

  return {
    version: 1 as const,
    signals,
    opposing: signals.some((signal) => signal.state === 'better') && signals.some((signal) => signal.state === 'repeated_decline'),
  }
}
