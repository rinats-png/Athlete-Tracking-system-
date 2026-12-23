import { expect, test } from '@playwright/test'
import { getTest } from '../src/data/testCatalog'
import { aggregateAttempts, attemptContextFor } from '../src/domain/assessment'
import { durabilityPoints } from '../src/domain/durability'
import { errorBandForVideo } from '../src/domain/gaitSynthetic'
import { retestFor } from '../src/domain/outlook'
import { computeRunMetrics } from '../src/domain/runMetrics'
import { deriveMetrics } from '../src/lib/metrics/derive'

/**
 * Die sechs Rechenwege, die in der Zuordnungsmatrix noch offen standen (F-09, F-33 bis F-37).
 * Sollwerte sind von Hand oder mit eigener Rechnung bestimmt, nie aus der geprüften Funktion.
 * Bericht: docs/sprint/RECHENWEGE-REST.md
 */

type Lose = any // eslint-disable-line @typescript-eslint/no-explicit-any
const ctx = { bodyWeightKg: 80, ageYears: 30, sex: 'male' as const }
const derive = (slug: string, values: Lose) => deriveMetrics(getTest(slug)!, values, ctx)
const ergebnis = (slug: string, values: Lose, at = '2026-06-10T10:00:00.000Z', id = slug): Lose => ({
  id, testSlug: slug, performedAt: at, createdAt: at, values, metrics: derive(slug, values), score: 1, bodyWeightKg: 80, ageYears: 30, sex: 'male', assessmentId: null,
  attempts: [], attemptSelection: null, protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] }, photo: null,
  context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
})
const tag = (n: number) => new Date(Date.UTC(2026, 3, 1 + n)).toISOString().slice(0, 10)

test('F-09 Termin der nächsten Messung: Messtag plus Abstand in Kalendertagen, am Termin selbst fällig', () => {
  const r = ergebnis('plank_hold', { durationSeconds: 60 }, '2026-03-10T10:00:00.000Z')
  const einst: Lose = { remindersEnabled: true, reminderIntervalDays: { plank_hold: 30 } }
  // 10. März + 30 Tage = 9. April, über Monatsende und Zeitumstellung (29. März) hinweg.
  expect(retestFor([r], r, einst, new Date('2026-04-08T10:00:00.000Z'))).toEqual({ intervalDays: 30, own: true, dueDay: '2026-04-09', due: false })
  expect(retestFor([r], r, einst, new Date('2026-04-09T10:00:00.000Z'))!.due).toBe(true)
  expect(retestFor([r], r, { ...einst, remindersEnabled: false }, new Date('2026-05-01T10:00:00.000Z'))).toMatchObject({ dueDay: null, due: false })
})

test('F-33 Fehlerband beim Gang: bis 25 px gerechnet, darüber kein Wert', async () => {
  const band = (rel: number) => errorBandForVideo(60, rel, { runs: 2, probeRuns: 2 } as Lose)
  // Das Rauschen in Pixeln wächst mit dem gemessenen Anteil im festen Verhältnis: daraus die Grenze.
  const probe = await band(0.02)
  const jePx = 0.02 / probe.noisePx
  expect((await band(0.05)).noisePx).toBeCloseTo(0.05 / jePx, 6)
  const unter = await band(jePx * 24.99)
  expect(unter.noisePx).toBeCloseTo(24.99, 6)
  expect(Number.isFinite(unter.cadence95)).toBe(true)
  const ueber = await band(jePx * 25.01)
  expect([ueber.noisePx, ueber.cadence95].every(Number.isNaN)).toBe(true)
  // Unter 0,3 px wird mit 0,3 gerechnet: das Band bleibt eher zu breit als zu schmal.
  expect((await band(jePx * 0.05)).noisePx).toBe(0.3)
})

test.describe('F-34 Ableseschritt beim Leistungserhalt', () => {
  /** Grösste Änderung des Erhalts, wenn eine Eingabe um ihren Schritt abweicht: direkt nachgestellt. */
  const verstellt = (erhalt: (a: number, b: number) => number, a: number, b: number) =>
    Math.max(...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => Math.abs(erhalt(a + x, b + y) - erhalt(a, b))))
  const punkt = (slug: string, values: Lose) => durabilityPoints([ergebnis(slug, values)])[0]

  test('Wiederholungen, Watt, Würfe und Aktionen: Schritt entspricht der verstellten Eingabe', () => {
    const faelle: [string, Lose, number, (a: number, b: number) => number, number, number][] = [
      ['fatigue_circuit_4x30s', { repsSet1: 30, repsSet2: 28, repsSet3: 26, repsSet4: 24 }, 80, (a, b) => (100 * b) / a, 30, 24],
      ['repeated_sprint_bike', { peakPowerW: 900, lastSprintPowerW: 720 }, 80, (a, b) => (100 * b) / a, 900, 720],
      // 6 Würfe in 15 s gegen 10 in 30 s: 0,4 gegen 0,333 je Sekunde.
      ['special_judo_fitness_test', { throwsA: 6, throwsB: 11, throwsC: 10, hrFinish: 180, hrAfter1min: 144 }, 83.3, (a, b) => (100 * (b / 30)) / (a / 15), 6, 10],
      ['combat_rounds', { round1Actions: 40, round2Actions: 36, round3Actions: 30 }, 75, (a, b) => (100 * b) / a, 40, 30],
    ]
    for (const [slug, values, erhalt, f, a, b] of faelle) {
      const p = punkt(slug, values)
      expect(p.retentionPct, slug).toBe(erhalt)
      // Die App nimmt die Steigung an der Stelle; der volle Schritt nach unten ist etwas grösser.
      const soll = verstellt(f, a, b)
      expect(p.stepPp / soll, slug).toBeGreaterThan(0.8)
      expect(p.stepPp / soll, slug).toBeLessThanOrEqual(1.0001)
    }
  })

  test('HYROX und Lauf nach dem Rad: der Schritt ist grösser als eine Sekunde Ablesung, nie kleiner', () => {
    const laeufe = { run1Seconds: 240, run2Seconds: 244, run3Seconds: 250, run4Seconds: 250, run5Seconds: 255, run6Seconds: 260, run7Seconds: 268, run8Seconds: 280 }
    const h = punkt('hyrox_simulation', laeufe)
    // (240 + 244) / (268 + 280) = 88,3 %. Eine Sekunde in EINEM Lauf ändert das Mittel nur um eine halbe.
    expect(h.retentionPct).toBe(88.3)
    const eine = verstellt((a, b) => (100 * a) / b, 484, 548)
    expect(h.stepPp / eine).toBeCloseTo(2, 1)

    // 40 min Rad, Lauf 1601 s über 5 km = 320,2 s/km; frisch 1500 s = 300 s/km.
    const p = durabilityPoints([ergebnis('run_5k', { durationSeconds: 1500 }, '2026-06-01T10:00:00.000Z', 'frisch'), ergebnis('brick_bike_run', { durationSeconds: 2400 + 1601, bikeMinutes: 40, runDistanceM: 5000 })])
      .find((x) => x.source === 'brick_bike_run')!
    expect([p.fresh, p.fatigued, p.retentionPct]).toEqual([300, 320.2, 93.7])
    // Gerechnet wird mit 1 s je km, das sind 5 s über die Strecke.
    expect(p.stepPp / verstellt((a, b) => (100 * a) / b, 1500, 1601)).toBeCloseTo(5, 1)
  })
})

test('F-35 Form erst ab 28 Tagen, dann wie von Hand fortgeschrieben', () => {
  // Ohne Puls: Stunden · 0,75² · 100. Abwechselnd 60 und 30 min, also 56,25 und 28,125.
  const lauf = (n: number): Lose => {
    const s = n % 2 ? 1800 : 3600
    return { id: `a${n}`, source: 'fit', startedAt: `${tag(n)}T08:00:00.000Z`, day: tag(n), hour: 8, sport: 'run', name: '', distanceM: s / 0.36, movingS: s, elapsedS: s, avgHr: null, maxHr: null, elevM: null, gear: null, calories: null, cadence: null }
  }
  const form = (n: number) => computeRunMetrics(Array.from({ length: n }, (_, i) => lauf(i)), { now: tag(n - 1) })!
  expect(form(27).form).toBeNull()
  expect(form(27).ramp).toBeNull()
  for (const n of [28, 40]) {
    const last = Array.from({ length: n }, (_, i) => (i % 2 ? 28.125 : 56.25))
    let fitness = (14 * 56.25 + 14 * 28.125) / 28
    let ermuedung = fitness
    for (const l of last) {
      fitness = (41 * fitness + l) / 42
      ermuedung = (6 * ermuedung + l) / 7
    }
    expect(form(n).form!.fitness, `${n} Tage`).toBeCloseTo(fitness, 9)
    expect(form(n).form!.fatigue, `${n} Tage`).toBeCloseTo(ermuedung, 9)
    expect(form(n).form!.value, `${n} Tage`).toBeCloseTo(fitness - ermuedung, 9)
  }
})

test('F-36 505: gewertet wird die langsamere Seite aus dem je Seite besten Versuch', () => {
  expect(derive('agility_505', { turnLeftS: 2.41, turnRightS: 2.55 }).slowerSideTimeS).toBe(2.55)
  expect(derive('agility_505', { turnLeftS: 2.6, turnRightS: 2.55 }).slowerSideTimeS).toBe(2.6)
  expect(derive('agility_505', { turnLeftS: 2.6 })).not.toHaveProperty('slowerSideTimeS')
  // Links 2,40 im ersten, rechts 2,45 im zweiten Versuch: gewertet 2,45, nicht 2,55 oder 2,60.
  const best = aggregateAttempts([{ turnLeftS: 2.4, turnRightS: 2.6 }, { turnLeftS: 2.55, turnRightS: 2.45 }], 'best', attemptContextFor('agility_505')!)!
  expect(best).toEqual({ turnLeftS: 2.4, turnRightS: 2.45 })
  expect(derive('agility_505', best).slowerSideTimeS).toBe(2.45)
})

test('F-37 Griffkraft: Mittel beider Hände nur, wenn beide gemessen sind', () => {
  // (45,5 + 42) / 2 = 43,75; Unterschied 3,5 / 45,5 = 7,692 %; je kg 45,5 / 80 = 0,569.
  expect(derive('grip_strength', { gripKg: 45.5, gripLeftKg: 42 })).toMatchObject({ grip_mean_kg: 43.75, grip_asymmetry_percent: 7.692, grip_relative: 0.569 })
  expect(derive('grip_strength', { gripKg: 42, gripLeftKg: 45.5 })).toMatchObject({ grip_mean_kg: 43.75, grip_asymmetry_percent: 7.692 })
  const eine = derive('grip_strength', { gripKg: 45 })
  expect(eine).not.toHaveProperty('grip_mean_kg')
  expect(eine).not.toHaveProperty('grip_asymmetry_percent')
})
