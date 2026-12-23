/**
 * Gespeichertes Ergebnis, gelesen mit dem Alter am Messdatum.
 *
 * Wird die Geburtsangabe nachgetragen oder korrigiert, stimmen das gespeicherte
 * Alter und die daraus geschätzten Kennzahlen (VO2max aus Beep-Test und 30-15
 * IFT) nicht mehr. Hier entsteht dafür eine SICHT: der Bestand bleibt, wie er
 * ist, und `asStored` hält fest, was gespeichert ist.
 */
import type { StoredResult } from '@/lib/store/localStore'
import { ageAt } from './age'
import { derivedAt, underCurrentRules, type Formerly, type RuleSource } from './storedRules'

export interface AsStored {
  ageYears: number | null
  metrics: Record<string, number>
}

type Source = RuleSource & Pick<StoredResult, 'performedAt'>

/** Heutige Rechenregeln, dann Alter am Messdatum. Ohne Abweichung dasselbe Objekt. */
export function atMeasurementAge<T extends Source>(stored: T, birthDate: string | null): T & { asStored?: AsStored; formerly?: Formerly } {
  const result = underCurrentRules(stored)
  const age = birthDate ? ageAt(birthDate, result.performedAt) : null
  if (age == null || age === result.ageYears) return result
  const before = derivedAt(result, result.ageYears)
  const now = derivedAt(result, age)
  const metrics = { ...result.metrics }
  // Nur was wirklich vom Alter abhängt; alles andere bleibt wie gespeichert.
  for (const key of new Set([...Object.keys(before), ...Object.keys(now)])) {
    if (before[key] === now[key]) continue
    if (now[key] === undefined) delete metrics[key]
    else metrics[key] = now[key]
  }
  return { ...result, ageYears: age, metrics, asStored: { ageYears: result.ageYears, metrics: result.metrics } }
}

const VIEWS = new WeakMap<object, unknown>()

/** Ein Athlet, wie ihn alle Ansichten sehen. Nie in den Bestand zurückschreiben. */
export function athleteAtMeasurementAge<A extends { profile: { birthDate: string | null }; results: StoredResult[] }>(athlete: A): A {
  const known = VIEWS.get(athlete)
  if (known) return known as A
  const results = athlete.results.map((r) => atMeasurementAge(r, athlete.profile.birthDate))
  const view = results.some((r, i) => r !== athlete.results[i]) ? { ...athlete, results } : athlete
  VIEWS.set(athlete, view)
  return view
}
