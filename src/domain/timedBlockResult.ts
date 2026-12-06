/** Classifications selected by the athlete. A timer alone never supplies a score. */
export const TIMED_BLOCK_OUTCOMES = ['unscored', 'rx', 'scaled', 'modified', 'dnf', 'capped'] as const
export type TimedBlockOutcome = (typeof TIMED_BLOCK_OUTCOMES)[number]

export const INTERVAL_MARKS = ['complete', 'incomplete', 'skipped'] as const
export type IntervalMark = (typeof INTERVAL_MARKS)[number]
export const INTERVAL_STATUSES = [...INTERVAL_MARKS, 'unrecorded', 'notStarted'] as const
export type IntervalResult = { round: number; task: string; status: (typeof INTERVAL_STATUSES)[number] }

export function intervalResults(tasks: string[], marks: Partial<Record<number, IntervalMark>>, latestStarted: number): IntervalResult[] {
  return tasks.flatMap((task, index) => {
    if (!task) return []
    const round = index + 1
    return [{ round, task, status: marks[round] ?? (round <= latestStarted ? 'unrecorded' : 'notStarted') }]
  })
}
