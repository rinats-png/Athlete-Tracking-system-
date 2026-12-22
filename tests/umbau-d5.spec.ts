import { expect, test } from '@playwright/test'
import { performanceBalance } from '../src/domain/analytics'
import { performanceScore } from '../src/domain/performanceScore'
import type { RatingContext } from '../src/domain/referenceSelection'
import { radarProfile } from '../src/lib/scoring'
import type { StoredResult } from '../src/lib/store/localStore'
import type { AxisBasis, RadarAxis } from '../src/types/domain'

/** Umbau D5/D6: gemeinsame Vergleichsgrundlage, gleiches Protokoll, Referenzstand, persönlicher Vergleich. Fiktive Daten. */

const result = (id: string, testSlug: string, date: string, score: number, over: Partial<StoredResult> = {}): StoredResult =>
  ({
    id, testSlug, performedAt: `${date}T09:00:00.000Z`, values: {}, metrics: {}, score,
    bodyWeightKg: 75, ageYears: 25, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null,
    createdAt: `${date}T09:00:00.000Z`, ...over,
  }) as StoredResult
const asOf = new Date('2026-06-01T00:00:00Z')
const ctx = (disciplineIds: string[]): RatingContext => ({ sex: 'male', birthDate: null, disciplineIds })
const axis = (results: StoredResult[], context: RatingContext, id: string) =>
  radarProfile(results, 'population', asOf, null, context).find((a) => a.axisId === id)!

test.describe('Gemeinsame Grundlage', () => {
  const karate = result('k', 'sprint_10m', '2026-05-01', 1.8, { metrics: { durationSeconds: 1.8 } })
  const mma = result('m', 'countermovement_jump', '2026-04-01', 45, { metrics: { jumpHeightCm: 45 } })

  test('eine Achse mittelt nicht über zwei Gruppen; der andere Test bleibt gezählt', () => {
    const both = ctx(['karate', 'mma'])
    const alone = axis([karate], both, 'power')
    const other = axis([mma], both, 'power')
    expect(alone.basis!.key).not.toBe(other.basis!.key)
    const mixed = axis([karate, mma], both, 'power')
    expect(mixed.score).toBe(alone.score)
    expect(mixed.basis).toEqual(alone.basis)
    expect(mixed.testCount).toBe(2)
    expect(mixed.otherBasisTests).toBe(1)
    // Die Reihenfolge im Bestand entscheidet nicht.
    expect(axis([mma, karate], both, 'power')).toEqual(mixed)
  })

  const basis = (key: string, evidence: AxisBasis['evidence'] = 'published'): AxisBasis => ({ key, cohort: 'athlete', label: { de: key, en: key }, evidence }) as AxisBasis
  const rated = (axisId: string, score: number, b: AxisBasis): RadarAxis =>
    ({ axisId, dimension: null, score, testCount: 1, latestPerformedAt: '2026-05-01', hasData: true, basis: b, otherBasisTests: 0 })

  test('kein Gesamtwert über verschiedene Gruppen oder Belegarten', () => {
    const [a, b] = [basis('A'), basis('B')]
    const mixed = performanceScore([rated('endurance', 90, a), rated('power', 20, b), rated('max_strength', 50, a)])
    expect(mixed).toMatchObject({ value: null, ratedAxes: 2, otherBasisAxes: 1, basisCount: 2 })
    const same = performanceScore([rated('endurance', 90, a), rated('power', 20, b), rated('max_strength', 50, a), rated('strength_endurance', 40, a)])
    expect(same).toMatchObject({ value: 60, provisional: true })
    const estimated = basis('A', 'model')
    expect(performanceScore([rated('endurance', 90, estimated), rated('max_strength', 50, estimated), rated('power', 40, estimated)]).provisional).toBe(true)
  })

  test('stärkste und schwächste Achse stammen aus derselben Gruppe', () => {
    const [a, b] = [basis('A'), basis('B')]
    const balance = performanceBalance([rated('endurance', 60, a), rated('power', 1, b), rated('max_strength', 40, a)])
    expect(JSON.stringify(balance)).toContain('max_strength')
    expect(JSON.stringify([balance.strongest, balance.weakest])).not.toContain('power')
  })
})
