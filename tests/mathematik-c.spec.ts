import { parseWorkoutExport } from '../src/domain/workoutImport'
import { e1rmReliable, exerciseSummary } from '../src/domain/training'
import { CURRENT_SCHEMA_VERSION, MIGRATIONS, emptyData, parseStoredData, workoutSetSchema } from '../src/lib/store/schema'
import { expect, test } from '@playwright/test'

import { loadSpike, loadSummary } from '../src/domain/load'
import { acuteChronic as diaryAcuteChronic, loadSum, localDay, shiftDay } from '../src/domain/diary'
import { formatSleepDuration, parseSleepDuration, readinessParts, readinessScore } from '../src/domain/readiness'
import { daysOutside, median as ctxMedian, readinessContext, robustScale } from '../src/domain/readinessContext'
import { baselineDeviations, teamCheckins, weekStartOf } from '../src/domain/checkin'
import { analyzeHrv, parseHeartRateMeasurement, rmssd, validBeats } from '../src/domain/hrv'
import { parseHeartRate, summarizeHr, zoneStatus } from '../src/domain/liveHr'
import { addStability, isUnstableCycle, openStability } from '../src/domain/cycleStability'
import { durabilityPoints, durabilitySeries, type DurabilityPoint } from '../src/domain/durability'
import { advanceRun, finishSegmentByHand, formatPace, haversineM, lapRun, normalizeIntervals, paceSPerKm, startRun, tickRun, acceptPoint } from '../src/domain/runTrack'
import { riegelExponent, riegelGroup, riegelTime } from '../src/domain/riegel'
import * as rm from '../src/domain/runMetrics'
import { findFinding, findInsights } from '../src/domain/runFinding'
import * as tp from '../src/domain/targetPace'
import { combatBreakdown, hyroxBreakdown } from '../src/domain/raceSim'
import { HYROX_STATIONS } from '../src/data/testCatalogRaceSim'
import { forecastWindow, msToKmh, parseForecast, parsePlaces } from '../src/domain/raceWeather'
import * as qt from '../src/domain/quickTimer'
import { refreshHz, summarizeTrials } from '../src/domain/reactionTime'
import { FUEL_RULES } from '../src/data/fuelRules'
import { fuelRuleFor, sportDailyNeed } from '../src/domain/fuel'
import { feelByBand, gutProfile, planFuel, sweatProfile, tournamentPlan } from '../src/domain/fuelPlan'
import { bandPosition, dailyFuelNeed, intraSessionBand, loadLevel, recentFueling, sessionFueling, weeklyWeightRate } from '../src/domain/fueling'
import { bmrMifflin, dayMacros, itemMacros, kcalFromMacros, microCoverage, observedTdee, observedTdeeMetric, tdeeFromBmr } from '../src/domain/nutrition'
import * as tr from '../src/domain/training'
import { invalidSetFields, setVolumeKg, workoutFromSets } from '../src/domain/setLog'
import { summarizeSession } from '../src/domain/workoutSummary'
import { clockRoundsDone } from '../src/domain/clockResult'
import { clampResult, completionResultFields, invalidResultFields, totalReps } from '../src/domain/workoutResult'
import { progressionBlockers, recentLastSets, suggestsIncrease, targetRepsOf } from '../src/domain/progression'
import { proposeAdjustment, reviewFeedback } from '../src/domain/adaptation'
import { capRange, proposeOwnAdjustment } from '../src/domain/ownAdaptation'
import { weekReview } from '../src/domain/weekReview'
import { yearReview, yearOf } from '../src/domain/yearReview'
import { blockWeek, weekChecks } from '../src/domain/trainingBlock'
import { mondayOf, weekMinutes, weekStrip } from '../src/domain/weekStrip'
import { activeFocuses, canAddFocus, reviewDue } from '../src/domain/trainingFocus'
import { assessTempo, repTempo } from '../src/domain/repTempo'
import { analyzeBarPath, compareLoads, perspectiveOf, unprojectMatrix, velocityErrRel95 } from '../src/domain/barPath'
import { interiorAngle, jointFlexion, periodicRange, segmentAngle, stepTiming, uprightAngle } from '../src/domain/gaitKinematics'
import { compareProfiles, compareSections, meanBand } from '../src/domain/gaitProfile'
import { errorBandForVideo } from '../src/domain/gaitSynthetic'
import { gaitReport } from '../src/domain/gait'
import { gaitProfile, FRONTAL_PERSPECTIVE_SHARE } from '../src/domain/gaitProfile'
import { barLossLine, barPathEntry, barPathRelease, barPathSuits, compareReps, loadSetFrom } from '../src/domain/barPath'
import { runInsights } from '../src/domain/insightEngine'
import { weeklyReport } from '../src/domain/weeklyReport'
import { focusOutcome } from '../src/domain/trainingFocus'
import { getTest } from '../src/data/testCatalog'

/**
 * Teil C: unabhängige Nachrechnung der Rechenwege zu Belastung, Erholung, Lauf,
 * Training und Ernährung. Reine Fachlogik ohne Browser. Jeder Erwartungswert
 * entsteht hier aus Definition oder Quellengleichung, nie aus der App.
 * `test.fail` = belegter Mangel: der Prüffall beschreibt das richtige Verhalten.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

// ---------- Eigene Hilfsmittel ----------

/** Fester Zufall (xorshift32), bewusst anders als der in der App. */
function rng(seed: number) {
  let x = seed || 1
  return () => {
    x ^= x << 13
    x >>>= 0
    x ^= x >>> 17
    x ^= x << 5
    x >>>= 0
    return x / 4294967296
  }
}
const int = (r: () => number, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1))
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
const avg = (a: number[]) => sum(a) / a.length
const med = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y)
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2
}
const r1 = (v: number) => Math.round(v * 10) / 10
const r2 = (v: number) => Math.round(v * 100) / 100

/** Zahl erwartet (nie null gegen null) und eng verglichen. */
function near(actual: unknown, expected: number, tol = 1e-9, label = '') {
  expect(typeof actual, `${label} ist keine Zahl: ${String(actual)}`).toBe('number')
  expect(Number.isFinite(expected), `${label} Erwartung nicht endlich`).toBe(true)
  expect(Math.abs((actual as number) - expected), `${label}: App ${actual}, eigen ${expected}`).toBeLessThanOrEqual(tol)
}

/** Kalendertage ohne Zeitzone: Gregorianischer Tageszähler (Fliegel/Van Flandern). */
function jdn(day: string): number {
  const [y, m, d] = day.split('-').map(Number)
  const a = Math.floor((14 - m) / 12)
  const yy = y + 4800 - a
  const mm = m + 12 * a - 3
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045
}
function fromJdn(j: number): string {
  const a = j + 32044
  const b = Math.floor((4 * a + 3) / 146097)
  const c = a - Math.floor((146097 * b) / 4)
  const d = Math.floor((4 * c + 3) / 1461)
  const e = c - Math.floor((1461 * d) / 4)
  const m = Math.floor((5 * e + 2) / 153)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${100 * b + d - 4800 + Math.floor(m / 10)}-${p(m + 3 - 12 * Math.floor(m / 10))}-${p(e - Math.floor((153 * m + 2) / 5) + 1)}`
}
const add = (day: string, n: number) => fromJdn(jdn(day) + n)
/** 0 = Montag. */
const wd = (day: string) => jdn(day) % 7

/** Student-t-Quantil selbst: Dichte numerisch integrieren (Substitution t = tan u), dann halbieren. */
function t975(df: number): number {
  const lgamma = (z: number): number => {
    let x = z
    let acc = 0
    while (x < 8) acc -= Math.log(x++)
    return acc + (x - 0.5) * Math.log(x) - x + 0.5 * Math.log(2 * Math.PI) + 1 / (12 * x) - 1 / (360 * x ** 3)
  }
  const c = Math.exp(lgamma((df + 1) / 2) - lgamma(df / 2)) / Math.sqrt(df * Math.PI)
  const area = (q: number) => {
    const n = 2000
    const top = Math.atan(q)
    const f = (u: number) => (c * Math.pow(1 + Math.tan(u) ** 2 / df, -(df + 1) / 2)) / Math.cos(u) ** 2
    let s = f(0) + f(top)
    for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * f((top * i) / n)
    return (s * top) / n / 3
  }
  let lo = 0
  let hi = 30
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2
    if (area(m) < 0.475) lo = m
    else hi = m
  }
  return lo
}
/** t zu gebrochenen Freiheitsgraden: Lehrbuchtabelle (ganze df), linear in 1/df interpoliert. */
const tCache = new Map<number, number>()
const tAt = (df: number) => {
  const q = (n: number) => {
    if (!tCache.has(n)) tCache.set(n, Math.round(t975(n) * 1000) / 1000)
    return tCache.get(n)!
  }
  const lo = Math.floor(df)
  if (lo === df) return q(df)
  return q(lo) + ((1 / lo - 1 / df) / (1 / lo - 1 / (lo + 1))) * (q(lo + 1) - q(lo))
}
/** Eigene Schwelle «mehr als Schwankung»: t · s · √(1/m + 1/k), s aus Nachbardifferenzen. */
function ownLimit(series: number[], valueCount = 1): number {
  const n = series.length
  let q = 0
  for (let i = 1; i < n; i++) q += (series[i] - series[i - 1]) ** 2
  const sd = Math.sqrt(q / (2 * (n - 1)))
  const df = (2 * (n - 1) ** 2) / (3 * n - 4)
  return tAt(df) * sd * Math.sqrt(1 / valueCount + 1 / n)
}

function withTz<T>(tz: string, f: () => T): T {
  const old = process.env.TZ
  process.env.TZ = tz
  try {
    return f()
  } finally {
    if (old == null) delete process.env.TZ
    else process.env.TZ = old
  }
}

// ---------- Testdaten ----------

let nid = 0
const session = (durationMin: number, rpe: number | null, extra: Any = {}): Any => ({ id: `s${nid++}`, durationMin, rpe, ...extra })
const entry = (day: string, sessions: Any[] = [], extra: Any = {}): Any => ({
  day,
  sessions,
  weightKg: null,
  sleepHours: null,
  sleepQuality: null,
  energy: null,
  stress: null,
  soreness: null,
  steps: null,
  adherence: null,
  note: '',
  ...extra,
})
const loadEntry = (day: string, load: number) => entry(day, [session(load, 1)])

const act = (day: string, extra: Any = {}): Any => ({
  id: `a${nid++}`,
  day,
  hour: 8,
  sport: 'run',
  name: 'Lauf',
  distanceM: 10000,
  movingS: 3000,
  elapsedS: null,
  avgHr: null,
  maxHr: null,
  elevM: null,
  gear: null,
  calories: null,
  cadence: null,
  ...extra,
})

const result = (testSlug: string, day: string, values: Record<string, number>, extra: Any = {}): Any => ({
  id: `r${nid++}`,
  testSlug,
  performedAt: `${day}T12:00:00.000Z`,
  values,
  metrics: {},
  score: null,
  protocol: null,
  context: null,
  note: '',
  ...extra,
})

const TODAY = '2026-04-15' // Mittwoch

// =====================================================================
// Belastung
// =====================================================================
test.describe('Belastung', () => {
  test('C-01 Einheitenlast und Wochen-/Fenstersummen', () => {
    const r = rng(11)
    for (let run = 0; run < 40; run++) {
      const diary: Any[] = []
      const truth = new Map<string, number>()
      // Vollständig belegt: keine Einheit ohne RPE. Nur diese Tage zählen als Datenmenge.
      const full = new Set<string>()
      for (let back = 0; back < 100; back++) {
        if (r() < 0.3) continue
        const day = add(TODAY, -back)
        const n = int(r, 0, 3)
        let load = 0
        const ss: Any[] = []
        for (let i = 0; i < n; i++) {
          const dur = int(r, 1, 600)
          const rpe = r() < 0.1 ? null : int(r, 1, 10)
          load += rpe == null ? 0 : dur * rpe
          ss.push(session(dur, rpe))
        }
        truth.set(day, load)
        if (ss.every((x) => x.rpe != null)) full.add(day)
        diary.push(entry(day, ss, ss.length === 0 ? { restDay: true } : {}))
      }
      const s = loadSummary(diary, TODAY)
      for (const [days, min, metric] of [
        [7, 3, s.load7],
        [28, 10, s.load28],
        [90, 30, s.load90],
      ] as const) {
        const keys = [...Array(days).keys()].map((i) => add(TODAY, -i)).filter((d) => truth.has(d))
        const expected = sum(keys.map((d) => truth.get(d)!))
        const known = keys.filter((d) => full.has(d)).length
        expect(metric.sampleSize).toBe(known)
        // Zu wenig belegte Tage, oder nur Einheiten ohne RPE neben Nullen: weder Wert noch Vertrauenswert.
        if (known >= min && (expected > 0 || known === keys.length)) {
          near(metric.value, expected, 0, `load${days}`)
          near(metric.confidence, Math.round(Math.min(1, known / Math.ceil(days * 0.8)) * (known / days) * 1000) / 1000, 0.0011, 'confidence')
        } else expect([metric.value, metric.confidence]).toEqual([null, null])
      }
      near(loadSum(diary, TODAY, 7), sum([...Array(7).keys()].map((i) => truth.get(add(TODAY, -i)) ?? 0)))
      // zwölf rollende Wochen, die letzte endet heute
      expect(s.weeks).toHaveLength(12)
      s.weeks.forEach((w, k) => {
        const end = add(TODAY, -7 * (11 - k))
        expect(w.end).toBe(end)
        near(w.load, sum([...Array(7).keys()].map((i) => truth.get(add(end, -i)) ?? 0)), 0, 'Woche')
      })
    }
  })

  test('C-01 Grenzfälle: leer, eine Einheit, Schlafeintrag ohne Einheit', () => {
    const empty = loadSummary([], TODAY)
    expect(empty.load7.value).toBeNull()
    expect(empty.load7.sampleSize).toBe(0)
    expect(empty.typicalWeek).toBeNull()
    expect(empty.monotony.value).toBeNull()
    expect(empty.strain.value).toBeNull()
    expect(loadSum([], TODAY, 7)).toBe(0)
    const one = loadSummary([entry(TODAY, [session(60, 7)])], TODAY)
    expect(one.weeks[11]).toEqual({ end: TODAY, load: 420, daysWithEntry: 1, known: 1, unrated: 0 })
    expect(one.load7.value).toBeNull()
    expect(loadSum([entry(TODAY, [session(60, 7), session(30, null)])], TODAY, 7)).toBe(420)
  })

  test('C-02 Veränderung zur Vorwoche in Prozent', () => {
    const r = rng(12)
    for (let run = 0; run < 60; run++) {
      const a = [...Array(7)].map(() => int(r, 1, 900))
      const b = [...Array(7)].map(() => int(r, 1, 900))
      const s = loadSummary([...a.map((l, i) => loadEntry(add(TODAY, -i), l)), ...b.map((l, i) => loadEntry(add(TODAY, -7 - i), l))], TODAY)
      near(s.weeklyChangePct.value, r1(((sum(a) - sum(b)) / sum(b)) * 100), 1e-9, 'pct')
    }
    // eine Woche mit Lücke oder Vorwochenlast 0: kein Wert
    expect(loadSummary([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => loadEntry(add(TODAY, -i), 100)), TODAY).weeklyChangePct.value).toBeNull()
    expect(loadSummary([...Array(14).keys()].map((i) => entry(add(TODAY, -i), [])), TODAY).weeklyChangePct.value).toBeNull()
  })

  test('C-03 typische Woche und Sprung über 30 %', () => {
    const build = (thisWeek: number, prev: number[]) => {
      const diary: Any[] = []
      ;[thisWeek, ...prev].forEach((total, w) => {
        // Alle sieben Tage erfasst: unbekannte Tage zählen nicht als 0.
        for (let i = 0; i < 7; i++) diary.push(loadEntry(add(TODAY, -7 * w - i), i === 0 ? total - 6 : 1))
      })
      return loadSummary(diary, TODAY)
    }
    const r = rng(13)
    for (let run = 0; run < 80; run++) {
      const prev = [...Array(4)].map(() => int(r, 10, 600) * 4)
      const now = int(r, 10, 4000)
      const s = build(now, prev)
      const typical = sum(prev) / 4
      near(s.typicalWeek, typical, 0, 'typisch')
      const pct = ((now - typical) / typical) * 100
      const got = loadSpike(s)
      near(got.pct, Math.round(pct), 0, 'sprung pct')
      expect(got.spike).toBe(pct > 30)
    }
    expect(loadSpike(build(1300, [1000, 1000, 1000, 1000])).spike).toBe(false)
    expect(loadSpike(build(1301, [1000, 1000, 1000, 1000])).spike).toBe(true)
    // nur eine gültige Vorwoche: keine typische Woche
    const s1 = build(5000, [1000])
    expect(s1.typicalWeek).toBeNull()
    expect(loadSpike(s1)).toEqual({ spike: false, pct: null, atLeast: false })
  })

  test('C-03 Mangel: Schwelle wird gegen die gerundete typische Woche geprüft', () => {
    const diary: Any[] = []
    ;[1301, 1000, 1001].forEach((total, w) => {
      for (let i = 0; i < 7; i++) diary.push(loadEntry(add(TODAY, -7 * w - i), i === 0 ? total - 6 : 1))
    })
    // Mittel 1000,5 → 1301 liegt 30,03 % darüber, also «mehr als 30 %»
    expect((1301 / ((1000 + 1001) / 2) - 1) * 100).toBeGreaterThan(30)
    expect(loadSpike(loadSummary(diary, TODAY)).spike).toBe(true)
  })

  test('C-04 Monotonie (Mittel/Standardabweichung) und Strain nach Foster', () => {
    const r = rng(14)
    for (let run = 0; run < 100; run++) {
      const x = [...Array(7)].map(() => Math.min(int(r, 0, 800), 600))
      const s = loadSummary(x.map((l, i) => (l === 0 ? entry(add(TODAY, -i), [], { restDay: true }) : loadEntry(add(TODAY, -i), l))), TODAY)
      const m = avg(x)
      const sd = Math.sqrt(avg(x.map((v) => (v - m) ** 2)))
      // Heute ohne Einheit ist der Tag offen; das Fenster endet dann gestern.
      if (x[0] === 0 || sd < 0.05 * m) continue
      near(s.monotony.value, r2(m / sd), 1e-9, 'monotonie')
      near(s.strain.value, Math.round(sum(x) * r2(m / sd)), 0, 'strain')
    }
    expect(loadSummary([0, 1, 2, 3, 4, 5].map((i) => loadEntry(add(TODAY, -i), 100 + i * 20)), TODAY).monotony.value).toBeNull()
    expect(loadSummary([0, 1, 2, 3, 4, 5, 6].map((i) => loadEntry(add(TODAY, -i), 100)), TODAY).monotony.value).toBeNull()
  })

  test('C-05 akut/chronisch im Tagebuch (gekoppelt, voll abgedecktes Fenster)', () => {
    const r = rng(15)
    for (let run = 0; run < 80; run++) {
      const loads = [...Array(28)].map(() => int(r, 0, 600))
      const diary = loads.map((l, i) => (l ? loadEntry(add(TODAY, -i), l) : entry(add(TODAY, -i), [], { restDay: true })))
      if (sum(loads) === 0 || loads[0] === 0) continue
      near(diaryAcuteChronic(diary, TODAY), sum(loads.slice(0, 7)) / 7 / (sum(loads) / 28), 1e-12)
    }
    expect(diaryAcuteChronic([], TODAY)).toBeNull()
    expect(diaryAcuteChronic([...Array(13).keys()].map((i) => loadEntry(add(TODAY, -i), 100)), TODAY)).toBeNull()
    expect(diaryAcuteChronic([...Array(20).keys()].map((i) => entry(add(TODAY, -i))), TODAY)).toBeNull()
  })

  test('C-05 neues Tagebuch: kein Verhältnis, solange keine vier Wochen abgedeckt sind (formeln #30)', () => {
    const diary = [...Array(14).keys()].map((i) => loadEntry(add(TODAY, -i), 300))
    expect(diaryAcuteChronic(diary, TODAY)).toBeNull()
    near(diaryAcuteChronic([...Array(28).keys()].map((i) => loadEntry(add(TODAY, -i), 300)), TODAY), 1)
  })

  test('C-06 Wochengrenzen und Zeitumstellung (rollende Tage)', () => {
    for (const tz of ['Europe/Berlin', 'America/New_York', 'Pacific/Auckland']) {
      withTz(tz, () => {
        for (const day of ['2026-03-29', '2026-03-30', '2026-10-25', '2026-10-26', '2026-01-01', '2028-02-29']) {
          for (let d = -10; d <= 10; d++) expect(shiftDay(day, d)).toBe(add(day, d))
          const s = loadSummary([...Array(9).keys()].map((i) => loadEntry(add(day, -i), 100)), day)
          near(s.weeks[11].load, 700)
          near(s.weeks[10].load, 200)
        }
      })
    }
    expect(localDay(new Date('2026-03-28T23:30:00Z'), 'Europe/Berlin')).toBe('2026-03-29')
    expect(localDay(new Date('2026-12-31T23:30:00Z'), 'Europe/Berlin')).toBe('2027-01-01')
    expect(localDay(new Date('2026-06-01T02:00:00Z'), 'America/New_York')).toBe('2026-05-31')
  })
})

// =====================================================================
// Erholung
// =====================================================================
test.describe('Erholung', () => {
  const keys = ['sleepQuality', 'fatigue', 'stress', 'soreness', 'motivation'] as const
  const inverted = new Set(['fatigue', 'stress', 'soreness'])

  test('C-07 Bereitschaftswert und Einstufung je Angabe', () => {
    const r = rng(21)
    for (let run = 0; run < 400; run++) {
      const x: Any = { sleepMinutes: r() < 0.2 ? null : int(r, 0, 1080) }
      for (const k of keys) x[k] = r() < 0.2 ? null : int(r, 1, 10)
      const parts: { k: string; n: number }[] = []
      for (const k of keys) if (x[k] != null) parts.push({ k, n: inverted.has(k) ? (10 - x[k]) / 9 : (x[k] - 1) / 9 })
      if (x.sleepMinutes != null) parts.push({ k: 'sleepMinutes', n: x.sleepMinutes >= 480 ? 1 : x.sleepMinutes / 480 })
      const got = readinessScore(x)
      expect(got.answered).toBe(parts.length)
      expect(got.total).toBe(6)
      if (!parts.length) {
        expect(got.score).toBeNull()
        continue
      }
      near(got.score, Math.round(avg(parts.map((p) => p.n)) * 100), 0, 'score')
      for (const p of readinessParts(x)) {
        const own = parts.find((q) => q.k === p.key)!
        near(p.normalised, own.n, 1e-12)
        const lean =
          p.key === 'sleepMinutes' ? (x.sleepMinutes >= 420 ? 'favourable' : x.sleepMinutes < 360 ? 'unfavourable' : 'middle') : own.n >= 2 / 3 - 1e-12 ? 'favourable' : own.n < 1 / 3 - 1e-12 ? 'unfavourable' : 'middle'
        expect(p.lean, `${p.key}=${p.value}`).toBe(lean)
      }
    }
    expect(readinessScore(null)).toEqual({ score: null, answered: 0, total: 6 })
    expect(readinessParts(null)).toEqual([])
    expect(readinessScore({ sleepMinutes: 0 } as Any).score).toBe(0)
    expect(readinessScore({ sleepMinutes: NaN, stress: Infinity } as Any).score).toBeNull()
  })

  test('C-08 Schlafdauer lesen und schreiben', () => {
    for (let h = 0; h <= 18; h++)
      for (let m = 0; m < 60; m += 7) {
        const text = `${h}:${m < 10 ? '0' : ''}${m}`
        expect(parseSleepDuration(text)).toBe(60 * h + m)
        expect(formatSleepDuration(60 * h + m)).toBe(text)
      }
    expect(parseSleepDuration('7,5')).toBe(450)
    expect(parseSleepDuration('7.25')).toBe(435)
    expect(parseSleepDuration('0')).toBe(0)
    for (const bad of ['', '-1', '7:60', 'abc', 'Infinity']) expect(parseSleepDuration(bad), bad).toBeNull()
    expect(formatSleepDuration(null)).toBe('')
  })

  test('C-09 Median, MAD × 1,4826 und Bandbreite gegen die eigene Grundlinie', () => {
    const r = rng(22)
    for (let run = 0; run < 150; run++) {
      const xs = [...Array(int(r, 1, 30))].map(() => int(r, 0, 100) / 4)
      near(ctxMedian(xs), med(xs), 1e-12)
      near(robustScale(xs), 1.4826 * med(xs.map((v) => Math.abs(v - med(xs)))), 1e-12)
    }
    expect(ctxMedian([])).toBeNull()
    expect(robustScale([])).toBeNull()
    for (let run = 0; run < 150; run++) {
      const n = int(r, 7, 28)
      const base = [...Array(n)].map(() => int(r, 8, 40) / 4)
      const cur = int(r, 4, 44) / 4
      const diary = [entry(TODAY, [], { sleepHours: cur }), ...base.map((v, i) => entry(add(TODAY, -1 - i), [], { sleepHours: v }))]
      const c = readinessContext(diary, [], TODAY).components.find((k) => k.key === 'sleepHours')!
      const m = med(base)
      const scale = Math.max(1.4826 * med(base.map((v) => Math.abs(v - m))), 0.25)
      const z = (cur - m) / scale
      expect(c.baselinePoints).toBe(n)
      near(c.baselineMedian, r2(m), 1e-9, 'median')
      near(c.baselineScale, r2(scale), 1e-9, 'skala')
      near(c.z, r1(z), 1e-9, 'z')
      expect(c.status).toBe(z < -1 ? 'below' : z > 1 ? 'above' : 'within')
      expect(c.marker).toBe(z < -1)
    }
    const six = [...Array(7).keys()].map((i) => entry(add(TODAY, -i), [], { sleepHours: 7 }))
    expect(readinessContext(six, [], TODAY).components[0].status).toBe('insufficient')
    const none = readinessContext([], [], TODAY)
    expect(none.assessed).toBe(0)
    expect(none.metric.value).toBeNull()
  })

  test('C-10 Wochenlast gegen gleitende Wochensummen, Beobachtungen und Tage ausserhalb', () => {
    const r = rng(23)
    const loads = [...Array(41)].map(() => int(r, 1, 600))
    const diary = loads.map((l, i) => loadEntry(add(TODAY, -i), l))
    const week = (end: number) => sum(loads.slice(end, end + 7))
    const base = [...Array(28).keys()].map((k) => week(7 + k))
    const c = readinessContext(diary, [], TODAY).components.find((k) => k.key === 'load7')!
    const m = med(base)
    near(c.current, week(0), 0)
    near(c.baselineMedian, r2(m), 1e-9)
    near(c.z, r1((week(0) - m) / Math.max(1.4826 * med(base.map((v) => Math.abs(v - m))), 30)), 1e-9)
    expect(c.marker).toBe(false) // Last hat keine «bedenkliche» Richtung
    // HRV: je Tag die späteste Beobachtung
    const obs: Any[] = [...Array(10).keys()].map((i) => ({ key: 'hrv_rmssd_ms', observedAt: `${add(TODAY, -1 - i)}T06:00:00.000Z`, value: 50 }))
    obs.push({ key: 'hrv_rmssd_ms', observedAt: `${TODAY}T05:00:00.000Z`, value: 10 }, { key: 'hrv_rmssd_ms', observedAt: `${TODAY}T07:00:00.000Z`, value: 45 })
    const h = readinessContext([], obs, TODAY).components.find((k) => k.key === 'hrv')!
    near(h.current, 45, 0)
    near(h.z, -2.5, 1e-9) // (45 − 50) / Mindestbreite 2
    expect(h.scaleFloored).toBe(true)
    expect(daysOutside([], obs, 'hrv', TODAY)).toEqual({ outside: 1, withValue: 4 })
    expect(daysOutside([], obs, 'load7', TODAY)).toEqual({ outside: 0, withValue: 0 })
  })

  test('C-10 Mangel: Messung am Morgen zählt östlich von Greenwich zum Vortag', () => {
    test.fail(true, 'Mangel M-C03: Tag der Beobachtung aus dem UTC-Text statt Ortstag')
    withTz('Pacific/Auckland', () => {
      const observedAt = '2026-04-14T19:00:00.000Z' // 15. April, 07:00 Ortszeit
      expect(localDay(new Date(observedAt))).toBe('2026-04-15')
      const c = readinessContext([], [{ key: 'hrv_rmssd_ms', observedAt, value: 50 } as Any], '2026-04-15').components.find((k) => k.key === 'hrv')!
      expect(c.currentDay).toBe('2026-04-15')
    })
  })

  const asOf = new Date(2026, 3, 15, 12)

  test('C-11 Check-in: jüngste 3 Tage gegen 28 Tage davor', () => {
    const r = rng(24)
    let flagged = 0
    for (let run = 0; run < 300; run++) {
      const list: Any[] = []
      for (let age = 0; age < 34; age++) if (r() < 0.8) list.push({ day: add(TODAY, -age), energy: int(r, 1, 5), soreness: int(r, 1, 5), stress: int(r, 1, 5) })
      const got = baselineDeviations(list, asOf)
      for (const f of ['energy', 'soreness', 'stress']) {
        const age = (c: Any) => jdn(TODAY) - jdn(c.day)
        const recent = list.filter((c) => age(c) <= 2).map((c) => c[f])
        const base = list.filter((c) => age(c) >= 3 && age(c) <= 30).map((c) => c[f])
        const g = got.find((d) => d.field === f)
        if (recent.length < 2 || base.length < 7) {
          expect(g).toBeUndefined()
          continue
        }
        const delta = avg(recent) - avg(base)
        if (Math.abs(Math.abs(delta) - 1) < 0.06) continue // Grenzbereich: eigener Fall unten
        const worse = f === 'energy' ? delta <= -1 : delta >= 1
        expect(Boolean(g), `${f} delta ${delta}`).toBe(worse)
        if (g) {
          flagged++
          near(g.delta, r1(delta), 1e-9)
          near(g.recent, r1(avg(recent)), 1e-9)
          near(g.baseline, r1(avg(base)), 1e-9)
        }
      }
    }
    expect(flagged).toBeGreaterThan(20)
    expect(baselineDeviations([], asOf)).toEqual([])
  })

  test('C-11 Mangel: Abstand wird vor dem Vergleich mit 1 Punkt gerundet', () => {
    test.fail(true, 'Mangel M-C04: 0,96 Punkte zählen als «ab 1 Punkt»')
    const list: Any[] = [0, 1].map((a) => ({ day: add(TODAY, -a), energy: null, soreness: null, stress: 4 }))
    for (let a = 3; a < 31; a++) list.push({ day: add(TODAY, -a), energy: null, soreness: null, stress: a === 3 ? 4 : 3 })
    expect(4 - (27 * 3 + 4) / 28).toBeCloseTo(0.964, 3)
    expect(baselineDeviations(list, asOf)).toHaveLength(0)
  })

  test('C-12 Team-Check-in: Wochenbeginn Montag, Tage der Woche, Reihenfolge', () => {
    for (let i = 0; i < 400; i++) {
      const day = add('2026-01-01', i)
      const [y, m, d] = day.split('-').map(Number)
      expect(weekStartOf(new Date(y, m - 1, d, 12))).toBe(add(day, -wd(day)))
    }
    const mk = (now: number) => {
      const l: Any[] = []
      for (let a = 3; a < 20; a++) l.push({ day: add(TODAY, -a), energy: null, soreness: null, stress: 2 })
      l.reverse()
      for (let a = 2; a >= 0; a--) l.push({ day: add(TODAY, -a), energy: null, soreness: null, stress: now })
      return l
    }
    const t = teamCheckins([{ id: '1', name: 'A', checkins: mk(3) }, { id: '2', name: 'B', checkins: mk(5) }, { id: '3', name: 'C', checkins: [] }], asOf)
    expect(t.total).toBe(3)
    expect(t.withCheckin).toBe(2)
    expect(t.rows[0].daysThisWeek).toBe(3) // Mo 13. bis Mi 15.
    expect(t.flagged.map((x) => x.name)).toEqual(['B', 'A'])
  })
})

// =====================================================================
// HRV, Live-Puls, Zyklus, Durability
// =====================================================================
test.describe('Puls und Messung', () => {
  const beats = (rr: number[], start = 30_000) => {
    let at = start
    return rr.map((x) => ({ at: (at += x), rr: x }))
  }
  const ownRmssd = (rr: number[]) => Math.sqrt(avg(rr.slice(1).map((v, i) => (v - rr[i]) ** 2)))

  test('C-13 Bluetooth-Paket: Puls und RR in 1/1024 s', () => {
    const r = rng(31)
    for (let run = 0; run < 100; run++) {
      const wide = r() < 0.5
      const energy = r() < 0.5
      const hr = int(r, 30, wide ? 400 : 255)
      const units = [...Array(int(r, 0, 4))].map(() => int(r, 100, 3000))
      const b = [(wide ? 1 : 0) | (energy ? 8 : 0) | 16, hr & 255]
      if (wide) b.push(hr >> 8)
      if (energy) b.push(1, 2)
      for (const u of units) b.push(u & 255, u >> 8)
      const m = parseHeartRateMeasurement(new DataView(new Uint8Array(b).buffer))
      expect(m.hr).toBe(hr)
      expect(m.rr).toEqual(units.map((u) => Math.round(u * 0.9765625)))
      expect(parseHeartRate(b)).toBe(hr >= 30 && hr <= 230 ? hr : null)
    }
    expect(parseHeartRate([0])).toBeNull()
    expect(parseHeartRate([1, 60])).toBeNull()
  })

  test('C-14 RMSSD, Mittelpuls, Einschwingen und Artefaktanteil', () => {
    const r = rng(32)
    for (let run = 0; run < 60; run++) {
      const rr = [...Array(int(r, 80, 200))].map(() => int(r, 920, 1080))
      const h = analyzeHrv(beats(rr))
      near(rmssd(rr), ownRmssd(rr), 1e-9)
      near(h.rmssd.value, r1(ownRmssd(rr)), 1e-9, 'rmssd')
      near(h.meanHr, Math.round(60000 / avg(rr)), 0)
      near(h.analysisSeconds, Math.round(sum(rr) / 1000), 0)
      expect(h.rejected).toBeNull()
      expect(h.artifactPct).toBe(0)
    }
    // Schläge vor 30 s zählen nicht
    const early = beats(Array(20).fill(1500), 0).filter((b) => b.at < 30_000)
    expect(analyzeHrv([...early, ...beats(Array(70).fill(1000))]).beats).toBe(70)
    expect(rmssd([800])).toBeNull()
    expect(analyzeHrv([]).rmssd.value).toBeNull()
    expect(analyzeHrv([]).meanHr).toBeNull()
  })

  test('C-15 Artefaktregel: Bereich 300–2000 ms, Sprung > 20 %, Grenze 5 %', () => {
    expect(validBeats([299, 300, 360, 361, 2001, 360])).toEqual([false, true, true, true, false, true])
    expect(validBeats([1000, 1200, 1441, 1200])).toEqual([true, true, false, true])
    // ein Ausreisser bricht beide Nachbardifferenzen
    near(rmssd([800, 810, 1500, 820, 830], validBeats([800, 810, 1500, 820, 830])), 10, 1e-9)
    const with_ = (bad: number, n: number) => {
      const rr = Array(n).fill(1000)
      for (let i = 0; i < bad; i++) rr[10 + 3 * i] = 1500
      return analyzeHrv(beats(rr))
    }
    expect(with_(5, 100).rejected).toBeNull() // genau 5 %
    expect(with_(6, 100).rejected).toBe('too_many_artifacts')
    expect(analyzeHrv(beats(Array(59).fill(1000))).rejected).toBe('too_short')
    expect(analyzeHrv(beats(Array(60).fill(1000))).rejected).toBeNull()
  })

  test('C-15 Mangel: 59,6 s und 5,03 % Artefakte gelten als auswertbar (Rundung vor der Grenze)', () => {
    test.fail(true, 'Mangel M-C05: Grenzen 60 s / 5 % gegen gerundete Werte geprüft')
    const short = analyzeHrv(beats(Array(64).fill(931.25))) // 59,6 s
    const rr = Array(199).fill(1000)
    for (let i = 0; i < 10; i++) rr[10 + 3 * i] = 1500 // 10/199 = 5,025 %
    expect([short.rejected, analyzeHrv(beats(rr)).rejected]).toEqual(['too_short', 'too_many_artifacts'])
  })

  test('C-14 abweichend (bekannt, formeln #36): erster Ausreisser verwirft alles', () => {
    const rr = [500, ...[...Array(90)].map((_, i) => (i % 2 ? 1020 : 980))]
    const h = analyzeHrv(beats(rr))
    expect(h.valid).toBe(90)
    near(h.rmssd.value, 40, 0.1)
  })

  test('C-14 abweichend (bekannt, formeln #36): Ruhepuls trotz abgelehnter Messung', () => {
    test.fail(true, 'Mangel M-C07: meanHr bei Ablehnung')
    const h = analyzeHrv(beats([500, ...Array(90).fill(1000)]))
    expect(h.rejected).not.toBeNull()
    expect(h.meanHr).toBeNull()
  })

  test('C-16 Live-Puls: Zielzone in % vom Maximalpuls und Zusammenfassung', () => {
    for (let bpm = 30; bpm <= 230; bpm += 3) {
      const pct = (bpm * 100) / 190
      expect(zoneStatus(bpm, 190, { min: 60, max: 70 })).toBe(pct < 60 ? 'below' : pct > 70 ? 'above' : 'in')
    }
    expect(zoneStatus(120, null, { min: 60, max: 70 })).toBeNull()
    expect(zoneStatus(120, 0, { min: 60, max: 70 })).toBeNull()
    expect(summarizeHr([100, 101, 103, 0, NaN, 400])).toEqual({ avg: 101, max: 103, samples: 3 })
    expect(summarizeHr([100, 101])).toBeNull()
  })

  test('C-17 Zyklusstabilität: Weg, Richtungswechsel, Effizienz', () => {
    const run = (xs: number[]) => xs.slice(1).reduce((a, x) => addStability(a, x), openStability(xs[0]))
    const r = rng(33)
    for (let k = 0; k < 100; k++) {
      const xs = [...Array(30)].map(() => int(r, 0, 80))
      const acc = run(xs)
      near(acc.path, sum(xs.slice(1).map((x, i) => Math.abs(x - xs[i]))), 1e-9)
      let anchor = xs[0]
      let dir = 0
      let rev = 0
      for (const x of xs.slice(1))
        if (Math.abs(x - anchor) >= 6) {
          const d = Math.sign(x - anchor)
          if (dir && d !== dir) rev++
          dir = d
          anchor = x
        }
      expect(acc.reversals).toBe(rev)
      const range = Math.max(...xs) - Math.min(...xs)
      expect(isUnstableCycle(acc, range, 50)).toBe(range < 100 && (2 * range) / acc.path < 0.8 && rev >= 2)
    }
    expect(isUnstableCycle(run([0, 60, 0]), 60, 40)).toBe(false)
    expect(isUnstableCycle(run([0, 60, 0, 60, 0]), 60, 40)).toBe(true)
    expect(isUnstableCycle(run([0, 60, 0, 60, 0]), 60, 30)).toBe(false)
    const jump = addStability(openStability(0, 0, 10), 1, 1, 23)
    expect(jump.sourceJump).toBe(13)
    expect(isUnstableCycle(jump, 60, 40)).toBe(true)
    expect(isUnstableCycle(null, 60, 40)).toBe(false)
  })

  test('C-18 Durability: Erhalt = ermüdet/frisch je Testart', () => {
    const r = rng(34)
    for (let k = 0; k < 40; k++) {
      const a = int(r, 10, 60)
      const b = int(r, 1, 60)
      const pts = durabilityPoints([
        result('fatigue_circuit_4x30s', TODAY, { repsSet1: a, repsSet4: b }),
        result('repeated_sprint_bike', TODAY, { peakPowerW: 10 * a, lastSprintPowerW: 10 * b }),
        result('special_judo_fitness_test', TODAY, { throwsA: a, throwsC: b }),
        result('hyrox_simulation', TODAY, { run1Seconds: 250 + a, run2Seconds: 260 + a, run7Seconds: 300 + b, run8Seconds: 310 + b }),
        result('combat_rounds', TODAY, { round1Actions: a, round2Actions: 7, round3Actions: b }),
      ].map((x) => ({ ...x, score: 1 })))
      const get = (s: string) => pts.find((p) => p.source === s)?.retentionPct
      near(get('fatigue_circuit_4x30s'), r1((b / a) * 100), 1e-9)
      near(get('repeated_sprint_bike'), r1((b / a) * 100), 1e-9)
      near(get('special_judo_fitness_test'), r1((b / 30 / (a / 15)) * 100), 1e-9)
      near(get('hyrox_simulation'), r1(((255 + a) / (305 + b)) * 100), 1e-9)
      near(get('combat_rounds'), r1((b / a) * 100), 1e-9)
    }
    // Brick: frische 5-km-Pace höchstens 56 Tage davor
    const brick = result('brick_bike_run', TODAY, { runDistanceM: 5000 }, { metrics: { avg_pace_s_per_km: 300 }, score: 1 })
    const at = (n: number) => durabilityPoints([result('run_5k', add(TODAY, -n), { durationSeconds: 1350 }, { score: 1 }), brick]).find((p) => p.source === 'brick_bike_run')
    near(at(56)?.retentionPct, 90, 1e-9)
    expect(at(57)).toBeUndefined()
    expect(durabilityPoints([result('fatigue_circuit_4x30s', TODAY, { repsSet1: 0, repsSet4: 3 })])).toEqual([])
  })

  test('C-19 Durability-Urteil: Median der früheren Werte, Schwelle aus eigener Streuung, mind. 3 Punkte', () => {
    const r = rng(35)
    const seen = new Set<string>()
    for (let k = 0; k < 60; k++) {
      const n = int(r, 4, 9)
      const base = [...Array(n)].map(() => int(r, 780, 860) / 10)
      const shift = int(r, -200, 200) / 10
      const recent = [r1(82 + shift), r1(82 + shift + int(r, -20, 20) / 10)]
      const pts = [...base, ...recent].map((v, i) => ({ source: 'combat_rounds', resultId: `p${i}`, day: add(TODAY, i), retentionPct: v, fresh: 1, fatigued: 1, unit: 'x', stepPp: 3 }) as DurabilityPoint)
      const got = durabilitySeries(pts, 'combat_rounds')
      const limit = Math.max(3, ownLimit(base))
      near(got.baselineMedian, med(base), 1e-9)
      near(got.detectablePp, limit, 0.051, 'Schwelle')
      const d = recent.map((v) => v - med(base))
      if (d.some((x) => Math.abs(Math.abs(x) - limit) < 0.01)) continue
      const want = d.every((x) => x > limit) ? 'improved' : d.every((x) => x < -limit) ? 'worsened' : 'within_noise'
      seen.add(want)
      expect(got.verdict).toBe(want)
    }
    expect(seen.size).toBe(3)
    expect(durabilitySeries([], 'combat_rounds').verdict).toBe('unknown')
    expect(durabilitySeries([], 'combat_rounds').latest.value).toBeNull()
  })
})

// =====================================================================
// Lauf
// =====================================================================
test.describe('Lauf', () => {
  const R = 6_371_000
  const DEG_M = (R * Math.PI) / 180 // Meter je Grad auf dem Grosskreis

  test('C-20 Distanz auf der Kugel (Vektorwinkel gegen Haversine)', () => {
    const r = rng(41)
    const vec = (p: Any) => {
      const a = (p.lat * Math.PI) / 180
      const o = (p.lon * Math.PI) / 180
      return [Math.cos(a) * Math.cos(o), Math.cos(a) * Math.sin(o), Math.sin(a)]
    }
    for (let k = 0; k < 300; k++) {
      const a = { lat: r() * 160 - 80, lon: r() * 360 - 180 }
      const s = k % 2 ? 0.001 : 20
      const b = { lat: a.lat + (r() - 0.5) * s, lon: a.lon + (r() - 0.5) * s }
      const u = vec(a)
      const v = vec(b)
      const cross = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])
      const want = R * Math.atan2(cross, u[0] * v[0] + u[1] * v[1] + u[2] * v[2])
      near(haversineM(a, b), want, 1e-4 + want * 1e-9)
    }
    near(haversineM({ lat: 0, lon: 0 }, { lat: 0, lon: 0 }), 0)
    near(haversineM({ lat: 0, lon: 179.999 }, { lat: 0, lon: -179.999 }), 0.002 * DEG_M, 1e-4)
  })

  test('C-21 Punktannahme, Intervall-Splits, Pausen und Runden', () => {
    const pt = (t: number, m: number, acc = 5) => ({ t, lat: m / DEG_M, lon: 0, accuracyM: acc })
    expect(acceptPoint(null, pt(0, 0, 30))).toBe(true)
    expect(acceptPoint(null, pt(0, 0, 31))).toBe(false)
    expect(acceptPoint(pt(0, 0), pt(10, 119))).toBe(true)
    expect(acceptPoint(pt(0, 0), pt(10, 121))).toBe(false)
    expect(acceptPoint(pt(10, 0), pt(10, 1))).toBe(false)
    expect(normalizeIntervals({ reps: 0, workM: 20000, restS: NaN })).toEqual({ reps: 1, workM: 10000, restS: 0 })
    // konstant 4 m/s, Punkte alle 3 s: 400 m Belastung = 100 s, 60 s Pause
    const spec = { reps: 2, workM: 400, restS: 60 }
    let s = startRun(spec)
    for (let t = 0; t <= 300; t += 3) s = advanceRun(s, pt(t, 4 * t), spec)
    near(s.splits[0].seconds, 100, 1e-6)
    near(s.splits[0].distanceM, 400, 0)
    expect(s.phase).toBe('done')
    // zweite Belastung beginnt bei 160 s; Start an der Strecke des Pausenendes (nächster Punkt)
    near(s.splits[1].seconds, 100, 3)
    near(s.distanceM, 4 * s.last!.t, 1e-3)
    let f = startRun(null)
    for (let t = 0; t <= 50; t += 5) f = advanceRun(f, pt(t, 3 * t), null)
    f = lapRun(f, 50)
    near(f.splits[0].distanceM, 150, 1e-4)
    near(f.splits[0].seconds, 50, 0)
    const h = finishSegmentByHand(startRun(spec), 90, spec)
    expect(h.splits[0]).toMatchObject({ seconds: 90, distanceM: 400 })
    expect(h.phase).toBe('rest')
    expect(tickRun(h, 149, spec).phase).toBe('rest')
    expect(tickRun(h, 150, spec).phase).toBe('work')
  })

  test('C-22 Tempo je Kilometer und Anzeige', () => {
    const r = rng(42)
    for (let k = 0; k < 200; k++) {
      const m = int(r, 50, 50000)
      const s = int(r, 10, 20000)
      const pace = s / (m / 1000)
      near(paceSPerKm(m, s), pace, 1e-9)
      const whole = Math.round(pace)
      expect(formatPace(pace)).toBe(`${(whole - (whole % 60)) / 60}:${String(100 + (whole % 60)).slice(1)}`)
    }
    expect(paceSPerKm(49, 100)).toBeNull()
    expect(paceSPerKm(100, 9)).toBeNull()
    expect(formatPace(359.6)).toBe('6:00')
    expect(formatPace(null)).toBe('–:––')
    expect(formatPace(Infinity)).toBe('–:––')
  })

  test('C-23 Riegel t2 = t1·(d2/d1)^k mit Gruppenexponenten', () => {
    const k = { men: 1.07732, women: 1.08283, men_over_40: 1.05352, unknown: 1.06 }
    expect(riegelGroup('female', 55)).toBe('women')
    expect(riegelGroup('male', 39)).toBe('men')
    expect(riegelGroup('male', 40)).toBe('men_over_40')
    expect(riegelGroup('male', null)).toBe('men')
    expect(riegelGroup(null, 30)).toBe('unknown')
    for (const [g, e] of Object.entries(k)) {
      near(riegelExponent(g as Any), e, 0)
      for (const d2 of [1500, 5000, 10000, 21097.5, 42195]) near(riegelTime(2400, 10000, d2, riegelExponent(g as Any)), Math.round(2400 * Math.exp(e * Math.log(d2 / 10000))), 0)
    }
    near(riegelTime(2400, 10000, 42195, k.men), 11319, 0) // Rechenprobe formeln #16
  })

  // Daniels & Gilbert (1979), Konstanten wie in docs/forschung/formeln #15
  const vdot = (d: number, min: number) => {
    const v = d / min
    const o2 = 0.000104 * v ** 2 + 0.182258 * v - 4.6
    return o2 / (0.2989558 / Math.exp(0.1932605 * min) + 0.1894393 / Math.exp(0.012778 * min) + 0.8)
  }
  const timeFor = (val: number, d: number) => {
    let fast = d / 800
    let slow = d / 50
    for (let i = 0; i < 80; i++) {
      const m = (fast + slow) / 2
      if (vdot(d, m) > val) fast = m
      else slow = m
    }
    return slow * 60
  }

  test('C-24 VDOT, Zeit zum VDOT und Tempo zum VO2-Anteil', () => {
    for (const d of [3000, 5000, 10000, 21097.5, 42195])
      for (let pace = 180; pace <= 450; pace += 15) {
        const min = (pace * d) / 1000 / 60
        near(rm.vdotOf(d, min), vdot(d, min), 1e-9)
        near(rm.timeForVdot(vdot(d, min), d), min * 60, 1)
      }
    near(rm.vdotOf(5000, 20), 49.81, 0.005)
    for (const val of [30, 45, 60, 75])
      for (const f of [0.62, 0.7, 0.85, 1]) {
        const pace = rm.paceAtVo2Fraction(val, f)
        const v = 60000 / pace
        near(0.000104 * v * v + 0.182258 * v - 4.6, val * f, 1e-8)
      }
  })

  test('C-25 aktueller VDOT, Prognosen und Spanne', () => {
    const acts = [
      act(add(TODAY, -149), { distanceM: 5000, movingS: 1200 }),
      act(add(TODAY, -366), { distanceM: 5000, movingS: 1000 }), // älter als ein Jahr
      act(add(TODAY, -10), { distanceM: 2999, movingS: 500 }), // zu kurz
      act(add(TODAY, -5), { distanceM: 5000, movingS: 900, sport: 'trail' }),
      act(add(TODAY, -20), { distanceM: 10000, movingS: null, elapsedS: 2500 }),
    ]
    const best = Math.max(vdot(5000, 20), vdot(10000, 2500 / 60))
    near(rm.currentVdot(acts, TODAY)?.vdot, best, 1e-9)
    const p = rm.predictions(acts, TODAY)!
    const base = acts[4] // längstes «Rennen»
    expect(p.baseRaceId).toBe(base.id)
    for (const x of p.list) {
      near(x.vdotTime, timeFor(best, x.distanceM), 1)
      const rt = Math.round(2500 * (x.distanceM / 10000) ** 1.06)
      near(x.riegelTime, rt, 0)
      near(x.low, Math.min(rt, x.vdotTime), 0)
      near(x.high, Math.max(rt, x.vdotTime), 0)
      expect(rm.raceOutlook(x.low - 1, x)).toBe('ambitious')
      expect(rm.raceOutlook(x.low, x)).toBe('realistic')
      expect(rm.raceOutlook(x.high + 1, x)).toBe('safe')
    }
    const easy = rm.computeRunMetrics(acts)!.easyPace!
    for (const [pace, f] of [[easy.fast, 0.7], [easy.slow, 0.62]]) {
      const v = 60000 / pace
      near(0.000104 * v * v + 0.182258 * v - 4.6, best * f, 0.1, 'lockeres Tempo') // auf ganze Sekunden gerundet
    }
    expect(rm.currentVdot([], TODAY)).toBeNull()
    expect(rm.predictions([], TODAY)).toBeNull()
  })

  test('C-25 Mangel: Riegel-Ende der Spanne stammt aus einem anderen, bis zu 365 Tage alten Lauf', () => {
    test.fail(true, 'Mangel M-C14: angezeigt wird nur der «stärkste Lauf», gerechnet wird mit zwei Läufen')
    const recent = act(add(TODAY, -10), { distanceM: 5000, movingS: 1200 })
    const old = act(add(TODAY, -200), { distanceM: 10000, movingS: 2550 })
    const p = rm.predictions([recent, old], TODAY)!
    expect(p.vdot.activityId).toBe(recent.id)
    near(p.list.find((x) => x.key === '10k')!.riegelTime, Math.round(1200 * 2 ** 1.06), 0) // App: 2550 (Lauf von vor 200 Tagen)
  })

  test('C-26 Maximalpuls, Schwellenpuls, Zonen', () => {
    expect(rm.maxHeartRate([200, 195, 193, 220].map((m) => act(TODAY, { maxHr: m })))).toBe(195)
    expect(rm.maxHeartRate([act(TODAY, { maxHr: 200 })])).toBeNull()
    const short = act(TODAY, { distanceM: 10000, movingS: 2400, avgHr: 172 })
    near(rm.thresholdHr([short])?.hr, Math.round(172 * 0.98), 0)
    near(rm.thresholdHr([short, act(TODAY, { distanceM: 16000, movingS: 3700, avgHr: 171 })])?.hr, 171, 0)
    expect(rm.thresholdHr([act(TODAY, { distanceM: 9000, avgHr: 170 })])).toBeNull()
    for (let thr = 120; thr <= 200; thr++) {
      const b = rm.zoneBounds(thr)
      expect(b).toEqual([85, 90, 95, 100].map((p) => Math.round((thr * p) / 100)))
      expect(rm.zoneOf(b[0] - 1, b)).toBe(1)
      b.forEach((x, i) => expect(rm.zoneOf(x, b)).toBe(i + 2))
    }
  })

  const loadOf = (hours: number, hr: number | null, f: number, rest = 50, thr: number | null = 170) =>
    hr != null && thr != null ? 100 * hours * (Math.max(0, hr - rest) / (thr - rest)) ** 2 : 100 * hours * f * f

  test('C-27 Trainingslast aus Puls oder Sportfaktor', () => {
    const factor: Record<string, number> = { strength: 0.55, bike: 0.65, hike: 0.6, run: 0.75, trail: 0.8, swim: 0.6, other: 0.6 }
    for (const [sport, f] of Object.entries(factor))
      for (const s of [0, 600, 3600, 7200])
        for (const hr of [null, 40, 50, 120, 170, 190]) {
          const got = rm.activityLoad(act(TODAY, { sport, movingS: s, avgHr: hr }), { restHr: 50, thresholdHr: 170 })
          near(got.load, loadOf(s / 3600, hr, f), 1e-9)
          expect(got.estimated).toBe(hr == null)
        }
    near(rm.activityLoad(act(TODAY, { movingS: 3600, avgHr: 150 }), { restHr: 170, thresholdHr: 170 }).load, 56.25, 1e-9)
    near(rm.activityLoad(act(TODAY, { movingS: null, elapsedS: null }), { restHr: 50, thresholdHr: null }).load, 0, 0)
  })

  const mkRuns = (seed: number, days: number) => {
    const r = rng(seed)
    const acts: Any[] = [act(add(TODAY, -(days - 1)), { movingS: 3600 })]
    const load = new Array(days).fill(0)
    load[0] = 100 * 0.75 ** 2
    for (let i = 1; i < days; i++)
      if (r() < 0.6 || i === days - 1) {
        const s = int(r, 600, 7200)
        load[i] = loadOf(s / 3600, null, 0.75)
        acts.push(act(add(TODAY, -(days - 1 - i)), { movingS: s }))
      }
    return { acts, load: load as number[] }
  }

  test('C-28 Fitness, Ermüdung, Form, Rampe, Verhältnis und Monotonie (Läufe)', () => {
    for (const days of [1, 6, 7, 20, 34, 35, 80, 200]) {
      const { acts, load } = mkRuns(100 + days, days)
      const s = rm.dailySeries(acts, { restHr: 50, thresholdHr: null }, TODAY)!
      expect(s.days).toHaveLength(days)
      const init = avg(load.slice(0, Math.min(28, days)))
      // geschlossene Form des exponentiellen Mittels
      const ewma = (i: number, n: number) => {
        let v = init * (1 - 1 / n) ** (i + 1)
        for (let j = 0; j <= i; j++) v += (load[j] / n) * (1 - 1 / n) ** (i - j)
        return v
      }
      for (let i = 0; i < days; i += Math.max(1, Math.floor(days / 7))) {
        near(s.fitness[i], ewma(i, 42), 1e-8)
        near(s.fatigue[i], ewma(i, 7), 1e-8)
        near(s.form[i], ewma(i, 42) - ewma(i, 7), 1e-8)
      }
      if (days > 7) near(rm.ramp(s), ewma(days - 1, 42) - ewma(days - 8, 42), 1e-8)
      else expect(rm.ramp(s)).toBeNull()
      const last7 = load.slice(-7)
      if (days >= 35) near(rm.acuteChronic(s), sum(last7) / (sum(load.slice(-35, -7)) / 4), 1e-9)
      else expect(rm.acuteChronic(s)).toBeNull()
      if (days >= 7) near(rm.monotony(s), avg(last7) / Math.sqrt(avg(last7.map((x) => (x - avg(last7)) ** 2))), 1e-9)
      else expect(rm.monotony(s)).toBeNull()
    }
    expect(rm.dailySeries([], { restHr: 50, thresholdHr: null }, TODAY)).toBeNull()
    for (const [v, w] of [
      [-25.1, 'very_loaded'],
      [-25, 'building'],
      [-10, 'building'],
      [-9.9, 'balanced'],
      [5, 'balanced'],
      [5.1, 'fresh'],
      [15, 'fresh'],
      [15.1, 'very_fresh'],
    ] as const)
      expect(rm.formWord(v)).toBe(w)
  })

  test('C-29 Taper-Projektion: 55 % der mittleren Last ab 14 Tagen vor dem Rennen', () => {
    const { acts, load } = mkRuns(7, 90)
    const s = rm.dailySeries(acts, { restHr: 50, thresholdHr: null }, TODAY)!
    const base = avg(load.slice(-28))
    for (const ahead of [0, 3, 14, 15, 30]) {
      const got = rm.taperProjection(s, add(TODAY, ahead))!
      expect(got.taperStart).toBe(add(TODAY, ahead - 14))
      let f = s.fitness[89]
      let t = s.fatigue[89]
      for (let i = 1; i <= ahead; i++) {
        const L = i >= ahead - 14 ? base * 0.55 : base
        f = (f * 41 + L) / 42
        t = (t * 6 + L) / 7
      }
      near(got.formOnRaceDay, f - t, 1e-8)
    }
    expect(rm.taperProjection(s, add(TODAY, -1))).toBeNull()
  })

  test('C-30 Wochenumfang (Montag–Sonntag), Sprung, Wochenziel, Serien', () => {
    expect(rm.weekStart('2026-04-19')).toBe('2026-04-13') // Sonntag
    expect(rm.weekStart('2026-04-20')).toBe('2026-04-20') // Montag
    for (let i = 0; i < 60; i++) {
      const d = add('2026-03-01', i)
      expect(rm.weekdayOf(d)).toBe(wd(d))
    }
    const r = rng(43)
    for (let run = 0; run < 30; run++) {
      const acts: Any[] = []
      const km: number[] = [] // Index 0 = laufende Woche
      const n: number[] = []
      const mon = add(TODAY, -wd(TODAY))
      for (let w = 0; w < 8; w++) {
        const count = int(r, 0, 5)
        let total = 0
        for (let i = 0; i < count; i++) {
          const m = int(r, 1000, 20000)
          total += m / 1000
          acts.push(act(add(mon, -7 * w + (w === 0 ? int(r, 0, 2) : int(r, 0, 6))), { distanceM: m, sport: r() < 0.5 ? 'run' : 'trail' }))
        }
        km.push(total)
        n.push(count)
      }
      acts.push(act(mon, { sport: 'bike', distanceM: 90000 }))
      const weeks = rm.weeklyVolume(acts, TODAY)
      expect(weeks).toHaveLength(53)
      for (let w = 0; w < 8; w++) {
        near(weeks[52 - w].km, km[w], 1e-9)
        expect(weeks[52 - w].runs).toBe(n[w])
      }
      // Vorwochen zählen nur mit eingetragenen Läufen; die direkte muss zählen (Registerprüfung Teil M).
      const known = km.slice(2, 6).filter((_, i) => n[i + 2] > 0)
      const prev = n[2] > 0 ? avg(known) : 0
      const j = rm.volumeJump(weeks)
      if (km[1] >= 30 && prev > 0 && km[1] > 1.3 * prev + 1e-9) near(j?.pct, Math.round((km[1] / prev - 1) * 100), 0)
      else expect(j).toBeNull()
      if (n.slice(1, 5).every((x) => x > 0)) near(rm.derivedWeeklyGoal(weeks), avg(km.slice(1, 5)), 1e-9)
      else expect(rm.derivedWeeklyGoal(weeks)).toBeNull()
      const c = rm.consistency(acts, TODAY)
      expect(c.hitsLastSix).toBe(n.slice(1, 7).filter((x) => x >= 3).length)
      let streak = 0
      while (streak + 1 < 8 && n[streak + 1] >= 3) streak++
      expect(c.currentStreak).toBe(streak)
      const active = new Set(acts.filter((a) => a.day <= TODAY).map((a) => a.day))
      expect(c.activeDays).toBe(active.size)
      let bestRun = 0
      for (const d of active) {
        let len = 1
        while (active.has(add(d, len))) len++
        bestRun = Math.max(bestRun, len)
      }
      expect(c.longestActiveDayStreak).toBe(bestRun)
    }
    const flat = (last: number, prev: number) => rm.volumeJump([...[prev, prev, prev, prev, last].map((km) => ({ start: TODAY, km, runs: 1, closed: true }))])
    expect(flat(39, 30)).toBeNull()
    near(flat(39.5, 30)?.pct, 32, 0)
    expect(flat(29.9, 10)).toBeNull()
    expect(rm.volumeJump([])).toBeNull()
    expect(rm.derivedWeeklyGoal([])).toBeNull()
  })

  test('C-31 Tempo bei gleichem Puls: Band, Monatsmedian, Quartalsvergleich', () => {
    const acts: Any[] = []
    const mk = (ago: number, pace: number, hr: number) => acts.push(act(add(TODAY, -ago), { distanceM: 10000, movingS: pace * 10, avgHr: hr }))
    for (const [ago, pace] of [[360, 330], [350, 340], [340, 350], [30, 310], [20, 320], [10, 322]]) mk(ago, pace, 141 + (ago % 4))
    mk(100, 300, 160) // ausserhalb des Bands
    // schneller Lauf, der als Rennen gilt und den Grenzabstand setzt
    acts.push(act(add(TODAY, -5), { distanceM: 10000, movingS: 2300, avgHr: 142 }))
    const p = rm.paceAtSameHr(acts, TODAY)!
    expect(p.runsInBand).toBe(6)
    expect(p.bandHi - p.bandLo).toBe(5)
    near(p.firstQuarter, 340, 0)
    near(p.lastQuarter, 320, 0)
    near(p.deltaSPerKm, -20, 0)
    for (const m of p.monthly) expect(m.runs).toBeGreaterThanOrEqual(3)
    expect(rm.paceAtSameHr([], TODAY)).toBeNull()
  })

  test('C-32 Intensität, Startzeiten, Bestzeiten, Summen, Schuhe', () => {
    const acts = [
      act(add(TODAY, -1), { movingS: 600, avgHr: 140, hour: 7, gear: 'S', cadence: 170, elevM: 10.4, calories: 100 }),
      act(add(TODAY, -2), { movingS: 1200, avgHr: 155, hour: 9, gear: 'S', distanceM: 5000, name: '5x1000' }),
      act(add(TODAY, -40), { movingS: 1800, avgHr: 165, hour: 7, gear: 'S', distanceM: 4950 }),
      act(add(TODAY, -365), { movingS: 1800, avgHr: 180, gear: 'S', distanceM: 7000 }),
    ]
    const i = rm.intensity(acts, TODAY, 170, 280)
    // Zonen bei 170: 145/153/162/170
    expect(i.zoneMinutes.map((x) => Math.round(x))).toEqual([10, 0, 20, 30, 0])
    near(i.easyShare, 10 / 60, 1e-9)
    const h = rm.habit(acts, TODAY)
    near(h.before9Share, 2 / 3, 1e-9)
    const t = rm.totals12m(acts, TODAY)
    near(t.runKm, r1((10000 + 5000 + 4950) / 1000), 1e-9)
    near(t.hours, 1, 1e-9)
    near(t.elevM, 10, 0)
    near(t.calories, 100, 0)
    near(t.steps, 1700, 0)
    expect(t.runs).toBe(3)
    const s = rm.shoes(acts, TODAY)[0]
    near(s.km, r1(26950 / 1000), 1e-9)
    near(s.kmLast4Weeks, 15, 1e-9)
    const rec = rm.records([act(TODAY, { distanceM: 5200, movingS: 1300 }), act(TODAY, { distanceM: 10400, movingS: 2600 }), act(TODAY, { distanceM: 21300, movingS: 5600 })], TODAY)
    near(rec.best5k?.s, Math.round((1300 * 5000) / 5200), 0)
    near(rec.best10k?.s, Math.round((2600 * 10000) / 10400), 0)
    near(rec.bestHalf?.s, 5600, 0) // innerhalb 2 %
    near(rec.longestRunKm?.km, 21.3, 1e-9)
    expect(rm.records([], TODAY).best5k).toBeNull()
  })

  test('C-33 Befunde: Schwellen und gerundete Kennzahlen', () => {
    const base = (over: Any): Any => ({
      today: TODAY,
      intensity: { easyRuns12w: [], easyAboveZ3: 0, hardSessions12w: 0, hardAtOrAboveThreshold: 0 },
      zones: [145, 153, 162, 170],
      jump: null,
      form: null,
      paceAtHr: null,
      consistency: { hitsLastSix: 2, activeDays: 10 },
      totals: { runs: 5 },
      predictions: null,
      acuteChronic: null,
      monotony: null,
      habit: { before9Share: null, mostCommon: null },
      shoes: [],
      ...over,
    })
    const easy = (n: number, above: number) => base({ intensity: { easyRuns12w: Array(n).fill({}), easyAboveZ3: above, easyMedianHr: 150.4, hardSessions12w: 0, hardAtOrAboveThreshold: 0 } })
    expect(findFinding(easy(6, 3)).kind).toBe('easy_too_hard')
    expect(findFinding(easy(6, 2)).kind).toBe('steady')
    expect(findFinding(easy(5, 5)).kind).toBe('steady')
    expect(findFinding(base({ form: { value: -25.01, fitness: 50, fatigue: 75 } })).kind).toBe('overload')
    expect(findFinding(base({ form: { value: -25, fitness: 50, fatigue: 75 } })).kind).toBe('steady')
    const pace = (d: number) => base({ paceAtHr: { deltaSPerKm: d, runsInBand: 10, bandLo: 140, bandHi: 145 } })
    expect(findFinding(pace(-10)).kind).toBe('progress')
    expect(findFinding(pace(-9)).kind).toBe('steady')
    const ins = findInsights(base({ acuteChronic: 1.23456, monotony: 1.55001, habit: { before9Share: 2 / 3, mostCommon: null } }))
    expect(ins.find((x) => x.key === 'risk')!.params).toEqual({ ac: 1.23, mono: 1.6 })
    near(ins.find((x) => x.key === 'habit')!.params.share, 67, 0)
  })

  test('C-33 Mangel (bekannt, formeln #29): «Monotonie 0», wenn kein Wert berechenbar ist', () => {
    const { acts } = mkRuns(9, 60)
    const old = acts.filter((a) => jdn(TODAY) - jdn(a.day) > 10)
    old.push(act(TODAY, { sport: 'bike', movingS: 0 })) // letzte 7 Tage ohne Last
    const m = rm.computeRunMetrics(old)!
    expect(m.monotony).toBeNull()
    expect(findInsights(m).find((x) => x.key === 'risk')?.params.mono).not.toBe(0)
  })

  test('C-32 abweichend (bekannt, formeln #21): Zonenverteilung nimmt 365 Tage, Text sagt 12 Wochen', () => {
    const i = rm.intensity([act(add(TODAY, -200), { movingS: 600, avgHr: 140 })], TODAY, 170, 280)
    near(sum(i.zoneMinutes), 0, 0)
  })

  test('C-34 Zieleingaben, Tempo aus Test, Zielzeit je Abschnitt', () => {
    for (let s = 0; s < 1200; s += 37) {
      const text = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
      expect(tp.parseClockInput(text)).toBe(s)
      expect(tp.formatMinSec(s)).toBe(text)
      expect(tp.parseClockInput(String(s))).toBe(s)
    }
    expect(tp.parseClockInput('4:60')).toBeNull()
    expect(tp.parseTarget('pace_km', '1:59')).toBeNull()
    expect(tp.parseTarget('pace_km', '2:00')).toBe(120)
    expect(tp.parseTarget('watt', '2001')).toBeNull()
    expect(tp.targetFromPlan('split_500', '4 x 1000 m bei 1:52 /500 m')).toBe(112)
    expect(tp.targetFromPlan('watt', '3x10 min 250 W')).toBe(250)
    expect(tp.parseRunTarget('dist', '21,1')).toBe(21100)
    expect(tp.parseRunTarget('dur', '601')).toBeNull()
    expect(tp.parseRunTarget('dur', '')).toBeNull()
    expect(tp.distanceFromPlan('6 x 1,2 km')).toBe(1200)
    expect(tp.distanceFromPlan('10 min')).toBeNull()
    for (const pace of [180, 241, 300, 415]) for (const d of [200, 400, 1000, 1600]) near(tp.segmentTargetS(pace, d), Math.round((pace * d) / 1000), 0)
    near(tp.paceFromKnownDistance(1600, 400), 250, 1e-9)
    expect(tp.paceFromKnownDistance(0, 400)).toBeNull()
    const cooper = tp.timeTrialOf({ testSlug: 'cooper_12min', performedAt: `${TODAY}T10:00:00Z`, values: { distanceM: 2800 } })!
    expect([cooper.distanceM, cooper.seconds]).toEqual([2800, 720])
    near(tp.timeTrialOf({ testSlug: 'run_1_5_mile', performedAt: TODAY, values: { durationSeconds: 600 } })?.distanceM, 1.5 * 1609.344, 0.1)
    const rule: Any = { minM: 1500, maxM: 42195, maxAgeDays: 365, exponent: 1.06, review: { state: 'reviewed' } }
    for (const target of [1500, 5000, 10000, 42195]) {
      const got = tp.paceFromTest([cooper], target, rule, 'live', TODAY)!
      near(got.paceSPerKm, Math.round((720 * (target / 2800) ** 1.06 * 1000) / target), 0)
    }
    expect(tp.paceFromTest([cooper], 1499, rule, 'live', TODAY)).toBeNull()
    expect(tp.paceFromTest([cooper], 5000, rule, 'off', TODAY)).toBeNull()
    expect(tp.paceFromTest([{ ...cooper, day: add(TODAY, -366) }], 5000, rule, 'live', TODAY)).toBeNull()
  })

  const sim = (day: string, runs: number[], st: number[], rox: number | null) => {
    const v: Record<string, number> = {}
    runs.forEach((x, i) => (v[`run${i + 1}Seconds`] = x))
    HYROX_STATIONS.forEach((s, i) => (v[`${s}Seconds`] = st[i]))
    if (rox != null) v.roxzoneSeconds = rox
    // Die App speichert zu jeder vollständigen Simulation die Gesamtzeit als Wert.
    return result('hyrox_simulation', day, v, { score: sum(Object.values(v)) })
  }

  test('C-35 HYROX-Aufschlüsselung und Kampfrunden', () => {
    const r = rng(44)
    const seen = new Set<string>()
    for (let k = 0; k < 80; k++) {
      const n = int(r, 0, 9)
      const st = [...Array(8)].map(() => int(r, 150, 280))
      const prior = [...Array(n)].map((_, p) =>
        sim(add(TODAY, -100 + p), [...Array(8)].map(() => int(r, 240, 300)), p === n - 1 && n >= 5 ? st.map((x) => x + int(r, -15, 15)) : [...Array(8)].map(() => int(r, 190, 215)), 300),
      )
      const runs = [...Array(8)].map(() => int(r, 240, 360))
      const rox = r() < 0.5 ? null : int(r, 100, 500)
      const b = hyroxBreakdown([sim(TODAY, runs, st, rox), ...prior])!
      const total = sum(runs) + sum(st) + (rox ?? 0)
      near(b.total, total, 0)
      expect(b.largestShare).toBe(HYROX_STATIONS[st.indexOf(Math.max(...st))])
      const slow = b.stations.filter((x) => x.verdict === 'slower').sort((x, y) => y.deltaPct! - x.deltaPct!)
      expect(b.ownLimiter).toBe(slow[0]?.station ?? null)
      near(b.runDecayPct, r1(((runs[6] + runs[7]) / (runs[0] + runs[1]) - 1) * 100), 0.051)
      // Ab sechs Simulationen: Bezug ohne die zwei jüngsten, die zweitjüngste muss bestätigen.
      const judged = n >= 5
      const reference = judged ? prior.slice(0, -1) : prior
      expect(b.priorSims).toBe(reference.length)
      expect(b.confirmation?.resultId ?? null).toBe(judged ? prior[n - 1].id : null)
      b.stations.forEach((row, i) => {
        near(row.sharePct, r1((st[i] / total) * 100), 1e-9)
        if (n === 0) return expect(row.verdict).toBe('no_history')
        const at = (p: Any) => p.values[`${HYROX_STATIONS[i]}Seconds`] as number
        const hist = reference.map(at)
        const m = med(hist)
        const pct = (s: number) => ((s - m) / m) * 100
        near(row.deltaPct, r1(pct(st[i])), 1e-9)
        if (!judged) {
          expect(row.detectablePct).toBeNull()
          return expect(row.verdict).toBe('within_noise')
        }
        const lim = Math.max(3, ownLimit(hist.map((h) => (h / m) * 100)))
        near(row.detectablePct, lim, 0.051)
        const both = [pct(st[i]), pct(at(prior[n - 1]))]
        if (both.some((d) => Math.abs(Math.abs(d) - lim) < 0.02)) return
        const want = both.every((d) => d > lim) ? 'slower' : both.every((d) => d < -lim) ? 'faster' : 'within_noise'
        if (want === 'within_noise' && Math.abs(both[0]) > lim) seen.add('unbestätigt')
        seen.add(want)
        expect(row.verdict).toBe(want)
      })
    }
    expect([...seen].sort()).toEqual(['faster', 'slower', 'unbestätigt', 'within_noise'])
    expect(hyroxBreakdown([])).toBeNull()
    const c = combatBreakdown([result('combat_rounds', TODAY, { round1Actions: 40, round2Actions: 35, round3Actions: 31 })])!
    near(c.decayPct, 22.5, 1e-9)
    expect(combatBreakdown([result('combat_rounds', TODAY, { round1Actions: 40, round2Actions: 35 })])).toBeNull()
    expect(combatBreakdown([result('combat_rounds', TODAY, { round1Actions: 0, round2Actions: 3, round3Actions: 3 })])!.decayPct).toBeNull()
  })

  test('C-36 Wetterfenster, Windeinheit, Antwort lesen', () => {
    for (let d = -3; d <= 20; d++) expect(forecastWindow(add('2026-03-27', d), '2026-03-27')).toBe(d < 0 ? 'past' : d <= 15 ? 'ok' : 'too_far')
    expect(forecastWindow('x', TODAY)).toBe('invalid')
    for (const v of [0, 1, 2.5, 10, 33.3]) near(msToKmh(v), (v * 3600) / 1000, 1e-9)
    const w = parseForecast({ daily: { time: [TODAY], wind_speed_10m_max: [5], temperature_2m_max: [null] } }, TODAY)!
    expect(w.windMax).toBe(5)
    expect(w.tempMax).toBeNull()
    expect(parseForecast({ daily: { time: [TODAY] } }, TODAY)).toBeNull()
    expect(parsePlaces({ results: [{ name: 'x', latitude: 91, longitude: 0 }] })).toEqual([])
  })

  test('C-37 Schnell-Timer: verstrichen, Rest, Pausen, Verlängern', () => {
    const r = rng(45)
    for (let k = 0; k < 100; k++) {
      const dur = int(r, 1, 5000)
      const clamped = Math.min(3600, Math.max(5, dur))
      let t = qt.startCountdown(dur, 1000)
      let now = 1000
      let active = 0
      for (let i = 0; i < 4; i++) {
        const run = int(r, 0, 100_000)
        const stop = int(r, 0, 100_000)
        active += run
        now += run
        t = qt.pause(t, now)
        now += stop
        near(qt.elapsedS(t, now), active / 1000, 1e-9)
        t = qt.resume(t, now)
      }
      near(qt.elapsedS(t, now), active / 1000, 1e-9)
      near(qt.remainingS(t, now), Math.max(0, clamped - active / 1000), 1e-9)
      expect(qt.isDone(t, now)).toBe(active / 1000 >= clamped)
      const delta = int(r, -600, 600)
      near(qt.addSeconds(t, delta, now).durationS, Math.min(3600, Math.max(Math.ceil(active / 1000), clamped + delta)), 0)
    }
    expect(qt.remainingS(qt.startStopwatch(0), 5000)).toBeNull()
    expect(qt.elapsedS(qt.startStopwatch(5000), 0)).toBe(0)
    expect(qt.parseQuickTimer({ kind: 'countdown', startedAt: 0, pausedMs: 0, durationS: Infinity })).toBeNull()
  })

  test('C-38 Reaktionszeit: Ausschlüsse, Ausreisser, Median, Streuung', () => {
    const r = rng(46)
    for (let k = 0; k < 150; k++) {
      const trials = [...Array(int(r, 5, 40))].map(() => ({ rtMs: r() < 0.05 ? null : int(r, 50, r() < 0.1 ? 2500 : 400), falseStart: r() < 0.05, correct: r() > 0.05 }))
      const valid = trials.filter((t) => !t.falseStart && t.rtMs != null && t.rtMs >= 100 && t.rtMs <= 2000 && t.correct).map((t) => t.rtMs!)
      let kept = valid
      if (valid.length >= 3) {
        const m = med(valid)
        const lim = Math.max(50, 3 * 1.4826 * med(valid.map((x) => Math.abs(x - m))))
        kept = valid.filter((x) => Math.abs(x - m) <= lim)
      }
      const got = summarizeTrials(trials, trials.length)
      expect(got.valid).toBe(kept.length)
      expect(got.outliers).toBe(valid.length - kept.length)
      const ok = kept.length * 2 >= trials.length
      expect(got.ok).toBe(ok)
      if (ok && kept.length >= 2) {
        near(got.medianMs, Math.round(med(kept)), 0)
        const m = avg(kept)
        near(got.sdMs, Math.round(Math.sqrt(sum(kept.map((x) => (x - m) ** 2)) / (kept.length - 1))), 0)
      }
      if (!ok) expect(got.medianMs).toBeNull()
    }
    expect(summarizeTrials([], 20).medianMs).toBeNull()
    expect(refreshHz(Array(10).fill(1000 / 59.9))).toBe(60)
    expect(refreshHz(Array(10).fill(1000 / 80))).toBe(80)
    expect(refreshHz([16, 16])).toBeNull()
  })
})

// =====================================================================
// Ernährung
// =====================================================================
test.describe('Ernährung', () => {
  const rule = (id: string) => FUEL_RULES.find((r) => r.disciplineIds.includes(id))!

  test('C-39 Tagesbedarf je Disziplin = Spanne (g/kg) × Gewicht', () => {
    for (const r of FUEL_RULES)
      for (const kg of [45, 62.5, 70, 103]) {
        const got = sportDailyNeed(r, kg)!
        expect(got.carbsG).toEqual([Math.round(r.carbsPerKg[0] * kg), Math.round(r.carbsPerKg[1] * kg)])
        expect(got.proteinG).toEqual([Math.round(1.6 * kg), Math.round(2.2 * kg)])
      }
    expect(sportDailyNeed(FUEL_RULES[0], 0)).toBeNull()
    expect(sportDailyNeed(FUEL_RULES[0], null)).toBeNull()
    expect(fuelRuleFor(null)).toBeNull()
    expect(fuelRuleFor('marathon')!.rule.carbsPerKg).toEqual([6, 10])
  })

  test('C-40 Belastungsstufe und Tagesbedarf nach Thomas 2016 / Morton 2018', () => {
    const bands: Record<string, [number, number]> = { light: [3, 5], moderate: [5, 7], high: [6, 10], very_high: [8, 12] }
    const level = (m: number) => (m < 45 ? 'light' : m < 90 ? 'moderate' : m < 240 ? 'high' : 'very_high')
    for (let m = 0; m <= 320; m++) expect(loadLevel(m)).toBe(level(m))
    const r = rng(51)
    for (let k = 0; k < 100; k++) {
      const mins: number[] = []
      const diary: Any[] = []
      for (let i = 0; i < 10; i++)
        if (r() < 0.6) {
          const m = int(r, 1, 300)
          diary.push(entry(add(TODAY, -i), [session(m, null)]))
          if (i < 7) mins.push(m)
        }
      const kg = int(r, 45, 120)
      const got = dailyFuelNeed(diary, TODAY, kg)
      if (!mins.length) {
        expect(got).toBeNull()
        continue
      }
      const m = avg(mins)
      near(got!.minutesPerDay, Math.round(m), 0)
      expect(got!.level).toBe(level(m))
      expect(got!.carbsG).toEqual(bands[level(m)].map((x) => x * kg))
      expect(got!.proteinG).toEqual([Math.round(1.6 * kg), Math.round(2.2 * kg)])
    }
    expect(dailyFuelNeed([entry(TODAY)], TODAY, 0)).toBeNull()
  })

  test('C-41 Einheit: g Kohlenhydrate je Stunde, Schweissrate, Masseverlust', () => {
    const r = rng(52)
    for (let k = 0; k < 200; k++) {
      const min = int(r, 1, 600)
      const carbs = int(r, 0, 400)
      const before = int(r, 500, 1000) / 10
      const after = before - int(r, 0, 30) / 10
      const fluid = int(r, 0, 4000)
      const got = sessionFueling(session(min, 5, { carbsG: carbs, massBeforeKg: before, massAfterKg: after, fluidMl: fluid }), TODAY)
      near(got.carbsPerHour, Math.round((carbs * 60) / min), 0)
      near(got.sweatRateLph, r2(((before - after + fluid / 1000) * 60) / min), 0.0051)
      near(got.massLossPct, r1((100 * (before - after)) / before), 0.051)
    }
    const none = sessionFueling(session(60, 5), TODAY)
    expect([none.carbsPerHour, none.sweatRateLph, none.massLossPct, none.belowBand]).toEqual([null, null, null, null])
    near(sessionFueling(session(60, 5, { massBeforeKg: 70, massAfterKg: 69, fluidMl: 500 }), TODAY).sweatRateLph, 1.5, 0)
  })

  test('C-41 abweichend (bekannt, formeln #24): Schweissrate ohne Trinkangabe', () => {
    expect(sessionFueling(session(120, 5, { massBeforeKg: 70, massAfterKg: 69, fluidMl: null }), TODAY).sweatRateLph).toBeNull()
  })

  test('C-42 Spanne während der Einheit nach Dauer', () => {
    for (let m = 1; m <= 150; m++) {
      const got = intraSessionBand(m)
      if (m < 45) expect(got).toEqual({ kind: 'none' })
      else if (m < 75) expect(got).toEqual({ kind: 'small' })
      else expect(got).toEqual({ kind: 'range', lo: 30, hi: 60 })
    }
    expect(intraSessionBand(151)).toEqual({ kind: 'range', lo: 30, hi: 90 })
  })

  test('C-42 abweichend (bekannt, formeln #23): über 150 min gilt 60 g/h als Untergrenze', () => {
    expect(sessionFueling(session(150, 5, { carbsG: 120 }), TODAY).belowBand).toBe(false)
    expect(sessionFueling(session(151, 5, { carbsG: 121 }), TODAY).belowBand).toBe(false)
  })

  test('C-43 Plan vor, während, nach der Einheit', () => {
    const base = { rule: rule('marathon'), weightKg: 70, durationMin: 200, kind: 'race' as const, hoursToNext: 5, gutTroubleGPerH: null, lossKg: 1.4 }
    const p = planFuel(base)
    expect(p.before.carbsG).toEqual([70, 280])
    expect(p.before.fluidMl).toEqual([350, 700])
    expect(p.before.load?.carbsG).toEqual([700, 840])
    expect(p.after.rapid?.carbsG).toEqual([70, 84]) // je Stunde
    expect(p.after.proteinPerMealG).toBe(21)
    expect(p.after.rehydrateMl).toEqual([1750, 2100])
    for (const kg of [48.3, 71.7, 99.9]) {
      const q = planFuel({ ...base, weightKg: kg })
      expect(q.before.carbsG).toEqual([Math.round(kg), Math.round(4 * kg)])
      expect(q.before.fluidMl).toEqual([Math.round(5 * kg), Math.round(10 * kg)])
      expect(q.before.load?.carbsG).toEqual([Math.round(10 * kg), Math.round(12 * kg)])
    }
    expect(planFuel({ ...base, durationMin: 90 }).before.load).toBeNull()
    expect(planFuel({ ...base, kind: 'training', durationMin: 59 }).before.carbsG).toBeNull()
    expect(planFuel({ ...base, hoursToNext: 8 }).after.rapid).toBeNull()
    const nw = planFuel({ ...base, weightKg: 0 })
    expect([nw.before.carbsG, nw.before.fluidMl, nw.after.proteinPerMealG]).toEqual([null, null, null])
    expect(planFuel({ ...base, lossKg: -0.5 }).after.rehydrateMl).toBeNull()
    const gut = planFuel({ ...base, kind: 'training', durationMin: 120, gutTroubleGPerH: 45 })
    expect(gut.during.band).toEqual({ kind: 'range', lo: 30, hi: 45 })
    expect(gut.during.gutCapGPerH).toBe(45)
    expect(planFuel({ ...base, rule: rule('triathlon_sprint'), durationMin: 170 }).during.band).toEqual({ kind: 'range', lo: 30, hi: 60 })
    expect(planFuel({ ...base, rule: rule('judo') }).during).toMatchObject({ band: { kind: 'none' }, betweenBouts: true })
    expect(planFuel({ ...base, rule: rule('run_5k_discipline'), durationMin: 30 }).before.loadNotNeeded).toBe(true)
  })

  test('C-44 Schweiss-, Verträglichkeits- und Befindensprofil', () => {
    const r = rng(53)
    for (let k = 0; k < 100; k++) {
      const rows: Any[] = [...Array(int(r, 1, 15))].map(() => ({
        sweatRateLph: r() < 0.2 ? null : int(r, -50, 250) / 100,
        carbsPerHour: int(r, 0, 100),
        giScore: int(r, 0, 3),
        durationMin: int(r, 30, 200),
        energyFeel: int(r, 1, 5),
        belowBand: r() < 0.5,
      }))
      const v = rows.map((x) => x.sweatRateLph).filter((x) => x != null && x > 0)
      const s = sweatProfile(rows)
      if (!v.length) expect(s).toBeNull()
      else {
        near(s!.median, r2(med(v)), 1e-9)
        near(s!.min, Math.min(...v), 0)
        near(s!.max, Math.max(...v), 0)
      }
      const u = rows.filter((x) => x.durationMin >= 45)
      const ok = u.filter((x) => x.giScore <= 1).map((x) => x.carbsPerHour)
      const bad = u.filter((x) => x.giScore >= 2).map((x) => x.carbsPerHour)
      const g = gutProfile(rows)
      if (!u.length) expect(g).toBeNull()
      else expect(g).toEqual({ toleratedGPerH: ok.length ? Math.max(...ok) : null, troubleGPerH: bad.length ? Math.min(...bad) : null, n: u.length })
      const w = rows.filter((x) => !x.belowBand).map((x) => x.energyFeel)
      const b = rows.filter((x) => x.belowBand).map((x) => x.energyFeel)
      const f = feelByBand(rows)
      if (w.length < 2 || b.length < 2) expect(f).toBeNull()
      else {
        near(f!.within.mean, r1(avg(w)), 1e-9)
        near(f!.below.mean, r1(avg(b)), 1e-9)
      }
    }
  })

  test('C-45 Turniertag: Mengen je Pause und Summe', () => {
    for (let bouts = 1; bouts <= 8; bouts++)
      for (let gap = 0; gap <= 90; gap += 5) {
        const got = tournamentPlan({ bouts, boutMin: 4, gapMin: gap })!
        expect(got.gaps).toBe(bouts - 1)
        near(got.spanMin, bouts * 4 + (bouts - 1) * gap, 0)
        if (gap < 10) expect(got.carbsPerGapG).toBeNull()
        else {
          expect(got.carbsPerGapG).toEqual([Math.round(gap / 2), gap])
          expect(got.totalG).toEqual([Math.round(gap / 2) * (bouts - 1), gap * (bouts - 1)])
        }
      }
    expect(tournamentPlan({ bouts: 0, boutMin: 4, gapMin: 5 })).toBeNull()
    expect(tournamentPlan({ bouts: 2, boutMin: NaN, gapMin: 5 })).toBeNull()
  })

  test('C-46 Ernährungsprotokoll 28 Tage und Gewichtsrate je Woche', () => {
    const s = (i: number) => entry(add(TODAY, -i), [session(60, 5, { carbsG: 30 }), session(60, 5)])
    expect(recentFueling([s(0), s(27), s(28), s(-1)], TODAY)).toHaveLength(2)
    const r = rng(54)
    for (let k = 0; k < 100; k++) {
      const a: number[] = []
      const b: number[] = []
      const diary: Any[] = []
      for (let i = 0; i < 14; i++)
        if (r() < 0.6) {
          const w = int(r, 690, 720) / 10
          diary.push(entry(add(TODAY, -i), [], { weightKg: w }))
          ;(i < 7 ? a : b).push(w)
        }
      const got = weeklyWeightRate(diary, TODAY)
      if (a.length < 2 || b.length < 2) expect(got).toBeNull()
      else near(got, r1((avg(a) / avg(b) - 1) * 100), 0.051)
    }
    const band = { minPctWeek: -1, maxPctWeek: -0.5 }
    expect([-1.1, -1, -0.5, -0.4].map((x) => bandPosition(x, band))).toEqual(['below', 'within', 'within', 'above'])
  })

  test('C-47 Energie und Makros aus Portionen (Atwater 4/4/9)', () => {
    const r = rng(55)
    for (let k = 0; k < 100; k++) {
      const p = int(r, 0, 200)
      const c = int(r, 0, 500)
      const f = int(r, 0, 150)
      near(kcalFromMacros({ protein: p, carbs: c, fat: f }), 4 * (p + c) + 9 * f, 0)
      const grams = int(r, 0, 800)
      const per100 = { kcal: p, protein: c / 10, fat: f / 10, carbs: k, fiber: 3 }
      const m = itemMacros({ grams, per100 } as Any)
      near(m.kcal, (p * grams) / 100, 1e-9)
      near(m.carbs, (k * grams) / 100, 1e-9)
      const meals: Any[] = [
        { day: TODAY, items: [{ grams, per100 }, { grams: 50, per100 }] },
        { day: add(TODAY, -1), items: [{ grams: 999, per100 }] },
      ]
      near(dayMacros(meals, TODAY).protein, ((c / 10) * (grams + 50)) / 100, 1e-9)
    }
    near(dayMacros([], TODAY).kcal, 0, 0)
    const withItems: Any[] = [{ day: TODAY, items: [{ source: 'custom', foodKey: null }, { source: 'core', foodKey: 'gibt-es-nicht' }] }]
    expect(microCoverage(withItems, TODAY)).toEqual({ covered: 0, total: 2 })
    expect(microCoverage([], TODAY)).toEqual({ covered: 0, total: 0 })
  })

  test('C-48 Grundumsatz Mifflin-St Jeor und Gesamtumsatz × PAL', () => {
    for (let kg = 40; kg <= 140; kg += 10)
      for (let cm = 150; cm <= 200; cm += 10)
        for (const age of [18, 19, 33, 48, 63, 78]) {
          const male = 10 * kg + 6.25 * cm - 5 * age + 5
          near(bmrMifflin({ weightKg: kg, heightCm: cm, ageYears: age, sex: 'male' }), male, 1e-9)
          near(bmrMifflin({ weightKg: kg, heightCm: cm, ageYears: age, sex: 'female' }), male - 166, 1e-9)
          for (const pal of [1.2, 1.375, 1.55, 1.725, 1.9]) near(tdeeFromBmr(male, pal), Math.round(male * pal), 0)
        }
    // Schutzregel: unter 18 keine Zahl, ab dem 18. Geburtstag wieder.
    for (const age of [8, 16, 17]) for (const sex of ['male', 'female'] as const) expect(bmrMifflin({ weightKg: 70, heightCm: 180, ageYears: age, sex })).toBeNull()
    expect(bmrMifflin({ weightKg: 70, heightCm: 180, ageYears: 30, sex: 'other' })).toBeNull()
    expect(bmrMifflin({ weightKg: null, heightCm: 180, ageYears: 30, sex: 'male' })).toBeNull()
    expect(tdeeFromBmr(null, 1.5)).toBeNull()
  })

  test('C-49 beobachteter Verbrauch aus Zufuhr und Gewichtsänderung (7700 kcal/kg)', () => {
    const r = rng(56)
    for (let k = 0; k < 40; k++) {
      const meals: Any[] = []
      const diary: Any[] = []
      const intake: number[] = []
      const start: number[] = []
      const end: number[] = []
      for (let i = 0; i < 28; i++) {
        const day = add(TODAY, -i)
        if (r() < 0.8) {
          const kcal = int(r, 1500, 3500)
          meals.push({ day, items: [{ grams: 100, per100: { kcal, protein: 0, fat: 0, carbs: 0, fiber: 0 } }] })
          intake.push(kcal)
        }
        const w = int(r, 680, 720) / 10
        if (i < 7 || i >= 21) {
          diary.push(entry(day, [], { weightKg: w }))
          ;(i < 7 ? end : start).push(w)
        }
      }
      const got = observedTdee(meals, diary, TODAY)
      if (intake.length < 14) {
        expect(got).toBeNull()
        continue
      }
      // Schwerpunkte der beiden Wochen liegen 21 Tage auseinander
      near(got!.tdee, Math.round(avg(intake) - ((avg(end) - avg(start)) * 7700) / 21), 0)
      near(observedTdeeMetric(meals, diary, TODAY).value, got!.tdee, 0)
    }
    expect(observedTdee([], [], TODAY)).toBeNull()
    expect(observedTdeeMetric([], [], TODAY).value).toBeNull()
  })
})

// =====================================================================
// Training
// =====================================================================
test.describe('Training', () => {
  const set = (weightKg: number | null, reps: number | null, rir: number | null = null, extra: Any = {}): Any => ({ id: `x${nid++}`, weightKg, reps, rir, ...extra })
  const workout = (day: string, sets: Any[], key = 'back_squat', name = ''): Any => ({ id: `w${nid++}`, day, createdAt: `${day}T10:00:00Z`, exercises: [{ exerciseKey: key, customName: name, sets }] })
  const epley = (kg: number, reps: number, rir: number) => (reps + rir <= 1 ? kg : (kg * (30 + reps + rir)) / 30)

  test('C-50 e1RM (Epley mit RIR, bis Anstrengung 10) und Volumen', () => {
    for (let kg = 0; kg <= 200; kg += 12.5)
      for (let reps = 1; reps <= 12; reps++)
        for (let rir = 0; rir <= 5; rir++) {
          const s = set(kg, reps, rir)
          near(tr.e1rm(s), epley(kg, reps, rir), 1e-9)
          expect(tr.e1rmReliable(s)).toBe(reps + rir <= 10)
          near(tr.setVolume(s), kg * reps, 1e-9)
        }
    near(tr.e1rm(set(100, 5, null)), 116.66666666666667, 1e-9)
    expect(tr.e1rmReliable(set(100, null, 3))).toBe(false)
    near(tr.e1rm(set(null, 5)), 0, 0)
    near(tr.setVolume(set(null, 5)), 0, 0)
    const w = workout(TODAY, [set(100, 5), set(60, 10, null, { kind: 'warmup' }), set(80, 8, null, { kind: 'drop' }), set(null, null, null, { durationS: 60 })])
    near(tr.workoutVolume(w), 500 + 640, 0)
    expect(tr.workoutSetCount(w)).toBe(3)
    near(setVolumeKg(w.exercises[0].sets), 1140, 0)
    near(setVolumeKg([]), 0, 0)
    expect(invalidSetFields({ weightKg: -1, reps: 2.5, rir: 11, rpe: 0 })).toEqual(['weightKg', 'reps', 'rir', 'rpe'])
    expect(invalidSetFields({ weightKg: NaN })).toEqual(['weightKg'])
  })

  test('C-51 Bestwerte, Verlauf, Übersicht und Sätze je Muskel', () => {
    const r = rng(61)
    const list: Any[] = []
    const bests: [string, number][] = []
    for (let i = 0; i < 12; i++) {
      const sets = [...Array(int(r, 1, 5))].map(() => set(int(r, 20, 150), int(r, 1, 12), int(r, 0, 3)))
      const ok = sets.filter((s) => s.reps + s.rir <= 10)
      const day = add(TODAY, -3 * i)
      list.push(workout(day, sets))
      if (ok.length) bests.push([day, Math.max(...ok.map((s) => epley(s.weightKg, s.reps, s.rir)))])
    }
    const hist = tr.e1rmHistory(list, 'back_squat')
    expect(hist.map((h) => h.performedAt.slice(0, 10))).toEqual(bests.map((b) => b[0]).reverse())
    hist.forEach((h, i) => near(h.value, bests[bests.length - 1 - i][1], 1e-9))
    const sm = tr.exerciseSummary(list)[0]
    near(sm.best, Math.max(...bests.map((b) => b[1])), 1e-9)
    expect(sm.sessions).toBe(bests.length)
    const per = tr.setsPerMuscle([workout(TODAY, [set(1, 1), set(1, 1, 0, { kind: 'warmup' })]), workout(add(TODAY, -6), [set(1, 1)]), workout(add(TODAY, -7), [set(1, 1)]), workout(add(TODAY, 1), [set(1, 1)])], TODAY)
    expect(sum(Object.values(per))).toBe(2)
  })

  test('C-52 Blockvergleich: beste Werte je Trainingstag, Unterschied erst über der eigenen Schwankung', () => {
    const block = (cur: number[], prev: number[], extra: Any[] = []) =>
      tr.blockCompare([...extra, ...cur.map((v, i) => workout(add(TODAY, -i * 5), [set(v, 1)])), ...prev.map((v, i) => workout(add(TODAY, -28 - i * 3), [set(v, 1)]))], 'back_squat', TODAY)
    const r = rng(62)
    const seen = new Set<string>()
    for (let k = 0; k < 600; k++) {
      const shift = int(r, -150, 150) / 10
      const c = [...Array(int(r, 2, 6))].map(() => int(r, 95, 105) + shift)
      const p = [...Array(int(r, 4, 9))].map(() => int(r, 92, 108))
      // Eine zweite, schwächere Einheit am selben Tag ändert nichts.
      const got = block(c, p, [workout(TODAY, [set(50, 1)]), workout(add(TODAY, -28), [set(50, 1)])])
      const mean = avg(p)
      near(got.current, avg(c), 1e-9)
      near(got.previous, mean, 1e-9)
      near(got.deltaPercent, 100 * (avg(c) / mean - 1), 1e-9)
      const n = p.length
      const old = [...p].reverse() // ältester Tag zuerst
      const steps = Math.sqrt(sum(old.slice(1).map((v, i) => (v - old[i]) ** 2)) / (2 * (n - 1)))
      const spread = Math.sqrt(sum(p.map((v) => (v - mean) ** 2)) / (n - 1))
      // Je Block zählen höchstens vier Tage; mindestens eine Wiederholung (Epley 1/30).
      const width = Math.sqrt(1 / Math.min(4, c.length) + 1 / Math.min(4, n))
      const limit = Math.max(tAt((2 * (n - 1) ** 2) / (3 * n - 4)) * steps * width, tAt(n - 1) * spread * width, mean / 30)
      const d = avg(c) - mean
      if (Math.abs(Math.abs(d) - limit) < 0.002 * limit) continue
      const want = Math.abs(d) < limit ? 'within_noise' : d > 0 ? 'up' : 'down'
      seen.add(want)
      expect(got.verdict).toBe(want)
    }
    expect(seen.size).toBe(3)
    const flat = [90, 90, 90, 90] // Streuung 0: Grenze ist eine Wiederholung, 90/30 = 3 kg
    expect(block([93, 93], flat).verdict).toBe('within_noise')
    expect(block([93.1, 93.1], flat).verdict).toBe('up')
    expect(block([86.9, 86.9], flat).verdict).toBe('down')
    expect(block([93.1], flat).verdict).toBe('insufficient')
    expect(block([93.1, 93.1], [90, 90, 90]).verdict).toBe('insufficient')
    expect(tr.blockCompare([], 'back_squat', TODAY).deltaPercent).toBeNull()
  })

  const logSet = (n: number, weightKg: number | null, reps: number | null, rir: number | null, extra: Any = {}): Any => ({ part: 0, exerciseId: 'ex1', name: 'Kniebeuge', set: n, weightKg, reps, rir, rpe: null, ...extra })
  const ctx = { id: 'w', day: TODAY, title: 't', diarySessionId: 'd', now: `${TODAY}T10:00:00Z`, newId: () => `n${nid++}`, legacyOf: () => 'back_squat' }

  test('C-53 Sitzungszusammenfassung: Volumen, Bestwert, Veränderung zur letzten Einheit', () => {
    const r = rng(63)
    for (let k = 0; k < 60; k++) {
      const sets = [...Array(int(r, 1, 6))].map((_, i) => logSet(i + 1, int(r, 1, 300) / 2, int(r, 1, 10), 0))
      const prevKg = int(r, 20, 150)
      const got = summarizeSession(sets, [workout(add(TODAY, -7), [set(prevKg, 3)])], () => 'back_squat')
      const vol = sum(sets.map((s) => s.weightKg * s.reps))
      const best = r1(Math.max(...sets.map((s) => epley(s.weightKg, s.reps, 0))))
      const e = got.exercises[0]
      near(e.volumeKg, Math.round(vol), 0)
      near(got.volumeKg, Math.round(vol), 0)
      near(e.value, best, 1e-9)
      const prev = r1(epley(prevKg, 3, 0))
      near(e.previous?.value, prev, 1e-9)
      near(e.changePercent, r1(((best - prev) / prev) * 100), 1e-9)
      expect(e.points).toBe(2)
    }
    const reps = summarizeSession([logSet(1, null, 12, null), logSet(2, 0, 10, null), logSet(3, 50, 5, null, { kind: 'warmup' })], [], () => undefined)
    expect(reps.sets).toBe(2)
    expect(reps.exercises[0]).toMatchObject({ metric: 'reps', value: 22, volumeKg: 0, previous: null, changePercent: null })
    expect(summarizeSession([], [], () => undefined)).toEqual({ sets: 0, volumeKg: 0, exercises: [] })
  })

  test('C-54 Trainingslog aus Sätzen übernimmt Gewicht, Wiederholungen und RIR bis 5', () => {
    for (let rir = 0; rir <= 5; rir++) {
      const w = workoutFromSets([logSet(1, 100, 3, rir)], ctx)!
      expect(w.exercises[0].sets[0]).toMatchObject({ weightKg: 100, reps: 3, rir })
      near(tr.bestE1rmInWorkout(w, 'back_squat'), epley(100, 3, rir), 1e-9)
    }
    expect(workoutFromSets([], ctx)).toBeNull()
  })

  test('C-54 Mangel: RIR über 5 wird im Log zu «keine Angabe» und ergibt einen e1RM', () => {
    const entered = logSet(1, 100, 5, 7)
    // Anstrengung 12: laut eigener Grenze keine verlässliche Schätzung
    expect(summarizeSession([entered], [], () => 'back_squat').exercises[0].metric).toBe('reps')
    const w = workoutFromSets([entered], ctx)!
    expect(tr.bestE1rmInWorkout(w, 'back_squat')).toBeNull() // App: 116,7 kg
  })

  test('C-55 WOD-Ergebnis: Wiederholungen, Grenzen, Runden', () => {
    const r = rng(64)
    for (let k = 0; k < 100; k++) {
      const rounds = int(r, 0, 50)
      const per = int(r, 0, 60)
      const extra = int(r, 0, 59)
      near(totalReps({ rounds, repsPerRound: per, extraReps: extra, distanceM: null }), rounds * per + extra, 0)
    }
    expect(totalReps({ rounds: 5, repsPerRound: null, extraReps: null, distanceM: null })).toBeNull()
    expect(totalReps({ rounds: null, repsPerRound: 3, extraReps: 4, distanceM: null })).toBe(4)
    expect(totalReps({ rounds: 1000, repsPerRound: 1000, extraReps: 0, distanceM: null })).toBe(100000)
    expect(clampResult({ rounds: -1, repsPerRound: '7', extraReps: 'x', distanceM: 2e6 })).toEqual({ rounds: 0, repsPerRound: 7, extraReps: null, distanceM: 1_000_000 })
    expect(invalidResultFields({ rounds: 1.5, repsPerRound: 1, extraReps: -1, distanceM: 1.5 })).toEqual(['rounds', 'extraReps'])
    expect(completionResultFields({ rounds: 2.6, reps: '', distanceM: 12.5 })).toEqual({ rounds: 3, distanceM: 12.5 })
    expect(clockRoundsDone({ kind: 'amrap' } as Any, null, -2)).toBe(0)
    expect(clockRoundsDone({ kind: 'emom', rounds: 10 } as Any, { done: false, round: 4, phase: { kind: 'work' } } as Any, 0)).toBe(3)
    expect(clockRoundsDone({ kind: 'emom', rounds: 10 } as Any, { done: true } as Any, 0)).toBe(10)
  })

  test('C-56 Steigerung: 2 über Ziel in 2 Einheiten; Sperren', () => {
    expect(targetRepsOf('3 x 8-12')).toBe(12)
    expect(targetRepsOf('45 s')).toBeNull()
    expect(targetRepsOf(null)).toBeNull()
    const rule: Any = { repsOverTarget: 2, consecutiveSessions: 2 }
    expect(suggestsIncrease(rule, [{ reps: 10 }, { reps: 11 }], 8)).toBe(true)
    expect(suggestsIncrease(rule, [{ reps: 10 }, { reps: 9 }], 8)).toBe(false)
    expect(suggestsIncrease(rule, [{ reps: 12 }], 8)).toBe(false)
    const block: Any = {
      status: 'active',
      sessions: [],
      completions: [
        { day: add(TODAY, -1), pain: false, sets: [logSet(2, 1, 7, 0), logSet(1, 1, 9, 0)] },
        { day: add(TODAY, -3), pain: false, sets: [logSet(1, 1, 5, 0), logSet(2, 1, 6, 0, { kind: 'warmup' })] },
      ],
    }
    expect(recentLastSets('ex1', [block], 2)).toEqual([{ day: add(TODAY, -1), reps: 7 }, { day: add(TODAY, -3), reps: 5 }])
    const sess: Any = { id: 's', note: '' }
    const blockers = (recent: number[], painAgo: number | null) =>
      progressionBlockers({ today: TODAY, session: sess, blocks: painAgo == null ? [] : [{ status: 'x', sessions: [], completions: [{ day: add(TODAY, -painAgo), pain: true }] } as Any], recent: recent.map((n) => ({ day: add(TODAY, -n) })) })
    expect(blockers([14, 28], null)).toEqual([])
    expect(blockers([15], null)).toEqual(['pause'])
    expect(blockers([1], 14)).toEqual(['pain'])
    expect(blockers([1], 15)).toEqual([])
    expect(progressionBlockers({ today: TODAY, session: { id: 's', note: 'reduced' } as Any, blocks: [], recent: [] })).toEqual(['deload'])
  })

  const completion = (ago: number, feedback: number | null, pain = false): Any => ({ day: add(TODAY, -ago), feedback, pain, sessionId: 'z' })

  test('C-57 Rückmeldungen: Mittel über 14 Tage und Vorschlag', () => {
    const r = rng(65)
    for (let k = 0; k < 200; k++) {
      const list = [...Array(int(r, 0, 6))].map(() => completion(int(r, 0, 20), r() < 0.2 ? null : int(r, 1, 5)))
      const rated = list.filter((c) => c.feedback != null && jdn(TODAY) - jdn(c.day) <= 14).map((c) => c.feedback)
      const got = reviewFeedback({ startDay: add(TODAY, -30), completions: list } as Any, TODAY)
      expect(got.feedbackCount).toBe(rated.length)
      if (rated.length) near(got.mean, avg(rated), 1e-12)
      else expect(got.mean).toBeNull()
      expect(got.suggestedPct).toBe(rated.length < 2 ? null : avg(rated) <= 2 ? null : avg(rated) >= 4 ? -10 : null)
    }
    expect(reviewFeedback({ startDay: add(TODAY, -2), completions: [] } as Any, TODAY).reason).toBe('too_early')
    expect(reviewFeedback({ startDay: add(TODAY, -9), completions: [completion(1, 1, true)] } as Any, TODAY).suggestedPct).toBe(-10)
  })

  const planBlock = (kind: string, parts: Any[], extra: Any = {}): Any => ({
    startDay: TODAY,
    weeks: 4,
    completions: [],
    adjustments: [],
    sessions: [{ id: 's1', kind, weekFrom: 1, weekTo: null, removed: false, note: '', ruleId: 'c', blocks: parts, day: 1, ...extra }],
  })

  test('C-58 Anpassung Bibliothek: RPE ±1, Sätze ±1/±2, Dauer ±%', () => {
    const rules: Any[] = [{ rule_id: 'e', dose_bounds: { rpe: [6, 9], sets: [2, 5] } }, { rule_id: 'c', dose_bounds: { duration_min: [20, 60] } }]
    const b = planBlock('library', [{ type: 'library_exercise', ruleId: 'e', rpe: 8, sets: 3 }, { type: 'library_conditioning', durationMin: 35 }])
    const to = (pct: Any) => Object.fromEntries(proposeAdjustment(b, pct, rules, TODAY).changes.map((c) => [c.field, Number(c.to)]))
    expect(to(10)).toEqual({ rpe: 9, durationMin: Math.round(35 * 1.1) })
    expect(to(-20)).toEqual({ sets: 2, durationMin: 28 })
    expect(to(30)).toEqual({ sets: 5, durationMin: Math.round(35 * 1.3) })
    expect(to(-30)).toEqual({ durationMin: Math.round(35 * 0.7) }) // 1 Satz läge unter der Regelgrenze
    expect(proposeAdjustment(b, -30, rules, TODAY).atLimit).toBe(1)
    expect(proposeAdjustment({ ...b, completions: [completion(0, 3, true)] }, 10, rules, TODAY).blocked).toBe(true)
  })

  const ownProp = (parts: Any[], pct: Any, extra: Any = {}) => proposeOwnAdjustment(planBlock('own', parts, extra), pct, { today: TODAY, bounds: {}, rules: [] })

  test('C-59 eigene Einheiten: Stufen und Kappung', () => {
    const ex = [{ type: 'exercise', sets: 6, reps: 10 }]
    const to = (pct: Any) => ownProp(ex, pct).changes.map((c) => [c.field, Number(c.to)])
    expect(to(10)).toEqual([['reps', 11]])
    expect(to(20)).toEqual([['sets', 7]])
    expect(to(30)).toEqual([['sets', 7]]) // 8 wären +33 %
    expect(to(-30)).toEqual([['sets', 5]]) // 4 wären −33 %
    for (const m of [20, 33, 40, 90]) {
      const got = ownProp([], 20, { plannedDurationMin: m }).changes[0]
      near(Number(got.to), Math.floor((m * 6) / 5), 0)
    }
    expect(capRange(10, 'sets')).toEqual([7, 13])
    expect(capRange(1, 'sets')[0]).toBe(1)
    expect(capRange(20, 'sets')[1]).toBe(20)
  })

  test('C-59 Kappung über alle Ausgangswerte: nie über +30 %, nie gegen die Richtung, nichts verfällt', () => {
    for (let from = 1; from <= 20; from++) {
      for (const pct of [10, 20, 30, -10, -20, -30]) {
        const field = Math.abs(pct) === 10 ? 'reps' : 'sets'
        const step = Math.abs(pct) === 30 ? 2 : 1
        const got = ownProp([{ type: 'exercise', sets: field === 'sets' ? from : 3, reps: field === 'reps' ? from : 10 }], pct)
        // Eigene Rechnung in ganzen Zahlen: die grösste erlaubte Änderung bis zur gewünschten Stufe.
        let want = from
        for (let k = 1; k <= step; k++) {
          const next = from + Math.sign(pct) * k
          if (pct > 0 ? next * 10 <= from * 13 && (field === 'reps' || next <= 20) : next >= 1 && (k === 1 || next * 10 >= from * 7)) want = next
        }
        expect(got.changes.map((c) => Number(c.to)), `${from} ${field} ${pct} %`).toEqual(want === from ? [] : [want])
        expect(got.atLimit, `${from} ${field} ${pct} %`).toBe(want === from ? 1 : 0)
      }
    }
    for (let m = 5; m <= 240; m++) {
      for (const pct of [10, 20, 30, -10, -20, -30]) {
        const c = ownProp([], pct, { plannedDurationMin: m }).changes[0]
        if (!c) continue
        expect((Number(c.to) - m) * pct).toBeGreaterThan(0)
        if (pct > 0) expect(Number(c.to) * 10).toBeLessThanOrEqual(m * 13)
      }
    }
  })

  test('C-59 wenige Sätze: 2, 3 und 4 werden nicht über +30 % erhöht', () => {
    for (const sets of [2, 3, 4]) {
      for (const c of ownProp([{ type: 'exercise', sets, reps: 10 }], 20).changes) expect(Math.abs(Number(c.to) - sets) / sets).toBeLessThanOrEqual(0.3)
    }
  })

  test('C-60 Wochenrückblick: Wochenlast, Vorwochenmittel, Check-in-Tage', () => {
    const asOf = new Date(2026, 3, 15, 12)
    const r = rng(66)
    for (let k = 0; k < 40; k++) {
      const luecken = k % 2 === 0 ? 0.2 : 0 // die Hälfte der Läufe vollständig
      const loads = [...Array(35)].map(() => (r() < luecken ? null : int(r, 1, 600)))
      const diary = loads.flatMap((l, i) => (l == null ? [] : [entry(add(TODAY, -i), [session(l, 1)], { energy: 3 })]))
      const got = weekReview({ diary, results: [], reminders: { enabled: false } as Any }, asOf)
      expect([got.from, got.to]).toEqual([add(TODAY, -6), TODAY])
      near(got.load.week, sum(loads.slice(0, 7).map((x) => x ?? 0)), 0)
      expect(got.checkinDays).toBe(loads.slice(0, 7).filter((x) => x != null).length)
      const prior = loads.slice(7, 35)
      // Mittel nur, wenn die Vorwochen und alle Tage bis gestern bekannt sind.
      if (prior.every((x) => x != null) && loads.slice(1, 7).every((x) => x != null)) near(got.load.previousWeeklyMean, r1(sum(prior.map((x) => x ?? 0)) / 4), 1e-9)
      else expect(got.load.previousWeeklyMean).toBeNull()
    }
  })

  test('C-61 Jahresrückblick: Veränderung erst→letzt, Richtung, Bestwerte, aktive Monate', () => {
    const jump = (day: string, v: number) => result('standing_broad_jump', day, {}, { score: v })
    const res = [jump('2025-06-01', 3.0), jump('2026-01-10', 3.2), jump('2026-02-10', 3.1), jump('2026-05-10', 3.6), result('run_5k', '2026-03-01', {}, { score: 1300 }), result('run_5k', '2026-06-01', {}, { score: 1200 })]
    const got = yearReview(res, [{ performedOn: '2026-02-02', status: 'completed' }, { performedOn: '2026-02-02', status: 'draft' }, { performedOn: '2025-02-02', status: 'completed' }], 2026)
    expect([got.results, got.testsUsed, got.assessments, got.activeMonths]).toEqual([5, 2, 1, 5])
    // Bestwerte: 32 (über 30), 36, 1200 (schneller als 1300)
    expect(got.personalBests).toBe(3)
    const c = got.changes.find((x) => x.testSlug === 'standing_broad_jump')!
    near(c.difference, 0.4, 1e-9)
    near(c.changePercent, 12.5, 0.051)
    expect(c.up).toBe(true)
    const run = got.changes.find((x) => x.testSlug === 'run_5k')!
    near(run.difference, -100, 1e-9)
    near(run.changePercent, r1((100 / 1300) * 100), 0.051)
    expect(run.up).toBe(true)
    expect(yearOf('2026-12-31T23:30:00Z', 'Europe/Berlin')).toBe(2027)
    expect(yearReview([], [], 2026).activeMonths).toBe(0)
  })

  test('C-62 Blockwoche und erledigte Einheiten je Woche (Wochenbericht)', () => {
    const block: Any = { startDay: '2026-04-06', weeks: 3, rotation: false, sessions: [{ id: 'a', day: 1, weekFrom: 1, weekTo: null }, { id: 'b', day: 4, weekFrom: 2, weekTo: 2 }], completions: [{ sessionId: 'a', day: '2026-04-12' }, { sessionId: 'b', day: '2026-04-16' }] }
    expect(['2026-04-05', '2026-04-06', '2026-04-12', '2026-04-13', '2026-04-26', '2026-04-27'].map((d) => blockWeek(block, d))).toEqual(['before', 1, 1, 2, 3, 'after'])
    expect(weekChecks(block, '2026-04-20')).toEqual([{ week: 1, planned: 1, done: 1 }, { week: 2, planned: 2, done: 1 }, { week: 3, planned: 1, done: 0 }])
    expect(weekChecks(block, '2026-04-05')).toEqual([])
  })

  test('C-63 Wochenleiste: Montag–Sonntag, geplant/erledigt, Minuten', () => {
    for (let i = 0; i < 420; i++) {
      const d = add('2026-01-01', i)
      expect(mondayOf(d)).toBe(add(d, -wd(d)))
    }
    const s = weekStrip('2026-03-29', [{ date: '2026-03-23', done: false }, { date: '2026-03-23', done: true }, { date: '2026-03-30', done: true }], ['2026-03-23', '2026-03-23', '2026-03-23', '2026-03-29'])
    expect(s.days[0].date).toBe('2026-03-23')
    expect([s.planned, s.done]).toEqual([2, 4])
    expect(weekStrip(TODAY, null, []).planned).toBeNull()
    const w = [{ day: '2026-03-23', durationMin: 40 }, { day: '2026-03-29', durationMin: 25 }, { day: '2026-03-30', durationMin: 99 }, { day: '2026-03-25', durationMin: null }]
    near(weekMinutes('2026-03-25', w), 65, 0)
    expect(weekMinutes('2026-03-25', [])).toBeNull()
  })

  test('C-64 Schwerpunkte: Reihenfolge, Obergrenze, Wiedervorlage', () => {
    const f = (priority: number, closedAt: string | null = null, reviewAt: string | null = null): Any => ({ priority, closedAt, reviewAt, createdAt: '2026-01-01' })
    expect(activeFocuses([f(3), f(1), f(2, 'x')]).map((x) => x.priority)).toEqual([1, 3])
    expect(canAddFocus([f(1), f(2)])).toBe(true)
    expect(canAddFocus([f(1), f(2), f(3)])).toBe(false)
    expect(canAddFocus(Array(60).fill(f(1, 'x')))).toBe(false)
    expect(reviewDue(f(1, null, TODAY), `${TODAY}T23:00:00Z`)).toBe(true)
    expect(reviewDue(f(1, null, add(TODAY, 1)), TODAY)).toBe(false)
    expect(reviewDue(f(1), TODAY)).toBe(false)
  })

  test('C-65 Wiederholungstempo: Referenz aus den ersten zwei, Band aus Messunsicherheit', () => {
    const rep = (index: number, con: number, rom: number): Any => ({ index, timed: true, concentricS: con, eccentricS: 2 * con, phase1S: 2 * con, upS: con, romDeg: rom, speed: 90 / con, peakSpeed: 150 / con })
    const bands: Any = { pct: { concentricS: 5, eccentricS: 5, totalS: 5, meanVel: 5, peakVel: 5 }, romU: 3, fps: 30, noise: 1 }
    const rule: Any = { firstPhase: 'eccentric' }
    const r = rng(67)
    for (let k = 0; k < 200; k++) {
      const [a, b, c] = [int(r, 80, 120) / 100, int(r, 80, 120) / 100, int(r, 60, 180) / 100]
      const rom = int(r, 80, 100)
      const got = assessTempo({ rule, reps: [rep(1, a, 90), rep(2, b, 90), rep(3, c, rom)], bands })
      const ref = (a + b) / 2
      const u = Math.round(Math.max(5, (50 * Math.abs(a - b)) / ref) + 5)
      const d = Math.round((100 * (c - ref)) / ref)
      const ch = got.changes.concentricS!
      near(ch.ref, r2(ref), 0.0051)
      near(ch.deltaPct, d, 0)
      near(ch.uPct, u, 0)
      near(got.rom!.delta, rom - 90, 1e-9)
      near(got.rom!.u, 6, 1e-9)
      const romDir = Math.abs(rom - 90) > 6
      expect(got.verdict).toBe(romDir ? (rom < 90 ? 'romReduced' : 'romIncreased') : Math.abs(d) <= u ? 'within' : d > 0 ? 'concentricLonger' : 'faster')
    }
    near(repTempo(rep(1, 1.234, 90)).totalS, 3.7, 1e-9)
    expect(repTempo({ ...rep(1, 1, 90), timed: false }).totalS).toBeNull()
    expect(assessTempo({ rule, reps: [], bands }).verdict).toBe('none')
    expect(assessTempo({ rule, reps: [rep(1, 1, 90), rep(2, 1, 90), rep(3, 1, 90)], bands: null }).verdict).toBe('unknown')
  })
})

// =====================================================================
// Hantelbahn und Gang: nur Formeln
// =====================================================================
test.describe('Bewegung', () => {
  test('C-66 Entzerrung der Scheibe und Fehlerband der Geschwindigkeit', () => {
    for (const ratio of [0.5, 0.8, 0.96])
      for (const angle of [0, 0.4, 1.2, Math.PI / 2]) {
        const p = perspectiveOf({ axisRatio: ratio, axisAngle: angle })
        near(p.tiltDeg, 90 - (Math.asin(ratio) * 180) / Math.PI, 1e-9)
        const [a, b, c, d] = unprojectMatrix(p)
        // grosse Halbachse bleibt, kleine wird auf Kreisradius gestreckt
        const u = [Math.cos(angle), Math.sin(angle)]
        const v = [-Math.sin(angle) * ratio, Math.cos(angle) * ratio]
        near(a * u[0] + b * u[1], u[0], 1e-12)
        near(c * u[0] + d * u[1], u[1], 1e-12)
        near(Math.hypot(a * v[0] + b * v[1], c * v[0] + d * v[1]), 1, 1e-12)
      }
    expect(unprojectMatrix(perspectiveOf({ axisRatio: 0.98, axisAngle: 1 }))).toEqual([1, 0, 0, 1])
    for (const fps of [30, 60, 120])
      for (const scale of [0.01, 0.05])
        for (const dur of [0.02, 0.5, 2])
          for (const travel of [100, 400]) {
            const want = 0.02 + 1.96 * Math.hypot(scale, 0.5 / fps / Math.max(0.05, dur), (Math.SQRT2 * 1.5) / travel)
            near(velocityErrRel95({ fps, scaleRelErr: scale, noisePx: 1.5, durationS: dur, travelPx: travel }), want, 1e-12)
          }
    const s = compareLoads([{ loadKg: 100, meanVelocity: 0.5, errRel95: 0.1 }, { loadKg: 80, meanVelocity: 0.8, errRel95: 0.05 }])
    near(s.steps[0].deltaV, -0.3, 1e-12)
    near(s.steps[0].band, Math.hypot(0.04, 0.05), 1e-12)
    expect(s.steps[0].withinNoise).toBe(false)
    expect(compareLoads([]).steps).toEqual([])
  })

  test('C-67 Hantelbahn: Weg, mittlere und Spitzengeschwindigkeit, seitliche Abweichung, Verlust', () => {
    const fps = 120
    const pxPerM = 500
    const D = 0.6
    const side = 0.04
    const ups = [0.8, 1.0, 1.2]
    const yM: number[] = []
    const xM: number[] = []
    const vy: number[] = []
    const push = (n: number, f: (s: number) => [number, number, number]) => {
      for (let i = 0; i < n; i++) {
        const [x, y, v] = f(i / n)
        xM.push(x)
        yM.push(y)
        vy.push(v)
      }
    }
    push(60, () => [0, D, 0])
    for (const T of ups) {
      push(120, (s) => [0, (D * (1 + Math.cos(Math.PI * s))) / 2, (-D * Math.PI * Math.sin(Math.PI * s)) / 2])
      push(60, () => [0, 0, 0])
      push(Math.round(T * fps), (s) => [side * Math.sin(Math.PI * s), (D * (1 - Math.cos(Math.PI * s))) / 2, (D * Math.PI * Math.sin(Math.PI * s)) / 2 / T])
      push(60, () => [0, D, 0])
    }
    const n = yM.length
    const track: Any = {
      t: yM.map((_, i) => i / fps),
      raw: yM.map(() => ({})),
      x: xM.map((x) => 400 + x * pxPerM),
      y: yM.map((y) => 800 - y * pxPerM),
      vx: Array(n).fill(0),
      vy: vy.map((v) => -v * pxPerM),
      velNoisePx: NaN,
      width: 800,
      height: 1000,
      pxPerM,
      scaleRelErr: 0.01,
      platePx: 200,
      axisRatio: 1,
      axisAngle: 0,
      detectedShare: 1,
      confusionShare: 0,
      noisePx: 0.5,
      fps,
      edgeShare: 0,
    }
    const got = analyzeBarPath(track)
    expect(got.reps).toHaveLength(3)
    got.reps.forEach((rep, i) => {
      const T = ups[i]
      near(rep.travelM, D, D * 0.02, 'Weg')
      near(rep.meanVelocity, D / T, (D / T) * 0.04, 'mittel')
      near(rep.peakVelocity, (Math.PI * D) / 2 / T, 1e-6, 'spitze')
      near(rep.lateralSpanCm, 100 * side, 0.01)
      near(rep.lateralMaxCm, 100 * side, 0.01)
      near(rep.lateralRelPct, (100 * side) / rep.travelM, 0.02)
    })
    const v = got.reps.map((r) => r.meanVelocity)
    near(got.velocityLoss?.percent, (1 - v[2] / v[0]) * 100, 1e-9)
    near(got.velocityLoss?.percent, (1 - 0.8 / 1.2) * 100, 1.5)
    near(got.reps[1].relativePct, (v[1] / v[0]) * 100, 1e-9)
    // Band: nur die nicht gemeinsamen Anteile (Zeit und Rauschen) zweier Wiederholungen
    const own = (i: number) => Math.hypot(0.5 / fps / got.reps[i].concentricS, (Math.SQRT2 * 0.5) / (got.reps[i].travelM * pxPerM))
    near(got.velocityLoss?.bandPct, 196 * Math.hypot(own(0), own(2)) * (v[2] / v[0]), 1e-9)
  })

  test('C-68 Gang: Winkel aus Punkten', () => {
    const P = (len: number, degFromDown: number) => ({ x: len * Math.sin((degFromDown * Math.PI) / 180), y: -len * Math.cos((degFromDown * Math.PI) / 180) })
    const o = { x: 0, y: 0 }
    for (let a = -170; a <= 170; a += 10) {
      near(segmentAngle(o, P(2, a)), a, 1e-9)
      near(Math.abs(uprightAngle(o, P(1, 180 - a))), Math.abs(a), 1e-9)
    }
    for (let thigh = -30; thigh <= 60; thigh += 15)
      for (let flex = 0; flex <= 140; flex += 20) {
        const knee = P(1, thigh)
        const s = P(1, thigh - flex) // Unterschenkel nach hinten
        const ankle = { x: knee.x + s.x, y: knee.y + s.y }
        near(jointFlexion(o, knee, ankle), flex, 1e-9)
        near(interiorAngle(o, knee, ankle), 180 - flex, 1e-9)
      }
    near(uprightAngle(o, { x: 1, y: 1 }), 45, 1e-9)
    expect(Number.isNaN(segmentAngle(o, o))).toBe(true)
  })

  test('C-69 Gang: periodischer Bewegungsumfang (Ausgleichsreihe)', () => {
    const r = rng(68)
    for (let k = 0; k < 30; k++) {
      const [a, b, A, B] = [int(r, -20, 20), int(r, -5, 5), int(r, 5, 30), int(r, 0, 10)]
      const f = (x: number) => A * Math.cos(2 * Math.PI * x) + B * Math.sin(4 * Math.PI * x)
      const t = [...Array(61).keys()].map((i) => 1 + (i / 60) * 0.7)
      const y = t.map((v) => a + b * ((v - 1) / 0.7 - 0.5) + f((v - 1) / 0.7))
      let lo = Infinity
      let hi = -Infinity
      for (let i = 0; i <= 20000; i++) {
        lo = Math.min(lo, f(i / 20000))
        hi = Math.max(hi, f(i / 20000))
      }
      near(periodicRange(t, y, t[0], t[60]), hi - lo, (hi - lo) * 0.001)
    }
    expect(Number.isNaN(periodicRange([0, 1], [1, 2], 0, 1))).toBe(true)
  })

  test('C-70 Gang: Schrittzeiten, Seitenunterschied, Streuung', () => {
    const r = rng(69)
    for (let k = 0; k < 50; k++) {
      let t = 0
      const steps: Any[] = []
      const d: Record<string, number[]> = { L: [], R: [] }
      const n = int(r, 9, 20)
      for (let i = 0; i < n; i++) {
        const side = i % 2 ? 'R' : 'L'
        steps.push({ side, tContact: t, tCoarse: null })
        const dur = (side === 'L' ? 0.36 : 0.33) + int(r, -10, 10) / 1000
        if (i < n - 1) d[side].push(dur)
        t += dur
      }
      const got = stepTiming(steps, 0.345)
      const all = [...d.L, ...d.R]
      const m = avg(all)
      const sd = Math.sqrt(sum(all.map((x) => (x - m) ** 2)) / (all.length - 1))
      expect(got.n).toBe(all.length)
      near(got.asymmetryPct, (100 * (avg(d.L) - avg(d.R))) / m, 1e-9)
      near(got.sdMs, 1000 * sd, 1e-6)
      near(got.cvPct, (100 * sd) / m, 1e-9)
    }
    // exaktes Raster ohne Streuung: Band 0
    const exact: Any[] = [...Array(10).keys()].map((i) => ({ side: i % 2 ? 'R' : 'L', tContact: Math.floor(i / 2) * 0.7 + (i % 2) * 0.37, tCoarse: null }))
    const e = stepTiming(exact, 0.35)
    near(e.asymmetryStat95, 0, 1e-6)
    near(e.asymmetryPct, (100 * (0.37 - 0.33)) / ((5 * 0.37 + 4 * 0.33) / 9), 1e-9)
    expect(Number.isNaN(stepTiming([], 0.35).asymmetryPct)).toBe(true)
  })

  test('C-71 Gang: Bänder (t-Verteilung) und Vergleiche', () => {
    for (const n of [2, 3, 5, 10, 25]) near(meanBand(0.4, 2, n), Math.hypot(0.4, (t975(n - 1) * 2) / Math.sqrt(n)), 2e-3)
    near(meanBand(0.4, 2, 1), 0.4, 1e-12)
    expect(Number.isNaN(meanBand(undefined, 2, 5))).toBe(true)
    const r = rng(70)
    for (let k = 0; k < 40; k++) {
      const a = [...Array(int(r, 3, 8))].map(() => int(r, 160, 180))
      const b = [...Array(int(r, 3, 8))].map(() => int(r, 160, 190))
      const se2 = (v: number[]) => sum(v.map((x) => (x - avg(v)) ** 2)) / (v.length - 1) / v.length
      const got = compareSections(a, b, 2)!
      near(got.diff, avg(b) - avg(a), 1e-9)
      near(got.threshold, Math.max(2, 1.96 * Math.sqrt(se2(a) + se2(b))), 1e-9)
    }
    expect(compareSections([1, 2], [1, 2, 3])).toBeNull()
    const prof = (value: number, band: number): Any => ({ metrics: new Proxy({}, { get: (_t, m) => (m === 'cadence' ? { shown: true, value, band, unit: 'spm' } : { shown: false }) }) })
    const c = compareProfiles(prof(170, 3), prof(176, 4))
    expect(c).toHaveLength(1)
    near(c[0].threshold, 5, 1e-12)
    expect(c[0].beyondError).toBe(true)
  })
})

// =====================================================================
// Gangprofil: abgeleitete Werte aus einem gebauten Profil
// =====================================================================
test.describe('Gangprofil', () => {
  const sd1 = (v: number[]) => Math.sqrt(sum(v.map((x) => (x - avg(v)) ** 2)) / (v.length - 1))
  const BAND: Any = { cadence95: 3, contactMean95Ms: 4, strikeMean95: 1.5, strikeStep95: 3, kin: { kneeContact: 2, pelvisRangeRel: 0.004 }, stepSd95Ms: 25, stepAsym95: 4 }
  const analysis = (cad: number, contacts: number[], angles: number[], extra: Any = {}): Any => ({
    ok: true,
    frameRate: 240,
    effectiveFrameRate: 240,
    duration: 8,
    obliqueRatio: 0.1,
    uncertainLegShare: 0,
    swappedFrames: 0,
    nearSide: 'L',
    stepTime: 60 / cad,
    cadence: { value: cad, contacts: contacts.length },
    steps: contacts.map((c, i) => ({ side: i % 2 ? 'R' : 'L', scored: true, contactTime: c, strikeAngle: angles[i], tContact: (i * 60) / cad, tCoarse: (i * 60) / cad })),
    ...extra,
  })
  const profile = (a: Any, over: Any = {}, speed: number | null = 3.4, band: Any = BAND, kin: Any = null) =>
    gaitProfile({ view: 'side', fps: a.effectiveFrameRate, seekTiming: false, speedMs: speed, side: { analysis: a, report: gaitReport(a, band, { speedMs: speed }), band, kin }, ...over })
  const val = (p: Any, m: string) => {
    expect(p.metrics[m].shown, `${m}: ${p.metrics[m].reason}`).toBe(true)
    return p.metrics[m]
  }
  const why = (p: Any, m: string) => (p.metrics[m].shown ? 'gezeigt' : p.metrics[m].reason)

  test('C-74 Flugzeit, Schrittlänge, Kontaktzeit, Aufsatzwinkel samt Bändern', () => {
    const r = rng(81)
    for (let k = 0; k < 120; k++) {
      const n = int(r, 3, 20)
      const cad = int(r, 1500, 2000) / 10
      const ct = [...Array(n)].map(() => int(r, 180, 300) / 1000)
      const ang = [...Array(n)].map(() => int(r, -50, 150) / 10)
      const v = int(r, 20, 60) / 10
      const p = profile(analysis(cad, ct, ang), {}, v)
      const c = 1000 * avg(ct)
      const cBand = Math.max(Math.hypot(4, (1960 * sd1(ct)) / Math.sqrt(n)), 1000 / 240)
      near(val(p, 'contactTime').value, c, 1e-9, 'Kontaktzeit')
      near(val(p, 'contactTime').band, cBand, 1e-9, 'Kontaktband')
      near(val(p, 'flightTime').value, 60000 / cad - c, 1e-9, 'Flugzeit')
      // Fehlerfortpflanzung: d(60000/f)/df = −60000/f²
      near(val(p, 'flightTime').band, Math.max(Math.hypot(cBand, (60000 / cad ** 2) * 3), 1000 / 240), 1e-9, 'Flugband')
      near(val(p, 'stepLength').value, (v * 60) / cad, 1e-9, 'Schrittlänge')
      near(val(p, 'stepLength').band, ((v * 60) / cad) * (3 / cad), 1e-9, 'Schrittlängenband')
      near(val(p, 'footStrike').value, avg(ang), 1e-9)
      near(val(p, 'footStrike').band, Math.hypot(1.5, (1.96 * sd1(ang)) / Math.sqrt(n)), 1e-9)
    }
    expect(why(profile(analysis(170, [0.2, 0.2, 0.2], [1, 1, 1]), {}, null), 'stepLength')).toBe('no_speed')
    expect(why(profile(analysis(170, [0.2, 0.2], [1, 1])), 'flightTime')).toBe('needs_contact')
    expect(why(profile(analysis(NaN, [0.2, 0.2, 0.2], [1, 1, 1])), 'stepLength')).toBe('too_few_contacts')
  })

  test('C-74b Streuungsanteil bei wenigen Kontakten deckt 95 % ab (M-C15)', () => {
    test.fail(true, 'Mangel M-C15: gait.ts rechnet mit 1,96 statt mit der t-Verteilung; bei 3 Kontakten deckt das Band rund 82 % ab')
    // Kettenfehler null: übrig bleibt allein die Streuung zwischen den Kontakten. Wahre Kontaktzeit 230 ms, Streuung 12 ms.
    const r = rng(815)
    const gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r())
    const band: Any = { ...BAND, contactMean95Ms: 0 }
    const N = 4000
    let hit = 0
    for (let k = 0; k < N; k++) {
      const ct = [0, 1, 2].map(() => 0.23 + 0.012 * gauss())
      const got: Any = gaitReport(analysis(170, ct, [2, 2, 2]), band, {}).contactTime
      expect(got.shown).toBe(true)
      if (Math.abs(got.valueMs - 230) <= got.bandMs) hit++
    }
    expect((100 * hit) / N).toBeGreaterThan(94)
  })

  test('C-74 ohne Fehlerband kein Wert: unruhiges Video, viele Störungen', async () => {
    const ct = [0.21, 0.22, 0.23, 0.22]
    const a = analysis(170, ct, [2, 3, 2, 3])
    const band = (noiseRel: number, conditions = {}) => errorBandForVideo(60, noiseRel, { runs: 2, probeRuns: 2, conditions } as Any)
    const ruhig = await band(0.01)
    expect(Number.isFinite(ruhig.cadence95)).toBe(true)
    for (const b of [await band(NaN), await band(0.5), await band(0.01, { dropShare: 0.51 }), await band(0.01, { lowVisShare: 0.61 }), await band(0.01, { jitter: 0.46 })]) {
      expect([b.noisePx, b.cadence95, b.strikeMean95, b.strikeStep95, b.contactMean95Ms].every(Number.isNaN)).toBe(true)
      const rep: Any = gaitReport(a, b, { speedMs: 3 })
      expect(['cadence', 'footStrike', 'stepLength'].map((k) => [k, rep[k].shown, rep[k].reason])).toEqual([['cadence', false, 'no_band'], ['footStrike', false, 'no_band'], ['stepLength', false, 'no_band']])
      expect(rep.contactTime.shown).toBe(false)
    }
    // An der Grenze selbst wird noch gerechnet.
    expect(Number.isFinite((await band(0.01, { dropShare: 0.5 })).noisePx)).toBe(true)
  })

  test('C-74 Perspektiv- und Bildratengrenzen', () => {
    const ct = [0.21, 0.22, 0.23, 0.22]
    const ang = [2, 3, 2, 3]
    const kin: Any = {
      near: {
        summary: new Proxy({}, { get: (_t, m) => (m === 'kneeContact' || m === 'kneeSwingMax' ? { n: 4, mean: 20, sd: 2 } : m === 'pelvisRangeRel' ? { n: 3, mean: 0.05, sd: 0.01 } : { n: 2, mean: 1, sd: 1 }) }),
        curves: {},
        toeOffPct: { mean: 38 },
        cycles: [],
      },
    }
    const at = (fps: number, oblique: number) => profile(analysis(170, ct, ang, { frameRate: fps, effectiveFrameRate: fps, obliqueRatio: oblique }), {}, 3, BAND, kin)
    const ok = at(240, 0.25)
    near(val(ok, 'kneeContact').value, 20)
    near(val(ok, 'kneeContact').band, Math.hypot(2, (t975(3) * 2) / Math.sqrt(4)), 2e-3)
    near(val(ok, 'pelvisRangeRel').value, 5, 1e-9)
    near(val(ok, 'pelvisRangeRel').band, 100 * Math.hypot(0.004, (t975(2) * 0.01) / Math.sqrt(3)), 2e-2)
    expect(why(ok, 'trunkMean')).toBe('too_few_cycles')
    expect(why(ok, 'footStrike')).toBe('gezeigt')
    const schraeg = at(240, 0.2501)
    expect([why(schraeg, 'footStrike'), why(schraeg, 'kneeContact'), why(schraeg, 'pelvisRangeRel')]).toEqual(['oblique', 'oblique', 'oblique'])
    expect([why(at(100, 0), 'contactTime'), why(at(99.9, 0), 'contactTime'), why(at(99.9, 0), 'flightTime')]).toEqual(['gezeigt', 'frame_rate', 'frame_rate'])
    expect([why(at(60, 0), 'kneeContact'), why(at(59.9, 0), 'kneeContact')]).toEqual(['gezeigt', 'frame_rate'])
    // von vorn: Beckenschiefstand mit Perspektivanteil. Annahme der App: Schulter/Rumpf höchstens 0,9, im Bild mindestens 0,65.
    const share = 0.9 / 0.65 - 1
    near(FRONTAL_PERSPECTIVE_SHARE, share, 1e-12)
    // Eigene Projektion: Hüftlinie um psi gedreht. Solange Schultern ab 0,65 zu sehen sind, deckt der Anteil die Vergrösserung.
    const rp = rng(74)
    let groesste = 0
    for (let k = 0; k < 20_000; k++) {
      const [schulter, psi, tilt] = [0.6 + 0.3 * rp(), (rp() * Math.PI) / 2, (0.5 + 12 * rp()) * (Math.PI / 180)]
      if (schulter * Math.cos(psi) < 0.65) continue
      const bild = Math.atan2(Math.sin(tilt), Math.cos(tilt) * Math.cos(psi))
      groesste = Math.max(groesste, bild / tilt - 1)
    }
    expect(groesste).toBeLessThanOrEqual(share)
    expect(groesste).toBeGreaterThan(0.3) // der frühere Anteil 0,19 reichte nicht
    const front = (hipRatio: number, speed: number | null = 3, shoulderRatio?: number) =>
      gaitProfile({
        view: 'front',
        fps: 60,
        seekTiming: false,
        speedMs: speed,
        hipRatio,
        shoulderRatio,
        frontal: { analysis: { frameRate: 60, cadence: { value: 168, contacts: 12 }, pelvicRange: { value: 8, n: 3 }, timing: null } as Any, band: { cadence95: 2.5, pelvic95: 1.2, stepSd95Ms: 30, stepAsym95: 5 } as Any },
      })
    const f = front(0.6)
    near(val(f, 'pelvicObliquity').band, Math.hypot(1.2, share * 8), 1e-12)
    near(val(f, 'stepLength').value, 3 / (168 / 60), 1e-12)
    near(val(f, 'stepLength').band, (3 / (168 / 60)) * (2.5 / 168), 1e-12)
    expect(why(front(0.25), 'pelvicObliquity')).toBe('view')
    expect([0.6499, 0.65, 0.9].map((s) => why(front(0.6, 3, s), 'pelvicObliquity'))).toEqual(['view', 'gezeigt', 'gezeigt'])
    expect(why(front(0.6, 0), 'stepLength')).toBe('no_speed')
    expect(why(f, 'contactTime')).toBe('view')
    expect(why(f, 'kneeContact')).toBe('view')
  })
})

// =====================================================================
// Hantelbahn: abgeleitete Aussagen
// =====================================================================
test.describe('Hantelbahn Ableitungen', () => {
  test('C-75 Verlustzeile, schnellste Wiederholung, Lastsatz, Speichern, Freigabe', () => {
    expect(barLossLine(null)).toEqual({ key: 'none' })
    expect(barLossLine({ percent: 0, bandPct: 5, withinNoise: true } as Any)).toEqual({ key: 'fastest' })
    expect(barLossLine({ percent: 4, bandPct: 5, withinNoise: true } as Any)).toEqual({ key: 'noise', band: 5 })
    expect(barLossLine({ percent: 12, bandPct: 5, withinNoise: false } as Any)).toEqual({ key: 'loss', percent: 12, band: 5 })
    const r = rng(82)
    for (let k = 0; k < 100; k++) {
      const reps: Any[] = [...Array(int(r, 1, 8))].map((_, i) => ({ index: i + 1, meanVelocity: int(r, 100, 1200) / 1000, errRel95: int(r, 2, 20) / 100, relativePct: int(r, -50, 1100) / 10.37, velocityOk: r() > 0.2 }))
      const ok = reps.filter((x) => x.velocityOk)
      const best = ok.length ? ok.reduce((a, b) => (b.meanVelocity > a.meanVelocity ? b : a)) : null
      expect(compareReps({ reps }).filter((x) => x.fastest).map((x) => x.index)).toEqual(best ? [best.index] : [])
      expect(loadSetFrom({ reps }, 80)).toEqual(best ? { loadKg: 80, meanVelocity: best.meanVelocity, errRel95: best.errRel95 } : null)
      const loss = { percent: int(r, 0, 400) / 9.3, bandPct: int(r, 0, 200) / 9.3, withinNoise: false }
      const e = barPathEntry({ fps: 59.94, reps, velocityLoss: loss } as Any, { id: 'i', now: `${TODAY}T10:00:00Z`, exerciseId: 'x', plateCm: 45, withAbsolute: true }).barPath
      expect([e.fps, e.reps]).toEqual([59.9, reps.length])
      expect(e.velocityLoss).toEqual({ percent: r1(loss.percent), bandPct: r1(loss.bandPct), withinNoise: false })
      const all = ok.length === reps.length
      expect(e.relativePct).toEqual(all ? reps.map((x) => r1(Math.max(0, x.relativePct))) : [])
      expect(e.meanVelocity).toEqual(all ? reps.map((x) => r2(x.meanVelocity)) : [])
    }
    for (const bad of [0, -1, 1000, NaN, Infinity]) expect(loadSetFrom({ reps: [{ meanVelocity: 1, errRel95: 0.1 } as Any] }, bad)).toBeNull()
    for (let stage = 0; stage <= 6; stage++)
      for (const state of ['reviewed', 'unreviewed'])
        for (const mode of ['off', 'live', 'preview']) {
          const valid = stage >= 5 && state === 'reviewed'
          const got = barPathRelease({ stage, review: { state } } as Any, mode as Any)
          expect(got.absolute).toBe(mode === 'off' ? 'hidden' : valid ? 'released' : mode === 'preview' ? 'preview' : 'hidden')
          expect(got.loadAdvice).toEqual({ allowed: false, reason: valid ? 'noRule' : 'notValidated' })
        }
    const ex = (equipment: string[], patterns: string[]) => barPathSuits({ equipment, patterns })
    expect([ex(['eq_barbell'], ['VERTICAL_PUSH']), ex(['eq_dumbbell'], ['VERTICAL_PUSH']), ex(['eq_barbell'], ['VERTICAL_PUSH', 'ISOMETRIC_FORCE']), ex(['eq_barbell'], [])]).toEqual([true, false, false, false])
  })
})

// =====================================================================
// Hinweisregeln an ihren Grenzen, über die Regel-Engine
// =====================================================================
test.describe('Hinweisregeln', () => {
  const ctx = (over: Any = {}): Any => ({
    today: TODAY,
    axes: [],
    results: [],
    assessments: [],
    profile: { sex: null, birthDate: null },
    diary: [],
    workouts: [],
    decisions: [],
    observations: [],
    meals: [],
    nutrition: {},
    can: () => true,
    ...over,
  })
  const hit = (c: Any, ruleId: string) => runInsights(c, []).active.filter((i) => i.ruleId === ruleId)

  test('C-76 Versorgung unter der Spanne und Magenbeschwerden: ab 2 in 14 Tagen', () => {
    const d = (ago: number, extra: Any) => entry(add(TODAY, -ago), [session(100, 5, extra)])
    const low = { carbsG: 49 } // 49·60/100 = 29,4 → 29 g/h unter 30
    const ok = { carbsG: 50 } // 30 g/h
    const id = 'fueling_below_plan'
    expect(hit(ctx({ diary: [d(0, low)] }), id)).toHaveLength(0)
    expect(hit(ctx({ diary: [d(0, low), d(13, low)] }), id)[0].values).toEqual({ count: 2, perHour: 29 })
    expect(hit(ctx({ diary: [d(0, low), d(14, low)] }), id)).toHaveLength(0)
    expect(hit(ctx({ diary: [d(0, low), d(1, ok)] }), id)).toHaveLength(0)
    near(hit(ctx({ diary: [d(0, low), d(1, low)] }), id)[0].confidence, 0.6)
    near(hit(ctx({ diary: [d(0, low), d(1, low), d(2, low)] }), id)[0].confidence, 0.8)
    expect(hit(ctx({ diary: [d(0, low), d(1, low)], can: (f: string) => f !== 'nutrition' }), id)).toHaveLength(0)
    const gi = 'gi_issue_pattern'
    expect(hit(ctx({ diary: [d(0, { giScore: 2 }), d(13, { giScore: 3 })] }), gi)[0].values.count).toBe(2)
    expect(hit(ctx({ diary: [d(0, { giScore: 2 }), d(1, { giScore: 1 })] }), gi)).toHaveLength(0)
    expect(hit(ctx({ diary: [d(0, { giScore: 2 }), d(14, { giScore: 3 })] }), gi)).toHaveLength(0)
    const key = `${gi}:all`
    const c = ctx({ diary: [d(0, { giScore: 2 }), d(1, { giScore: 2 })] })
    const state = (until: string): Any => [{ key, dismissedAt: 'x', acknowledgedAt: null, cooldownUntil: until }]
    expect(runInsights(c, state(TODAY)).suppressed).toBe(1)
    expect(runInsights(c, state(add(TODAY, -1))).active.map((i) => i.key)).toContain(key)
  })

  test('C-76 Gewichtsrate: zwei Wochen auf derselben Seite ausserhalb der Spanne', () => {
    const weeks = (w: number[]) => w.flatMap((kg, i) => [0, 1].map((j) => entry(add(TODAY, -7 * i - j), [], { weightKg: kg })))
    const go = (w: number[], band: Any = { minPctWeek: -1, maxPctWeek: -0.5 }, birthDate: string | null = '1990-01-01') => hit(ctx({ diary: weeks(w), nutrition: { weightRateBand: band }, profile: { sex: null, birthDate } }), 'weight_rate_outside_target')
    const got = go([98, 99.5, 101]) // −1,5 % und −1,5 %
    expect(got.map((g) => g.subject)).toEqual(['below'])
    expect([got[0].values.rate, got[0].values.previous]).toEqual([r1((98 / 99.5 - 1) * 100), r1((99.5 / 101 - 1) * 100)])
    expect(go([99, 100, 101])).toHaveLength(0) // −1,0 % genau an der Grenze
    expect(go([100, 100, 100]).map((g) => g.subject)).toEqual(['above'])
    expect(go([98, 99.5, 100.2])).toHaveLength(0) // Vorwoche −0,7 % innerhalb
    expect(go([100, 99, 100])).toHaveLength(0) // Seiten wechseln
    expect(go([98, 99.5])).toHaveLength(0)
    expect(go([98, 99.5, 101], null)).toHaveLength(0)
    // Schutzregel: nur mit belegtem Alter ab 18, ab dem Geburtstag selbst.
    const [y, rest] = [Number(TODAY.slice(0, 4)), TODAY.slice(4)]
    expect(go([98, 99.5, 101], undefined, `${y - 18}${rest}`)).toHaveLength(1)
    expect(go([98, 99.5, 101], undefined, add(`${y - 18}${rest}`, 1))).toHaveLength(0)
    expect(go([98, 99.5, 101], undefined, null)).toHaveLength(0)
  })

  const circuit = (values: number[]) => values.map((v, i) => result('fatigue_circuit_4x30s', add(TODAY, -100 + i), { repsSet1: 1000, repsSet4: v }, { score: 1 }))

  test('C-76 Durability: beide jüngsten Werte mindestens einen Ableseschritt neben dem Median', () => {
    const base = [800, 800, 800, 800]
    const n = (v: number[], id: string) => hit(ctx({ results: circuit(v) }), id)
    // Ohne eigene Streuung gilt ein Ableseschritt: 100 / 1000 = 0,1 Punkte.
    expect(n([...base, 797, 797], 'durability_worsened')[0].values).toEqual({ latest: 79.7, baseline: 80, detectable: 0.1 })
    expect(n([...base, 800, 800], 'durability_worsened')).toHaveLength(0)
    expect(n([...base, 800, 700], 'durability_worsened')).toHaveLength(0)
    expect(n([800, 800, 800, 700, 700], 'durability_worsened')).toHaveLength(0) // Grundlinie zu kurz
    expect(n([...base, 803, 803], 'durability_improved')).toHaveLength(1)
    expect(n([...base, 800, 800], 'durability_improved')).toHaveLength(0)
    near(n([...base, 700, 700], 'durability_worsened')[0].confidence, 0.6)
    near(n([800, 800, ...base, 700, 700], 'durability_worsened')[0].confidence, 0.8)
    expect(hit(ctx({ results: circuit([...base, 700, 700]), can: (f: string) => f !== 'durability' }), 'durability_worsened')).toHaveLength(0)
  })

  const sim = (i: number, run78: number, station: number) => {
    const v: Record<string, number> = {}
    for (let k = 1; k <= 8; k++) v[`run${k}Seconds`] = k >= 7 ? run78 : 300
    HYROX_STATIONS.forEach((st, k) => (v[`${st}Seconds`] = k === 0 ? station : 200))
    return result('hyrox_simulation', add(TODAY, -100 + i), v, { score: sum(Object.values(v)) })
  }

  test('C-76 Wettkampfsimulation: Laufabfall, Kampfabfall, langsamere Station', () => {
    const sims = (n: number, last: [number, number], prev: [number, number] = [300, 200]) => [...[...Array(n)].map((_, i) => sim(i, prev[0], prev[1])), sim(n, last[0], last[1])]
    // n frühere mit 200 s, dann die zwei jüngsten.
    const st = (n: number, second: number, last: number) => hit(ctx({ results: [...[...Array(n)].map((_, i) => sim(i, 300, 200)), sim(n, 300, second), sim(n + 1, 300, last)] }), 'hyrox_station_slower')
    expect(st(4, 206, 206)).toHaveLength(0) // genau 3 %
    expect(st(4, 207, 207)[0].values).toEqual({ station: HYROX_STATIONS[0], delta: 3.5, detectable: 3 })
    expect(st(4, 207, 207)[0].evidence).toHaveLength(2)
    expect(st(4, 200, 250)).toHaveLength(0) // die zweitjüngste bestätigt nicht
    expect(st(4, 250, 200)).toHaveLength(0)
    expect(st(3, 250, 250)).toHaveLength(0) // fünf Simulationen reichen nicht
    near(st(5, 207, 207)[0].confidence, 0.6)
    near(st(6, 207, 207)[0].confidence, 0.8)
    // Erhalt = 300 / Lauf 7+8: 100 % Grundlinie; Ableseschritt 1 s = 0,3 Punkte.
    const decay = (run78: number) => hit(ctx({ results: [...sims(3, [300, 200]), sim(10, run78, 200), sim(11, run78, 200)] }), 'hyrox_run_decay')
    expect(decay(310)[0].values).toEqual({ latest: 96.8, baseline: 100, detectable: 0.3 })
    expect(decay(300)).toHaveLength(0)
    const fight = (last: number) => hit(ctx({ results: [800, 800, 800, 800, last, last].map((v, i) => result('combat_rounds', add(TODAY, -60 + i), { round1Actions: 1000, round2Actions: 900, round3Actions: v }, { score: 1 })) }), 'combat_round_decay')
    expect(fight(797)).toHaveLength(1)
    expect(fight(800)).toHaveLength(0)
    expect(hit(ctx({ results: circuit([800, 800, 800, 800, 700, 700]) }), 'combat_round_decay')).toHaveLength(0)
  })

  const weeksLoad = (now: number) => [now, 1000, 1000, 1000, 1000].flatMap((total, w) => [0, 1, 2, 3, 4, 5, 6].map((i) => entry(add(TODAY, -7 * w - i), [session(i === 0 ? total - 6 : 1, 1)])))

  test('C-76 Lastsprung und Lastsprung mit Erholungsmarkern', () => {
    expect(hit(ctx({ diary: weeksLoad(1300) }), 'load_spike_review')).toHaveLength(0)
    const got = hit(ctx({ diary: weeksLoad(1301) }), 'load_spike_review')[0]
    expect(got.values).toEqual({ load: 1301, typical: 1000, pct: 30 })
    near(got.confidence, 1, 1e-12)
    const marked = (fields: Any) => weeksLoad(1600).map((e) => ({ ...e, ...(jdn(TODAY) === jdn(e.day) ? fields : { sleepHours: 8, sleepQuality: 4 }) }))
    expect(hit(ctx({ diary: marked({ sleepHours: 5, sleepQuality: 4 }) }), 'load_plus_recovery')).toHaveLength(0)
    expect(hit(ctx({ diary: marked({ sleepHours: 5, sleepQuality: 1 }) }), 'load_plus_recovery')[0].values).toEqual({ pct: 60, markers: 2 })
  })

  test('C-76 Abweichung an 3 von 4 Tagen; lückenhaftes Tagebuch; keine Plateau-Meldung', () => {
    const sleep = (low: number) => [...Array(20).keys()].map((i) => entry(add(TODAY, -i), [], { sleepHours: i < low ? 4 : 8 }))
    expect(hit(ctx({ diary: sleep(3) }), 'sleep_deviation')[0].values).toEqual({ days: 3, of: 4 })
    expect(hit(ctx({ diary: sleep(2) }), 'sleep_deviation')).toHaveLength(0)
    const obs = (key: string, high: number, val: number) => [...Array(20).keys()].map((i) => ({ key, observedAt: `${add(TODAY, -i)}T12:00:00.000Z`, value: i < high ? val : 50 }) as Any)
    expect(hit(ctx({ observations: obs('hrv_rmssd_ms', 3, 20) }), 'hrv_deviation')).toHaveLength(1)
    expect(hit(ctx({ observations: obs('hrv_rmssd_ms', 2, 20) }), 'hrv_deviation')).toHaveLength(0)
    expect(hit(ctx({ observations: obs('resting_hr_bpm', 3, 60) }), 'rhr_deviation')).toHaveLength(1)
    expect(hit(ctx({ observations: obs('resting_hr_bpm', 3, 40) }), 'rhr_deviation')).toHaveLength(0)
    const sparse = (filled: number, oldest: number) => [...[...Array(filled).keys()].map((i) => entry(add(TODAY, -i), [], { sleepHours: 7 })), entry(add(TODAY, -oldest), [], { sleepHours: 7 })]
    expect(hit(ctx({ diary: sparse(5, 13) }), 'data_incomplete')[0].values.pct).toBe(Math.round((6 / 14) * 100))
    expect(hit(ctx({ diary: sparse(6, 13) }), 'data_incomplete')).toHaveLength(0)
    expect(hit(ctx({ diary: sparse(2, 12) }), 'data_incomplete')).toHaveLength(0)
    // «Kein erkennbarer Unterschied» ist der Normalfall und keine Meldung mehr.
    const lifts = [0, 9, 28, 33, 38, 43].map((ago, i) => ({ id: `p${i}`, day: add(TODAY, -ago), createdAt: `${add(TODAY, -ago)}T10:00:00Z`, exercises: [{ exerciseKey: 'back_squat', customName: '', sets: [{ id: `q${i}`, weightKg: 100, reps: 1, rir: null }] }] }) as Any)
    expect(tr.blockCompare(lifts, 'back_squat', TODAY).verdict).toBe('within_noise')
    expect(runInsights(ctx({ workouts: lifts }), []).active.filter((i) => /plateau|e1rm/.test(`${i.ruleId} ${i.whyNow}`))).toHaveLength(0)
  })
})

// =====================================================================
// Wochenrückblick, Wochenbericht, Schwerpunkt-Ergebnis
// =====================================================================
test.describe('Rückblick und Bericht', () => {
  const asOf = new Date(`${TODAY}T12:00:00.000Z`)
  const series = (slug: string, values: number[], lastAgo = 1) => values.map((v, i) => result(slug, add(TODAY, -(i === values.length - 1 ? lastAgo : 200 - 30 * i)), {}, { score: v }))
  const JUMP = [2.0, 2.01, 1.99, 2.0, 2.2]
  const RUN = [1300, 1302, 1298, 1300, 1235]
  const settings: Any = { remindersEnabled: true, reminderIntervalDays: { standing_broad_jump: 28, run_5k: 28, cooper_12min: 28 } }

  test('C-77 bester Fortschritt und überfällige Tests', () => {
    const results = [...series('standing_broad_jump', JUMP), ...series('run_5k', RUN), result('cooper_12min', add(TODAY, -28), {}, { score: 2800 })]
    const got = weekReview({ diary: [], results, reminders: settings }, asOf)
    expect(got.results).toBe(2)
    expect(got.win!.slug).toBe('standing_broad_jump') // +10 % vor +5 % (schneller)
    near(got.win!.report.changePercent, 10, 1e-9)
    const limit = ownLimit(JUMP.slice(0, 4))
    near(got.win!.report.detectablePercent, r1((limit / 2) * 100), 1e-9)
    const run = weekReview({ diary: [], results: series('run_5k', RUN), reminders: settings }, asOf)
    near(run.win!.report.changePercent, 5, 1e-9)
    expect(weekReview({ diary: [], results: series('run_5k', [1300, 1302, 1298, 1300, 1299]), reminders: settings }, asOf).win).toBeNull()
    expect(got.overdue.map((o) => [o.slug, o.overdueDays])).toEqual([['cooper_12min', 0]])
    expect(weekReview({ diary: [], results: [result('cooper_12min', add(TODAY, -27), {}, { score: 2800 })], reminders: settings }, asOf).overdue).toEqual([])
    expect(weekReview({ diary: [], results, reminders: { ...settings, remindersEnabled: false } }, asOf).overdue).toEqual([])
  })

  test('C-77 Wochenbericht: Zahlen, Blockfakt und Empfängerfilter', () => {
    const diary = [...Array(35).keys()].map((i) => entry(add(TODAY, -i), [session(60 + i, 5)], { energy: 3 }))
    const block: Any = { status: 'active', updatedAt: TODAY, startDay: add(TODAY, -9), weeks: 4, rotation: false, sessions: [{ id: 'a', day: 1, weekFrom: 1, weekTo: null }, { id: 'b', day: 3, weekFrom: 1, weekTo: null }], completions: [{ sessionId: 'a', day: TODAY }], adjustments: [] }
    const input: Any = { athlete: { profile: { sex: null, birthDate: null, sportId: null, reminderIntervalDays: {}, weeklyTarget: { sessions: null, loadAU: null } }, results: [], workouts: [], diary }, reminders: settings, trainingBlocks: [block] }
    const week = sum([...Array(7).keys()].map((i) => (60 + i) * 5))
    const prior = sum([...Array(28).keys()].map((i) => (67 + i) * 5))
    const all = weeklyReport(input, 'athlete', asOf)
    const f = (k: string) => all.facts.find((x) => x.key === k)!.params
    expect(f('load')).toEqual({ week, mean: r1(prior / 4) })
    expect(f('checkins')).toEqual({ days: 7 })
    expect(f('block')).toEqual({ week: 2, weeks: 4, done: 1, planned: 2 })
    const keys = all.facts.map((x) => x.key)
    expect(keys.indexOf('block')).toBe(keys.length - 2)
    expect(keys[keys.length - 1].startsWith('next')).toBe(true)
    expect(weeklyReport(input, 'parents', asOf).facts.map((x) => x.key)).toEqual(keys.filter((k) => k !== 'checkins'))
    expect(weeklyReport(input, 'association', asOf).facts.map((x) => x.key)).toEqual(keys.filter((k) => !['checkins', 'load', 'block'].includes(k)))
    const withGoal = { ...input, athlete: { ...input.athlete, profile: { ...input.athlete.profile, weeklyTarget: { sessions: 5, loadAU: null } } } }
    expect(weeklyReport(withGoal, 'athlete', asOf).facts.find((x) => x.key === 'plan')!.params).toEqual({ sessions: 7, sessionsTarget: 5, load: week, loadTarget: -1 })
    expect(weeklyReport(withGoal, 'association', asOf).facts.some((x) => x.key === 'plan')).toBe(false)
  })

  test('C-77 Schwerpunkt-Ergebnis: jüngste Messung der Dimension nach dem Anlegen', () => {
    const dimension = Object.keys(getTest('standing_broad_jump')!.dimensionMetrics)[0]
    const results = series('standing_broad_jump', JUMP)
    const focus: Any = { dimension, createdAt: `${add(TODAY, -100)}T00:00:00.000Z` }
    const got = focusOutcome(focus, results)
    expect(got.result!.id).toBe(results[4].id)
    near(got.change!.changePercent, 10, 1e-9)
    expect(got.change!.verdict).toBe('better')
    expect(focusOutcome({ ...focus, createdAt: `${TODAY}T23:00:00.000Z` }, results)).toEqual({ result: null, change: null })
    expect(focusOutcome({ ...focus, dimension: null }, results)).toEqual({ result: null, change: null })
  })
})

test('M-C12: «mehr als 5 in Reserve» übersteht das Schema, eine ältere App behält den Satz', () => {
  const set = { id: 's1', weightKg: 100, reps: 5, rir: null, rirOver5: true }
  expect(workoutSetSchema.parse(set).rirOver5).toBe(true)
  // Die ältere Fassung kennt das Feld nicht: sie übergeht es und behält den Satz.
  const old = workoutSetSchema.omit({ rirOver5: true }).parse(set)
  expect(old).toMatchObject({ id: 's1', weightKg: 100, reps: 5, rir: null })
})

test('M-C12: Import mit RPE unter 5 heisst «mehr als 5 in Reserve»; fehlende Reserve ist als Annahme markiert', () => {
  const csv = ['"Date","Workout Name","Duration","Exercise Name","Set Order","Weight","Reps","Distance","Seconds","Notes","Workout Notes","RPE"',
    '"2026-12-01 10:00:00","A","1h","Squat (Barbell)","1","100","5","0","0","","","3"'].join('\n')
  expect(parseWorkoutExport(csv)!.workouts[0].exercises[0].sets[0]).toMatchObject({ rir: null, rirOver5: true })
  const w = (rir: number | null) => ({ id: `w${rir}`, day: '2026-12-01', exercises: [{ id: 'e', exerciseKey: 'back_squat', customName: '', sets: [{ id: 's', weightKg: 100, reps: 5, rir }] }] }) as never
  expect(exerciseSummary([w(null)])[0].noReserve).toBe(true)
  expect(exerciseSummary([w(0)])[0].noReserve).toBe(false)
})

test('M-C12: ein angetippter Wert geht der Marke vor, nach dem Abwählen gilt sie wieder', () => {
  const set = { weightKg: 100, reps: 5, rirOver5: true }
  expect(e1rmReliable({ ...set, rir: null })).toBe(false)
  expect(e1rmReliable({ ...set, rir: 3 })).toBe(true)
})

test('M-C12: ein Bestand der Version 51 kommt samt Sätzen auf Version 52 an, ohne Lücke in der Kette', () => {
  MIGRATIONS.forEach((m, i) => { if (i > 0) expect(m.from, m.describe).toBe(MIGRATIONS[i - 1].to) })
  expect(MIGRATIONS.at(-1)!.to).toBe(CURRENT_SCHEMA_VERSION)
  const alt = { ...emptyData(), version: 51 }
  alt.athletes[0].workouts = [{ id: 'w', day: '2026-12-01', title: '', exercises: [{ id: 'e', exerciseKey: 'back_squat', customName: '', sets: [{ id: 's', weightKg: 100, reps: 5, rir: 2 }] }], durationMin: null, rpe: null, diarySessionId: null, note: '', createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z' }] as never
  const neu = parseStoredData(alt) as { data: { version: number; athletes: { workouts: { exercises: { sets: unknown[] }[] }[] }[] } }
  expect(neu.data.version).toBe(CURRENT_SCHEMA_VERSION)
  expect(neu.data.athletes[0].workouts[0].exercises[0].sets[0]).toMatchObject({ weightKg: 100, reps: 5, rir: 2 })
})
