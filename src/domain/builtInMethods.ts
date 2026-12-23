import { BUILT_IN_METHODS, type BuiltInId, type BuiltInMethod } from '@/data/builtInMethods'
import type { Intent, Phase, SportFamily } from './trainingTypes'

/** Wo eine eingebaute Methode vorkommt. Rein: nur Zuordnung zur Anzeige, keine Empfehlung. */
export const builtInMethod = (id: BuiltInId): BuiltInMethod => BUILT_IN_METHODS.find((m) => m.id === id)!

export const methodsForExercise = (exerciseId: string): BuiltInMethod[] => BUILT_IN_METHODS.filter((m) => m.exercises?.includes(exerciseId))

const STRENGTH: readonly Intent[] = ['MAX_STRENGTH', 'RELATIVE_STRENGTH', 'HYPERTROPHY_SUPPORT', 'STRENGTH_ENDURANCE', 'ISOMETRIC_STRENGTH', 'POWER']
const ENDURANCE: readonly Intent[] = ['AEROBIC_BASE', 'THRESHOLD', 'VO2MAX', 'LONG_ENDURANCE', 'RECOVERY_AEROBIC', 'COMPROMISED_RUNNING']
const COMBAT: readonly Intent[] = ['COMBAT_ROUNDS', 'FIGHT_SIMULATION']

/**
 * Methoden eines Wochenplans oder einer Vorlage: Nr. 35 beim Zuspitzen, Nr. 34
 * bei Kraft und Ausdauer, Nr. 31 nur, wo die Ausdauer Laufen sein kann
 * (nicht im Kampfsport), Nr. 46 nur im eigenen Plan (ohne Sportfamilie).
 */
export function weekPlanMethods(intents: readonly Intent[], { family, phase }: { family?: SportFamily; phase?: Phase } = {}): BuiltInId[] {
  const has = (list: readonly Intent[]) => intents.some((i) => list.includes(i))
  const both = has(STRENGTH) && has([...ENDURANCE, ...COMBAT])
  const kinds = [STRENGTH, ENDURANCE, COMBAT].filter(has).length
  return [
    ...(phase === 'TAPER' ? ['taper' as const] : []),
    ...(has(STRENGTH) && has(ENDURANCE) && (!family || family === 'hybrid') ? ['running_strength' as const] : []),
    ...(both ? ['concurrent' as const] : []),
    ...(!family && kinds >= 2 ? ['split_sessions' as const] : []),
  ]
}
