import { findFinding } from '../src/domain/runFinding'
import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { FORMULA_REGISTRY } from '../src/domain/formulaRegistry'
import { validBeats } from '../src/domain/hrv'
import { compareOnAxes } from '../src/domain/groupCompare'
import { requirementGap } from '../src/domain/requirementGap'
import { computeRunMetrics } from '../src/domain/runMetrics'
import { speedReserveReadout } from '../src/domain/combinedMetrics'
import { resultCaveats } from '../src/domain/resultCaveats'
import type { StoredResult } from '../src/lib/store/localStore'
import type { StoredActivity } from '../src/lib/store/localStore'
import type { RadarAxis } from '../src/types/domain'

const lauf = (day: string, distanceM: number, movingS: number) =>
  ({ id: `${day}-${movingS}`, day, hour: 9, sport: 'run', distanceM, movingS, elapsedS: movingS, avgHr: 150, elevM: 0, name: '' }) as unknown as StoredActivity
const sauber = Array.from({ length: 110 }, (_, i) => (i % 2 ? 1020 : 980))

test('G1: falsche Schläge am Anfang verwerfen nicht die ganze Messung', () => {
  for (const vorn of [[1000, 500, 500], [1000, 1500, 1480], [1500, 1480], [400], [1500]]) {
    expect(validBeats([...vorn, ...sauber]).filter(Boolean).length, vorn.join()).toBeGreaterThanOrEqual(110)
  }
})

test('G2: Wochen und Zonen zählen ab dem echten Heute', () => {
  const acts = Array.from({ length: 60 }, (_, i) => lauf(new Date(Date.UTC(2026, 3, 1 + i)).toISOString().slice(0, 10), 10000, 3000))
  const m = computeRunMetrics(acts, { now: '2026-12-23' })!
  expect(m.weeks.at(-1)!.km).toBe(0)
  expect(m.weeks.at(-1)!.start).toBe('2026-12-21')
  expect(m.intensity.zoneMinutes.reduce((a, b) => a + b, 0)).toBe(0)
  expect(m.acuteChronic).toBeNull()
  expect(m.monotony).toBeNull()
})

test('F2: ein unmöglicher Lauf ist kein Rekord und wird gezählt', () => {
  const m = computeRunMetrics([lauf('2026-12-01', 5000, 540), lauf('2026-12-02', 5000, 1500)])!
  expect(m.records.best5k!.s).toBe(1500)
  expect(m.unrealisticRuns).toBe(1)
})

test('F3: gemessen ohne Referenz ist nicht ungemessen', () => {
  const achse = (axisId: string, hasData: boolean): RadarAxis => ({ axisId, dimension: 'endurance', score: null, testCount: hasData ? 1 : 0, latestPerformedAt: null, hasData })
  const gap = requirementGap([achse('endurance', true)], null)
  expect(gap.unmeasured.find((r) => r.axisId === 'endurance')?.measured).toBe(true)
})

test('F1: ohne Schwimmtest ist die Achse nicht gemessen', () => {
  const person = (id: string) => ({ id, name: id, results: [], profile: { disciplineId: 'freestyle' } }) as never
  const achse = compareOnAxes([person('a'), person('b')], 'freestyle').find((a) => a.axisId === 'swim_technique')!
  expect(achse.scores.every((s) => s.measured === false)).toBe(true)
  expect(achse.measured).toBe(0)
})

test('G3: jeder Registereintrag hat Texte in allen sieben Sprachen', () => {
  for (const lang of ['da', 'en', 'es', 'fr', 'nb', 'nl', 'sv']) {
    const texte = JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf8')).formulaText
    const fehlt = FORMULA_REGISTRY.filter((f) => !texte[f.metricKey]?.formula || !texte[f.metricKey]?.note || (f.reference && !texte[f.metricKey]?.reference))
    expect(fehlt.map((f) => f.metricKey), lang).toEqual([])
  }
  // Deutsch steht doppelt (Register und Wörterbuch): beide müssen übereinstimmen.
  const de = JSON.parse(readFileSync('src/i18n/de.extra.json', 'utf8')).formulaText
  for (const f of FORMULA_REGISTRY) expect(de[f.metricKey]?.note ?? f.note, f.metricKey).toBe(f.note)
})

const serie = (bis: string, n: number) => Array.from({ length: n }, (_, i) => lauf(new Date(Date.parse(bis) - i * 86_400_000).toISOString().slice(0, 10), 10000, 3000))

test('H2: nach ungeklärten Tagen kein Belastungsverhältnis, gestern zählt noch', () => {
  const frisch = computeRunMetrics(serie('2026-12-22', 60), { now: '2026-12-23' })!
  expect(frisch.acuteChronic).not.toBeNull()
  const alt = computeRunMetrics(serie('2026-12-18', 60), { now: '2026-12-23' })!
  expect([alt.acuteChronic, alt.monotony, alt.ramp]).toEqual([null, null, null])
})

test('H2: ein verworfener Lauf zählt auch nicht für Woche, Höhenmeter und Start', () => {
  const m = computeRunMetrics([lauf('2026-12-01', 5000, 1500), { ...lauf('2026-12-02', 60000, 4980), hour: 4, elevM: 900 }], { now: '2026-12-23' })!
  expect([m.records.biggestWeek!.km, m.records.mostElevation, m.records.earliestHour!.hour]).toEqual([5, null, 9])
})

const tag = (bis: string, i: number) => new Date(Date.parse(bis) - i * 86_400_000).toISOString().slice(0, 10)

test('I1: Lücken sind kein Ruhetag, belegte Ruhetage zählen', () => {
  const jeden2 = Array.from({ length: 30 }, (_, i) => lauf(tag('2026-12-23', i * 2), 10000, 3000))
  const ohne = computeRunMetrics(jeden2, { now: '2026-12-23' })!
  expect([ohne.acuteChronic, ohne.monotony, ohne.ramp]).toEqual([null, null, null])
  expect(ohne.loadGap).toBe(17)
  const ruhe = new Set(Array.from({ length: 30 }, (_, i) => tag('2026-12-23', i * 2 + 1)))
  expect(computeRunMetrics(jeden2, { now: '2026-12-23', restDays: ruhe })!.acuteChronic).not.toBeNull()
  // seit Tagen belegt geruht: gerechnet bis gestern (heute ist noch offen)
  const alt = computeRunMetrics(serie('2026-12-18', 60), { now: '2026-12-23', restDays: new Set([0, 1, 2, 3, 4].map((i) => tag('2026-12-23', i))) })!
  expect(alt.acuteChronic!).toBeLessThan(0.5)
})

// Der Sprung folgt der Schutzregel (ab zwei abgeschlossenen Wochen, schutz-lauf.spec.ts).
test('I3: kein Wochenziel aus zwei Wochen Bestand', () => {
  const neu = computeRunMetrics(Array.from({ length: 8 }, (_, i) => lauf(tag('2026-12-22', i * 2), 10000, 3000)), { now: '2026-12-23' })!
  expect(neu.weeklyGoal).toBeNull()
})

test('K1: ein Tagebuchtag mit Training ohne Aktivität ist ungeklärt', () => {
  // Seine Last fehlt in der Laufreihe; als 0 gezählt stünde «0,00», während das Cockpit 1,00 zeigt.
  const jeden2 = Array.from({ length: 30 }, (_, i) => lauf(tag('2026-12-23', i * 2), 10000, 3000))
  const kraft = new Set(Array.from({ length: 30 }, (_, i) => tag('2026-12-23', i * 2 + 1)))
  const m = computeRunMetrics(jeden2, { now: '2026-12-23', trainedDays: kraft })!
  expect(m.acuteChronic).toBeNull()
  expect(m.monotony).toBeNull()
  expect(m.loadGap).toBeGreaterThan(0)
  expect(m.loadGapDiary).toBe(m.loadGap)
})

test('K2: nach langer Lücke keine Zunahme aus sieben Tagen', () => {
  const acts = [...Array.from({ length: 7 }, (_, i) => lauf(tag('2026-12-23', i), 10000, 3000)), lauf(tag('2026-12-23', 37), 10000, 3000)]
  expect(computeRunMetrics(acts, { now: '2026-12-23' })!.ramp).toBeNull()
})

test('L1: bei ungeklärten Tagen kein Formwert, kein Formwort, kein Befund «stark belastet»', () => {
  // 30 ungeklärte Tage, dann 14 Lauftage: als Ruhe gerechnet stünde «Du bist stark belastet».
  const alt = Array.from({ length: 30 }, (_, i) => lauf(tag('2026-12-23', 44 + i), 10000, 3000))
  const neu = Array.from({ length: 14 }, (_, i) => lauf(tag('2026-12-23', i), 10000, 3000))
  const m = computeRunMetrics([...alt, ...neu], { now: '2026-12-23' })!
  expect(m.loadGap).toBeGreaterThan(0)
  expect(m.form).toBeNull()
  expect(findFinding(m).kind).not.toBe('overload')
})

test('L2: auch bei 28 bis 34 Tagen Verlauf zählen offene Tage, mit Grund', () => {
  const acts = Array.from({ length: 30 }, (_, i) => i).filter((i) => i < 5 || i > 9).map((i) => lauf(tag('2026-12-23', i), 10000, 3000))
  const m = computeRunMetrics(acts, { now: '2026-12-23' })!
  expect(m.loadGap).toBe(5)
  expect(m.form).toBeNull()
  const voll = computeRunMetrics(Array.from({ length: 30 }, (_, i) => lauf(tag('2026-12-23', i), 10000, 3000)), { now: '2026-12-23' })!
  expect(voll.form).not.toBeNull()
  expect(voll.ramp).not.toBeNull()
})

test('J5: ein abgebrochener Lauf trägt keine Tempo-Reserve', () => {
  const r = (testSlug: string, values: object, metrics: object, abort?: string) =>
    ({ id: testSlug, testSlug, performedAt: '2026-12-01T10:00:00Z', values, metrics, score: 1, protocol: abort ? { abortReason: abort } : undefined }) as unknown as StoredResult
  const liste = (abort?: string) => [r('flying_sprint_20m', {}, { avg_velocity_m_s: 9 }), r('run_5min_mas', {}, { mas_kmh: 18 }, abort)]
  expect(speedReserveReadout(liste())).not.toBeNull()
  expect(speedReserveReadout(liste('pain'))).toBeNull()
})

test('J2, J3, J11: Vorbehalte am Ergebnis', () => {
  const c = (testSlug: string, values: object, metrics: object = {}) => resultCaveats({ testSlug, values, metrics } as unknown as StoredResult)
  expect(c('ift_30_15', {}, { vo2max_ift_ml_kg_min: 50 })).toEqual(['caveat.vo2maxIft'])
  expect(c('fv_profile_jump', {}, { pmax_w_per_kg_fv: 30 })).toEqual(['caveat.pmax'])
  expect(c('ruffier_dickson_test', { hrRest: 100, hrEnd: 60 })).toEqual(['caveat.ruffierOrder'])
  expect(c('drop_jump_rsi', { flightTimeMs: 500, reboundHeightCm: 50 })).toEqual(['caveat.dropHeight'])
  expect(c('bosco_jump_60s', { totalFlightTimeS: 50, jumpCount: 10 })).toEqual(['caveat.boscoFlight'])
  expect(c('bosco_jump_60s', { totalFlightTimeS: 28, jumpCount: 60 })).toEqual([])
})
