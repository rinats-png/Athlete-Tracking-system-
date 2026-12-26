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

/**
 * Kein Name, nichts Gemessenes und nichts Geführtes: höchstens, was der Einstieg auf jedem
 * neuen Gerät schreibt (Profil, ein Körpergewicht, ein offener Testtag). Ein
 * solcher Stand ersetzt im Konto nie einen vollen. Auch für ungeprüfte
 * Dokumente vom Server, darum darf jede Liste fehlen.
 */
export function holdsNoRecords(a: Partial<StoredAthlete>): boolean {
  const lists = [a.results, a.observations, a.diary, a.workouts, a.decisions, a.meals, a.activities, a.trainingBlocks, a.planTemplates, a.customExercises, a.motionEntries, a.focuses]
  return !a.name && !a.notes && noneIn(lists.map((l) => l ?? [])) && (a.biometrics?.length ?? 0) <= 1 && !a.assessments?.some((s) => s.status === 'completed')
}
