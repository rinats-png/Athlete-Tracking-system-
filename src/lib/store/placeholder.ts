import type { StoredAthlete } from './localStore'

/**
 * Ein leerer Platzhalter — der eine Athlet, den ein frischer Bestand haben
 * muss (`emptyData`). Er geht nie hoch: Er trägt nichts, und in einem
 * gemeinsamen Bestand hiessen alle Platzhalter gleich ('athlete-1') und
 * stünden sich als Konflikt im Weg.
 */
export function isBlankPlaceholder(a: StoredAthlete): boolean {
  return !a.name && noneIn([a.results, a.assessments, a.biometrics, a.observations, a.diary, a.workouts, a.decisions, a.meals])
}

export const noneIn = (lists: unknown[][]) => lists.every((l) => !l.length)
