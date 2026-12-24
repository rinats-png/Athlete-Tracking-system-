import { exerciseCutoutUrl } from '@/data/exerciseImages'
import { testExerciseKey } from '@/data/testImages'
import type { Area } from '@/domain/areas'

/**
 * Bildmotive der Ansichten 001 und 002: freigestellte, fotografische
 * Übungsbilder aus dem Bestand (`public/uebungen`), je Bewegung eines.
 * Wo es keines gibt (Judo, Griffkraft), bleibt das bisherige Motiv oder ein
 * Zeichen. Der Bedarf an eigenen Fotos steht in `docs/design/BILDPRODUKTION-13.md`.
 */
const RUN = 'EX_SPD_087_MAXIMAL_SPRINTS'
const SPRINT = 'EX_PLYO_066_SPRINT_START_BESCHLEUNIGUNG_'

const TEST_MOTIF: Record<string, string> = {
  chin_up_max_reps: 'EX_BW_036_CHIN_UP',
  cooper_12min: RUN,
  run_5k: RUN,
  run_10k: RUN,
  run_1000m: RUN,
  run_1_5_mile: RUN,
  run_2_mile: RUN,
  sprint_10m: SPRINT,
  sprint_20m: SPRINT,
  sprint_30m: SPRINT,
  countermovement_jump: 'EX_PLYO_054_COUNTERMOVEMENT_JUMP',
  standing_broad_jump: 'EX_PLYO_055_WEITSPRUNG_AUS_DEM_STAND',
}

export function testMotif(slug: string | null | undefined): string | null {
  if (!slug) return null
  const key = TEST_MOTIF[slug] ?? testExerciseKey(slug)
  return key ? exerciseCutoutUrl(key) : null
}

const AREA_MOTIF: Record<Area, string> = {
  strength: 'deadlift',
  endurance: 'rowing_erg',
  power: 'box_jump',
  speed: RUN,
}

export const areaMotif = (area: Area) => exerciseCutoutUrl(AREA_MOTIF[area])
