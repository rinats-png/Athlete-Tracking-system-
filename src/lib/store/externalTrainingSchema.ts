import { z } from 'zod'

export const MAX_EXTERNAL_TRAINING = 400

export const externalTrainingSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().trim().min(1).max(80),
  date: z.iso.date(),
  time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).nullable(),
  durationMin: z.number().int().min(1).max(600).nullable(),
  skipped: z.boolean().default(false),
})

export type ExternalTraining = z.infer<typeof externalTrainingSchema>
