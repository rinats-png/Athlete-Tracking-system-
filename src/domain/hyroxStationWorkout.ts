import { z } from 'zod'
import { HYROX_SEGMENTS } from './competitionLab'

// Die zusammengefasste Wechselzeit bleibt eine manuelle Angabe im Wettkampfprofil.
export const HYROX_TRAINING_SEGMENTS = HYROX_SEGMENTS.filter((segment) => segment !== 'roxzone')

const draft = z.object({
  id: z.string().min(1).max(160),
  session: z.object({ id: z.string().min(1).max(160) }),
  index: z.int().min(0).max(HYROX_TRAINING_SEGMENTS.length),
  previousElapsed: z.number().min(0),
  splits: z.array(z.object({
    segment: z.enum(HYROX_TRAINING_SEGMENTS),
    source: z.literal('training'),
    seconds: z.number().min(1).max(86_400),
    distanceM: z.null(),
    loadKg: z.null(),
    context: z.literal(''),
  })).max(HYROX_TRAINING_SEGMENTS.length),
})

export type HyroxStationDraft = z.infer<typeof draft>

export function readStationDraft(data: unknown): HyroxStationDraft | null {
  const parsed = draft.safeParse(data)
  if (!parsed.success) return null
  const { splits, index } = parsed.data
  const order = splits.map(({ segment }) => HYROX_TRAINING_SEGMENTS.indexOf(segment))
  return order.every((position, i) => position < index && (i === 0 || position > order[i - 1])) ? parsed.data : null
}

export function advanceStation(current: HyroxStationDraft, elapsed: number, skipped: boolean): HyroxStationDraft {
  const segment = HYROX_TRAINING_SEGMENTS[current.index]
  if (!segment || !Number.isFinite(elapsed) || elapsed < current.previousElapsed) return current
  const seconds = elapsed - current.previousElapsed
  if (!skipped && (seconds < 1 || seconds > 86_400)) return current
  const split = { segment, source: 'training', seconds: Math.round(seconds * 100) / 100, distanceM: null, loadKg: null, context: '' } satisfies HyroxStationDraft['splits'][number]
  return {
    ...current,
    index: current.index + 1,
    previousElapsed: elapsed,
    splits: skipped ? current.splits : [...current.splits, split],
  }
}
