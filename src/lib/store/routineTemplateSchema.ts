import { z } from 'zod'
import { MAX_FREE_EXERCISES } from '@/domain/freeSession'
import { MAX_ROUTINE_BLOCKS } from '@/domain/freeRoutine'
import { CLOCK_LIMITS, isClockPreset, type ClockPreset } from '@/domain/workoutClock'

import { INTERVAL_STATUSES, TIMED_BLOCK_OUTCOMES } from '@/domain/timedBlockResult'

const name = z.string().max(80)
const numberIn = (max: number, min = 0) => z.number().int().min(min).max(max)

const routineBlockSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('strength'), name, group: z.boolean().optional(),
    picks: z.array(z.object({
      exerciseId: z.string().min(1).max(60), name: z.string().min(1).max(120), sets: numberIn(20, 1),
      reps: z.string().max(40).nullable(), weightKg: z.number().min(0).max(1000).optional(), restS: numberIn(900).optional(),
    })).min(1).max(MAX_FREE_EXERCISES),
  }),
  z.object({
    kind: z.literal('clock'), name, preset: z.custom<ClockPreset>(isClockPreset),
    tasks: z.string().max(200).optional(),
    intervalTasks: z.array(z.string().max(120)).max(CLOCK_LIMITS.rounds.max).optional(),
    spec: z.object({
      kind: z.enum(['rounds', 'tabata', 'emom', 'amrap', 'intervals', 'fortime', 'countdown']),
      workS: numberIn(CLOCK_LIMITS.workS.max),
      restS: numberIn(CLOCK_LIMITS.restS.max),
      rounds: numberIn(CLOCK_LIMITS.rounds.max, 1),
      warnS: numberIn(CLOCK_LIMITS.warnS.max),
      prepS: numberIn(CLOCK_LIMITS.prepS.max),
    }),
  }),
  z.object({
    kind: z.literal('run'), name,
    targetM: numberIn(100_000, 100).nullable(), targetMin: numberIn(600, 1).nullable(),
  }),
])

export const routineTemplateSchema = z.object({
  id: z.string().min(1).max(80), title: z.string().min(1).max(60),
  blocks: z.array(routineBlockSchema).min(1).max(MAX_ROUTINE_BLOCKS),
})

export const routineResultSchema = z.object({
  id: z.string().min(1).max(80),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  title: z.string().min(1).max(60),
  durationMin: numberIn(600, 1),
  rpe: numberIn(10, 1),
  diarySessionId: z.string().min(1),
  timedBlocks: z.array(z.object({
    title: z.string().min(1).max(80),
    seconds: numberIn(36_000),
    timeCapReached: z.boolean().optional(),
    outcome: z.enum(TIMED_BLOCK_OUTCOMES).optional(),
    intervals: z.array(z.object({
      round: numberIn(CLOCK_LIMITS.rounds.max, 1),
      task: z.string().min(1).max(120),
      status: z.enum(INTERVAL_STATUSES),
    })).max(CLOCK_LIMITS.rounds.max).optional(),
    distanceM: z.number().min(0).max(1_000_000).nullable(),
    rounds: numberIn(1000).nullable().optional(),
    reps: numberIn(100_000).nullable().optional(),
  })).max(MAX_ROUTINE_BLOCKS),
})

export type RoutineResult = z.infer<typeof routineResultSchema>
