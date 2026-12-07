import { localDay } from './calendar'
import type { RaceBaseline } from './competitionLab'
import type { WorkoutBenchmark, BenchmarkAttempt } from './workoutBenchmarks'
import type { StoredActivity, StoredDiaryEntry, StoredDiarySession, StoredMotionEntry, StoredResult, StoredWorkout } from '@/lib/store/localStore'
import type { RoutineResult } from '@/lib/store/routineTemplateSchema'

export const TIMELINE_CATEGORIES = ['training', 'test', 'benchmark', 'competition', 'video'] as const
export type TimelineCategory = (typeof TIMELINE_CATEGORIES)[number]

export type TimelineEntry = { key: string; day: string; instant?: string } & (
  | { category: 'training'; source: 'routine'; record: RoutineResult }
  | { category: 'training'; source: 'workout'; record: StoredWorkout }
  | { category: 'training'; source: 'diary'; record: StoredDiarySession }
  | { category: 'training'; source: 'activity'; record: StoredActivity }
  | { category: 'test'; record: StoredResult }
  | { category: 'benchmark'; record: BenchmarkAttempt; benchmark: WorkoutBenchmark }
  | { category: 'competition'; record: RaceBaseline }
  | { category: 'video'; record: StoredMotionEntry }
)

/** Reine Leseansicht auf bereits zugängliche Quellen des aktiven Athleten. */
export function activityTimeline({
  routines, workouts, diary, activities, results, benchmarks, baselines, motion,
}: {
  routines: readonly RoutineResult[]
  workouts: readonly StoredWorkout[]
  diary: readonly StoredDiaryEntry[]
  activities: readonly StoredActivity[]
  results: readonly StoredResult[]
  benchmarks: readonly WorkoutBenchmark[]
  baselines: readonly RaceBaseline[]
  motion: readonly StoredMotionEntry[]
}): TimelineEntry[] {
  const routineSessions = new Set(routines.map(({ diarySessionId }) => diarySessionId))
  const linkedSessions = new Set(routineSessions)
  for (const { diarySessionId } of workouts) if (diarySessionId) linkedSessions.add(diarySessionId)

  const timeline: TimelineEntry[] = [
    ...routines.map((record): TimelineEntry => ({
      category: 'training', source: 'routine', key: `routine:${record.id}`, day: record.day, record,
    })),
    ...workouts.flatMap((record): TimelineEntry[] => record.diarySessionId && routineSessions.has(record.diarySessionId) ? [] : [{
      category: 'training', source: 'workout', key: `workout:${record.id}`, day: record.day, record,
    }]),
    ...diary.flatMap(({ id, day, sessions }) => sessions.flatMap((record): TimelineEntry[] => linkedSessions.has(record.id) ? [] : [{
      category: 'training', source: 'diary', key: `diary:${id}:${record.id}`, day, record,
    }])),
    ...activities.map((record): TimelineEntry => ({
      category: 'training', source: 'activity', key: `activity:${record.id}`, day: record.day, instant: record.startedAt, record,
    })),
    ...results.map((record): TimelineEntry => ({
      category: 'test', key: `test:${record.id}`, day: localDay(record.performedAt), instant: record.performedAt, record,
    })),
    ...benchmarks.flatMap((benchmark) => benchmark.attempts.map((record): TimelineEntry => ({
      category: 'benchmark', key: `benchmark:${benchmark.id}:${record.id}`, day: record.day, record, benchmark,
    }))),
    ...baselines.map((record): TimelineEntry => ({
      category: 'competition', key: `competition:${record.id}`, day: record.day, record,
    })),
    ...motion.map((record): TimelineEntry => ({
      category: 'video', key: `video:${record.id}`, day: localDay(record.measuredAt), instant: record.measuredAt, record,
    })),
  ]
  return timeline.sort((a, b) => b.day.localeCompare(a.day) ||
    (b.instant ? Date.parse(b.instant) : 0) - (a.instant ? Date.parse(a.instant) : 0) ||
    a.key.localeCompare(b.key))
}
