import type { Sex } from '@/types/domain'

/**
 * Veröffentlichte Gruppenwerte zu Beobachtungswerten, nur zur Orientierung
 * (Entscheidung 22 des Betreibers, 23.12.2026): ohne Note, Rang, Farbe und
 * ohne Deutung. Die App vergleicht den eigenen Wert nicht damit.
 *
 * Nachgeladen vom Beobachtungsbildschirm, gehört nicht ins Startpaket.
 * Datensätze: docs/forschung/referenzdb/wartend/bw-fms-*.json (cloud/b-recherche).
 * Alle Quellen CC BY 4.0, zweimal gelesen. Texte: `observation.orientation.<id>`.
 */
export interface ObservationReference {
  id: string
  observationKey: string
  sex: Sex
  /** Nur Erwachsene: Keine der Quellen hat Jüngere untersucht. */
  ageMin: number
  /** `null`: Die Quelle nennt keine Obergrenze, der Text nennt das mittlere Alter. */
  ageMax: number | null
  median: number
  n: number
  source: string
  doi: string
}

export const OBSERVATION_REFERENCES: ObservationReference[] = [
  { id: 'fms_iran', observationKey: 'fms_total', sex: 'female', ageMin: 18, ageMax: null, median: 17, n: 280, source: 'Asgari et al. (2024), Scientific Reports, CC BY 4.0', doi: '10.1038/s41598-024-64518-2' },
  { id: 'fms_students', observationKey: 'fms_total', sex: 'female', ageMin: 18, ageMax: null, median: 15, n: 101, source: 'Koźlenia et al. (2021), Int J Environ Res Public Health, CC BY 4.0', doi: '10.3390/ijerph18168872' },
  { id: 'fms_hockey', observationKey: 'fms_total', sex: 'male', ageMin: 18, ageMax: 38, median: 15, n: 86, source: 'Grabara et al. (2023), Journal of Human Kinetics, CC BY 4.0', doi: '10.5114/jhk/161548' },
]

/** Passende Gruppen. Ohne Geschlecht oder Alter bleibt es leer: Dann ist nicht bekannt, welche passt. */
export const orientationFor = (key: string, sex: Sex | null, age: number | null): ObservationReference[] =>
  sex == null || age == null ? [] : OBSERVATION_REFERENCES.filter((r) => r.observationKey === key && r.sex === sex && age >= r.ageMin && (r.ageMax == null || age <= r.ageMax))
