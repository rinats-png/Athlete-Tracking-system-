import { expect, test } from '@playwright/test'
import { assessQuality } from '../src/domain/dataQuality'
import { flagsFor } from '../src/domain/flags'
import { needsEffortConfirmation } from '../src/features/tests/preparation'
import type { StoredResult } from '../src/lib/store/localStore'

/** Vorschlag 5: Wo die Vorschrift nicht zur Ausbelastung führt, ist eine tiefe RPE kein Mangel. */

const SCHONEND = ['submax_efficiency_bike', 'hr_drift_test', 'vt1_talk_test', 'opener_simulation', 'downhill_run_test', 'lactate_step_test']

/** Pflichtvorgaben; ohne sie wäre das Ergebnis aus einem anderen Grund unvollständig. */
const VORGABEN: Record<string, Record<string, number>> = {
  submax_efficiency_bike: { targetPowerW: 150 },
  downhill_run_test: { distanceM: 2000, elevationLossM: 150 },
}

const result = (testSlug: string, values: Record<string, number>): StoredResult =>
  ({
    id: 'r1',
    testSlug,
    performedAt: '2026-05-01T09:00:00.000Z',
    values: { ...VORGABEN[testSlug], ...values },
    metrics: {},
    score: 100,
    bodyWeightKg: 82,
    ageYears: 34,
    sex: 'male',
    assessmentId: null,
    attempts: [],
    attemptSelection: null,
  }) as unknown as StoredResult

test('bewusst schonende Tests mit tiefer RPE bleiben gültig und ohne Markierung', () => {
  for (const slug of SCHONEND) {
    const r = result(slug, { rpe: 5 })
    expect.soft(assessQuality(r), slug).toEqual({ status: 'valid', reasons: [] })
    expect.soft(flagsFor(r, [r]).map((f) => f.kind), slug).not.toContain('submaximal_effort')
  }
})

test('andere Maximaltests mit tiefer RPE bleiben fraglich', () => {
  for (const slug of ['swim_incremental', 'back_squat_1rm']) {
    const r = result(slug, { rpe: 5 })
    expect.soft(assessQuality(r).reasons, slug).toContain('quality.submaximal')
    expect.soft(flagsFor(r, [r]).map((f) => f.kind), slug).toContain('submaximal_effort')
  }
})

test('eine tiefe RPE hebt die Startbestätigung nicht auf', () => {
  for (const slug of ['opener_simulation', 'downhill_run_test', 'lactate_step_test']) {
    expect(needsEffortConfirmation({ slug }), slug).toBe(true)
  }
})

/** Vorschlag 6: «aus vielen Wiederholungen geschätzt» nur, wo ein 1RM gerechnet wird. */
test('Klimmzüge mit 25 Wiederholungen sind keine Schätzung, ein 1RM aus 12 schon', () => {
  expect(assessQuality(result('pull_up_max_reps', { reps: 25 }))).toEqual({ status: 'valid', reasons: [] })
  expect(assessQuality(result('back_squat_1rm', { loadKg: 100, reps: 12 })).reasons).toContain('quality.estimatedFromManyReps')
})
