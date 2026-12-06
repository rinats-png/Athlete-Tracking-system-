import { getTest } from '@/data/testCatalog'
import { isPersonalBest } from '@/lib/scoring'
import { changeReport } from '@/domain/change'
import { formatMeasurement, formatNumber, type UnitSystem } from '@/lib/format'
import type { AppLocale, TestSummary } from '@/types/domain'
import type { StoredResult } from '@/lib/store/localStore'
import { pick } from '@/i18n/pick'
import { recordedMetric } from '@/lib/metrics/derive'

/** Kurzformen der abgeleiteten Metriken für die Ergebnisliste. */
const METRIC_UNITS: Record<string, string> = {
  vo2max_ml_kg_min: 'ml/kg/min',
  one_rm_kg: 'kg',
  relative_strength_bw: '× KG',
  sinclair_points: 'Sinclair',
  avg_pace_s_per_500m: 's/500m',
  avg_pace_s_per_km: 's/km',
  avg_velocity_m_s: 'm/s',
  avg_power_w: 'W',
  watts_per_kg: 'W/kg',
  peak_power_w: 'W',
  peak_power_w_per_kg: 'W/kg',
  load_relative: '× KG',
  total_reps: 'Wdh.',
  reps_per_minute: '/min',
  calories_per_minute: 'kcal/min',
}

export function formatMetricValue(key: string, value: number, locale: AppLocale, digits: number): string {
  const unit = METRIC_UNITS[key]
  return `${formatNumber(value, locale, digits)}${unit ? `\u00a0${unit}` : ''}`
}

/** Übersetzt gespeicherte Ergebnisse in die Darstellungsform der Listen. */
export function toSummaries(results: StoredResult[], locale: AppLocale): TestSummary[] {
  return results
    .map((result): TestSummary | null => {
      const test = getTest(result.testSlug)
      if (!test || result.score == null) return null

      // Die aussagekräftigste abgeleitete Metrik als Zusatz unter dem Namen.
      const derived: TestSummary['derived'] = {}
      for (const key of test.derivedMetrics) {
        const value = recordedMetric(result, key)
        if (value != null) derived[key] = { value, unit: METRIC_UNITS[key] ?? null }
      }

      const change = changeReport(results, result)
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
        deltaPercent: change.changePercent,
        deltaProven: change.verdict === 'better' || change.verdict === 'worse',
        isPersonalBest: isPersonalBest(results, result),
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
  const test = getTest(result.testSlug)
  if (!test || result.score == null) return '—'
  const { value, unit } = formatMeasurement(result.score, test.primaryUnit, locale, units)
  return `${value}${unit ? `\u00a0${unit}` : ''}`
}
