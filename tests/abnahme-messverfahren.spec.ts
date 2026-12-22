import { mkdirSync, readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { changeReport, comparableResults } from '../src/domain/change'
import { baselineComparisons, compareAssessments, testTrend } from '../src/domain/analytics'
import { metricSeries } from '../src/domain/cockpit'
import { eurReadout } from '../src/domain/combinedMetrics'
import { coachProof } from '../src/domain/coachProof'
import { flagsFor } from '../src/domain/flags'
import { projectForm } from '../src/domain/formProjection'
import { compareOnTest } from '../src/domain/groupCompare'
import { groupStats } from '../src/domain/groupStats'
import { personalBests } from '../src/domain/historyQuery'
import { runInsights } from '../src/domain/insightEngine'
import { journey } from '../src/domain/journey'
import { answer } from '../src/domain/askKydon'
import { recentChanges } from '../src/domain/performanceView'
import { personalComparison } from '../src/domain/personalComparison'
import { weekReview } from '../src/domain/weekReview'
import { yearReview } from '../src/domain/yearReview'
import { isPersonalBest, deltaPercent, radarProfile } from '../src/lib/scoring'
import { resultsToCsv } from '../src/lib/export/csv'
import type { StoredAthlete, StoredResult } from '../src/lib/store/localStore'
import { emptyData } from '../src/lib/store/schema'
import { openGuest, readDict } from './helpers'

/**
 * Unabhängige Abnahme A03: Messverfahren getrennt (P10-05, Nachsteuerung Ziffer 2).
 * Massstab ist der Auftragstext: «Keine Vermischung inkompatibler Messverfahren»,
 * «unbekannt ist nicht gleich bekannt», Altbestand unverändert. Fiktive Werte.
 */

const SHOTS = '/tmp/claude-0/s/479909395648/scratchpad/bilder/A03'

const result = (
  id: string,
  testSlug: string,
  date: string,
  score: number,
  method: string | null,
  over: Partial<StoredResult> = {},
): StoredResult =>
  ({
    id,
    testSlug,
    performedAt: `${date}T09:00:00.000Z`,
    values: {},
    metrics: {},
    score,
    protocol: { version: null, method, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', temperatureC: null, equipment: '', timeOfDay: null, trainingStatus: '' },
    bodyWeightKg: 75,
    ageYears: 25,
    sex: 'male',
    assessmentId: null,
    attempts: [],
    attemptSelection: null,
    notes: '',
    photo: null,
    createdAt: `${date}T09:00:00.000Z`,
    ...over,
  }) as unknown as StoredResult

const person = (id: string, results: StoredResult[]) =>
  ({ ...emptyData().athletes[0], id, name: id, results }) as StoredAthlete

/** [Test, altes Verfahren, neues Verfahren, alter Wert, neuer (scheinbar besserer) Wert] */
const PAARE = [
  ['countermovement_jump', 'contact_mat', 'video_app', 38, 45],
  ['countermovement_jump', 'force_plate', 'reach_height', 38, 46],
  ['countermovement_jump', null, 'contact_mat', 30, 44],
  ['sprint_30m', 'light_gate', 'hand_stopwatch', 4.6, 4.2],
  ['sprint_30m', 'hand_stopwatch', 'timing_app', 4.6, 4.2],
  ['sprint_30m', null, 'light_gate', 4.9, 4.2],
  ['vo2max_ergospirometry', 'cycle_ergometer', 'treadmill', 45, 57],
] as const

test.describe('A03 Fachlogik: jede vergleichende Ausgabe', () => {
  for (const [slug, a, b, first, second] of PAARE) {
    test(`${slug}: ${a ?? 'ohne Angabe'} → ${b} wird nirgends verglichen`, () => {
      const ids = ['a1', 'a2', 'a3', 'a4']
      // Vier Messungen im alten Verfahren (Streuung schätzbar), dann eine im neuen.
      const alt = ids.map((id, i) => result(id, slug, `2026-0${i + 1}-10`, first, a, { assessmentId: i === 3 ? 'T1' : null }))
      const neu = result('n', slug, '2026-09-10', second, b, { assessmentId: 'T2' })
      const all = [...alt, neu]
      const asOf = new Date('2026-09-12T12:00:00Z')

      expect(changeReport(all, neu)).toMatchObject({ verdict: 'first', previous: null, otherProtocol: 4 })
      expect(isPersonalBest(all, neu)).toBe(false)
      expect(deltaPercent(all, neu)).toBeNull()
      expect(personalComparison(all, neu)).toBeNull()
      expect(comparableResults(all, slug).map((r) => r.id)).toEqual(['n'])
      expect(personalBests(all)[0]).toMatchObject({ attempts: 1, result: { id: 'n' } })
      expect(journey(all, [], asOf).filter((n) => n.kind === 'personal_best')).toEqual([])
      expect(metricSeries({ kind: 'test', key: slug } as never, [], [], all).map((p) => p.value)).toEqual([second])
      expect(testTrend(all, slug).points).toBe(1)
      expect(baselineComparisons(all)).toEqual([])
      const data = { ...person('p', all), assessments: [] } as never
      expect(compareAssessments(data, 'T1', 'T2')[0]).toMatchObject({ changePercent: null, verdict: null, otherProtocol: true })
      expect(yearReview(all, [], 2026)).toMatchObject({ changes: [], personalBests: 0, biggestGain: null })
      expect(coachProof([person('p', all)], asOf).athletes[0]).toMatchObject({ testsCompared: 0, gains: 0 })
      expect(flagsFor(neu, all).map((f) => f.kind)).not.toContain('personal_best')
      expect(flagsFor(neu, all).map((f) => f.kind)).not.toContain('significant_improvement')
      expect(projectForm(all, slug, '2026-10-30', null, asOf).projected).toBeNull()
      expect(recentChanges(all)[0]?.report.verdict ?? 'first').toBe('first')
      expect(weekReview({ diary: [], results: all, reminders: { remindersEnabled: false, reminderIntervalDays: {} } as never }, asOf)).toBeTruthy()
      const frage = answer('development', { athlete: person('p', all), reminders: {} as never, testSlug: slug }, asOf)
      expect(frage.facts.map((f) => f.key)).toEqual(['count', 'single', 'otherProtocol'])
      const lauf = runInsights({ today: '2026-09-12', results: all, profile: person('p', all).profile, diary: [], workouts: [], axes: [], assessments: [], biometrics: [], can: () => true } as never, [])
      expect(lauf.active.filter((i) => i.ruleId === 'performance_pr' || i.ruleId === 'performance_regression')).toEqual([])
      // Eigenvergleich im Netz: die neue Messung ist nur ihr eigener Massstab → keine Zahl.
      expect(radarProfile(all, 'personal_best', asOf).filter((x) => x.score != null)).toEqual([])

      // Gegenprobe (greift die Prüfung überhaupt?): dasselbe Verfahren wird verglichen.
      const gleich = [...alt, result('g', slug, '2026-09-10', second, a)]
      expect(changeReport(gleich, gleich[4]).previous).not.toBeNull()
      expect(isPersonalBest(gleich, gleich[4])).toBe(true)
      expect(baselineComparisons(gleich)).toHaveLength(1)
      expect(yearReview(gleich, [], 2026).personalBests).toBe(1)
    })
  }

  test('ein Gruppenmedian mischt keine Verfahren', () => {
    const at = (id: string, score: number, m: string | null) => person(id, [result(id, 'sprint_30m', '2026-03-01', score, m)])
    const gruppe = [at('a', 4.5, 'light_gate'), at('b', 4.7, 'light_gate'), at('c', 4.0, 'hand_stopwatch')]
    expect(groupStats(gruppe, 'sprint_30m', '2026-03-01')).toMatchObject({ measured: 2, otherMethod: 1, best: 4.5 })
  })

  test('Athletenvergleich: keine Rangfolge über Verfahren hinweg', () => {
    const at = (id: string, score: number, m: string | null) => person(id, [result(id, 'sprint_30m', '2026-03-01', score, m)])
    const gruppe = [at('gate', 4.5, 'light_gate'), at('hand', 4.1, 'hand_stopwatch'), at('alt', 4.0, null)]
    const c = compareOnTest('sprint_30m', gruppe)!
    const verfahren = new Set(c.entries.map((e) => gruppe.find((a) => a.id === e.athleteId)!.results[0].protocol.method))
    expect(verfahren.size).toBe(1)
  })

  test('CMJ/SJ-Verhältnis nur aus demselben Messverfahren', () => {
    test.fail(true, 'Mangel A03-2: eurReadout teilt eine Kraftplatten- durch eine Reichhöhen-Messung')
    const cmj = result('c', 'countermovement_jump', '2026-03-01', 40, 'reach_height', { metrics: { jumpHeightCm: 40 } })
    const sj = result('s', 'squat_jump', '2026-03-01', 30, 'force_plate', { metrics: { jumpHeightCm: 30 } })
    expect(eurReadout([cmj, sj])).toBeNull()
  })

  test('CSV: die nie bestätigte Vorgabe steht nicht als Lichtschranke in der Datei', () => {
    test.fail(true, 'Mangel A03-5: der Export schreibt protocol.method roh, die App nennt dieselbe Angabe «nicht bestätigt»')
    const alt = result('a', 'illinois_agility', '2026-01-01', 16, 'light_gate')
    alt.protocol.version = '1.0'
    const csv = resultsToCsv(person('p', [alt]) as never, 'de')
    const [kopf, zeile] = csv.split('\r\n')
    expect(zeile.split(',')[kopf.split(',').indexOf('measurement_method')]).not.toBe('light_gate')
  })

  test('Verfahrenstexte stehen in allen 8 Sprachen', () => {
    const langs = ['de', 'en', 'es', 'fr', 'nl', 'da', 'nb', 'sv']
    const keys = ['methodUnstated', 'methodUnknown', 'methodPreset', 'methodChanged', 'methodHint', 'excluded']
    const de = readDict('de')
    for (const lang of langs) {
      const dict = readDict(lang)
      for (const k of keys) expect(dict.protocol?.[k], `${lang} protocol.${k}`).toBeTruthy()
      for (const k of Object.keys(de.protocol.methods)) expect(dict.protocol.methods[k], `${lang} methods.${k}`).toBeTruthy()
      expect(dict.historyHome.otherProtocol ?? dict.historyHome.otherProtocol_other, lang).toBeTruthy()
    }
  })
})

/* --- Oberfläche -------------------------------------------------------- */

const reload = (page: Page) => page.reload({ waitUntil: 'domcontentloaded' })

async function seedSingle(page: Page, results: StoredResult[]) {
  await openGuest(page)
  await page.evaluate((rs) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    store.athletes[0].results = rs
    store.athletes[0].profile.sex = 'male'
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, results)
  await reload(page)
}

async function seedCoach(page: Page, people: [string, StoredResult[]][]) {
  await openGuest(page)
  await page.evaluate((list) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const base = store.athletes[0]
    store.role = 'coach'
    store.athletes = list.map(([name, results], i) => ({
      ...base,
      id: `athlet-${i + 1}`,
      name,
      profile: { ...base.profile, sex: 'male' },
      results,
      audit: [],
      insightState: [],
    }))
    store.activeAthleteId = 'athlet-1'
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, people)
  await reload(page)
}

const GRUPPE: [string, StoredResult[]][] = [
  ['Mara', [result('m', 'sprint_30m', '2026-12-01', 4.5, 'light_gate', { values: { durationSeconds: 4.5 } })]],
  ['Jonas', [result('j', 'sprint_30m', '2026-12-01', 4.1, 'hand_stopwatch', { values: { durationSeconds: 4.1 } })]],
  ['Timo', [result('t', 'sprint_30m', '2026-12-01', 4.7, 'light_gate', { values: { durationSeconds: 4.7 } })]],
]

const GEMISCHT = [
  result('s1', 'sprint_30m', '2026-05-01', 4.6, 'light_gate', { values: { durationSeconds: 4.6 } }),
  result('s2', 'sprint_30m', '2026-07-01', 4.7, null, { values: { durationSeconds: 4.7 } }),
  result('s3', 'sprint_30m', '2026-12-01', 4.2, 'hand_stopwatch', { values: { durationSeconds: 4.2 } }),
]

async function shot(page: Page, name: string) {
  mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true })
}

const noOverflow = async (page: Page, where: string) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), where).toBeLessThanOrEqual(0)

const stored = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes as { results: { id: string; values: Record<string, number>; protocol: { method: string | null } }[] }[])

test.describe('A03 Oberfläche', () => {
  test('Verlauf, Bestwerte und Testdetail: nur das jüngste Verfahren, Rest benannt, Bestand unverändert', async ({ page }) => {
    await seedSingle(page, GEMISCHT)
    const vorher = JSON.stringify((await stored(page))[0].results)
    await page.goto('/verlauf/test/sprint_30m', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('history-protocol')).toContainText('2')
    await page.goto('/verlauf/werte', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('main')).toContainText('Handstoppung')
    await page.goto('/tests/sprint_30m/details', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('main')).toContainText('4,2')
    await page.goto('/ergebnis/s3', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('result-method')).toHaveText('Messmethode: Handstoppung')
    await page.goto('/ergebnis/s2', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('result-method')).toContainText('nicht angegeben')
    expect(JSON.stringify((await stored(page))[0].results)).toBe(vorher)
  })

  test('Einzelbericht nennt an jeder Messung das Verfahren', async ({ page }) => {
    test.fail(true, 'Mangel A03-4: die Ergebnistabelle des Berichts listet Handzeit und Lichtschranke ohne jede Angabe untereinander')
    await seedSingle(page, GEMISCHT)
    await page.goto('/bericht', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('report-group-sprint_30m').first()).toBeVisible()
    await shot(page, 'bericht-gemischt')
    await expect(page.getByRole('main')).toContainText('Lichtschranke', { timeout: 4000 })
  })

  test('Athletenvergleich: die Handzeit steht nicht als Rang 1 über den Lichtschrankenzeiten', async ({ page }) => {
    await seedCoach(page, GRUPPE)
    await page.goto('/trainer/vergleich', { waitUntil: 'domcontentloaded' })
    for (const n of ['Mara', 'Jonas', 'Timo']) await page.getByRole('checkbox', { name: n }).check()
    const zeilen = page.getByRole('main').locator('table').last().locator('tbody tr')
    await expect(zeilen.first()).toBeVisible()
    await shot(page, 'vergleich-gemischt')
    await expect(zeilen.filter({ hasText: '4,1' })).toHaveCount(1)
    await expect(zeilen.filter({ hasText: '4,1' })).not.toHaveText(/^\s*1\s*Jonas/, { timeout: 4000 })
  })

  test('Ergebnis im Trainermodus: Rang und Median nur innerhalb des Verfahrens', async ({ page }) => {
    await seedCoach(page, GRUPPE)
    await page.goto('/ergebnis/m', { waitUntil: 'domcontentloaded' })
    const rang = page.getByRole('main').getByText(/Rang \d+ von \d+/)
    await expect(rang).toBeVisible()
    await shot(page, 'ergebnis-gruppenrang')
    await expect(rang).toHaveText('Rang 1 von 2', { timeout: 4000 })
  })

  test('1RM aus 8 Wiederholungen ist geschätzt und wird nicht als «direkt getestet» gespeichert', async ({ page }) => {
    await seedSingle(page, [
      result('echt', 'back_squat_1rm', '2026-11-01', 130, 'direct_1rm', {
        values: { loadKg: 130, reps: 1 },
        metrics: { one_rm_kg: 130 },
        protocol: { version: '1.0', method: 'direct_1rm', tester: '', deviation: '', abortReason: '', invalidAttempts: [] } as never,
      }),
    ])
    await page.goto('/tests/back_squat_1rm', { waitUntil: 'domcontentloaded' })
    await page.getByRole('spinbutton', { name: 'Gewicht', exact: true }).fill('100')
    await page.getByRole('spinbutton', { name: 'Wiederholungen', exact: true }).fill('8')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await page.waitForURL('**/ergebnis/**')
    await shot(page, '1rm-geschaetzt')
    const saved = (await stored(page))[0].results.find((r) => r.id !== 'echt')!
    expect(saved.values.reps).toBe(8)
    expect(saved.protocol.method).not.toBe('direct_1rm')
  })

  test('Gruppentest ohne Wahl: «nicht angegeben», kein erratenes Verfahren', async ({ page }) => {
    await seedCoach(page, [['Mara', []], ['Jonas', []]])
    await page.goto('/trainer/gruppentest', { waitUntil: 'domcontentloaded' })
    await page.getByLabel('Test', { exact: false }).first().selectOption('sprint_30m')
    await expect(page.getByTestId('method-field').getByLabel('Messmethode')).toHaveValue('')
    await page.getByLabel('Mara', { exact: true }).fill('4.5')
    await page.getByRole('button', { name: /Werte speichern/ }).click()
    await expect.poll(async () => (await stored(page)).flatMap((a) => a.results.map((r) => r.protocol.method))).toEqual([null])
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`320 px, ${theme}, ohne Netz: Verfahrensangabe und Hinweis lesbar, kein Überlauf`, async ({ page, context }) => {
      await page.setViewportSize({ width: 320, height: 700 })
      await seedSingle(page, GEMISCHT)
      await page.evaluate((t) => localStorage.setItem('kydon.theme', t), theme)
      await reload(page)
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
      await reload(page)
      await page.waitForFunction(() => !!navigator.serviceWorker.controller)
      // Die nachgeladenen Bildschirme einmal mit Netz öffnen, dann trennen.
      for (const url of ['/ergebnis/s3', '/verlauf/test/sprint_30m', '/tests/sprint_30m']) await page.goto(url, { waitUntil: 'load' })
      await context.setOffline(true)
      await page.goto('/ergebnis/s3', { waitUntil: 'domcontentloaded' })
      await expect(page.getByTestId('result-method')).toBeVisible()
      await noOverflow(page, 'Ergebnis')
      await shot(page, `ergebnis-320-${theme}`)
      await page.goto('/verlauf/test/sprint_30m', { waitUntil: 'domcontentloaded' })
      await expect(page.getByTestId('history-protocol')).toBeVisible()
      await noOverflow(page, 'Verlauf')
      await shot(page, `verlauf-320-${theme}`)
      await page.goto('/tests/sprint_30m', { waitUntil: 'domcontentloaded' })
      await page.getByTestId('method-field').getByLabel('Messmethode').selectOption('light_gate')
      await expect(page.getByTestId('method-changed')).toBeVisible()
      await noOverflow(page, 'Messen')
      await shot(page, `messen-320-${theme}`)
    })
  }

  test('8 Sprachen: Verfahrenszeile am Ergebnis ohne Schlüsselnamen, 320 px ohne Überlauf', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 })
    await seedSingle(page, GEMISCHT)
    const seen = new Set<string>()
    for (const lang of ['de', 'en', 'es', 'fr', 'nl', 'da', 'nb', 'sv']) {
      await page.evaluate((l) => localStorage.setItem('kydon.locale', l), lang)
      await page.goto('/ergebnis/s3', { waitUntil: 'domcontentloaded' })
      const line = page.getByTestId('result-method')
      await expect(line).toBeVisible()
      await expect(line).not.toContainText('protocol.')
      await noOverflow(page, lang)
      seen.add((await line.textContent())!)
    }
    expect(seen.size).toBeGreaterThanOrEqual(6)
  })

  test('CSV-Download führt je Zeile das Verfahren', async ({ page }) => {
    await seedSingle(page, GEMISCHT)
    await page.goto('/bericht', { waitUntil: 'domcontentloaded' })
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: /CSV/ }).first().click()
    const text = readFileSync(await (await download).path(), 'utf-8')
    const [kopf, ...zeilen] = text.replace(/^\uFEFF/, '').split('\r\n')
    const i = kopf.split(',').indexOf('measurement_method')
    expect(zeilen.map((z) => z.split(',')[i])).toEqual(['light_gate', '', 'hand_stopwatch'])
  })
})

test('Athletenvergleich: anders Gemessene stehen in eigener Rangfolge, Vorgaben trennen ebenso', () => {
  const at = (id: string, slug: string, score: number, m: string | null, values = {}) => person(id, [result(id, slug, '2026-03-01', score, m, { values })])
  const c = compareOnTest('sprint_30m', [at('g1', 'sprint_30m', 4.7, 'light_gate'), at('h1', 'sprint_30m', 4.1, 'hand_stopwatch'), at('g2', 'sprint_30m', 4.5, 'light_gate'), at('u', 'sprint_30m', 4.0, null)])!
  expect(c.method).toBe('light_gate')
  expect(c.entries.map((e) => [e.athleteId, e.rank])).toEqual([['g2', 1], ['g1', 2]])
  expect(c.others.map((g) => [g.method, g.entries.map((e) => e.athleteId)])).toEqual([['hand_stopwatch', ['h1']], [null, ['u']]])
  // Andere Last ist eine andere Aufgabe.
  const last = compareOnTest('farmers_carry', [at('a', 'farmers_carry', 30, null, { loadKg: 32, distanceM: 40 }), at('b', 'farmers_carry', 20, null, { loadKg: 16, distanceM: 40 })])!
  expect(last.entries).toHaveLength(1)
  expect(last.others).toHaveLength(1)
})

test('1RM: gespeicherte Wiederholungen ordnen Altbestand als Schätzung ein, ohne ihn zu ändern', () => {
  for (const slug of ['back_squat_1rm', 'bench_press_1rm', 'overhead_press_1rm', 'clean_1rm', 'weighted_pull_up_1rm']) {
    const alt = result('a', slug, '2026-01-01', 125, 'direct_1rm', { values: { loadKg: 100, addedLoadKg: 100, reps: 8 } })
    const echt = result('b', slug, '2026-02-01', 130, 'direct_1rm', { values: { loadKg: 130, addedLoadKg: 130, reps: 1 } })
    expect(changeReport([alt, echt], echt), slug).toMatchObject({ verdict: 'first', otherProtocol: 1 })
    expect(alt.protocol.method).toBe('direct_1rm')
  }
})
