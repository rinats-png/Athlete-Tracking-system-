import { z } from 'zod'
import { EQUIPMENT_BY_ID, type EquipmentId } from '@/data/equipment'
import { goalFocusEntrySchema, MAX_GOAL_FOCUS } from '@/domain/goalFocusModel'

const weekdays = z.array(z.number().int().min(1).max(7)).max(7)
  .refine((days) => new Set(days).size === days.length)

const testEquipment = z.custom<EquipmentId>(
  (id) => typeof id === 'string' && EQUIPMENT_BY_ID.has(id as EquipmentId),
)

export const trainingContextSchema = z.object({
  days: weekdays.nullable(),
  fixedDays: weekdays,
  minutes: z.number().int().min(1).max(720).nullable(),
  dayMinutes: z.array(z.strictObject({ day: z.number().int().min(1).max(7), minutes: z.number().int().min(1).max(720) })).max(7)
    .refine((entries) => new Set(entries.map(({ day }) => day)).size === entries.length)
    .optional(),
  testGear: z.array(testEquipment).max(EQUIPMENT_BY_ID.size).nullable(),
  trainingGear: z.array(z.string().regex(/^eq_[a-z0-9_]{1,60}$/)).max(150).nullable(),
  goalFocus: z.array(goalFocusEntrySchema).max(MAX_GOAL_FOCUS)
    .refine((entries) => new Set(entries.map(({ testSlug }) => testSlug)).size === entries.length)
    .optional(),
})

export type TrainingContext = z.infer<typeof trainingContextSchema>

export const EMPTY_TRAINING_CONTEXT: TrainingContext = {
  days: null,
  fixedDays: [],
  minutes: null,
  testGear: null,
  trainingGear: null,
}
