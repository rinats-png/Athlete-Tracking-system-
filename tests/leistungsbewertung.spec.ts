import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { testTrend } from '../src/domain/analytics'
import { changeReport, directedPercent, judgeSeries, ownScatter, judgeDifference } from '../src/domain/change'
import { coachProof } from '../src/domain/coachProof'
import { assessPerformance, type ComparisonKey, type PerformanceAssessment } from '../src/domain/performanceAssessment'
import type { RatingContext } from '../src/domain/referenceSelection'
import { yearReview } from '../src/domain/yearReview'
import { PUBLISHED_ERRORS, type PublishedError } from '../src/data/measurementError'
import { REFERENCES, type ReferenceEntry } from '../src/data/references'
import type { StoredAthlete, StoredResult } from '../src/lib/store/localStore'
import { formatMeasurement } from '../src/lib/format'
import { formatDifference } from '../src/lib/resultView'
import { revisedVersionOf } from '../src/domain/protocolRevision'
import { mitSjftKlassen } from './referenceFixture'

/**
 * Gestufte persönliche Leistungsbewertung
 * (docs/entscheidungen/LEISTUNGSBEWERTUNG.md, Abschnitte 1–6), reine Rechnung.
 *
 * Vier Aussagen bleiben getrennt: beobachtete Veränderung, vorläufige
 * Tendenz, belastbare Leistungsänderung, Fremdvergleich. Die Anzahl der
 * Messungen allein belegt nie etwas, und der aktuelle Wert steckt nie in dem
 * Wert, mit dem er verglichen wird.
 */

const DAY = 86_400_000
const START = Date.UTC(2026, 0, 5, 10)

function series(slug: string, values: number[], over: (i: number) => Partial<StoredResult> = () => ({}), stepDays = 30): StoredResult[] {
  return values.map(
    (score, i) =>
      ({
        id: `${slug}-${i}`,
        testSlug: slug,
        performedAt: new Date(START + i * stepDays * DAY).toISOString(),
        values: {},
        metrics: {},
        score,
        bodyWeightKg: null,
        ageYears: null,
        sex: null,
        assessmentId: null,
        attempts: [],
        attemptSelection: null,
        protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
        context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
        photo: null,
        createdAt: '2026-01-01T10:00:00.000Z',
        ...over(i),
      }) as unknown as StoredResult,
  )
}

/** Bestandseinträge, als erfasste die App Verfahren und Ausführung: prüft Gruppe und Rechnung für sich. */
const CAPTURED = PUBLISHED_ERRORS.map((e) => ({ ...e, procedure: { ...e.procedure, variant: {} } }))
const stated = (method: string) => () => ({ protocol: { version: null, method, tester: 'Prüferin A', deviation: '', abortReason: '', invalidAttempts: [] } }) as unknown as Partial<StoredResult>
const ift = (values: number[]) => series('ift_30_15', values, stated('audio_protocol'), 7)
const burpee = (values: number[]) => series('burpee_test_3min', values, stated('rep_count'), 7)

const last = <T,>(xs: T[]): T => xs[xs.length - 1]
const assess = (rs: StoredResult[], r: StoredResult = last(rs)): PerformanceAssessment => assessPerformance(rs, r)
/** Person ohne Angaben; einzelne Felder überschreibbar. */
const person = (over: Partial<RatingContext> = {}): RatingContext => ({ sex: null, birthDate: null, disciplineIds: [], ...over })
const option = (a: PerformanceAssessment, key: ComparisonKey) => a.comparisons.find((c) => c.key === key)!
const proof = (rs: StoredResult[]) =>
  coachProof([{ id: 'a', name: 'A', results: rs, profile: {}, archivedAt: null } as unknown as StoredAthlete], new Date(START + 300 * DAY)).athletes[0]?.changes ?? []

test.describe('Stufen', () => {
  test('erste Messung: Ausgangswert, keine Veränderung, keine Tendenz, kein Urteil', () => {
    const a = assess(series('countermovement_jump', [40]))
    expect(a).toMatchObject({ stage: 'first', count: 1, observed: null, tendency: null })
    expect(a.reliable).toMatchObject({ verdict: null, reason: 'first' })
    expect(a.comparisons.filter((c) => c.personal && c.available)).toEqual([])
  })

  test('zweite Messung: absolut, Prozent, Bestleistung — aber kein Urteil', () => {
    const a = assess(series('countermovement_jump', [40, 42]))
    expect(a.stage).toBe('second')
    expect(a.observed).toMatchObject({ difference: 2, changePercent: 5, days: 30 })
    expect(a.best).toMatchObject({ isBest: true, value: 42, before: 40 })
    expect(a.tendency).toBeNull()
    expect(a.reliable).toMatchObject({ verdict: null, reason: 'too_few', missing: 3 })
    expect(option(a, 'previous')).toMatchObject({ available: true, difference: 2, verdict: 'unknown_error' })
    // Ausgangswert und Durchschnitt wären hier dieselbe Zahl wie die letzte Messung.
    expect(option(a, 'baseline')).toMatchObject({ available: false, reason: 'same_as_previous' })
    expect(option(a, 'average')).toMatchObject({ available: false, reason: 'same_as_previous' })
  })

  test('dritte und vierte Messung: vorläufige Tendenz, auch bei grossem Sprung kein Urteil', () => {
    for (const values of [[40, 42, 44], [40, 42, 44, 60]]) {
      const a = assess(series('countermovement_jump', values))
      expect(a.stage).toBe('early')
      expect(a.tendency).toMatchObject({ direction: 'better', provisional: true, points: values.length })
      expect(a.reliable.verdict, `${values}`).toBeNull()
      expect(option(a, 'longterm').available).toBe(true)
      // LEISTUNGSBEWERTUNG Nr. 4: das Mittel der vier vorherigen erst ab der fünften.
      expect(option(a, 'average'), `${values}`).toMatchObject({ available: false, reason: 'needs_five' })
    }
  })

  test('kippt die Richtung ohne eine einzige Messung, gibt es kein klares Bild', () => {
    expect(assess(series('countermovement_jump', [40, 44, 41])).tendency?.direction).toBe('mixed')
    expect(assess(series('countermovement_jump', [40, 41, 40, 41])).tendency?.direction).toBe('mixed')
  })

  test('ab der fünften: gegen das Mittel der vier davor, ohne den aktuellen Wert', () => {
    const a = assess(series('countermovement_jump', [40, 41, 40, 41, 52]))
    expect(a.stage).toBe('established')
    expect(option(a, 'average').base).toMatchObject({ value: 40.5, count: 4 })
    expect(option(a, 'average').difference).toBeCloseTo(11.5, 6)
    expect(a.reliable).toMatchObject({ verdict: 'better', basis: 'own', comparedTo: 'average' })
    // Nur die vier davor, nicht alle.
    expect(option(assess(series('countermovement_jump', [10, 40, 41, 40, 41, 52])), 'average').base).toMatchObject({ value: 40.5, count: 4 })
  })

  test('fünf Messungen allein belegen nichts: in der Schwankung bleibt es ohne Aussage', () => {
    const a = assess(series('countermovement_jump', [40, 43, 39, 42, 43]))
    expect(a.reliable).toMatchObject({ verdict: 'within_noise', basis: 'own' })
  })

  test('spätere Messungen ändern ein Urteil nicht rückwirkend', () => {
    const rs = series('countermovement_jump', [40, 41, 40, 41, 46, 30, 60, 35])
    const at = rs[4]
    expect(changeReport(rs, at)).toEqual(changeReport(rs.slice(0, 5), at))
    expect(assess(rs, at)).toMatchObject({ stage: 'established', count: 5 })
  })
})

test.describe('Richtung', () => {
  test('bei Zeiten ist weniger besser — in jeder Aussage', () => {
    const rs = series('sprint_10m', [2.0, 2.01, 2.0, 2.01, 1.8])
    const a = assess(rs)
    expect(a.observed!.difference).toBeCloseTo(-0.21, 6)
    expect(a.observed!.changePercent!).toBeGreaterThan(0)
    expect(a.reliable.verdict).toBe('better')
    expect(option(a, 'best').base!.value).toBe(2.0)
    expect(a.best).toMatchObject({ isBest: true, value: 1.8, before: 2.0 })
    expect(assess(series('sprint_10m', [2.0, 2.0, 2.01, 2.0, 2.3])).reliable.verdict).toBe('worse')
  })
})

test.describe('Vergleichbarkeit', () => {
  test('ein Protokollwechsel beginnt eine neue Reihe', () => {
    const rs = series('sprint_10m', [2.0, 2.01, 2.0, 2.01, 1.7], (i) => (i === 4 ? { protocol: { version: '1.0', method: 'light_gate', tester: '', deviation: '', abortReason: '', invalidAttempts: [] } as unknown as StoredResult['protocol'] } : {}))
    expect(assess(rs)).toMatchObject({ stage: 'first', count: 1, otherProtocol: 4 })
  })

  test('mehrere Messungen an einem Tag zählen für die Schwankung als eine', () => {
    const rs = series('countermovement_jump', [40, 40.5, 40, 40.5, 46], (i) => ({ performedAt: new Date(START + (i < 4 ? i * 3_600_000 : 30 * DAY)).toISOString() }))
    const a = assess(rs)
    expect(a.reliable).toMatchObject({ verdict: null, reason: 'same_day' })
    expect(a.observed!.difference).toBeCloseTo(5.5, 6)
  })

  test('anderes Gerät bei einem stark geräteabhängigen Test: Zahl ja, Urteil nein', () => {
    const rs = series('flying_sprint_20m', [3, 3.02, 3, 3.02, 2.6], (i) => ({ context: { surface: '', temperatureC: null, timeOfDay: null, equipment: i === 4 ? 'Gerät B' : 'Gerät A', trainingStatus: '' } as unknown as StoredResult['context'] }))
    expect(assess(rs).reliable).toMatchObject({ verdict: null, reason: 'equipment' })
    expect(assess(series('flying_sprint_20m', [3, 3.02, 3, 3.02, 2.6])).reliable.verdict).toBe('better')
    // Wo das Gerät den Wert bestimmt, beginnt mit ihm eine neue Reihe.
    expect(assess(rs.map((r) => ({ ...r, testSlug: 'grip_strength' }))).reliable).toMatchObject({ verdict: null, reason: 'first' })
  })

  test('andere Bedingungen und lange Abstände werden genannt', () => {
    const rs = series('cooper_12min', [2400, 2450], (i) => ({ context: { surface: i ? 'Halle' : 'Bahn', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' } as unknown as StoredResult['context'] }), 400)
    const a = assess(rs)
    expect(a.conditions).toEqual([{ field: 'surface', now: 'Halle', before: 'Bahn' }])
    expect(a.longGapDays).toBe(400)
    expect(assess(series('cooper_12min', [2400, 2450])).longGapDays).toBeNull()
  })
})

test.describe('Ausreisser', () => {
  test('ein Ausreisser unter den vier wird genannt; das Urteil bleibt vorsichtig', () => {
    const a = assess(series('countermovement_jump', [40, 40.5, 80, 40, 42]))
    expect(a.outlier).toMatchObject({ value: 80, median: 40.25 })
    expect(a.reliable.verdict).toBe('within_noise')
    expect(assess(series('countermovement_jump', [40, 42, 39, 41, 42])).outlier).toBeNull()
  })
})

test.describe('Prozent nur, wo sie etwas bedeuten', () => {
  test('von null aus und über null hinweg nur die Differenz', () => {
    expect(directedPercent('pull_up_max_reps', 0, 3)).toBeNull()
    expect(directedPercent('hr_drift_test', -2, 4)).toBeNull()
    const a = assess(series('pull_up_max_reps', [0, 3]))
    expect(a.observed).toMatchObject({ difference: 3, changePercent: null })
  })

  test('Stufen, Punkte und Prozentwerte bekommen keine Prozentangabe', () => {
    for (const slug of ['beep_test_20m', 'special_judo_fitness_test', 'hr_drift_test']) expect(directedPercent(slug, 8, 10), slug).toBeNull()
    expect(directedPercent('countermovement_jump', 40, 42)).toBeCloseTo(5, 6)
  })

  test('ab der fünften Messung gibt es auch ohne Prozent ein Urteil', () => {
    const a = assess(series('beep_test_20m', [8, 8.5, 8, 8.5, 12]))
    expect(a.reliable).toMatchObject({ verdict: 'better', changePercent: null })
    expect(assess(series('pull_up_max_reps', [0, 1, 0, 1, 9])).reliable.verdict).toBe('better')
  })
})

test.describe('Belastbar nur mit Grundlage', () => {
  test('ohne eigene Schwankung zählt mindestens mehr als ein Ableseschritt', () => {
    expect(assess(series('pull_up_max_reps', [10, 10, 10, 10, 11])).reliable.verdict).toBe('within_noise')
    expect(assess(series('pull_up_max_reps', [10, 10, 10, 10, 12])).reliable.verdict).toBe('better')
    // Aus Last und Wiederholungen gerechnet: kein Ableseschritt bekannt, also keine Aussage.
    expect(assess(series('back_squat_1rm', [100, 100, 100, 100, 105])).reliable).toMatchObject({ verdict: null, reason: 'no_scatter' })
  })

  test('ein Literaturwert zählt nur zweitgelesen und nur, wenn Alter, Geschlecht und Sportart passen', () => {
    const footballer = person({ sex: 'male', birthDate: '2006-06-01', disciplineIds: ['football'] })
    const rs = ift([18, 18, 19.5])
    // Die Quelle misst nach Eingewöhnung: erst die dritte Messung bekommt ein Urteil.
    expect(assessPerformance(ift([18, 19]), last(ift([18, 19])), { context: footballer, published: CAPTURED }).reliable).toMatchObject({ verdict: null, literature: null })
    const at = (context: RatingContext, results = rs, published: PublishedError[] = CAPTURED) => assessPerformance(results, last(results), { context, published }).reliable

    // t bei 19 Freiheitsgraden (Stichprobe 20): 2,093 · √2 · 0,35 = 1,04 km/h.
    const a = at(footballer)
    expect(a).toMatchObject({ verdict: 'better', basis: 'published', comparedTo: 'previous', literature: { id: 'ift_cheng_2025', sample: 20 } })
    expect(a.detectable!).toBeCloseTo(1.04, 2)
    expect(at(footballer, ift([18, 18, 19])).verdict).toBe('within_noise')

    const none = { verdict: null, reason: 'too_few', literature: null }
    expect(at(person({ ...footballer, sex: 'female' })), 'Frau').toMatchObject(none)
    expect(at(person({ ...footballer, sex: null })), 'ohne Geschlecht').toMatchObject(none)
    expect(at(person({ ...footballer, birthDate: '1990-06-01' })), 'zu alt').toMatchObject(none)
    expect(at(person({ ...footballer, birthDate: null })), 'ohne Alter').toMatchObject(none)
    expect(at(person({ ...footballer, disciplineIds: ['handball'] })), 'andere Sportart').toMatchObject(none)
    expect(at(footballer, rs, CAPTURED.map((e) => ({ ...e, review: 'einfach_gelesen' as const }))), 'nur einmal gelesen').toMatchObject(none)
    // So, wie die App heute misst, sind Verfahren und Ausführung unbekannt.
    expect(at(footballer, series('ift_30_15', [18, 18, 19.5]), PUBLISHED_ERRORS), 'Bestand').toMatchObject(none)
  })

  test('Burpee: erst nach Eingewöhnung und nur auf dem Niveau der Quelle', () => {
    const at = (values: number[], level: string | null) =>
      assessPerformance(burpee(values), last(burpee(values)), {
        published: CAPTURED,
        context: person({ sex: 'female', birthDate: '2003-06-01', mainSport: { performanceLevel: level } as RatingContext['mainSport'] }),
      }).reliable
    expect(at([70, 80], 'elite')).toMatchObject({ verdict: null, reason: 'too_few' })
    // 2,093 · √2 · 2,8 = 8,3 Wiederholungen.
    expect(at([70, 72, 81], 'elite')).toMatchObject({ verdict: 'better', basis: 'published' })
    expect(at([70, 72, 80], 'elite').verdict).toBe('within_noise')
    expect(at([70, 72, 81], 'amateur')).toMatchObject({ verdict: null, reason: 'too_few' })
    expect(at([70, 72, 81], null).verdict).toBeNull()
    // Unter 17 wurde niemand untersucht (Einschluss 17–40 Jahre).
    const rs16 = burpee([70, 72, 81])
    expect(assessPerformance(rs16, last(rs16), { published: CAPTURED, context: person({ sex: 'female', birthDate: '2010-06-01', mainSport: { performanceLevel: 'elite' } as RatingContext['mainSport'] }) }).reliable.verdict).toBeNull()
  })

  test('die eigene Schwankung geht vor, sobald sie bekannt ist', () => {
    const rs = ift([18, 18.5, 18, 18.5, 20.5])
    const a = assessPerformance(rs, last(rs), { published: CAPTURED, context: person({ sex: 'male', birthDate: '2006-06-01', disciplineIds: ['football'] }) })
    expect(a.reliable).toMatchObject({ basis: 'own', literature: null, comparedTo: 'average' })
  })

  test('Listen und Nachweise kennen keinen Literaturwert', () => {
    const rs = series('ift_30_15', [18, 21], () => ({ sex: 'male', ageYears: 20 }) as Partial<StoredResult>)
    expect(changeReport(rs, last(rs))).toMatchObject({ verdict: 'unknown_error', reason: 'too_few' })
    expect(proof(rs)[0].verdict).toBe('unknown_error')
  })

  test('jeder Literaturwert nennt Quelle, Stichprobe und eine offene Lizenz', () => {
    for (const e of PUBLISHED_ERRORS) {
      expect(e.source.doi, e.id).toMatch(/^10\./)
      expect(e.source.license, e.id).toBe('CC BY 4.0')
      expect(e.sample, e.id).toBeGreaterThan(0)
      expect(e.expertReviewed, e.id).toBe(false)
      for (const lang of ['de', 'en', 'fr', 'es', 'sv', 'da', 'nb', 'nl']) {
        const texts = JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf8')) as { development: { literature: Record<string, string> } }
        expect(texts.development.literature[e.id], `${lang} ${e.id}`).toContain(String(e.sample))
      }
    }
    // Geprüft und weggelassen: anderes Verfahren bzw. fehlende Bahnlänge.
    expect(PUBLISHED_ERRORS.map((e) => e.testSlug).sort()).toEqual(['burpee_test_3min', 'ift_30_15'])
  })

  test('die Rechnung von Hand: 100, 101, 100, 101, dann 106', () => {
    // Streuung einer Messung √(Σd²/(2·3)) = √(3/6) = 0,7071; 2,25 Freiheitsgrade, t = 3,93.
    const s = ownScatter([100, 101, 100, 101])!
    expect(s.sd).toBeCloseTo(0.7071, 4)
    expect(s.df).toBeCloseTo(2.25, 6)
    const j = judgeDifference({ value: 106, base: 100.5, baseCount: 4, scatter: s, lower: false })
    expect(j.detectable!).toBeCloseTo(3.93 * 0.7071 * Math.sqrt(1.25), 1)
    expect(j.verdict).toBe('better')
    expect(ownScatter([100, 101, 100])).toBeNull()
  })
})

test.describe('Dieselbe Regel an jeder Stelle', () => {
  test('erste gegen letzte Messung: Trainernachweis und Jahresrückblick urteilen gleich', () => {
    const cases: [number[], 'better' | 'worse' | 'within_noise' | 'unknown_error'][] = [
      [[40, 41, 40, 60], 'unknown_error'],
      [[40, 41, 40, 41, 60], 'better'],
      [[40, 41, 40, 41, 30], 'worse'],
      [[40, 43, 39, 42, 42], 'within_noise'],
    ]
    for (const [values, verdict] of cases) {
      const rs = series('countermovement_jump', values)
      const gain = proof(rs)[0].verdict
      expect(gain, `${values}`).toBe(verdict === 'better' ? 'gain' : verdict === 'worse' ? 'drop' : verdict)
      expect(yearReview(rs, [], 2026).changes[0].proven, `${values}`).toBe(verdict === 'unknown_error' ? null : verdict !== 'within_noise')
      expect(option(assess(rs), 'baseline').verdict, `${values}`).toBe(verdict)
    }
  })

  test('das Trendwort kommt aus der Geraden, ab der fünften Messung', () => {
    const t = (v: number[]) => testTrend(series('countermovement_jump', v), 'countermovement_jump')
    expect(t([40, 42, 44, 46])).toMatchObject({ label: 'unclear', tendency: 'better' })
    expect(t([40, 41.1, 42, 43.1, 44]).label).toBe('improving')
    expect(t([44, 43.1, 42, 41.1, 40]).label).toBe('declining')
    expect(t([40, 41, 40, 41, 40.5]).label).toBe('stable')
  })

  test('eine beliebige Reihe (Training, Kamera): Schwankung nur aus früheren Werten', () => {
    expect(judgeSeries([100, 101, 100, 106])).toMatchObject({ verdict: 'unknown_error', missing: 1 })
    expect(judgeSeries([100, 101, 100, 101, 110])).toMatchObject({ verdict: 'better', missing: 0 })
    expect(judgeSeries([100, 101, 100, 101, 110], { lower: true }).verdict).toBe('worse')
  })
})

test.describe('Vergleiche nach Abschnitt 6', () => {
  test('alle acht stehen da; was fehlt, nennt den Grund', () => {
    const a = assess(series('burpee_test_3min', [50, 52, 51]))
    expect(a.comparisons.map((c) => c.key)).toEqual(['previous', 'baseline', 'average', 'best', 'longterm', 'reference', 'sport', 'organisation'])
    for (const c of a.comparisons) expect(c.available === (c.reason == null), c.key).toBe(true)
    expect(option(a, 'organisation')).toMatchObject({ available: false, reason: 'no_organisation' })
  })

  test('die Bestleistung ist die beste der früheren Messungen und trägt kein Urteil', () => {
    const a = assess(series('countermovement_jump', [40, 45, 41, 42, 43]))
    expect(option(a, 'best')).toMatchObject({ available: true, difference: -2, verdict: null })
    expect(option(a, 'best').base!.value).toBe(45)
    expect(a.best).toMatchObject({ isBest: false, value: 45 })
  })

  test('Referenzgruppe und Sportart sind getrennt', () => {
    const rs = series('special_judo_fitness_test', [13], () => ({ sex: 'male', ageYears: 24, metrics: { sjft_index: 13 } }) as Partial<StoredResult>)
    const context = { sex: 'male', birthDate: '2002-01-01', disciplineIds: ['judo'] }
    const a = assessPerformance(rs, rs[0], { context: context as never })
    const sport = option(a, 'sport')
    if (sport.available) expect(sport.reference!.entry.cohort).toBe('athlete')
    const reference = option(a, 'reference')
    if (reference.available) expect(reference.reference!.entry.cohort).toBe('population')
    expect(reference.available || reference.reason).toBeTruthy()
  })
})

test.describe('Zahlen, wie sie dastehen', () => {
  const shown = (slug: string, diff: number, near = diff) => formatDifference(slug, diff, 'de', { near }).replace(/\u00a0/g, ' ')

  test('Unterschied und Mittel behalten die Genauigkeit der Messung', () => {
    expect(shown('countermovement_jump', 11.5)).toBe('+11,5 cm')
    expect(shown('countermovement_jump', -2)).toBe('−2 cm')
    expect(shown('pull_up_max_reps', 3)).toBe('+3 Wdh.')
    expect(shown('pull_up_max_reps', 8.25)).toBe('+8,3 Wdh.')
    expect(shown('sprint_10m', -0.03, 1.9)).toBe('−0,03 s')
    expect(shown('cooper_12min', 60, 2900)).toBe('+60 m')
  })

  test('ein Messwert in halben Zentimetern wird nicht gerundet', () => {
    expect(formatMeasurement(42.5, 'cm', 'de')).toEqual({ value: '42,5', unit: 'cm' })
    expect(formatMeasurement(42, 'cm', 'de')).toEqual({ value: '42', unit: 'cm' })
  })
})

test('ein Band der Sportgruppe erklärt nicht die fehlende allgemeine Gruppe und weicht keiner schwächeren', () => {
  const zurueck = mitSjftKlassen()
  try {
    const rs = series('special_judo_fitness_test', [13], () => ({ metrics: { sjft_index: 13 }, ageYears: 26, sex: 'male', protocol: { version: revisedVersionOf('special_judo_fitness_test'), invalidAttempts: [] } as unknown as StoredResult['protocol'] }))
    const context = person({ sex: 'male', disciplineIds: ['judo'] })
    const ohne = assessPerformance(rs, rs[0], { context })
    expect(option(ohne, 'reference')).toMatchObject({ available: false, reason: 'no_reference', gap: 'no_reference' })
    expect(option(ohne, 'sport')).toMatchObject({ available: true, level: null, reference: { band: { label: { en: 'Regular' } } } })
    // Daneben eine erfundene, schwächer belegte Perzentilgruppe derselben Sportart: es führt weiter das Band.
    const band = REFERENCES.find((e) => e.id === 'sjft-meta-sjft_index-male-senior')!
    const schwach: ReferenceEntry = { ...band, id: 'erfunden-sjft', method: 'percentiles', values: [18, 14, 10], percentileAnchors: [5, 50, 95], bands: undefined, quality: 'D' }
    REFERENCES.push(schwach)
    const mit = assessPerformance(rs, rs[0], { context })
    REFERENCES.splice(REFERENCES.indexOf(schwach), 1)
    expect(option(mit, 'sport').reference?.band?.label.en).toBe('Regular')
  } finally { zurueck() }
})
