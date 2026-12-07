import { EDITORIAL } from '@/data/atmosphereArt'
import { exerciseImageUrl } from '@/data/exerciseImages'
import { REGISTRY_TO_LEGACY } from '@/data/library/legacyExerciseMap'

/** These are contextual photographs. They do not illustrate technique or a measured test. */
const RUN_GOALS = new Set(['RUN_5K', 'RUN_10K'])
const COMBAT_GOALS = new Set(['COMBAT_SPORT_GRAPPLING'])
const ENDURANCE_INTENTS = new Set(['AEROBIC_BASE', 'LONG_ENDURANCE', 'ACCELERATION', 'MAX_SPEED', 'AGILITY_COD'])
const HYBRID_INTENTS = new Set(['VO2MAX', 'HYROX_STATIONS', 'COMPROMISED_RUNNING', 'REPEATED_HIGH_INTENSITY', 'METCON'])

export function goalImage(goal: string | null | undefined): string {
  if (goal && RUN_GOALS.has(goal)) return EDITORIAL.endurance
  if (goal && COMBAT_GOALS.has(goal)) return EDITORIAL.combat
  return goal === 'HYROX' ? EDITORIAL.hybrid : EDITORIAL.force
}

export function intentImage(intent: string | null | undefined): string {
  if (intent && ENDURANCE_INTENTS.has(intent)) return EDITORIAL.endurance
  if (intent && HYBRID_INTENTS.has(intent)) return EDITORIAL.hybrid
  return EDITORIAL.force
}

export function libraryExerciseImage(exerciseId: string): string | null {
  const legacy = REGISTRY_TO_LEGACY[exerciseId]
  return exerciseImageUrl(exerciseId) ?? (legacy ? exerciseImageUrl(legacy) : null)
}

export const NEUTRAL_SPORT_IMAGE = EDITORIAL.force

export function exerciseStageImage(exerciseId: string | null): string {
  return (exerciseId ? libraryExerciseImage(exerciseId) : null) ?? NEUTRAL_SPORT_IMAGE
}

export function sessionImage(session: { primaryIntent: string; blocks: ReadonlyArray<{ type: string; exerciseId?: string }> }): string {
  for (const block of session.blocks) {
    if (block.type === 'library_exercise' && block.exerciseId) {
      const photo = libraryExerciseImage(block.exerciseId)
      if (photo) return photo
    }
  }
  return intentImage(session.primaryIntent)
}

export function clockImage(preset: string | null | undefined): string {
  if (preset === 'grappling') return EDITORIAL.combat
  return EDITORIAL.hybrid
}

export const RUN_IMAGE = EDITORIAL.endurance

export const AREA_IMAGES = {
  runs: EDITORIAL.endurance,
  health: null,
  hrv: null,
  peak: null,
  fuel: null,
  training: EDITORIAL.force,
  diary: null,
  load: null,
  development: EDITORIAL.force,
  testDay: EDITORIAL.hybrid,
  week: null,
  team: null,
} as const
