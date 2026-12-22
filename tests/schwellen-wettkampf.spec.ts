import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { durabilityPoints } from '../src/domain/durability'
import { sameProtocol } from '../src/domain/protocolMatch'
import { hyroxBreakdown } from '../src/domain/raceSim'
import { runInsights, type InsightContext } from '../src/domain/insightEngine'
import { deriveMetrics } from '../src/lib/metrics/derive'
import { getTest } from '../src/data/testCatalog'
import { HYROX_STATIONS } from '../src/data/testCatalogRaceSim'
import type { StoredResult } from '../src/lib/store/localStore'

/**
 * Wettkampfsimulationen: verglichen wird nur unter gleichen Vorgaben, und ein
 * Stationsurteil braucht sechs Simulationen und zwei gleichgerichtete (KYDON-Regel).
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

function ctx(results: StoredResult[]): InsightContext {
  return { today: TODAY, axes: [], results, assessments: [], profile: { sex: 'male', birthDate: '1995-01-01' }, diary: [], workouts: [], decisions: [], observations: [], meals: [], nutrition: { pal: 1.55, weightRateBand: null }, can: () => true }
}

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

test.describe('Brick: der 5-km-Lauf wird nicht nach Vorgaben gefiltert', () => {
  test('ein neuer 5-km-Lauf mit Notiz löscht die früheren Brick-Punkte nicht', () => {
    const run = (offset: number) => ({ ...stored('run_5k', { durationSeconds: 1200 }, offset), metrics: { avg_pace_s_per_km: 240 } })
    const brick = { ...stored('brick_bike_run', { durationSeconds: 5100, bikeMinutes: 60, runDistanceM: 5000 }, -20), metrics: { avg_pace_s_per_km: 300 } }
    const noted = run(-1)
    noted.protocol = { ...noted.protocol!, deviation: 'Gegenwind' }
    expect(durabilityPoints([run(-30), brick, noted]).map((p) => p.resultId)).toEqual([brick.id])
  })
})

/** Zweite Messung am selben Tag, zwei Stunden später. */
const later = (r: StoredResult): StoredResult => ({ ...r, id: `${r.id}-b`, performedAt: r.performedAt.replace('T10:', 'T12:') })

test.describe('Zwei Simulationen am selben Tag bestätigen einander nicht', () => {
  test('HYROX-Station: je Kalendertag zählt die letzte', () => {
    const prior = sleds(180, 180, 180, 180, 180)
    const slow = sim(0, { sledPush: 215 })
    const results = [...prior, slow, later(slow)]
    expect(sledRow(results).verdict).toBe('within_noise')
    expect(hyroxBreakdown(results)!.resultId).toBe(`${slow.id}-b`)
    expect(hyroxBreakdown(results)!.confirmation!.resultId).toBe(prior[4].id)
  })

  test('Reihen der Ermüdungsresistenz: je Kalendertag ein Punkt', () => {
    const first = combat(-1)
    expect(durabilityPoints([combat(-20), first, later(first)]).map((p) => p.resultId)).toEqual([combat(-20).id, `${first.id}-b`])
  })
})

test.describe('Stationsurteil erst ab sechs Simulationen und nur bei zweien', () => {
  test('eine langsame Simulation: Zahl ohne Urteil', () => {
    const results = sleds(178, 182, 180, 181, 180, 215)
    expect(sledRow(results).verdict).toBe('within_noise')
    expect(runInsights(ctx(results), []).active.filter((i) => i.ruleId === 'hyrox_station_slower')).toHaveLength(0)
  })

  test('beide jüngsten langsamer: Urteil und ein Hinweis mit beiden als Beleg', () => {
    const results = sleds(178, 182, 180, 181, 214, 215)
    const row = sledRow(results)
    expect(row.verdict).toBe('slower')
    expect(hyroxBreakdown(results)!.priorSims).toBe(4)
    const hits = runInsights(ctx(results), []).active.filter((i) => i.ruleId === 'hyrox_station_slower')
    expect(hits).toHaveLength(1)
    expect(hits[0].evidence.map((e) => e.id)).toEqual([results[4].id, results[5].id])
    expect(hits[0].ruleVersion).toBe('1.1.0')
  })

  test('beide jüngsten schneller: Urteil «schneller»', () => {
    expect(sledRow(sleds(178, 182, 180, 181, 150, 151)).verdict).toBe('faster')
  })

  test('fünf Simulationen reichen nicht', () => {
    const results = sleds(180, 180, 180, 215, 215)
    expect(sledRow(results).verdict).toBe('within_noise')
    expect(sledRow(results).detectablePct).toBeNull()
  })

  test('genau 3 % ist noch keine Abweichung', () => {
    expect(sledRow(sleds(200, 200, 200, 200, 206, 206)).verdict).toBe('within_noise')
    expect(sledRow(sleds(200, 200, 200, 200, 207, 207)).verdict).toBe('slower')
  })

  test('Zufallsreihen ohne Veränderung melden selten «langsamer»', () => {
    // Fester Startwert (mulberry32), Normalverteilung nach Box-Muller, 3 % Streuung je Station.
    let seed = 20261222
    const u = () => {
      seed = (seed + 0x6d2b79f5) | 0
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const z = () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u())
    const SERIES = 40
    let flagged = 0
    for (let k = 0; k < SERIES; k++) {
      const sims = Array.from({ length: 12 }, (_, i) => sim(-240 + i * 20, Object.fromEntries(HYROX_STATIONS.map((s) => [s, Math.round(STATION[s] * (1 + 0.03 * z()))]))))
      // Jede Auswertung von der sechsten bis zur zwölften Simulation.
      if ([6, 7, 8, 9, 10, 11, 12].some((n) => hyroxBreakdown(sims.slice(0, n))!.ownLimiter)) flagged++
    }
    expect(flagged).toBeLessThanOrEqual(SERIES / 4)
  })
})

test.describe('Methodentext in allen Sprachen', () => {
  const PREFIX: Record<string, string> = {
    de: 'KYDON-Regel, nicht wissenschaftlich geprüft:',
    en: 'KYDON rule, not scientifically reviewed:',
    es: 'Regla de KYDON, sin revisión científica:',
    fr: 'Règle KYDON, non vérifiée scientifiquement :',
    nl: 'KYDON-regel, niet wetenschappelijk getoetst:',
    sv: 'KYDON-regel, inte vetenskapligt granskad:',
    da: 'KYDON-regel, ikke videnskabeligt gennemgået:',
    nb: 'KYDON-regel, ikke vitenskapelig vurdert:',
  }
  for (const [lang, prefix] of Object.entries(PREFIX)) {
    test(`${lang}: HYROX und Runden nennen die Regel einmal als eigene Regel`, () => {
      const { sportAnalysis, hints } = JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf8'))
      for (const text of [sportAnalysis.hyrox.method, sportAnalysis.combat.method ?? '']) expect(text.split(prefix)).toHaveLength(2)
      // Keine Urteile «ab vier» mehr; der Hinweis nennt die Grenze.
      expect(sportAnalysis.hyrox.method).toContain('3 %')
      expect(hints.rule.hyrox_station_slower.body).toContain('{{detectable}}')
    })
  }
})
