import type { TestDefinition } from '@/data/testCatalog'
import type { AppLocale } from '@/i18n/locales'
import { formatDuration, formatNumber } from '@/lib/format'

/**
 * Anzeige einer Kennzahl mit Einheit.
 *
 * Eingegebene Werte bringen ihre Einheit aus dem Katalogfeld mit. Für
 * errechnete steht sie in der Endung des Schlüssels. Verhältnisse, Indizes und
 * Anzahlen haben keine — dort sagt der Name, was gezählt wird.
 */
const UNITS: [RegExp, string][] = [
  [/^vo2max/, 'ml/kg/min'],
  [/^f0_n_per_kg$/, 'N/kg'],
  [/_w_per_kg|^watts_per_kg$|^ftp_watt_per_kg$/, 'W/kg'],
  [/^efficiency_w_per_bpm$/, 'W/bpm'],
  [/^vertical_speed_m_per_h$/, 'm/h'],
  [/^calories_per_minute$/, 'kcal/min'],
  [/^reps_per_minute$/, '/min'],
  [/_m_s$/, 'm/s'],
  [/_kmh$/, 'km/h'],
  [/(_w|_watt)$/, 'W'],
  [/(percent|Percent)$|^limbSymmetryIndex$/, '%'],
  [/(_cm|Cm)$/, 'cm'],
  [/^(d_prime_m|cs_see_m|climb_meters_total)$/, 'm'],
  [/(_kg|Kg|RmKg)$/, 'kg'],
  [/Bpm$/, 'bpm'],
  [/ForceN$/, 'N'],
  [/(_time_s|_total_s|TimeS|^durationSeconds|^seconds_per_station)$/, 's'],
]

/** Ein Tempo liest man als Minuten und Sekunden, nicht als «285,00». */
const PACES: [RegExp, string][] = [
  [/^avg_pace_s_per_km$/, '/km'],
  [/^avg_pace_s_per_500m$/, '/500 m'],
  [/^css_pace_s_100m$/, '/100 m'],
]

export function formatMetric(test: TestDefinition, key: string, value: number, locale: AppLocale): string {
  const pace = PACES.find(([pattern]) => pattern.test(key))
  if (pace) return `${formatDuration(value)}\u00a0${pace[1]}`
  const unit = test.fields.find((f) => f.key === key)?.unit ?? UNITS.find(([pattern]) => pattern.test(key))?.[1]
  return `${formatNumber(value, locale, 2)}${unit ? `\u00a0${unit}` : ''}`
}
