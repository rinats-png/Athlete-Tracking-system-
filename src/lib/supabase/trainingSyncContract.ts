import { z } from 'zod'
import { MAX_FREE_EXERCISES } from '@/domain/freeSession'
import { MAX_ROUTINE_BLOCKS } from '@/domain/freeRoutine'
import { routineResultSchema, routineTemplateSchema } from '@/lib/store/routineTemplateSchema'
import { trainingContextSchema } from '@/lib/store/trainingContextSchema'
import { competitionLabSchema, workoutBenchmarkSchema } from '@/lib/store/workoutBenchmarkSchema'

/** Vertragsentwurf. Kein Import in den produktiven Transport, kein aktivierter Endpunkt. */
export const TRAINING_SYNC_PROTOCOL = 1
export const FIRST_TRAINING_SYNC_SCHEMA = 49
export const TRAINING_SYNC_MAX_BATCH = 32
export const TRAINING_SYNC_MAX_BATCH_BYTES = 256 * 1024

const id = z.string().regex(/^[A-Za-z0-9_-]{1,160}$/)
const revision = z.int().nonnegative()
const ordinal = z.int().positive().max(1000)
const timestamp = z.iso.datetime({ offset: true })
const day = z.iso.date()
const routine = routineTemplateSchema.shape
const [strengthBlock, clockBlock, runBlock] = routine.blocks.element.options
const routineBlocks = z.array(z.discriminatedUnion('kind', [
  z.strictObject({
    ...strengthBlock.pick({ kind: true, name: true, group: true }).shape,
    picks: z.array(strengthBlock.shape.picks.element.pick({
      exerciseId: true, name: true, sets: true, reps: true, weightKg: true, restS: true,
    })).min(1).max(MAX_FREE_EXERCISES),
  }),
  z.strictObject({
    ...clockBlock.pick({ kind: true, name: true, preset: true, tasks: true, intervalTasks: true }).shape,
    spec: clockBlock.shape.spec.pick({ kind: true, workS: true, restS: true, rounds: true, warnS: true, prepS: true }),
  }),
  runBlock.pick({ kind: true, name: true, targetM: true, targetMin: true }),
])).min(1).max(MAX_ROUTINE_BLOCKS)
const routineSnapshot = z.strictObject({ id: routine.id, title: routine.title, blocks: routineBlocks })
const result = routineResultSchema.shape
const benchmark = workoutBenchmarkSchema.shape
const protocol = benchmark.protocols.element.shape
const attempt = benchmark.attempts.element.shape
const competition = competitionLabSchema.shape
const baseline = competition.baselines.element.shape
const split = baseline.splits.element.shape
const pathway = competition.pathways.element.shape
const context = trainingContextSchema.shape

export const trainingSyncPayloads = {
  'training-context': z.strictObject({
    days: context.days, fixedDays: context.fixedDays, minutes: context.minutes,
    testGear: context.testGear, trainingGear: context.trainingGear,
    // Beide lokalen Profilzusätze benötigen dieselbe ausdrückliche Freigabe für den Remote-Umfang.
    goalFocus: context.goalFocus,
    dayMinutes: context.dayMinutes,
  }),
  routine: z.strictObject({ title: routine.title, headVersionId: id, archived: z.boolean() }),
  'routine-version': z.strictObject({
    routineId: id, ordinal, createdAt: timestamp.nullable(), title: routine.title, blocks: routineBlocks,
  }),
  'block-result': z.strictObject({
    day, title: result.title, durationMin: result.durationMin, rpe: result.rpe,
    diarySessionId: id,
    template: z.strictObject({ routineId: id, routineVersionId: id }).nullable(),
    strengthBlocks: result.strengthBlocks,
    timedBlocks: z.array(result.timedBlocks.element.pick({
      blockIndex: true, title: true, seconds: true, timeCapReached: true, outcome: true,
      intervals: true, distanceM: true, rounds: true, reps: true,
    })).max(MAX_ROUTINE_BLOCKS),
  }),
  benchmark: z.strictObject({
    title: benchmark.title, disciplineId: benchmark.disciplineId, retestOn: benchmark.retestOn,
  }),
  'benchmark-protocol': z.strictObject({
    benchmarkId: id, ordinal: protocol.version, procedure: protocol.procedure, equipment: protocol.equipment,
    conditions: protocol.conditions, score: protocol.score, capSeconds: protocol.capSeconds,
    routineVersionId: id.nullable(), routineSnapshot: routineSnapshot.nullable(),
  }),
  'benchmark-attempt': z.strictObject({
    benchmarkId: id, protocolId: id, day, variant: attempt.variant, conditions: attempt.conditions, status: attempt.status,
    durationSeconds: attempt.durationSeconds, reps: attempt.reps, rounds: attempt.rounds, loadKg: attempt.loadKg,
    distanceM: attempt.distanceM, workoutId: id.nullable(), routineResultId: id.nullable(), createdAt: timestamp,
  }),
  'competition-profile': z.strictObject({
    season: competition.season, format: competition.format, division: competition.division,
    goalSeconds: competition.goalSeconds,
  }),
  'competition-baseline': z.strictObject({
    profileId: id, day, title: baseline.title, season: baseline.season, format: baseline.format,
    division: baseline.division, resultId: id.nullable(),
  }),
  'competition-split': z.strictObject({
    baselineId: id, segment: split.segment, source: split.source, seconds: split.seconds,
    distanceM: split.distanceM, loadKg: split.loadKg, context: split.context,
  }),
  pathway: z.strictObject({
    profileId: id, title: pathway.title, basisId: id.nullable(), linkedBlockId: id.nullable(),
    retestOn: pathway.retestOn, nextTestSlug: pathway.nextTestSlug,
    completionOn: pathway.completionOn, retestedOn: pathway.retestedOn,
  }),
}

export type TrainingSyncKind = keyof typeof trainingSyncPayloads
export type TrainingSyncEntity = {
  [Kind in TrainingSyncKind]: { kind: Kind; id: string; payload: z.infer<(typeof trainingSyncPayloads)[Kind]> }
}[TrainingSyncKind]

export type TrainingSyncKey = Pick<TrainingSyncEntity, 'kind' | 'id'>
export type TrainingSyncRow = (TrainingSyncEntity | (TrainingSyncKey & { payload: null })) & { revision: number }

const kind = z.custom<TrainingSyncKind>((entry) => typeof entry === 'string' && Object.hasOwn(trainingSyncPayloads, entry))
const mutation = z.strictObject({
  kind, id, expectedRevision: revision.nullable(), payload: z.json(),
})

export const trainingSyncClient = z.strictObject({
  protocolVersion: z.literal(TRAINING_SYNC_PROTOCOL),
  clientSchemaVersion: z.int().min(FIRST_TRAINING_SYNC_SCHEMA),
})

export const trainingSyncKey = z.strictObject({ poolId: id, athleteId: id })
export type TrainingSyncScope = z.infer<typeof trainingSyncKey>

export const trainingSyncBatch = z.strictObject({
  ...trainingSyncClient.shape,
  ...trainingSyncKey.shape,
  accountEpoch: id,
  basisRevision: revision,
  operationId: id,
  mutations: z.array(mutation).min(1).max(TRAINING_SYNC_MAX_BATCH),
})
export type TrainingSyncBatch = z.infer<typeof trainingSyncBatch>

/** Kanonische JSON-Form für Replay und strikte Prüfung auch verschachtelter Felder. */
export function canonicalSyncJson(value: z.infer<ReturnType<typeof z.json>>): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(canonicalSyncJson).join(',')}]`
  return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonicalSyncJson(value[key])}`).join(',')}}`
}

export function decodeTrainingSyncPayload<Kind extends TrainingSyncKind>(kind: Kind, payload: z.infer<ReturnType<typeof z.json>>): z.infer<(typeof trainingSyncPayloads)[Kind]> | null {
  const parsed = trainingSyncPayloads[kind].safeParse(payload)
  if (!parsed.success) return null
  // Bestehende lokale Teilschemata können beim Lesen zusätzliche Schlüssel streichen.
  // Auf der Leitung wird ein solcher Eingang zurückgewiesen, damit keiner davon gespeichert wird.
  if (canonicalSyncJson(parsed.data) !== canonicalSyncJson(payload)) return null
  return parsed.data as z.infer<(typeof trainingSyncPayloads)[Kind]>
}
