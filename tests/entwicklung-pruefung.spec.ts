import { expect, test } from '@playwright/test'
import { TEST_CATALOG } from '../src/data/testCatalog'
import type { PublishedError } from '../src/data/measurementError'
import { testTrend } from '../src/domain/analytics'
import { changeReport, comparableResults, confirmationOf } from '../src/domain/change'
import { decliningTests, trendCounts } from '../src/domain/coach'
import { effectReport } from '../src/domain/cockpit'
import { largestRegression } from '../src/domain/flags'
import { projectForm } from '../src/domain/formProjection'
import { ruleById } from '../src/domain/insightEngine'
import { comparableKey, motionTrend, type MotionPoint } from '../src/domain/motionRecord'
import { changeCounts, recentChanges } from '../src/domain/performanceView'
import { assessPerformance } from '../src/domain/performanceAssessment'
import type { StoredResult } from '../src/lib/store/localStore'

/**
 * Unabhängige Prüfung der persönlichen Entwicklung (docs/sprint/ENTWICKLUNG-PRUEFUNG.md).
 * E-1 bis E-8 waren zuerst mit `test.fail` als Mangel belegt.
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

test.describe('Behobene Mängel', () => {
  // Fünf Tage ohne klare Richtung; je Tag dreimal fast derselbe Wert ist nicht dreimal so viel Beleg.
  const DAILY = [2500, 2580, 2530, 2610, 2590]
  const once = () => DAILY.map((v, d) => measured(v, d * 30))
  const thrice = () => DAILY.flatMap((v, d) => [0, 1, 2].map((k) => measured(v + (k - 1), d * 30 + k / 48)))

  test('E-1: Wiederholungen am selben Tag machen aus einer offenen Reihe keinen Trend', () => {
    expect(testTrend(once(), 'cooper_12min').label).toBe('stable')
    expect(testTrend(thrice(), 'cooper_12min').label).toBe('stable')
  })

  test('E-1: Wiederholungen am selben Tag machen das Band der Vorhersage nicht enger', () => {
    const width = (s: StoredResult[]) => {
      const [low, high] = projectForm(s, 'cooper_12min', '2026-06-05', null, new Date(s.at(-1)!.performedAt)).band!
      return high - low
    }
    expect(width(thrice())).toBeGreaterThan(0.9 * width(once()))
  })

  test('E-2: der erste Kamerasatz eines neuen Tages wird nicht an der Schwankung innerhalb eines Tages gemessen', () => {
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
    const r = effectReport([100, 103, 98, 102, 99], [106, 106])
    expect(r.verdict).toBe('within_noise')
    // Der Text nennt die Grenze: «+5,6 %, innerhalb der Schwankung (±… %)».
    expect(r.detectablePercent!).toBeGreaterThanOrEqual(Math.abs(r.changePercent!))
  })

  test('E-5: ein einziger Test entscheidet nicht über die Gesamtrichtung von zehn', () => {
    const slugs = TEST_CATALOG.filter((x) => x.direction === 'higher_is_better' && (x.deviceBound ?? 'none') === 'none').slice(0, 10).map((x) => x.slug)
    const flat = [100_000, 103_000, 99_000, 102_000, 100_000, 101_000]
    const rising = [100_000, 104_000, 107_000, 112_000, 115_000, 120_000]
    const results = slugs.flatMap((slug, i) => (i === 0 ? rising : flat).map((v, k) => measured(v, k * 30, slug)))
    expect(slugs.map((s) => testTrend(results, s).label).filter((l) => l !== 'stable')).toEqual(['improving'])
    expect(trendCounts({ results } as never)).toEqual({ improving: 1, declining: 0, judged: 10, open: 0 })
  })

  test('E-6: ein Versuch gegen den besten aus fünf wird nicht stillschweigend verglichen', () => {
    const s = [40, 41, 39.5, 40.5, 40].map((v, k) => measured(v, k * 30, 'countermovement_jump'))
    const now = measured(44, 150, 'countermovement_jump', { attempts: [40, 42, 41, 44, 39].map((x) => ({ jumpHeightCm: x })), attemptSelection: 'best' })
    const a = assessPerformance([...s, now], now)
    expect(a.reliable.verdict === null || a.conditions.length > 0).toBe(true)
  })

  test('E-7: nach einem Gerätewechsel meldet auch der Hinweis keinen Rückgang', () => {
    const slug = TEST_CATALOG.find((x) => x.deviceBound === 'high' && x.direction === 'higher_is_better' && !x.fields.some((f) => f.type === 'choice'))!.slug
    const on = (v: number, day: number, equipment: string) => measured(v, day, slug, { context: { surface: '', temperatureC: null, timeOfDay: null, equipment, trainingStatus: '' }, sex: 'male', ageYears: 25, bodyWeightKg: 75 })
    const s = [...[300, 302, 299, 301, 300].map((v, k) => on(v, k * 30, 'Gerät A')), on(270, 150, 'Gerät B'), on(271, 180, 'Gerät B')]
    expect(changeReport(s.slice(0, 6), s[5]).reason).toBe('equipment')
    expect(testTrend(s, slug).label).toBe('unclear')
    const hits = ruleById('performance_regression')!.evaluate({ results: s, today: '2026-07-10', profile: { sex: 'male', birthDate: '2001-01-01' } } as never)
    expect(hits).toEqual([])
  })

  test('E-8: ein Literaturwert aus wenigen Tagen Abstand urteilt nicht über zehn Monate', () => {
    const entry: PublishedError = {
      id: 'probe', testSlug: 'cooper_12min', sem: 50, review: 'zweitgelesen', expertReviewed: false, sample: 20, retestDays: [3, 7], minEarlier: 1,
      procedure: { method: 'gps' as never, variant: {}, bestOf: 1 }, group: { sex: null, ageMin: 18, ageMax: 40, levels: null, disciplineIds: null }, source: { title: '', doi: '', license: '' },
    }
    const at = (v: number, day: number) => measured(v, day, 'cooper_12min', { ageYears: 25, protocol: { version: null, method: 'gps' as never, tester: 'Prüferin A', deviation: '', abortReason: '', invalidAttempts: [] } })
    const near = [at(2500, 0), at(2700, 5)]
    expect(assessPerformance(near, near[1], { published: [entry] }).reliable.basis, 'der Probewert passt sonst').toBe('published')
    const far = [at(2500, 0), at(2700, 300)]
    expect(assessPerformance(far, far[1], { published: [entry] }).reliable.basis).toBeNull()
  })
})

test.describe('Bestätigung durch die nächste Messung', () => {
  /*
   * Von Hand: 2500, 2520, 2480, 2500; Mittel 2500. Folgedifferenzen 20, −40, 20:
   * s = √(2400 / 6) = 20, Freiheitsgrade 2·9/8 = 2,25, t zwischen 3,182 und 4,303.
   * Einzelne Messung: Grenze t·20·√1,25 = 71,1 bis 96,2, die halbe höchstens 48,1.
   */
  const base = [2500, 2520, 2480, 2500].map((v, k) => measured(v, k * 30))
  const first = measured(2600, 120)
  const after = (v: number, day = 150, more: Partial<StoredResult> = {}) => [...base, first, measured(v, day, 'cooper_12min', more)]

  test('offen, bestätigt, nicht bestätigt', () => {
    expect(changeReport([...base, first], first).verdict).toBe('better')
    expect(confirmationOf([...base, first], first)).toBe('pending')
    expect(confirmationOf(after(2598), first), '98 darüber, über der ganzen Grenze').toBe('confirmed')
    expect(confirmationOf(after(2560), first), '60 darüber, nur über der halben Grenze').toBe('not_confirmed')
    expect(confirmationOf(after(2500), first), 'wieder beim alten Wert').toBe('not_confirmed')
    expect(confirmationOf(after(2300), first), 'Gegenrichtung').toBe('not_confirmed')
    expect(confirmationOf(base, base[3]), 'ohne Urteil nichts zu bestätigen').toBeNull()
  })

  test('genommen wird die nächste Messung an einem anderen Tag, keine spätere und keine unter anderen Bedingungen', () => {
    const same = measured(2600, 120.1)
    expect(confirmationOf([...base, first, same], first), 'derselbe Tag').toBe('pending')
    expect(confirmationOf([...after(2500), measured(2700, 180)], first), 'die spätere hilft nicht').toBe('not_confirmed')
    const more = { attempts: [2500, 2580].map((x) => ({ distanceM: x })), attemptSelection: 'best' as const }
    expect(confirmationOf(after(2580, 150, more), first), 'andere Zahl der Versuche').toBe('pending')
  })

  test('die folgende Messung sagt, was aus der davor geworden ist', () => {
    const yes = after(2598)
    expect(assessPerformance(yes, yes[5]).previousConfirmation).toBe('confirmed')
    const no = after(2500)
    expect(assessPerformance(no, no[5]).previousConfirmation).toBe('not_confirmed')
    expect(assessPerformance([...base, first], first)).toMatchObject({ confirmation: 'pending', previousConfirmation: null })
  })

  test('ohne Veränderung bestätigt sich höchstens etwa ein Prozent der Messungen', () => {
    const g = gaussian(9)
    let hits = 0
    for (let i = 0; i < 4000; i++) {
      const s = Array.from({ length: 10 }, (_, k) => measured(100_000 + 3000 * g(), k * 30))
      if (confirmationOf(s, s[8]) === 'confirmed') hits++
    }
    expect(hits / 4000).toBeLessThan(0.02)
  })
})

test.describe('Gerät nicht angegeben', () => {
  const slug = TEST_CATALOG.find((x) => x.deviceBound === 'high' && x.direction === 'higher_is_better' && !x.fields.some((f) => f.type === 'choice'))!.slug
  const on = (equipment: string) => [300, 302, 299, 301, 300, 270, 269].map((v, k) => measured(v, k * 30, slug, { context: { surface: '', temperatureC: null, timeOfDay: null, equipment, trainingStatus: '' }, sex: 'male', ageYears: 25, bodyWeightKg: 75 }))
  const insight = (results: StoredResult[]) => ruleById('performance_regression')!.evaluate({ results, today: '2026-07-10', profile: { sex: 'male', birthDate: '2001-01-01' } } as never)

  test('am Ergebnis ein Urteil mit Hinweis, in Beratung und Übersicht keines', () => {
    const s = on('')
    expect(assessPerformance(s.slice(0, 6), s[5])).toMatchObject({ deviceMissing: true, reliable: { verdict: 'worse' } })
    expect(insight(s)).toEqual([])
    expect(largestRegression(s.slice(0, 6))).toBeNull()
    expect(decliningTests({ results: s } as never)).toEqual([])
    expect(trendCounts({ results: s } as never)).toMatchObject({ declining: 0, judged: 0, open: 1 })
  })

  test('mit angegebenem gleichem Gerät überall', () => {
    const s = on('Gerät A')
    expect(assessPerformance(s.slice(0, 6), s[5])).toMatchObject({ deviceMissing: false, reliable: { verdict: 'worse' } })
    expect(insight(s)).toHaveLength(1)
    expect(largestRegression(s.slice(0, 6))).toMatchObject({ compared: 1 })
    expect(decliningTests({ results: s } as never)).toEqual([slug])
  })
})

test('über viele Tests wird gezählt, von wie vielen beurteilten', () => {
  const s = [
    ...[2500, 2510, 2490, 2500, 2800].map((v, k) => measured(v, k * 30)),
    ...[60, 61, 59, 60, 60].map((v, k) => measured(v, k * 30, 'plank_hold')),
    ...[60, 61].map((v, k) => measured(v, k * 30, 'farmers_carry', { values: { loadKg: 40, distanceM: 20 } })),
  ]
  expect(changeCounts(recentChanges(s, Infinity))).toEqual({ better: 1, worse: 0, count: 2 })
})
