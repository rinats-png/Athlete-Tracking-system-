import { expect, test } from '@playwright/test'
import { TEST_BY_SLUG } from '../src/data/testCatalog'
import { carryRetiredMetrics, isMetricShown } from '../src/domain/retiredMetrics'
import { provisionalFormulas } from '../src/domain/formulaRegistry'
import { deriveMetrics } from '../src/lib/metrics/derive'
import { radarProfile } from '../src/lib/scoring'
import type { StoredResult } from '../src/lib/store/localStore'

/**
 * Radschwellen- und Schwimmtechnik-Punktwert haben Grenzen ohne Quelle
 * (harte Regel 6): nicht anzeigen, nicht einrechnen. Messwerte und
 * gespeicherte Zahlen bleiben.
 */

const swim = (id: string, day: string, strokeLengthM: number): StoredResult => {
  const values = { thresholdPaceS100: 90, strokeLengthM }
  return {
    id, testSlug: 'swim_incremental', performedAt: `${day}T09:00:00.000Z`, values,
    metrics: deriveMetrics(TEST_BY_SLUG.get('swim_incremental')!, values, { sex: 'male', ageYears: 30, bodyWeightKg: 80 } as never),
    score: 90, bodyWeightKg: 80, ageYears: 30, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null,
    notes: '', createdAt: `${day}T09:00:00.000Z`, updatedAt: `${day}T09:00:00.000Z`,
  } as unknown as StoredResult
}

test('nicht angezeigt, nicht als gerechnet geführt, aber weiter gespeichert', () => {
  for (const key of ['bike_threshold_score', 'swim_technique_score']) {
    expect(isMetricShown(key), key).toBe(false)
    expect(provisionalFormulas().map((f) => f.metricKey)).not.toContain(key)
  }
  expect(swim('a', '2026-11-01', 2).metrics.swim_technique_score).toBeGreaterThan(0)
})

test('die Schwimmtechnik-Achse trägt keine Zahl, die Messung bleibt gezählt', () => {
  const axis = radarProfile([swim('a', '2026-11-01', 2), swim('b', '2026-12-01', 1.8)], 'personal_best', new Date('2026-12-20'), 'freestyle')
    .find((a) => a.axisId === 'swim_technique')!
  expect(axis.score).toBeNull()
  expect(axis.hasData).toBe(true)
  expect(axis.testCount).toBeGreaterThan(0)
})

test('erneutes Speichern nimmt den neu gerechneten Wert, nicht den alten', () => {
  const alt = swim('a', '2026-11-01', 2)
  const neu = swim('a', '2026-11-01', 1.5)
  expect(carryRetiredMetrics(alt, neu)).toEqual(neu.metrics)
})
