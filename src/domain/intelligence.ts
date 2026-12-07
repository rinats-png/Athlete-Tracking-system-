import { getTest } from '@/data/testCatalog'
import { disciplineById } from '@/data/sportProfiles'
import { personalComparison } from '@/domain/dataQuality'
import { MIN_POINTS_FOR_ERROR, compareResultChronology, type ChangeReport } from '@/domain/change'
import { dueTests } from '@/domain/reminders'
import type { StoredResult } from '@/lib/store/localStore'
import type { ValidatedProfile } from '@/lib/store/schema'
import type { GoalFocusEntry } from '@/domain/goalFocusModel'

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
  intent: GoalFocusEntry['intent'] | null
  target: number | null
  unit: string
  state: GoalState
  direction: 'higher_is_better' | 'lower_is_better'
  baseline: GoalMeasurement | null
  latest: GoalMeasurement | null
  report: Omit<ChangeReport, 'previous'> | null
  declineThreshold: number | null
  missingForError: number
  action: GoalAction
  retestOn: string | null
}

const measurement = (result: StoredResult | null): GoalMeasurement | null => result && ({
  id: result.id, score: result.score, performedAt: result.performedAt,
  protocolVersion: result.protocol?.version ?? null, method: result.protocol?.method ?? null,
})

export function trackedGoalTests(profile: GoalProfile, results: StoredResult[], focus: readonly GoalFocusEntry[] = []): string[] {
  const measured = new Set(results.filter((r) => r.score != null).map((r) => r.testSlug))
  const sports = [profile.disciplineId ?? null, ...(profile.additionalDisciplineIds ?? [])]
  const core = sports.flatMap((id) => disciplineById(id)?.tests ?? [])
    .filter((entry) => entry.role === 'core' && measured.has(entry.slug))
    .map((entry) => entry.slug)
  return [...new Set([...focus.map(({ testSlug }) => testSlug), ...Object.keys(profile.testGoals), ...core])]
}

export function goalSignals(profile: GoalProfile, results: StoredResult[], options: {
  testSlug?: string
  evidence?: StoredResult
  asOf?: Date
  goalFocus?: readonly GoalFocusEntry[]
} = {}) {
  const { testSlug, evidence, asOf = new Date(), goalFocus = [] } = options
  const measuredAt = evidence ? Date.parse(evidence.performedAt) : Infinity
  const cutoff = Math.min(Number.isNaN(measuredAt) ? Infinity : measuredAt, asOf.getTime())
  const snapshot = results.filter((result) => Date.parse(result.performedAt) <= cutoff)
  const tracked = new Set(trackedGoalTests(profile, snapshot, goalFocus))
  const intents = new Map(goalFocus.map(({ testSlug, intent }) => [testSlug, intent]))
  const slugs = testSlug ? new Set([testSlug, ...tracked]) : tracked
  const due = profile.remindersEnabled ? dueTests(snapshot, profile, new Date(cutoff)) : []
  const signals: GoalSignal[] = []

  for (const slug of slugs) {
    const test = getTest(slug)
    if (!test) continue
    const measurements = snapshot.filter((result) => result.testSlug === slug)
    const latest = evidence?.testSlug === slug && Date.parse(evidence.performedAt) <= cutoff
      ? evidence
      : measurements.filter((result) => result.score != null).sort(compareResultChronology).at(-1) ?? null
    const target = profile.testGoals[slug] ?? null
    const intent = intents.get(slug) ?? null

    if (latest?.score == null) {
      signals.push({ slug, intent, target, unit: test.primaryUnit, direction: test.direction, state: 'unmeasured', baseline: null, latest: measurement(latest), report: null, declineThreshold: null, missingForError: MIN_POINTS_FOR_ERROR, action: 'baseline_test', retestOn: null })
      continue
    }

    const { usable, cohort, report, decline } = personalComparison(measurements, latest)
    const retest = due.find((item) => item.slug === slug && item.lastPerformedAt === latest.performedAt)
    let state: GoalState = report.incompatibility ?? (report.verdict === 'unknown_error' ? 'uncertain' : report.verdict)
    if (!usable) state = 'questionable'
    else if (decline) state = 'repeated_decline'

    const action: GoalAction = retest && retest.overdueDays >= 0 ? 'open_retest'
      : state === 'better' || state === 'within_noise' || state === 'repeated_decline' ? 'open_history' : 'review_protocol'

    const { previous, ...facts } = report
    signals.push({ slug, intent, target, unit: test.primaryUnit, direction: test.direction, state, baseline: measurement(previous ?? cohort[0] ?? null), latest: measurement(latest), report: facts, declineThreshold: decline?.detectablePercent ?? null, missingForError: Math.max(0, MIN_POINTS_FOR_ERROR - report.points), action, retestOn: retest?.dueOn ?? null })
  }

  const trackedSignals = signals.filter((signal) => tracked.has(signal.slug))
  const detail = testSlug ? signals.find((signal) => signal.slug === testSlug) : undefined
  const focus = detail && tracked.has(detail.slug) ? detail : null
  const better = focus?.state === 'better' ? focus : trackedSignals.find((signal) => signal.state === 'better')
  const decline = focus?.state === 'repeated_decline' ? focus : trackedSignals.find((signal) => signal.state === 'repeated_decline')
  const pair = better && decline && (!testSlug || (focus && (focus === better || focus === decline))) ? [better, decline] as const : null
  const visible = detail ? [detail, ...(pair?.filter((signal) => signal !== detail) ?? [])] : signals

  return {
    version: 1 as const,
    signals: testSlug && !detail ? [] : visible,
    opposing: pair != null,
    opposingPair: pair,
  }
}
