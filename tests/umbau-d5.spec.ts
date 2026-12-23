import { expect, test, type Page } from '@playwright/test'
import { compareAssessments, performanceBalance, testTrend } from '../src/domain/analytics'
import { answer } from '../src/domain/askKydon'
import { changeReport, comparableResults, MIN_POINTS_FOR_VERDICT, missingForError, typicalErrorPercent } from '../src/domain/change'
import { flagsFor } from '../src/domain/flags'
import { personalBests } from '../src/domain/historyQuery'
import { performanceScore } from '../src/domain/performanceScore'
import { CONDITION_FIELDS, sameProtocol } from '../src/domain/protocolMatch'
import { athleteToday } from '../src/domain/performanceView'
import { assessPerformance } from '../src/domain/performanceAssessment'
import type { RatingContext } from '../src/domain/referenceSelection'
import { yearReview } from '../src/domain/yearReview'
import { getTest, TEST_CATALOG } from '../src/data/testCatalog'
import { REFERENCES } from '../src/data/references'
import { lookupCandidate } from '../src/domain/benchmark'
import { rateResult } from '../src/domain/rating'
import { metricKeysFor, ruleIdOf, selectForResult } from '../src/domain/referenceSelection'
import { resultsToCsv } from '../src/lib/export/csv'
import { isPersonalBest, radarProfile } from '../src/lib/scoring'
import type { StoredResult } from '../src/lib/store/localStore'
import { emptyData } from '../src/lib/store/schema'
import type { AxisBasis, RadarAxis } from '../src/types/domain'
import { resetState } from './helpers'
import { revisedVersionOf } from '../src/domain/protocolRevision'
import { VO2_POPULATION, withReference } from './referenceFixture'

/** Umbau D5/D6: gemeinsame Vergleichsgrundlage, gleiches Protokoll, Referenzstand, persönlicher Vergleich. Fiktive Daten. */

const result = (id: string, testSlug: string, date: string, score: number, over: Partial<StoredResult> = {}): StoredResult =>
  ({
    id, testSlug, performedAt: `${date}T09:00:00.000Z`, values: {}, metrics: {}, score,
    protocol: { version: revisedVersionOf(testSlug), invalidAttempts: [] },
    bodyWeightKg: 75, ageYears: 25, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null,
    createdAt: `${date}T09:00:00.000Z`, ...over,
  }) as StoredResult
const asOf = new Date('2026-06-01T00:00:00Z')
const ctx = (disciplineIds: string[]): RatingContext => ({ sex: 'male', birthDate: null, disciplineIds })
const axis = (results: StoredResult[], context: RatingContext, id: string) =>
  radarProfile(results, 'population', asOf, null, context).find((a) => a.axisId === id)!

test.describe('Gemeinsame Grundlage', () => {
  const karate = result('k', 'sprint_10m', '2026-05-01', 1.8, { metrics: { durationSeconds: 1.8 } })
  const mma = result('m', 'countermovement_jump', '2026-04-01', 45, { metrics: { jumpHeightCm: 45 } })

  // Zwei erfundene Gruppen auf derselben Achse.
  const twoGroups = (run: () => void) =>
    withReference({ testSlug: 'sprint_10m', metricKey: 'durationSeconds', method: 'mean_sd', mean: 1.8, sd: 0.1, disciplineIds: ['karate'], cohortLabel: { de: 'Gruppe A (erfunden)', en: 'A' } }, () =>
      withReference({ testSlug: 'countermovement_jump', metricKey: 'jumpHeightCm', method: 'mean_sd', mean: 40, sd: 5, disciplineIds: ['mma'], cohortLabel: { de: 'Gruppe B (erfunden)', en: 'B' } }, run))

  test('eine Achse mittelt nicht über zwei Gruppen; der andere Test bleibt gezählt', () => twoGroups(() => {
    const both = ctx(['karate', 'mma'])
    const alone = axis([karate], both, 'power')
    const other = axis([mma], both, 'power')
    expect(alone.basis!.key).not.toBe(other.basis!.key)
    const mixed = axis([karate, mma], both, 'power')
    expect(mixed.score).toBe(alone.score)
    expect(mixed.basis).toEqual(alone.basis)
    expect(mixed.testCount).toBe(2)
    expect(mixed.otherBasisTests).toBe(1)
    // Die Reihenfolge im Bestand entscheidet nicht.
    expect(axis([mma, karate], both, 'power')).toEqual(mixed)
  }))

  const basis = (key: string, evidence: AxisBasis['evidence'] = 'published'): AxisBasis => ({ key, cohort: 'athlete', label: { de: key, en: key }, evidence }) as AxisBasis
  const rated = (axisId: string, score: number, b: AxisBasis): RadarAxis =>
    ({ axisId, dimension: null, score, testCount: 1, latestPerformedAt: '2026-05-01', hasData: true, basis: b, otherBasisTests: 0 })

  test('kein Gesamtwert über verschiedene Gruppen oder Belegarten', () => {
    const [a, b] = [basis('A'), basis('B')]
    const mixed = performanceScore([rated('endurance', 90, a), rated('power', 20, b), rated('max_strength', 50, a)])
    expect(mixed).toMatchObject({ value: null, ratedAxes: 2, otherBasisAxes: 1, basisCount: 2 })
    const same = performanceScore([rated('endurance', 90, a), rated('power', 20, b), rated('max_strength', 50, a), rated('strength_endurance', 40, a)])
    expect(same).toMatchObject({ value: 60, provisional: true })
    const estimated = basis('A', 'model')
    expect(performanceScore([rated('endurance', 90, estimated), rated('max_strength', 50, estimated), rated('power', 40, estimated)]).provisional).toBe(true)
  })

  test('stärkste und schwächste Achse stammen aus derselben Gruppe', () => {
    const [a, b] = [basis('A'), basis('B')]
    const balance = performanceBalance([rated('endurance', 60, a), rated('power', 1, b), rated('max_strength', 40, a)])
    expect(JSON.stringify(balance)).toContain('max_strength')
    expect(JSON.stringify([balance.strongest, balance.weakest])).not.toContain('power')
  })
})

test.describe('Verlauf nur bei gleichem Protokoll', () => {
  const method = (m: string | null, version = 'v1.0') => ({ protocol: { version, method: m, tester: null, deviation: null, abortReason: null, invalidAttempts: 0 } }) as unknown as Partial<StoredResult>
  const sprint = (id: string, date: string, score: number, m: string | null) => result(id, 'sprint_10m', date, score, { ...method(m), values: { durationSeconds: score } })
  // Fünfmal von Hand gestoppt, dann Lichtschranke: der Sprung ist kein Rückschritt.
  const series = [
    sprint('h1', '2026-01-01', 1.7, 'hand'), sprint('h2', '2026-01-15', 1.72, 'hand'), sprint('h3', '2026-02-01', 1.69, 'hand'),
    sprint('h4', '2026-02-15', 1.71, 'hand'), sprint('h5', '2026-03-01', 1.7, 'hand'), sprint('g1', '2026-04-01', 1.95, 'gates'),
  ]

  test('andere Methode: erste Messung unter diesen Bedingungen, kein Urteil, kein Rekord', () => {
    const last = series[5]
    expect(changeReport(series, last)).toMatchObject({ verdict: 'first', otherProtocol: 5, points: 1, typicalErrorPercent: null, previous: null })
    expect(changeReport(series, last).sincePrevious).toBeNull()
    expect(comparableResults(series, 'sprint_10m').map((r) => r.id)).toEqual(['g1'])
    expect(typicalErrorPercent(series, 'sprint_10m')).toBeNull()
    expect(missingForError(series, 'sprint_10m')).toBe(MIN_POINTS_FOR_VERDICT - 1)
    expect(testTrend(series, 'sprint_10m').points).toBe(1)
    const better = { ...last, score: 1.5 }
    expect(isPersonalBest([...series.slice(0, 5), better], better)).toBe(false)
    expect(flagsFor(last, series).map((f) => f.kind)).not.toContain('significant_regression')
    // Die Handzeiten untereinander bleiben unverändert auswertbar.
    expect(changeReport(series, series[4])).toMatchObject({ verdict: 'within_noise', points: 5, otherProtocol: 0 })
    expect(personalBests(series)[0]).toMatchObject({ attempts: 1, result: { id: 'g1' } })
    expect(axisPb(series)).toBeNull()
  })
  const axisPb = (list: StoredResult[]) => radarProfile(list, 'personal_best', asOf).find((a) => a.axisId === 'power')!.score

  test('unbekanntes Protokoll ist nicht das heutige; Last, Abweichung und Zählweise zählen', () => {
    const carry = (id: string, loadKg: number | null, over: Partial<StoredResult> = {}) =>
      result(id, 'farmers_carry', '2026-05-01', 60, { ...method(null), values: { distanceM: 40, ...(loadKg == null ? {} : { loadKg }) }, ...over })
    expect(sameProtocol(carry('a', 40), carry('b', 40))).toBe(true)
    expect(sameProtocol(carry('a', 40), carry('b', 32))).toBe(false)
    expect(sameProtocol(carry('a', 40), carry('b', null))).toBe(false)
    expect(sameProtocol(carry('a', 40), carry('b', 40, { protocol: undefined }))).toBe(false)
    expect(sameProtocol(carry('a', 40), carry('b', 40, { attemptSelection: 'mean' }))).toBe(false)
    expect(sameProtocol(carry('a', 40, { attemptSelection: 'best' }), carry('b', 40))).toBe(true)
    const deviating = carry('b', 40)
    expect(sameProtocol(carry('a', 40), { ...deviating, protocol: { ...deviating.protocol!, deviation: 'Handschuhe' } })).toBe(false)
  })

  test('die Vorgabefelder gibt es an den Tests wirklich', () => {
    for (const [slug, keys] of Object.entries(CONDITION_FIELDS)) {
      const fields = getTest(slug)?.fields.map((f) => f.key) ?? []
      for (const key of keys) expect(fields, `${slug}.${key}`).toContain(key)
    }
  })

  test('Terminvergleich, Jahresrückblick und Fragen nennen die andere Messung, statt sie zu verrechnen', () => {
    const [a, b] = [{ ...series[4], assessmentId: 'x' }, { ...series[5], assessmentId: 'y' }]
    const data = { results: [...series.slice(0, 4), a, b] } as Parameters<typeof compareAssessments>[0]
    expect(compareAssessments(data, 'x', 'y')[0]).toMatchObject({ otherProtocol: true, otherDevice: false, judged: null })
    expect(yearReview(series, [], 2026).changes).toEqual([])
    const facts = answer('whyUnchanged', { athlete: { results: series }, testSlug: 'sprint_10m' } as unknown as Parameters<typeof answer>[1]).facts
    // «Erst eine Messung» stimmte neben fünf weiteren nicht; die vergleichbare wird als solche genannt.
    expect(facts.map((f) => f.key)).toEqual(['singleComparable', 'otherProtocol'])
    expect(facts[1].params).toEqual({ n: 5 })
  })

  test('von einer Vormessung mit Wert 0 aus gibt es keine Prozentangabe, aber eine Vormessung', () => {
    const list = [result('n', 'pull_up_max_reps', '2026-01-01', 0), result('p', 'pull_up_max_reps', '2026-02-01', 3)]
    expect(changeReport(list, list[1])).toMatchObject({ verdict: 'unknown_error', changePercent: null, difference: 3, previous: { id: 'n' } })
  })
})

test.describe('Persönlicher Vergleich ohne Norm', () => {
  const protocol = { version: 'v1.0', method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] }
  const context = { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }
  const hold = (id: string, date: string, seconds: number, over: Partial<StoredResult> = {}) =>
    result(id, 'plank_hold', date, seconds, { values: { durationSeconds: seconds }, metrics: { durationSeconds: seconds }, protocol, context, photo: null, ...over } as Partial<StoredResult>)
  const list = [hold('p1', '2026-09-01', 100), hold('p2', '2026-10-01', 125), hold('p3', '2026-11-01', 110)]

  test('Ausgangswert, Bestwert und Urteil; andere Bedingungen bleiben draussen', () => {
    const compare = (rs: StoredResult[], r: StoredResult, key: string) => assessPerformance(rs, r).comparisons.find((c) => c.key === key)!
    expect(assessPerformance(list, list[2])).toMatchObject({ count: 3, otherProtocol: 0, best: { isBest: false, value: 125 } })
    expect(compare(list, list[2], 'baseline')).toMatchObject({ base: { value: 100, count: 1 }, difference: 10, changePercent: 10, verdict: 'unknown_error' })
    expect(compare(list, list[2], 'best')).toMatchObject({ base: { value: 125 }, difference: -15, changePercent: -12, verdict: null })
    expect(assessPerformance(list, list[0])).toMatchObject({ stage: 'first', observed: null, best: null })
    const other = hold('x', '2026-11-15', 300, { protocol: { ...protocol, deviation: 'mit Weste' } } as unknown as Partial<StoredResult>)
    expect(assessPerformance([hold('y', '2026-08-15', 300, { protocol: other.protocol }), ...list], list[2])).toMatchObject({ count: 3, otherProtocol: 1, best: { value: 125 } })
    // Kleiner ist besser: das Vorzeichen dreht sich.
    const runs = [result('a', 'sprint_10m', '2026-01-01', 2), result('b', 'sprint_10m', '2026-02-01', 1.6), result('c', 'sprint_10m', '2026-03-01', 1.8)]
    expect(compare(runs, runs[2], 'baseline').changePercent).toBe(10)
    expect(compare(runs, runs[2], 'best')).toMatchObject({ base: { value: 1.6 }, changePercent: -12.5 })
    // Erste Messung null: kein erfundener Prozentwert.
    const zero = [result('n', 'pull_up_max_reps', '2026-01-01', 0), result('m', 'pull_up_max_reps', '2026-02-01', 3)]
    expect(assessPerformance(zero, zero[1])).toMatchObject({ best: { isBest: true }, observed: { difference: 3, changePercent: null } })
  })

  test('Leistungsprofil: ohne Referenz steht die eigene Bestleistung an der Achse', () => {
    const profile = { ...emptyData().athletes[0].profile, sex: 'male' as const }
    const view = athleteToday({ profile, results: list, workouts: [] }, new Date('2026-12-01T00:00:00Z'))
    const row = view.dimensions.find((d) => d.personal != null)!
    expect(row).toMatchObject({ status: 'noReference', score: null, basis: null, personal: 88 })
    expect(view.strongest).toBeNull()
  })

  test('Bildschirme: Ergebnis, Testseite und Leistungsprofil tragen den Vergleich ohne Norm, 320 px ohne Überlauf', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 })
    const other = hold('p0', '2026-08-01', 300, { protocol: { ...protocol, deviation: 'mit Weste' } } as unknown as Partial<StoredResult>)
    await seed(page, [other, ...list])
    const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)

    await page.goto('/ergebnis/p3', { waitUntil: 'domcontentloaded' })
    const own = page.getByTestId('development')
    await expect(own).toHaveAttribute('data-stage', 'early')
    await expect(own.getByTestId('development-best')).toContainText('2:05')
    await expect(own.getByTestId('development-comparison')).toHaveAttribute('data-verdict', 'unknown_error')
    expect(await own.innerText()).not.toMatch(/development\.|result\./)
    await fits()

    await page.goto('/ergebnis/p1', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('development-baseline')).toBeVisible()

    await page.goto('/tests/plank_hold/details', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('development')).toBeVisible()
    await expect(page.getByTestId('history-protocol')).toContainText('1')
    await fits()

    await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('history-protocol')).toContainText('1')

    await page.goto('/performance', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('perf-dimensions')).toContainText('88,0 % deiner Bestleistung')
    await page.getByRole('radio', { name: 'Bestleistung' }).click()
    await expect(page.getByRole('radio', { name: 'Bestleistung' })).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByTestId('performance-screen')).toContainText('gegen persönliche Bestleistung')
    await fits()
  })
})

async function seed(page: Page, results: StoredResult[], change: (store: ReturnType<typeof emptyData>) => void = () => {}) {
  await resetState(page)
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '1998-01-01' })
  data.athletes[0].results = results
  change(data)
  await page.evaluate((store) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.mode', 'guest')
  }, data)
}

test.describe('Abnahme M1 und M13', () => {
  const empty = { protocol: { version: 'v1.0', method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] }, context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, photo: null }
  const cooper = (over: Partial<StoredResult> = {}) =>
    result('c', 'cooper_12min', '2026-11-01', 2800, { values: { distanceM: 2800 }, metrics: { distanceM: 2800, vo2max_ml_kg_min: 51.3 }, ageYears: 28, ...empty, ...over } as unknown as Partial<StoredResult>)

  // Die Lage aus der Abnahme: ein Band der eigenen Sportart neben einer Bevölkerung mit Streuung.
  // Die Quellen selbst sind inzwischen zurückgezogen, die Einträge hier sind erfunden.
  const abnahme = <T,>(run: () => T): T =>
    withReference({ testSlug: '*', metricKey: 'vo2max_ml_kg_min', method: 'bands', disciplineIds: ['judo'], ageMax: 120, cohortLabel: { de: 'Judo-Band (erfunden)', en: 'Judo band' }, bands: [{ upTo: 45, label: { de: 'unten', en: 'low' } }, { upTo: 55, label: { de: 'mitte', en: 'mid' } }, { upTo: null, label: { de: 'oben', en: 'high' } }] }, () => withReference(VO2_POPULATION, run))

  test('M1: Einordnung, CSV und Radar nennen für jeden Test dieselbe Gruppe wie das Ergebnis', () => abnahme(() => {
    const sports = [null, ...new Set(REFERENCES.flatMap((e) => e.disciplineIds ?? []))]
    let bands = 0
    for (const definition of TEST_CATALOG) for (const sex of ['male', 'female'] as const) for (const ageYears of [15, 19, 28, 55]) for (const sport of sports) {
      const r = result('r', definition.slug, '2026-05-01', 40, { metrics: Object.fromEntries(metricKeysFor(definition).map((k) => [k, 40])), sex, ageYears })
      const context: RatingContext = { sex, birthDate: null, disciplineIds: sport ? [sport] : [] }
      const rating = rateResult(r, context)
      const label = `${definition.slug} ${sex} ${ageYears} ${sport}`
      const row = lookupCandidate(r, context)
      if (rating.basis !== 'none') expect(row?.ruleId, label).toBe(ruleIdOf(rating.comparison!.entry))
      else expect(row, label).toBeNull()
      if (rating.basis === 'band') bands++
      for (const key of Object.values(definition.dimensionMetrics) as string[]) {
        // Die Achse fragt nach IHRER Kennzahl; ist es die des Ergebnisses, gilt dieselbe Regel.
        const onAxis = selectForResult(r, context, [key])
        if (onAxis.percentile) expect(onAxis.percentile, label).toBe(onAxis.primary)
        if (rating.basis !== 'none' && key === rating.metricKey) expect(onAxis.primary!.ruleId, label).toBe(ruleIdOf(rating.comparison!.entry))
      }
    }
    expect(bands).toBeGreaterThan(0)
  }))

  test('M1: Judo, Cooper — kein Ersatzperzentil gegen die Bevölkerung in Radar und CSV', () => abnahme(() => {
    const store = emptyData()
    Object.assign(store.athletes[0].profile, { sex: 'male', birthDate: '1998-01-01', disciplineId: 'judo' })
    store.athletes[0].results = [cooper()]
    const csv = resultsToCsv(store.athletes[0] as unknown as Parameters<typeof resultsToCsv>[0], 'de')
    expect(csv).toContain('Judo-Band (erfunden)')
    expect(csv).toContain(',band,')
    expect(csv).not.toContain('Bevölkerung')
    expect(radarProfile([cooper()], 'population', new Date('2026-12-01'), 'judo', ctx(['judo'])).every((a) => a.score == null)).toBe(true)
    // Ohne Judo führt die Bevölkerung — auf allen Wegen.
    expect(radarProfile([cooper()], 'population', new Date('2026-12-01'), null, ctx([])).find((a) => a.axisId === 'endurance')!.basis!.label.de).toBe(VO2_POPULATION.cohortLabel.de)
  }))

  // Bis zur Mindestgrösse stand hier der SJFT; seine Gruppen belegen zu wenige Personen und vergleichen nicht mehr.
  test('M1: Griffkraft — Ergebnis und Bericht nennen dieselbe Regel und Gruppe', async ({ page }) => {
    const griff = result('s', 'grip_strength', '2026-11-01', 45, {
      values: { gripKg: 45, gripLeftKg: 44, posture: 1 }, metrics: { gripKg: 45, grip_mean_kg: 44.5 }, ageYears: 28, ...empty,
      protocol: { ...empty.protocol, version: revisedVersionOf('grip_strength') },
    } as unknown as Partial<StoredResult>)
    const erste = selectForResult(griff, ctx([])).all[0]
    expect(erste).toBeTruthy()
    const group = erste.comparison.entry.cohortLabel.de
    await seed(page, [griff])
    await page.goto('/ergebnis/s', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('result-comparison')).toContainText(group)
    await expect(page.getByTestId('result-comparison')).toHaveAttribute('data-rule', erste.ruleId)
    await page.goto('/bericht', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('report-group-grip_strength')).toContainText(group)
    await expect(page.getByTestId('report-group-grip_strength').locator('..')).toHaveAttribute('data-rule', erste.ruleId)
  })

  test('M13: das Eigenprofil des Trainers zählt im Gruppenrang nicht mit', async ({ page }) => {
    const prepare = (activeId: string) => (data: ReturnType<typeof emptyData>) => {
      const own = data.athletes[0]
      expect(own.isSelf).toBe(true)
      own.results = [cooper({ id: 'own', score: 3200 })]
      const person = (id: string, score: number) => ({ ...own, id, name: id, isSelf: false, results: [cooper({ id: `r-${id}`, score })] })
      data.athletes = [own, person('kim', 3000), person('lou', 2700)]
      Object.assign(data, { role: 'coach', activeAthleteId: activeId === 'own' ? own.id : activeId })
    }
    await seed(page, [], prepare('kim'))
    await page.goto('/ergebnis/r-kim', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('Rang 1 von 2')).toBeVisible()
    await seed(page, [], prepare('own'))
    await page.goto('/ergebnis/own', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('result-actions')).toBeVisible()
    await expect(page.getByText(/Rang \d von/)).toHaveCount(0)
  })
})
