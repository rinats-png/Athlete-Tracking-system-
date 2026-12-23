import { expect, test, type Page } from '@playwright/test'
import { TEST_BY_SLUG } from '../src/data/testCatalog'
import { axisById, isPendingAxis } from '../src/data/profileAxes'
import { REFERENCES } from '../src/data/references'
import { metricKeysFor } from '../src/domain/referenceSelection'
import { carryRetiredMetrics, isMetricShown } from '../src/domain/retiredMetrics'
import { formulaFor, provisionalFormulas } from '../src/domain/formulaRegistry'
import { moduleReadout } from '../src/domain/sportModule'
import { resultsToCsv } from '../src/lib/export/csv'
import { deriveMetrics } from '../src/lib/metrics/derive'
import { toSummaries } from '../src/lib/resultView'
import { radarProfile } from '../src/lib/scoring'
import type { StoredResult } from '../src/lib/store/localStore'
import { emptyData } from '../src/lib/store/schema'
import { resetState } from './helpers'

/**
 * Betreiberentscheidung vom 23.12.2026, Nr. 7: Die vier Punktwerte ohne Quelle
 * (Griff, Laufökonomie, Radschwelle, Schwimmtechnik) erscheinen nirgends.
 * Rohwerte und gespeicherte Zahlen bleiben. Fiktive Daten.
 */

const SCORES = ['grip_score', 'run_economy_score', 'bike_threshold_score', 'swim_technique_score']
const NAMES = /Griffwert|Schwellenwert Rad|Technikwert|Laufökonomie \(Näherung\)|(grip|run_economy|bike_threshold|swim_technique)_score/

const measured = (id: string, testSlug: string, values: Record<string, number>, daysAgo: number): StoredResult => {
  const test = TEST_BY_SLUG.get(testSlug)!
  const metrics = deriveMetrics(test, values, { sex: 'male', ageYears: 30, bodyWeightKg: 80 } as never)
  const at = new Date(Date.now() - daysAgo * 86_400_000).toISOString()
  return {
    id, testSlug, performedAt: at, values, metrics, score: metrics[test.primaryMetric] ?? values[test.primaryMetric],
    bodyWeightKg: 80, ageYears: 30, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null,
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
    photo: null, notes: '', createdAt: at,
  } as unknown as StoredResult
}
const swim = (id: string, daysAgo: number, strokeLengthM: number) => measured(id, 'swim_incremental', { thresholdPaceS100: 90, strokeLengthM }, daysAgo)
const bike = (id: string, daysAgo: number, avgPowerW: number) => measured(id, 'ftp_20min', { avgPowerW }, daysAgo)
const all = () => [swim('s1', 40, 2), swim('s2', 5, 1.85), bike('b1', 41, 250), bike('b2', 6, 263)]

test('Kennzahl und Formelliste: keine der vier wird gezeigt, die gespeicherten Zahlen bleiben', () => {
  for (const key of SCORES) {
    expect.soft(isMetricShown(key), key).toBe(false)
    expect.soft(provisionalFormulas().map((f) => f.metricKey), key).not.toContain(key)
  }
  expect(swim('a', 1, 2).metrics.swim_technique_score).toBeGreaterThan(0)
  expect(bike('a', 1, 250).metrics.bike_threshold_score).toBeGreaterThan(0)
})

test('Profilachse: die Schwimmtechnik trägt keinen Wert und gilt als noch nicht messbar', () => {
  const now = new Date()
  for (const mode of ['population', 'personal_best'] as const) {
    const axis = radarProfile(all(), mode, now, 'freestyle').find((a) => a.axisId === 'swim_technique')!
    expect.soft([axis.score, axis.hasData], mode).toEqual([null, false])
  }
  expect(isPendingAxis('swim_technique')).toBe(true)
  // Die Watt je Kilogramm sind ein Messwert und tragen ihre Achse weiter.
  expect(radarProfile(all(), 'personal_best', now, 'road_race').find((a) => a.axisId === 'bike_threshold')?.hasData).toBe(true)
})

test('Sportmodul, Verlaufsliste und CSV-Export führen keinen der vier Werte', () => {
  const module = moduleReadout(all(), 'swimming')
  expect(module?.metrics.map((m) => m.key) ?? []).not.toContain('swim_technique_score')
  for (const s of toSummaries(all(), 'de')) for (const key of SCORES) expect(Object.keys(s.derived)).not.toContain(key)
  const data = emptyData().athletes[0]
  const csv = resultsToCsv({ ...data, results: all() } as never, 'de')
  expect(csv).toContain('swim_incremental')
  expect(csv).not.toMatch(NAMES)
})

test('erneutes Speichern nimmt den neu gerechneten Wert, nicht den alten', () => {
  const neu = swim('a', 40, 1.5)
  expect(carryRetiredMetrics(swim('a', 40, 2), neu)).toEqual(neu.metrics)
  // Zuglänge entfernt: Der alte Punktwert gehört nicht mehr zur Messung.
  const ohne = measured('a', 'swim_incremental', { thresholdPaceS100: 90 }, 40)
  expect(carryRetiredMetrics(swim('a', 40, 2), ohne)).not.toHaveProperty('swim_technique_score')
})

test('Zuglänge: Rohwert ohne Richtung, sie trägt keine Achse, keinen Vergleich und kein Ziel', () => {
  // Ohne festes Tempo ist länger nicht besser (docs/forschung/punktwerte).
  const def = TEST_BY_SLUG.get('swim_incremental')!
  expect(def.fields.map((f) => f.key)).toContain('strokeLengthM')
  expect(metricKeysFor(def)).not.toContain('strokeLengthM')
  expect(REFERENCES.filter((r) => r.metricKey === 'strokeLengthM')).toEqual([])
  const axis = radarProfile([swim('s1', 40, 2), swim('s2', 5, 1.5)], 'personal_best', new Date(), 'butterfly').find((a) => a.axisId === 'strength_endurance')
  expect([axis?.score, axis?.hasData]).toEqual([null, false])
})

test('Formelregister und Achsentexte versprechen keinen Ersatz und keinen Wirkungsgrad', () => {
  for (const key of SCORES) {
    const f = formulaFor(key)!
    expect.soft(`${f.formula} ${f.note}`, key).not.toMatch(/Zu ersetzen|gebildeter Wirkungsgrad|Näherung/)
    expect.soft(f.note, key).toContain('Ausgeblendet')
  }
  expect(axisById('run_economy')!.name.de).toBe('Laufökonomie')
  expect(axisById('swim_technique')!.meaning.de).not.toContain('Verhältnis')
})

async function open(page: Page, disciplineId: string, path: string, over: (d: ReturnType<typeof emptyData>) => void = () => {}) {
  await resetState(page)
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '1996-01-01', disciplineId })
  // Alle vier Werte untergeschoben: Auch Griff und Laufökonomie dürfen nie erscheinen.
  data.athletes[0].results = all().map((r) => ({ ...r, metrics: { ...r.metrics, ...Object.fromEntries(SCORES.map((k) => [k, 77.7])) } }))
  over(data)
  await page.evaluate((store) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.mode', 'guest')
  }, data)
  await page.goto(path, { waitUntil: 'domcontentloaded' })
}

test('Ergebnis Schwimmen: Zuglänge steht da, der Punktwert nicht', async ({ page }) => {
  await open(page, 'freestyle', '/ergebnis/s2')
  await expect(page.locator('main')).toContainText('1,85')
  await expect(page.locator('main')).not.toContainText(NAMES)
})

test('Ergebnis Rad: Leistung und Watt je Kilogramm stehen da, der Punktwert nicht', async ({ page }) => {
  await open(page, 'freestyle', '/ergebnis/b2')
  await expect(page.locator('main')).toContainText('263')
  await expect(page.locator('main')).not.toContainText(NAMES)
})

test('Sportmodul Schwimmen: der Punktwert fehlt', async ({ page }) => {
  await open(page, 'freestyle', '/sportmodul', (d) => { d.athletes[0].profile.sportCategoryId = 'swimming' })
  await expect(page.locator('main')).not.toContainText('Keine Sportart im Profil')
  await expect(page.locator('main')).toContainText('Kritische Schwimmgeschwindigkeit')
  await expect(page.locator('main')).not.toContainText(NAMES)
  await expect(page.locator('main')).not.toContainText('77,7')
})

test('Testeingabe: die Vorschau nennt den Punktwert nicht', async ({ page }) => {
  await open(page, 'freestyle', '/tests/swim_incremental')
  await expect(page.locator('main')).toBeVisible()
  await page.locator('#strokeLengthM, [name="strokeLengthM"]').or(page.getByLabel(/Zuglänge/)).first().fill('2')
  await page.getByLabel(/Schwelle|Pace/).first().fill('90')
  await expect(page.getByText('Wird daraus berechnet')).toHaveCount(0)
  await expect(page.locator('main')).not.toContainText(NAMES)
})

for (const path of ['/verlauf', '/verlauf/werte', '/verlauf/test/swim_incremental', '/verlauf/test/ftp_20min', '/bericht', '/einseiter', '/profil', '/uebersicht', '/analyse', '/performance', '/sport/freestyle', '/tests/swim_incremental/details'])
  test(`${path}: keiner der vier Punktwerte`, async ({ page }) => {
    await open(page, 'freestyle', path)
    await expect(page.locator('main')).toContainText(/\S{4,}/)
    await page.waitForTimeout(700)
    // Auch Zugeklapptes zählt: textContent liest es mit.
    await expect(page.locator('main')).not.toContainText(NAMES)
    await expect(page.locator('main')).not.toContainText('77,7')
  })

test('Marathon: Übersicht und Einseiter nennen die Achse, nicht den Punktwert', async ({ page }) => {
  await open(page, 'marathon', '/uebersicht')
  await expect(page.locator('main')).toContainText(/\S{4,}/)
  await expect(page.locator('main')).not.toContainText(NAMES)
  await page.goto('/einseiter')
  await expect(page.locator('main')).toContainText('KYDON misst das noch nicht')
  await expect(page.locator('main')).not.toContainText(NAMES)
})

test('Analyse nennt eine nicht messbare Achse nicht als grösstes Potenzial', async ({ page }) => {
  await open(page, 'freestyle', '/analyse')
  await expect(page.getByTestId('analysis-potential')).not.toContainText('Schwimmtechnik')
})
