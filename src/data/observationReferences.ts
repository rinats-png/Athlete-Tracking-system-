import type { Sex } from '@/types/domain'

/**
 * Veröffentlichte Gruppenwerte zu Beobachtungswerten, nur zur Orientierung
 * (Entscheidung 22 des Betreibers, 23.12.2026): ohne Note, Rang, Farbe und
 * ohne Deutung. Die App vergleicht den eigenen Wert nicht damit.
 *
 * Nachgeladen vom Beobachtungsbildschirm, gehört nicht ins Startpaket.
 * Datensätze: docs/forschung/referenzdb/wartend/bw-fms-*.json (cloud/b-recherche).
 * Quelle CC BY 4.0, zweimal gelesen. Texte: `observation.orientation.<id>`.
 */
export interface ObservationReference {
  id: string
  observationKey: string
  sex: Sex
  /** Untersuchte Altersspanne, wie die Quelle sie nennt. Ohne belegte Spanne kein Eintrag. */
  ageMin: number
  ageMax: number
  median: number
  n: number
  source: string
  doi: string
}

// Nicht aufgenommen: FMS bei Frauen, 10.1038/s41598-024-64518-2 (Median 17, 280 Personen) und
// 10.3390/ijerph18168872 (Median 15, 101 Personen). Beide nennen nur Mittel und Streuung
// des Alters (22,22 ± 3,37 und 21,72 ± 1,57 Jahre), keine Spanne.
export const OBSERVATION_REFERENCES: ObservationReference[] = [
  { id: 'fms_hockey', observationKey: 'fms_total', sex: 'male', ageMin: 18, ageMax: 38, median: 15, n: 86, source: 'Grabara et al. (2023), Journal of Human Kinetics, CC BY 4.0', doi: '10.5114/jhk/161548' },
]

/** Passende Gruppen. Ohne Geschlecht oder Alter bleibt es leer: Dann ist nicht bekannt, welche passt. */
export const orientationFor = (key: string, sex: Sex | null, age: number | null): ObservationReference[] =>
  sex == null || age == null ? [] : OBSERVATION_REFERENCES.filter((r) => r.observationKey === key && r.sex === sex && age >= r.ageMin && age <= r.ageMax)
