import { getTest, testOf } from '@/data/testCatalog'
import { isApproachWatt } from '@/domain/metricContract'
import { changeReport, readingStep } from '@/domain/change'
import { isPersonalBest } from '@/lib/scoring'
import { decimals, formatAmount, formatDuration, formatMeasurement, formatNumber, formatSigned, KG_PER_LB, M_PER_FOOT, type UnitSystem } from '@/lib/format'
import type { AppLocale, TestSummary } from '@/types/domain'
import type { StoredResult } from '@/lib/store/localStore'
import { pick } from '@/i18n/pick'
import { isMetricShown } from '@/domain/retiredMetrics'
import { resultMark } from '@/domain/resultCaveats'

/** Einheit jeder abgeleiteten Metrik; Indizes und Anzahlen haben keine. */
export const METRIC_UNITS: Record<string, string> = {
  vo2max_ml_kg_min: 'ml/kg/min',
  vo2max_ift_ml_kg_min: 'ml/kg/min',
  one_rm_kg: 'kg',
  total_load_kg: 'kg',
  grip_mean_kg: 'kg',
  total5RmKg: 'kg',
  total3RmKg: 'kg',
  total10RmKg: 'kg',
  relative_strength_bw: 'kg/kg',
  total_load_bw: 'kg/kg',
  grip_relative: 'kg/kg',
  load_relative: 'kg/kg',
  sinclair_points: 'Sinclair',
  avg_power_w: 'W',
  peak_power_w: 'W',
  ftp_watt: 'W',
  stair_power_w: 'W',
  watts_per_kg: 'W/kg',
  peak_power_w_per_kg: 'W/kg',
  ftp_watt_per_kg: 'W/kg',
  stair_power_w_per_kg: 'W/kg',
  bosco_power_w_per_kg: 'W/kg',
  pmax_w_per_kg_fv: 'W/kg',
  reps_per_minute: '/min',
  calories_per_minute: 'kcal/min',
  taaa_kicks_max: 'Kicks',
  taaa_kicks_min: 'Kicks',
  taaa_fatigue_percent: '%',
  avg_velocity_m_s: 'm/s',
  css_speed_m_s: 'm/s',
  critical_speed_m_s: 'm/s',
  rsi_m_s: 'm/s',
  v0_m_s: 'm/s',
  avg_jump_height_cm: 'cm',
  hopDistanceCm: 'cm',
  reboundHeightCm: 'cm',
  grip_asymmetry_percent: '%',
  fatigue_index_percent: '%',
  run_decay_percent: '%',
  round_decay_percent: '%',
  grade_percent: '%',
  hr_drift_percent: '%',
  asymmetryPercent: '%',
  limbSymmetryIndex: '%',
  rsaDecrementPercent: '%',
  total_time_s: 's',
  run_total_s: 's',
  station_total_s: 's',
  durationSeconds: 's',
  seconds_per_station: 's',
  meanSprintTimeS: 's',
  slowerSideTimeS: 's',
  css_pace_s_100m: 's',
  climb_meters_total: 'm',
  d_prime_m: 'm',
  cs_see_m: 'm',
  vertical_speed_m_per_h: 'm/h',
  peakForceN: 'N',
  f0_n_per_kg: 'N/kg',
  efficiency_w_per_bpm: 'W/bpm',
  hrDropBpm: 'bpm',
  mas_kmh: 'km/h',
  avg_pace_s_per_500m: 's/500m',
  avg_pace_s_per_km: 's/km',
}

/** Höchste Zahl der Nachkommastellen je Einheit; angehängte Nullen entfallen. */
const UNIT_DIGITS: Record<string, number> = { W: 0, 'm/h': 0, N: 0, bpm: 0, kg: 1, cm: 1, '%': 1, 'ml/kg/min': 2, '/min': 1, 'kcal/min': 1, 'km/h': 1 }

/** Eine abgeleitete Kennzahl mit Einheit; Zeiten ab einer Minute und Tempi als m:ss. */
export function formatDerived(key: string, value: number, locale: AppLocale): string {
  const unit = METRIC_UNITS[key] ?? ''
  if (key.startsWith('avg_pace_s_') || (unit === 's' && Math.abs(value) >= 60)) return formatDuration(value)
  // Die Sauerstoffaufnahme steht wie beim Nachrechnen nach Alter immer mit zwei Stellen.
  const text = new Intl.NumberFormat(locale, { minimumFractionDigits: unit === 'ml/kg/min' ? 2 : 0, maximumFractionDigits: UNIT_DIGITS[unit] ?? 2 }).format(value)
  return unit ? `${text}\u00a0${unit}` : text
}

/** Weiten, die auf weniger als einen Meter genau erfasst werden (Sprung, Wurf). */
export const isFineDistance = (slug: string): boolean => getTest(slug)?.primaryUnit === 'm' && (readingStep(slug) ?? 1) < 1

/** Übersetzt gespeicherte Ergebnisse in die Darstellungsform der Listen. */
export function toSummaries(results: StoredResult[], locale: AppLocale): TestSummary[] {
  return results
    .map((result): TestSummary | null => {
      const test = testOf(result.testSlug, result.values)
      if (!test || result.score == null) return null

      // Die aussagekräftigste abgeleitete Metrik als Zusatz unter dem Namen.
      const derived: TestSummary['derived'] = {}
      for (const key of test.derivedMetrics.filter(isMetricShown)) {
        const value = isApproachWatt(result, key) ? null : result.metrics[key]
        if (value != null) derived[key] = { value, unit: METRIC_UNITS[key] ?? null }
      }

      return {
        id: result.id,
        slug: test.slug,
        name: pick(test.name, locale),
        category: test.category,
        dimension: test.dimension,
        performedAt: result.performedAt,
        value: result.score,
        unit: test.primaryUnit,
        direction: test.direction,
        delta: changeReport(results, result).sincePrevious,
        isPersonalBest: isPersonalBest(results, result),
        mark: resultMark(result),
        // Der Index-Signaturtyp liefert `number`, obwohl der Schlüssel fehlen
        // kann — deshalb hier ausdrücklich auf `number | null` festlegen.
        rpe: (result.values.rpe as number | undefined) ?? null,
        derived,
      }
    })
    .filter((x): x is TestSummary => x !== null)
}

/**
 * Primärwert eines Ergebnisses als fertige Zeichenkette mit Einheit.
 *
 * Setzt auf `formatMeasurement` auf statt selbst zu runden: dieselbe Zahl
 * muss in der Diagnostik, im Verlauf und im Bericht identisch aussehen. Eine
 * eigene Rundung an dieser Stelle hatte 2,4 m gezeigt, wo der Verlauf 240 cm
 * schreibt — in einem Bericht für einen Kunden ist das ein Mangel.
 */
export function formatResultValue(
  result: StoredResult,
  locale: AppLocale,
  units: UnitSystem = 'metric',
): string {
  const test = testOf(result.testSlug, result.values)
  if (!test || result.score == null) return '—'
  const { value, unit } = formatMeasurement(result.score, test.primaryUnit, locale, units, isFineDistance(test.slug))
  return `${value}${unit ? `\u00a0${unit}` : ''}`
}

/** Ein Gruppenwert (Median oder Mittel) in der Einheit seiner Kennzahl, wie ein Messwert geschrieben. */
export function formatReferenceValue(entry: { testSlug: string; metricKey: string }, value: number, locale: AppLocale): string {
  const test = getTest(entry.testSlug)
  if (entry.metricKey === 'relative_strength_bw') return `${formatNumber(value, locale, 2)}\u00a0kg/kg`
  const unit = test?.fields.find((f) => f.key === entry.metricKey)?.unit ?? (test?.primaryMetric === entry.metricKey ? test.primaryUnit : METRIC_UNITS[entry.metricKey]) ?? ''
  const shown = ['s', 'kg', 'm', 'cm', 'km', 'W'].includes(unit)
    ? formatMeasurement(value, unit, locale)
    : { value: formatNumber(value, locale, Math.abs(value) >= 10 || Math.abs(value * 10 - Math.round(value * 10)) < 1e-9 ? 1 : 2), unit }
  return `${shown.value}${shown.unit ? `\u00a0${shown.unit}` : ''}`
}

/**
 * Differenz zweier Werte eines Tests mit Einheit, Vorzeichen wie gemessen.
 * `near`: einer der beiden Werte — fünf Meter Unterschied im Lauf sind keine
 * 500 cm. Auch ein Mittel steht so da: 8,25 Wiederholungen sind nicht 8.
 */
export function formatDifference(slug: string, difference: number, locale: AppLocale, { near = 0, signed = true, units = 'metric' as UnitSystem } = {}): string {
  const unit = getTest(slug)?.primaryUnit ?? ''
  const size = Math.abs(difference)
  // Eine Nachkommastelle, wo es eine gibt; zwei nur bei kleinen Kennzahlen ohne groben Schritt (RSI, W/kg).
  const trimmed = (v: number) => formatNumber(v, locale, Number.isInteger(Math.round(v * 10) / 10) ? 0 : 1)
  const shown =
    // Ab 10 m in derselben Einheit wie der Wert: m, im Zollsystem ft (auch beim Lauf, «0,04 mi» liest niemand).
    unit === 'm' && near >= 10 && units === 'imperial' ? { value: formatNumber(size / M_PER_FOOT, locale, isFineDistance(slug) ? decimals(size / M_PER_FOOT) : 0), unit: 'ft' }
    : unit === 'm' && near >= 10 ? { value: formatNumber(size, locale, isFineDistance(slug) ? decimals(size) : 0), unit }
    : unit === 'm' && units === 'metric' ? { value: trimmed(size * 100), unit: 'cm' }
    : ['s', 'kg', 'm', 'cm', 'km'].includes(unit) ? formatMeasurement(size, unit, locale, units)
    : { value: size < 10 && (readingStep(slug) ?? 0) < 0.1 ? formatAmount(size, locale) : trimmed(size), unit }
  const sign = !signed || size < 1e-9 ? '' : difference > 0 ? '+' : '−'
  return `${sign}${shown.value}${shown.unit ? `\u00a0${shown.unit}` : ''}`
}

/**
 * Wie {@link formatDifference}, aber für kleine Beträge (Tempo, Grenze): unter
 * zehn mit Stellen nach Größenordnung (zwei gültige, höchstens drei
 * Nachkommastellen), damit nicht «0,0 s» dasteht. null, wenn auch das null ergäbe.
 */
export function formatFine(slug: string, value: number, locale: AppLocale, { near = 0, signed = true, units = 'metric' as UnitSystem } = {}): string | null {
  const unit = getTest(slug)?.primaryUnit ?? ''
  const metric = units === 'metric'
  const [factor, shownUnit] =
    unit === 'm' && near >= 10 ? (metric ? [1, 'm'] : [1 / M_PER_FOOT, 'ft'])
    : unit === 'm' ? (metric ? [100, 'cm'] : [39.3701, 'in'])
    : unit === 'kg' && !metric ? [1 / KG_PER_LB, 'lb']
    : unit === 'cm' && !metric ? [1 / 2.54, 'in']
    : unit === 'km' && !metric ? [1 / 1.609344, 'mi']
    : [1, unit]
  const x = Math.abs(value) * factor
  if (x < 0.0005) return null
  if (x >= 10) return formatDifference(slug, value, locale, { near, signed, units })
  const digits = Math.min(3, 1 - Math.floor(Math.log10(x)))
  const sign = !signed ? '' : value > 0 ? '+' : '−'
  return `${sign}${formatNumber(x, locale, digits)}${shownUnit ? `\u00a0${shownUnit}` : ''}`
}

/**
 * Zielwert oder Rest zum Ziel: in der Einheit des Ziels und so genau wie
 * eingegeben, damit «2810,5» nicht als «2.811» und ein kleiner Rest nicht als
 * «0» dasteht. `goal` legt fest, ob eine Weite in Metern oder Zentimetern steht.
 */
export function formatGoalValue(slug: string, value: number, goal: number, locale: AppLocale): string {
  const unit = getTest(slug)?.primaryUnit ?? ''
  if (unit === 's') return formatDifference(slug, value, locale, { near: goal, signed: false })
  const cm = unit === 'm' && Math.abs(goal) < 10
  const x = Math.abs(cm ? value * 100 : value)
  let digits = unit === 'kg' ? 1 : 0
  while (digits < 2 && Math.abs(Number(x.toFixed(digits)) - x) > 1e-7) digits++
  const shownUnit = cm ? 'cm' : unit
  return `${formatNumber(x, locale, digits)}${shownUnit ? `\u00a0${shownUnit}` : ''}`
}

/** Was ein Vergleich aus `domain/change.ts` an Zahlen trägt. */
export interface ChangeNumbers {
  changePercent: number | null
  difference: number | null
  base?: { value: number } | null
}

/**
 * Veränderung mit Einheit: «+3,2 %» in Testrichtung (positiv heisst besser).
 * Wo Prozent nichts bedeuten (Stufen, Punkte, von null aus), die Differenz in
 * der Einheit des Tests, wie gemessen. «signed: false» nur neben einem Wort,
 * das die Richtung nennt.
 */
export function formatChange(slug: string, change: ChangeNumbers, locale: AppLocale, { signed = true, units = 'metric' as UnitSystem } = {}): string {
  if (change.changePercent != null) return `${signed ? formatSigned(change.changePercent, locale, 1) : formatNumber(Math.abs(change.changePercent), locale, 1)}\u00a0%`
  if (change.difference != null) return formatDifference(slug, change.difference, locale, { near: change.base?.value, signed, units })
  return '—'
}

/** Die Grenze, ab der eine Veränderung zählt, in derselben Einheit wie {@link formatChange}. */
export function formatLimit(slug: string, change: ChangeNumbers & { detectable: number | null; detectablePercent: number | null }, locale: AppLocale, units: UnitSystem = 'metric'): string {
  if (change.changePercent != null && change.detectablePercent != null) return `${formatNumber(change.detectablePercent, locale, 1)}\u00a0%`
  if (change.detectable != null) return formatDifference(slug, change.detectable, locale, { near: change.base?.value, signed: false, units })
  return '—'
}
