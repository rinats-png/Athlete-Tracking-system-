import { expect, test } from '@playwright/test'
import { getTest } from '../src/data/testCatalog'
import { DERIVE_VERSION, outdatedMetric } from '../src/domain/metricContract'
import { moduleReadout } from '../src/domain/sportModule'
import type { StoredResult } from '../src/lib/store/localStore'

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
  expect(DERIVE_VERSION).not.toBe('2026.12.1')
})

/** Gleiche Sätze, alte und neue Formel: daraus darf keine Veränderung werden. */
test('Ermüdungszirkel: nach der alten Formel gespeicherte Zahlen zählen im Sportmodul nicht', () => {
  const result = (id: string, day: string, value: number, deriveVersion: string | null) =>
    ({ id, testSlug: 'fatigue_circuit_4x30s', performedAt: `${day}T10:00:00.000Z`, values: {}, metrics: { fatigue_index_percent: value }, attempts: [], deriveVersion }) as unknown as StoredResult
  const results = [result('alt', '2026-05-01', 27.3, '2026.12.1'), result('neu', '2026-10-01', 10, DERIVE_VERSION)]
  const readout = moduleReadout(results, 'combat')!.metrics.find((m) => m.key === 'fatigue_index_percent')!
  expect([readout.latest, readout.previous, readout.change]).toEqual([10, null, null])
  expect(outdatedMetric(results[0], 'fatigue_index_percent')).toBe(true)
  expect(outdatedMetric({ testSlug: 'wingate_30s', deriveVersion: null }, 'fatigue_index_percent')).toBe(false)
})
