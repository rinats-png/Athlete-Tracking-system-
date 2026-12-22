import { expect, test, type Page } from '@playwright/test'
import { getTest, TEST_CATALOG } from '../src/data/testCatalog'
import { lookupCandidate } from '../src/domain/benchmark'
import { meaningLines, nextStep, paceFigure, reclassification } from '../src/domain/meaning'
import { rateResult } from '../src/domain/rating'
import { referenceStampOf, type RatingContext } from '../src/domain/referenceSelection'
import { resultsToCsv } from '../src/lib/export/csv'
import { deriveMetrics, primaryValue } from '../src/lib/metrics/derive'
import { emptyData } from '../src/lib/store/schema'
import type { StoredResult } from '../src/lib/store/localStore'
import type { NextTestInput } from '../src/domain/nextTest'
import { resetState } from './helpers'

/** Umbau W3-E: Ergebnis in Alltagssprache, Akzeptanz 1–7. Fiktive Daten. */

const result = (slug: string, values: Record<string, number>, over: Partial<StoredResult> = {}): StoredResult => {
  const test = getTest(slug)!
  const metrics = deriveMetrics(test, values, { bodyWeightKg: 75, ageYears: 28, sex: 'male' })
  const day = over.performedAt ?? '2026-05-01T09:00:00.000Z'
  return {
    id: `${slug}-${day.slice(0, 10)}`, testSlug: slug, performedAt: day, values, metrics,
    score: primaryValue(test, values, metrics), bodyWeightKg: 75, ageYears: 28, sex: 'male',
    assessmentId: null, attempts: [], attemptSelection: null,
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
    photo: null, createdAt: day, ...over,
  } as StoredResult
}
const context = (disciplineIds: string[] = []): RatingContext => ({ sex: 'male', birthDate: '1998-01-01', disciplineIds })
const input = (disciplineId: string | null, results: StoredResult[]): NextTestInput => ({
  disciplineId, additionalDisciplineIds: [], goalKey: null, sex: 'male', birthDate: '1998-01-01', reminderIntervalDays: {}, results,
})
const lines = (r: StoredResult, disciplineId: string | null) =>
  meaningLines({ result: r, rating: rateResult(r, context(disciplineId ? [disciplineId] : [])), results: [r], locale: 'de', nextInput: input(disciplineId, [r]) })

/** Ein eingerichteter Bestand mit vorgegebenen Messungen (Geschlecht m, 28 Jahre). */
async function seed(page: Page, results: StoredResult[], disciplineId: string | null = null) {
  await resetState(page)
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '1998-01-01', disciplineId })
  data.athletes[0].results = results
  await page.evaluate((store) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.mode', 'guest')
  }, data)
}
const open = async (page: Page, r: StoredResult) => {
  await page.goto(`/ergebnis/${r.id}`, { waitUntil: 'domcontentloaded' })
  await page.getByTestId('result-actions').waitFor()
}

test('1: 5 km in 23:45 sind 4:45 min/km', async ({ page }) => {
  const r = result('run_5k', { durationSeconds: 1425 })
  expect(paceFigure(r)).toEqual({ pace: '4:45', unit: 'min/km' })
  await seed(page, [r])
  await open(page, r)
  await expect(page.getByTestId('result-pace')).toContainText('4:45 min/km')
})

test('2: Schwimmer bekommen keine Laufhinweise', () => {
  const swim = TEST_CATALOG.filter((t) => t.slug.startsWith('swim_'))
  expect(swim.length).toBeGreaterThan(5)
  for (const t of swim) {
    const r = result(t.slug, { durationSeconds: 320 })
    const all = lines(r, 'freestyle')
    expect(JSON.stringify(all), t.slug).not.toMatch(/Schuh|Untergrund|Höhenprofil|Lauf|lauf|Cooper|Sprint/)
  }
  // Auch nach einem anderen Test schlägt die Schwimmsportart keinen Lauf vor.
  expect(nextStep(input('freestyle', []), 'grip_strength')?.slug).not.toMatch(/run|sprint|cooper|beep|shuttle|yo_yo|agility/)
})

test('3: eine fehlende Messung erzeugt nie eine Schwäche', () => {
  for (const t of TEST_CATALOG) {
    const r = result(t.slug, {})
    expect(rateResult(r, context(['mma'])).level, t.slug).toBeNull()
  }
})

test('4: ohne Norm steht der Eigenvergleich mit Datum, ohne Perzentil', async ({ page }) => {
  const before = result('rope_climb', { reps: 4, ropeHeightM: 5 }, { performedAt: '2026-03-01T09:00:00.000Z' })
  const after = result('rope_climb', { reps: 6, ropeHeightM: 5 })
  await seed(page, [before, after])
  await open(page, after)
  await expect(page.getByTestId('self-comparison')).toContainText('01. März 2026')
  await expect(page.getByTestId('self-comparison')).toContainText('mehr als damals')
  await expect(page.getByTestId('change-certainty')).toHaveText('Messfehler noch unbekannt')
  await expect(page.getByTestId('result-comparison')).not.toContainText(/Perzentil|P\d/)
  await expect(page.getByTestId('result-comparison')).toContainText('keine belastbare Referenz')
})

test('4: ab vier Messungen heisst es «innerhalb Messfehler» oder «echte Änderung»', async ({ page }) => {
  const series = [50, 51, 50, 51].map((gripKg, i) => result('grip_strength', { gripKg }, { performedAt: `2026-0${i + 1}-05T09:00:00.000Z` }))
  const jump = result('grip_strength', { gripKg: 62 })
  const same = result('grip_strength', { gripKg: 51.5 }, { performedAt: '2026-04-20T09:00:00.000Z' })
  await seed(page, [...series, same, jump])
  await open(page, same)
  await expect(page.getByTestId('change-certainty')).toHaveText('Innerhalb des Messfehlers')
  await open(page, jump)
  await expect(page.getByTestId('change-certainty')).toHaveText('Echte Änderung')
})

test('5: Modellperzentil mit ≈ und Hinweis, publiziertes ohne, nie 0 oder 100', async ({ page }) => {
  const model = result('countermovement_jump', { jumpHeightCm: 35 })
  expect(rateResult(model, context(['mma'])).comparison?.entry.method).toBe('mean_sd')
  expect(lines(model, 'mma')[0].key).toBe('percentileModel')
  const extreme = result('countermovement_jump', { jumpHeightCm: 150 }, { performedAt: '2026-05-02T09:00:00.000Z' })
  await seed(page, [model, extreme], 'mma')
  await open(page, model)
  await expect(page.getByTestId('result-standing')).toHaveText(/^≈ Perzentil \d+$/)
  await expect(page.getByTestId('result-comparison')).toContainText('Modellschätzung aus Mittelwert und Streuung')
  await open(page, extreme)
  await expect(page.getByTestId('result-standing')).not.toHaveText(/Perzentil (0|100)\b/)

  // Publiziertes Perzentil: der Bestand hat derzeit keine Stützstellen-Gruppe, daher nachgestellt.
  const rating = rateResult(model, context(['mma']))
  const published = { ...rating, comparison: { ...rating.comparison!, entry: { ...rating.comparison!.entry, method: 'percentiles' as const } } }
  expect(meaningLines({ result: model, rating: published, results: [model], locale: 'de', nextInput: input('mma', [model]) })[0].key).toBe('percentile')
})

test('6: Ergebnisansicht und CSV nennen dieselbe Regel', async ({ page }) => {
  const r = result('countermovement_jump', { jumpHeightCm: 35 })
  const candidate = lookupCandidate(r, context(['mma']))!
  await seed(page, [r], 'mma')
  await open(page, r)
  await expect(page.getByTestId('result-comparison')).toHaveAttribute('data-rule', candidate.ruleId)
  const athlete = emptyData().athletes[0]
  athlete.profile = { ...athlete.profile, sex: 'male', birthDate: '1998-01-01', disciplineId: 'mma' }
  athlete.results = [r]
  expect(resultsToCsv({ ...athlete, branding: emptyData().branding } as Parameters<typeof resultsToCsv>[0], 'de')).toContain(candidate.ruleId)
})

test('7: alter Stempel zeigt «neu berechnet», eine verschwundene Regel «Regel zurückgezogen»', async ({ page }) => {
  const base = result('countermovement_jump', { jumpHeightCm: 35 })
  const stamp = referenceStampOf(base, context(['mma']))!
  const current = { ...base, reference: stamp }
  expect(reclassification(base, context(['mma']))).toBeNull()
  expect(reclassification(current, context(['mma']))).toBeNull()
  const old = result('countermovement_jump', { jumpHeightCm: 36 }, { performedAt: '2026-05-02T09:00:00.000Z', reference: { ...stamp, referenceVersion: '2025-01-01' } })
  expect(reclassification(old, context(['mma']))).toBe('recalculated')
  // Die Regel gibt es noch, sie passt nur nicht mehr zur Person: neu berechnet, nicht zurückgezogen.
  expect(reclassification(old, context())).toBe('recalculated')
  const gone = result('countermovement_jump', { jumpHeightCm: 37 }, { performedAt: '2026-05-03T09:00:00.000Z', reference: { ruleId: 'frueher', referenceVersion: '2025-01-01' } })
  expect(reclassification(gone, context(['mma']))).toBe('withdrawn')

  await seed(page, [current, old, gone], 'mma')
  await open(page, current)
  await expect(page.getByTestId('reclassified')).toHaveCount(0)
  await open(page, old)
  await expect(page.getByTestId('reclassified')).toContainText('Einordnung neu berechnet')
  await expect(page.getByTestId('reclassified')).not.toContainText('Regel zurückgezogen')
  await open(page, gone)
  await expect(page.getByTestId('reclassified')).toContainText('Regel zurückgezogen')
  await expect(page.getByTestId('reclassified')).toContainText('Dein Messwert ist unverändert')
  await page.goto('/einseiter', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('rule-status-countermovement_jump')).toHaveText('Regel zurückgezogen')
})

test('Aktionsleiste: Messtag, Rohdaten, Nochmals, Wiederholung, Bericht — ohne Preisliste, 320 px ohne Überlauf', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  const series = [50, 51, 50, 51].map((gripKg, i) => result('grip_strength', { gripKg }, { performedAt: `2026-0${i + 1}-05T09:00:00.000Z` }))
  const jump = result('grip_strength', { gripKg: 62 })
  await seed(page, [...series, jump])
  await open(page, jump)
  const bar = page.getByTestId('result-actions')
  await expect(bar).toContainText('gemessen am 01. Mai 2026')
  await expect(bar.getByRole('link', { name: 'Nochmals messen' })).toHaveAttribute('href', '/tests/grip_strength')
  await expect(bar.getByRole('link', { name: 'Wiederholung planen' })).toHaveAttribute('href', '/verlauf/erinnerungen?test=grip_strength')
  await expect(bar.getByRole('link', { name: 'Bericht' })).toHaveAttribute('href', '/bericht')
  await bar.getByText('Rohdaten').click()
  await expect(page.getByTestId('result-raw').locator('dd').first()).toContainText('62')
  await expect(page.locator('main a[href="/preise"]')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
})
