import type { EquipmentId } from '@/data/equipment'
import type { TrainingContext } from '@/lib/store/trainingContextSchema'

// Only exact equivalents. A rowing ergometer and a ski ergometer are separate.
const SHARED_EQUIPMENT = {
  barbell: 'eq_barbell',
  dumbbells: 'eq_dumbbell',
  pull_up_bar: 'eq_pullup_bar',
  sled: 'eq_sled',
  rowing_erg: 'eq_rowerg',
  ski_erg: 'eq_skierg',
  skipping_rope: 'eq_jump_rope',
  kettlebell: 'eq_kettlebell',
  track: 'eq_track',
} as const satisfies Partial<Record<EquipmentId, string>>

export function updateTestGear(testGear: EquipmentId[], previousTraining: string[]): Pick<TrainingContext, 'testGear' | 'trainingGear'> {
  const mapped = Object.entries(SHARED_EQUIPMENT)
  const owned = new Set<string>(testGear)
  const training = new Set<string>(previousTraining)
  for (const [testId, trainingId] of mapped) {
    if (owned.has(testId)) training.add(trainingId)
    else training.delete(trainingId)
  }
  return { testGear, trainingGear: [...training] }
}

export function updateTrainingGear(trainingGear: string[], previousTest: EquipmentId[]): Pick<TrainingContext, 'testGear' | 'trainingGear'> {
  const mapped = Object.entries(SHARED_EQUIPMENT) as [EquipmentId, string][]
  const owned = new Set(trainingGear)
  const tests = new Set(previousTest)
  for (const [testId, trainingId] of mapped) {
    if (owned.has(trainingId)) tests.add(testId)
    else tests.delete(testId)
  }
  return { trainingGear, testGear: [...tests] }
}

export function availableTrainingDays(context: TrainingContext | null): number[] | null {
  return context?.days?.filter((day) => !context.fixedDays.includes(day)) ?? null
}
