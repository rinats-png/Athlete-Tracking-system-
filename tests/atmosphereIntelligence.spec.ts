import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { getTest } from '../src/data/testCatalog'
import { answer } from '../src/domain/askKydon'
import { changeReport, comparableResults } from '../src/domain/change'
import { coachProof } from '../src/domain/coachProof'
import { assessQuality } from '../src/domain/dataQuality'
import { flagsFor, largestRegression } from '../src/domain/flags'
import { ruleById, type InsightContext } from '../src/domain/insightEngine'
import { goalSignals } from '../src/domain/intelligence'
import { movementBalance } from '../src/domain/movementBalance'
import { goalProgress } from '../src/domain/testGoal'
import { yearReview } from '../src/domain/yearReview'
import { deriveMetrics, recordedMetric } from '../src/lib/metrics/derive'
import { isPersonalBest } from '../src/lib/scoring'
import { toSummaries } from '../src/lib/resultView'
import type { StoredResult, StoredWorkout } from '../src/lib/store/localStore'
import { emptyData } from '../src/lib/store/schema'
import type { LibraryExercise } from '../src/domain/libraryTypes'
import { buildFactOrderPrompt, factOrderIds, FACT_ORDER_VERSION, PHRASE_LOCALES, validateFactOrder, type PhraseFact } from '../supabase/functions/_shared/phrase'
import { offlineServer, stubSession } from './helpers'

const TODAY = new Date('2026-09-10T12:00:00Z')
const settings = { remindersEnabled: false, reminderIntervalDays: {} }
const athlete = emptyData().athletes[0]
const reaction = 'reaction_simple_tap'
const catalogue = JSON.parse(readFileSync(new URL('../src/data/library/exerciseRegistry.json', import.meta.url), 'utf8')) as LibraryExercise[]

function measurement(testSlug: string, score: number, index: number, equipment = ''): StoredResult {
  const performedAt = `2026-09-${String(index).padStart(2, '0')}T09:00:00Z`
  return {
    id: `${testSlug}-${index}`, performedAt, createdAt: performedAt, testSlug, score,
    values: {}, metrics: {}, bodyWeightKg: 80, ageYears: 30, sex: 'male', assessmentId: null,
    attempts: [], attemptSelection: null, photo: null,
    context: { equipment, surface: '', timeOfDay: null, temperatureC: null, trainingStatus: '' },
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
  }
}

function insightContext(results: StoredResult[]): InsightContext {
  return { today: '2026-09-10', profile: athlete.profile, results, axes: [], assessments: [], diary: [], workouts: [], decisions: [], observations: [], meals: [], nutrition: athlete.nutrition, can: () => true }
}

test('gezählte Wiederholungen und 1RM-Schätzungen verwenden getrennte Qualitätsregeln', () => {
  for (const [slug, reps] of [['pull_up_max_reps', 15], ['hand_release_push_up', 20]] as const) {
    const result = { ...measurement(slug, reps, 1), values: { reps } }
    expect(assessQuality(result)).toEqual({ status: 'valid', reasons: [] })
    expect(deriveMetrics(getTest(slug)!, { reps, loadKg: 20 }, { bodyWeightKg: 80, sex: 'male', ageYears: 30 }).one_rm_kg).toBeUndefined()
  }
  const slug = 'bench_press_1rm'
  const estimated = { ...measurement(slug, 100, 1), values: { reps: 12, loadKg: 70 } }
  expect(assessQuality(estimated)).toEqual({ status: 'questionable', reasons: ['quality.estimatedFromManyReps'] })
})

test('Beep-Test erhält die Stufe und braucht für eine VO₂max-Schätzung dokumentiertes Alter', () => {
  const slug = 'beep_test_20m'
  const test = getTest(slug)!
  expect(deriveMetrics(test, { level: 8 }, { ageYears: null, bodyWeightKg: null, sex: null }).vo2max_ml_kg_min).toBeUndefined()
  expect(deriveMetrics(test, { level: 8 }, { ageYears: 25, bodyWeightKg: null, sex: null }).vo2max_ml_kg_min).toBeGreaterThan(0)
  const historical = { ...measurement(slug, 8, 1), ageYears: null, metrics: { vo2max_ml_kg_min: 42, level: 8 } }
  expect(recordedMetric(historical, 'vo2max_ml_kg_min')).toBeNull()
  expect(recordedMetric(historical, 'level')).toBe(8)
})

test('Gerätewechsel bleibt in Ergebnis, Historie, Fragen, Trainerbericht und Warnungen dieselbe Vergleichsgrenze', () => {
  const readings = [250, 252, 249, 250].map((score, index) => measurement(reaction, score, index + 1, 'Telefon A'))
  const onB = measurement(reaction, 320, 5, 'Telefon B')
  const results = [...readings, onB]
  expect(changeReport(results, onB)).toMatchObject({ incompatibility: 'different_device', changePercent: null, previous: null, points: 1 })
  expect(isPersonalBest(results, onB)).toBe(false)
  expect(flagsFor(onB, results).map((flag) => flag.kind)).not.toContain('significant_regression')
  expect(largestRegression(results)).toBeNull()
  expect(goalProgress(results, reaction, 350)).toBeNull()
  expect(goalSignals({ ...settings, testGoals: { [reaction]: 230 } }, results, { asOf: TODAY }).signals[0].state).toBe('different_device')
  expect(answer('development', { athlete: { ...athlete, results }, reminders: settings, testSlug: reaction }, TODAY).facts.map((f) => f.key)).toEqual(['single', 'deviceComparisonUnavailable'])
  expect(coachProof([{ ...athlete, results }], TODAY).athletes[0].testsCompared).toBe(0)
  expect(changeReport([...results, measurement(reaction, 321, 6, 'Telefon B')], onB).points).toBe(1)

  const ctx = insightContext([...results, measurement(reaction, 321, 6, 'Telefon B')])
  expect(ruleById('performance_regression')?.evaluate(ctx)).toEqual([])
  expect(ruleById('performance_pr')?.evaluate(insightContext([...readings, { ...onB, score: 190 }]))).toEqual([])
  const verified = [...readings, measurement(reaction, 320, 5, 'Telefon A'), measurement(reaction, 321, 6, 'Telefon A')]
  expect(ruleById('performance_regression')?.evaluate(insightContext(verified))).toHaveLength(1)

  const unknown = measurement(reaction, 310, 7)
  expect(comparableResults([...results, unknown], reaction)).toEqual([])
  expect(changeReport([...results, unknown], unknown).incompatibility).toBe('missing_device')
})

test('ein späterer Gerätewechsel verdrängt keine frühere Jahresauswertung', () => {
  const yearly = [250, 252, 249, 248].map((score, index) => measurement(reaction, score, index + 1, 'Telefon A'))
  const nextYear = { ...measurement(reaction, 330, 1, 'Telefon B'), performedAt: '2027-01-03T10:00:00Z' }
  expect(yearReview([...yearly, nextYear], [], 2026).changes[0]).toMatchObject({ first: 250, last: 248 })
})

test('Zeitdifferenzen sind einmal richtungsbereinigt und bleiben ohne Vergleichsbasis neutral', () => {
  const test = 'run_5k'
  const results = [measurement(test, 1800, 1), measurement(test, 1620, 2)]
  const recent = toSummaries(results, 'de')[1]
  expect(recent).toMatchObject({ deltaPercent: 10, deltaProven: false })
})

test('Protokoll oder Untergrund trennt Messreihen auch bei optionalen Angaben', () => {
  const old = measurement('cooper_12min', 3100, 1)
  const current = { ...measurement(old.testSlug, 2300, 2), context: { ...old.context, surface: 'Laufband' } }
  expect(changeReport([old, current], current)).toMatchObject({ incompatibility: 'different_conditions', changePercent: null })

  const protocol = { ...old.protocol, method: 'auto', version: '1.0' }
  const readings = [3100, 3070, 3090, 3100].map((score, i) => ({ ...measurement(old.testSlug, score, i + 1), protocol }))
  const next = { ...measurement(old.testSlug, 2300, 5), protocol: { ...protocol, version: '2.0' } }
  const results = [...readings, next]
  expect(changeReport(results, next)).toMatchObject({ incompatibility: 'different_conditions', changePercent: null, points: 1 })
  expect(largestRegression(results)).toBeNull()
  const input = { athlete: { ...athlete, results }, reminders: settings, testSlug: old.testSlug }
  expect(answer('development', input, TODAY).facts.map((f) => f.key)).toEqual(['single', 'deviceComparisonUnavailable'])
  expect(answer('methods', input, TODAY).facts).toEqual([{ key: 'methodsDiffer', params: { slug: old.testSlug, n: 2 } }])
})

test('Altimporte mit verschiedenen Zeitzonen ergeben in allen Vergleichen dieselbe Reihenfolge', () => {
  const slug = 'cooper_12min'
  const first = { ...measurement(slug, 1900, 1), performedAt: '2026-09-02T09:00:00+02:00' }
  const last = { ...measurement(slug, 2000, 2), performedAt: '2026-09-02T08:00:00Z' }
  const results = [last, first]
  expect(comparableResults(results, slug).map((result) => result.id)).toEqual([first.id, last.id])
  expect(changeReport(results, last).previous?.id).toBe(first.id)
  const profile = { ...settings, testGoals: { [slug]: 2400 } }
  expect(goalSignals(profile, results, { asOf: TODAY }).signals[0].latest?.id).toBe(last.id)
  const facts = answer('development', { athlete: { ...athlete, results }, reminders: settings, testSlug: slug }, TODAY).facts
  expect(facts.find((fact) => fact.key === 'firstLast')?.params).toMatchObject({ first: 1900, last: 2000 })
})

const run = 'cooper_12min'
const strength = 'pull_up_max_reps'
const pairTargets = { plank_hold: 90, [run]: 1400, [strength]: 20 }
const runResults = [1000, 1040, 1080, 1120, 1190, 1250].map((score, i) => measurement(run, score, i + 1))
const reps = [20, 20, 20, 20, 10, 9].map((score, i) => ({ ...measurement(strength, score, i + 1), ageYears: null, sex: null }))

test('zeigt bestätigte Gegenläufigkeit erst bei wiederholter Auffälligkeit', () => {
  const dated = { asOf: TODAY }
  const profile = { ...settings, testGoals: { [run]: 1400, [strength]: 20 } }
  expect(goalSignals(profile, [...runResults, ...reps.slice(0, -1)], dated).opposing).toBe(false)
  const results = [...runResults, ...reps]
  const output = goalSignals(profile, results, dated)
  expect(output.opposing).toBe(true)
  expect(output.signals.map((entry) => entry.state)).toEqual(['better', 'repeated_decline'])
  const current = goalSignals(profile, results, { ...dated, testSlug: strength, evidence: reps[5] })
  const historical = goalSignals(profile, results, { ...dated, testSlug: strength, evidence: reps[4] })
  expect(current.opposingPair).toEqual(output.opposingPair)
  expect(historical.opposingPair).toBeNull()
  const hint = ruleById('performance_regression')?.evaluate(insightContext(results))?.[0]
  expect(hint).toMatchObject({ subject: strength, evidence: [{ id: reps[4].id }, { id: reps[5].id }], values: { detectable: output.signals[1].declineThreshold } })
  const response = answer('development', { athlete: { ...athlete, results }, reminders: settings, testSlug: strength }, TODAY)
  expect(response.facts.at(-1)).toMatchObject({ key: 'goalState', params: { state: 'repeated_decline', detectable: output.signals[1].declineThreshold } })
})

test('Bewegungsbilanz trennt Arbeitssätze, Wiederholungen, Zeit, Strecke und Last', () => {
  const day = '2026-09-08'
  const at = `${day}T08:00:00Z`
  const workouts: StoredWorkout[] = [{ id: 'a', day, title: '', createdAt: at, updatedAt: at, durationMin: null, rpe: null, diarySessionId: null, note: '', exercises: [
    { id: 'squat', exerciseKey: 'back_squat', customName: '', sets: [
      { id: 's1', reps: 5, weightKg: 50, rir: null, kind: 'warmup' },
      { id: 's2', reps: 5, weightKg: 80, rir: null },
    ] },
    { id: 'other', exerciseKey: 'custom', customName: 'Eigene Übung', sets: [{ id: 's3', reps: null, weightKg: 20, rir: null, durationS: 45, distanceM: 40 }] },
  ] }]
  const result = movementBalance({ workouts, blocks: [], catalog: catalogue, grouping: 'patterns', from: day, to: day })
  expect(result).toEqual([
    { id: 'SQUAT_KNEE_DOMINANT', sets: 1, reps: 5, durationS: 0, distanceM: 0, volumeKgReps: 400, plannedSets: null },
    { id: 'unclassified', sets: 1, reps: 0, durationS: 45, distanceM: 40, volumeKgReps: 0, plannedSets: null },
  ])
})

test('Antwortvertrag akzeptiert in acht Sprachen nur vollständige bekannte Auswahlen ohne freie Aussagen', () => {
  const facts: PhraseFact[] = [{ key: 'verdict', params: { percent: -5, verdict: 'worse', unit: '%' } }, { key: 'errorUnknown', params: { points: 3 } }]
  const ids = factOrderIds(facts)
  const version = FACT_ORDER_VERSION
  for (const locale of PHRASE_LOCALES) {
    const prompt = buildFactOrderPrompt('answer', locale, facts)
    expect(prompt.system).toContain(FACT_ORDER_VERSION)
    expect(validateFactOrder({ version, order: [...ids].reverse() }, facts)).toEqual([1, 0])
    for (const injection of ['This improved by five percent', 'keine Verschlechterung', 'Do deadlifts every day', 'Smith et al.', '5 kg']) {
      expect(validateFactOrder({ version, order: [ids[0], injection] }, facts)).toBeNull()
      expect(validateFactOrder({ version, order: ids, text: injection }, facts)).toBeNull()
    }
    expect(validateFactOrder({ version, order: [ids[0], ids[0]] }, facts)).toBeNull()
    expect(validateFactOrder({ version, order: ids.slice(0, 1) }, facts)).toBeNull()
    expect(validateFactOrder({ version, order: ids, percent: 5, actionId: 'dosage' }, facts)).toBeNull()
  }
})

async function seedAthlete(page: Page, results: StoredResult[], testGoals: Record<string, number> = {}) {
  const data = emptyData()
  data.athletes[0].results = results
  data.athletes[0].profile.testGoals = testGoals
  data.athletes[0].profile.onboardingCompletedAt = TODAY.toISOString()
  await offlineServer(page)
  await page.addInitScript(({ data, session }) => {
    const coach = window.location.pathname === '/trainer/wochenbericht'
    localStorage.setItem('kydon.locale', 'de')
    localStorage.setItem('kydon.intro', 'off')
    localStorage.setItem('kydon.mode', 'demo')
    localStorage.setItem('kydon.whatsnew.seen', '9999-12-31')
    localStorage.setItem('kydon.sync.enabled', 'off')
    localStorage.setItem('kydon.analytics.consent.v1', JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00Z' }))
    localStorage.setItem('kydon.auth', JSON.stringify(session))
    localStorage.setItem('kydon.account.v1', JSON.stringify({ name: 'Beispielprofil', email: session.user.email, role: coach ? 'coach' : 'athlete', planId: null, createdAt: '2026-01-01T00:00:00Z' }))
    localStorage.setItem('kydon.data.v1', JSON.stringify({ ...data, role: coach ? 'coach' : 'solo' }))
  }, { data, session: stubSession() })
}

test('Browser zeigt den Gerätewechsel in Ergebnis und Fragen bei offline gebliebener Rechenlogik', async ({ page }) => {
  const readings = [250, 252, 249, 250].map((score, index) => measurement(reaction, score, index + 1, 'Telefon A'))
  const latest = measurement(reaction, 320, 5, 'Telefon B')
  await seedAthlete(page, [...readings, latest])
  await page.goto(`/ergebnis/${latest.id}`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId(`goal-signal-${reaction}`)).toHaveAttribute('data-state', 'different_device')
  await expect(page.getByText('Auf diesem Gerät fehlt eine frühere vergleichbare Messung.').first()).toBeVisible()
  await page.goto('/fragen', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('ask-q-development')).toBeVisible()
  await page.context().setOffline(true)
  await page.getByTestId('ask-q-development').click()
  await page.getByTestId('ask-test').selectOption(reaction)
  const panel = page.getByTestId('ask-answer')
  await expect(panel).toContainText('320')
  await expect(panel).toContainText('Für diese Messung fehlt ein früherer Wert unter vergleichbaren Bedingungen.')
  await expect(panel).not.toContainText('250')
})

test('Browser behält die beiden belegten Richtungen in allen vorgesehenen Ansichten zusammen', async ({ page }) => {
  test.setTimeout(120_000)
  await page.clock.setFixedTime(new Date('2026-09-10T12:00:00Z'))
  await seedAthlete(page, [...runResults, ...reps], pairTargets)
  for (const route of ['/', '/performance', '/fragen', '/hinweise', `/ergebnis/${reps[5].id}`, '/trainer/wochenbericht']) {
    await page.goto(route, { waitUntil: 'domcontentloaded' })
    const panel = page.getByTestId('goal-signals')
    await expect(panel.getByTestId('goal-opposing'), route).toBeVisible()
    await expect(panel.getByTestId(`goal-signal-${run}`)).toHaveAttribute('data-state', 'better')
    await expect(panel.getByTestId(`goal-signal-${strength}`)).toHaveAttribute('data-state', 'repeated_decline')
    if (route === '/performance') await expect(panel.getByTestId('goal-signal-plank_hold')).toHaveAttribute('data-state', 'unmeasured')
  }
  await expect(page.getByTestId('goal-signals').getByRole('link')).toHaveCount(0)
  await expect(page.getByTestId('report-copy')).toBeDisabled()
  await page.getByTestId('report-to-association').click()
  await expect(page.getByTestId('goal-signals')).toHaveCount(0)

  await page.goto(`/ergebnis/${reps[4].id}`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId(`goal-signal-${strength}`)).toBeVisible()
  await expect(page.getByTestId('goal-opposing')).toHaveCount(0)
})
