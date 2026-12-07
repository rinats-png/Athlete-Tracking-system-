import { z } from 'zod'

export const MAX_GOAL_FOCUS = 12

export const goalFocusEntrySchema = z.strictObject({
  testSlug: z.string().regex(/^[a-z0-9_]{1,100}$/),
  intent: z.enum(['improve', 'maintain']),
})

export type GoalFocusEntry = z.infer<typeof goalFocusEntrySchema>
