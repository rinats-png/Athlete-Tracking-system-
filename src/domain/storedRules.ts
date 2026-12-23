/**
 * Gespeicherte Ergebnisse, gelesen nach den heutigen Rechenregeln.
 *
 * Wo eine Regel später eine Grenze bekommen oder sich geändert hat, stünde sonst
 * eine Zahl als Bestleistung da, die heute nicht mehr entsteht. Hier entsteht
 * dafür eine SICHT: der Bestand bleibt, wie er ist, `formerly` hält fest, was
 * gespeichert ist. Ohne die nötigen Eingaben wird nichts angefasst.
 */
import { getTest } from '@/data/testCatalog'
import type { StoredResult } from '@/lib/store/localStore'

export interface Formerly {
  score: number | null
  metrics: Record<string, number>
}

export type RuleSource = Pick<StoredResult, 'testSlug' | 'values' | 'metrics' | 'ageYears' | 'sex'> & { bodyWeightKg?: number | null; score?: number | null }

/** Die Kennzahlen, die der Test selbst rechnet, bei einem gegebenen Alter — gerundet wie beim Speichern. */
export function derivedAt(result: RuleSource, ageYears: number | null): Record<string, number> {
  const test = getTest(result.testSlug)
  const out: Record<string, number> = {}
  test?.derive?.(
    result.values,
    { ageYears, bodyWeightKg: result.bodyWeightKg ?? null, sex: result.sex },
    (key, value) => {
      if (value != null && Number.isFinite(value)) out[key] = Math.round(value * 1000) / 1000
    },
    test,
  )
  return out
}

/** Kennzahlen je Test, deren Regel sich geändert hat. */
const RECHECKED: Record<string, string[]> = {
  swim_css_test: ['css_pace_s_100m', 'css_speed_m_s'],
  brick_bike_run: ['avg_pace_s_per_km'],
  // Mehr als zwei Restwiederholungen sind seit der Feldgrenze unmöglich: keine Gesamtzahl daraus.
  grappling_circuit_5min: ['total_reps'],
  // Mehr Höhenmeter als Strecke ist nicht möglich: keine Steigung, keine Steigleistung daraus.
  uphill_run_test: ['vertical_speed_m_per_h', 'grade_percent'],
  downhill_run_test: ['grade_percent'],
  critical_speed_run: ['critical_speed_m_s', 'd_prime_m', 'cs_see_m'],
  fv_profile_jump: ['f0_n_per_kg', 'v0_m_s', 'pmax_w_per_kg_fv'],
  cooper_12min: ['vo2max_ml_kg_min'],
  // Erste 30 s grösser als die Summe: daraus standen früher 100 %.
  punch_test_60s: ['fatigue_index_percent'],
  kick_test_60s: ['fatigue_index_percent'],
  punch_test_180s: ['fatigue_index_percent'],
  uchi_komi_fitness_test: ['fatigue_index_percent'],
  jjapt: ['fatigue_index_percent'],
}

const inputMissing = (test: NonNullable<ReturnType<typeof getTest>>, values: StoredResult['values']) => test.fields.some((field) => field.required && values[field.key] == null)

/**
 * Der Hauptwert ist nach einer geänderten Regel zu prüfen, aber eine
 * Pflichteingabe fehlt: die Zahl bleibt sichtbar, zählt aber in keinem Vergleich.
 */
export function unverifiable({ testSlug, values }: Pick<StoredResult, 'testSlug' | 'values'>): boolean {
  const test = getTest(testSlug)
  return !!test && !!values && !!RECHECKED[testSlug]?.includes(test.primaryMetric) && inputMissing(test, values)
}

/** Kennzahlen, die die heutige Regel nicht mehr ergibt. */
export function droppedKeys(result: object & { metrics: Record<string, number> }): string[] {
  const formerly = 'formerly' in result ? (result.formerly as Formerly) : null
  return formerly ? Object.keys(formerly.metrics).filter((key) => result.metrics[key] == null) : []
}

/** Ohne Abweichung dasselbe Objekt. */
export function underCurrentRules<T extends RuleSource>(result: T): T & { formerly?: Formerly } {
  const test = getTest(result.testSlug)
  if (!test) return result
  // Seitenvergleiche: 0 gegen 0 ist keine gemessene Gleichheit.
  const keys = RECHECKED[result.testSlug] ?? (test.derivedMetrics.includes('asymmetryPercent') ? ['asymmetryPercent'] : [])
  if (!keys.some((key) => result.metrics[key] != null)) return result
  // Ermüdungsindex und Zirkelsumme brauchen nur ihre eigenen Eingaben; sonst zählt jede Pflichteingabe.
  const needed = keys[0] === 'fatigue_index_percent' ? ['reps', 'repsFirst30'] : keys[0] === 'total_reps' ? ['rounds', 'partialReps'] : null
  if (needed ? needed.some((key) => result.values[key] == null) : inputMissing(test, result.values)) return result
  // Ohne Gewicht lässt sich Pmax nicht nachrechnen.
  if (result.testSlug === 'fv_profile_jump' && result.bodyWeightKg == null) return result

  const now = derivedAt(result, result.ageYears)
  const metrics = { ...result.metrics }
  let changed = false
  for (const key of keys) {
    const stored = metrics[key]
    if (stored == null || (now[key] != null && Math.abs(now[key] - stored) <= 0.002)) continue
    if (now[key] == null) delete metrics[key]
    else metrics[key] = now[key]
    changed = true
  }
  if (!changed) return result
  const score = keys.includes(test.primaryMetric) && result.score != null ? (metrics[test.primaryMetric] ?? null) : result.score
  return { ...result, metrics, score, formerly: { score: result.score ?? null, metrics: result.metrics } }
}
