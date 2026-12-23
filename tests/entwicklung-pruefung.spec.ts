import { expect, test } from '@playwright/test'
import { TEST_CATALOG } from '../src/data/testCatalog'
import type { PublishedError } from '../src/data/measurementError'
import { testTrend } from '../src/domain/analytics'
import { changeReport, comparableResults } from '../src/domain/change'
import { overallTrend } from '../src/domain/coach'
import { effectReport } from '../src/domain/cockpit'
import { projectForm } from '../src/domain/formProjection'
import { ruleById } from '../src/domain/insightEngine'
import { comparableKey, motionTrend, type MotionPoint } from '../src/domain/motionRecord'
import { assessPerformance } from '../src/domain/performanceAssessment'
import type { StoredResult } from '../src/lib/store/localStore'

/**
 * Unabhängige Prüfung der persönlichen Entwicklung (docs/sprint/ENTWICKLUNG-PRUEFUNG.md).
 * `test.fail` hält einen belegten Mangel fest: Der Fall beschreibt das richtige
 * Verhalten und wird nach der Behebung zu einem gewöhnlichen Prüffall.
 */

const DAY = 86_400_000
const T0 = Date.UTC(2026, 0, 5, 9)
let serial = 0
const measured = (score: number, day: number, slug = 'cooper_12min', more: Partial<StoredResult> = {}): StoredResult =>
  ({
    id: `r${serial++}`, testSlug: slug, performedAt: new Date(T0 + day * DAY).toISOString(), values: {}, metrics: {}, score,
    bodyWeightKg: null, ageYears: null, sex: null, assessmentId: null, attempts: [], attemptSelection: null,
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, photo: null, createdAt: '2026-01-01T10:00:00.000Z', ...more,
  }) as StoredResult

/** Fester Startwert: derselbe Lauf ergibt dieselben Zahlen. */
function gaussian(seed: number) {
  let s = seed
  const u = () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u())
}
const loud = (v: string) => v === 'better' || v === 'worse'

test.describe('Was hält', () => {
  test('ein einzelnes Urteil meldet ohne Veränderung höchstens rund 5 % (unabhängige Messungen)', () => {
    const g = gaussian(1)
    for (const n of [5, 8, 12]) {
      let hits = 0
      for (let i = 0; i < 4000; i++) {
        const s = Array.from({ length: n }, (_, k) => measured(100_000 + 3000 * g(), k * 30))
        if (loud(changeReport(s, s[n - 1]).verdict)) hits++
      }
      // 5 % und drei Standardfehler der Simulation.
      expect(hits / 4000, `${n} Messungen`).toBeLessThan(0.05 + 3 * Math.sqrt((0.05 * 0.95) / 4000))
    }
  })

  test('mit zwei bis vier Messungen gibt es ohne Literaturwert kein Urteil', () => {
    for (const n of [2, 3, 4]) {
      const s = Array.from({ length: n }, (_, k) => measured(k === n - 1 ? 3000 : 2000 + k, k * 30))
      expect(changeReport(s, s[n - 1])).toMatchObject({ verdict: 'unknown_error', reason: 'too_few', detectable: null })
      expect(assessPerformance(s, s[n - 1]).comparisons.filter((c) => c.verdict && c.verdict !== 'unknown_error')).toEqual([])
    }
  })

  test('gegen die eigene Bestleistung wird nicht geurteilt', () => {
    const s = [2500, 2510, 2490, 2900, 2505, 2500].map((v, k) => measured(v, k * 30))
    expect(assessPerformance(s, s[5]).comparisons.find((c) => c.key === 'best')).toMatchObject({ available: true, verdict: null })
  })

  test('andere Last, anderes Verfahren und anderer Abbruch werden nicht verglichen', () => {
    const now = measured(60, 30, 'farmers_carry', { values: { loadKg: 40, distanceM: 20 } })
    const other = (more: Partial<StoredResult>) => comparableResults([measured(60, 0, 'farmers_carry', { values: { loadKg: 40, distanceM: 20 }, ...more }), now], 'farmers_carry', undefined, now)
    expect(other({})).toHaveLength(2)
    expect(other({ values: { loadKg: 30, distanceM: 20 } })).toHaveLength(1)
    expect(other({ protocol: { ...now.protocol!, method: 'hand_timed' as never } })).toHaveLength(1)
    expect(other({ protocol: { ...now.protocol!, abortReason: 'Krampf' } })).toHaveLength(1)
  })
})

test.describe('Mängel', () => {
  // Fünf Tage ohne klare Richtung; je Tag dreimal fast derselbe Wert ist nicht dreimal so viel Beleg.
  const DAILY = [2500, 2580, 2530, 2610, 2590]
  const once = () => DAILY.map((v, d) => measured(v, d * 30))
  const thrice = () => DAILY.flatMap((v, d) => [0, 1, 2].map((k) => measured(v + (k - 1), d * 30 + k / 48)))

  test('E-1: Wiederholungen am selben Tag machen aus einer offenen Reihe keinen Trend', () => {
    test.fail()
    expect(testTrend(once(), 'cooper_12min').label).toBe('stable')
    expect(testTrend(thrice(), 'cooper_12min').label).toBe('stable')
  })

  test('E-1: Wiederholungen am selben Tag machen das Band der Vorhersage nicht enger', () => {
    test.fail()
    const width = (s: StoredResult[]) => {
      const [low, high] = projectForm(s, 'cooper_12min', '2026-06-05', null, new Date(s.at(-1)!.performedAt)).band!
      return high - low
    }
    expect(width(thrice())).toBeGreaterThan(0.9 * width(once()))
  })

  test('E-2: der erste Kamerasatz eines neuen Tages wird nicht an der Schwankung innerhalb eines Tages gemessen', () => {
    test.fail()
    const point = (value: number, day: number, set: number) => {
      const at = new Date(T0 + day * DAY + set * 300_000).toISOString()
      return { motion: { at, rule: 'x', unit: 'deg', algo: 'a', n: 5, nt: 5, rom: { mean: value, sd: null } }, day: at.slice(0, 10), kind: 'work' } as unknown as MotionPoint
    }
    // Gleichbleibende Beweglichkeit: von Tag zu Tag 3 Grad Streuung, innerhalb eines Tages 1 Grad.
    const g = gaussian(2)
    const rate = (sets: number) => {
      let hits = 0
      for (let i = 0; i < 2000; i++) {
        const p: MotionPoint[] = []
        for (let d = 0; d < 8; d++) {
          const form = 100 + 3 * g()
          for (let k = 0; k < (d === 7 ? 1 : sets); k++) p.push(point(form + g(), d * 3, k))
        }
        const { direction } = motionTrend(p, comparableKey(p[0].motion), 'rom')
        if (direction === 'higher' || direction === 'lower') hits++
      }
      return hits / 2000
    }
    const most = 0.05 + 3 * Math.sqrt((0.05 * 0.95) / 2000)
    expect(rate(1), 'ein Satz je Tag').toBeLessThan(most)
    expect(rate(3), 'drei Sätze je Tag').toBeLessThan(most)
  })

  test('E-3: zusammenhängende Tageswerte ohne Veränderung gelten nicht als Wirkung', () => {
    test.fail()
    const g = gaussian(3)
    let hits = 0
    for (let i = 0; i < 2000; i++) {
      let e = g()
      const v = Array.from({ length: 56 }, (_, k) => 80 + (e = k ? 0.95 * e + Math.sqrt(1 - 0.95 ** 2) * g() : e))
      if (effectReport(v.slice(0, 28), v.slice(28)).verdict.startsWith('above')) hits++
    }
    expect(hits / 2000).toBeLessThan(0.05 + 3 * Math.sqrt((0.05 * 0.95) / 2000))
  })

  test('E-4: die gezeigte Schwankung ist die Grenze, an der geurteilt wird', () => {
    test.fail()
    const r = effectReport([100, 103, 98, 102, 99], [106, 106])
    expect(r.verdict).toBe('within_noise')
    // Behebbar auch, indem der Text die Grenze statt der typischen Abweichung nennt; dann hier das neue Feld prüfen.
    // Text heute: «+5,6 %, innerhalb der Schwankung (±… %)».
    expect(r.typicalErrorPercent!).toBeGreaterThanOrEqual(Math.abs(r.changePercent!))
  })

  test('E-5: ein einziger Test entscheidet nicht über die Gesamtrichtung von zehn', () => {
    test.fail()
    const slugs = TEST_CATALOG.filter((x) => x.direction === 'higher_is_better' && (x.deviceBound ?? 'none') === 'none').slice(0, 10).map((x) => x.slug)
    const flat = [100_000, 103_000, 99_000, 102_000, 100_000, 101_000]
    const rising = [100_000, 104_000, 107_000, 112_000, 115_000, 120_000]
    const results = slugs.flatMap((slug, i) => (i === 0 ? rising : flat).map((v, k) => measured(v, k * 30, slug)))
    expect(slugs.map((s) => testTrend(results, s).label).filter((l) => l !== 'stable')).toEqual(['improving'])
    expect(overallTrend({ results } as never)).toBe('stable')
  })

  test('E-6: ein Versuch gegen den besten aus fünf wird nicht stillschweigend verglichen', () => {
    test.fail()
    const s = [40, 41, 39.5, 40.5, 40].map((v, k) => measured(v, k * 30, 'countermovement_jump'))
    const now = measured(44, 150, 'countermovement_jump', { attempts: [40, 42, 41, 44, 39].map((x) => ({ jumpHeightCm: x })), attemptSelection: 'best' })
    const a = assessPerformance([...s, now], now)
    expect(a.reliable.verdict === null || a.conditions.length > 0).toBe(true)
  })

  test('E-7: nach einem Gerätewechsel meldet auch der Hinweis keinen Rückgang', () => {
    test.fail()
    const slug = TEST_CATALOG.find((x) => x.deviceBound === 'high' && x.direction === 'higher_is_better' && !x.fields.some((f) => f.type === 'choice'))!.slug
    const on = (v: number, day: number, equipment: string) => measured(v, day, slug, { context: { surface: '', temperatureC: null, timeOfDay: null, equipment, trainingStatus: '' }, sex: 'male', ageYears: 25, bodyWeightKg: 75 })
    const s = [...[300, 302, 299, 301, 300].map((v, k) => on(v, k * 30, 'Gerät A')), on(270, 150, 'Gerät B'), on(271, 180, 'Gerät B')]
    expect(changeReport(s.slice(0, 6), s[5]).reason).toBe('equipment')
    expect(testTrend(s, slug).label).toBe('unclear')
    const hits = ruleById('performance_regression')!.evaluate({ results: s, today: '2026-07-10', profile: { sex: 'male', birthDate: '2001-01-01' } } as never)
    expect(hits).toEqual([])
  })

  test('E-8: ein Literaturwert aus wenigen Tagen Abstand urteilt nicht über zehn Monate', () => {
    test.fail()
    const entry: PublishedError = {
      id: 'probe', testSlug: 'cooper_12min', sem: 50, review: 'zweitgelesen', expertReviewed: false, sample: 20, retestDays: [3, 7], minEarlier: 1,
      procedure: { method: 'gps' as never, variant: {}, bestOf: 1 }, group: { sex: null, ageMin: 18, ageMax: 40, levels: null, disciplineIds: null }, source: { title: '', doi: '', license: '' },
    }
    const at = (v: number, day: number) => measured(v, day, 'cooper_12min', { ageYears: 25, protocol: { version: null, method: 'gps' as never, tester: '', deviation: '', abortReason: '', invalidAttempts: [] } })
    const near = [at(2500, 0), at(2700, 5)]
    expect(assessPerformance(near, near[1], { published: [entry] }).reliable.basis, 'der Probewert passt sonst').toBe('published')
    const far = [at(2500, 0), at(2700, 300)]
    expect(assessPerformance(far, far[1], { published: [entry] }).reliable.basis).toBeNull()
  })
})
