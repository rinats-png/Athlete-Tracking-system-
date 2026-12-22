import { exerciseByKey } from '@/data/exercises'
import { LEGACY_TO_REGISTRY, REGISTRY_TO_LEGACY } from '@/data/library/legacyExerciseMap'

/**
 * Zwei Kennungen derselben Übung: die Übungsdatenbank (`EX_…`) und der
 * Katalog, unter dem Trainingslog und eigene Pläne sie führen (`back_squat`).
 */

/** Kennung im Satz-Log für die Katalogübung eines Plans: das Datenbank-Gegenstück, sonst die Katalogkennung; `null` = eigene Übung. */
export const exerciseIdOfKey = (key: string | null | undefined): string | null => (key ? (LEGACY_TO_REGISTRY[key] ?? (exerciseByKey(key) ? key : null)) : null)

/** Katalogkennung im Trainingslog; `undefined` = eigene Übung mit Namen. */
export const catalogKeyOf = (exerciseId: string): string | undefined => REGISTRY_TO_LEGACY[exerciseId] ?? (exerciseByKey(exerciseId) ? exerciseId : undefined)
