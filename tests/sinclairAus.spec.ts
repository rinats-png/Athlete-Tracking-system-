import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { getTest } from '../src/data/testCatalog'
import { deriveMetrics } from '../src/lib/metrics/derive'
import { toSummaries } from '../src/lib/resultView'
import { moduleReadout } from '../src/domain/sportModule'
import type { StoredResult } from '../src/lib/store/localStore'

/**
 * Sinclair-Punkte sind abgeschaltet (`src/domain/retiredMetrics.ts`): Die
 * Faktoren sind aus keiner erlaubten Quelle belegbar, und die Formel gehört
 * zum Zweikampf, nicht zu einer Einzelübung. Gespeicherte Werte bleiben im
 * Bestand, erscheinen aber nirgends als Ergebnis.
 */

const LOCALES = ['de', 'en', 'es', 'fr', 'nl', 'sv', 'da', 'nb']

const alt: StoredResult = {
  id: 'alt',
  testSlug: 'clean_1rm',
  performedAt: '2026-06-01T10:00:00.000Z',
  values: { loadKg: 100, reps: 1 },
  metrics: { one_rm_kg: 100, relative_strength_bw: 1.25, sinclair_points: 127.786 },
  score: 100,
  bodyWeightKg: 80,
  ageYears: 30,
  sex: 'male',
  assessmentId: null,
  attempts: [],
  attemptSelection: null,
  protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
  context: { equipment: '', surface: '', temperatureC: null, timeOfDay: null, trainingStatus: '' },
  photo: null,
  createdAt: '2026-06-01T10:00:00.000Z',
} as StoredResult

test('neue Ergebnisse berechnen keinen Sinclair-Wert, die gehobene Last bleibt', () => {
  for (const slug of ['clean_1rm', 'snatch_1rm', 'clean_and_jerk_1rm']) {
    const def = getTest(slug)
    if (!def) continue
    const metrics = deriveMetrics(def, { loadKg: 100, reps: 1 }, { bodyWeightKg: 80, ageYears: 30, sex: 'male' })
    expect(metrics.sinclair_points, slug).toBeUndefined()
    expect(def.primaryMetric, slug).toBe('one_rm_kg')
    expect(metrics.one_rm_kg, slug).toBe(100)
  }
})

test('alte Werte erscheinen weder in der Liste noch im Sportmodul, bleiben aber gespeichert', () => {
  const [summary] = toSummaries([alt], 'de')
  expect(Object.keys(summary.derived)).toEqual(['one_rm_kg', 'relative_strength_bw'])
  expect(moduleReadout([alt], 'strength')!.metrics.map((m) => m.key)).not.toContain('sinclair_points')
  expect(alt.metrics.sinclair_points).toBe(127.786)
})

for (const locale of LOCALES) {
  test(`die Beschriftung nennt Schätzung und Zyklus, kein offizieller Wert (${locale})`, () => {
    const dict = JSON.parse(readFileSync(new URL(`../src/i18n/${locale}.json`, import.meta.url), 'utf8'))
    expect(dict.metrics.sinclair_points).toContain('2021–2024')
  })
}
