import { expect, test } from '@playwright/test'
import { assessQuality } from '../src/domain/dataQuality'
import { athleteAtMeasurementAge, atMeasurementAge } from '../src/domain/measurementAge'
import type { StoredResult } from '../src/lib/store/localStore'

// R1 der Gegenprüfung: Werte, die nach heutiger Regel nicht entstehen, zählen nicht weiter.
// Beim Lesen neu abgeleitet; der Bestand bleibt, wie er ist.

const alt = (testSlug: string, values: Record<string, number>, metrics: Record<string, number>, score: number) =>
  ({ id: testSlug, testSlug, performedAt: '2026-05-01T10:00:00.000Z', values, metrics, score, bodyWeightKg: 70, ageYears: 30, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null }) as unknown as StoredResult

test('CSS unter dem Doppelten der 200-m-Zeit: kein Wert, Rohzeiten bleiben, Bestand unverändert', () => {
  const stored = alt('swim_css_test', { time400S: 350, time200S: 200 }, { css_pace_s_100m: 75, css_speed_m_s: 1.333 }, 75)
  const view = atMeasurementAge(stored, null)
  expect([view.score, view.metrics.css_pace_s_100m, view.metrics.css_speed_m_s]).toEqual([null, undefined, undefined])
  expect(view.values).toEqual({ time400S: 350, time200S: 200 })
  expect([stored.score, stored.metrics.css_pace_s_100m]).toEqual([75, 75])
  const quality = assessQuality(view)
  expect(quality.status).toBe('incomplete')
  expect(quality.reasons).toEqual(expect.arrayContaining(['quality.cssOrder', 'quality.storedUnderOldRule']))
  // Auch über den Weg, den alle Ansichten nehmen.
  expect(athleteAtMeasurementAge({ profile: { birthDate: null }, results: [stored] }).results[0].score).toBeNull()
})

test('gültige Werte bleiben dasselbe Objekt', () => {
  const ok = alt('swim_css_test', { time400S: 400, time200S: 190 }, { css_pace_s_100m: 105, css_speed_m_s: 0.952 }, 105)
  expect(atMeasurementAge(ok, null)).toBe(ok)
})

test('Koppeltest: altes Lauftempo aus Gesamtzeit ohne mögliche Laufzeit entfällt', () => {
  const view = atMeasurementAge(alt('brick_bike_run', { durationSeconds: 1300, bikeMinutes: 20, runDistanceM: 5000 }, { avg_pace_s_per_km: 20 }, 1300), null)
  expect(view.metrics.avg_pace_s_per_km).toBeUndefined()
})

test('Seitenvergleich aus 0 gegen 0: kein «0 %»', () => {
  const view = atMeasurementAge(alt('pistol_squat_test', { repsLeft: 0, repsRight: 0 }, { asymmetryPercent: 0, reps: 0 }, 0), null)
  expect(view.metrics.asymmetryPercent).toBeUndefined()
})
