import type { ReferenceEntry } from '../src/data/referenceModel'
import { REFERENCES } from '../src/data/references'

/**
 * Eine erfundene Referenz nur für die Dauer des Falls.
 *
 * Seit die beanstandeten Altvergleiche zurückgezogen sind, hat der Bestand für
 * manche Methode (Bezugswert, «kleiner ist besser» mit Mittelwert) keinen
 * Eintrag mehr. Die Rechnung dahinter bleibt im Produkt und bleibt geprüft —
 * mit einem Eintrag, der erkennbar keiner Quelle entstammt.
 */
export function withReference<T>(entry: Partial<ReferenceEntry> & Pick<ReferenceEntry, 'testSlug' | 'metricKey' | 'method'>, run: (entry: ReferenceEntry) => T): T {
  const full: ReferenceEntry = {
    cohort: 'athlete',
    cohortLabel: { de: 'Prüfgruppe (erfunden)', en: 'Test group (invented)' },
    disciplineIds: ['mma'],
    sex: 'male',
    ageMin: 18,
    ageMax: 45,
    source: { study: 'Erfundener Eintrag für die Prüfung', n: 20, license: 'published_values' },
    quality: 'B',
    ...entry,
  }
  REFERENCES.push(full)
  try {
    return run(full)
  } finally {
    REFERENCES.splice(REFERENCES.indexOf(full), 1)
  }
}

/** VO2max über beide Geschlechter und ohne Sportart — erfunden, nur für Prüffälle. */
export const VO2_POPULATION = {
  testSlug: '*',
  metricKey: 'vo2max_ml_kg_min',
  method: 'mean_sd',
  mean: 40,
  sd: 5,
  cohort: 'population',
  cohortLabel: { de: 'Bevölkerung (erfunden)', en: 'Population (invented)' },
  disciplineIds: undefined,
  sex: 'all',
  ageMin: 18,
  ageMax: 65,
} as const
