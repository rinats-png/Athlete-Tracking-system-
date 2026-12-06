import { LEGACY_TO_REGISTRY, REGISTRY_TO_LEGACY } from '@/data/library/legacyExerciseMap'
import { exerciseByKey } from '@/data/exercises'
import { setVolume } from '@/domain/training'
import { occurrences } from '@/domain/trainingBlock'
import type { LibraryExercise } from '@/domain/libraryTypes'
import type { StoredTrainingBlock, StoredWorkout } from '@/lib/store/localStore'

export type MovementGrouping = 'patterns' | 'muscles' | 'types'

export interface MovementRow {
  id: string
  sets: number
  reps: number
  durationS: number
  distanceM: number
  volumeKgReps: number
  plannedSets: number | null
}

export const UNCLASSIFIED_MOVEMENT = 'unclassified'

export function movementBalance({ workouts, blocks, catalog, grouping, from, to }: {
  workouts: StoredWorkout[]
  blocks: StoredTrainingBlock[]
  catalog: LibraryExercise[]
  grouping: MovementGrouping
  from: string
  to: string
}): MovementRow[] {
  const registry = new Map(catalog.map((exercise) => [exercise.id, exercise]))
  const rows = new Map<string, MovementRow>()
  const grouped = (key: string) => {
    const registered = registry.get(LEGACY_TO_REGISTRY[key] ?? key)
    const legacy = exerciseByKey(REGISTRY_TO_LEGACY[key] ?? key)
    const ids = grouping === 'patterns' ? registered?.patterns ?? []
      : grouping === 'muscles' ? (legacy ? [legacy.muscle] : [])
      : registered ? [registered.category] : []
    return ids.length > 0 ? new Set(ids) : [UNCLASSIFIED_MOVEMENT]
  }
  const rowOf = (id: string) => {
    const existing = rows.get(id)
    if (existing) return existing
    const row = { id, sets: 0, reps: 0, durationS: 0, distanceM: 0, volumeKgReps: 0, plannedSets: null }
    rows.set(id, row)
    return row
  }

  for (const workout of workouts) {
    if (workout.day < from || workout.day > to) continue
    for (const exercise of workout.exercises) {
      const sets = exercise.sets.filter((set) => set.kind !== 'warmup')
      if (sets.length === 0) continue
      for (const id of grouped(exercise.exerciseKey)) {
        const row = rowOf(id)
        row.sets += sets.length
        for (const set of sets) {
          row.reps += set.reps ?? 0
          row.durationS += set.durationS ?? 0
          row.distanceM += set.distanceM ?? 0
          row.volumeKgReps += setVolume(set)
        }
      }
    }
  }

  for (const block of blocks) {
    if (block.status !== 'active') continue
    for (const item of occurrences(block, to)) {
      if (item.date < from || item.date > to) continue
      for (const part of item.session.blocks) {
        if (part.type !== 'library_exercise' && part.type !== 'strength' && part.type !== 'exercise') continue
        if (part.sets == null) continue
        const key = part.type === 'library_exercise' ? part.exerciseId : part.exerciseKey
        for (const id of grouped(key ?? '')) {
          const row = rowOf(id)
          row.plannedSets = (row.plannedSets ?? 0) + part.sets
        }
      }
    }
  }

  return [...rows.values()].sort((a, b) => Number(a.id === UNCLASSIFIED_MOVEMENT) - Number(b.id === UNCLASSIFIED_MOVEMENT)
    || Math.max(b.sets, b.plannedSets ?? 0) - Math.max(a.sets, a.plannedSets ?? 0) || a.id.localeCompare(b.id))
}
