import { expect, test } from '@playwright/test'
import { RATING_THRESHOLDS, rateResult, ratingFromPercentile } from '../src/domain/rating'
import { mitSjftKlassen, withReference } from './referenceFixture'
import type { StoredResult } from '../src/lib/store/localStore'
import { revisedVersionOf } from '../src/domain/protocolRevision'

/**
 * Die Einordnung Schwach → Durchschnitt → Gut → Sehr gut → Elite.
 *
 * Jeder Fall hier hält fest, dass eine Stufe nur aus einer benannten Referenz
 * entsteht und die Richtung des Tests respektiert. Ein Fall, der bricht,
 * hiesse: jemand liest eine Stufe, die aus nichts entstanden ist.
 */

const result = (
  testSlug: string,
  values: Record<string, number>,
  metrics: Record<string, number> = {},
  overrides: Partial<StoredResult> = {},
): StoredResult =>
  ({
    id: `${testSlug}-1`,
    testSlug,
    performedAt: '2026-05-01T09:00:00.000Z',
    values,
    metrics,
    score: Object.values(values)[0] ?? null,
    protocol: { version: revisedVersionOf(testSlug), invalidAttempts: [] },
    bodyWeightKg: 78,
    ageYears: 28,
    sex: 'male',
    assessmentId: null,
    attempts: [],
    attemptSelection: null,
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
    createdAt: '2026-05-01T09:00:00.000Z',
    ...overrides,
  }) as StoredResult

const male = (disciplineIds: string[] = []) => ({ sex: 'male' as const, birthDate: '1998-01-01', disciplineIds })

test.describe('Einordnung', () => {
  test('die Schwellen sind die ganzzahligen Standardabweichungen', () => {
    // −1 SD ≈ P15,9 · Mittel = P50 · +1 SD ≈ P84,1 · +2 SD ≈ P97,7
    expect(RATING_THRESHOLDS.map((t) => t.minPercentile)).toEqual([97.7, 84.1, 50, 15.9, 0])
    expect(ratingFromPercentile(10)).toBe('weak')
    expect(ratingFromPercentile(30)).toBe('average')
    expect(ratingFromPercentile(60)).toBe('good')
    expect(ratingFromPercentile(90)).toBe('very_good')
    expect(ratingFromPercentile(99)).toBe('elite')
    expect(ratingFromPercentile(null)).toBeNull()
  })

  test('Mittelwert der Athletenkohorte ergibt «Gut» an der Grenze zu Durchschnitt', () => {
    // Der Mittelwert ist P50 — die Untergrenze von «Gut».
    withReference({ testSlug: '*', metricKey: 'vo2max_ml_kg_min', method: 'mean_sd', mean: 50, sd: 5 }, () => {
      const rating = rateResult(result('cooper_12min', { distanceM: 3000 }, { vo2max_ml_kg_min: 50 }), male(['mma']))
      expect(rating.basis).toBe('percentile')
      expect(rating.level).toBe('good')
      expect(rating.comparison?.entry.cohort).toBe('athlete')
      expect(rating.metricKey).toBe('vo2max_ml_kg_min')
    })
  })

  test('zwei Standardabweichungen über dem Athletenmittel sind Elite, zwei darunter schwach', () => {
    withReference({ testSlug: '*', metricKey: 'vo2max_ml_kg_min', method: 'mean_sd', mean: 50, sd: 5 }, () => {
      const high = rateResult(result('cooper_12min', { distanceM: 3500 }, { vo2max_ml_kg_min: 60.1 }), male(['mma']))
      const low = rateResult(result('cooper_12min', { distanceM: 2000 }, { vo2max_ml_kg_min: 39.9 }), male(['mma']))
      expect(high.level).toBe('elite')
      expect(low.level).toBe('weak')
    })
  })

  test('bei «kleiner ist besser» ist der schnellere Wert die bessere Stufe', () => {
    withReference({ testSlug: 'sprint_10m', metricKey: 'durationSeconds', method: 'mean_sd', mean: 2, sd: 0.1 }, () => {
      const fast = rateResult(result('sprint_10m', { durationSeconds: 1.79 }), male(['mma']))
      const slow = rateResult(result('sprint_10m', { durationSeconds: 2.21 }), male(['mma']))
      expect(fast.level).toBe('elite')
      expect(slow.level).toBe('weak')
    })
  })

  test('publizierte Bänder: der Bandname der Quelle, weder Stufe noch Perzentil', () => {
    // SJFT-Metaanalyse, Senioren (Sterkowicz-Przybycień et al. 2019):
    // ≤ 10,47 excellent · ≤ 11,68 good · ≤ 14,22 regular · ≤ 15,43 poor · darüber very poor.
    const zurueck = mitSjftKlassen()
    const best = rateResult(result('special_judo_fitness_test', { throwsA: 7 }, { sjft_index: 10.4 }), male(['judo']))
    const mid = rateResult(result('special_judo_fitness_test', { throwsA: 6 }, { sjft_index: 13 }), male(['judo']))
    const worst = rateResult(result('special_judo_fitness_test', { throwsA: 5 }, { sjft_index: 16 }), male(['judo']))
    zurueck()
    expect(best.basis).toBe('band')
    expect(best.comparison?.percentile).toBeNull()
    for (const r of [best, mid, worst]) expect([r.level, r.gap]).toEqual([null, 'source_band'])
    expect([best, mid, worst].map((r) => r.comparison?.entry.bands?.indexOf(r.comparison.band!))).toEqual([0, 2, 4])
  })

  test('die Athletenkohorte der eigenen Sportart trägt die Stufe, nicht die Bevölkerung', () => {
    const rating = withReference({ testSlug: 'grip_strength', metricKey: 'gripKg', method: 'mean_sd', mean: 40, sd: 8, disciplineIds: ['fencing'] }, () =>
      rateResult(result('grip_strength', { gripKg: 43, posture: 1 }), male(['fencing'])))
    expect(rating.comparison?.entry.cohort).toBe('athlete')
    expect(rating.comparison?.entry.disciplineIds).toContain('fencing')
    // Die Bevölkerungsreferenz bleibt als Alternative erhalten (§17).
    expect(rating.alternatives.some((c) => c.entry.cohort === 'population')).toBe(true)
  })

  test('Griffkraft Erwachsener: Perzentil nur zur Orientierung, keine Stufe', () => {
    // Tomkinson et al. 2025 ist auf «sitzend», hydraulisches Gerät und die beste
    // Hand harmonisiert (Entscheidung der Leitung): Perzentil ja, Stufe nein.
    const rating = rateResult(result('grip_strength', { gripKg: 52, posture: 1 }), { ...male(), birthDate: '1979-01-01' })
    expect(rating.level).toBeNull()
    expect(rating.basis).toBe('none')
    expect(rating.gap).toBe('orientation_only')
    expect(rating.comparison?.percentile).toBeNull()
    expect(rating.comparison?.orientationPercentile).toBeGreaterThan(0)
    expect(rating.comparison?.entry.protocolNote?.de).toMatch(/sitzend/)
  })

  test('ohne Referenz gibt es keine Stufe — und der Grund steht dabei', () => {
    const rating = rateResult(result('wall_sit_hold', { durationSeconds: 120 }), male())
    expect(rating.level).toBeNull()
    expect(rating.gap).toBe('no_reference')
  })

  test('Unterarmstütze ohne Angabe zur Ausführung: keine Stufe, die Ausführung wird genannt', () => {
    // Für Erwachsene gilt die Gruppe nur mit einer bestimmten Abbruchregel (`stopRule`).
    const rating = rateResult(result('plank_hold', { durationSeconds: 120 }), male())
    expect([rating.level, rating.comparison, rating.gap]).toEqual([null, null, 'no_variant'])
  })

  test('ohne Geschlecht keine geschlechtsgebundene Referenz', () => {
    const rating = rateResult(
      result('grip_strength', { gripKg: 52, posture: 1 }, {}, { sex: 'other' }),
      { sex: 'other', birthDate: '1998-01-01', disciplineIds: [] },
    )
    expect(rating.level).toBeNull()
    expect(rating.gap).toBe('sex_other')
  })

  test('das Alter zum Messzeitpunkt zählt, nicht das heutige', () => {
    // Mit 72 Jahren gemessen: das Altersband 70–74 gilt, nicht das heutige.
    const rating = rateResult(
      result('grip_strength', { gripKg: 20, posture: 1 }, {}, { sex: 'female', ageYears: 72 }),
      { sex: 'female', birthDate: '1954-01-01', disciplineIds: [] },
    )
    expect(rating.comparison?.entry.ageMin).toBe(70)
  })
})
