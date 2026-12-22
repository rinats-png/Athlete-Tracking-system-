import { expect, test } from '@playwright/test'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { deriveMetrics } from '../src/lib/metrics/derive'
import { loadSpike, loadSummary } from '../src/domain/load'
import { acuteChronic } from '../src/domain/diary'
import { readinessContext } from '../src/domain/readinessContext'
import { criticalSpeed } from '../src/domain/sportModule'
import { criticalSpeedFromRuns } from '../src/domain/fieldPhysiology'
import { assessQuality } from '../src/domain/dataQuality'
import { FUEL_RULES } from '../src/data/fuelRules'
import type { StoredResult } from '../src/lib/store/localStore'
import { weakerSpecificity } from '../src/domain/fuel'

test('Ermüdungszirkel: erster gegen letzten Satz, bei Steigerung kein Wert (Nr. 10)', () => {
  const t = TEST_CATALOG.find((x) => x.slug === 'fatigue_circuit_4x30s')!
  const d = (a: number, b: number, c: number, e: number) => deriveMetrics(t, { repsSet1: a, repsSet2: b, repsSet3: c, repsSet4: e }, { bodyWeightKg: null, ageYears: null, sex: null } as never).fatigue_index_percent
  expect(d(30, 28, 26, 24)).toBeCloseTo(20, 6)
  expect(d(30, 28, 26, 29)).toBeCloseTo(100 / 30, 3)
  expect(d(20, 24, 26, 28)).toBeUndefined()
})

test('Monotonie: ein Tag mit Einheit ohne RPE zählt nicht als Last 0 (Nr. 29)', () => {
  const entry = (i: number, rpe: number | null) => ({ day: `2026-01-0${i + 1}`, sessions: [{ id: `s${i}`, durationMin: 40 + i * 10, rpe }] }) as never
  const voll = [0, 1, 2, 3, 4].map((i) => entry(i, 1))
  const mit = loadSummary([...voll, entry(5, null)], '2026-01-07')
  expect(mit.monotony.value).toBe(loadSummary(voll, '2026-01-07').monotony.value)
})

test('Verpflegung: das Abzeichen nennt die schwächere Nähe (Nr. 14)', () => {
  expect(weakerSpecificity('same_sport', 'general_athlete')).toBe('general_athlete')
  expect(weakerSpecificity('related_sport', 'same_sport')).toBe('related_sport')
})

// --- Gegenprüfung 1 ----------------------------------------------------------

const DAY = (i: number) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10)
const tag = (i: number, rpe: number | null | 'ruhe' = 5) => ({ day: DAY(i), sessions: rpe === 'ruhe' ? [] : [{ id: `d${i}`, durationMin: 60, rpe }] }) as never
const reihe = (from: number, to: number, f: (i: number) => never | null = (i) => tag(i)) => Array.from({ length: to - from + 1 }, (_, k) => f(from + k)).filter((x) => x != null) as never[]

test('S1: unbekannte Tage zählen im Belastungsverhältnis nicht als 0', () => {
  // Lücken in den Wochen 2–4, letzte Woche voll: gleiche Last je erfasstem Tag.
  expect(acuteChronic(reihe(0, 27, (i) => (i <= 20 && i % 2 ? null : tag(i))), DAY(27))).toBeCloseTo(1, 6)
  // Ältere 21 Tage ohne RPE, oder die letzte Woche ohne RPE: kein Wert.
  expect(acuteChronic(reihe(0, 27, (i) => tag(i, i <= 20 ? null : 5)), DAY(27))).toBeNull()
  expect(acuteChronic(reihe(0, 27, (i) => tag(i, i > 20 ? null : 5)), DAY(27))).toBeNull()
  // Ein eingetragener Tag ohne Einheit ist ein Ruhetag und zählt 0.
  expect(acuteChronic(reihe(0, 27, (i) => tag(i, i > 24 ? 'ruhe' : 5)), DAY(27))!).toBeLessThan(0.7)
})

test('M5: Strain nur aus einer ganz bekannten Woche', () => {
  const s = loadSummary([...reihe(0, 4, (i) => tag(i, 3 + (i % 3))), tag(5, null)], DAY(6))
  expect(s.strain.value).toBeNull()
})

test('M6: Vorwochen mit Einheiten ohne RPE erzeugen keinen Lastsprung', () => {
  const s = loadSummary(reihe(0, 34, (i) => tag(i, i < 28 && i % 7 < 3 ? null : 5)), DAY(34))
  expect(loadSpike(s).spike).toBe(false)
})

test('M7: Wochenlast ohne RPE ist unbekannt, nicht «unter dem Band»', () => {
  const load = (d: never[], day: number) => readinessContext(d, [], DAY(day)).components.find((c) => c.key === 'load7')!
  expect(load(reihe(0, 13), 13).status).toBe('insufficient')
  expect(load(reihe(0, 41, (i) => tag(i, i > 34 ? null : 5)), 41).current).toBeNull()
})

test('S3: unmögliche Paare ergeben keine kritische Geschwindigkeit', () => {
  const run = (testSlug: string, values: Record<string, number>) => ({ testSlug, values, performedAt: '2026-10-01T10:00:00.000Z', metrics: {}, score: 1 }) as unknown as StoredResult
  expect(criticalSpeed([run('run_1_5_mile', { durationSeconds: 600 }), run('cooper_12min', { distanceM: 2500 })])).toBeNull()
  expect(criticalSpeedFromRuns([{ meters: 2400, seconds: 520 }, { meters: 2500, seconds: 600 }])).toBeNull()
  // Drei Läufe: Ausgleichsgerade über alle (Soll aus der Gegenprüfung: 3,354 m/s, D′ 412,7 m).
  const cs = criticalSpeed([run('run_1_5_mile', { durationSeconds: 600 }), run('run_2_mile', { durationSeconds: 840 }), run('cooper_12min', { distanceM: 2850 })])!
  expect(cs.speed).toBeCloseTo(3.354, 2)
  expect(cs.reserve).toBeCloseTo(412.7, 0)
  expect(cs.from).toHaveLength(3)
})

test('M9: ein Lauf ausserhalb 2–15 min wird am Ergebnis genannt', () => {
  const r = { testSlug: 'critical_speed_run', score: 4, values: { run1Seconds: 240, run2Seconds: 960, run3Seconds: 520 }, performedAt: '2026-10-01T10:00:00.000Z', sex: 'male', ageYears: 30, protocol: {} } as never
  expect(assessQuality(r, { sex: 'male', birthDate: '1996-01-01' } as never).reasons).toContain('quality.runOutside')
})

test('Nr. 14: übertragene Disziplinspannen heissen nicht Konsensuspapier', () => {
  expect(FUEL_RULES.filter((r) => r.evidence.type === 'consensus' && r.evidence.specificity === 'general_athlete')).toEqual([])
})
