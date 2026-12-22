import type { StoredAthlete } from './localStore'

/**
 * Ein Athlet, der nur Einrichtungsangaben trägt: Profil, Körpermasse und
 * geplante Termine, wie sie der Einstieg schreibt — nichts Gemessenes, nichts
 * Geführtes und keine Löschung.
 *
 * Jeder frische Bestand beginnt mit `athlete-1`. Kennt das Gerät diesen
 * Athleten noch nicht vom Konto, weicht so ein Stand dem vom Konto.
 */
export function isFreshSetup(a: StoredAthlete): boolean {
  return (
    !a.name &&
    !a.notes &&
    !a.consent.grantedAt &&
    a.results.length === 0 &&
    a.observations.length === 0 &&
    a.diary.length === 0 &&
    a.workouts.length === 0 &&
    a.decisions.length === 0 &&
    a.meals.length === 0 &&
    a.activities.length === 0 &&
    a.trainingBlocks.length === 0 &&
    a.planTemplates.length === 0 &&
    a.customExercises.length === 0 &&
    a.motionEntries.length === 0 &&
    a.focuses.length === 0 &&
    a.calibrations.length === 0 &&
    a.referenceReps.length === 0 &&
    a.peakWeeks.length === 0 &&
    [a.health.consents, a.health.labs, a.health.symptoms, a.health.cycle, a.health.selfImage, a.health.meds, a.health.photos].every((l) => l.length === 0) &&
    a.deletions.length === 0 &&
    !a.audit.some((e) => e.action === 'deleted')
  )
}

/**
 * Ein leerer Platzhalter — der eine Athlet, den ein frischer Bestand haben
 * muss (`emptyData`). Er geht nie hoch: Er trägt nichts, und in einem
 * gemeinsamen Bestand hiessen alle Platzhalter gleich ('athlete-1') und
 * stünden sich als Konflikt im Weg.
 */
export function isBlankPlaceholder(a: StoredAthlete): boolean {
  return isFreshSetup(a) && a.assessments.length === 0 && a.biometrics.length === 0
}
