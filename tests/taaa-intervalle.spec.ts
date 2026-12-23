import { expect, test } from '@playwright/test'
import { getTest, testOf } from '../src/data/testCatalog'
import { changeReport, comparableResults } from '../src/domain/change'
import { evaluateResult } from '../src/domain/evaluation'
import { isOutdatedProtocol } from '../src/domain/protocolRevision'
import { ratingContextOf } from '../src/domain/referenceSelection'
import { rateResult } from '../src/domain/rating'
import { hasErrors } from '../src/domain/validation'
import { checkEntry } from '../src/domain/flyingSplits'
import { deriveMetrics, primaryValue } from '../src/lib/metrics/derive'
import { formatResultValue } from '../src/lib/resultView'
import { emptyData } from '../src/lib/store/schema'
import type { StoredResult } from '../src/lib/store/localStore'
import { resetState } from './helpers'

/** TAAA-Test: Tritte je Intervall (Entscheidung 17 des Betreibers). Alte Punktwerte bleiben, wie sie sind. */

const CTX = { bodyWeightKg: 70, ageYears: 25, sex: 'male' as const }
const TRITTE = { taaaKicks1: 13, taaaKicks2: 12, taaaKicks3: 11, taaaKicks4: 11, taaaKicks5: 10, taaaKicks6: 9 }
const messung = (id: string, date: string, values: Record<string, number>, version: string | null): StoredResult => {
  const definition = testOf('taaa_test', values)!
  const metrics = deriveMetrics(definition, values, CTX)
  return {
    id, testSlug: 'taaa_test', performedAt: `${date}T09:00:00.000Z`, values, metrics, score: primaryValue(definition, values, metrics), ...CTX,
    protocol: { version, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
    assessmentId: null, attempts: [], attemptSelection: null, photo: null, createdAt: `${date}T09:00:00.000Z`,
  } as unknown as StoredResult
}
const alt = messung('alt', '2026-01-10', { taaaScore: 72 }, null)
const neu = messung('neu', '2026-11-10', TRITTE, '1.1')
const context = ratingContextOf({ sex: 'male', birthDate: '2001-01-01', disciplineId: 'taekwondo', additionalDisciplineIds: [], performanceLevel: 'competitive' })

test('Mittel, bestes und schwächstes Intervall, Ermüdungsindex', () => {
  expect(neu.score).toBe(11)
  expect(neu.metrics).toMatchObject({ taaa_kicks_max: 13, taaa_kicks_min: 9, taaa_fatigue_percent: 6.061 })
})

test('ein fehlendes Intervall ist nicht null Tritte', () => {
  const { taaaKicks6: _, ...fuenf } = TRITTE
  expect(primaryValue(getTest('taaa_test')!, fuenf, deriveMetrics(getTest('taaa_test')!, fuenf, CTX))).toBeNull()
  expect(hasErrors(checkEntry(getTest('taaa_test')!, fuenf, { performedOn: '2026-11-10' }).issues)).toBe(true)
  expect(hasErrors(checkEntry(getTest('taaa_test')!, { ...TRITTE, taaaKicks6: 0 }, { performedOn: '2026-11-10' }).issues)).toBe(false)
})

test('alter Punktwert: gleiche Zahl, gleiche Einheit, als frühere Anleitung getrennt', () => {
  expect(alt.score).toBe(72)
  expect(formatResultValue(alt, 'de')).toBe('72\u00a0Punkte')
  expect(formatResultValue(neu, 'de')).toBe('11\u00a0Kicks')
  expect([isOutdatedProtocol(alt), isOutdatedProtocol(neu)]).toEqual([true, false])
  expect(comparableResults([alt, neu], 'taaa_test').map((r) => r.id)).toEqual(['neu'])
  expect(changeReport([alt, neu], neu).previous).toBeNull()
  // Auch untereinander lassen sich alte Punktwerte nicht vergleichen, neue schon.
  expect(evaluateResult([alt], alt, { context }).development).toMatchObject({ available: false, reason: 'undefined_measure' })
  expect(evaluateResult([neu], neu, { context }).development).toMatchObject({ available: false, reason: 'first' })
})

test('Gruppenmittel nur zu den Tritten je Intervall, nie zum Punktwert', () => {
  expect(rateResult(neu, context).comparison?.entry.id).toBe('taaa-taati-taekwondo-male')
  expect(rateResult(neu, context).level).toBeNull()
  expect(rateResult(alt, context).comparison).toBeNull()
})

test('alte Messung ansehen und berichtigen: Punkte bleiben Punkte', async ({ page }) => {
  await resetState(page)
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '2001-01-01', disciplineId: 'taekwondo' })
  data.athletes[0].results = [alt]
  await page.evaluate((store) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.mode', 'guest')
  }, data)
  await page.goto('/ergebnis/alt', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Punkte').first()).toBeVisible()
  // Die Einheit am Wert, nicht das Wort in der Beschreibung («Roundhouse-Kicks»).
  await expect(page.getByText(/\d\s*Kicks/)).toHaveCount(0)
  await page.getByRole('button', { name: 'Wert korrigieren' }).click()
  const feld = page.getByLabel(/Punkte/).first()
  await feld.fill('74')
  await page.getByRole('button', { name: /speichern/i }).last().click()
  await expect.poll(() => page.evaluate(() => {
    const r = JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].results[0]
    return [r.score, r.values.taaaScore, r.protocol.version]
  })).toEqual([74, 74, null])
})

test('neue Messung: sechs Felder, Mittel als Ergebnis', async ({ page }) => {
  await resetState(page)
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '2001-01-01', disciplineId: 'taekwondo', performanceLevel: 'competitive' })
  await page.evaluate((store) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.mode', 'guest')
  }, data)
  await page.goto('/tests/taaa_test', { waitUntil: 'domcontentloaded' })
  for (const [i, v] of Object.values(TRITTE).entries()) await page.getByLabel(new RegExp(`Tritte im Intervall ${i + 1}`)).fill(String(v))
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await page.waitForURL('**/ergebnis/**')
  await expect(page.getByTestId('result-comparison')).toHaveAttribute('data-rule', 'taaa-taati-taekwondo-male')
  await expect(page.getByText(/Ermüdungsindex/).first()).toBeVisible()
})
