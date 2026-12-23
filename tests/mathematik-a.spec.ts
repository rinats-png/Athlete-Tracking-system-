import { expect, test } from '@playwright/test'
import * as Ch from '../src/domain/change'
import { studentT975, studentT975At } from '../src/domain/studentT'
import { assessPerformance, publishedErrorFor } from '../src/domain/performanceAssessment'
import { PUBLISHED_ERRORS } from '../src/data/measurementError'
import { bandScale, outwardBand, projectForm, projectableTests } from '../src/domain/formProjection'
import * as An from '../src/domain/analytics'
import { groupStats, leadingMethod } from '../src/domain/groupStats'
import { compareOnTest, comparableTests, groupAxisStats, compareOnAxes } from '../src/domain/groupCompare'
import { groupHeatmap } from '../src/domain/groupHeatmap'
import { requirementGap, biggestLever } from '../src/domain/requirementGap'
import { cohortContribution, cohortStanding } from '../src/domain/communityCohort'
import { coachProof } from '../src/domain/coachProof'
import { parseReportedSets, reportedMoves, reportedSets, setsByExercise } from '../src/domain/assignmentReport'
import { axisCoverage, missingAxesForScore, performanceScore } from '../src/domain/performanceScore'
import { axesByBasis, basisOf } from '../src/domain/comparisonBasis'
import { buildMetric, confidenceFromSample, confidenceLabel, qualityFromSample } from '../src/domain/metricContract'
import { isPersonalBest, radarProfile } from '../src/lib/scoring'
import { coverageByDimension, lookupCandidate, lookupPercentile } from '../src/domain/benchmark'
import { goalLooksReversed, goalProgress } from '../src/domain/testGoal'
import { nextLevel, targetForNextLevel } from '../src/domain/targetValue'
import { compareToEntry, compareToReferences, roundTo, REFERENCES, withheldFor, WITHHELD_REFERENCES, type ReferenceEntry } from '../src/data/references'
import { ratingFromPercentile, selectForResult, selectReferences, exclusionOf, referencedChoices, type SubjectContext } from '../src/domain/referenceSelection'
import { atMeasurementAge } from '../src/domain/measurementAge'
import { ageAt } from '../src/domain/age'
import { ageClass } from '../src/domain/ageClass'
import { clampMaxAge, resolveMaxAge } from '../src/domain/testMaxAge'
import { taperProjection, type DailySeries } from '../src/domain/runMetrics'
import { directionOf } from '../src/data/metricDirection'
import { protocolSpecFor } from '../src/data/protocolTexts'
import { cohortKeyOf } from '../src/domain/communityCohort'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { disciplineById, DISCIPLINES } from '../src/data/sportProfiles'
import type { StoredAthlete, StoredResult } from '../src/lib/store/localStore'
import type { RadarAxis } from '../src/types/domain'
import { mitSjftKlassen, withReference } from './referenceFixture'

/**
 * Unabhängige Nachrechnung (Teil A): Leistungsbewertung und Statistik.
 *
 * Jeder Sollwert entsteht hier aus der Lehrbuchdefinition oder der im
 * Kopfkommentar genannten Regel, nie aus einer App-Funktion. Die Kennungen
 * A-xx stehen auch in der Liste der Rechenwege. `test.fail` markiert belegte
 * Abweichungen (M-A..).
 */

// --- eigene Werkzeuge ---------------------------------------------------------

function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r())

/** Nie null gegen null: der Wert muss eine endliche Zahl sein. */
function num(x: unknown, what = ''): number {
  expect(typeof x === 'number' && Number.isFinite(x), `Zahl erwartet ${what}, ist ${String(x)}`).toBe(true)
  return x as number
}
const close = (app: unknown, mine: number, tol: number, what = '') => {
  expect(Number.isFinite(mine), `eigener Sollwert endlich ${what}`).toBe(true)
  const a = num(app, what)
  expect(Math.abs(a - mine) <= tol, `${what}: App ${a} eigen ${mine}`).toBe(true)
}
const sum = (v: number[]) => v.reduce((s, x) => s + x, 0)
const avg = (v: number[]) => sum(v) / v.length

/** ln Γ (Lanczos, g = 7). */
function lnGamma(x: number): number {
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7]
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lnGamma(1 - x)
  let a = c[0]
  for (let i = 1; i < 9; i++) a += c[i] / (x - 1 + i)
  const t = x + 6.5
  return 0.5 * Math.log(2 * Math.PI) + (x - 0.5) * Math.log(t) - t + Math.log(a)
}
function simpson(f: (x: number) => number, a: number, b: number, n = 1000): number {
  const h = (b - a) / n
  let s = f(a) + f(b)
  for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * f(a + i * h)
  return (s * h) / 3
}
const tCache = new Map<number, number>()
/** 97,5-%-Quantil der t-Verteilung: Dichte integrieren, Intervall halbieren. */
function tExact(df: number): number {
  const known = tCache.get(df)
  if (known) return known
  const k = Math.exp(lnGamma((df + 1) / 2) - lnGamma(df / 2)) / Math.sqrt(df * Math.PI)
  const density = (t: number) => k * Math.pow(1 + (t * t) / df, -(df + 1) / 2)
  let lo = 1
  let hi = 20
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    if (0.5 + simpson(density, 0, mid, 800) < 0.975) lo = mid
    else hi = mid
  }
  tCache.set(df, (lo + hi) / 2)
  return (lo + hi) / 2
}
const phi = (z: number) => (z < -8 ? 0 : z > 8 ? 1 : 0.5 + simpson((x) => Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI), 0, z, 600))
function phiInverse(p: number): number {
  let lo = -6
  let hi = 6
  for (let i = 0; i < 45; i++) {
    const mid = (lo + hi) / 2
    if (phi(mid) < p) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}
/** Streuung aus aufeinanderfolgenden Differenzen (von Neumann): s² = Σd² / 2(n−1). */
function succSd(v: number[]): number {
  let q = 0
  for (let i = 0; i + 1 < v.length; i++) q += (v[i + 1] - v[i]) * (v[i + 1] - v[i])
  return Math.sqrt(q / (v.length - 1) / 2)
}
/** Freiheitsgrade nach Satterthwaite aus der Matrix der Differenzen: 2·E²/Var. */
function succDf(n: number): number {
  const m = n - 1
  const cov = (i: number, j: number) => (i === j ? 2 : Math.abs(i - j) === 1 ? -1 : 0)
  let e = 0
  let tr2 = 0
  for (let i = 0; i < m; i++) {
    e += cov(i, i)
    for (let j = 0; j < m; j++) tr2 += cov(i, j) * cov(j, i)
  }
  return (2 * e * e) / (2 * tr2)
}
/** Kleinste Quadrate über die Normalgleichungen. */
function ols(x: number[], y: number[]) {
  const n = x.length
  const mx = avg(x)
  const my = avg(y)
  let sxx = 0
  let sxy = 0
  let syy = 0
  for (let i = 0; i < n; i++) {
    sxx += (x[i] - mx) ** 2
    sxy += (x[i] - mx) * (y[i] - my)
    syy += (y[i] - my) ** 2
  }
  const b = sxy / sxx
  const a = my - b * mx
  const sse = sum(x.map((xi, i) => (y[i] - a - b * xi) ** 2))
  return { a, b, sse, sxx, syy, mx, r2: syy === 0 ? 1 : 1 - sse / syy }
}
/** PERCENTILE.INC: Rang p·(n−1) mit linearer Zwischenschaltung. */
function percentileInc(values: number[], p: number): number {
  const s = [...values].sort((a, b) => a - b)
  const r = p * (s.length - 1)
  const i = Math.floor(r)
  return i + 1 >= s.length ? s[i] : s[i] * (1 - (r - i)) + s[i + 1] * (r - i)
}
const r2d = (v: number) => Math.round(v * 100) / 100

const DAY = 86_400_000
const iso = (day: number, hour = 12) => new Date(Date.UTC(2025, 0, 1, hour) + day * DAY).toISOString()
/** Ortszeit statt UTC: wo die App Kalendertage zählt, muss der Tag in jeder Zeitzone derselbe sein. */
const ortszeit = (day: number, hour = 12) => new Date(2025, 0, 1 + day, hour).toISOString()
let counter = 0
function res(testSlug: string, score: number | null, day: number, extra: Partial<StoredResult> = {}): StoredResult {
  const t = TEST_CATALOG.find((x) => x.slug === testSlug)!
  const v: Record<string, number> = score == null ? {} : { [t.primaryMetric]: score }
  return {
    id: `r${String(++counter).padStart(7, '0')}`,
    testSlug,
    performedAt: iso(day),
    values: v,
    metrics: { ...v },
    score,
    bodyWeightKg: 80,
    ageYears: 28,
    sex: 'male',
    assessmentId: null,
    attempts: [],
    attemptSelection: null,
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
    createdAt: iso(day),
    ...extra,
  } as unknown as StoredResult
}
/** Literaturwerte, als erfasste die App Verfahren und Ausführung; die Bedingungen selbst prüft messfehler-verfahren.spec.ts. */
const CAPTURED_ERRORS = PUBLISHED_ERRORS.map((e) => ({ ...e, procedure: { ...e.procedure, variant: {} } }))
const measuredBy = (method: string) => ({ protocol: { version: null, method, tester: 'Prüferin A', deviation: '', abortReason: '', invalidAttempts: [] } }) as unknown as Partial<StoredResult>
const ctxEq = (equipment: string) => ({ context: { surface: '', temperatureC: null, timeOfDay: null, equipment, trainingStatus: '' } }) as Partial<StoredResult>
const lowerIsBetter = (slug: string) => TEST_CATALOG.find((x) => x.slug === slug)!.direction === 'lower_is_better'
/** Reihe mit Raster des Tests. */
const series = (r: () => number, n: number, centre: number, sd: number, step: number) =>
  Array.from({ length: n }, () => Math.round((centre + sd * gauss(r)) / step) * step).map((v) => Math.round(v * 1000) / 1000)

/** Die eine Regel aus LEISTUNGSBEWERTUNG: t·s·√(1/m + 1/k), mindestens ein Schritt. */
function myLimit(earlier: number[], k: number, step: number): number | null {
  if (earlier.length < 4) return null
  const l = Math.max(tExact(succDf(earlier.length)) * succSd(earlier) * Math.sqrt(1 + 1 / k), step)
  return l > 0 ? l : null
}
/** Zu nah an der Schwelle: die Tabellennäherung (bis 1,5 %) darf dort anders entscheiden. */
const nearLimit = (diff: number, limit: number) => Math.abs(Math.abs(diff) - limit) < limit * 0.017
const myVerdict = (diff: number, limit: number | null, lower: boolean) =>
  limit == null ? 'unknown_error' : Math.abs(diff) <= limit * (1 + 1e-9) ? 'within_noise' : (diff < 0) === lower ? 'better' : 'worse'

// --- t-Verteilung ---------------------------------------------------------------

test.describe('t-Verteilung', () => {
  test('A-01 Tabelle df 1–30', () => {
    for (let df = 1; df <= 30; df++) close(studentT975(df), tExact(df), 6e-4, `df ${df}`)
    for (const bad of [0, -1, 0.99, NaN]) expect(Number.isNaN(studentT975(bad)), `df ${bad}`).toBe(true)
  })
  test('A-02 Cornish-Fisher über 30', () => {
    for (let df = 31; df <= 260; df++) close(studentT975(df), tExact(df), 1e-3, `df ${df}`)
  })
  test('A-03 gebrochene Freiheitsgrade: bei den Werten der App nie unter dem genauen Wert, höchstens 1,5 % darüber', () => {
    // df = 2(n−1)²/(3n−4): die einzigen Freiheitsgrade, die die eigene Streuung liefert
    for (let n = 4; n <= 210; n++) {
      const df = (2 * (n - 1) ** 2) / (3 * n - 4)
      const app = num(studentT975At(df))
      expect(app, `n ${n}`).toBeGreaterThanOrEqual(tExact(df) - 1e-3)
      expect(app, `n ${n}`).toBeLessThanOrEqual(tExact(df) * 1.015)
    }
    // Zwischen beliebigen Werten ab df 2,25: höchstens 1,7 % (gemessen 1,60 % bei df 2,42)
    for (let i = 0; i < 200; i++) {
      const df = 2.25 + i * 0.14
      expect(num(studentT975At(df)), `df ${df}`).toBeLessThanOrEqual(tExact(df) * 1.017)
    }
    expect(Number.isNaN(studentT975At(0.5))).toBe(true)
  })
})

// --- Veränderungsregel ----------------------------------------------------------

test.describe('Veränderungsregel', () => {
  test('A-04 eigene Streuung und Freiheitsgrade', () => {
    const r = rng(4)
    for (let i = 0; i < 300; i++) {
      const n = 4 + Math.floor(r() * 12)
      const v = series(r, n, 100, 5, 0.1)
      const s = Ch.ownScatter(v)!
      close(s.sd, succSd(v), 1e-9, 'sd')
      close(s.df, succDf(n), 1e-9, 'df')
    }
    expect(Ch.ownScatter([1, 2, 3])).toBeNull()
    expect(Ch.ownScatter([])).toBeNull()
    expect(Ch.ownScatter([1, 2, NaN, Infinity, 3])).toBeNull()
    close(Ch.ownScatter([7, 7, 7, 7])!.sd, 0, 0)
    close(Ch.ownScatter([1, NaN, 3, 2, 4])!.sd, succSd([1, 3, 2, 4]), 1e-12)
    // Reihenfolge zählt: es sind Differenzen aufeinanderfolgender Messungen.
    expect(Ch.ownScatter([1, 4, 2, 3])!.sd).not.toBeCloseTo(Ch.ownScatter([1, 2, 3, 4])!.sd, 3)
  })

  test('A-05 Nachweisgrenze', () => {
    const r = rng(5)
    for (let i = 0; i < 300; i++) {
      const n = 4 + Math.floor(r() * 10)
      const v = series(r, n, 50, 3, 0.01)
      const k = 1 + Math.floor(r() * 4)
      const m = 1 + Math.floor(r() * 3)
      const step = r() < 0.5 ? null : r() * 8
      const df = succDf(n)
      const app = num(Ch.detectionLimit(Ch.ownScatter(v), k, step, m))
      const exact = Math.max(tExact(df) * succSd(v) * Math.sqrt(1 / m + 1 / k), step ?? 0)
      expect(app).toBeGreaterThanOrEqual(exact * (1 - 1e-4))
      expect(app).toBeLessThanOrEqual(exact * 1.015)
    }
    expect(Ch.detectionLimit({ sd: 0, df: 3 }, 4)).toBeNull()
    close(Ch.detectionLimit({ sd: 0, df: 3 }, 4, 0.5), 0.5, 0)
    expect(Ch.detectionLimit({ sd: 1, df: 3 }, 0)).toBeNull()
    expect(Ch.detectionLimit({ sd: 1, df: 3 }, 1, null, 0)).toBeNull()
    expect(Ch.detectionLimit(null, 4, 1)).toBeNull()
  })

  test('A-06 Urteil: Richtung, Schritt, Kommarest', () => {
    const r = rng(6)
    let judged = 0
    const seen = new Set<string>()
    for (let i = 0; i < 1000; i++) {
      const earlier = series(r, 4 + Math.floor(r() * 6), 10, 0.3, 0.01)
      const k = r() < 0.5 ? 1 : 4
      const base = avg(earlier.slice(-k))
      const value = base + gauss(r) * 1.5
      const lower = r() < 0.5
      const limit = myLimit(earlier, k, 0.01)!
      if (nearLimit(value - base, limit)) continue
      judged++
      const got = Ch.judgeDifference({ value, base, baseCount: k, scatter: Ch.ownScatter(earlier), lower, step: 0.01 })
      expect(got.verdict).toBe(myVerdict(value - base, limit, lower))
      expect(got.basis).toBe('own')
      seen.add(got.verdict)
    }
    expect(judged).toBeGreaterThan(800)
    expect(seen.size).toBe(3)
    // 2,11 − 2,10 ist genau ein Schritt, keine Überschreitung.
    expect(Ch.judgeDifference({ value: 2.11, base: 2.1, baseCount: 1, scatter: { sd: 0, df: 3 }, lower: false, step: 0.01 }).verdict).toBe('within_noise')
    expect(Ch.judgeDifference({ value: 9, base: 1, baseCount: 1, scatter: null, lower: false }).verdict).toBe('unknown_error')
  })

  test('A-07 veröffentlichter Messfehler: 1,96·SEM·√(1+1/k)', () => {
    const r = rng(7)
    for (let i = 0; i < 300; i++) {
      const sem = 0.05 + r() * 4
      const k = 1 + Math.floor(r() * 4)
      const step = r() < 0.5 ? null : r() * 5
      const mine = Math.max(1.96 * sem * Math.sqrt(1 + 1 / k), step ?? 0)
      const got = Ch.judgeDifference({ value: 10 + mine * 1.001, base: 10, baseCount: k, scatter: null, lower: false, step, sem })
      close(got.detectable, mine, 1e-9)
      expect(got.basis).toBe('published')
      expect(got.verdict).toBe('better')
      expect(Ch.judgeDifference({ value: 10 + mine * 0.999, base: 10, baseCount: k, scatter: null, lower: false, step, sem }).verdict).toBe('within_noise')
    }
    for (const sem of [0, -1, null]) expect(Ch.judgeDifference({ value: 9, base: 1, baseCount: 1, scatter: null, lower: false, sem }).verdict).toBe('unknown_error')
    // Eigene Streuung geht vor.
    expect(Ch.judgeDifference({ value: 9, base: 1, baseCount: 1, scatter: { sd: 1, df: 5 }, lower: false, sem: 100 }).basis).toBe('own')
    close(Ch.DETECTION_FACTOR, 1.96 * Math.sqrt(2), 1e-12)
  })

  test('A-04b Fehlalarm ohne wirkliche Veränderung höchstens rund 5 % (Simulation)', () => {
    const r = rng(44)
    for (const n of [4, 5, 8]) {
      for (const k of [1, 4]) {
        let alarms = 0
        const runs = 40000
        for (let i = 0; i < runs; i++) {
          const all = Array.from({ length: n + 1 }, () => gauss(r))
          const earlier = all.slice(0, n)
          const got = Ch.judgeDifference({ value: all[n], base: avg(earlier.slice(-k)), baseCount: k, scatter: Ch.ownScatter(earlier), lower: false })
          if (got.verdict !== 'within_noise') alarms++
        }
        expect(alarms / runs, `n ${n} k ${k}`).toBeGreaterThan(0.02)
        expect(alarms / runs, `n ${n} k ${k}`).toBeLessThan(0.056)
      }
    }
  })

  test('A-08 judgeSeries: Prozentwerte', () => {
    const r = rng(8)
    for (let i = 0; i < 300; i++) {
      const v = series(r, 5 + Math.floor(r() * 5), 100, 6, 1)
      const lower = r() < 0.5
      const earlier = v.slice(0, -1)
      const base = earlier[earlier.length - 1]
      const value = v[v.length - 1]
      const limit = myLimit(earlier, 1, 1)!
      const got = Ch.judgeSeries(v, { lower, step: 1 })
      if (!nearLimit(value - base, limit)) expect(got.verdict).toBe(myVerdict(value - base, limit, lower))
      close(got.changePercent, ((lower ? base - value : value - base) / base) * 100, 0.0501)
      close(got.typicalErrorPercent, (succSd(earlier) / base) * 100, 0.00501)
      close(got.detectablePercent, (limit / base) * 100, (limit / base) * 1.6 + 0.0501)
      close(got.missing, 0, 0)
    }
    expect(Ch.judgeSeries([5]).verdict).toBe('unknown_error')
    close(Ch.judgeSeries([5]).missing, 4, 0)
    expect(Ch.judgeSeries([0, 5]).changePercent).toBeNull()
    expect(Ch.judgeSeries([5, -1]).changePercent).toBeNull()
  })

  test('A-09 gerichtete Prozentänderung', () => {
    const r = rng(9)
    for (let i = 0; i < 300; i++) {
      const from = 0.5 + r() * 200
      const to = r() * 200
      close(Ch.directedPercent('plank_hold', from, to), ((to - from) * 100) / from, 1e-9)
      close(Ch.directedPercent('sprint_10m', from, to), ((from - to) * 100) / from, 1e-9)
    }
    for (const [f, t] of [[0, 5], [-1, 5], [5, -1], [NaN, 1]]) expect(Ch.directedPercent('plank_hold', f, t)).toBeNull()
    for (const slug of ['beep_test_20m', 'special_judo_fitness_test', 'hr_drift_test']) expect(Ch.directedPercent(slug, 5, 6)).toBeNull()
    close(Ch.directedPercent('plank_hold', 5, 0), -100, 0)
  })

  test('A-10 Ableseschritt', () => {
    close(Ch.readingStep('sprint_10m'), 0.01, 0)
    close(Ch.readingStep('grip_strength'), 0.5, 0)
    close(Ch.readingStep('plank_hold'), 1, 0)
    close(Ch.readingStep('burpee_test_3min'), 1, 0)
    expect(Ch.readingStep('back_squat_1rm')).toBeNull()
    expect(Ch.readingStep('gibt_es_nicht')).toBeNull()
  })

  test('A-11 typischer Fehler in Prozent des Mittels', () => {
    const r = rng(11)
    for (let i = 0; i < 200; i++) {
      const v = series(r, 4 + Math.floor(r() * 8), 60, 4, 1)
      close(Ch.typicalErrorOfSeries(v), (succSd(v) / avg(v)) * 100, 0.00501)
      const list = v.map((x, d) => res('plank_hold', x, d * 7))
      close(Ch.typicalErrorPercent([...list].reverse(), 'plank_hold'), (succSd(v) / avg(v)) * 100, 0.00501)
    }
    expect(Ch.typicalErrorOfSeries([1, 2, 3])).toBeNull()
    expect(Ch.typicalErrorOfSeries([0, 0, 0, 0])).toBeNull()
    expect(Ch.typicalErrorPercent([1, 2, 3, 4, 5].map((x) => res('beep_test_20m', x, x)), 'beep_test_20m')).toBeNull()
  })

  test('A-12 vergleichbare Messungen: Zeitfolge, Gerät, Protokoll', () => {
    const list = [
      res('grip_strength', 40, 1, ctxEq('A')),
      res('grip_strength', 45, 3, ctxEq('B')),
      res('grip_strength', 41, 2, ctxEq('A')),
      res('grip_strength', null, 9, ctxEq('A')),
      res('grip_strength', 42, 4, ctxEq(' a ')),
    ]
    expect(Ch.comparableDevice(list, 'grip_strength')?.toLowerCase()).toBe('a')
    expect(Ch.comparableResults(list, 'grip_strength').map((x) => x.score)).toEqual([40, 41, 42])
    close(Ch.otherProtocolCount(list, 'grip_strength', Ch.comparableResults(list, 'grip_strength')), 1, 0)
    close(Ch.missingForError(list, 'grip_strength'), 2, 0)
    expect(Ch.comparableDevice(list, 'plank_hold')).toBeNull()
    const posture = [res('grip_strength', 40, 1), res('grip_strength', 50, 2)]
    posture[0].values.posture = 1
    posture[1].values.posture = 2
    expect(Ch.comparableResults(posture, 'grip_strength').map((x) => x.score)).toEqual([50])
    close(Ch.daysBetween(iso(1), iso(31)), 30, 0)
    close(Ch.daysBetween(iso(1, 0), iso(1, 23)), 1, 0)
    close(Ch.daysBetween(iso(1, 12), iso(1, 13)), 0, 0)
  })

  /** Eigene Nachbildung der Regel für eine Reihe mit je einer Messung je Tag. */
  function myReport(values: number[], lower: boolean, step: number) {
    const earlier = values.slice(0, -1)
    const value = values[values.length - 1]
    const useAverage = earlier.length >= 4
    const base = useAverage ? avg(earlier.slice(-4)) : earlier[earlier.length - 1]
    const k = useAverage ? 4 : 1
    const limit = myLimit(earlier, k, step)
    return { base, k, limit, diff: value - base, useAverage, verdict: myVerdict(value - base, limit, lower), pct: ((lower ? base - value : value - base) / base) * 100 }
  }

  test('A-14/15/16 Vergleichsfenster, Urteil und Bericht', () => {
    const r = rng(15)
    let judged = 0
    for (let i = 0; i < 600; i++) {
      const slug = i % 2 ? 'plank_hold' : 'sprint_10m'
      const step = i % 2 ? 1 : 0.01
      const lower = lowerIsBetter(slug)
      const n = 2 + Math.floor(r() * 9)
      const v = series(r, n, i % 2 ? 90 : 2, i % 2 ? 8 : 0.08, step)
      const list = v.map((x, d) => res(slug, x, d * 7))
      // spätere Messungen dürfen das Urteil nicht ändern
      const later = res(slug, v[0] * 3, 500)
      const shuffled = [later, ...list].sort(() => r() - 0.5)
      const rep = Ch.changeReport(shuffled, list[n - 1])
      const mine = myReport(v, lower, step)
      expect(rep.comparedTo).toBe(mine.useAverage && !(mine.limit == null) ? 'average' : 'previous')
      close(rep.base?.value, mine.base, 1e-9)
      close(rep.base?.count, mine.k, 0)
      close(rep.points, n, 0)
      close(rep.difference, mine.diff, 1e-9)
      close(rep.changePercent, mine.pct, 0.0501)
      close(rep.sincePrevious?.difference, v[n - 1] - v[n - 2], 1e-9)
      close(rep.daysSincePrevious, 7, 0)
      if (mine.limit == null) {
        expect(rep.verdict).toBe('unknown_error')
        expect(rep.reason).toBe('too_few')
      } else if (!nearLimit(mine.diff, mine.limit)) {
        judged++
        expect(rep.verdict).toBe(mine.verdict)
        close(rep.detectable, mine.limit, mine.limit * 0.015)
        close(rep.detectablePercent, (mine.limit / mine.base) * 100, (mine.limit / mine.base) * 1.6 + 0.0501)
        close(rep.typicalErrorPercent, (succSd(v.slice(0, -1)) / mine.base) * 100, 0.00501)
      }
    }
    expect(judged).toBeGreaterThan(250)
    const one = res('plank_hold', 60, 1)
    expect(Ch.changeReport([one], one).verdict).toBe('first')
    const none = res('plank_hold', null, 2)
    expect(Ch.changeReport([one, none], none).verdict).toBe('unknown_error')
  })

  test('A-14b je Tag zählt die letzte Messung, der eigene Tag nicht', () => {
    // vier Versuche am Tag 1, je einer an Tag 8, 15, 22; bewertet an Tag 29
    const list = [...[50, 51, 52, 53].map((x, i) => res('plank_hold', x, 1, { performedAt: ortszeit(1, 8 + i) })), ...[[60, 8], [58, 15], [62, 22], [80, 29]].map(([x, d]) => res('plank_hold', x, d, { performedAt: ortszeit(d) }))]
    const now = list[list.length - 1]
    const window = Ch.comparisonWindow(Ch.earlierComparable(list, now), now)
    expect(window.map((x) => x.score)).toEqual([53, 60, 58, 62])
    const rep = Ch.changeReport(list, now)
    const want = Math.max(tExact(succDf(4)) * succSd([53, 60, 58, 62]) * Math.sqrt(1.25), 1)
    close(rep.detectable, want, want * 0.015)
    const sameDay = [res('plank_hold', 50, 1, { performedAt: ortszeit(1) }), res('plank_hold', 70, 1, { performedAt: ortszeit(1, 15) })]
    expect(Ch.changeReport(sameDay, sameDay[1]).reason).toBe('same_day')
  })
})

// --- Gestufte Bewertung ---------------------------------------------------------

test.describe('Leistungsbewertung', () => {
  test('A-17 passender Literaturwert: Gruppe und Eingewöhnung', () => {
    const result = res('ift_30_15', 19, 30, { ageYears: null, ...measuredBy('audio_protocol') })
    const fits = (age: number, sex: 'male' | 'female', d: string[], earlier: number) =>
      publishedErrorFor(result, { sex, birthDate: `${2025 - age}-01-01`, disciplineIds: d }, Array.from({ length: earlier }, (_, i) => res('ift_30_15', 18, i * 7, measuredBy('audio_protocol'))), CAPTURED_ERRORS)
    result.sex = null as never
    for (let age = 10; age <= 30; age++) {
      for (const sex of ['male', 'female'] as const) {
        for (const earlier of [0, 1, 2, 3]) {
          const want = age >= 17 && age <= 22 && sex === 'male' && earlier >= 2
          expect(!!fits(age, sex, ['football'], earlier), `${age} ${sex} ${earlier}`).toBe(want)
        }
      }
    }
    expect(fits(19, 'male', ['judo', 'football'], 2)).toBeNull()
    close(fits(19, 'male', ['football'], 2)?.sem, 0.35, 0)
  })

  test('A-18 Stufe, Beste, Ausreisser nach Dixon, langer Abstand', () => {
    const r = rng(18)
    let outliers = 0
    for (let i = 0; i < 500; i++) {
      const n = 5 + Math.floor(r() * 4)
      const v = series(r, n, 90, 3, 1)
      if (r() < 0.4) v[n - 2 - Math.floor(r() * 4)] += r() < 0.5 ? 30 : -30
      const lower = r() < 0.5
      const slug = lower ? 'sprint_10m' : 'plank_hold'
      const list = v.map((x, d) => res(slug, lower ? r2d(x / 45) : x, d * 7))
      const now = list[n - 1]
      const a = assessPerformance(list, now)
      expect(a.stage).toBe('established')
      close(a.count, n, 0)
      const before = list.slice(0, -1).map((x) => x.score as number)
      const bestBefore = lower ? Math.min(...before) : Math.max(...before)
      const isBest = lower ? (now.score as number) <= bestBefore : (now.score as number) >= bestBefore
      expect(a.best?.isBest).toBe(isBest)
      close(a.best?.before, bestBefore, 0)
      close(a.best?.value, isBest ? (now.score as number) : bestBefore, 0)
      // Dixon r10 = Lücke / Spannweite, Grenze 0,829 (n = 4, 95 %)
      const step = lower ? 0.01 : 1
      const w = [...before.slice(-4)].sort((p, q) => p - q)
      const gap = Math.max(w[1] - w[0], w[3] - w[2])
      const want = w[3] > w[0] && gap / (w[3] - w[0]) > 0.829 && gap > step * (1 + 1e-9)
      expect(!!a.outlier, `${w}`).toBe(want)
      if (want) {
        outliers++
        close(a.outlier!.mean, avg(w), 1e-9)
        close(a.outlier!.median, percentileInc(w, 0.5), 1e-9)
        close(a.outlier!.value, w[3] - w[2] > w[1] - w[0] ? w[3] : w[0], 0)
      }
    }
    expect(outliers).toBeGreaterThan(30)
    const stages = [1, 2, 3, 4, 5].map((k) => {
      const l = Array.from({ length: k }, (_, d) => res('plank_hold', 60 + d, d * 200))
      const a = assessPerformance(l, l[k - 1])
      if (k > 1) close(a.longGapDays, 200, 0) // über 120 Tage
      return a.stage
    })
    expect(stages).toEqual(['first', 'second', 'early', 'early', 'established'])
  })

  test('A-18b Dixon-Grenze 0,829 für vier Werte (Monte-Carlo)', () => {
    const r = rng(829)
    const q: number[] = []
    for (let i = 0; i < 300000; i++) {
      const v = [gauss(r), gauss(r), gauss(r), gauss(r)].sort((a, b) => a - b)
      q.push(Math.max(v[1] - v[0], v[3] - v[2]) / (v[3] - v[0]))
    }
    close(percentileInc(q, 0.95), 0.829, 0.006)
  })
})

// --- Formvorhersage -------------------------------------------------------------

test.describe('Formvorhersage', () => {
  const START = new Date(iso(0))
  const dayName = (d: number) => iso(d).slice(0, 10)

  function build(seed: number, slug: string, n: number) {
    const r = rng(seed)
    let d = 0
    const x: number[] = []
    const y: number[] = []
    const step = slug === 'sprint_10m' ? 0.01 : 1
    for (let i = 0; i < n; i++) {
      x.push(d)
      const base = slug === 'sprint_10m' ? 2.2 - 0.001 * d : 60 + 0.2 * d
      y.push(Math.round((base + gauss(r) * (slug === 'sprint_10m' ? 0.04 : 6)) / step) * step)
      d += 5 + Math.floor(r() * 30)
    }
    const values = y.map((v) => Math.round(v * 100) / 100)
    return { x, y: values, step, list: values.map((v, i) => res(slug, v, x[i])) }
  }

  test('A-26/27/29 Gerade, Vorhersageband, Bestimmtheitsmass', () => {
    const r = rng(26)
    let done = 0
    for (let i = 0; i < 500; i++) {
      const slug = i % 2 ? 'plank_hold' : 'sprint_10m'
      const n = 4 + Math.floor(r() * 9)
      const s = build(1000 + i, slug, n)
      const last = s.x[n - 1]
      const span = last - s.x[0]
      const target = last + 1 + Math.floor(r() * Math.min(span * 2 - 1, 364))
      const p = projectForm([...s.list].reverse(), slug, dayName(target), null, START)
      expect(p.verdict).toBe('projected')
      done++
      const fit = ols(s.x, s.y)
      const at = fit.a + fit.b * target
      close(p.projected, at, 0.00501)
      close(p.rSquared, fit.r2, 0.000501)
      const variance = Math.max(fit.sse / (n - 2), (s.step * s.step) / 12)
      const half = tExact(n - 2) * Math.sqrt(variance * (1 + 1 / n + (target - fit.mx) ** 2 / fit.sxx))
      const low = at >= 0 ? Math.max(0, at - half) : at - half
      // Rundung auf zwei Stellen und t-Tabelle mit drei Nachkommastellen
      close(p.band?.[0], low, 0.0051 + half * 3e-4)
      close(p.band?.[1], at + half, 0.0051 + half * 3e-4)
      close(p.points, n, 0)
      close(p.spanDays, span, 0)
      close(p.daysAhead, target, 0)
    }
    expect(done).toBe(500)
  })

  test('A-27b das Band hält rund 95 % bei linearer Wahrheit (Simulation)', () => {
    const r = rng(95)
    for (const n of [4, 6]) {
      let inside = 0
      const runs = 4000
      for (let i = 0; i < runs; i++) {
        const truth = (d: number) => 100 + 0.3 * d
        const list = Array.from({ length: n }, (_, k) => res('cooper_12min', 2000 + Math.round((truth(k * 30) + gauss(r) * 8) * 10) * 10, k * 30))
        const target = (n - 1) * 30 + 45
        const p = projectForm(list, 'cooper_12min', dayName(target), null, START)
        const future = 2000 + Math.round((truth(target) + gauss(r) * 8) * 10) * 10
        if (future >= p.band![0] && future <= p.band![1]) inside++
      }
      expect(inside / runs).toBeGreaterThan(0.935)
      expect(inside / runs).toBeLessThan(0.968)
    }
  })

  test('A-30 Grenzen: zu wenige, vergangen, zu weit, gleicher Tag, gleiche Werte', () => {
    const l = (vals: number[], gap = 10) => vals.map((v, i) => res('plank_hold', v, i * gap))
    const run = (list: StoredResult[], target: number) => projectForm(list, 'plank_hold', dayName(target), null, START)
    expect(run([], 100).verdict).toBe('too_few')
    expect(run(l([60, 61]), 25).verdict).toBe('too_few')
    expect(run(l([60, 61, 62]), 25).verdict).toBe('too_few') // drei reichen nicht
    expect(run(l([60, 61, 62, 63]), 25).verdict).toBe('past')
    expect(run(l([60, 61, 62, 63]), 90).verdict).toBe('projected') // 60 Tage = 2 × Spanne
    expect(run(l([60, 61, 62, 63]), 91).verdict).toBe('too_far')
    expect(run(l([60, 61, 62, 63], 200), 600 + 365).verdict).toBe('projected')
    expect(run(l([60, 61, 62, 63], 200), 600 + 366).verdict).toBe('too_far')
    expect(run(l([60, 61, 62, 63], 0), 30).verdict).toBe('too_few')
    const same = run(l([70, 70, 70, 70]), 40)
    close(same.projected, 70, 0)
    // Ablese-Rauschen: s² = Schritt²/12
    const fit = ols([0, 10, 20, 30], [70, 70, 70, 70])
    const half = tExact(2) * Math.sqrt((1 / 12) * (1 + 1 / 4 + (40 - fit.mx) ** 2 / fit.sxx))
    close(same.band?.[1], 70 + half, 0.0051)
  })

  test('A-28 Ziel und Aussenrundung', () => {
    const r = rng(28)
    for (let i = 0; i < 300; i++) {
      const low = r() * 100
      const high = low + r() * 20
      const d = Math.floor(r() * 3)
      const f = 10 ** d
      const [a, b] = outwardBand([low, high], d)
      close(a, Math.floor(low * f) / f, 1e-9)
      close(b, Math.ceil(high * f) / f, 1e-9)
    }
    expect(outwardBand([0.29, 0.57], 2)).toEqual([0.29, 0.57])
    const list = [60, 62, 61, 63, 64].map((v, i) => res('plank_hold', v, i * 14))
    const base = projectForm(list, 'plank_hold', dayName(80), null, START)
    const [lo, hi] = [Math.floor(base.band![0]), Math.ceil(base.band![1])]
    for (const [goal, want] of [[lo, 'reaches'], [lo + 1, 'unclear'], [hi, 'unclear'], [hi + 1, 'misses']] as const) {
      expect(projectForm(list, 'plank_hold', dayName(80), goal, START).goalOutlook, `${goal}`).toBe(want)
    }
    const fast = [2.2, 2.18, 2.19, 2.16, 2.15].map((v, i) => res('sprint_10m', v, i * 14))
    expect(projectForm(fast, 'sprint_10m', dayName(80), 3, START).goalOutlook).toBe('reaches')
    expect(projectForm(fast, 'sprint_10m', dayName(80), 1.5, START).goalOutlook).toBe('misses')
    expect(projectForm(fast, 'sprint_10m', dayName(80), NaN, START).goalOutlook).toBeNull()
  })

  test('A-32 Balkenlage', () => {
    const r = rng(32)
    for (let i = 0; i < 300; i++) {
      const low = r() * 100
      const high = low + 0.1 + r() * 30
      const mid = (low + high) / 2
      const s = bandScale([low, high], mid, null)
      const to = high + high * 0.1
      close(s.low, low / to, 1e-9)
      close(s.high, high / to, 1e-9)
      close(s.mid, mid / to, 1e-9)
    }
    const neg = bandScale([-10, 10], 0, 30)
    close(neg.low, ((-10) - (-14)) / (34 - -14), 1e-9)
    close(neg.goal, (30 - -14) / 48, 1e-9)
    close(bandScale([0, 0], 0, null).mid, 0, 0)
  })

  test('A-33 Reihenfolge der vorhersagbaren Tests: Zahl, Zeitraum, Jüngste', () => {
    const mk = (slug: string, n: number, gap: number) => Array.from({ length: n }, (_, i) => res(slug, slug === 'sprint_10m' ? 2 + i / 100 : 60 + i, i * gap))
    const all = [...mk('plank_hold', 4, 10), ...mk('sprint_10m', 5, 7), ...mk('burpee_test_3min', 4, 20)]
    expect(projectableTests(all, dayName(70), {}, START).map((p) => p.testSlug)).toEqual(['sprint_10m', 'burpee_test_3min', 'plank_hold'])
  })

  test('A-34 Taper: 55 % Restlast ab Renntag − 14 (rekursive Glättung in geschlossener Form)', () => {
    const r = rng(34)
    for (let i = 0; i < 250; i++) {
      const len = 30 + Math.floor(r() * 30)
      const load = Array.from({ length: len }, () => r() * 120)
      const f0 = r() * 80
      const t0 = r() * 80
      const days = Array.from({ length: len }, (_, k) => iso(k).slice(0, 10))
      const s: DailySeries = { days, load, fitness: days.map(() => f0), fatigue: days.map(() => t0), form: days.map(() => 0) }
      const steps = 1 + Math.floor(r() * 60)
      const got = taperProjection(s, iso(len - 1 + steps).slice(0, 10))!
      const base = avg(load.slice(-28))
      const full = Math.max(0, steps - 15)
      const low = steps - 1 - full
      const run = (v0: number, tau: number) => {
        const q = 1 - 1 / tau
        const v1 = base + (v0 - base) * q ** full
        return 0.55 * base + (v1 - 0.55 * base) * q ** low
      }
      close(got.formOnRaceDay, run(f0, 42) - run(t0, 7), 1e-8)
      expect(got.taperStart).toBe(iso(len - 1 + steps - 14).slice(0, 10))
    }
  })
})

// --- Trend, Profil, Analyse -----------------------------------------------------

test.describe('Trend und Analyse', () => {
  test('A-21/22 Trend: Steigung, Urteil, Prozente, vorläufige Richtung', () => {
    const r = rng(21)
    let judged = 0
    const labels = new Set<string>()
    for (let i = 0; i < 500; i++) {
      const slug = i % 2 ? 'plank_hold' : 'sprint_10m'
      const step = i % 2 ? 1 : 0.01
      const lower = lowerIsBetter(slug)
      const n = 3 + Math.floor(r() * 10)
      let d = 0
      const x: number[] = []
      const y: number[] = []
      const drift = (r() - 0.5) * (i % 2 ? 0.6 : 0.004)
      for (let k = 0; k < n; k++) {
        x.push(d)
        y.push(Math.round(((i % 2 ? 90 : 2.2) + drift * d + gauss(r) * (i % 2 ? 3 : 0.03)) / step) * step)
        d += 3 + Math.floor(r() * 25)
      }
      const vals = y.map((v) => Math.round(v * 100) / 100)
      const t = An.testTrend(vals.map((v, k) => res(slug, v, x[k])).reverse(), slug)
      const fit = ols(x, vals)
      const span = x[n - 1]
      const change = fit.b * span
      const my = avg(vals)
      close(t.changeOverSpan, change, 1e-7)
      close(t.rSquared, fit.r2, 0.000501)
      close(t.changeOverSpanPercent, ((lower ? -change : change) / my) * 100, 0.0501)
      close(t.percentPer30Days, ((((lower ? -change : change) / my) * 100) * 30) / span, 0.00501)
      close(t.points, n, 0)
      close(t.spanDays, span, 0)
      if (n < 5) {
        expect(t.label).toBe('unclear')
        expect(t.detectablePercent).toBeNull()
      } else {
        const se = Math.sqrt(fit.sse / (n - 2))
        const det = Math.max((tExact(n - 2) * se * span) / Math.sqrt(fit.sxx), step)
        close(t.typicalErrorPercent, (se / my) * 100, 0.00501)
        close(t.detectablePercent, (det / my) * 100, 0.0501 + (det / my) * 0.05)
        if (!nearLimit(change, det)) {
          judged++
          const want = Math.abs(change) <= det ? 'stable' : (change < 0) === lower ? 'improving' : 'declining'
          expect(t.label).toBe(want)
          labels.add(want)
        }
      }
      // Richtung nur, wenn sie ohne jede einzelne Messung gleich bleibt
      const slopes = [ols(x, vals).b, ...x.map((_, k) => ols(x.filter((__, j) => j !== k), vals.filter((__, j) => j !== k)).b)]
      const signs = slopes.map((b) => (Math.abs(b) < 1e-12 ? 0 : Math.sign(b)))
      const want = signs[0] === 0 || signs.some((s) => s !== signs[0]) ? 'mixed' : (signs[0] < 0) === lower ? 'better' : 'worse'
      expect(t.tendency).toBe(want)
    }
    expect(judged).toBeGreaterThan(250)
    expect(labels.size).toBe(3)
    expect(An.testTrend([res('plank_hold', 1, 0), res('plank_hold', 2, 5)], 'plank_hold').label).toBe('insufficient')
    expect(An.testTrend([1, 2, 3, 4, 5].map((v) => res('plank_hold', v, 3)), 'plank_hold').label).toBe('insufficient')
    // Stark geräteabhängig: Gerätewechsel → kein Urteil
    const swapped = [1, 2, 3, 4, 5, 6].map((v) => res('sprint_10m', 2 + v / 100, v * 7, ctxEq(v < 4 ? 'a' : 'b')))
    expect(An.testTrend(swapped, 'sprint_10m').label).toBe('unclear')
  })

  test('A-23 erste gegen letzte Messung, Terminvergleich', () => {
    const r = rng(23)
    for (let i = 0; i < 200; i++) {
      const v = series(r, 2 + Math.floor(r() * 6), 90, 6, 1)
      const list = v.map((x, d) => res('plank_hold', x, d * 9))
      const [c] = An.baselineComparisons([...list].sort(() => r() - 0.5))
      close(c.changePercent, ((v[v.length - 1] - v[0]) / v[0]) * 100, 0.0501)
      close(c.daysBetween, (v.length - 1) * 9, 0)
    }
    const data = { results: [res('plank_hold', 50, 1, { assessmentId: 'a' }), res('plank_hold', 60, 40, { assessmentId: 'b' }), res('sprint_10m', 2.2, 1, { assessmentId: 'a' }), res('sprint_10m', 2.0, 40, { assessmentId: 'b' }), res('burpee_test_3min', 30, 1, { assessmentId: 'a' })] }
    const rows = An.compareAssessments(data as never, 'a', 'b')
    expect(rows.map((x) => x.testSlug)).toEqual(['plank_hold', 'sprint_10m', 'burpee_test_3min'])
    close(rows[0].changePercent, 20, 0)
    close(rows[1].changePercent, 9.1, 0)
    expect(rows[2].onlyIn).toBe('before')
  })

  test('A-24 Belastbarkeit des Profils', () => {
    const r = rng(24)
    const slugs = ['plank_hold', 'sprint_10m', 'back_squat_1rm', 'row_2000m', 'cooper_12min', 'grip_strength']
    for (let i = 0; i < 300; i++) {
      const list = Array.from({ length: 1 + Math.floor(r() * 10) }, () => res(slugs[Math.floor(r() * slugs.length)], 50, Math.floor(r() * 600), r() < 0.3 ? { sex: null as never } : {}))
      const asOf = new Date(iso(600 + Math.floor(r() * 200)))
      const dims = new Map<string, number>()
      for (const x of list) for (const d of Object.keys(TEST_CATALOG.find((t) => t.slug === x.testSlug)!.dimensionMetrics)) dims.set(d, (dims.get(d) ?? 0) + 1)
      const age = (asOf.getTime() - Math.max(...list.map((x) => Date.parse(x.performedAt)))) / DAY
      const parts = [
        dims.size / 6,
        Math.min(1, Math.max(0, (540 - age) / 450)),
        list.filter((x) => x.sex != null).length / list.length,
        [...dims.values()].filter((c) => c >= 2).length / 6,
      ]
      const got = An.confidenceScore(list, asOf)
      close(got.score, Math.round(avg(parts) * 100), 0)
      got.components.forEach((c, k) => close(c.value, parts[k], 1e-9, c.key))
    }
    close(An.confidenceScore([]).score, 0, 0)
  })

  test('A-24b Viele Wiederholungen eines Wiederholungstests sind kein geschätztes 1RM (M-A04)', () => {
    // 25 Klimmzüge, 60 Burpees: die Wiederholungen SIND das Messergebnis
    for (const [slug, reps] of [['pull_up_max_reps', 25], ['burpee_test_3min', 60]] as const) {
      const got = An.confidenceScore([res(slug, reps, 1)], new Date(iso(2))).components.find((c) => c.key === 'quality')!
      close(got.value, 1, 0, slug)
    }
  })

  const axis = (id: string, score: number | null, key = 'k', hasData = score != null): RadarAxis =>
    ({ axisId: id, dimension: null, score, testCount: hasData ? 1 : 0, latestPerformedAt: null, hasData, basis: score == null ? null : { key, cohort: 'population', label: { de: key, en: key }, evidence: key.startsWith('m') ? 'model' : 'published' } }) as RadarAxis

  function randomAxes(r: () => number): RadarAxis[] {
    return Array.from({ length: 1 + Math.floor(r() * 8) }, (_, i) => (r() < 0.25 ? axis(`a${i}`, null, 'k', r() < 0.5) : axis(`a${i}`, Math.round(r() * 1000) / 10, ['k', 'm', 'z'][Math.floor(r() * r() * 3)])))
  }
  /** Die grösste Gruppe gleicher Grundlage; bei Gleichstand die zuerst vorkommende. */
  function mainGroup(axes: RadarAxis[]) {
    const scored = axes.filter((a) => a.score != null)
    const keys = [...new Set(scored.map((a) => a.basis!.key))]
    const groups = keys.map((k) => scored.filter((a) => a.basis!.key === k))
    return { groups, main: groups.reduce((best, g) => (g.length > best.length ? g : best), [] as RadarAxis[]), scored }
  }

  test('A-25/40/41 Balance, Gesamtwert, Bündelung nach Grundlage', () => {
    const r = rng(25)
    let numbers = 0
    for (let i = 0; i < 600; i++) {
      const axes = randomAxes(r)
      const { groups, main, scored } = mainGroup(axes)
      expect(axesByBasis(axes).map((g) => g.length)).toEqual(groups.map((g) => g.length).sort((a, b) => b - a))
      const s = performanceScore(axes)
      close(s.ratedAxes, main.length, 0)
      close(s.totalAxes, axes.length, 0)
      close(s.otherBasisAxes, scored.length - main.length, 0)
      close(s.coverage, main.length / axes.length, 1e-12)
      close(s.measuredWithoutReference, axes.filter((a) => a.hasData && a.score == null).length, 0)
      if (main.length >= 3) {
        numbers++
        close(s.value, Math.round(avg(main.map((a) => a.score!))), 0)
        expect(s.provisional).toBe(main.length < axes.length || main[0].basis!.key.startsWith('m'))
      } else expect(s.value).toBeNull()
      close(missingAxesForScore(axes), Math.max(0, 3 - main.length), 0)
      close(axisCoverage(axes).rated, scored.length, 0)
      const b = An.performanceBalance(axes)
      if (main.length >= 2) {
        const v = main.map((a) => a.score!)
        const spread = Math.max(...v) - Math.min(...v)
        close(b.spread, spread, 0.0501)
        close(b.balance, 100 - spread, 0.0501)
        close(b.strongest?.score, Math.max(...v), 0)
        close(b.weakest?.score, Math.min(...v), 0)
      } else expect(b.balance).toBeNull()
      expect(b.unmeasured).toEqual(axes.filter((a) => a.score == null && !a.hasData).map((a) => a.axisId))
    }
    expect(numbers).toBeGreaterThan(100)
  })

  test('A-42 Netzdiagramm, Modus eigene Bestleistung', () => {
    const r = rng(42)
    const slugs = ['plank_hold', 'burpee_test_3min', 'row_2000m', 'sprint_10m']
    let checked = 0
    for (let i = 0; i < 300; i++) {
      const list = Array.from({ length: 2 + Math.floor(r() * 14) }, () => {
        const slug = slugs[Math.floor(r() * slugs.length)]
        const v = slug === 'sprint_10m' ? r2d(1.6 + r()) : slug === 'row_2000m' ? 380 + Math.floor(r() * 120) : 20 + Math.floor(r() * 100)
        return res(slug, v, Math.floor(r() * 400))
      })
      // ein Ergebnis je Test und Tag, damit «jüngstes» eindeutig ist
      const unique = [...new Map(list.map((x) => [`${x.testSlug}${x.performedAt}`, x])).values()]
      const axes = radarProfile(unique, 'personal_best', new Date(iso(400)))
      const perAxis: Record<string, number[]> = {}
      for (const slug of slugs) {
        const own = unique.filter((x) => x.testSlug === slug).sort((a, b) => a.performedAt.localeCompare(b.performedAt))
        if (own.length === 0) continue
        const lower = lowerIsBetter(slug)
        const vals = own.map((x) => x.score!)
        const best = lower ? Math.min(...vals) : Math.max(...vals)
        const last = vals[vals.length - 1]
        for (const d of Object.keys(TEST_CATALOG.find((t) => t.slug === slug)!.dimensionMetrics)) {
          perAxis[d] ??= []
          if (own.length >= 2) perAxis[d].push(Math.min(100, lower ? (best / last) * 100 : (last / best) * 100))
        }
      }
      for (const a of axes) {
        const want = perAxis[a.axisId]
        if (!want) expect(a.hasData).toBe(false)
        else if (want.length === 0) expect(a.score).toBeNull()
        else {
          checked++
          close(a.score, avg(want), 0.0501, a.axisId)
        }
      }
    }
    expect(checked).toBeGreaterThan(300)
    const one = radarProfile([res('plank_hold', 60, 1)], 'personal_best', new Date(iso(10))).find((a) => a.hasData)!
    expect(one.score).toBeNull()
  })

  test('A-42c Gegenprobe zum Fenster: dieselbe Reihe drei Tage später im Monat zählt', () => {
    const list = [res('plank_hold', 100, 0, { performedAt: '2025-03-04T12:00:00.000Z' }), res('plank_hold', 80, 0, { performedAt: '2025-03-05T12:00:00.000Z' })]
    close(radarProfile(list, 'personal_best', new Date('2026-08-31T12:00:00.000Z')).find((x) => x.axisId === 'strength_endurance')!.score, 80, 0.05)
  })

  test('A-42b Fenster 18 Monate: eine 17 Monate und 30 Tage alte Messung zählt (M-A01)', () => {
    // Stichtag 31.08.2026, 18 Monate zurück = 28.02.2025 (Monatsende geklemmt); Messung am 01.03.2025 liegt darin.
    const list = [res('plank_hold', 100, 0, { performedAt: '2025-03-01T12:00:00.000Z' }), res('plank_hold', 80, 0, { performedAt: '2025-03-02T12:00:00.000Z' })]
    const a = radarProfile(list, 'personal_best', new Date('2026-08-31T12:00:00.000Z')).find((x) => x.axisId === 'strength_endurance')!
    close(a.score, 80, 0.05)
  })

  test('A-43 Netzdiagramm, Perzentilmodus: Mittel nur innerhalb einer Grundlage', () => {
    const pop = (testSlug: string, metricKey: string, mean: number, sd: number, label: string) =>
      ({ testSlug, metricKey, method: 'mean_sd' as const, mean, sd, cohort: 'population' as const, cohortLabel: { de: label, en: label }, disciplineIds: undefined, sex: 'all' as const, ageMin: 0, ageMax: 120 })
    const r = rng(43)
    for (let i = 0; i < 200; i++) {
      const vo2 = 30 + r() * 30
      const rowT = 380 + r() * 100
      const cooper = res('cooper_12min', 2800, 5, { metrics: { vo2max_ml_kg_min: vo2 } })
      const row = res('row_2000m', rowT, 9)
      const want = [Math.min(99, Math.max(1, phi((vo2 - 45) / 6) * 100)), Math.min(99, Math.max(1, phi(-(rowT - 430) / 25) * 100))]
      for (const same of [true, false]) {
        withReference(pop('cooper_12min', 'vo2max_ml_kg_min', 45, 6, 'Gruppe'), () =>
          withReference(pop('row_2000m', 'durationSeconds', 430, 25, same ? 'Gruppe' : 'Andere'), () => {
            const a = radarProfile([cooper, row], 'population', new Date(iso(20))).find((x) => x.axisId === 'endurance')!
            close(a.score, same ? avg(want) : want[1], 0.0501)
            close(a.otherBasisTests, same ? 0 : 1, 0)
          }),
        )
      }
    }
  })

  test('A-44 Abdeckung je Achse und persönliche Bestleistung', () => {
    const dims = ['max_strength', 'relative_strength', 'power', 'strength_endurance', 'endurance', 'agility']
    const r = rng(46)
    for (let i = 0; i < 100; i++) {
      const picked = TEST_CATALOG.filter(() => r() < 0.1)
      const got = coverageByDimension(picked.map((t) => ({ testSlug: t.slug, score: 1 }) as StoredResult))
      for (const c of got) {
        const all = TEST_CATALOG.filter((t) => Object.keys(t.dimensionMetrics).includes(c.dimension))
        const hit = all.filter((t) => picked.includes(t)).length
        close(c.available, all.length, 0)
        close(c.measured, hit, 0)
        close(c.percent, all.length ? Math.round((100 * hit) / all.length) : 0, 0)
      }
      expect(got.map((c) => c.dimension).sort()).toEqual([...dims].sort())
    }
    for (let i = 0; i < 300; i++) {
      const slug = i % 2 ? 'sprint_10m' : 'plank_hold'
      const list = Array.from({ length: 1 + Math.floor(r() * 5) }, (_, d) => res(slug, 1 + Math.floor(r() * 4), d))
      const mine = list[Math.floor(r() * list.length)]
      const others = list.filter((x) => x !== mine).map((x) => x.score!)
      const want = others.every((v) => (i % 2 ? mine.score! <= v : mine.score! >= v))
      expect(isPersonalBest(list, mine)).toBe(want)
    }
  })

  test('A-45/46 Zielfortschritt und vertauschte Richtung', () => {
    const r = rng(45)
    let partial = 0
    for (let i = 0; i < 600; i++) {
      const lower = i % 2 === 0
      const slug = lower ? 'sprint_10m' : 'plank_hold'
      const pick = () => (lower ? r2d(1.5 + r()) : Math.floor(20 + r() * 100))
      const [start, current, goal] = [pick(), pick(), r() < 0.05 ? 0 : pick()]
      const list = [res(slug, current, 10), res(slug, start, 1)]
      const g = goalProgress(list, slug, goal)!
      const reached = lower ? current <= goal : current >= goal
      expect(g.reached).toBe(reached)
      close(g.start, start, 0)
      close(g.current, current, 0)
      close(g.remaining, reached ? 0 : Math.abs(goal - current), 0.00501)
      // Schon am Ausgangswert erfüllt heisst: keine Strecke, also kein Anteil.
      const metAtStart = lower ? start <= goal : start >= goal
      if (metAtStart) expect(g.percent).toBeNull()
      else if (reached) close(g.percent, 100, 0)
      else if (goal === start) expect(g.percent).toBeNull()
      else {
        const share = (current - start) / (goal - start)
        const towards = lower ? current < start : current > start
        close(g.percent, towards ? Math.min(100, Math.max(0, share * 100)) : 0, 0.501)
        partial++
      }
      expect(goalLooksReversed(list, slug, goal)).toBe(lower ? goal > current : goal < current)
    }
    expect(partial).toBeGreaterThan(100)
    expect(goalProgress([], 'plank_hold', 5)).toBeNull()
    expect(goalProgress([res('plank_hold', 1, 1)], 'plank_hold', NaN)).toBeNull()
    expect(goalProgress([res('plank_hold', 1, 1)], 'plank_hold', undefined)).toBeNull()
  })

  test('A-47 Vertrag abgeleiteter Kennzahlen', () => {
    const r = rng(47)
    for (let i = 0; i < 300; i++) {
      const n = Math.floor(r() * 20)
      const min = 1 + Math.floor(r() * 4)
      const target = min + Math.floor(r() * 10)
      const comp = r() * 1.2
      const conf = Math.min(1, n / target) * Math.min(1, comp)
      close(confidenceFromSample(n, target, comp), conf, 0.000501)
      expect(qualityFromSample(n, min, target)).toBe(n < min ? 'low' : n >= target ? 'high' : 'medium')
      const m = buildMetric({ key: 'k', algorithm: 'a', algorithmVersion: '1', minSample: min, targetSample: target }, { value: 5, sampleSize: n, period: { from: 'a', to: 'b' }, completeness: comp })
      if (n < min) expect([m.value, m.confidence]).toEqual([null, null])
      else close(m.value, 5, 0)
    }
    expect([0.7, 0.699, 0.4, 0.399, NaN, null].map((c) => confidenceLabel(c))).toEqual(['HIGH', 'MEDIUM', 'MEDIUM', 'LOW', null, null])
    close(confidenceFromSample(3, 0), 0, 0)
  })
})

// --- Gruppen --------------------------------------------------------------------

function athlete(id: string, results: StoredResult[], disciplineId: string | null = null): StoredAthlete {
  return { id, name: `Person ${id}`, isSelf: false, archived: false, results, profile: { disciplineId, additionalDisciplineIds: [], sex: 'male', birthDate: null, firstName: '', lastName: '' } } as unknown as StoredAthlete
}

test.describe('Gruppe und Team', () => {
  test('A-50 Median, Quartile, Bestes: Stationsauswertung', () => {
    const r = rng(50)
    for (let i = 0; i < 400; i++) {
      const lower = i % 2 === 0
      const slug = lower ? 'sprint_10m' : 'plank_hold'
      const n = 1 + Math.floor(r() * 12)
      const v = series(r, n, lower ? 2 : 90, lower ? 0.1 : 15, lower ? 0.01 : 1)
      const team = [...v.map((x, k) => athlete(`${k}`, [res(slug, x, 3, { performedAt: ortszeit(3) })])), athlete('leer', [])]
      const s = groupStats(team, slug, '2025-01-04')
      close(s.measured, n, 0)
      close(s.total, n + 1, 0)
      close(s.median, percentileInc(v, 0.5), 0.00501)
      close(s.best, lower ? Math.min(...v) : Math.max(...v), 0)
      close(s.worst, lower ? Math.max(...v) : Math.min(...v), 0)
      if (n >= 4) {
        close(s.q1, percentileInc(v, 0.25), 0.00501)
        close(s.q3, percentileInc(v, 0.75), 0.00501)
      } else expect([s.q1, s.q3]).toEqual([null, null])
    }
    expect(groupStats([], 'plank_hold', '2025-01-01').median).toBeNull()
    const hits = [1, 1, 2, 2, 2].map((posture, k) => ({ ...res('grip_strength', 40 + k, 1), values: { gripKg: 40 + k, posture } }))
    expect(leadingMethod(hits).map((h) => h.score)).toEqual([42, 43, 44])
  })

  test('A-51 Rang, Anteil am Besten, Zeitspanne', () => {
    const r = rng(51)
    for (let i = 0; i < 300; i++) {
      const lower = i % 2 === 0
      const slug = lower ? 'sprint_10m' : 'plank_hold'
      const n = 2 + Math.floor(r() * 8)
      const vals = Array.from({ length: n }, () => (lower ? r2d(1.9 + Math.floor(r() * 6) / 100) : 60 + Math.floor(r() * 6)))
      const days = vals.map(() => Math.floor(r() * 300))
      // jeweils eine ältere, bessere Messung: verglichen wird die jüngste
      const team = vals.map((v, k) => athlete(`${k}`, [res(slug, lower ? 1 : 500, -10), res(slug, v, days[k])]))
      const c = compareOnTest(slug, team)!
      const best = lower ? Math.min(...vals) : Math.max(...vals)
      close(c.covered, n, 0)
      close(c.spreadDays, Math.max(...days) - Math.min(...days), 0)
      expect(c.gaps.includes('age_spread')).toBe(Math.max(...days) - Math.min(...days) > 180)
      for (const e of c.entries) {
        const v = vals[Number(e.athleteId)]
        close(e.value, v, 0)
        close(e.rank, 1 + vals.filter((o) => (lower ? o < v : o > v)).length, 0)
        close(e.shareOfBest, (lower ? best / v : v / best) * 100, 0.501)
      }
    }
    expect(compareOnTest('plank_hold', [athlete('a', [])])).toBeNull()
    expect(comparableTests([athlete('a', [res('plank_hold', 1, 1)]), athlete('b', [res('plank_hold', 2, 1), res('sprint_10m', 2, 1)])])).toEqual(['plank_hold'])
  })

  const teamWithScores = (vals: number[]) => vals.map((v, k) => athlete(`${k}`, [res('plank_hold', 100, 1), res('plank_hold', v, 5)]))

  test('A-52 Median, Kleinstes, Grösstes je Achse (ungerade Zahl) und Nenner', () => {
    const r = rng(52)
    for (let i = 0; i < 200; i++) {
      const n = 1 + 2 * Math.floor(r() * 5)
      const vals = Array.from({ length: n }, () => 20 + Math.floor(r() * 80))
      const s = groupAxisStats([...teamWithScores(vals), athlete('x', [])], null, new Date(iso(9))).find((a) => a.axisId === 'strength_endurance')!
      close(s.median, percentileInc(vals, 0.5), 0.0501)
      close(s.min, Math.min(...vals), 0.0501)
      close(s.max, Math.max(...vals), 0.0501)
      close(s.covered, n, 0)
      close(s.selected, n + 1, 0)
    }
    expect(compareOnAxes([athlete('x', [])], null).every((a) => a.covered === 0 && a.selected === 1)).toBe(true)
  })

  test('A-52b Median bei gerader Zahl ist das Mittel der beiden mittleren (M-A02)', () => {
    // Achswerte 50 und 51 → Median 50,5
    const s = groupAxisStats(teamWithScores([50, 51]), null, new Date(iso(9))).find((a) => a.axisId === 'strength_endurance')!
    close(s.median, 50.5, 0.0501)
  })

  const discipline = DISCIPLINES.find((d) => (d.dimensionWeights.endurance ?? 0) >= 0.7 && d.axisIds.includes('endurance'))!
  const fixture = { testSlug: 'cooper_12min', metricKey: 'vo2max_ml_kg_min', method: 'mean_sd' as const, mean: 45, sd: 5, cohort: 'population' as const, disciplineIds: undefined, sex: 'all' as const, ageMin: 0, ageMax: 120 }
  const runners = (below: number, above: number) =>
    Array.from({ length: below + above }, (_, k) => athlete(`${k}`, [res('cooper_12min', 2500, 1, { metrics: { vo2max_ml_kg_min: k < below ? 40 : 50 } })], discipline.id))
  const heat = (below: number, above: number) =>
    withReference(fixture, () => groupHeatmap(runners(below, above), new Date(iso(9)))[0].columns.find((c) => c.axisId === 'endurance')!)

  test('A-53 Gruppen-Heatmap: Zähler, Nenner, Muster', () => {
    const r = rng(53)
    for (let i = 0; i < 60; i++) {
      const below = Math.floor(r() * 9)
      const above = 1 + Math.floor(r() * 9)
      const c = heat(below, above)
      close(c.covered, below + above, 0)
      close(c.openCount, below, 0)
      close(c.openShare, below / (below + above), 0.00501)
      expect(c.pattern).toBe(below >= 4 && below / (below + above) >= 0.5)
    }
  })

  test('A-53b Muster erst ab wirklich 50 % (M-A03)', () => {
    // 50 von 101 = 49,5 %
    const c = heat(50, 51)
    expect(c.openCount).toBe(50)
    expect(c.pattern).toBe(false)
  })

  test('A-54 Anforderungslücke: Hebel = Anforderung × (100 − Perzentil)', () => {
    const r = rng(54)
    const weights = discipline.dimensionWeights as Record<string, number>
    for (let i = 0; i < 300; i++) {
      const axes = discipline.axisIds.map((id) => ({ axisId: id, dimension: null, score: r() < 0.2 ? null : Math.round(r() * 1000) / 10, testCount: 1, latestPerformedAt: null, hasData: true }) as RadarAxis)
      const gap = requirementGap(axes, discipline.id)
      let previous = Infinity
      for (const row of gap.ranked) {
        const w = weights[row.dimension!]
        close(row.leverage, w * (100 - row.score!), 0.0501)
        expect(row.leverage!).toBeLessThanOrEqual(previous)
        previous = row.leverage!
        expect(row.open).toBe(w >= 0.7 && row.score! < 50)
      }
      close(gap.openCount, gap.ranked.filter((x) => x.open).length, 0)
      expect(biggestLever(gap)?.axisId).toBe(gap.ranked[0]?.axisId)
      expect(gap.unmeasured.length).toBe(axes.filter((a) => a.score == null).length)
    }
    expect(disciplineById(discipline.id)).toBeTruthy()
  })

  test('A-55 Community-Kohorte: Perzentil zwischen Stützpunkten', () => {
    const r = rng(55)
    const own = { testSlug: 't', metricKey: 'm', protocolVersion: '1', method: 'x', sex: 'male', ageBand: '20s', year: 2025, value: 0 }
    for (let i = 0; i < 500; i++) {
      const values: number[] = [r() * 10]
      for (let k = 1; k < 6; k++) values.push(values[k - 1] + 0.5 + r() * 10)
      const ps = [5, 25, 50, 75, 90, 95]
      const quantiles = values.map((v, k) => ({ p: ps[k], value: v })).sort(() => r() - 0.5)
      const x = -3 + r() * (values[5] + 6)
      const dir = i % 2 ? 'higher_is_better' : 'lower_is_better'
      const got = cohortStanding({ ...own, value: x } as never, { ...own, n: 100, quantiles } as never, dir, 30)
      const flip = (p: number) => (dir === 'higher_is_better' ? p : 100 - p)
      if (x < values[0]) expect(got).toEqual({ kind: 'outside', n: 100, side: dir === 'higher_is_better' ? 'below' : 'above', boundary: flip(5) })
      else if (x > values[5]) expect(got).toEqual({ kind: 'outside', n: 100, side: dir === 'higher_is_better' ? 'above' : 'below', boundary: flip(95) })
      else {
        let k = 0
        while (values[k + 1] < x) k++
        const p = ps[k] + ((x - values[k]) / (values[k + 1] - values[k])) * (ps[k + 1] - ps[k])
        expect(got.kind).toBe('standing')
        close((got as { percentile: number }).percentile, flip(p), 1e-9)
      }
    }
    expect(cohortStanding(own as never, { ...own, n: 29, quantiles: [] } as never, 'higher_is_better', 30).kind).toBe('insufficient')
    expect(cohortStanding(own as never, { ...own, n: NaN, quantiles: [] } as never, 'higher_is_better', 30).kind).toBe('insufficient')
    expect(cohortStanding(own as never, { ...own, sex: 'female', n: 99, quantiles: [] } as never, 'higher_is_better', 30).kind).toBe('mismatch')
    for (const bad of [0, -1, 1.5, NaN]) expect(() => cohortStanding(own as never, own as never, 'higher_is_better', bad)).toThrow()
    expect(cohortContribution(res('plank_hold', 1, 1), 'durationSeconds', false)).toEqual({ ok: false, reason: 'no_consent' })
  })

  test('A-56 Wirksamkeitsnachweis: Zähler, Nenner, Median, Fenster', () => {
    const r = rng(56)
    let gains = 0
    let safe = 0
    for (let i = 0; i < 150; i++) {
      const asOf = new Date(iso(400))
      let skip = false
      const percents: number[] = []
      const want = { gains: 0, drops: 0, within: 0, unknown: 0, measured: 0, withGain: 0 }
      const team = Array.from({ length: 1 + Math.floor(r() * 5) }, (_, k) => {
        const n = Math.floor(r() * 9)
        const v = series(r, n, 90, 4, 1)
        if (n > 2 && r() < 0.6) v[n - 1] += r() < 0.7 ? 25 : -25
        // die erste Hälfte liegt vor dem Fenster (älter als 365 Tage)
        const days = v.map((_, d) => (d < n / 3 ? d * 2 : 100 + d * 20))
        const inside = v.map((_, d) => d).filter((d) => days[d] >= 35)
        if (inside.length > 0) want.measured++
        if (inside.length >= 2) {
          const first = inside[0]
          const last = inside[inside.length - 1]
          const earlier = v.slice(0, last)
          const limit = myLimit(earlier, 1, 1)
          const diff = v[last] - v[first]
          if (limit != null && nearLimit(diff, limit)) skip = true
          const verdict = myVerdict(diff, limit, false)
          if (verdict === 'better') {
            want.gains++
            want.withGain++
            percents.push(Math.round((diff / v[first]) * 1000) / 10)
          } else if (verdict === 'worse') want.drops++
          else if (verdict === 'within_noise') want.within++
          else want.unknown++
        }
        return athlete(`${k}`, v.map((x, d) => res('plank_hold', x, days[d])))
      })
      if (skip) continue
      safe++
      const p = coachProof(team, asOf)
      close(p.totalGains, want.gains, 0)
      close(p.totalDrops, want.drops, 0)
      close(p.totalWithinNoise, want.within, 0)
      close(p.totalUnknown, want.unknown, 0)
      close(p.athletesMeasured, want.measured, 0)
      close(p.athletesWithGain, want.withGain, 0)
      close(p.athletes.length, team.length, 0)
      if (percents.length) {
        gains++
        close(p.medianGainPercent, percentileInc(percents, 0.5), 0.0501)
      } else expect(p.medianGainPercent).toBeNull()
    }
    expect(safe).toBeGreaterThan(100)
    expect(gains).toBeGreaterThan(30)
  })

  test('A-57 Rückmeldung an den Trainer: Grenzen und Gruppierung', () => {
    const sets = Array.from({ length: 200 }, (_, i) => ({ name: 'x'.repeat(130), set: i, reps: 1 }))
    const out = reportedSets(sets as never)
    close(out.length, 160, 0)
    close(out[0].name.length, 120, 0)
    const moves = Array.from({ length: 450 }, (_, i) => ({ sessionId: `${i}`, from: 'a', to: 'b' }))
    const m = reportedMoves({ moves, rotation: false } as never)
    expect([m.length, m[0].key]).toEqual([400, '50'])
    expect(reportedMoves({ moves, rotation: true } as never)).toEqual([])
    const s = (name: string) => ({ name }) as never
    expect(setsByExercise([s('a'), s('a'), s('b'), s('a')]).map((g) => [g.name, g.sets.length])).toEqual([['a', 2], ['b', 1], ['a', 1]])
    const parsed = parseReportedSets([{ name: 'a', set: 'x', reps: Infinity, weightKg: 0, kind: 'drop' }, null, 5])
    expect(parsed).toEqual([{ name: 'a', set: 0, reps: null, weightKg: 0, durationS: null, distanceM: null, rpe: null, rir: null, kind: 'drop' }])
  })
})

// --- Referenzen -----------------------------------------------------------------

/**
 * Richtung je Kennzahl, von Hand aus der Bedeutung der Grösse: mehr Höhe,
 * Weite, Kraft, Leistung, Tempo, Sauerstoffaufnahme ist besser, auch länger im
 * Unterarmstütz; Zeit für eine feste Strecke ist kleiner besser.
 */
const OWN_DIRECTION: Record<string, 'higher_is_better' | 'lower_is_better'> = {
  'bench_press_1rm|one_rm_kg': 'higher_is_better',
  'bench_press_1rm|relative_strength_bw': 'higher_is_better',
  'back_squat_1rm|one_rm_kg': 'higher_is_better',
  'back_squat_1rm|relative_strength_bw': 'higher_is_better',
  'deadlift_1rm|one_rm_kg': 'higher_is_better',
  'deadlift_1rm|relative_strength_bw': 'higher_is_better',
  'strength_10rm|press10RmKg': 'higher_is_better',
  'weighted_pull_up_1rm|total_load_kg': 'higher_is_better',
  'weighted_pull_up_1rm|total_load_bw': 'higher_is_better',
  'pull_up_max_reps|reps': 'higher_is_better',
  'judogi_chin_up_reps|reps': 'higher_is_better',
  'inverted_row_max_reps|reps': 'higher_is_better',
  'modified_push_up_test|reps': 'higher_is_better',
  'grip_strength|gripKg': 'higher_is_better',
  'grip_strength|grip_mean_kg': 'higher_is_better',
  'plank_hold|durationSeconds': 'higher_is_better',
  'countermovement_jump|jumpHeightCm': 'higher_is_better',
  'squat_jump|jumpHeightCm': 'higher_is_better',
  'vertical_jump_reach|jumpHeightCm': 'higher_is_better',
  'multiple_jump_test|rsi': 'higher_is_better',
  'standing_broad_jump|distanceM': 'higher_is_better',
  'seated_med_ball_throw|distanceM': 'higher_is_better',
  'fv_profile_ergometer|pmaxW': 'higher_is_better',
  'wingate_30s|avgPowerW': 'higher_is_better',
  'row_2000m|avg_power_w': 'higher_is_better',
  'lactate_step_test|thresholdSpeed': 'higher_is_better',
  'vo2max_ergospirometry|vo2max_ml_kg_min': 'higher_is_better',
  'row_2000m|durationSeconds': 'lower_is_better',
  'bronco_shuttle_1200m|durationSeconds': 'lower_is_better',
  'farmers_carry|durationSeconds': 'lower_is_better',
  'shuttle_5x5m|durationSeconds': 'lower_is_better',
  't_test_agility|durationSeconds': 'lower_is_better',
  'shuttle_5_10_5|durationSeconds': 'lower_is_better',
  'cooper_12min|distanceM': 'higher_is_better',
  'taaa_test|taaa_kicks_mean': 'higher_is_better',
}
function ownDirection(e: ReferenceEntry) {
  const d = OWN_DIRECTION[`${e.testSlug}|${e.metricKey}`]
  expect(d, `Richtung fehlt in der Liste: ${e.testSlug}|${e.metricKey}`).toBeTruthy()
  return d
}

/**
 * Der Eintrag, als hätte die Quelle 500 Personen und trüge eine Stufe. So
 * bleibt jede Wertereihe des Bestands gerechnet; was die wirkliche Grösse der
 * Gruppe davon zeigt, prüft `gruppengroesse.spec.ts`. Ab 400 Personen gelten
 * die Marken von P5 bis P95, hier von Hand ausgewählt.
 */
function vollGross(e: ReferenceEntry) {
  const { orientationOnly: _o, fieldRanking: _f, medianCi: _c, ...rest } = e
  const scale = e.percentileAnchors ?? [10, 25, 50, 75, 90, 99]
  const keep = scale.map((_p, i) => i).filter((i) => scale[i] >= 5 && scale[i] <= 95)
  return { entry: { ...rest, persons: 500 } as ReferenceEntry, scale: keep.map((i) => scale[i]), values: keep.map((i) => e.values![i]) }
}

/** Platz in einer Stützstellenreihe, nach der Beschreibung der Methode neu geschrieben. */
function myPlace(entry: ReferenceEntry, value: number) {
  const scale = entry.percentileAnchors ?? [10, 25, 50, 75, 90, 99]
  const pts = entry.values!.map((v, i) => [v, scale[i]] as const)
  const min = Math.min(...entry.values!)
  const max = Math.max(...entry.values!)
  const topPercentile = Math.max(...scale)
  if (value < min || value > max) {
    const edge = pts.filter((p) => p[0] === (value < min ? min : max)).map((p) => p[1])
    const top = edge.includes(topPercentile)
    return { percentile: null, range: top ? { from: topPercentile, to: null } : { from: null, to: Math.min(...edge) } }
  }
  const exact = pts.filter((p) => p[0] === value)
  if (exact.length) return { percentile: Math.max(...exact.map((p) => p[1])), range: null }
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]]
    if ((value - a[0]) * (value - b[0]) < 0) {
      const from = Math.min(a[1], b[1])
      const to = Math.max(a[1], b[1])
      if (entry.withheldAnchors?.some((p) => p > from && p < to)) return { percentile: null, range: { from, to } }
      return { percentile: a[1] + ((value - a[0]) / (b[0] - a[0])) * (b[1] - a[1]), range: null }
    }
  }
  throw new Error('nicht gefunden')
}

test.describe('Referenzen', () => {
  test('A-60b Richtung je Kennzahl: Bestand und App stimmen mit der eigenen Liste überein', () => {
    for (const e of REFERENCES) {
      const want = ownDirection(e)
      expect(directionOf(e.testSlug, e.metricKey), e.id).toBe(want)
      if (e.direction) expect(e.direction, e.id).toBe(want)
    }
    // Seit dem 23.12.2026 ohne Vergleich, weil der Ablauf nicht passt oder die Quelle eine Altersgrenze nicht nennt: genau diese acht.
    const used = new Set(REFERENCES.map((e) => `${e.testSlug}|${e.metricKey}`))
    expect(Object.keys(OWN_DIRECTION).filter((k) => !used.has(k)).sort()).toEqual([
      'bronco_shuttle_1200m|durationSeconds', 'farmers_carry|durationSeconds', 'fv_profile_ergometer|pmaxW', 'judogi_chin_up_reps|reps', 'lactate_step_test|thresholdSpeed',
      'multiple_jump_test|rsi', 'weighted_pull_up_1rm|total_load_bw', 'weighted_pull_up_1rm|total_load_kg',
    ])
  })

  test('A-60 Perzentil aus Stützstellen, alle Einträge', () => {
    const list = REFERENCES.filter((e) => e.method === 'percentiles')
    expect(list.length).toBeGreaterThan(100)
    const r = rng(60)
    let inside = 0
    let outside = 0
    const abweichend: string[] = []
    for (const roh of list) {
      const { entry, scale, values } = vollGross(roh)
      const lower = ownDirection(entry) === 'lower_is_better'
      for (let i = 0; i < entry.values!.length - 1; i++) expect(lower ? entry.values![i] >= entry.values![i + 1] : entry.values![i] <= entry.values![i + 1], entry.id).toBe(true)
      const min = Math.min(...entry.values!)
      const max = Math.max(...entry.values!)
      const probes = [...entry.values!, ...Array.from({ length: 25 }, () => min - (max - min) * 0.2 + r() * (max - min) * 1.4)]
      for (const v of probes) {
        const floored = entry.valueFloor ? Math.floor(v / entry.valueFloor + 1e-9) * entry.valueFloor : v
        const mine = myPlace({ ...entry, values, percentileAnchors: scale }, floored)
        const got = compareToEntry(entry, v, ownDirection(entry))
        const p = got.percentile
        // Dieselbe Reihe nur zur Orientierung: gleiche Zahl im eigenen Feld, nie als Perzentil.
        const nur = compareToEntry({ ...entry, orientationOnly: true }, v, ownDirection(entry))
        let gleich = nur.percentile === null && (nur.orientationPercentile ?? null) === (p ?? null)
        if (mine.percentile == null) {
          const range = got.percentileRange
          gleich &&= p == null && range != null && range.from === mine.range!.from && range.to === mine.range!.to
          outside++
        } else {
          gleich &&= typeof p === 'number' && Math.abs(p - mine.percentile) <= 1e-9
          inside++
        }
        // Gesammelt statt je Probe geprüft: über 15 000 Einzelprüfungen dauern Minuten.
        if (!gleich) abweichend.push(`${entry.id} ${v}: App ${p} ${JSON.stringify(got.percentileRange)}, eigen ${JSON.stringify(mine)}, Orientierung ${nur.percentile}/${nur.orientationPercentile}`)
      }
    }
    expect(abweichend).toEqual([])
    expect(inside).toBeGreaterThan(1500)
    expect(outside).toBeGreaterThan(300)
  })

  const syn = (more: Partial<ReferenceEntry>) => ({ testSlug: 't', metricKey: 'm', cohort: 'population', cohortLabel: { de: 'x', en: 'x' }, sex: 'all', ageMin: 0, ageMax: 120, quality: 'A', source: { study: 's', n: 500, license: 'cc_by' }, method: 'mean_sd', ...more }) as ReferenceEntry

  test('A-61 Perzentil aus Mittelwert und Streuung (Normalverteilung), beide Richtungen', () => {
    const r = rng(61)
    for (let i = 0; i < 500; i++) {
      const mean = -50 + r() * 100
      const sd = 0.1 + r() * 20
      const value = mean + (r() - 0.5) * 9 * sd
      const dir = i % 2 ? 'higher_is_better' : 'lower_is_better'
      const got = compareToEntry(syn({ mean, sd }), value, dir)
      const z = ((value - mean) / sd) * (dir === 'higher_is_better' ? 1 : -1)
      close(got.sdFromMean, z, 1e-9)
      close(got.percentile, Math.min(99, Math.max(1, phi(z) * 100)), 2e-5)
    }
    expect(compareToEntry(syn({ mean: 5, sd: 0 }), 5, 'higher_is_better').percentile).toBeNull()
    close(compareToEntry(syn({ mean: 0, sd: 1 }), 0, 'higher_is_better').percentile, 50, 1e-5)
    expect(compareToReferences('t', 'm', NaN, 'higher_is_better', null, null, null)).toEqual([])
    expect(compareToReferences('t', 'm', null, 'higher_is_better', null, null, null)).toEqual([])
  })

  test('A-62 Abstand zum Median, zum Mittel und zum Bezugswert', () => {
    const r = rng(62)
    for (let i = 0; i < 300; i++) {
      const ref = 0.5 + r() * 200
      const value = r() * 250
      const dir = i % 2 ? 'higher_is_better' : 'lower_is_better'
      const sign = dir === 'higher_is_better' ? 1 : -1
      close(compareToEntry(syn({ method: 'median', median: ref }), value, dir).percentFromMedian, (sign * (value - ref) * 100) / ref, 1e-9)
      close(compareToEntry(syn({ method: 'mean', mean: ref }), value, dir).percentFromMean, (sign * (value - ref) * 100) / ref, 1e-9)
      close(compareToEntry(syn({ method: 'anchor', anchor: ref }), value, dir).percentOfAnchor, (value * 100) / ref, 1e-9)
    }
    expect(compareToEntry(syn({ method: 'median', median: 0 }), 5, 'higher_is_better').percentFromMedian).toBeNull()
  })

  test('A-63/64 Bänder: Rundung auf das Quellraster; ein Band ist keine Stufe', () => {
    // Im Bestand steht keine Klasse mehr (Regel der Gruppengrössen); gerechnet wird mit den archivierten SJFT-Tabellen.
    // Kommt eine Bandquelle zurück: sechs weitere Bildschirme zeigen den Bandnamen noch nicht (docs/offen.md, «Bänder einer Quelle»).
    expect(REFERENCES.filter((e) => e.method === 'bands')).toEqual([])
    const zurueck = mitSjftKlassen()
    const list = REFERENCES.filter((e) => e.method === 'bands')
    zurueck()
    expect(list).toHaveLength(4)
    const r = rng(63)
    for (const entry of list) {
      const b = entry.bands!
      const edges = b.flatMap((x) => (x.upTo == null ? [] : [x.upTo]))
      const probes = [...edges, ...edges.map((e) => e + 0.004), ...edges.map((e) => e + 0.006), ...Array.from({ length: 200 }, () => Math.min(...edges) - 3 + r() * (Math.max(...edges) - Math.min(...edges) + 6))]
      for (const v of probes) {
        const step = entry.bandRounding
        const rounded = step ? Number((Math.round(v / step + 1e-7) * step).toFixed(6)) : v
        const idx = b.findIndex((x) => x.upTo == null || rounded <= x.upTo)
        const got = compareToEntry(entry, v, 'higher_is_better')
        expect(got.band, `${entry.id} ${v}`).toBe(b[idx])
        expect(got.percentile).toBeNull()
      }
    }
    for (let i = 0; i < 300; i++) {
      const v = Math.floor(r() * 3000) / 100 + 0.005
      close(roundTo(v, 0.01), Math.round(v * 1000 + 5) / 1000, 0.0051)
    }
    close(roundTo(15.925, 0.01), 15.93, 1e-12)
    close(roundTo(1.23456, undefined), 1.23456, 0)
  })

  test('A-65 Stufe aus dem Perzentil', () => {
    for (let i = 0; i <= 1000; i++) {
      const p = i / 10
      const want = p >= 97.7 ? 'elite' : p >= 84.1 ? 'very_good' : p >= 50 ? 'good' : p >= 15.9 ? 'average' : 'weak'
      expect(ratingFromPercentile(p), `${p}`).toBe(want)
    }
    expect(ratingFromPercentile(null)).toBeNull()
    expect(ratingFromPercentile(NaN)).toBeNull()
    // Schwellen = ganze Standardabweichungen
    for (const [z, p] of [[-1, 15.9], [1, 84.1], [2, 97.7]] as const) close(phi(z) * 100, p, 0.05)
  })

  /** Eine Person, auf die der Eintrag passt. */
  function personFor(e: ReferenceEntry): SubjectContext {
    const d = e.disciplineIds?.[0] ?? null
    return {
      sex: e.sex === 'all' ? 'male' : e.sex,
      ageYears: Math.floor((e.ageMin + Math.max(e.ageMin, Math.min(e.ageMax, 90))) / 2),
      disciplineIds: d ? [d] : [],
      mainSport: { disciplineId: d, performanceLevel: e.requires?.performanceLevels?.[0] ?? null, position: e.requires?.position ?? e.requires?.event ?? '', weightClass: e.requires?.weightClass ?? '' },
      method: e.requires?.methods?.[0] ?? null,
      protocolVersion: e.requires?.protocolVersions?.[0] ?? null,
      values: e.requires?.values,
      bodyWeightKg: e.requires?.bodyWeightKg ? (e.requires.bodyWeightKg.upTo ?? e.requires.bodyWeightKg.above + 10) : null,
    }
  }

  test('A-66 Ausschlussregeln je Eintrag', () => {
    let n = 0
    for (const e of REFERENCES) {
      if (e.requires?.event && e.requires?.position) continue
      const p = personFor(e)
      expect(exclusionOf(e, p), e.id).toBeNull()
      expect(exclusionOf(e, { ...p, ageYears: e.ageMin }), e.id).toBeNull()
      expect(exclusionOf(e, { ...p, ageYears: e.ageMax }), e.id).toBeNull()
      if (e.ageMax < 120) expect(exclusionOf(e, { ...p, ageYears: e.ageMax + 1 })).toBe('age_mismatch')
      if (e.ageMin > 0) expect(exclusionOf(e, { ...p, ageYears: e.ageMin - 1 })).toBe('age_mismatch')
      if (e.sex !== 'all') {
        expect(exclusionOf(e, { ...p, sex: e.sex === 'male' ? 'female' : 'male' })).toBe('sex_mismatch')
        expect(exclusionOf(e, { ...p, sex: null })).toBe('sex_unknown')
      }
      if (e.disciplineIds) expect(exclusionOf(e, { ...p, disciplineIds: [] })).toBe('discipline_mismatch')
      if (e.requires?.methods) expect(exclusionOf(e, { ...p, method: null })).toBe('method_unknown')
      if (e.requires?.bodyWeightKg) {
        const { above, upTo } = e.requires.bodyWeightKg
        // «über … bis …»: die untere Grenze gehört nicht dazu, die obere schon.
        expect(exclusionOf(e, { ...p, bodyWeightKg: null }), e.id).toBe('setting_unknown')
        expect(exclusionOf(e, { ...p, bodyWeightKg: above }), e.id).toBe('setting_mismatch')
        if (upTo != null) expect(exclusionOf(e, { ...p, bodyWeightKg: upTo + 0.1 }), e.id).toBe('setting_mismatch')
      }
      n++
    }
    expect(n).toBeGreaterThan(130)
  })

  test('A-67 Auswahlreihenfolge: fest und unabhängig von der Dateireihenfolge', () => {
    const rankOf = (c: ReturnType<typeof selectReferences>['all'][number], d: string[]) => {
      const e = c.comparison.entry
      const sport = e.cohort !== 'athlete' ? 0 : d[0] != null && e.disciplineIds?.includes(d[0]) ? 100 : d.slice(1).some((x) => e.disciplineIds?.includes(x)) ? 80 : 60
      const rated = !e.orientationOnly && (c.comparison.percentile != null || c.comparison.band != null)
      // Einzige Ausnahme: Beim Cooper-Test nennt Finnland 2011 keinen Median, nur gezählte Anteile (P21 und P80).
      // Dieser belegte Bereich zählt dort wie ein Abstand zur Mitte, sonst stünde die Quelle immer hinten.
      const cooperRange = e.testSlug === 'cooper_12min' && (c.comparison.shown?.percentiles.length ?? 0) > 1
      return sport + { A: 30, B: 20, C: 10, D: 0 }[e.quality] + (rated ? 5 : e.method === 'median' || e.method === 'mean' || cooperRange ? 2 : 0)
    }
    let multi = 0
    let mitStufe = 0
    const r = rng(67)
    const slugs = [...new Set(REFERENCES.map((e) => e.testSlug).filter((x) => x !== '*'))]
    for (let i = 0; i < 1200; i++) {
      const own = REFERENCES.filter((e) => e.testSlug === slugs[i % slugs.length])
      // Im Bestand trägt zurzeit keine Regel eine Stufe; in jedem zweiten Durchgang tragen sie die Regeln dieses Tests.
      const vorher = own.map((e) => ({ e, orientationOnly: e.orientationOnly, persons: e.persons }))
      if (Math.floor(i / slugs.length) % 2) for (const e of own) { delete e.orientationOnly; e.persons = 500 }
      const base = own[Math.floor(r() * own.length)]
      const p = personFor(base)
      if (i % 3 === 0) p.ageYears = 18 + Math.floor(r() * 60)
      const values: Record<string, number> = { ...(base.requires?.values ?? {}) }
      for (const e of own) values[e.metricKey] = e.values ? (e.values.length > 2 ? (e.values[1] + e.values[2]) / 2 : e.values[0]) : (e.mean ?? e.median ?? e.anchor ?? e.bands?.[0]?.upTo ?? 10)
      const sel = selectReferences(base.testSlug, values, p)
      const ids = sel.all.map((c) => c.ruleId)
      REFERENCES.reverse()
      const again = selectReferences(base.testSlug, values, p)
      REFERENCES.reverse()
      expect(again.all.map((c) => c.ruleId)).toEqual(ids)
      for (let i = 1; i < sel.all.length; i++) {
        multi++
        const [a, b] = [sel.all[i - 1], sel.all[i]]
        const key = (c: typeof a) => {
          const e = c.comparison.entry
          return [-rankOf(c, p.disciplineIds), -Object.keys(e.requires ?? {}).length, +(e.source.license === 'unclear'), +(e.sex === 'all'), e.ageMax - e.ageMin, -(e.source.n ?? 0)]
        }
        const [x, y] = [key(a), key(b)]
        const at = x.findIndex((val, k) => val !== y[k])
        if (a.metricKey === b.metricKey) expect(at < 0 ? a.ruleId < b.ruleId : x[at] < y[at], `${a.ruleId} vor ${b.ruleId}`).toBe(true)
        else expect(rankOf(a, p.disciplineIds)).toBeGreaterThanOrEqual(rankOf(b, p.disciplineIds))
      }
      const first = sel.all.find((c) => !c.comparison.entry.orientationOnly && (c.comparison.percentile != null || c.comparison.band != null))
      expect(sel.primary?.ruleId).toBe(first?.ruleId)
      expect(sel.percentile?.ruleId).toBe(sel.primary?.comparison.percentile != null ? sel.primary.ruleId : undefined)
      if (first) mitStufe++
      for (const { e, orientationOnly, persons } of vorher) {
        if (orientationOnly == null) delete e.orientationOnly
        else e.orientationOnly = orientationOnly
        if (persons == null) delete e.persons
        else e.persons = persons
      }
    }
    expect(multi).toBeGreaterThan(20)
    expect(mitStufe).toBeGreaterThan(100)
  })

  test('A-68 Gründe ohne Stufe, gesperrte Normen, Varianten, Nachschlagen', () => {
    const person = { sex: 'male' as const, ageYears: 30, disciplineIds: [] }
    expect(selectReferences('plank_hold', {}, person).gap).toBe('no_value')
    // Ohne Abbruchregel passt keine der Varianten; ausserhalb jeder Altersspanne gibt es gar keine Referenz.
    expect(selectReferences('plank_hold', { durationSeconds: 60 }, person).gap).toBe('no_variant')
    expect(selectReferences('plank_hold', { durationSeconds: 60 }, { ...person, ageYears: 90 }).gap).toBe('no_reference')
    const none = { sex: null, birthDate: null, disciplineIds: [] }
    expect(selectForResult(res('plank_hold', 1000, 1), none).gap).toBe('implausible_value')
    expect(lookupPercentile(res('plank_hold', 60, 1))).toBeNull()
    expect(lookupCandidate(res('plank_hold', 60, 1))).toBeNull()
    for (const w of WITHHELD_REFERENCES.slice(0, 40)) {
      const hit = withheldFor(w.testSlug, w.metricKeys[0], w.sex === 'all' ? 'male' : w.sex, w.ageMin, w.disciplineIds?.[0] ?? null)
      expect(hit, w.basisId).not.toBeNull()
      expect(withheldFor(w.testSlug, w.metricKeys[0], 'male', null, null)).toBeNull()
    }
    for (const c of referencedChoices('grip_strength', 'posture')) expect(REFERENCES.some((e) => e.testSlug === 'grip_strength' && e.requires?.values?.posture === c)).toBe(true)
    const b = basisOf({ entry: syn({ method: 'mean_sd', disciplineIds: ['b', 'a'] }) } as never)
    expect([b.evidence, b.key]).toEqual(['model', 'model|population|a+b|x'])
  })

  test('A-69 Wert der nächsten Stufe: Umkehrung derselben Referenz', () => {
    const thresholds: Record<string, number> = { average: 15.9, good: 50, very_good: 84.1, elite: 97.7 }
    const current = { average: 'weak', good: 'average', very_good: 'good', elite: 'very_good' } as const
    const r = rng(69)
    let done = 0
    for (let i = 0; i < 400; i++) {
      const level = (['average', 'good', 'very_good', 'elite'] as const)[i % 4]
      const dir = i % 8 < 4 ? 'higher_is_better' : 'lower_is_better'
      const sign = dir === 'higher_is_better' ? 1 : -1
      const mean = 100 + r() * 100
      const sd = 1 + r() * 20
      const value = mean + sign * phiInverse(thresholds[level] / 100) * sd
      const own = value - sign * (1 + r() * 30)
      const got = targetForNextLevel({ entry: syn({ mean, sd }) } as never, current[level], own, dir)!
      close(got.value, value, sd * 2e-4)
      close(got.distance, sign * (value - own), sd * 2e-4)
      expect(got.level).toBe(level)
      done++
    }
    const list = REFERENCES.filter((e) => e.method === 'percentiles')
    for (const roh of list) {
      const { entry, scale, values } = vollGross(roh)
      const dir = ownDirection(entry)
      const sign = dir === 'higher_is_better' ? 1 : -1
      for (const level of ['average', 'good', 'very_good', 'elite'] as const) {
        const p = thresholds[level]
        const k = scale.findIndex((s) => s >= p)
        let want: number | null = null
        // Aus dem Median allein entsteht kein Ziel: eine Stützstelle ist keine Verteilung.
        if (k >= 0 && p >= scale[0] && scale.length > 1) {
          if (scale[k] === p) want = values[k]
          else if (!entry.withheldAnchors?.some((w) => w > scale[k - 1] && w < scale[k])) want = values[k - 1] + ((p - scale[k - 1]) / (scale[k] - scale[k - 1])) * (values[k] - values[k - 1])
        }
        const own = sign > 0 ? Math.min(...entry.values!) - 1 : Math.max(...entry.values!) + 1
        const got = targetForNextLevel({ entry } as never, current[level], own, dir)
        if (want == null) expect(got).toBeNull()
        else {
          close(got?.value, want, 1e-9, entry.id)
          done++
        }
      }
    }
    expect(done).toBeGreaterThan(440)
    expect(nextLevel('elite')).toBeNull()
    expect(targetForNextLevel({ entry: syn({ method: 'median', median: 5 }) } as never, 'weak', 1, 'higher_is_better')).toBeNull()
    expect(targetForNextLevel({ entry: syn({ mean: 10, sd: 1 }) } as never, 'weak', 100, 'higher_is_better')).toBeNull()
  })
})

// --- Alter ----------------------------------------------------------------------

test.describe('Alter und Messalter', () => {
  test('A-70 vollendete Jahre am Messdatum (auch 29. Februar, Zeitzonen)', () => {
    const r = rng(70)
    const day = (t: number) => new Date(t).toISOString().slice(0, 10)
    const count = (born: string, on: string) => {
      const [y, m, d] = born.split('-').map(Number)
      let k = -1
      while (Date.UTC(y + k + 1, m - 1, d) <= Date.parse(on)) k++
      return k
    }
    for (let i = 0; i < 2000; i++) {
      const born = i % 10 === 0 ? `${1960 + 4 * Math.floor(r() * 10)}-02-29` : day(Date.UTC(1940, 0, 1) + Math.floor(r() * 25000) * DAY)
      const on = day(Date.parse(born) + Math.floor(r() * 30000) * DAY)
      const want = count(born, on)
      if (want <= 120) close(ageAt(born, on), want, 0, `${born} ${on}`)
      // Mittag Ortszeit in jeder Zone UTC−10 … +13:45 bleibt derselbe Kalendertag
      const offset = -10 + Math.floor(r() * 96) / 4
      const stamp = new Date(Date.parse(`${on}T12:00:00Z`) - offset * 3_600_000).toISOString()
      if (want <= 120) close(ageAt(born, stamp), want, 0, `${born} ${stamp}`)
    }
    for (const [b, a] of [[null, '2025-01-01'], ['2025-02-30', '2026-01-01'], ['2025', '2026-01-01'], ['2025-01-02', '2025-01-01'], ['1800-01-01', '2025-01-01'], ['2000-01-01', 'kein Datum']] as const) expect(ageAt(b, a)).toBeNull()
  })

  test('A-71 Altersklassen', () => {
    for (let a = 0; a <= 120; a++) expect(ageClass(a)).toBe(a < 20 ? 'u20' : a >= 60 ? '60plus' : `${Math.floor(a / 10)}0s`)
    expect([ageClass(null), ageClass(NaN), ageClass(19.9)]).toEqual([null, null, 'u20'])
  })

  test('A-72 Kennzahlen beim Messalter neu gerechnet (30-15 IFT, Beep-Test)', () => {
    const r = rng(72)
    for (let i = 0; i < 300; i++) {
      const age = 8 + Math.floor(r() * 50)
      const birth = `${2025 - age}-01-01`
      const v = 12 + Math.floor(r() * 20) / 2
      const kg = 50 + r() * 50
      const sex = i % 2 ? 'male' : 'female'
      const ift = res('ift_30_15', v, 10, { bodyWeightKg: kg, sex, ageYears: null, metrics: { vIftKmh: v } })
      const got = atMeasurementAge(ift, birth)
      const g = sex === 'male' ? 1 : 2
      close(got.ageYears, age, 0)
      close(got.metrics.vo2max_ift_ml_kg_min, 28.3 - 2.15 * g - 0.741 * age - 0.0357 * kg + 0.0586 * age * v + 1.03 * v, 0.000501)
      expect(got.asStored?.ageYears).toBeNull()
      expect(ift.metrics.vo2max_ift_ml_kg_min).toBeUndefined()
      const level = 1 + Math.floor(r() * 30) / 2
      const beep = atMeasurementAge(res('beep_test_20m', level, 10, { ageYears: null }), birth)
      const speed = 8 + 0.5 * level
      const A = Math.min(age, 18)
      close(beep.metrics.vo2max_ml_kg_min, 31.025 + 3.238 * speed - 3.248 * A + 0.1536 * speed * A, 0.000501)
    }
    const same = res('plank_hold', 5, 10)
    expect(atMeasurementAge(same, null)).toBe(same)
  })

  test('A-73 Höchstalter einer Messung', () => {
    const r = rng(73)
    for (let i = 0; i < 300; i++) {
      const v = -100 + r() * 1000
      close(clampMaxAge(v), Math.min(730, Math.max(14, Math.round(v))), 0)
    }
    expect([clampMaxAge(NaN), clampMaxAge(''), clampMaxAge(null), clampMaxAge(Infinity)]).toEqual([null, null, null, null])
    expect(resolveMaxAge('a', { defaultDays: 50, perTest: { a: 20 } })).toEqual({ days: 20, source: 'test' })
    expect(resolveMaxAge('a', { defaultDays: 50, perTest: {} }, { a: 30 })).toEqual({ days: 30, source: 'product_test' })
    expect(resolveMaxAge('a', { defaultDays: 50, perTest: {} })).toEqual({ days: 50, source: 'default' })
    expect(resolveMaxAge('a')).toEqual({ days: 120, source: 'product' })
  })
})

// --- Nachgeholt: A-80 bis A-82, A-31, A-48, A-54b, A-55b --------------------------

const male = (disciplineIds: string[], level?: string) => ({
  sex: 'male' as const,
  birthDate: null,
  disciplineIds,
  ...(level && { mainSport: { disciplineId: disciplineIds[0] ?? null, performanceLevel: level as never, position: '', weightClass: '' } }),
})
const levelOf = (p: number) => (p >= 97.7 ? 'elite' : p >= 84.1 ? 'very_good' : p >= 50 ? 'good' : p >= 15.9 ? 'average' : 'weak')

test.describe('Vergleichsliste der Bewertung', () => {
  const KEYS = ['previous', 'baseline', 'average', 'best', 'longterm', 'reference', 'sport', 'organisation']

  test('A-80c Durchschnitt erst ab der fünften Messung (LEISTUNGSBEWERTUNG Nr. 4)', () => {
    const available = [3, 4, 5].map((n) => {
      const list = Array.from({ length: n }, (_, d) => res('plank_hold', 90 + d, d * 7))
      return assessPerformance(list, list[n - 1]).comparisons.find((c) => c.key === 'average')!.available
    })
    expect(available).toEqual([false, false, true])
  })

  test('A-80 acht Vergleiche nach LEISTUNGSBEWERTUNG Nr. 1–6: eigene Messungen', () => {
    const r = rng(80)
    const verdicts = new Set<string>()
    for (let i = 0; i < 500; i++) {
      const slug = i % 2 ? 'plank_hold' : 'sprint_10m'
      const step = i % 2 ? 1 : 0.01
      const lower = i % 2 === 0
      const n = 1 + (i % 9)
      const drift = (r() - 0.5) * (i % 2 ? 6 : 0.08)
      const v = series(r, n, i % 2 ? 90 : 2.2, i % 2 ? 4 : 0.04, step).map((x, k) => Math.round((x + drift * k) * 100) / 100)
      const list = v.map((x, d) => res(slug, x, d * 7))
      const now = list[n - 1]
      const a = assessPerformance([...list].reverse(), now)
      expect(a.comparisons.map((c) => c.key)).toEqual(KEYS)
      const c = Object.fromEntries(a.comparisons.map((x) => [x.key, x]))
      // Der beurteilte Wert steckt nie im eigenen Vergleichswert.
      const earlier = v.slice(0, -1)
      const value = v[n - 1]
      const directed = (base: number) => ((lower ? base - value : value - base) / base) * 100
      const own = (key: string, base: number[]) => {
        const mean = avg(base)
        expect(c[key].available, `${key} n=${n}`).toBe(true)
        expect(c[key].personal).toBe(true)
        close(c[key].base?.value, mean, 1e-9, key)
        close(c[key].base?.count, base.length, 0)
        close(c[key].difference, value - mean, 1e-9, key)
        close(c[key].changePercent, directed(mean), 0.0501, key)
      }
      const judged = (key: string, base: number[]) => {
        own(key, base)
        const limit = myLimit(earlier, base.length, step)
        const diff = value - avg(base)
        if (limit == null) expect(c[key].verdict).toBe('unknown_error')
        else if (!nearLimit(diff, limit)) {
          expect(c[key].verdict, `${key} n=${n}`).toBe(myVerdict(diff, limit, lower))
          verdicts.add(c[key].verdict!)
        }
      }
      if (n === 1) {
        for (const key of ['previous', 'baseline', 'average', 'best', 'longterm']) expect([c[key].available, c[key].reason]).toEqual([false, 'first'])
        continue
      }
      judged('previous', earlier.slice(-1))
      if (n === 2) {
        expect([c.baseline.available, c.baseline.reason]).toEqual([false, 'same_as_previous'])
        expect([c.average.available, c.average.reason]).toEqual([false, 'same_as_previous'])
        expect([c.longterm.available, c.longterm.reason]).toEqual([false, 'too_few'])
      } else {
        judged('baseline', earlier.slice(0, 1))
        // Unter fünf Messungen: eigener Fall M-A06.
        if (n >= 5) judged('average', earlier.slice(-4))
      }
      const best = lower ? Math.min(...earlier) : Math.max(...earlier)
      own('best', [best])
      expect(c.best.verdict).toBeNull()
      if (n >= 3) {
        const x = v.map((_, d) => d * 7)
        const fit = ols(x, v)
        const span = x[n - 1]
        const change = fit.b * span
        expect(c.longterm.available).toBe(true)
        close(c.longterm.difference, change, 1e-7)
        close(c.longterm.changePercent, ((lower ? -change : change) / avg(v)) * 100, 0.0501)
        const det = n < 5 ? null : Math.max((tExact(n - 2) * Math.sqrt(fit.sse / (n - 2)) * span) / Math.sqrt(fit.sxx), step)
        if (det == null) expect(c.longterm.verdict).toBe('unknown_error')
        else if (!nearLimit(change, det)) expect(c.longterm.verdict).toBe(myVerdict(change, det, lower))
      }
    }
    expect(verdicts.size).toBeGreaterThanOrEqual(3)
  })

  test('A-80b Referenzgruppe, Sportart, Organisation: je die richtige Gruppe', () => {
    const entry = (label: string, mean: number, extra: Partial<ReferenceEntry>) =>
      ({ testSlug: 'plank_hold', metricKey: 'durationSeconds', method: 'mean_sd' as const, mean, sd: 20, sex: 'all' as const, ageMin: 0, ageMax: 120, cohortLabel: { de: label, en: label }, cohort: 'athlete' as const, disciplineIds: ['mma'], ...extra })
    const r = rng(81)
    for (let i = 0; i < 200; i++) {
      const value = Math.round(40 + r() * 120)
      const result = res('plank_hold', value, 1)
      const means = { population: 70 + Math.round(r() * 40), sport: 90 + Math.round(r() * 40), organisation: 110 + Math.round(r() * 30) }
      withReference(entry('Volk', means.population, { cohort: 'population', disciplineIds: undefined }), () =>
        withReference(entry('Sport', means.sport, {}), () =>
          withReference(entry('Dienst', means.organisation, { cohort: 'population', disciplineIds: undefined, categories: ['T'] as never }), () => {
            const c = Object.fromEntries(assessPerformance([result], result, { context: male(['mma']) }).comparisons.map((x) => [x.key, x]))
            for (const [key, mean] of [['reference', means.population], ['sport', means.sport], ['organisation', means.organisation]] as const) {
              const p = Math.min(99, Math.max(1, phi((value - mean) / 20) * 100))
              expect([c[key].available, c[key].personal]).toEqual([true, false])
              close(c[key].reference?.percentile, p, 2e-5, key)
              if (Math.abs(p - 15.9) > 0.05 && Math.abs(p - 84.1) > 0.05 && Math.abs(p - 97.7) > 0.05 && Math.abs(p - 50) > 1e-6) expect(c[key].level).toBe(levelOf(p))
              expect(c[key].verdict).toBeNull()
            }
          }),
        ),
      )
    }
    const one = res('plank_hold', 60, 1)
    const none = Object.fromEntries(assessPerformance([one], one, { context: male([]) }).comparisons.map((x) => [x.key, x]))
    expect([none.reference.reason, none.sport.reason, none.organisation.reason]).toEqual(['no_reference', 'no_sport', 'no_organisation'])
  })

  test('A-81 Gerätewechsel: stark gerätegebunden kein Urteil, sonst Rückfall auf die letzte Messung', () => {
    const r = rng(82)
    let fallback = 0
    for (let i = 0; i < 300; i++) {
      const v = series(r, 6, 2.2, 0.04, 0.01)
      if (i % 3 === 0) v[5] = r2d(v[5] - 0.3)
      const make = (devices: string[]) => v.map((x, d) => res('sprint_10m', x, d * 7, ctxEq(devices[d])))
      const run = (devices: string[]) => {
        const list = make(devices)
        return assessPerformance(list, list[5])
      }
      const changed = run(['a', 'a', 'a', 'a', 'a', 'b'])
      expect([changed.reliable.verdict, changed.reliable.reason]).toEqual([null, 'equipment'])
      close(changed.observed?.difference, v[5] - v[4], 1e-9)
      for (const c of changed.comparisons.filter((x) => ['previous', 'baseline', 'average'].includes(x.key))) expect([c.verdict, c.verdictReason]).toEqual(['unknown_error', 'equipment'])
      const earlier = v.slice(0, 5)
      // gleiche Geräte trotz anderer Schreibweise
      const same = run(['A', ' a', 'a ', 'A', 'a', 'a'])
      const avgLimit = myLimit(earlier, 4, 0.01)!
      const avgDiff = v[5] - avg(earlier.slice(-4))
      if (!nearLimit(avgDiff, avgLimit)) expect([same.reliable.comparedTo, same.reliable.verdict]).toEqual(['average', myVerdict(avgDiff, avgLimit, true)])
      // fremdes Gerät weiter hinten: vier Messungen auf dem eigenen genügen, sie allein bilden Mittel und Streuung
      const older = run(['a', 'b', 'a', 'a', 'a', 'a'])
      const own = [v[0], v[2], v[3], v[4]]
      const ownLimit = myLimit(own, 4, 0.01)!
      if (!nearLimit(v[5] - avg(own), ownLimit)) {
        fallback++
        expect([older.reliable.comparedTo, older.reliable.verdict]).toEqual(['average', myVerdict(v[5] - avg(own), ownLimit, true)])
      }
      // zu wenige auf dem eigenen Gerät: Urteil gegen die letzte Messung, Streuung aus allen
      const few = run(['a', 'b', 'b', 'a', 'a', 'a'])
      const one = myLimit(earlier, 1, 0.01)!
      if (!nearLimit(v[5] - v[4], one)) expect([few.reliable.comparedTo, few.reliable.verdict]).toEqual(['previous', myVerdict(v[5] - v[4], one, true)])
      // Gerät nur bei einer Seite angegeben: kein «gleiches Gerät»
      expect(run(['', '', '', '', '', 'a']).reliable.reason).toBe('equipment')
      expect(run(['', '', '', '', '', '']).reliable.reason).toBeNull()
    }
    expect(fallback).toBeGreaterThan(200)
  })

  test('A-81b gerätekritisch: nur dasselbe Gerät zählt, auch für die Streuung', () => {
    const r = rng(83)
    for (let i = 0; i < 200; i++) {
      const mine = series(r, 6, 45, 1.5, 0.5)
      const other = series(r, 4, 70, 9, 0.5)
      const list = [...mine.map((x, d) => res('grip_strength', x, d * 14, ctxEq('hand-a'))), ...other.map((x, d) => res('grip_strength', x, d * 14 + 3, ctxEq('hand-b')))]
      const a = assessPerformance(list, list[5])
      close(a.count, 6, 0)
      const earlier = mine.slice(0, 5)
      const base = avg(earlier.slice(-4))
      close(a.reliable.base?.value, base, 1e-9)
      const limit = myLimit(earlier, 4, 0.5)!
      close(a.reliable.detectable, limit, limit * 0.015)
      if (!nearLimit(mine[5] - base, limit)) expect(a.reliable.verdict).toBe(myVerdict(mine[5] - base, limit, false))
    }
  })

  test('A-81c veröffentlichter Messfehler, solange die eigene Streuung fehlt', () => {
    const r = rng(84)
    const seen = new Set<string>()
    for (let i = 0; i < 600; i++) {
      const ift = i % 2 === 0
      const k = 1 + Math.floor(r() * 6)
      const step = ift ? 0.5 : 1
      const v = series(r, k + 1, ift ? 19 : 60, ift ? 0.8 : 6, step)
      const list = v.map((x, d) => res(ift ? 'ift_30_15' : 'burpee_test_3min', x, d * 7, { ageYears: 19, ...measuredBy(ift ? 'audio_protocol' : 'rep_count') }))
      const a = assessPerformance(list, list[k], { published: CAPTURED_ERRORS, context: male(['football'], 'elite') })
      const earlier = v.slice(0, -1)
      const base = k >= 4 ? avg(earlier.slice(-4)) : earlier[k - 1]
      const count = k >= 4 ? 4 : 1
      const published = k >= 4 ? false : k >= 2
      const limit = k >= 4 ? myLimit(earlier, 4, step) : published ? Math.max(2.093 * (ift ? 0.35 : 2.8) * Math.sqrt(1 + 1 / count), step) : null
      const diff = v[k] - base
      if (limit != null && k >= 4 && nearLimit(diff, limit)) continue
      expect(a.reliable.verdict, `k=${k} ${v}`).toBe(limit == null ? null : myVerdict(diff, limit, false))
      expect(a.reliable.basis).toBe(limit == null ? null : published ? 'published' : 'own')
      if (limit != null) close(a.reliable.detectable, limit, published ? 1e-9 : limit * 0.015)
      else expect(a.reliable.detectable).toBeNull()
      expect(!!a.reliable.literature).toBe(published)
      seen.add(`${ift}-${a.reliable.basis}-${a.reliable.verdict}`)
    }
    expect(seen.size).toBeGreaterThanOrEqual(10)
  })

  test('A-82 jüngstes Terminpaar und Perzentil je Ergebnis', () => {
    const r = rng(85)
    let pairs = 0
    for (let i = 0; i < 300; i++) {
      const list = Array.from({ length: Math.floor(r() * 8) }, (_, k) => ({ id: `a${k}`, performedOn: iso(k * 9 + Math.floor(r() * 8)).slice(0, 10), status: r() < 0.6 ? 'completed' : 'draft' })).sort(() => r() - 0.5)
      const done = list.filter((a) => a.status === 'completed')
      const got = An.latestComparablePair(list as never)
      if (done.length < 2) {
        expect(got).toBeNull()
        continue
      }
      pairs++
      const newest = done.reduce((a, b) => (b.performedOn > a.performedOn ? b : a))
      const second = done.filter((a) => a !== newest).reduce((a, b) => (b.performedOn > a.performedOn ? b : a))
      expect(got!.map((a) => a.id)).toEqual([second.id, newest.id])
    }
    expect(pairs).toBeGreaterThan(100)
    for (let i = 0; i < 200; i++) {
      const value = 30 + r() * 120
      const mean = 60 + r() * 60
      const result = res('plank_hold', value, 1)
      withReference({ testSlug: 'plank_hold', metricKey: 'durationSeconds', method: 'mean_sd', mean, sd: 15 }, () => {
        close(An.resultPercentile(result, male(['mma'])), Math.min(99, Math.max(1, phi((value - mean) / 15) * 100)), 2e-5)
        expect(An.resultPercentile(result, male(['judo']))).toBeNull()
      })
    }
  })
})

test.describe('Nachkommastellen, führende Grundlage, Belegstufe, Kohorte', () => {
  const START = new Date(iso(0))

  test('A-31 Ableseschritt und Stellen folgen dem Raster der Werte', () => {
    const r = rng(31)
    // [Test, Wertschritt, erwarteter Rauschschritt, gezeigte Stellen]
    const cases = [
      ['plank_hold', 1, 1, 0],
      ['plank_hold', 0.5, 0.1, 1],
      ['plank_hold', 0.25, 0.01, 1],
      ['sprint_10m', 0.01, 0.01, 2],
      ['sprint_10m', 0.001, 0.001, 2],
      ['back_squat_1rm', 1, 1, 0],
      ['back_squat_1rm', 0.5, 0.1, 1],
      ['back_squat_1rm', 0.25, 0.1, 1],
    ] as const
    for (let i = 0; i < 400; i++) {
      const [slug, grid, step, decimals] = cases[i % cases.length]
      // ein Wert, der wirklich auf dem feinsten Teil des Rasters liegt
      const k = Math.floor(r() * 50)
      const value = slug === 'sprint_10m' ? Math.round((2 + k * 0.01 + (grid === 0.001 ? 0.003 : 0)) * 1000) / 1000 : 100 + k + (grid === 1 ? 0 : grid)
      const list = [0, 1, 2, 3].map((d) => res(slug, value, d * 10))
      const p = projectForm(list, slug, iso(40).slice(0, 10), null, START)
      expect(p.verdict).toBe('projected')
      close(p.decimals, decimals, 0, `${slug} ${value}`)
      const fit = ols([0, 10, 20, 30], [value, value, value, value])
      const half = tExact(2) * Math.sqrt(((step * step) / 12) * (1 + 1 / 4 + (40 - fit.mx) ** 2 / fit.sxx))
      // Band auf höchstens zwei bzw. die gezeigten Stellen gerundet
      close(p.band?.[0], value - half, 0.0051 + half * 3e-4, `${slug} ${value} unten`)
      close(p.band?.[1], value + half, 0.0051 + half * 3e-4, `${slug} ${value} oben`)
    }
  })

  test('A-48 führende Grundlage: eigene Sportart vor Zweitsport vor Bevölkerung, publiziert vor Modell, dann jüngste', () => {
    const groups = ['own', 'other', 'none'] as const
    const methods = ['percentiles', 'mean_sd'] as const
    const make = (testSlug: string, metricKey: string, g: (typeof groups)[number], method: (typeof methods)[number], label: string) => ({
      testSlug,
      metricKey,
      method,
      ...(method === 'percentiles'
        ? { percentileAnchors: [10, 25, 50, 75, 90, 95], values: testSlug === 'row_2000m' ? [520, 490, 460, 430, 400, 370] : [30, 35, 40, 45, 50, 55] }
        : { mean: testSlug === 'row_2000m' ? 440 : 42, sd: testSlug === 'row_2000m' ? 40 : 7 }),
      cohort: (g === 'none' ? 'population' : 'athlete') as 'population' | 'athlete',
      disciplineIds: g === 'own' ? ['mma'] : g === 'other' ? ['judo'] : undefined,
      cohortLabel: { de: label, en: label },
      sex: 'all' as const,
      ageMin: 0,
      ageMax: 120,
    })
    const interpolate = (v: number[], x: number) => {
      const ps = [10, 25, 50, 75, 90, 95]
      for (let k = 0; k < 5; k++) if ((x - v[k]) * (x - v[k + 1]) <= 0) return ps[k] + ((x - v[k]) / (v[k + 1] - v[k])) * (ps[k + 1] - ps[k])
      throw new Error('ausserhalb')
    }
    const r = rng(48)
    let cases = 0
    for (let i = 0; i < 6; i++) {
      const vo2 = 33 + r() * 18
      const rowT = 385 + r() * 120
      for (const gc of groups)
        for (const mc of methods)
          for (const gr of groups)
            for (const mr of methods)
              for (const cooperNewer of [true, false]) {
                const cooper = res('cooper_12min', 2800, cooperNewer ? 9 : 5, { metrics: { vo2max_ml_kg_min: vo2 } })
                const row = res('row_2000m', rowT, cooperNewer ? 5 : 9)
                const pc = mc === 'percentiles' ? interpolate([30, 35, 40, 45, 50, 55], vo2) : Math.min(99, Math.max(1, phi((vo2 - 42) / 7) * 100))
                const pr = mr === 'percentiles' ? interpolate([520, 490, 460, 430, 400, 370], rowT) : Math.min(99, Math.max(1, phi((440 - rowT) / 40) * 100))
                const key = (g: string, m: string, newer: boolean) => [g === 'own' ? 2 : g === 'other' ? 1 : 0, m === 'percentiles' ? 1 : 0, newer ? 1 : 0]
                const a = key(gc, mc, cooperNewer)
                const b = key(gr, mr, !cooperNewer)
                const at = a.findIndex((v, k) => v !== b[k])
                const want = a[at] > b[at] ? pc : pr
                withReference(make('cooper_12min', 'vo2max_ml_kg_min', gc, mc, 'C'), () =>
                  withReference(make('row_2000m', 'durationSeconds', gr, mr, 'R'), () => {
                    const axis = radarProfile([cooper, row], 'population', new Date(iso(20)), null, male(['mma', 'judo'])).find((x) => x.axisId === 'endurance')!
                    close(axis.score, want, 0.0501, `${gc}/${mc} ${gr}/${mr} ${cooperNewer}`)
                    close(axis.otherBasisTests, 1, 0)
                  }),
                )
                cases++
              }
    }
    expect(cases).toBe(432)
  })

  const axisWith = (testCount: number) =>
    discipline.axisIds.map((id) => ({ axisId: id, dimension: null, score: 40, testCount, latestPerformedAt: null, hasData: testCount > 0 }) as RadarAxis)
  const discipline = DISCIPLINES.find((d) => (d.dimensionWeights.endurance ?? 0) >= 0.7 && d.axisIds.includes('endurance'))!

  test('A-54b Belegstufe: ab 3 stark, 2 mittel, sonst schwach (nur Datenmenge)', () => {
    for (let n = 0; n <= 200; n++) {
      for (const row of requirementGap(axisWith(n), discipline.id).ranked) {
        close(row.measurements, n, 0)
        expect(row.evidence).toBe(n >= 3 ? 'strong' : n === 2 ? 'moderate' : 'weak')
      }
    }
    expect(requirementGap(axisWith(3), discipline.id).ranked.length).toBeGreaterThan(0)
  })

  test('A-54c «aus N Messungen» zählt Messungen, nicht Tests (M-A05)', () => {
    // fünf Ausdauermessungen desselben Tests; die Oberfläche schreibt «aus {count} Messungen»
    const list = [1, 2, 3, 4, 5].map((d) => res('cooper_12min', 2500 + d * 10, d * 20, { metrics: { vo2max_ml_kg_min: 40 + d } }))
    const axes = radarProfile(list, 'personal_best', new Date(iso(120)), discipline.id)
    const row = requirementGap(axes, discipline.id).ranked.find((x) => x.axisId === 'endurance')!
    close(row.measurements, 5, 0)
  })

  test('A-55b erster Ausschlussgrund: Einwilligung, Test, Durchführung, Person', () => {
    const spec = protocolSpecFor('standing_broad_jump')!
    expect(spec.methods.length).toBeGreaterThan(0)
    const ORDER = ['no_consent', 'not_standardized', 'protocol_unknown', 'method_unknown', 'protocol_deviation', 'no_value', 'sex_unknown', 'age_unknown', 'minor']
    let ok = 0
    for (let mask = 0; mask < 1 << 9; mask++) {
      const has = (k: number) => (mask & (1 << k)) !== 0
      if (has(7) && has(8)) continue // Alter kann nicht zugleich fehlen und minderjährig sein
      const source = res('standing_broad_jump', 2, 30, {
        sex: (has(6) ? null : 'female') as never,
        ageYears: has(7) ? null : has(8) ? 17 : 30,
      })
      const result = {
        ...source,
        testSlug: has(1) ? 'gibt_es_nicht' : 'standing_broad_jump',
        values: {},
        metrics: has(5) ? {} : { distanceM: 2.4 },
        protocol: { version: has(2) ? undefined : '1.0', method: has(3) ? undefined : spec.methods[0], deviation: has(4) ? 'Schuhe' : '', abortReason: '' },
      }
      const got = cohortContribution(result as never, 'distanceM', !has(0))
      const want = ORDER.find((_, k) => has(k))
      if (want) expect(got, `maske ${mask}`).toEqual({ ok: false, reason: want })
      else {
        ok++
        expect(got).toEqual({ ok: true, record: { testSlug: 'standing_broad_jump', metricKey: 'distanceM', protocolVersion: '1.0', method: spec.methods[0], sex: 'female', ageBand: '30s', year: 2025, value: 2.4 } })
      }
    }
    expect(ok).toBe(1)
    const base = { testSlug: 't', metricKey: 'm', protocolVersion: '1', method: 'x', sex: 'male', ageBand: '20s' }
    const keys = new Set([base, ...Object.keys(base).map((k) => ({ ...base, [k]: 'anders' }))].map((x) => cohortKeyOf(x as never)))
    close(keys.size, 7, 0)
    expect(cohortKeyOf({ ...base, year: 2020, value: 1 } as never)).toBe(cohortKeyOf(base as never))
  })
})
