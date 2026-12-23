import { EXERCISE_ALIASES } from '@/data/exerciseAliases'
import { EXERCISES, type ExerciseDefinition } from '@/data/exercises'

/** Alle Namen: deutsch, englisch und jede schon geladene Sprache (`contentRegistry.ts`). */
export const namesOf = (e: ExerciseDefinition): string[] => Object.values(e.name)

/**
 * Suche ohne Rücksicht auf Sprache, Gross-/Kleinschreibung und Umlaute:
 * «bank» findet Bankdrücken und Bench press, «kniebeuge» findet Squat.
 */
export function searchExercises(query: string, limit = 8): ExerciseDefinition[] {
  const q = fold(query)
  if (!q) return EXERCISES.slice(0, limit)
  // Auch über die weiteren Namen (`exerciseAliases.ts`): «bench press», «RDL», «military press».
  return EXERCISES.filter((e) => namesOf(e).some((n) => fold(n).includes(q)) || (EXERCISE_ALIASES[e.key] ?? []).some((a) => fold(a).includes(q))).slice(0, limit)
}

function fold(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
}
