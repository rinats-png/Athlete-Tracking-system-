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
import type { PerformanceLevel } from '../src/types/domain'
import { resetState } from './helpers'
import { doddsMitStufe, mitStufe, withReference } from './referenceFixture'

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
async function seed(page: Page, results: StoredResult[], disciplineId: string | null = null, performanceLevel: PerformanceLevel | null = null, profil: { birthDate?: string } = {}) {
  await resetState(page)
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '1998-01-01', disciplineId, performanceLevel, ...profil })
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
  const before = result('rope_climb', { reps: 4, heightM: 5 }, { performedAt: '2026-03-01T09:00:00.000Z' })
  const after = result('rope_climb', { reps: 6, heightM: 5 })
  await seed(page, [before, after])
  await open(page, after)
  await expect(page.getByTestId('self-comparison')).toContainText('01. März 2026')
  await expect(page.getByTestId('self-comparison')).toContainText('zur letzten Messung')
  await expect(page.getByTestId('change-certainty')).toHaveText('Noch offen')
  await expect(page.getByTestId('result-comparison')).not.toContainText(/Perzentil|P\d/)
  await expect(page.getByTestId('result-comparison')).toContainText('keine belastbare Referenz')
})

test('4: ab der fünften Messung heisst es «innerhalb der Schwankung» oder «besser»', async ({ page }) => {
  const series = [50, 51, 50, 51].map((gripKg, i) => result('grip_strength', { gripKg }, { performedAt: `2026-0${i + 1}-05T09:00:00.000Z` }))
  const jump = result('grip_strength', { gripKg: 62 })
  const same = result('grip_strength', { gripKg: 51.5 }, { performedAt: '2026-04-20T09:00:00.000Z' })
  await seed(page, [...series, same, jump])
  await open(page, same)
  await expect(page.getByTestId('change-certainty')).toHaveText('Innerhalb der üblichen Schwankung')
  await open(page, jump)
  await expect(page.getByTestId('change-certainty')).toHaveText('Besser, mehr als die übliche Schwankung')
})

/**
 * Griffkraft mit 10 Jahren nach Dodds, für die Dauer der Fälle mit Stufe (im
 * Bestand trägt keine Gruppe mehr eine): ein veröffentlichtes Perzentil.
 */
const griff = (gripKg: number, over: Partial<StoredResult> = {}) => result('grip_strength', { gripKg, posture: 1 }, { ageYears: 10, ...over })
const KIND_PROFIL = { birthDate: '2016-01-01' }
const kind: RatingContext = { sex: 'male', birthDate: KIND_PROFIL.birthDate, disciplineIds: [] }

test('5: aus Mittelwert und Streuung wird kein Platz; publiziert steht der belegte Bereich, ausserhalb der Quelle ein offenes Ende', async ({ page }) => {
  const zurueck = mitStufe('grip-dodds-male-10')
  const pruefeErsatz = await doddsMitStufe(page)
  const model = result('grip_strength', { gripKg: 35 })
  // Im Bestand gibt es keine Gruppe mit Mittelwert und Streuung mehr; hier nachgestellt.
  withReference({ testSlug: 'grip_strength', metricKey: 'gripKg', method: 'mean_sd', mean: 33, sd: 9, disciplineIds: ['fencing'] }, () => {
    expect(lines(model, 'fencing').map((l) => l.key).filter((k) => /percentile|rank/i.test(k))).toEqual([])
  })
  const published = griff(17)
  expect(rateResult(published, kind).comparison?.entry.method).toBe('percentiles')
  const extreme = griff(60, { performedAt: '2026-05-02T09:00:00.000Z' })
  await seed(page, [published, extreme], null, null, KIND_PROFIL)
  await open(page, published)
  await expect(page.getByTestId('result-standing')).toHaveText(/Perzentil \d+ und (Perzentil )?\d+|P\d+–P\d+/)
  await expect(page.getByTestId('result-comparison')).not.toContainText('Modellschätzung')
  await open(page, extreme)
  await expect(page.getByTestId('result-comparison')).not.toContainText(/Perzentil (0|100)\b/)
  pruefeErsatz()
  zurueck()
})

test('5b: die Skala zeigt denselben Bereich wie der Satz, nie einen einzelnen Punkt', async ({ page }) => {
  const pruefeErsatz = await doddsMitStufe(page)
  const r = griff(17)
  await seed(page, [r], null, null, KIND_PROFIL)
  await open(page, r)
  await page.getByRole('radio', { name: 'Vergleich' }).click()
  await page.getByRole('radio', { name: 'Altersgruppe' }).click()
  const satz = await page.getByTestId('result-standing').innerText()
  const [von, bis] = satz.match(/\d+/g)!.map(Number)
  const lage = await page.getByTestId('result-range').locator('.percentile-track__range').evaluate((e) => [(e as HTMLElement).style.left, (e as HTMLElement).style.right])
  expect(lage, satz).toEqual([`${von}%`, `${100 - bis}%`])
  expect(bis - von).toBeGreaterThan(0)
  pruefeErsatz()
})

test('6: Ergebnisansicht und CSV nennen dieselbe Regel', async ({ page }) => {
  const zurueck = mitStufe('grip-dodds-male-10')
  const pruefeErsatz = await doddsMitStufe(page)
  const r = griff(17)
  const candidate = lookupCandidate(r, kind)!
  await seed(page, [r], null, null, KIND_PROFIL)
  await open(page, r)
  await expect(page.getByTestId('result-comparison')).toHaveAttribute('data-rule', candidate.ruleId)
  const athlete = emptyData().athletes[0]
  athlete.profile = { ...athlete.profile, sex: 'male', ...KIND_PROFIL }
  athlete.results = [r]
  expect(resultsToCsv({ ...athlete, branding: emptyData().branding } as Parameters<typeof resultsToCsv>[0], 'de')).toContain(candidate.ruleId)
  pruefeErsatz()
  zurueck()
})

test('7: alter Stempel zeigt «neu berechnet», eine verschwundene Regel «Regel zurückgezogen»', async ({ page }) => {
  const zurueck = mitStufe('grip-dodds-male-10')
  const pruefeErsatz = await doddsMitStufe(page)
  const base = griff(17)
  const stamp = referenceStampOf(base, kind)!
  const current = { ...base, reference: stamp }
  expect(reclassification(base, kind)).toBeNull()
  expect(reclassification(current, kind)).toBeNull()
  const old = griff(17.5, { performedAt: '2026-05-02T09:00:00.000Z', reference: { ...stamp, referenceVersion: '2025-01-01' } })
  expect(reclassification(old, kind)).toBe('recalculated')
  // Die Regel gibt es noch, sie passt nur nicht mehr zur Person: neu berechnet, nicht zurückgezogen.
  expect(reclassification(old, context())).toBe('recalculated')
  const gone = griff(18, { performedAt: '2026-05-03T09:00:00.000Z', reference: { ruleId: 'frueher', referenceVersion: '2025-01-01' } })
  expect(reclassification(gone, kind)).toBe('withdrawn')

  await seed(page, [current, old, gone], null, null, KIND_PROFIL)
  await open(page, current)
  await expect(page.getByTestId('reclassified')).toHaveCount(0)
  await open(page, old)
  await expect(page.getByTestId('reclassified')).toContainText('Einordnung neu berechnet')
  await expect(page.getByTestId('reclassified')).not.toContainText('Regel zurückgezogen')
  await open(page, gone)
  await expect(page.getByTestId('reclassified')).toContainText('Regel zurückgezogen')
  await expect(page.getByTestId('reclassified')).toContainText('Dein Messwert ist unverändert')
  await page.goto('/einseiter', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('rule-status-grip_strength')).toHaveText('Regel zurückgezogen')
  pruefeErsatz()
  zurueck()
})

test('Aktionsleiste: Messtag, Rohdaten, Nochmals, Wiederholung, Bericht — ohne Preisliste, 320 px ohne Überlauf', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  const series = [50, 51, 50, 51].map((gripKg, i) => result('grip_strength', { gripKg }, { performedAt: `2026-0${i + 1}-05T09:00:00.000Z` }))
  const jump = result('grip_strength', { gripKg: 62 })
  await seed(page, [...series, jump])
  await open(page, jump)
  const bar = page.getByTestId('result-actions')
  // Gestaltung: Messtag im Kopf, «Erneut messen» ist die dritte Karte.
  await expect(page.locator('main header').first()).toContainText('Messung / 01. Mai 2026')
  await expect(bar.getByRole('link', { name: 'Nochmals messen' })).toHaveAttribute('href', '/tests/grip_strength')
  await expect(page.getByRole('link', { name: 'Wiederholung planen' })).toHaveAttribute('href', '/verlauf/erinnerungen?test=grip_strength')
  await expect(bar.getByRole('link', { name: 'Bericht' })).toHaveAttribute('href', '/bericht')
  await page.getByText('Rohdaten').click()
  await expect(page.getByTestId('result-raw').locator('dd').first()).toContainText('62')
  await expect(page.locator('main a[href="/preise"]')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
})
