import { expect, test } from '@playwright/test'
import { durabilityPoints } from '../src/domain/durability'
import { sameProtocol } from '../src/domain/protocolMatch'
import { hyroxBreakdown } from '../src/domain/raceSim'
import { deriveMetrics } from '../src/lib/metrics/derive'
import { getTest } from '../src/data/testCatalog'
import { HYROX_STATIONS } from '../src/data/testCatalogRaceSim'
import type { StoredResult } from '../src/lib/store/localStore'

/**
 * Wettkampfsimulationen: verglichen wird nur unter gleichen Vorgaben.
 */

const TODAY = '2026-09-26'
const day = (o: number) => new Date(Date.parse(`${TODAY}T00:00:00Z`) + o * 86_400_000).toISOString().slice(0, 10)

function stored(slug: string, values: Record<string, number>, offset: number, { abort = '' } = {}): StoredResult {
  const at = `${day(offset)}T10:00:00.000Z`
  const def = getTest(slug)!
  const metrics = deriveMetrics(def, values, { bodyWeightKg: 80, ageYears: 30, sex: 'male' })
  return {
    id: `${slug}${offset}`,
    testSlug: slug,
    performedAt: at,
    values,
    metrics,
    score: metrics[def.primaryMetric] ?? values[def.primaryMetric] ?? null,
    bodyWeightKg: 80,
    ageYears: 30,
    sex: 'male',
    assessmentId: null,
    attempts: [],
    attemptSelection: null,
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: abort, invalidAttempts: [] },
    photo: null,
    createdAt: at,
  }
}

const combat = (offset: number, { rest = 60, rounds = 3 } = {}) =>
  stored('combat_rounds', { ...Object.fromEntries(Array.from({ length: rounds }, (_, i) => [`round${i + 1}Actions`, 60 - i * 3])), roundSeconds: 180, restSeconds: rest }, offset)

const STATION: Record<string, number> = { skiErg: 260, sledPush: 180, sledPull: 200, burpeeBroadJump: 270, row: 270, farmersCarry: 110, sandbagLunges: 240, wallBalls: 330 }

function sim(offset: number, stations: Record<string, number> = {}, extra: Record<string, number> = {}, options = {}) {
  const v: Record<string, number> = { ...extra }
  ;[280, 285, 290, 290, 295, 295, 300, 300].forEach((s, i) => (v[`run${i + 1}Seconds`] = s))
  for (const s of HYROX_STATIONS) v[`${s}Seconds`] = stations[s] ?? STATION[s]
  return stored('hyrox_simulation', v, offset, options)
}

/** Simulationen mit diesen Schlittenzeiten, die letzte gestern. */
const sleds = (...times: number[]) => times.map((t, i) => sim(-1 - (times.length - 1 - i) * 20, { sledPush: t }))
const sledRow = (results: StoredResult[]) => hyroxBreakdown(results)!.stations.find((s) => s.station === 'sledPush')!

test.describe('Vergleich nur unter gleichen Vorgaben', () => {
  test('Runden: andere Pause beginnt eine neue Reihe', () => {
    const results = [combat(-40), combat(-30), combat(-1, { rest: 30 })]
    expect(durabilityPoints(results).map((p) => p.resultId)).toEqual([results[2].id])
    expect(sameProtocol(results[0], results[2])).toBe(false)
  })

  test('Runden: andere Rundenzahl beginnt eine neue Reihe', () => {
    const results = [combat(-40), combat(-30), combat(-1, { rounds: 5 })]
    expect(durabilityPoints(results).map((p) => p.resultId)).toEqual([results[2].id])
    expect(sameProtocol(results[0], results[1])).toBe(true)
  })

  test('Brick: nur 5 km Lauf gegen die frische 5-km-Pace', () => {
    const fresh = { ...stored('run_5k', { durationSeconds: 1200 }, -10), metrics: { avg_pace_s_per_km: 240 } }
    const brick = { ...stored('brick_bike_run', { durationSeconds: 7200, bikeMinutes: 60, runDistanceM: 10000 }, -1), metrics: { avg_pace_s_per_km: 300 } }
    expect(durabilityPoints([fresh, brick])).toHaveLength(0)
  })

  test('HYROX: abgebrochene und fragliche frühere Simulationen zählen nicht', () => {
    const results = [sim(-60), sim(-50, { sledPush: 400 }, {}, { abort: 'Krampf' }), sim(-40, { sledPush: 400 }, { rpe: 3 }), sim(-1)]
    const b = hyroxBreakdown(results)!
    expect(b.priorSims).toBe(1)
    expect(sledRow(results).ownMedian).toBe(180)
  })

  test('HYROX: die jüngste Simulation bleibt sichtbar, auch abgebrochen', () => {
    const results = [...sleds(180, 180, 180, 180, 180), sim(0, { sledPush: 240 }, {}, { abort: 'Krampf' })]
    const b = hyroxBreakdown(results)!
    expect(b.resultId).toBe(results[5].id)
    expect(b.stations.every((s) => s.verdict === 'no_history')).toBe(true)
  })
})

