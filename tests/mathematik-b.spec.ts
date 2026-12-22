import { expect, test } from '@playwright/test'
import { getTest } from '../src/data/testCatalog'
import { deriveMetrics } from '../src/lib/metrics/derive'
import { sinclairPoints } from '../src/lib/metrics/strength'
import {
  estimateOneRepMax,
  peakPowerSayers,
  powerAtLactateThreshold,
  trainingZonesFromThresholdHr,
  vo2maxFromBeepTest,
  vo2maxFromCooper,
} from '../src/lib/metrics'
import {
  csIntensityDomains,
  predictedTimeFromCs,
} from '../src/domain/fieldPhysiology'
import { eurReadout, speedReserveReadout } from '../src/domain/combinedMetrics'
import { FORMULA_BY_METRIC } from '../src/domain/formulaRegistry'
import { fightEnduranceScore, gripScore, runEconomyScore } from '../src/domain/sportScores'
import { criticalSpeed } from '../src/domain/sportModule'
import { calibrate, startOnsets, stepOnsets } from '../src/domain/punchCounter'
import { bodyComposition, compositionChange } from '../src/domain/bodyComposition'
import { plateLoad } from '../src/domain/plates'
import { jumpClip, jumpEntry, jumpReport, manualEvent, referenceCheck, sideDifference } from '../src/domain/jump'
import { compareToReference, evaluateReference } from '../src/domain/referenceReps'
import { aggregateAttempts } from '../src/domain/assessment'
import { durabilityPoints } from '../src/domain/durability'
import { e1rm } from '../src/domain/training'
import { vdotOf } from '../src/domain/runMetrics'
import { riegelExponent, riegelTime } from '../src/domain/riegel'
import { analyzeHrv, rmssd, validBeats } from '../src/domain/hrv'
import { dailyFuelNeed, intraSessionBand, loadLevel, sessionFueling } from '../src/domain/fueling'
import { FUEL_RULES } from '../src/data/fuelRules'
import { loadSpike, loadSummary } from '../src/domain/load'
import { acuteChronic as diaryAcuteChronic } from '../src/domain/diary'
import { acuteChronic as runAcuteChronic, activityLoad, dailySeries, monotony as runMonotony, intensity, paceAtSameHr, taperProjection, thresholdHr, volumeJump } from '../src/domain/runMetrics'
import { readinessContext } from '../src/domain/readinessContext'
import { blockCompare } from '../src/domain/training'
import { detectionLimit, ownScatter } from '../src/domain/change'
import { formatDuration, formatMeasurement, formatSigned, readInputNumber } from '../src/lib/format'
import { formatDifference } from '../src/lib/resultView'
import type { StoredResult } from '../src/lib/store/localStore'

/**
 * Unabhängige Nachrechnung der Kennzahlen aus Testeingaben (Teil B).
 * Jeder Sollwert ist hier aus der Gleichung der Quelle (docs/forschung/formeln)
 * oder der beschriebenen Regel neu geschrieben; keine App-Funktion liefert ihn.
 */

// --- Hilfen -----------------------------------------------------------------

function rng(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const N = 300
let R = rng(20261222)
// Je Prüffall dieselbe Folge, unabhängig von Reihenfolge und Arbeiterneustart.
test.beforeEach(() => {
  R = rng(20261222)
})
const num = (lo: number, hi: number, dec = 1) => Math.round((lo + R() * (hi - lo)) * 10 ** dec) / 10 ** dec
const int = (lo: number, hi: number) => Math.floor(lo + R() * (hi - lo + 1))

/** Gespeichert wird auf drei Stellen (derive.ts). */
const TOL = 5e-4 + 1e-9
function near(actual: number | null | undefined, expected: number, tol = TOL, what = '') {
  expect(Number.isFinite(expected), `Sollwert ${what}`).toBe(true)
  expect(typeof actual, `App-Wert fehlt ${what}`).toBe('number')
  expect(Math.abs((actual as number) - expected), `${what}: App ${actual}, eigene Rechnung ${expected}`).toBeLessThanOrEqual(tol)
}

type Ctx = { bodyWeightKg: number | null; ageYears: number | null; sex: 'male' | 'female' | null }
const CTX: Ctx = { bodyWeightKg: 80, ageYears: 30, sex: 'male' }
const d = (slug: string, values: Record<string, number>, ctx: Partial<Ctx> = {}) => {
  const t = getTest(slug)
  expect(t, `Test ${slug}`).toBeTruthy()
  return deriveMetrics(t!, values, { ...CTX, ...ctx })
}

let rid = 0
const res = (testSlug: string, metrics: Record<string, number>, over: Partial<StoredResult> = {}) =>
  ({ id: `r${++rid}`, testSlug, performedAt: '2026-12-01T10:00:00.000Z', values: {}, metrics, score: null, ...over }) as unknown as StoredResult

const clamp100 = (x: number) => Math.min(100, Math.max(0, x))

// --- Kraft --------------------------------------------------------------------

test.describe('Kraft', () => {
  test('B-01 Epley 1RM im Test', () => {
    for (let i = 0; i < N; i++) {
      const w = num(20, 300)
      const r = int(2, 10)
      near(d('back_squat_1rm', { loadKg: w, reps: r }).one_rm_kg, w + (w * r) / 30)
    }
    near(d('back_squat_1rm', { loadKg: 140, reps: 1 }).one_rm_kg, 140) // Regel der App
    near(d('back_squat_1rm', { loadKg: 100, reps: 15 }).one_rm_kg, 150) // ausserhalb: gerechnet, Eingabefeld sperrt
    expect(getTest('back_squat_1rm')!.fields.find((f) => f.key === 'reps')!.max).toBe(10)
    for (const [w, r] of [[0, 5], [-10, 5], [100, 0], [100, -1]]) expect(estimateOneRepMax(w, r)).toBe(0)
    expect('one_rm_kg' in d('back_squat_1rm', { loadKg: NaN, reps: 5 })).toBe(false)
  })

  test('B-02 Brzycki und Lombardi (ohne Aufrufer)', () => {
    for (let i = 0; i < N; i++) {
      const w = num(20, 300)
      const r = int(2, 36)
      near(estimateOneRepMax(w, r, 'brzycki'), w / (37 / 36 - r / 36), 1e-9)
      near(estimateOneRepMax(w, r, 'lombardi'), Math.exp(Math.log(w) + 0.1 * Math.log(r)), 1e-9)
    }
    near(estimateOneRepMax(100, 37, 'brzycki'), 100 + 3700 / 30, 1e-9) // Rückfall auf Epley
  })

  test('B-03 Relativkraft, auch Bear Complex', () => {
    for (let i = 0; i < N; i++) {
      const w = num(20, 150)
      const r = int(2, 10)
      const bw = num(45, 140)
      near(d('bench_press_1rm', { loadKg: w, reps: r }, { bodyWeightKg: bw }).relative_strength_bw, (w * (30 + r)) / 30 / bw)
      near(d('bear_complex', { loadKg: w }, { bodyWeightKg: bw }).relative_strength_bw, w / bw)
    }
    for (const bw of [null, 0]) expect('relative_strength_bw' in d('bear_complex', { loadKg: 60 }, { bodyWeightKg: bw })).toBe(false)
    near(d('back_squat_1rm', { loadKg: 100, reps: 3 }, { bodyWeightKg: null }).one_rm_kg, 110)
  })

  // IWF 2021–2024; b der Frauen nach der Rückrechnung der IWF-Tabelle (formeln.md Nr. 26).
  const sinclair = (total: number, bw: number, a: number, b: number) =>
    bw >= b ? total : total * 10 ** (a * (Math.log(bw / b) / Math.LN10) ** 2)

  test('B-04 Sinclair Männer: Formel stimmt, wird aber nicht mehr angewendet', () => {
    for (let i = 0; i < N; i++) {
      const w = num(40, 200)
      const r = int(2, 3)
      const bw = num(50, 200)
      near(sinclairPoints(w, bw, 'male'), sinclair(w, bw, 0.722762521, 193.609))
      for (const slug of ['snatch_1rm', 'clean_1rm', 'back_squat_1rm']) {
        for (const sex of ['male', 'female', null] as const) {
          const m = d(slug, { loadKg: w, reps: r }, { bodyWeightKg: bw, sex })
          expect('sinclair_points' in m, slug).toBe(false)
          near(m.one_rm_kg, (w * (30 + r)) / 30)
          near(m.relative_strength_bw, (w * (30 + r)) / 30 / bw)
        }
      }
    }
    near(sinclairPoints(150, 193.609, 'male'), 150)
  })

  test('B-05 Sinclair Frauen (Formel ohne heutigen Aufrufer)', () => {
    test.fail(true, 'Mangel M-B05 (bekannt, formeln.md Nr. 26; seit der Abschaltung ohne Wirkung): b der Frauen 153,655 statt 153,757')
    for (const bw of [40, 49, 55, 64, 76, 87]) near(sinclairPoints(100, bw, 'female'), sinclair(100, bw, 0.787004341, 153.757), TOL, `Frau ${bw} kg`)
  })

  test('B-06 Zusatzlast-Klimmzug: bewegte Gesamtlast als 1RM', () => {
    for (let i = 0; i < N; i++) {
      const add = num(0, 120)
      const r = int(1, 5)
      const bw = num(45, 130)
      const total = r === 1 ? bw + add : ((bw + add) * (30 + r)) / 30
      const m = d('weighted_pull_up_1rm', { addedLoadKg: add, reps: r }, { bodyWeightKg: bw })
      near(m.total_load_kg, total)
      near(m.total_load_bw, total / bw)
    }
    expect('total_load_kg' in d('weighted_pull_up_1rm', { addedLoadKg: 10, reps: 3 }, { bodyWeightKg: null })).toBe(false)
  })

  test('B-07 Summen 3RM/5RM/10RM', () => {
    for (let i = 0; i < 100; i++) {
      const [a, b, c] = [num(10, 400), num(10, 250), num(10, 450)]
      near(d('strength_5rm', { squat5RmKg: a, bench5RmKg: b, deadlift5RmKg: c }).total5RmKg, a + b + c)
      near(d('strength_3rm', { squat3RmKg: a, bench3RmKg: b, deadlift3RmKg: c }).total3RmKg, a + b + c)
      near(d('strength_10rm', { squat10RmKg: a, press10RmKg: b }).total10RmKg, a + b)
    }
    expect('total5RmKg' in d('strength_5rm', { squat5RmKg: 100, bench5RmKg: 80 })).toBe(false)
  })

  test('B-08 Last je Körpergewicht bei getragenen Aufgaben, Griffkraft relativ und Seitenunterschied', () => {
    for (let i = 0; i < N; i++) {
      const load = num(5, 60)
      const bw = num(45, 140)
      near(d('farmers_carry', { durationSeconds: 60, loadKg: load }, { bodyWeightKg: bw }).load_relative, load / bw)
      const [g, gl] = [num(5, 120), num(5, 120)]
      const m = d('grip_strength', { gripKg: g, gripLeftKg: gl }, { bodyWeightKg: bw })
      near(m.grip_relative, g / bw)
      near(m.grip_asymmetry_percent, 100 - (100 * Math.min(g, gl)) / Math.max(g, gl))
    }
    expect('grip_asymmetry_percent' in d('grip_strength', { gripKg: 50 })).toBe(false)
  })

  test('B-09 e1RM im Trainingslog (Wdh + RIR)', () => {
    for (let i = 0; i < N; i++) {
      const w = num(1, 300)
      const reps = int(1, 10)
      const rir = int(0, 4)
      const eff = reps + rir
      near(e1rm({ weightKg: w, reps, rir }), eff <= 1 ? w : w * (1 + eff / 30), 1e-9)
    }
    expect(e1rm({ weightKg: null as unknown as number, reps: 5, rir: 0 })).toBe(0)
  })
})

// --- Sprung -------------------------------------------------------------------

test.describe('Sprung', () => {
  const sayers = (h: number, m: number) => 60.7 * h + 45.3 * m - 2055

  test('B-10 Sayers Spitzenleistung und je kg', () => {
    for (let i = 0; i < N; i++) {
      const h = num(15, 90)
      const bw = num(45, 140)
      const m = d('countermovement_jump', { jumpHeightCm: h }, { bodyWeightKg: bw })
      if (sayers(h, bw) > 0) {
        near(m.peak_power_w, sayers(h, bw))
        near(m.peak_power_w_per_kg, sayers(h, bw) / bw)
      }
    }
    for (const h of [14.9, 90.1, 0, -5, NaN, Infinity]) expect(peakPowerSayers(h, 80)).toBeNull()
    for (const bw of [0, -1, NaN, Infinity]) expect(peakPowerSayers(40, bw)).toBeNull()
    expect(peakPowerSayers(15, 20)).toBeNull() // rechnerisch −238,5 W
  })

  test('B-11 Sayers nicht beim Anlaufsprung', () => {
    test.fail(true, 'Mangel M-B11 (bekannt, formeln.md Nr. 2): Standsprung-Gleichung auch bei takeOff = 2 (Anlauf)')
    const m = d('vertical_jump_reach', { jumpHeightCm: 70, takeOff: 2 })
    expect(m.peak_power_w, `App rechnet ${m.peak_power_w} W`).toBeUndefined()
  })

  test('B-12 Mittlere Sprunghöhe in der Serie', () => {
    for (let i = 0; i < 100; i++) {
      const n = int(5, 60)
      const sum = num(20, 2000)
      near(d('repeated_jump_15s', { jumpCount: n, totalHeightCm: sum }).avg_jump_height_cm, sum / n)
    }
    expect('avg_jump_height_cm' in d('repeated_jump_15s', { jumpCount: 0, totalHeightCm: 100 })).toBe(false)
  })

  const hFlight = (t: number) => 100 * 0.5 * 9.81 * (t / 2) ** 2 // freier Fall über die halbe Flugzeit

  test('B-13 Höhe aus Flugzeit und RSI (Drop Jump)', () => {
    for (let i = 0; i < N; i++) {
      const tf = int(150, 1000)
      const tc = int(80, 600)
      const m = d('drop_jump_rsi', { contactTimeMs: tc, flightTimeMs: tf, reboundHeightCm: 33, dropHeightCm: 30 })
      near(m.reboundHeightCm, hFlight(tf / 1000))
      near(m.rsi_m_s, hFlight(tf / 1000) / 100 / (tc / 1000))
    }
    near(d('drop_jump_rsi', { contactTimeMs: 200, reboundHeightCm: 30, dropHeightCm: 30 }).rsi_m_s, 1.5)
    for (const bad of [0, -5, 1501]) expect('rsi_m_s' in d('drop_jump_rsi', { contactTimeMs: 200, flightTimeMs: bad, dropHeightCm: 30 })).toBe(false)
    expect('rsi_m_s' in d('drop_jump_rsi', { contactTimeMs: 0, reboundHeightCm: 30, dropHeightCm: 30 })).toBe(false)
  })

  test('B-14 Bosco-Dauersprung', () => {
    for (let i = 0; i < N; i++) {
      const tf = num(3, 50, 2)
      const n = int(10, 150)
      // Je Sprung Flugzeit tf/n, Bodenzeit (60−tf)/n; Arbeit je kg in Hub und Flug g²tf²/(8n²)·2.
      const own = (9.81 * 9.81 * tf * 60) / (4 * n * (60 - tf))
      near(d('bosco_jump_60s', { jumpCount: n, totalFlightTimeS: tf }).bosco_power_w_per_kg, own)
    }
    for (const v of [{ jumpCount: 0, totalFlightTimeS: 20 }, { jumpCount: 40, totalFlightTimeS: 60 }, { jumpCount: 40, totalFlightTimeS: 0 }])
      expect('bosco_power_w_per_kg' in d('bosco_jump_60s', v)).toBe(false)
  })

  test('B-15 Treppensprint Margaria-Kalamen', () => {
    for (let i = 0; i < N; i++) {
      const t = num(0.2, 3, 2)
      const h = num(0.5, 2, 2)
      const bw = num(45, 140)
      const m = d('margaria_kalamen_stair', { durationSeconds: t, stairHeightM: h }, { bodyWeightKg: bw })
      near(m.stair_power_w, (bw * 9.81 * h) / t)
      near(m.stair_power_w_per_kg, (9.81 * h) / t)
    }
    expect('stair_power_w' in d('margaria_kalamen_stair', { durationSeconds: 0, stairHeightM: 1 })).toBe(false)
    expect('stair_power_w' in d('margaria_kalamen_stair', { durationSeconds: 0.5, stairHeightM: 1 }, { bodyWeightKg: null })).toBe(false)
  })

  test('B-16 Kraft-Geschwindigkeits-Profil (Samozino)', () => {
    let checked = 0
    for (let i = 0; i < N; i++) {
      const bw = num(50, 120)
      const po = int(25, 50)
      const l1 = int(10, 40)
      const l2 = l1 + int(10, 40)
      const h0 = num(30, 55)
      const h1 = num(18, h0 - 5)
      const h2 = num(5, h1 - 4)
      const pts = [[0, h0], [l1, h1], [l2, h2]].map(([add, h]) => ({ v: Math.sqrt(9.81 * (h / 100) / 2), f: (bw + add) * 9.81 * (h / 100 / (po / 100) + 1) }))
      // Normalgleichungen
      const s = pts.reduce((a, p) => ({ x: a.x + p.v, y: a.y + p.f, xx: a.xx + p.v * p.v, xy: a.xy + p.v * p.f }), { x: 0, y: 0, xx: 0, xy: 0 })
      const slope = (3 * s.xy - s.x * s.y) / (3 * s.xx - s.x * s.x)
      const f0 = (s.y - slope * s.x) / 3
      if (!(slope < 0 && f0 > 0)) continue
      const v0 = -f0 / slope
      const m = d('fv_profile_jump', { pushOffCm: po, sjHeight0Cm: h0, load1Kg: l1, sjHeight1Cm: h1, load2Kg: l2, sjHeight2Cm: h2 }, { bodyWeightKg: bw })
      near(m.f0_n_per_kg, f0 / bw)
      near(m.v0_m_s, v0)
      near(m.pmax_w_per_kg_fv, (f0 * v0) / 4 / bw)
      checked++
    }
    expect(checked).toBeGreaterThan(120)
    // Höhere Last, höherer Sprung: keine fallende Gerade, keine Zahl.
    expect('pmax_w_per_kg_fv' in d('fv_profile_jump', { pushOffCm: 35, sjHeight0Cm: 20, load1Kg: 20, sjHeight1Cm: 40 })).toBe(false)
  })

  test('B-17 Videosprung: Flugzeit, Höhe, Band, Kontaktzeit, RSI aus Handmarken', () => {
    const t = Array.from({ length: 900 }, (_, i) => i / 240)
    let checked = 0
    for (let k = 0; k < 60; k++) {
      const land1 = 100
      const to = land1 + int(30, 120)
      const ld = to + int(60, 200)
      const clip = jumpClip({ test: 'dj', t, frames: t.map(() => null), timing: 'frame', slowFactor: 1 })
      near(clip.timing.realFps, 240, 1e-6)
      const events = [manualEvent(clip, 'landing', land1), manualEvent(clip, 'takeoff', to), manualEvent(clip, 'landing', ld)]
      const rep = jumpReport(clip, events).reps[0]
      const T = (ld - to) / 240
      const C = (to - land1) / 240
      const u = 2 / 240 // je Ereignis ± ein Bildintervall
      if (!rep.heightCm.shown || !rep.contactMs?.shown || !rep.rsi?.shown) continue
      near(rep.heightCm.value, hFlight(T), 1e-6)
      near(rep.heightCm.lo, hFlight(T - u), 1e-6)
      near(rep.heightCm.hi, hFlight(T + u), 1e-6)
      near(rep.contactMs.value, C * 1000, 1e-6)
      near(rep.rsi.value, hFlight(T) / 100 / C, 1e-6)
      near(rep.rsi.lo, hFlight(T - u) / 100 / (C + u), 1e-6)
      near(rep.rsi.hi, hFlight(T + u) / 100 / (C - u), 1e-6)
      const entry = jumpEntry(jumpReport(clip, events), { id: 'x', now: '2026-12-01T00:00:00Z' })!
      const h = entry.jump.reps[0].heightCm!
      near(h.value, hFlight(T), 0.0051) // gespeichert auf zwei Stellen
      expect(h.lo).toBeLessThanOrEqual(hFlight(T - u) + 1e-9)
      expect(h.hi).toBeGreaterThanOrEqual(hFlight(T + u) - 1e-9)
      checked++
    }
    expect(checked).toBeGreaterThan(20)
    expect(sideDifference({ value: 30, lo: 29, hi: 31 }, { value: 33, lo: 32, hi: 34 })).toEqual({ diff: -3, withinError: false })
    expect(referenceCheck({ shown: true, value: 30, lo: 29, hi: 31 }, 30.5)).toEqual({ diff: -0.5, inBand: true })
    expect(referenceCheck({ shown: true, value: 30, lo: 29, hi: 31 }, NaN)).toBeNull()
  })

  test('B-18 CMJ/SJ-Verhältnis und Speed Reserve', () => {
    for (let i = 0; i < 100; i++) {
      const [c, s] = [num(15, 70), num(15, 70)]
      const eur = eurReadout([res('countermovement_jump', { jumpHeightCm: c }), res('squat_jump', { jumpHeightCm: s })])
      near(eur?.ratio, c / s, 1e-12)
      const sprint = num(1.9, 3.2, 2)
      const dist = int(900, 1800)
      const vel = d('flying_sprint_20m', { durationSeconds: sprint }).avg_velocity_m_s
      const mas = d('run_5min_mas', { distanceM: dist }).mas_kmh
      near(vel, 20 / sprint)
      near(mas, (dist * 12) / 1000)
      const r = speedReserveReadout([res('flying_sprint_20m', { avg_velocity_m_s: vel }), res('run_5min_mas', { mas_kmh: mas })])
      near(r?.asr, 20 / sprint - dist / 300, 2e-3)
      near(r?.srr, 20 / sprint / (dist / 300), 2e-3)
    }
    expect(eurReadout([res('countermovement_jump', { jumpHeightCm: 40 }), res('squat_jump', { jumpHeightCm: 35 }, { performedAt: '2026-12-02T10:00:00Z' })])).toBeNull()
    expect(speedReserveReadout([res('flying_sprint_20m', { avg_velocity_m_s: 9 }), res('run_5min_mas', { mas_kmh: 18 }, { performedAt: '2026-10-01T10:00:00Z' })])).toBeNull()
  })
})

// --- Ausdauer -----------------------------------------------------------------

test.describe('Ausdauer', () => {
  test('B-19 Cooper', () => {
    for (let i = 0; i < N; i++) {
      const m = int(600, 6000)
      near(d('cooper_12min', { distanceM: m }).vo2max_ml_kg_min, (m - 504.9) / 44.73)
    }
    for (const m of [0, -1, 500, 504.9, NaN, Infinity]) expect(vo2maxFromCooper(m)).toBeNull()
  })

  test('B-20 Léger 20-m-Shuttle', () => {
    const leger = (s: number, a: number) => {
      const v = 8 + s / 2
      const age = Math.min(a, 18)
      return 31.025 + 3.238 * v - 3.248 * age + 0.1536 * v * age
    }
    for (let s = 1; s <= 21; s += 0.5) for (let a = 8; a <= 60; a++) near(d('beep_test_20m', { level: s }, { ageYears: a }).vo2max_ml_kg_min, leger(s, a))
    for (const [l, a] of [[0, 20], [10, 7], [10, null], [NaN, 20]] as const) expect(vo2maxFromBeepTest(l, a)).toBeNull()
  })

  test('B-21 Rudern: Tempo je 500 m, Watt, Watt je kg', () => {
    for (const [slug, meters, lo, hi] of [['row_500m', 500, 60, 240], ['row_1000m', 1000, 120, 1200], ['row_2000m', 2000, 300, 900]] as const) {
      for (let i = 0; i < 100; i++) {
        const t = num(lo, hi)
        const bw = num(45, 130)
        const m = d(slug, { durationSeconds: t }, { bodyWeightKg: bw })
        const watt = (2.8 * meters ** 3) / t ** 3
        near(m.avg_pace_s_per_500m, (t * 500) / meters)
        near(m.avg_power_w, watt)
        near(m.watts_per_kg, watt / bw)
      }
    }
    // Herstellerbeispiel: 2:05/500 m = 179,2 W
    near(d('row_2000m', { durationSeconds: 500 }).avg_power_w, 179.2)
    near(d('ski_erg_1000m', { durationSeconds: 222 }).avg_pace_s_per_500m, 111)
    expect('avg_power_w' in d('row_2000m', { durationSeconds: 0 })).toBe(false)
  })

  test('B-22 Laufpace und Sprintgeschwindigkeit', () => {
    for (const [slug, meters] of [['run_5k', 5000], ['run_10k', 10000], ['run_1_5_mile', 2414]] as const) {
      for (let i = 0; i < 100; i++) {
        const t = num(700, 5000)
        near(d(slug, { durationSeconds: t }).avg_pace_s_per_km, t / (meters / 1000))
      }
    }
    for (let i = 0; i < 100; i++) {
      const t = num(720, 2400)
      near(d('run_2_mile', { durationSeconds: t }).avg_pace_s_per_km, t / ((2 * 1609.344) / 1000), 2e-3)
    }
    for (const [slug, meters] of [['sprint_10m', 10], ['sprint_20m', 20], ['sprint_30m', 30], ['sprint_40yd', 36.58]] as const) {
      for (let i = 0; i < 100; i++) {
        const t = num(1.2, 5, 2)
        near(d(slug, { durationSeconds: t }).avg_velocity_m_s, meters / t)
      }
    }
    expect('avg_velocity_m_s' in d('sprint_10m', { durationSeconds: 0 })).toBe(false)
  })

  test('B-23 30-min-Lauf, Brick, Höhenmeter, Hindernis, Drift, Effizienz', () => {
    for (let i = 0; i < N; i++) {
      const dist = int(3000, 12000)
      near(d('threshold_run_30min', { distanceM: dist }).avg_pace_s_per_km, 1800 / (dist / 1000))
      const [total, bike, run] = [int(3000, 14000), int(10, 45), int(1000, 21100)]
      near(d('brick_bike_run', { durationSeconds: total, bikeMinutes: bike, runDistanceM: run }).avg_pace_s_per_km, ((total - 60 * bike) * 1000) / run)
      const [t, dm, gain] = [int(120, 3600), int(200, 8000), int(20, 1500)]
      const up = d('uphill_run_test', { durationSeconds: t, distanceM: dm, elevationGainM: gain })
      near(up.vertical_speed_m_per_h, gain / (t / 3600))
      near(up.grade_percent, (100 * gain) / dm)
      near(d('downhill_run_test', { durationSeconds: t, distanceM: dm, elevationLossM: gain }).grade_percent, (100 * gain) / dm)
      const st = int(2, 20)
      near(d('obstacle_course_sim', { durationSeconds: t, stations: st }).seconds_per_station, t / st)
      const [h1, h2] = [int(80, 220), int(80, 220)]
      near(d('hr_drift_test', { hrFirstHalf: h1, hrSecondHalf: h2, durationSeconds: 3600 }).hr_drift_percent, (100 * h2) / h1 - 100)
      const [w, hr] = [int(50, 400), int(80, 200)]
      const e = d('submax_efficiency_bike', { targetPowerW: w, avgHeartRate: hr }, { bodyWeightKg: 72 })
      near(e.efficiency_w_per_bpm, w / hr)
      near(e.watts_per_kg, w / 72)
    }
    expect('avg_pace_s_per_km' in d('brick_bike_run', { durationSeconds: 600, bikeMinutes: 10, runDistanceM: 5000 })).toBe(false)
  })

  test('B-24 Schwimmen: CSS, Technikwert, Züge', () => {
    for (let i = 0; i < N; i++) {
      const t200 = num(100, 280)
      const t400 = num(2 * t200, 2.4 * t200)
      const m = d('swim_css_test', { time400S: t400, time200S: t200 })
      const speed = 200 / (t400 - t200) // m/s
      near(m.css_speed_m_s, speed)
      near(m.css_pace_s_100m, 100 / speed)
      const [p, sl] = [num(60, 200), num(0.5, 3.5, 2)]
      near(d('swim_incremental', { thresholdPaceS100: p, strokeLengthM: sl }).swim_technique_score, clamp100(((sl * (100 / p) - 0.8) / 2.4) * 100))
      near(d('swim_100m_butterfly', { durationSeconds: 90, strokeCount: 40 }).strokes_per_100m, 40)
    }
    expect('css_pace_s_100m' in d('swim_css_test', { time400S: 200, time200S: 200 })).toBe(false)
  })

  test('B-25 CSS verlangt eine 400er-Zeit über dem Doppelten der 200er', () => {
    test.fail(true, 'Mangel M-B25: Schwellentempo schneller als das 200-m-Tempo wird ausgegeben')
    const m = d('swim_css_test', { time400S: 350, time200S: 200 })
    expect(m.css_pace_s_100m, `App: ${m.css_pace_s_100m} s/100 m, schneller als der 200er (100 s/100 m)`).toBeUndefined()
  })

  test('B-26 FTP, W/kg, Radschwellenwert', () => {
    for (let i = 0; i < N; i++) {
      const p = int(50, 600)
      const bw = num(45, 130)
      const m = d('ftp_20min', { avgPowerW: p }, { bodyWeightKg: bw })
      near(m.ftp_watt, (p * 95) / 100)
      near(m.ftp_watt_per_kg, (p * 0.95) / bw)
      near(m.bike_threshold_score, clamp100(((p * 0.95) / bw - 1.5) * (100 / 4.5)))
    }
    expect('ftp_watt' in d('ftp_20min', { avgPowerW: 0 })).toBe(false)
    expect('bike_threshold_score' in d('ftp_20min', { avgPowerW: 200 }, { bodyWeightKg: null })).toBe(false)
  })

  test('B-27 W/kg bei Rampe, Spitze, Wingate (Mittelwert)', () => {
    for (let i = 0; i < 100; i++) {
      const bw = num(45, 130)
      const pk = int(400, 2500)
      const av = int(100, pk)
      near(d('ramp_test_bike', { peakPowerW: pk }, { bodyWeightKg: bw }).watts_per_kg, pk / bw)
      near(d('peak_power_5s', { peakPowerW: pk }, { bodyWeightKg: bw }).watts_per_kg, pk / bw)
      near(d('wingate_30s', { peakPowerW: pk, avgPowerW: av }, { bodyWeightKg: bw }).watts_per_kg, av / bw)
    }
  })

  test('B-28 Critical Speed und D′ aus drei Läufen, Standardfehler', () => {
    for (let i = 0; i < N; i++) {
      const cs = 2.5 + R() * 2.5
      const dp = 80 + R() * 250
      const ts = [int(125, 300), int(310, 600), int(610, 895)]
      const runs = ts.map((t) => ({ t, m: Math.round(cs * t + dp + (R() - 0.5) * 40) }))
      const S = runs.reduce((a, r) => ({ x: a.x + r.t, y: a.y + r.m, xx: a.xx + r.t * r.t, xy: a.xy + r.t * r.m }), { x: 0, y: 0, xx: 0, xy: 0 })
      const slope = (3 * S.xy - S.x * S.y) / (3 * S.xx - S.x * S.x)
      const icpt = (S.y - slope * S.x) / 3
      const see = Math.hypot(...runs.map((r) => r.m - icpt - slope * r.t))
      const m = d('critical_speed_run', Object.fromEntries(runs.flatMap((r, k) => [[`run${k + 1}DistanceM`, r.m], [`run${k + 1}Seconds`, r.t]])))
      near(m.critical_speed_m_s, slope)
      near(m.d_prime_m, icpt)
      near(m.cs_see_m, see) // n − 2 = 1
    }
    // 100 s liegt ausserhalb 2–15 min und zählt nicht; zwei Läufe: kein Standardfehler.
    const two = d('critical_speed_run', { run1DistanceM: 1000, run1Seconds: 200, run2DistanceM: 2500, run2Seconds: 600, run3DistanceM: 600, run3Seconds: 100 })
    near(two.critical_speed_m_s, 3.75)
    near(two.d_prime_m, 250)
    expect('cs_see_m' in two).toBe(false)
    expect('critical_speed_m_s' in d('critical_speed_run', { run1DistanceM: 1000, run1Seconds: 300, run2DistanceM: 1100, run2Seconds: 300 })).toBe(false)
  })

  test('B-29 3-Minuten-All-out', () => {
    for (let i = 0; i < N; i++) {
      const at150 = int(400, 900)
      const last = int(60, 170)
      const total = at150 + last
      const cs = last / 30
      const m = d('run_3min_all_out', { distanceM: total, distanceAt150sM: at150 })
      if (total - 180 * cs >= 0) {
        near(m.critical_speed_m_s, cs)
        near(m.d_prime_m, total - 180 * cs)
      } else expect('critical_speed_m_s' in m).toBe(false)
    }
    expect('critical_speed_m_s' in d('run_3min_all_out', { distanceM: 500, distanceAt150sM: 600 })).toBe(false)
  })

  test('B-30 MAS und VO2max aus 30-15 IFT', () => {
    for (let i = 0; i < N; i++) {
      const m = int(500, 2500)
      near(d('run_5min_mas', { distanceM: m }).mas_kmh, ((m / 300) * 3600) / 1000)
      const [v, a, bw] = [num(8, 26), int(12, 60), num(45, 130)]
      for (const [sex, g] of [['male', 1], ['female', 2]] as const) {
        const own = 28.3 - 2.15 * g - 0.741 * a - 0.0357 * bw + 0.0586 * a * v + 1.03 * v
        near(d('ift_30_15', { vIftKmh: v }, { ageYears: a, bodyWeightKg: bw, sex }).vo2max_ift_ml_kg_min, own)
      }
    }
    expect('vo2max_ift_ml_kg_min' in d('ift_30_15', { vIftKmh: 18 }, { sex: null })).toBe(false)
    expect('vo2max_ift_ml_kg_min' in d('ift_30_15', { vIftKmh: 18 }, { ageYears: null })).toBe(false)
  })

  test('B-31 Ruffier und Dickson, Pulsabfall', () => {
    for (let i = 0; i < N; i++) {
      const [p0, p1, p2] = [int(30, 140), int(40, 220), int(30, 220)]
      const m = d('ruffier_dickson_test', { hrRest: p0, hrEnd: p1, hrAfter1min: p2 })
      near(m.ruffier_index, (p0 + p1 + p2 - 200) / 10)
      near(m.dickson_index, (p1 - 70 + 2 * (p2 - p0)) / 10)
      const x = d('hr_recovery_60s', { hrEndBpm: p1, hrAfter60Bpm: p2 })
      if (p1 >= p2) near(x.hrDropBpm, p1 - p2)
      else expect('hrDropBpm' in x).toBe(false)
    }
    expect('ruffier_index' in d('ruffier_dickson_test', { hrRest: 0, hrEnd: 120, hrAfter1min: 90 })).toBe(false)
  })

  test('B-32 HYROX-Summen und Laufabfall', () => {
    const st = ['skiErg', 'sledPush', 'sledPull', 'burpeeBroadJump', 'row', 'farmersCarry', 'sandbagLunges', 'wallBalls']
    for (let i = 0; i < 100; i++) {
      const runs = Array.from({ length: 8 }, () => int(200, 600))
      const stations = st.map(() => int(60, 500))
      const rox = int(0, 900)
      const v: Record<string, number> = { roxzoneSeconds: rox }
      runs.forEach((x, k) => (v[`run${k + 1}Seconds`] = x))
      st.forEach((s, k) => (v[`${s}Seconds`] = stations[k]))
      const m = d('hyrox_simulation', v)
      const rt = runs.reduce((a, b) => a + b, 0)
      const s = stations.reduce((a, b) => a + b, 0)
      near(m.run_total_s, rt)
      near(m.station_total_s, s)
      near(m.total_time_s, rt + s + rox)
      near(m.run_decay_percent, Math.round(((runs[6] + runs[7]) / (runs[0] + runs[1]) - 1) * 1000) / 10, 0.0501)
    }
    expect('total_time_s' in d('hyrox_simulation', { run1Seconds: 300 })).toBe(false)
  })

  test('B-33 Laktat 4 mmol/l: lineare Interpolation beim ersten Anstieg', () => {
    for (let i = 0; i < N; i++) {
      const p = [100, 150, 200, 250, 300]
      let l = 1
      const lac = p.map(() => (l += R() * 1.6))
      const k = lac.findIndex((x) => x >= 4)
      const got = powerAtLactateThreshold(p.map((w, j) => ({ powerWatts: w, lactateMmolL: lac[j] })))
      if (k > 0) near(got, p[k - 1] + ((4 - lac[k - 1]) * 50) / (lac[k] - lac[k - 1]), 1e-9)
      else expect(got).toBeNull()
    }
    // erhöhter Anfangswert, Abfall, dann Anstieg
    near(powerAtLactateThreshold([[100, 2.5], [150, 1.5], [200, 3], [250, 5]].map(([w, l]) => ({ powerWatts: w, lactateMmolL: l }))), 225, 1e-9)
    expect(powerAtLactateThreshold([{ powerWatts: 100, lactateMmolL: 1 }])).toBeNull()
  })

  test('B-34 Pulszonen, CS-Bereiche, Zeit aus CS', () => {
    const grenzen = [0, 81, 89, 96, 102, 120]
    for (let hr = 120; hr <= 200; hr++) {
      trainingZonesFromThresholdHr(hr).forEach((z, k) => {
        near(z.lowerBpm, Math.floor((hr * grenzen[k]) / 100 + 0.5), 0)
        near(z.upperBpm, Math.floor((hr * grenzen[k + 1]) / 100 + 0.5), 0)
      })
      const cs = hr / 40
      near(csIntensityDomains(cs)?.moderateUpper, (cs * 823) / 1000, 1e-9)
      near(csIntensityDomains(cs)?.heavyUpper, cs, 0)
      near(predictedTimeFromCs(2000, cs, 150), 1850 / cs, 1e-9)
    }
    expect(csIntensityDomains(0)).toBeNull()
    expect(predictedTimeFromCs(10000, 3, 100)).toBeNull()
  })

  test('B-35 Sportmodul: CS nur aus Läufen von 2–15 min', () => {
    test.fail(true, 'Mangel M-B35 (bekannt, formeln.md Nr. 37/50): Sportmodul ohne Zeitfenster')
    const got = criticalSpeed([res('cooper_12min', {}, { values: { distanceM: 2800 } }), res('run_5k', {}, { values: { durationSeconds: 1500 } })])
    expect(got, `App: CS ${got?.speed} m/s, D′ ${got?.reserve} m aus 12 und 25 min`).toBeNull()
  })

  test('B-36 Sportmodul: Gerade durch zwei Läufe', () => {
    for (let i = 0; i < 100; i++) {
      const cooper = int(2000, 3400)
      const t5 = int(1100, 1600)
      const got = criticalSpeed([res('cooper_12min', {}, { values: { distanceM: cooper } }), res('run_5k', {}, { values: { durationSeconds: t5 } })])
      const v = (5000 - cooper) / (t5 - 720)
      if (cooper - v * 720 > 0 && v > 0) {
        near(got?.speed, v, 1e-9)
        near(got?.reserve, cooper - v * 720, 1e-6)
      } else expect(got).toBeNull()
    }
  })
})

// --- Kampfsport, Rumpf, Seiten ------------------------------------------------

test.describe('Kampfsport, Zirkel, Seiten', () => {
  test('B-37 SJFT und SWFT', () => {
    for (let i = 0; i < N; i++) {
      const [a, b, c, h1, h2] = [int(1, 8), int(5, 16), int(5, 16), int(150, 210), int(120, 190)]
      for (const [slug, key] of [['special_judo_fitness_test', 'sjft_index'], ['special_wrestling_fitness_test', 'swft_index']]) {
        const m = d(slug, { throwsA: a, throwsB: b, throwsC: c, hrEnd: h1, hrAfter1min: h2 })
        near(m.totalThrows, a + b + c)
        near(m[key], (h1 + h2) / (a + b + c))
      }
    }
    expect('sjft_index' in d('special_judo_fitness_test', { throwsA: 0, throwsB: 0, throwsC: 0, hrEnd: 180, hrAfter1min: 150 })).toBe(false)
  })

  test('B-38 Schlag- und Wiederholungstests: Ermüdungsindex und Rate', () => {
    for (let i = 0; i < N; i++) {
      const first = int(20, 100)
      const reps = first + int(0, first)
      const s = d('punch_test_60s', { reps, repsFirst30: first })
      near(s.fatigue_index_percent, (100 * (first - (reps - first))) / first)
      for (const [slug, secs] of [['punch_test_180s', 180], ['uchi_komi_fitness_test', 120], ['jjapt', 180]] as const) {
        const total = first + int(0, first * (secs / 30 - 1))
        const rest = (total - first) / (secs / 30 - 1)
        const m = d(slug, { reps: total, repsFirst30: first })
        near(m.fatigue_index_percent, (100 * (first - rest)) / first)
        near(m.reps_per_minute, total / (secs / 60))
      }
    }
    expect('fatigue_index_percent' in d('punch_test_60s', { reps: 100, repsFirst30: 40 })).toBe(false) // Steigerung
    expect('fatigue_index_percent' in d('punch_test_60s', { reps: 100, repsFirst30: 0 })).toBe(false)
  })

  test('B-39 erste 30 s grösser als die Gesamtzahl ist kein 100-%-Abfall', () => {
    test.fail(true, 'Mangel M-B39: Tippfehler ergibt Ermüdungsindex 100 % statt keiner Zahl')
    const a = d('punch_test_60s', { reps: 40, repsFirst30: 50 }).fatigue_index_percent
    const b = d('punch_test_180s', { reps: 40, repsFirst30: 50 }).fatigue_index_percent
    expect([a, b], `App: 60 s ${a} %, 180 s ${b} %`).toEqual([undefined, undefined])
  })

  test('B-40 Wingate, 30-s-Rudern, Radsprint: Ermüdungsindex', () => {
    for (let i = 0; i < N; i++) {
      const pk = int(300, 1800)
      const lo = int(100, pk)
      const own = 100 - (100 * lo) / pk
      near(d('wingate_30s', { peakPowerW: pk, avgPowerW: pk, minPowerW: lo }).fatigue_index_percent, own)
      near(d('row_30s_power', { peakPowerW: pk, meanPowerW: pk, minPowerW: lo }).fatigue_index_percent, Math.round(own * 10) / 10)
      near(d('repeated_sprint_bike', { peakPowerW: pk, lastSprintPowerW: lo, sprintCount: 6 }).fatigue_index_percent, own)
    }
    expect('fatigue_index_percent' in d('wingate_30s', { peakPowerW: 800, avgPowerW: 600, minPowerW: 900 })).toBe(false)
  })

  test('B-41 4×30-s-Zirkel: Summe und bester gegen schlechtesten Satz', () => {
    for (let i = 0; i < N; i++) {
      const s = [int(1, 60), int(1, 60), int(1, 60), int(1, 60)]
      const m = d('fatigue_circuit_4x30s', { repsSet1: s[0], repsSet2: s[1], repsSet3: s[2], repsSet4: s[3] })
      const sorted = [...s].sort((a, b) => a - b)
      near(m.reps, s[0] + s[1] + s[2] + s[3])
      near(m.fatigue_index_percent, (100 * (sorted[3] - sorted[0])) / sorted[3])
    }
  })

  test('B-42 Sprintwiederholungen: Mittel und Abfall (Percentage decrement, Glaister 2008)', () => {
    for (let i = 0; i < N; i++) {
      const t = Array.from({ length: 6 }, () => num(4, 9, 2))
      const total = t.reduce((a, b) => a + b, 0)
      const m = d('repeated_sprint_ability', Object.fromEntries(t.map((x, k) => [`sprint${k + 1}S`, x])))
      near(m.meanSprintTimeS, total / 6, 0.0051)
      near(m.rsaDecrementPercent, (100 * total) / (6 * Math.min(...t)) - 100, 0.0501)
    }
    expect('meanSprintTimeS' in d('repeated_sprint_ability', { sprint1S: 5, sprint2S: 5, sprint3S: 5, sprint4S: 5, sprint5S: 5, sprint6S: 0 })).toBe(false)
  })

  test('B-43 Zirkelzählungen und Raten', () => {
    for (let i = 0; i < 200; i++) {
      const [ro, pa] = [int(0, 40), int(0, 29)]
      const c = d('cindy_20min_amrap', { rounds: ro, partialReps: pa })
      near(c.total_reps, ro * (5 + 10 + 15) + pa)
      near(c.reps_per_minute, (ro * 30 + pa) / 20)
      near(d('grappling_circuit_5min', { rounds: ro, partialReps: pa }).total_reps, ro * 3 + pa)
      const cal = int(20, 400)
      near(d('assault_bike_10min_cal', { calories: cal }).calories_per_minute, cal / 10)
      near(d('rope_skipping_3min', { reps: cal }).reps_per_minute, cal / 3)
      const [reps, h] = [int(0, 30), num(2, 12)]
      near(d('rope_climb', { reps, heightM: h }).climb_meters_total, reps * h)
    }
    const rounds = d('combat_rounds', { round1Actions: 60, round2Actions: 55, round3Actions: 45 })
    near(rounds.total_actions, 160)
    near(rounds.round_decay_percent, 25)
    expect('total_actions' in d('combat_rounds', { round1Actions: 60, round2Actions: 55 })).toBe(false)
  })

  test('B-44 Seiten: schwächere Seite, Asymmetrie, LSI', () => {
    const cases = [
      ['side_plank_endurance', 'durationLeftS', 'durationRightS', 'durationSeconds'],
      ['copenhagen_adductor_hold', 'durationLeftS', 'durationRightS', 'durationSeconds'],
      ['pistol_squat_test', 'repsLeft', 'repsRight', 'reps'],
      ['single_leg_hamstring_bridge', 'repsLeft', 'repsRight', 'reps'],
      ['eccentric_adductor_strength', 'forceLeftN', 'forceRightN', 'peakForceN'],
      ['isometric_adduction_single_leg', 'forceLeftN', 'forceRightN', 'peakForceN'],
    ]
    for (let i = 0; i < 100; i++) {
      const [l, r] = [int(1, 300), int(1, 300)]
      const asym = 100 * (1 - Math.min(l, r) / Math.max(l, r))
      for (const [slug, kl, kr, key] of cases) {
        const m = d(slug, { [kl]: l, [kr]: r })
        near(m[key], Math.min(l, r))
        near(m.asymmetryPercent, asym, 0.0501)
      }
      const hop = d('single_leg_hop', { hopLeftCm: l, hopRightCm: r })
      near(hop.hopDistanceCm, Math.min(l, r))
      near(hop.limbSymmetryIndex, 100 - asym, 0.0501)
    }
    near(d('copenhagen_adductor_hold', { durationLeftS: 0, durationRightS: 0 }).asymmetryPercent, 0)
    expect('asymmetryPercent' in d('pistol_squat_test', { repsLeft: 5 })).toBe(false)
  })
})

// --- Sammelwerte, Zähler, Körper, Hantel ---------------------------------------

test.describe('Sammelwerte und Hilfsrechnungen', () => {
  test('B-45 Griffwert', () => {
    for (let i = 0; i < N; i++) {
      const [rel, hang] = [num(0.2, 1.2, 2), int(5, 150)]
      const got = gripScore([res('grip_strength', { grip_relative: rel }), res('grip_hang_time', { durationSeconds: hang })])
      near(got?.value, (clamp100(((rel - 0.4) / 0.6) * 100) + clamp100(hang - 20)) / 2, 1e-9)
    }
    expect(gripScore([res('grip_strength', { grip_relative: 0.8 })])).toBeNull()
  })

  test('B-46 Kampfausdauerwert', () => {
    for (let i = 0; i < N; i++) {
      const [a, b, f] = [num(6, 18, 2), num(6, 18, 2), num(0, 50)]
      const got = fightEnduranceScore([res('special_judo_fitness_test', { sjft_index: a }), res('special_wrestling_fitness_test', { swft_index: b }), res('punch_test_60s', { fatigue_index_percent: f })])
      near(got?.value, (clamp100(((16 - Math.min(a, b)) / 8) * 100) + clamp100(((40 - f) / 35) * 100)) / 2, 1e-9)
    }
    expect(fightEnduranceScore([res('special_judo_fitness_test', { sjft_index: 12 })])).toBeNull()
  })

  test('B-47 Laufökonomie-Näherung', () => {
    for (let i = 0; i < N; i++) {
      const [dist, t10] = [int(5000, 9000), int(1800, 3600)]
      const got = runEconomyScore([res('threshold_run_30min', { distanceM: dist }), res('run_10k', { durationSeconds: t10 })])
      const ratio = t10 / 10 / (1800 / (dist / 1000))
      near(got?.value, clamp100(((1.15 - ratio) / 0.23) * 100), 1e-9)
    }
  })

  test('B-48 Schlagzähler: Schwelle 60 % des Medians der Spitzen', () => {
    const median = (x: number[]) => {
      const s = [...x].sort((a, b) => a - b)
      return (s[Math.floor((s.length - 1) / 2)] + s[Math.ceil((s.length - 1) / 2)]) / 2
    }
    for (let i = 0; i < 200; i++) {
      const peaks = Array.from({ length: 2 * int(2, 5) + 1 }, () => num(0.05, 1, 3)) // ungerade Anzahl
      const noise = num(0, 0.05, 3)
      near(calibrate(peaks, noise), Math.max(0.6 * median(peaks), 3 * noise, 0.02), 1e-12)
    }
    expect(calibrate([0.5, 0.5, 0.5, 0.5], 0)).toBeNull()
    // Ein Schlag je Sprung über die Schwelle, Ruhezeit 0,12 s, neu scharf unter halber Schwelle.
    let s = startOnsets(0.5)
    for (const [t, l] of [[0, 0.6], [0.02, 0.1], [0.05, 0.9], [0.1, 0.1], [0.13, 0.6], [0.2, 0.4], [0.4, 0.9], [0.5, NaN]]) s = stepOnsets(s, t, l)
    expect(s.count).toBe(2)
  })

  test('B-49 Schwelle bei zehn Probeschlägen (gerade Anzahl)', () => {
    test.fail(true, 'Mangel M-B49: oberer Mittelwert statt Median')
    const peaks = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0]
    near(calibrate(peaks, 0), 0.6 * 0.55, 1e-12)
  })

  test('B-50 Körperzusammensetzung und Veränderung', () => {
    const r1 = (x: number) => Math.round(x * 10) / 10
    for (let i = 0; i < N; i++) {
      const [w, f, h] = [num(40, 150), num(4, 45), int(150, 210)]
      const data = { profile: { heightCm: h }, biometrics: [{ measuredOn: '2026-01-01', bodyWeightKg: w, bodyFatPercent: f }] } as never
      const c = bodyComposition(data)!
      near(c.fatMassKg, (w * f) / 100, 0.0501)
      near(c.fatFreeMassKg, w - (w * f) / 100, 0.0501)
      near((c.fatMassKg as number) + (c.fatFreeMassKg as number), w, 1e-9)
      near(c.bmi, r1((w * 10000) / (h * h)), 0.0501)
    }
    const data = { profile: { heightCm: 0 }, biometrics: [{ measuredOn: '2026-01-01', bodyWeightKg: 80, bodyFatPercent: 15 }, { measuredOn: '2026-03-01', bodyWeightKg: 82.4, bodyFatPercent: 14 }] } as never
    const ch = compositionChange(data, '2026-01-01', '2026-03-01')!
    near(ch.weightDeltaKg, 2.4, 1e-9)
    near(ch.fatFreeDeltaKg, r1(82.4 - r1(82.4 * 0.14)) - 68, 1e-9)
    expect(ch.days).toBe(59)
    expect(bodyComposition(data)!.bmi).toBeNull()
  })

  test('B-51 Hantelbeladung: grösstmögliche Last mit möglichst wenigen Scheiben', () => {
    // Eigene dynamische Programmierung in Einheiten von 1,25 kg.
    const plates = [20, 16, 12, 8, 4, 2, 1]
    const best = [0]
    for (let u = 1; u <= 200; u++) best[u] = Math.min(...plates.filter((p) => p <= u).map((p) => best[u - p] + 1))
    for (const bar of [20, 15, 10]) {
      for (let target = bar; target <= bar + 2 * 200 * 1.25; target += 0.5) {
        const units = Math.floor((target - bar) / 2 / 1.25 + 1e-9)
        const got = plateLoad(target, bar)
        near(got.loadedKg, bar + units * 2.5, 1e-9)
        near(got.remainderKg, target - bar - units * 2.5, 1e-9)
        expect(got.perSide.reduce((a, p) => a + p.count, 0)).toBe(best[units])
      }
    }
    expect(plateLoad(10, 20)).toEqual({ perSide: [], loadedKg: 20, remainderKg: 0 })
  })

  test('B-52 Referenzwiederholungen: Ausreisser gegen den Median, höchstens fünf', () => {
    const rep = (k: number, rom: number, tot: number) =>
      ({ index: k, romDeg: rom, startT: k * 5, endT: k * 5 + tot, turnT: k * 5 + tot / 2, phase1S: tot / 2, upS: tot / 2, concentricS: tot / 2, eccentricS: tot / 2, speed: 10, timed: true, topDeg: 170, bottomDeg: 170 - rom, angles: {}, features: {}, phases: [] }) as never
    const ev = evaluateReference({ reps: [rep(1, 100, 2), rep(2, 104, 2.1), rep(3, 70, 2), rep(4, 98, 4), rep(5, 101, 2), rep(6, 99, 2), rep(7, 100, 2), rep(8, 100, 2)] })
    // Median Umfang 100 (±25 %), Median Dauer 2 s (±50 %)
    expect(ev.attempts.map((a) => a.reason)).toEqual([null, null, 'romOutlier', 'tempoOutlier', null, null, null, 'extra'])
    expect(ev.enough).toBe(true)
  })

  test('B-53 Vergleich gegen die Referenz: Umfang und Tempo über dem Messfehler', () => {
    const ref = { id: 'ref', rom: { mean: 100, u: 3 }, concentricS: { mean: 1, u: 0.05 }, totalS: { mean: 2, u: 0.1 } } as never
    for (let i = 0; i < N; i++) {
      const roms = [num(80, 120), num(80, 120), num(80, 120)]
      const cons = [num(0.7, 1.4, 2), num(0.7, 1.4, 2), num(0.7, 1.4, 2)]
      const noise = num(0.2, 4)
      const reps = roms.map((rom, k) => ({ index: k + 1, romDeg: rom, timed: true, concentricS: cons[k], eccentricS: 1, phase1S: 1, upS: 1, speed: 1, angles: {}, features: {} })) as never
      const c = compareToReference(reps, ref, { rule: { firstPhase: 'eccentric' } as never, noise, bands: { pct: { concentricS: 8 } } as never })!
      const mr = (roms[0] + roms[1] + roms[2]) / 3
      const mc = (cons[0] + cons[1] + cons[2]) / 3
      const u = Math.round((3 + Math.max(1, 2 * noise)) * 10) / 10
      near(c.rom?.delta, Math.round((mr - 100) * 10) / 10, 1e-9)
      near(c.rom?.u, u, 1e-9)
      expect(c.rom!.dir).toBe(Math.abs(c.rom!.delta) > u ? (mr > 100 ? 'up' : 'down') : 'within')
      const pct = Math.round((mc - 1) * 100)
      near(c.tempo?.deltaPct, pct, 1e-9)
      near(c.tempo?.uPct, 13, 1e-9)
      expect(c.tempo!.dir).toBe(Math.abs(pct) > 13 ? (pct > 0 ? 'up' : 'down') : 'within')
    }
  })

  test('B-54 mehrere Versuche: bester, schlechtester, Mittel, Median', () => {
    for (let i = 0; i < N; i++) {
      const xs = Array.from({ length: int(1, 6) }, () => num(1, 100, 2))
      const attempts = xs.map((x, k) => ({ v: x, hr: 100 + k }))
      const sorted = [...xs].sort((a, b) => a - b)
      const n = xs.length
      const mean = xs.reduce((a, b) => a + b, 0) / n
      const med = (sorted[Math.floor((n - 1) / 2)] + sorted[Math.ceil((n - 1) / 2)]) / 2
      for (const dir of ['higher_is_better', 'lower_is_better'] as const) {
        const ctx = { key: 'v', direction: dir }
        const hi = dir === 'higher_is_better'
        near(aggregateAttempts(attempts, 'best', ctx)?.v, hi ? sorted[n - 1] : sorted[0], 0)
        near(aggregateAttempts(attempts, 'worst', ctx)?.v, hi ? sorted[0] : sorted[n - 1], 0)
        near(aggregateAttempts(attempts, 'mean', ctx)?.v, mean, 1e-9)
        near(aggregateAttempts(attempts, 'median', ctx)?.v, med, 1e-9)
      }
    }
    expect(aggregateAttempts([{ v: NaN }], 'best', { key: 'v', direction: 'higher_is_better' })).toBeNull()
  })

  test('B-55 Ermüdungsresistenz: ermüdet / frisch', () => {
    const r1 = (x: number) => Math.round(x * 10) / 10
    const one = (slug: string, values: Record<string, number>) => durabilityPoints([res(slug, {}, { values })])[0]?.retentionPct
    near(one('fatigue_circuit_4x30s', { repsSet1: 30, repsSet4: 21 }), 70, 1e-9)
    near(one('repeated_sprint_bike', { peakPowerW: 900, lastSprintPowerW: 700 }), r1(700 / 9), 1e-9)
    near(one('special_judo_fitness_test', { throwsA: 6, throwsC: 9 }), 75, 1e-9) // (9/30)/(6/15)
    near(one('hyrox_simulation', { run1Seconds: 300, run2Seconds: 310, run7Seconds: 340, run8Seconds: 360 }), r1((305 / 350) * 100), 1e-9)
    near(one('combat_rounds', { round1Actions: 60, round2Actions: 50, round3Actions: 45 }), 75, 1e-9)
    const brick = durabilityPoints([
      res('run_5k', {}, { values: { durationSeconds: 1150 }, performedAt: '2026-11-25T10:00:00.000Z' }),
      res('brick_bike_run', { avg_pace_s_per_km: 240 }),
    ])[0]
    near(brick?.retentionPct, r1((230 / 240) * 100), 1e-9)
  })
})

// --- Anzeige: Zeiten, Einheiten, Rundung ----------------------------------------

test.describe('Anzeige', () => {
  test('B-56 Zeitformat rundet vor dem Zerlegen', () => {
    const own = (s: number, tenths: boolean) => {
      const f = tenths ? 10 : 1
      let u = Math.floor(s * f + 0.5)
      const h = Math.floor(u / (3600 * f))
      u -= h * 3600 * f
      const m = Math.floor(u / (60 * f))
      u -= m * 60 * f
      const sec = `${String(Math.floor(u / f)).padStart(2, '0')}${tenths ? `.${u % 10}` : ''}`
      return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
    }
    for (let i = 0; i < 2000; i++) {
      const s = num(0, 20000, 2)
      expect(formatDuration(s)).toBe(own(s, false))
      expect(formatDuration(s, true)).toBe(own(s, true))
    }
    expect(formatDuration(59.95)).toBe('1:00')
    expect(formatDuration(59.95, true)).toBe('1:00.0')
    expect(formatDuration(3599.6)).toBe('1:00:00')
    for (const bad of [-1, NaN, Infinity]) expect(formatDuration(bad)).toBe('—')
  })

  test('B-57 kurze Zeiten, Differenzen, Einheitenumrechnung', () => {
    const txt = (v: number, u: string, units: 'metric' | 'imperial' = 'metric') => formatMeasurement(v, u, 'de', units)
    expect(txt(59.95, 's')).toEqual({ value: '59,95', unit: 's' })
    expect(txt(1.9, 's')).toEqual({ value: '1,9', unit: 's' })
    expect(txt(-0.35, 's')).toEqual({ value: '-0,35', unit: 's' })
    // Über einer Minute bleibt stehen, was auf Hundertstel gemessen ist (K-010-1); Gerechnetes wird auf Sekunden gerundet.
    expect(txt(-75.4, 's')).toEqual({ value: '-1:15,40', unit: '' })
    expect(txt(3599.6, 's')).toEqual({ value: '59:59,60', unit: '' })
    expect(txt(200 / 3, 's')).toEqual({ value: '1:07', unit: '' })
    expect(txt(3599.6001, 's')).toEqual({ value: '1:00:00', unit: '' })
    for (let i = 0; i < 2000; i++) {
      const c = int(6000, 2_000_000) // Hundertstel als ganze Zahl
      const [h, m, s, z] = [Math.floor(c / 360_000), Math.floor(c / 6000) % 60, Math.floor(c / 100) % 60, c % 100]
      const p = (x: number) => String(x).padStart(2, '0')
      expect(txt(c / 100, 's').value).toBe(`${h ? `${h}:${p(m)}` : m}:${p(s)}${z ? `,${p(z)}` : ''}`)
    }
    const de = (x: number, dec: number) => new Intl.NumberFormat('de', { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(x)
    for (let i = 0; i < N; i++) {
      const v = num(10, 3000, 2)
      expect(txt(v, 'kg', 'imperial')).toEqual({ value: de(v / 0.45359237, 1), unit: 'lb' })
      expect(txt(v, 'cm', 'imperial')).toEqual({ value: de(v / 2.54, 1), unit: 'in' })
      expect(txt(v, 'm', 'imperial')).toEqual({ value: de(v / (5280 * 0.3048), 2), unit: 'mi' })
      expect(txt(v, 'km', 'imperial')).toEqual({ value: de(v / 1.609344, 2), unit: 'mi' })
      const small = num(0.5, 9.9, 2)
      expect(txt(small, 'm')).toEqual({ value: de(small * 100, 0), unit: 'cm' })
      expect(txt(small, 'm', 'imperial').unit).toBe('in')
      near(Number(txt(small, 'm', 'imperial').value.replace('.', '').replace(',', '.')), small / 0.0254, 0.051)
    }
    expect(txt(NaN, 'kg')).toEqual({ value: '—', unit: 'kg' })
    expect(formatSigned(-0.001, 'de')).toBe('0,0')
    expect(formatDifference('sprint_10m', -0.05, 'de')).toBe('−0,05\u00a0s')
    expect(formatDifference('cooper_12min', -5, 'de', { near: 2800 })).toBe('−5\u00a0m')
    expect(readInputNumber('92,5', 'de')).toEqual({ value: 92.5, state: 'ok' })
    expect(readInputNumber('1.234', 'de').state).toBe('invalid')
  })

  test('B-58 eine auf null gerundete negative Zeit zeigt kein Minus', () => {
    test.fail(true, 'Mangel M-B58 (ohne heutigen Aufrufer): «-0,0 s»')
    expect(formatMeasurement(-0.001, 's', 'de').value).toBe('0,0')
  })
})

// --- Formelregister: Text gegen Verhalten ----------------------------------------

test.describe('Formelregister', () => {
  const text = (key: string) => {
    const e = FORMULA_BY_METRIC.get(key)
    expect(e, key).toBeTruthy()
    return e!.formula
  }
  /** Alle Zahlen des angezeigten Texts in Leserichtung. */
  const zahlen = (key: string) => (text(key).match(/\d+(?:,\d+)?/g) ?? []).map((z) => Number(z.replace(',', '.')))
  const nennt = (key: string, ...werte: number[]) => {
    const z = zahlen(key)
    for (const w of werte) expect(z, `${key}: ${w} fehlt in «${text(key)}»`).toContain(w)
  }

  test('B-59 angezeigte Koeffizienten ergeben die App-Werte', () => {
    nennt('one_rm_kg', 30)
    near(d('back_squat_1rm', { loadKg: 90, reps: 6 }).one_rm_kg, 90 * (1 + 6 / 30))
    nennt('vo2max_ml_kg_min', 504.9, 44.73, 31.025, 3.238, 3.248, 0.1536, 18)
    nennt('peak_power_w', 60.7, 45.3, 2055)
    nennt('ftp_watt', 95, 20)
    nennt('avg_power_w', 2.8)
    nennt('vo2max_ift_ml_kg_min', 28.3, 2.15, 0.741, 0.0357, 0.0586, 1.03)
    nennt('ruffier_index', 200, 10)
    nennt('dickson_index', 70, 2, 10)
    nennt('stair_power_w', 9.81)
    nennt('cs_intensity_domains', 82.3)
    nennt('critical_speed_m_s', 2, 3, 15, 30)
    expect(text('sjft_index')).toContain('/ Gesamtzahl')
    expect(text('mas_kmh')).toContain('300 s · 3,6')
    expect(text('eccentric_utilization_ratio')).toBe('CMJ-Höhe / Squat-Jump-Höhe')
    expect(text('speed_reserve_ratio')).toContain('ASR = MSS − MAS; SRR = MSS / MAS')
    expect(text('rsi_m_s')).toContain('g·t²/8')
    expect(text('bosco_power_w_per_kg')).toContain('g² · Summe Flugzeit · Testdauer / (4 · Sprünge · (Testdauer − Summe Flugzeit))')
    expect(text('pmax_w_per_kg_fv')).toContain('F = m·g·(h/hPO + 1), v = √(g·h/2)')
  })

  test('B-60 weitere Registereinträge: VDOT, Riegel, RMSSD, Artefakte, Schweissrate, typischer Fehler', () => {
    nennt('run_vdot', 4.6, 0.182258, 0.000104, 0.8, 0.1894393, 0.012778, 0.2989558, 0.1932605)
    for (let i = 0; i < 100; i++) {
      const [m, t] = [int(3000, 42195), int(12, 240)]
      const v = m / t
      near(vdotOf(m, t), (-4.6 + 0.182258 * v + 0.000104 * v ** 2) / (0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t)), 1e-9)
    }
    nennt('run_race_riegel', 1.07732, 1.08283, 1.05352, 1.06)
    for (const [g, k] of [['men', 1.07732], ['women', 1.08283], ['men_over_40', 1.05352], ['unknown', 1.06]] as const) {
      near(riegelTime(1500, 5000, 10000, riegelExponent(g)), Math.round(1500 * 2 ** k), 0)
    }
    for (let i = 0; i < 100; i++) {
      const rr = Array.from({ length: 20 }, () => int(700, 1100))
      let s = 0
      for (let k = 1; k < rr.length; k++) s += (rr[k] - rr[k - 1]) ** 2
      near(rmssd(rr), Math.sqrt(s / 19), 1e-9)
    }
    nennt('hrv_artifact_rule', 300, 2000, 20, 5)
    expect(validBeats([299, 800, 2001, 800, 961, 800])).toEqual([false, true, false, true, false, true])
    for (let i = 0; i < 100; i++) {
      const [vor, nach, ml, min] = [num(60, 90), num(58, 89), int(0, 3000), int(30, 240)]
      const f = sessionFueling({ id: 's', durationMin: min, massBeforeKg: vor, massAfterKg: nach, fluidMl: ml } as never, '2026-12-01')
      near(f.sweatRateLph, (vor - nach + ml / 1000) / (min / 60), 0.0051)
    }
    for (let i = 0; i < 100; i++) {
      const xs = Array.from({ length: 6 }, () => num(90, 110, 2))
      let s = 0
      for (let k = 1; k < xs.length; k++) s += (xs[k] - xs[k - 1]) ** 2
      const sc = ownScatter(xs)
      near(sc?.sd, Math.sqrt(s / 10), 1e-9)
      // df = 2(n−1)²/(3n−4) = 3,57; t(0,975) liegt zwischen 2,776 (df 4) und 3,182 (df 3)
      const t = (detectionLimit(sc, 4) as number) / (Math.sqrt(s / 10) * Math.sqrt(1 + 1 / 4))
      expect(t).toBeGreaterThan(2.77)
      expect(t).toBeLessThan(3.19)
    }
  })

  test('B-80 HRV-Messung: Einschwingen, Artefakte, Mindestdauer, RMSSD auf eine Stelle', () => {
    for (let k = 0; k < 50; k++) {
      const rr = Array.from({ length: 140 }, () => int(850, 950))
      let at = 0
      const beats = rr.map((x) => ({ at: (at += x), rr: x }))
      const used = beats.filter((b) => b.at >= 30000).map((b) => b.rr)
      let sq = 0
      for (let i = 1; i < used.length; i++) sq += (used[i] - used[i - 1]) ** 2
      const got = analyzeHrv(beats)
      near(got.rmssd.value, Math.sqrt(sq / (used.length - 1)), 0.0501)
      near(got.meanHr, 60000 / (used.reduce((a, b) => a + b, 0) / used.length), 0.501)
      expect(got.rejected).toBeNull()
    }
    const reihe = (n: number, stoer: number) => Array.from({ length: n }, (_, i) => ({ at: 30000 + i * 1000, rr: i > 0 && i <= stoer ? 2500 : 1000 }))
    expect(analyzeHrv(reihe(59, 0)).rejected).toBe('too_short')
    expect(analyzeHrv(reihe(100, 5)).rejected).toBeNull()
    expect(analyzeHrv(reihe(100, 6)).rejected).toBe('too_many_artifacts')
  })

  test('B-61 Register 1RM nennt den Sonderfall einer Wiederholung', () => {
    test.fail(true, 'Mangel M-B61 (bekannt, formeln.md Nr. 0): Text ergäbe bei r = 1 Last × 31/30')
    expect(text('one_rm_kg')).toMatch(/1 Wiederholung|eine Wiederholung/i)
  })

  test('B-62 Register Kampfausdauer nennt den SWFT-Index', () => {
    test.fail(true, 'Mangel M-B62 (bekannt, formeln.md Nr. 6)')
    expect(text('fight_endurance_score')).toContain('SWFT')
  })

  test('B-63 Register Ermüdungsindex deckt alle Rechenwege', () => {
    test.fail(true, 'Mangel M-B63 (bekannt, formeln.md Nr. 10): Schlagtests rechnen erste 30 s gegen den Rest')
    // 100 Schläge, 60 davon in den ersten 30 s. «bester − schlechtester» ist benannt, die 30-s-Teilung nicht.
    near(d('punch_test_60s', { reps: 100, repsFirst30: 60 }).fatigue_index_percent, 100 / 3)
    expect(text('fatigue_index_percent')).toMatch(/30/)
  })

  test('B-64 Register Ermüdungsresistenz nennt alle sechs Quellen', () => {
    test.fail(true, 'Mangel M-B64 (bekannt, formeln.md Nr. 12): HYROX und Kampfrunden fehlen')
    expect(text('durability_retention_pct')).toMatch(/HYROX/i)
    expect(text('durability_retention_pct')).toMatch(/Runde/)
  })
})

// --- Formelregister: Trainingslog, Läufe, Verpflegung ----------------------------

test.describe('Formelregister gegen Verlaufsrechnungen', () => {
  const text = (key: string) => FORMULA_BY_METRIC.get(key)!.formula
  const day = (i: number) => new Date(Date.UTC(2026, 0, 5) + i * 86_400_000).toISOString().slice(0, 10) // Tag 0 = Montag
  const entry = (i: number, durationMin: number, rpe = 1, extra: Record<string, unknown> = {}) =>
    ({ day: day(i), sessions: [{ id: `s${i}`, durationMin, rpe }], ...extra }) as never
  const act = (i: number, over: Record<string, unknown> = {}) =>
    ({ id: `a${i}`, day: day(i), name: 'Lauf', sport: 'run', distanceM: 10000, movingS: 3600, elapsedS: 3600, avgHr: 140, maxHr: 170, elevM: 0, ...over }) as never
  const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length

  test('B-65 Kohlenhydrate und Protein je Tag, Stufen aus Trainingsminuten', () => {
    const stufen = [[44, 'light', 3, 5], [45, 'moderate', 5, 7], [89, 'moderate', 5, 7], [90, 'high', 6, 10], [239, 'high', 6, 10], [240, 'very_high', 8, 12]] as const
    for (const [min, level, lo, hi] of stufen) {
      expect(loadLevel(min)).toBe(level)
      const need = dailyFuelNeed([entry(0, min)], day(0), 70)!
      expect(need.carbsG).toEqual([lo * 70, hi * 70])
      expect(need.proteinG).toEqual([112, 154])
    }
    expect(text('fuel_carbs_g_per_kg')).toContain('3–5 / 5–7 / 6–10 / 8–12 g je kg; Protein 1,6–2,2')
    expect(text('fuel_load_level')).toContain('unter 45 leicht, unter 90 moderat, unter 240 hoch')
    expect(dailyFuelNeed([], day(0), 70)).toBeNull()
  })

  test('B-66 Disziplinspannen wie im Register', () => {
    const soll: Record<string, [number, number]> = { run_short: [5, 8], run_long: [6, 10], cycling: [5, 12], swimming: [5, 8], triathlon_short: [5, 10], triathlon_long: [6, 12], rowing: [5, 8] }
    for (const [id, band] of Object.entries(soll)) {
      expect(FUEL_RULES.find((r) => r.id === id)!.carbsPerKg).toEqual(band)
      expect(text('fuel_sport_carbs_g_per_kg')).toContain(`${band[0]}–${band[1]}`)
    }
  })

  test('B-67 Register Disziplinspannen nennt Kampfsport und Mannschaft', () => {
    test.fail(true, 'Mangel M-B67 (bekannt, formeln.md Nr. 14)')
    expect(FUEL_RULES.find((r) => r.id === 'combat_weight')!.carbsPerKg).toEqual([4, 7])
    expect(text('fuel_sport_carbs_g_per_kg')).toMatch(/Kampf/)
  })

  test('B-68 Verpflegung in der Einheit: g/h und Spannen', () => {
    for (let i = 0; i < 100; i++) {
      const [g, min] = [int(0, 300), int(30, 300)]
      near(sessionFueling({ id: 's', durationMin: min, carbsG: g } as never, day(0)).carbsPerHour, Math.round((g * 60) / min), 0)
    }
    expect(intraSessionBand(44).kind).toBe('none')
    expect(intraSessionBand(74).kind).toBe('small')
    expect(intraSessionBand(75)).toEqual({ kind: 'range', lo: 30, hi: 60 })
    expect(intraSessionBand(150)).toEqual({ kind: 'range', lo: 30, hi: 60 })
    expect(intraSessionBand(151)).toEqual({ kind: 'range', lo: 60, hi: 90 })
    expect(text('intra_carbs_g_per_h')).toContain('30–60 g/h für 75–150 min, 60–90 g/h')
  })

  test('B-69 Schweissrate ohne erfasste Trinkmenge wird nicht berechnet', () => {
    test.fail(true, 'Mangel M-B69 (bekannt, formeln.md Nr. 24): fehlende Trinkmenge zählt als 0 l')
    const f = sessionFueling({ id: 's', durationMin: 60, massBeforeKg: 70, massAfterKg: 69.5 } as never, day(0))
    expect(f.sweatRateLph, `App: ${f.sweatRateLph} l/h`).toBeNull()
  })

  test('B-70 Wochenlast-Sprung: mehr als 30 % über vier Wochen davor', () => {
    for (let k = 0; k < 100; k++) {
      const minuten = Array.from({ length: 35 }, () => int(10, 200))
      const s = loadSummary(minuten.map((m, i) => entry(i, m)), day(34))
      const wochen = [0, 1, 2, 3, 4].map((w) => minuten.slice(7 * w, 7 * w + 7).reduce((a, b) => a + b, 0))
      const typisch = Math.round(mean(wochen.slice(0, 4)))
      near(s.typicalWeek, typisch, 0)
      near(loadSpike(s).pct, Math.round((wochen[4] / typisch - 1) * 100), 0)
      expect(loadSpike(s).spike).toBe((wochen[4] / typisch - 1) * 100 > 30)
      // Monotonie und Strain (alle sieben Tage erfasst)
      const w = minuten.slice(28)
      const m = mean(w)
      const sd = Math.sqrt(mean(w.map((x) => (x - m) ** 2)))
      near(s.monotony.value, m / sd, 0.0051)
      near(s.strain.value, wochen[4] * (Math.round((m / sd) * 100) / 100), 0.5)
    }
    expect(text('load_spike')).toContain('mehr als 30 %')
    expect(text('load_monotony')).toContain('Standardabweichung über 7 Tage')
  })

  test('B-71 Register Wochenlast-Sprung nennt die Mindestdaten', () => {
    test.fail(true, 'Mangel M-B71 (bekannt, formeln.md Nr. 11): nur Wochen mit ≥ 3 Einträgen, ≥ 2 davon')
    expect(text('load_spike')).toMatch(/Einträg|mindestens/)
  })

  test('B-72 Register Monotonie sagt, was fehlende Tage zählen', () => {
    const s = loadSummary([0, 1, 2, 3, 4].map((i) => entry(i, 40 + i * 10)), day(6))
    near(s.monotony.value, 60 / Math.sqrt(200), 0.0051) // fünf erfasste Tage
    // Die Regel steht im Hinweisfeld des Registers, nicht in der Formel.
    expect(FORMULA_BY_METRIC.get('load_monotony')!.note).toMatch(/fehlender Tag ist kein Ruhetag.*fünf Einträgen/)
  })

  test('B-73 Akut/chronisch im Tagebuch und Formkurve der Läufe', () => {
    for (let k = 0; k < 50; k++) {
      const minuten = Array.from({ length: 28 }, () => int(10, 200))
      near(diaryAcuteChronic(minuten.map((m, i) => entry(i, m)), day(27)), mean(minuten.slice(21)) / mean(minuten), 1e-9)
    }
    expect(diaryAcuteChronic(Array.from({ length: 13 }, (_, i) => entry(15 + i, 50)), day(27))).toBeNull()

    // Ohne Puls: Stunden · 0,75² · 100; mit Puls: Stunden · Anteil² · 100.
    near(activityLoad(act(0, { avgHr: null }), { restHr: 50, thresholdHr: 170 }).load, 56.25, 1e-9)
    near(activityLoad(act(0, { avgHr: 146 }), { restHr: 50, thresholdHr: 170 }).load, 64, 1e-9)
    for (const [sport, f] of [['strength', 0.55], ['bike', 0.65], ['hike', 0.6], ['trail', 0.8], ['swim', 0.6]] as const)
      near(activityLoad(act(0, { sport, avgHr: null }), { restHr: 50, thresholdHr: null }).load, 100 * f * f, 1e-9)

    const std = Array.from({ length: 60 }, () => num(0.3, 3, 2))
    const series = dailySeries(std.map((h, i) => act(i, { movingS: h * 3600, avgHr: null })), { restHr: 50, thresholdHr: null }, day(59))!
    const L = std.map((h) => h * 56.25)
    let [fit, fat] = [mean(L.slice(0, 28)), mean(L.slice(0, 28))]
    for (const x of L) {
      fit = (fit * 41 + x) / 42
      fat = (fat * 6 + x) / 7
    }
    near(series.fitness.at(-1), fit, 1e-9)
    near(series.fatigue.at(-1), fat, 1e-9)
    near(series.form.at(-1), fit - fat, 1e-9)
    // Läufe: 7 Tage gegen den Wochenschnitt der 28 Tage davor; Monotonie mit SD durch n.
    const summe = (x: number[]) => x.reduce((a, b) => a + b, 0)
    near(runAcuteChronic(series), summe(L.slice(-7)) / (summe(L.slice(-35, -7)) / 4), 1e-9)
    const w7 = L.slice(-7)
    near(runMonotony(series), mean(w7) / Math.sqrt(mean(w7.map((x) => (x - mean(w7)) ** 2))), 1e-9)

    // Taper: 20 Tage bis zum Rennen, ab Tag −14 nur 55 % der mittleren Last der letzten 28 Tage.
    const base = mean(L.slice(-28))
    for (let i = 1; i <= 20; i++) {
      const x = i >= 6 ? 0.55 * base : base
      fit = (fit * 41 + x) / 42
      fat = (fat * 6 + x) / 7
    }
    near(taperProjection(series, day(79))!.formOnRaceDay, fit - fat, 1e-9)
    expect(text('run_taper_projection')).toContain('Last 55 %')
    expect(text('run_form_banister')).toContain('1/42')
    expect(text('run_load')).toContain('Kraft 0,55, Rad 0,65, Wandern 0,6, Lauf 0,75, Trail 0,8')
  })

  test('B-74 Register akut/chronisch nennt Mindestdaten', () => {
    test.fail(true, 'Mangel M-B74 (bekannt, formeln.md Nr. 30)')
    expect(text('acute_chronic_ratio')).toMatch(/mindestens|14|35/)
  })

  test('B-75 Schwellenpuls, Umfangssprung, Tempo bei gleichem Puls, Intensität', () => {
    near(thresholdHr([act(0, { distanceM: 10000, movingS: 2400, avgHr: 170 })])!.hr, Math.round(170 * 0.98), 0)
    near(thresholdHr([act(0, { distanceM: 21100, movingS: 5400, avgHr: 165 })])!.hr, 165, 0)
    expect(thresholdHr([act(0, { distanceM: 9499, avgHr: 170 })])).toBeNull()

    const w = (km: number, i: number) => ({ start: day(7 * i), km, runs: 3, closed: true })
    expect(volumeJump([30, 30, 30, 30, 39.1].map(w))).toMatchObject({ km: 39.1, pct: 30 })
    expect(volumeJump([30, 30, 30, 30, 39].map(w))).toBeNull()
    expect(volumeJump([10, 10, 10, 10, 29.9].map(w))).toBeNull()

    // Zwölf Läufe im Band 140–145, drei je Randmonat.
    const tage = [0, 3, 6, 40, 43, 46, 300, 303, 306]
    // Dazu ein deutlich schnellerer Lauf: er allein gilt als Rennen (sonst zählte jeder gleichmässige Lauf als eines).
    const laeufe = tage.map((t, i) => act(t, { id: `p${i}`, name: 'Runde', distanceM: 8000, movingS: t < 100 ? 2880 : 2800, avgHr: 140 + (i % 6) }))
    const p = paceAtSameHr([...laeufe, act(200, { id: 'r', distanceM: 10000, movingS: 2100 })], day(320))!
    expect([p.bandLo, p.bandHi, p.runsInBand]).toEqual([140, 145, 9])
    near(p.firstQuarter, 360, 0)
    near(p.lastQuarter, 350, 0)
    near(p.deltaSPerKm, -10, 0)

    const it = intensity([act(0, { name: 'Intervall', avgHr: 172 }), act(1, { name: '5x1000', avgHr: 150 }), act(2, { avgHr: 130, movingS: 3900 }), act(2, { id: 'r', movingS: 2100, avgHr: null })], day(2), 170, 330)
    expect(it.hardSessions12w).toBe(2)
    expect(it.hardAtOrAboveThreshold).toBe(1)
    expect(it.easyRuns12w.length).toBe(1)
    // Zonen bei 85/90/95/100 % von 170: 145/153/162/170; jede Einheit ganz in einer Zone
    expect(it.zoneMinutes).toEqual([65, 60, 0, 0, 60])
    expect(text('run_threshold_hr')).toContain('unter 15 km mal 0,98; Zonen bei 85/90/95/100 %')
    expect(text('run_volume_jump')).toContain('ab 30 km mehr als 30 %')
    expect(text('run_pace_same_hr')).toContain('6-Schläge-Band')
    expect(text('run_intensity_rules')).toContain('Lauf 5–22 km')
  })

  test('B-76 Erholungsband: Median, MAD × 1,4826, |z| > 1, ab sieben Werten', () => {
    const med = (x: number[]) => {
      const s = [...x].sort((a, b) => a - b)
      return (s[Math.floor((s.length - 1) / 2)] + s[Math.ceil((s.length - 1) / 2)]) / 2
    }
    for (let k = 0; k < 100; k++) {
      const xs = Array.from({ length: int(8, 20) }, () => num(4, 10, 1))
      const base = xs.slice(0, -1)
      const jetzt = xs.at(-1)!
      const c = readinessContext(xs.map((h, i) => entry(i, 30, 3, { sleepHours: h })), [], day(xs.length - 1)).components.find((c) => c.key === 'sleepHours')!
      const m = med(base)
      const scale = Math.max(1.4826 * med(base.map((x) => Math.abs(x - m))), 0.25)
      near(c.z, (jetzt - m) / scale, 0.0501)
      expect(c.status).toBe((jetzt - m) / scale > 1 ? 'above' : (jetzt - m) / scale < -1 ? 'below' : 'within')
    }
    const wenig = readinessContext([0, 1, 2, 3, 4, 5, 6].map((i) => entry(i, 30, 3, { sleepHours: 7 })), [], day(6)).components.find((c) => c.key === 'sleepHours')!
    expect(wenig.status).toBe('insufficient') // sechs Bezugswerte
    expect(text('readiness_band')).toContain('MAD × 1,4826')
    expect(text('readiness_band')).toContain('ab sieben Werten')
  })

  test('B-77 Register Erholungsband nennt die Mindeststreuung', () => {
    test.fail(true, 'Mangel M-B77 (bekannt, formeln.md Nr. 34): Mindeststreuung, Höchstalter 2 Tage, Lastfenster fehlen')
    expect(text('readiness_band')).toMatch(/Mindest|Untergrenze/)
  })

  test('B-78 e1RM-Blockvergleich 28 gegen 28 Tage, Unterschied erst über der eigenen Schwankung', () => {
    const w = (i: number, kg: number) => ({ day: day(i), exercises: [{ exerciseKey: 'x', sets: [{ weightKg: kg, reps: 5, rir: 1, kind: 'work' }] }] }) as never
    const epley = (kg: number) => kg * (1 + 6 / 30)
    // Vier frühere Tage: t(3) = 3,182; t(2,25) zwischen t(2) = 4,303 und t(3), linear in 1/df.
    const t3 = 3.182
    const t225 = 4.303 + ((1 / 2 - 1 / 2.25) / (1 / 2 - 1 / 3)) * (3.182 - 4.303)
    const seen = new Set<string>()
    for (let k = 0; k < 200; k++) {
      const base = num(60, 120)
      const p = [1, 2, 3, 4].map(() => epley(base * num(0.98, 1.02)))
      const c = [1, 2].map(() => epley(base * num(0.85, 1.15)))
      // Tag 0 bis 27 früher, 28 bis 55 jetzt; Tag −1 (56 Tage her) und 56 (nach dem Stichtag) zählen nicht.
      const r = blockCompare([w(-1, 500), w(0, p[0] / 1.2), w(9, p[1] / 1.2), w(18, p[2] / 1.2), w(27, p[3] / 1.2), w(28, c[0] / 1.2), w(55, c[1] / 1.2), w(56, 500)], 'x', day(55))
      const prev = (p[0] + p[1] + p[2] + p[3]) / 4
      const cur = (c[0] + c[1]) / 2
      near(r.previous, prev, 1e-9)
      near(r.current, cur, 1e-9)
      near(r.deltaPercent, (cur / prev - 1) * 100, 1e-9)
      const steps = Math.sqrt(((p[1] - p[0]) ** 2 + (p[2] - p[1]) ** 2 + (p[3] - p[2]) ** 2) / 6)
      const spread = Math.sqrt(p.reduce((a, v) => a + (v - prev) ** 2, 0) / 3)
      const limit = Math.max(Math.max(t225 * steps, t3 * spread) * Math.sqrt(1 / 2 + 1 / 4), prev / 30)
      const d = cur - prev
      if (Math.abs(Math.abs(d) - limit) < 0.002 * limit) continue
      const want = Math.abs(d) < limit ? 'within_noise' : d > 0 ? 'up' : 'down'
      seen.add(want)
      expect(r.verdict).toBe(want)
    }
    expect(seen.size).toBe(3)
    // Drei frühere Tage reichen nicht, ein jüngster auch nicht.
    expect(blockCompare([w(0, 100), w(9, 100), w(18, 100), w(28, 100), w(55, 100)], 'x', day(55)).verdict).toBe('insufficient')
    expect(blockCompare([w(0, 100), w(9, 100), w(18, 100), w(27, 100), w(55, 100)], 'x', day(55)).verdict).toBe('insufficient')
    expect(text('e1rm_block_compare')).toContain('mindestens eine Wiederholung')
    expect(text('e1rm_block_compare')).not.toContain('unter 1 %')
  })

  test('B-79 Texte der normierten Werte, D′, Standardfehler, Sinclair, Watt', () => {
    for (const key of ['run_economy_score', 'bike_threshold_score', 'swim_technique_score', 'grip_score']) expect(text(key)).toContain('0–100 skaliert')
    expect(text('d_prime_m')).toContain('Strecke = CS · Zeit + D′')
    expect(text('cs_see_m')).toContain('ab drei Läufen')
    expect(text('sinclair_points')).toContain('10^(A · (log10(Körpermasse / b))²)')
    expect(text('sweat_rate_l_per_h')).toBe('(Körpermasse vorher − nachher + Trinkmenge) / Stunden')
    expect(text('typical_error_percent')).toContain('t(0,975) · s · √(1 + 1/k)')
    expect(text('lactate_threshold_4mmol')).toContain('4 mmol/l')
  })
})
