import { expect, test } from '@playwright/test'
import { TEST_CATALOG, getTest } from '../src/data/testCatalog'
import { hasErrors } from '../src/domain/validation'
import { validateTestInput } from '../src/domain/inputValidation'

/*
 * Mangel A08-2: eine übliche Messung darf an keiner Eingabegrenze scheitern.
 * Geprüft wird je Fall mit den Werten, die eine Person wirklich einträgt.
 */

const USUAL: [string, Record<string, number>][] = [
  // Märsche über 10, 12, 30 und 50 km
  ['loaded_march', { durationSeconds: 5700, loadKg: 20, distanceM: 10000 }],
  ['loaded_march', { durationSeconds: 7200, loadKg: 25, distanceM: 12000 }],
  ['loaded_march', { durationSeconds: 21600, loadKg: 15, distanceM: 30000 }],
  ['loaded_march', { durationSeconds: 28800, loadKg: 10, distanceM: 50000 }],
  ['loaded_march', { durationSeconds: 36000, loadKg: 15, distanceM: 50000 }],
]

test('übliche Messungen lassen sich eintragen', () => {
  for (const [slug, values] of USUAL) {
    const issues = validateTestInput(getTest(slug)!, values, { bodyWeightKg: 80 })
    expect(hasErrors(issues), `${slug} ${JSON.stringify(values)}: ${JSON.stringify(issues)}`).toBe(false)
  }
})

test('jedes Zahlenfeld aller Tests hat eine erfüllbare Spanne', () => {
  for (const t of TEST_CATALOG)
    for (const f of t.fields)
      if (f.min != null && f.max != null) expect(f.min, `${t.slug}.${f.key}`).toBeLessThan(f.max)
})

/* Eine engere Grenze darf die Korrektur eines früher angenommenen Ergebnisses nicht sperren. */
test('Korrektur: unveränderte gespeicherte Werte sperren nicht, neu eingegebene schon', () => {
  const test_ = getTest('hr_drift_test')!
  const stored = { hrFirstHalf: 140, hrSecondHalf: 150, durationSeconds: 2700 }
  expect(hasErrors(validateTestInput(test_, { ...stored, hrSecondHalf: 148 }, { stored }))).toBe(false)
  expect(hasErrors(validateTestInput(test_, { ...stored, durationSeconds: 2400 }, { stored }))).toBe(true)
  expect(hasErrors(validateTestInput(test_, { ...stored, hrSecondHalf: 500 }, { stored }))).toBe(true)
  expect(hasErrors(validateTestInput(test_, stored))).toBe(true)
})
