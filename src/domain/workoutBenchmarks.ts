import { sameRoutineDraft, type RoutineTemplate, type RoutineVersion } from './freeRoutine'
import type { RoutineResult } from '@/lib/store/routineTemplateSchema'

/** Persönliche Trainingsstandards und Rohwerte. Ein Bestwert belegt keine Leistungsänderung. */
export const BENCHMARK_SCORES = ['time', 'reps', 'rounds', 'load', 'distance'] as const
export const BENCHMARK_STATUSES = ['complete', 'capped', 'dnf', 'incomplete'] as const
export const BENCHMARK_VARIANTS = ['standard', 'scaled', 'modified'] as const

export interface BenchmarkProtocol {
  version: number
  procedure: string
  equipment: string
  conditions: string
  score: (typeof BENCHMARK_SCORES)[number]
  capSeconds: number | null
  routine: RoutineTemplate | null
}

export interface BenchmarkAttempt {
  id: string
  day: string
  protocolVersion: number
  variant: (typeof BENCHMARK_VARIANTS)[number]
  conditions: string
  status: (typeof BENCHMARK_STATUSES)[number]
  durationSeconds: number | null
  reps: number | null
  rounds: number | null
  loadKg: number | null
  distanceM: number | null
  workoutId: string | null
  routineResultId?: string | null
  createdAt: string
}

export interface WorkoutBenchmark {
  id: string
  title: string
  disciplineId: string | null
  retestOn: string | null
  protocols: BenchmarkProtocol[]
  attempts: BenchmarkAttempt[]
  updatedAt: string
}

export function amendBenchmark(benchmark: WorkoutBenchmark, values: {
  title: string
  retestOn: string | null
  protocol: Omit<BenchmarkProtocol, 'version'>
  now: string
}): WorkoutBenchmark {
  const { title, retestOn, protocol, now } = values
  const previous = benchmark.protocols.at(-1)!
  const changed = previous.procedure !== protocol.procedure || previous.equipment !== protocol.equipment ||
    previous.conditions !== protocol.conditions || previous.score !== protocol.score || previous.capSeconds !== protocol.capSeconds ||
    JSON.stringify(previous.routine) !== JSON.stringify(protocol.routine)
  return {
    ...benchmark, title, retestOn, updatedAt: now,
    protocols: changed ? [...benchmark.protocols, { ...protocol, version: previous.version + 1 }] : benchmark.protocols,
  }
}

export function scoreFor(
  protocol: BenchmarkProtocol,
  attempt: Pick<BenchmarkAttempt, 'status' | 'durationSeconds' | 'reps' | 'rounds' | 'loadKg' | 'distanceM'>,
): readonly [number, number] | null {
  if (attempt.status !== 'complete') return null
  if (protocol.capSeconds != null && (attempt.durationSeconds == null || attempt.durationSeconds > protocol.capSeconds)) return null
  switch (protocol.score) {
    case 'time': return attempt.durationSeconds == null ? null : [attempt.durationSeconds, 0]
    case 'reps': return attempt.reps == null ? null : [attempt.reps, 0]
    case 'rounds': return attempt.rounds == null || attempt.reps == null ? null : [attempt.rounds, attempt.reps]
    case 'load': return attempt.loadKg == null ? null : [attempt.loadKg, 0]
    case 'distance': return attempt.distanceM == null ? null : [attempt.distanceM, 0]
  }
}

export function comparableAttempts(benchmark: WorkoutBenchmark, reference: BenchmarkAttempt) {
  const protocol = benchmark.protocols.find(({ version }) => version === reference.protocolVersion)
  if (!protocol || scoreFor(protocol, reference) == null) return { best: null, previous: null, count: 0 }
  const eligible = benchmark.attempts.flatMap((attempt) => {
    if (
      attempt.protocolVersion !== protocol.version ||
      attempt.variant !== reference.variant ||
      attempt.conditions !== reference.conditions
    ) return []
    const score = scoreFor(protocol, attempt)
    return score == null ? [] : [{ attempt, score }]
  })
  const compare = (a: (typeof eligible)[number], b: (typeof eligible)[number]) =>
    (protocol.score === 'time' ? a.score[0] - b.score[0] : b.score[0] - a.score[0]) ||
    b.score[1] - a.score[1] || a.attempt.createdAt.localeCompare(b.attempt.createdAt)
  const previous = [...eligible]
    .sort((a, b) => b.attempt.day.localeCompare(a.attempt.day) || b.attempt.createdAt.localeCompare(a.attempt.createdAt))
    .find(({ attempt }) => attempt.id !== reference.id &&
      (attempt.day < reference.day || (attempt.day === reference.day && attempt.createdAt < reference.createdAt)))
  return { best: [...eligible].sort(compare)[0]?.attempt ?? null, previous: previous?.attempt ?? null, count: eligible.length }
}

type ProposedFields = Pick<BenchmarkAttempt, 'day' | 'durationSeconds' | 'rounds' | 'reps' | 'distanceM' | 'variant' | 'status'>

/** Ein Vorschlag aus einem ausdrücklich gewerteten, eindeutig zugeordneten Timerblock. */
export function routineRetestProposal(protocol: BenchmarkProtocol, result: RoutineResult, versions: RoutineVersion[]) {
  const { routine } = protocol
  const ref = result.template
  if (!ref) return null
  const version = versions.find(({ id, routineId }) => id === ref.routineVersionId && routineId === ref.routineId)
  const block = version?.blocks[0]
  if (!routine || !version || !block || version.routineId !== routine.id || !sameRoutineDraft(version, routine) ||
    version.blocks.length !== 1 || block.kind !== 'clock' || result.timedBlocks.length !== 1 || protocol.score === 'load') return null
  const measured = result.timedBlocks[0]
  if (measured.blockIndex !== 0 || measured.timeCapReached || !measured.seconds ||
    (measured.outcome !== 'rx' && measured.outcome !== 'scaled' && measured.outcome !== 'modified') ||
    (protocol.score === 'time' && block.spec.kind !== 'fortime')) return null

  const fields: ProposedFields = {
    day: result.day,
    status: 'complete',
    variant: measured.outcome === 'rx' ? 'standard' : measured.outcome,
    durationSeconds: measured.seconds,
    rounds: protocol.score === 'rounds' ? measured.rounds ?? null : null,
    reps: protocol.score === 'rounds' || protocol.score === 'reps' ? measured.reps ?? null : null,
    distanceM: protocol.score === 'distance' ? measured.distanceM : null,
  }
  if ((fields.rounds ?? 0) > 1_000 || (fields.reps ?? 0) > 25_000 || (fields.distanceM ?? 1) <= 0 ||
    (fields.distanceM ?? 0) > 250_000 || scoreFor(protocol, { ...fields, loadKg: null }) == null) return null
  return { fields, routineVersion: version.ordinal }
}
