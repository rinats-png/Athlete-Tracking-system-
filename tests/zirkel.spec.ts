import { expect, test } from '@playwright/test'
import { getTest } from '../src/data/testCatalog'
import { DERIVE_VERSION } from '../src/domain/metricContract'

/** Der Zirkel weist aus, was sein Text verspricht: den Abfall vom ersten zum letzten Satz. */
test('Ermüdungszirkel: erster gegen letzter Satz, nicht bester gegen schwächsten', () => {
  const metrics = (values: Record<string, number>) => {
    const out: Record<string, number | null> = {}
    const test = getTest('fatigue_circuit_4x30s')!
    test.derive!(values, {} as never, (k, v) => { out[k] = v ?? null }, test)
    return out
  }
  expect(metrics({ repsSet1: 20, repsSet2: 25, repsSet3: 10, repsSet4: 15 }).fatigue_index_percent).toBe(25)
  // Kein Abfall vom ersten zum letzten Satz: keine Zahl statt einer erfundenen.
  expect(metrics({ repsSet1: 20, repsSet2: 25, repsSet3: 18, repsSet4: 21 }).fatigue_index_percent ?? null).toBeNull()
  // Die Fassung trennt alte von neuen gespeicherten Kennzahlen.
  expect(DERIVE_VERSION).not.toBe('2026.12.1')
})
