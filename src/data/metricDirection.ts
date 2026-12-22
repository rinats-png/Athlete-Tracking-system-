import { getTest } from '@/data/testCatalog'
import type { ScoringDirection } from '@/types/domain'

/**
 * Richtung je KENNZAHL, nicht je Test.
 *
 * `test.direction` beschreibt den Leitwert. Ein Test führt daneben Kennzahlen,
 * die in die andere Richtung laufen: beim SJFT ist der Index kleiner besser,
 * die Wurfzahl grösser. Wer beides mit der Testrichtung bewertet, dreht
 * Bänder um. Ohne Eintrag hier und ohne Namensregel gilt die Testrichtung.
 */
const HIGHER = new Set([
  'totalThrows',
  'load_relative',
  'strokeLengthM',
  'vo2max_ml_kg_min',
  'vo2max_ift_ml_kg_min',
  'avg_power_w',
  'watts_per_kg',
  'avg_velocity_m_s',
  'vertical_speed_m_per_h',
  // Geschwindigkeit und Technikwert neben einem Leitwert, der eine Zeit ist.
  'css_speed_m_s',
  'swim_technique_score',
])

/** Abfall, Drift, Asymmetrie, Tempo (Zeit je Strecke) und Schätzfehler (`_see_`): kleiner ist besser. */
const LOWER = /(_percent$|Percent$|Percent\b|^avg_pace_|^css_pace_|_see_)/

export function directionOf(testSlug: string, metricKey: string): ScoringDirection {
  if (HIGHER.has(metricKey)) return 'higher_is_better'
  // Die Steigung einer Strecke ist eine Bedingung, keine Leistung.
  if (LOWER.test(metricKey) && metricKey !== 'grade_percent') return 'lower_is_better'
  const test = getTest(testSlug)
  if (test) return test.direction
  // Einträge für «jeden Test» (testSlug '*'): ein Index ist kleiner besser.
  return metricKey.endsWith('_index') ? 'lower_is_better' : 'higher_is_better'
}
