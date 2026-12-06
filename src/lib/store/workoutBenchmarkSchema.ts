import { z } from 'zod'
import { routineTemplateSchema } from './routineTemplateSchema'
import { BENCHMARK_SCORES, BENCHMARK_STATUSES, BENCHMARK_VARIANTS, scoreFor } from '@/domain/workoutBenchmarks'
import { HYROX_SEGMENTS, SPLIT_SOURCES } from '@/domain/competitionLab'

const id = z.string().min(1).max(160)
const day = z.iso.date()
const timestamp = z.iso.datetime({ offset: true })
const version = z.int().min(1).max(100)
const seconds = z.int().min(1).max(86_400)
const kilograms = z.number().min(0).max(1000)
const metres = z.number().positive().max(250_000)
const protocol = z.object({
  version,
  procedure: z.string().trim().min(1).max(1200),
  equipment: z.string().trim().max(200),
  conditions: z.string().trim().min(1).max(200),
  score: z.enum(BENCHMARK_SCORES),
  capSeconds: seconds.nullable(),
  routine: routineTemplateSchema.nullable().default(null),
})
const attempt = z.object({
  id,
  day,
  protocolVersion: version,
  variant: z.enum(BENCHMARK_VARIANTS),
  conditions: z.string().trim().min(1).max(200),
  status: z.enum(BENCHMARK_STATUSES),
  durationSeconds: seconds.nullable(),
  reps: z.int().min(0).max(25_000).nullable(),
  rounds: z.int().min(0).max(1000).nullable(),
  loadKg: kilograms.nullable(),
  distanceM: metres.nullable(),
  workoutId: id.nullable(),
  routineResultId: id.nullable().optional(),
  createdAt: timestamp,
})
export const workoutBenchmarkSchema = z.object({
  id,
  title: z.string().trim().min(1).max(80),
  disciplineId: z.string().min(1).max(40).nullable(),
  retestOn: day.nullable(),
  updatedAt: timestamp,
  protocols: z.array(protocol).min(1).max(40),
  attempts: z.array(attempt).max(100),
}).refine((value) => {
  const attempts = new Set(value.attempts.map(({ id }) => id))
  const workoutIds = value.attempts.flatMap((entry) => entry.workoutId ? [entry.workoutId] : [])
  const routineIds = value.attempts.flatMap((entry) => entry.routineResultId ? [entry.routineResultId] : [])
  return value.protocols.every((protocol, index) => protocol.version === index + 1) &&
    attempts.size === value.attempts.length && new Set(workoutIds).size === workoutIds.length &&
    new Set(routineIds).size === routineIds.length &&
    value.attempts.every((entry) => {
      const current = value.protocols[entry.protocolVersion - 1]
      return current && (!entry.workoutId || !entry.routineResultId) && (entry.status !== 'complete' || scoreFor(current, entry) != null)
    })
}, { message: 'Protokoll, Wertung oder Versuch ist nicht eindeutig' })

const baseline = z.object({
  id, day,
  title: z.string().trim().min(1).max(80),
  season: z.string().trim().max(40),
  format: z.string().trim().max(80),
  division: z.string().trim().max(80),
  resultId: id.nullable(),
  splits: z.array(z.object({
    segment: z.enum(HYROX_SEGMENTS),
    source: z.enum(SPLIT_SOURCES),
    seconds: z.number().min(1).max(86_400),
    distanceM: metres.nullable(),
    loadKg: kilograms.nullable(),
    context: z.string().trim().max(200),
  })).min(1).max(17),
}).refine(({ splits, resultId }) => new Set(splits.map(({ segment }) => segment)).size === splits.length &&
  (resultId == null || splits.every((split) => split.source === 'training')))
const pathway = z.object({
  id,
  title: z.string().trim().min(1).max(80),
  basisId: id.nullable(),
  linkedBlockId: id.nullable(),
  retestOn: day.nullable(),
  nextTestSlug: z.string().min(1).max(100).nullable(),
  completionOn: day.nullable(),
  retestedOn: day.nullable(),
})
export const competitionLabSchema = z.object({
  season: z.string().trim().max(40),
  format: z.string().trim().max(80),
  division: z.string().trim().max(80),
  goalSeconds: seconds.nullable(),
  baselines: z.array(baseline).max(80),
  pathways: z.array(pathway).max(40),
}).refine((value) => {
  const linkedResults = value.baselines.flatMap((entry) => entry.resultId ? [entry.resultId] : [])
  return new Set(value.baselines.map(({ id }) => id)).size === value.baselines.length &&
    new Set(linkedResults).size === linkedResults.length &&
    new Set(value.pathways.map(({ id }) => id)).size === value.pathways.length
})

export const emptyCompetitionLab = () => ({
  season: '', format: '', division: '', goalSeconds: null, baselines: [], pathways: [],
})
