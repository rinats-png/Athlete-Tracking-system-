import { expect, test, type Page } from '@playwright/test'
import type { StoredAthlete, StoredResult } from '../src/lib/store/localStore'
import { emptyAthlete, emptyData } from '../src/lib/store/schema'
import { radarProfile } from '../src/lib/scoring'
import { unratedAxesBlocking } from '../src/domain/performanceScore'
import { getTest } from '../src/data/testCatalog'
import { resetState } from './helpers'

/**
 * Gemessen, aber ohne Einstufung: Wo deshalb nichts steht, nennt die App den
 * Grund und behauptet nicht, es fehle eine Messung oder es gebe keine Lücke.
 * Fiktive Daten.
 */

const PROFILE = { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male' as const, birthDate: '1998-01-01', disciplineId: 'wrestling' }
const TESTS: [string, number][] = [['deadlift_1rm', 180], ['countermovement_jump', 42], ['pull_up_max_reps', 15], ['grip_strength', 55], ['gi_grip_hang', 50]]

/** Jede Achsenkennzahl des Tests trägt hier denselben fiktiven Wert. */
const metricsOf = (slug: string, value: number) =>
  Object.fromEntries(Object.values(getTest(slug)!.dimensionMetrics).map((key) => [key, value]))

const results = (): StoredResult[] =>
  TESTS.map(
    ([testSlug, score], i) =>
      ({
        id: `m${i}`, testSlug, performedAt: new Date(Date.now() - (i + 2) * 86_400_000).toISOString(), values: {}, metrics: metricsOf(testSlug, score), score,
        bodyWeightKg: 80, ageYears: null, sex: null, assessmentId: null, attempts: [], attemptSelection: null,
        protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
        context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
        photo: null, createdAt: '2026-06-01T10:00:00.000Z',
      }) as unknown as StoredResult,
  )

const REASON = /Gemessene Achsen ohne Einstufung: [1-9]/
const WRONG = /mindestens (zwei|drei) Achsen mit Messwerten|unter der Referenzmitte|Sobald eine Achse deiner Disziplin belegt ist/

async function open(page: Page, path: string, over: (a: StoredAthlete) => void = () => {}, trainer = false) {
  await resetState(page)
  const data = emptyData()
  Object.assign(data.athletes[0].profile, PROFILE)
  data.athletes[0].results = results()
  over(data.athletes[0])
  if (trainer) {
    for (const n of [2, 3]) {
      const other = emptyAthlete(`athlete-${n}`)
      Object.assign(other, { name: `Person ${n}`, isSelf: false })
      Object.assign(other.profile, PROFILE)
      other.results = data.athletes[0].results.map((r) => ({ ...r, id: `p${n}-${r.id}` }))
      data.athletes.push(other)
    }
    data.role = 'coach'
  }
  await page.evaluate((store) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.mode', 'guest')
  }, data)
  await page.goto(path, { waitUntil: 'domcontentloaded' })
}

test('Rechnung: gemessene Achsen ohne Einstufung zählen nur, solange zu wenige eingestuft sind', () => {
  const axes = radarProfile(results(), 'population', new Date(), 'wrestling', { sex: 'male', birthDate: '1998-01-01', disciplineIds: ['wrestling'] })
  const measured = axes.filter((a) => a.hasData).length
  expect(measured).toBeGreaterThanOrEqual(3)
  expect(axes.every((a) => a.score == null)).toBe(true)
  expect(unratedAxesBlocking(axes, 3)).toBe(measured)
  const rated = axes.map((a, i) => (i < 3 ? { ...a, hasData: true, score: 50 } : a))
  expect(unratedAxesBlocking(rated, 3)).toBe(0)
  expect(unratedAxesBlocking(axes.map((a) => ({ ...a, hasData: false })), 3)).toBe(0)
  // Teilweise eingestuft: Die übrigen gemessenen Achsen sind der Grund.
  const some = (n: number) => axes.map((a, i) => ({ ...a, hasData: i < 3, score: i < n ? 50 : null }))
  expect([0, 1, 2, 3].map((n) => unratedAxesBlocking(some(n), 3))).toEqual([3, 2, 1, 0])
  // Zu wenig gemessen: Auch eingestuft reichte es nicht, der Grund liegt woanders.
  expect(unratedAxesBlocking(axes.map((a, i) => ({ ...a, hasData: i < 2, score: null })), 3)).toBe(0)
})

test('Übersicht: Stärken und Anforderungslücke nennen den Grund', async ({ page }) => {
  await open(page, '/uebersicht')
  await expect(page.getByTestId('lever-panel')).toContainText(REASON)
  await expect(page.getByTestId('overview-strengths')).toContainText(REASON)
  await expect(page.locator('main')).not.toContainText(WRONG)
})

test('Ohne jede Messung nennt die Anforderungslücke keine ausstehende Einstufung', async ({ page }) => {
  await open(page, '/analyse', (a) => { a.results = [] })
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
  await expect(page.locator('main')).not.toContainText(/Gemessene Achsen ohne Einstufung|Keine Achse deiner Disziplin ist eingeordnet/)
})

test('Analyse: Grund statt «zu wenig gemessen», gemessene Achsen stehen nicht als ungemessen da', async ({ page }) => {
  await open(page, '/analyse')
  const lever = page.getByTestId('lever-panel')
  await expect(lever).toContainText(REASON)
  await expect(lever.getByTestId('lever-unrated')).toContainText('Maxkraft')
  await expect(lever.getByTestId('lever-unmeasured').filter({ hasText: 'Maxkraft' })).toHaveCount(0)
  await expect(page.getByTestId('insights-findings')).toContainText(REASON)
  await expect(page.locator('main')).not.toContainText(WRONG)
})

test('Leistungsprofil und Heute: keine Entwarnung, wenn nichts eingestuft ist', async ({ page }) => {
  await open(page, '/performance?ansicht=vergleich')
  await expect(page.getByTestId('perf-gap')).toContainText(REASON)
  await expect(page.getByTestId('perf-strongest')).toContainText(REASON)
  await page.goto('/')
  const gap = page.getByTestId('today-gap')
  await gap.locator('summary, button').first().click()
  await expect(gap).toContainText(REASON)
  await expect(gap).not.toContainText(WRONG)
})

test('Bericht: Auffälligkeiten fehlen nicht wortlos, ohne Hinweise bleiben sie weg', async ({ page }) => {
  await open(page, '/bericht')
  await expect(page.getByTestId('report-unrated')).toContainText(REASON)
  await page.goto('/bericht?hinweise=aus')
  await expect(page.locator('.report-table').first()).toBeVisible()
  await expect(page.getByTestId('report-unrated')).toHaveCount(0)
})

test('Trainer: Neuzugang ohne Einstufung nennt den Grund', async ({ page }) => {
  await open(page, '/trainer', undefined, true)
  await expect(page.getByTestId('newcomer-row').first()).toContainText(REASON)
})

test('Trainer: Heatmap und Startseite melden nicht «kein Muster», wenn niemand eingestuft ist', async ({ page }) => {
  await open(page, '/trainer/heatmap', undefined, true)
  await expect(page.locator('main')).toContainText(REASON)
  await expect(page.locator('main')).not.toContainText('Kein Muster')
  await page.goto('/')
  await expect(page.getByTestId('today-pattern')).toContainText(REASON)
  await expect(page.getByTestId('today-pattern')).not.toContainText('Kein Muster')
})

for (const [name, over] of [
  ['nur alte Messungen', (a: StoredAthlete) => { a.results = a.results.map((r) => ({ ...r, performedAt: new Date(Date.now() - 700 * 86_400_000).toISOString() })) }],
  ['keine Messungen', (a: StoredAthlete) => { a.results = [] }],
] as const) {
  test(`Trainer, ${name}: ohne aktuelle Einstufung steht nicht «kein Muster»`, async ({ page }) => {
    await open(page, '/trainer/heatmap', over, true)
    await expect(page.getByTestId('heatmap-group').first()).toContainText('Noch nicht ermittelbar')
    await expect(page.locator('main')).not.toContainText('Kein Muster')
    await page.goto('/')
    await expect(page.getByTestId('today-pattern')).toContainText('Noch nicht ermittelbar')
    await expect(page.getByTestId('today-pattern')).not.toContainText('Kein Muster')
  })
}

test('nur eine Achse gemessen: der Hinweis auf zu wenige Achsen bleibt', async ({ page }) => {
  await open(page, '/analyse', (a) => { a.results = a.results.filter((r) => r.testSlug === 'gi_grip_hang') })
  await expect(page.getByTestId('insights-findings')).toContainText(/\S{4,}/)
  await expect(page.getByTestId('insights-findings')).not.toContainText(REASON)
  await page.goto('/bericht')
  await expect(page.locator('.report-table').first()).toBeVisible()
  await expect(page.getByTestId('report-unrated')).toHaveCount(0)
})

test('nur alte Messungen: keine Entwarnung ohne eingestufte Achse', async ({ page }) => {
  const old = (a: StoredAthlete) => { a.results = a.results.map((r) => ({ ...r, performedAt: new Date(Date.now() - 700 * 86_400_000).toISOString() })) }
  await open(page, '/performance?ansicht=vergleich', old)
  await expect(page.getByTestId('perf-gap')).toContainText('Noch nicht ermittelbar')
  await page.goto('/')
  const gap = page.getByTestId('today-gap')
  await gap.locator('summary, button').first().click()
  await expect(gap).toContainText('Noch nicht ermittelbar')
  await expect(gap).not.toContainText(WRONG)
})

test('ohne Messungen steht der bisherige Hinweis, nicht der neue Grund', async ({ page }) => {
  await open(page, '/analyse', (a) => { a.results = [] })
  await expect(page.locator('main')).toContainText(/\S{4,}/)
  await expect(page.locator('main')).toContainText(/mess|Test/i)
  await expect(page.locator('main')).not.toContainText(REASON)
})
