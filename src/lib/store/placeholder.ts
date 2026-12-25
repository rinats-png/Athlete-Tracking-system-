import type { StoredAthlete, StoredData } from './localStore'
import { emptyAthlete } from './schema'
import { LIST_AREAS, STAMPS, hashOf, listOf } from '@/domain/syncRecords'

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

/** Angaben im Profil, die auch ohne Zutun eines Menschen gesetzt sind. */
export const SETUP = new Set(['onboardingCompletedAt', 'onboardingStep', 'locale', 'unitSystem', STAMPS])
/** Was an einem Athleten keine Eingabe ist oder für sich geprüft wird. */
export const APART = new Set(['id', 'isSelf', 'createdAt', 'origins', 'uid', 'profile', 'audit', STAMPS])

export const sameAs = (blank: object, value: object, except: Set<string>): boolean =>
  Object.entries(value).every(([key, v]) => except.has(key) || hashOf(v) === hashOf((blank as Record<string, unknown>)[key]))

/**
 * Ein Bestand, in dem noch niemand etwas eingetragen hat. Nur an seine Stelle
 * dürfen Beispieldaten treten — alles andere gehört jemandem. Verglichen wird
 * mit einem frischen Athleten, Feld für Feld: Ernährungsziele, Schwellen und
 * Höchstalter zählen wie jede Messung, und ein neues Feld zählt von selbst.
 */
export function isUntouched(data: StoredData): boolean {
  const blank = emptyAthlete()
  const { organisation, logoDataUrl, footer } = data.branding
  return (
    data.testDays.length === 0 &&
    data.deletions.length === 0 &&
    !organisation && !logoDataUrl && !footer &&
    data.athletes.every((a) => isBlankPlaceholder(a) && sameAs(blank, a, APART) && sameAs(blank.profile, a.profile, SETUP))
  )
}

/** Der Athlet aus den Beispieldaten (`data/demoSeed.ts`). */
export const DEMO_ATHLETE = 'demo-athlete'

/**
 * Reine Beispieldaten in einem eigenen Bestand (bis Dezember 2026 liessen sie
 * sich im Profil laden). Sie gehen in kein Konto. Hat jemand danach etwas
 * eingetragen oder geändert, ist es ein echter Athlet: seine Messungen dürfen
 * nicht ungesichert bleiben.
 *
 * Woran man es erkennt: der Beispielathlet entsteht beim Laden, seine Einträge
 * sind älter oder tragen eine Kennung `demo-…` und wurden nie geändert.
 */
export function isDemoOnly(a: StoredAthlete): boolean {
  if (a.id !== DEMO_ATHLETE || a.notes || a.audit.some((e) => e.action !== 'deleted')) return false
  const own = (e: Record<string, unknown>) => (String(e.id).startsWith('demo-') ? e.updatedAt !== undefined && e.updatedAt !== e.createdAt : String(e.createdAt ?? '') > a.createdAt)
  return !LIST_AREAS.some((area) => listOf(a, area).some(own))
}
