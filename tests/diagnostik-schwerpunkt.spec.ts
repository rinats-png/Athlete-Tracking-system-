import { expect, test } from '@playwright/test'
import { requirementGap } from '../src/domain/requirementGap'
import { nextTests } from '../src/domain/nextTest'
import { radarProfile } from '../src/lib/scoring'
import type { StoredResult } from '../src/lib/store/localStore'
import { withReference } from './referenceFixture'

const asOf = new Date('2026-06-01T12:00:00.000Z')
const cooper = (performedAt: string): StoredResult =>
  ({
    id: `c-${performedAt}`, testSlug: 'cooper_12min', performedAt, values: { distanceM: 2800 }, metrics: { vo2max_ml_kg_min: 41 }, score: 41,
    bodyWeightKg: 78, ageYears: 28, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null,
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    photo: null, context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, createdAt: performedAt,
  }) as StoredResult

/** Stützstellen 40/44/50/60 = P10/P25/P50/P90: 41 liegt im unteren Viertel, 47 darüber. */
function endurance(normative: boolean, value = 41) {
  return withReference(
    { testSlug: 'cooper_12min', metricKey: 'vo2max_ml_kg_min', method: 'percentiles', values: [40, 44, 50, 60], percentileAnchors: [10, 25, 50, 90], disciplineIds: ['run_10k_discipline'], normative },
    () => {
      const results = [{ ...cooper('2026-05-01T10:00:00.000Z'), metrics: { vo2max_ml_kg_min: value } }]
      const axes = radarProfile(results, 'population', asOf, 'run_10k_discipline', { sex: 'male', birthDate: '1998-01-01', disciplineIds: ['run_10k_discipline'] })
      return requirementGap(axes, 'run_10k_discipline').ranked.find((r) => r.axisId === 'endurance')!
    },
  )
}

test.describe('E5: kein Schwerpunkt aus dem Gruppenvergleich', () => {
  test('eine Lage ohne geprüfte Norm öffnet keine Achse', () => {
    const row = endurance(false)
    expect(row.score).toBeLessThan(25)
    expect(row.open).toBe(false)
    expect(row.orientation).toBe(true)
  })
  test('geprüfte Norm im unteren Viertel öffnet die Achse', () => {
    expect(endurance(true).open).toBe(true)
  })
  test('geprüfte Norm über dem unteren Viertel öffnet sie nicht (wie staerken.ts)', () => {
    const row = endurance(true, 47)
    expect(row.score).toBeGreaterThan(25)
    expect(row.score).toBeLessThan(50)
    expect(row.open).toBe(false)
    // Die Norm entscheidet allein, auch keine Orientierung.
    expect(row.orientation).toBe(false)
  })
})

test('Testvorschlag: eine alte Messung ist nicht «noch nichts vorliegt»', () => {
  const list = nextTests(
    { disciplineId: 'run_10k_discipline', additionalDisciplineIds: [], goalKey: null, sex: 'male', birthDate: '1998-01-01', reminderIntervalDays: {}, results: [cooper('2023-05-01T10:00:00.000Z')] },
    asOf,
  )
  expect(list.filter((s) => s.weakAxisId === 'endurance')).toEqual([])
  expect(list.find((s) => s.slug === 'cooper_12min')!.reasons).toContain('overdue')
})
