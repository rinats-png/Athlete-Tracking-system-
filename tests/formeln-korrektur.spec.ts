import { expect, test } from '@playwright/test'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { deriveMetrics } from '../src/lib/metrics/derive'
import { loadSummary } from '../src/domain/load'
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
