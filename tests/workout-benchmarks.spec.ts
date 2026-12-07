import { expect, test, type Page } from '@playwright/test'
import { amendBenchmark, comparableAttempts, routineRetestProposal, scoreFor, type BenchmarkAttempt, type BenchmarkProtocol, type WorkoutBenchmark } from '../src/domain/workoutBenchmarks'
import { HYROX_SEGMENTS, baselineFromSimulation, observedRaceTotal, type RaceBaseline } from '../src/domain/competitionLab'
import { routineClockBlock, type RoutineTemplate, type RoutineVersion } from '../src/domain/freeRoutine'
import { CURRENT_SCHEMA_VERSION, emptyData, parseAthlete, parseStoredData } from '../src/lib/store/schema'
import type { RoutineResult } from '../src/lib/store/routineTemplateSchema'
import { emptyCompetitionLab, workoutBenchmarkSchema } from '../src/lib/store/workoutBenchmarkSchema'
import { ATHLETE_DOCUMENT_SCHEMA_VERSION, mergeSeries, stripSeries } from '../src/lib/supabase/series'
import { EMPTY_TRAINING_CONTEXT } from '../src/lib/store/trainingContextSchema'
import { stubSession } from './helpers'

const instant = '2026-10-12T10:00:00.000Z'
const protocol: BenchmarkProtocol = {
  version: 1, procedure: 'Band, 200 m', equipment: 'Band', conditions: 'Indoor', score: 'time', capSeconds: 100, routine: null,
}
const makeAttempt = (day: number, patch: Partial<BenchmarkAttempt> = {}): BenchmarkAttempt => ({
  id: `attempt-${day}`, day: `2026-10-${10 + day}`, protocolVersion: 1, variant: 'standard', conditions: 'Indoor',
  status: 'complete', durationSeconds: 90, reps: null, rounds: null, loadKg: null, distanceM: null,
  createdAt: instant, workoutId: null, ...patch,
})
const makeBenchmark = (attempts: BenchmarkAttempt[] = []): WorkoutBenchmark => ({
  id: 'benchmark-1', title: 'Teststrecke', disciplineId: null, retestOn: null, updatedAt: instant, protocols: [protocol], attempts,
})
const timedRoutine: RoutineTemplate = { id: 'timed-routine', title: 'Vergleich Timer', blocks: [routineClockBlock('fortime')] }
const proposalVersion: RoutineVersion = { ...timedRoutine, id: 'timed-version', routineId: timedRoutine.id, ordinal: 1, createdAt: instant }
const timedProtocol = { ...protocol, routine: timedRoutine }
const timedResult: RoutineResult = {
  id: 'timed-result', day: '2026-10-12', title: timedRoutine.title, durationMin: 1, rpe: 6, diarySessionId: 'timed-diary',
  template: { routineId: timedRoutine.id, routineVersionId: proposalVersion.id },
  timedBlocks: [{ blockIndex: 0, title: 'For Time', seconds: 64, outcome: 'rx', distanceM: null }],
}

test('Bestwerte und früherer Wert berücksichtigen Fassung, Variante, Bedingungen und Abschluss', () => {
  const ref = makeAttempt(7, { durationSeconds: 75 })
  const results = [
    makeAttempt(1, { durationSeconds: 80 }),
    makeAttempt(2, { durationSeconds: 84 }),
    makeAttempt(3, { durationSeconds: 41, variant: 'scaled' }),
    makeAttempt(4, { durationSeconds: 39, conditions: 'Outdoor' }),
    makeAttempt(5, { durationSeconds: 30, status: 'capped' }),
    makeAttempt(6, { durationSeconds: 30, status: 'dnf' }),
    ref,
    makeAttempt(8, { durationSeconds: 70, protocolVersion: 2 }),
  ]
  const benchmark = { ...makeBenchmark(results), protocols: [protocol, { ...protocol, version: 2 }] }
  expect(workoutBenchmarkSchema.safeParse(benchmark).success).toBe(true)
  expect(comparableAttempts(benchmark, ref)).toMatchObject({ best: { id: ref.id }, previous: { id: results[1].id }, count: 3 })
  expect(comparableAttempts(benchmark, results[4])).toEqual({ best: null, previous: null, count: 0 })
  expect(workoutBenchmarkSchema.safeParse(makeBenchmark([makeAttempt(1, { durationSeconds: 101 })])).success).toBe(false)
  expect(scoreFor({ ...protocol, score: 'rounds', capSeconds: null }, makeAttempt(1, { rounds: 4, reps: 12 }))).toEqual([4, 12])
})

test('Nur eine Standardänderung erstellt eine neue Protokollversion', () => {
  const old = makeBenchmark([makeAttempt(1)])
  const renamed = amendBenchmark(old, { title: 'Neuer Name', retestOn: '2026-11-14', protocol, now: instant })
  expect(renamed.protocols).toEqual(old.protocols)
  const changed = amendBenchmark(old, {
    title: old.title, retestOn: null, now: instant,
    protocol: { ...protocol, routine: { id: 'routine-1', title: 'Lauf', blocks: [{ kind: 'run', name: 'Lauf', targetM: 200, targetMin: null }] } },
  })
  expect(changed.protocols[1].version).toBe(2)
  expect(changed.protocols[1].routine?.blocks[0]).toMatchObject({ kind: 'run', targetM: 200 })
  expect(changed.protocols[0].routine).toBeNull()
  expect(changed.attempts[0].protocolVersion).toBe(1)
})

test('Retest-Vorschläge verlangen passendes Protokoll und ausdrücklich gewerteten Timer', () => {
  const proposal = (method: BenchmarkProtocol, result: RoutineResult, version = proposalVersion) =>
    routineRetestProposal(method, result, [version])
  expect(proposal(timedProtocol, timedResult)).toMatchObject({
    fields: { day: '2026-10-12', variant: 'standard', durationSeconds: 64 }, routineVersion: 1,
  })
  expect(proposal({ ...timedProtocol, capSeconds: 63 }, timedResult)).toBeNull()
  expect(proposal({ ...timedProtocol, score: 'load' }, timedResult)).toBeNull()
  expect(proposal({ ...timedProtocol, score: 'reps' }, timedResult)).toBeNull()
  expect(proposal(timedProtocol, { ...timedResult, template: undefined })).toBeNull()
  expect(proposal(timedProtocol, { ...timedResult, timedBlocks: [{ ...timedResult.timedBlocks[0], blockIndex: undefined }] })).toBeNull()
  expect(proposal(timedProtocol, timedResult, { ...proposalVersion, blocks: [routineClockBlock('amrap')] })).toBeNull()
  for (const outcome of ['unscored', 'capped', 'dnf'] as const) {
    expect(proposal(timedProtocol, { ...timedResult, timedBlocks: [{ ...timedResult.timedBlocks[0], outcome }] })).toBeNull()
  }
})

test('Rennsumme braucht alle tatsächlichen Wettkampfabschnitte aus einem Eintrag', () => {
  const profile = emptyCompetitionLab()
  const base: RaceBaseline = {
    id: 'race-1', day: '2026-12-01', title: 'Test-Rennen', season: '', format: '', division: '', resultId: null,
    splits: HYROX_SEGMENTS.map((segment) => ({ segment, source: 'race', seconds: 60, distanceM: null, loadKg: null, context: '' })),
  }
  expect(observedRaceTotal(base)).toBe(HYROX_SEGMENTS.length * 60)
  expect(observedRaceTotal({ ...base, splits: base.splits.slice(0, -1) })).toBeNull()
  expect(observedRaceTotal({ ...base, splits: [{ ...base.splits[0], source: 'substitute' }, ...base.splits.slice(1)] })).toBeNull()
  expect(observedRaceTotal({ ...base, splits: [base.splits[1], ...base.splits.slice(1)] })).toBeNull()
  const training = baselineFromSimulation({
    id: 'sim', performedAt: instant, testSlug: 'hyrox_simulation', values: { run1Seconds: 240.5, sledPullSeconds: 0 },
  }, 'Simulation', profile)!
  expect(training.splits).toEqual([{ segment: 'run1', source: 'training', seconds: 240.5, distanceM: null, loadKg: null, context: '' }])
  expect(observedRaceTotal(training)).toBeNull()
})

test('48 → 49 und JSON-Sicherung erhalten Altbestand; Kontoformat bleibt 48 ohne neue lokale Daten', () => {
  const store = emptyData()
  const { benchmarks: _benchmarks, competitionLab: _competitionLab, routines: _routines, routineHistory: _routineHistory, trainingContext: _trainingContext, ...athlete48 } = store.athletes[0]
  athlete48.profile.firstName = 'Altbestand'
  const previous = parseStoredData({ ...store, version: 48, athletes: [athlete48] })
  expect(previous.report.rejected).toEqual([])
  expect(previous.report.migratedFrom).toBe(48)
  expect(previous.data!.version).toBe(CURRENT_SCHEMA_VERSION)
  expect(previous.data!.athletes[0]).toMatchObject({
    profile: { firstName: 'Altbestand' }, benchmarks: [], competitionLab: null, routines: [], trainingContext: null,
  })
  const local = {
    ...previous.data!.athletes[0], benchmarks: [makeBenchmark()], competitionLab: emptyCompetitionLab(),
    trainingContext: { ...EMPTY_TRAINING_CONTEXT, days: [1, 4], minutes: 45 },
  }
  expect(parseStoredData(JSON.parse(JSON.stringify({ ...store, athletes: [local] }))).data!.athletes[0]).toMatchObject({
    benchmarks: [{ id: 'benchmark-1' }], competitionLab: local.competitionLab, trainingContext: local.trainingContext,
  })
  expect(ATHLETE_DOCUMENT_SCHEMA_VERSION).toBe(48)
  const wire = JSON.parse(JSON.stringify(stripSeries(local)))
  expect(wire).not.toHaveProperty('benchmarks')
  expect(wire).not.toHaveProperty('competitionLab')
  expect(wire).not.toHaveProperty('routines')
  expect(wire).not.toHaveProperty('routineHistory')
  expect(wire).not.toHaveProperty('trainingContext')
  expect(parseAthlete(wire)).toMatchObject({ profile: { firstName: 'Altbestand' }, benchmarks: [], competitionLab: null })
  expect(mergeSeries(local, []).athlete).toMatchObject({ benchmarks: local.benchmarks, competitionLab: local.competitionLab })
})

async function enterBenchmarkApp(page: Page, path: string, store = emptyData(), sync = false) {
  store.athletes[0].profile.onboardingCompletedAt = instant
  await page.context().route(/https:\/\/[^/]+\.supabase\.(?:co|invalid)\//, (route) => route.abort())
  await page.addInitScript(({ initial, session, enableSync }) => {
    if (sessionStorage.getItem('kydon.benchmark.fixture')) return
    sessionStorage.setItem('kydon.benchmark.fixture', 'yes')
    localStorage.setItem('kydon.mode', 'own')
    localStorage.setItem('kydon.theme', 'dark')
    localStorage.setItem('kydon.locale', 'de')
    localStorage.setItem('kydon.intro', 'off')
    localStorage.setItem('kydon.whatsnew.seen', '9999-12-31')
    localStorage.setItem('kydon.analytics.consent.v1', JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }))
    localStorage.setItem('kydon.account.v1', JSON.stringify({ name: 'Prüflauf', email: session.user.email, role: 'athlete' }))
    localStorage.setItem('kydon.auth', JSON.stringify(session))
    localStorage.setItem('kydon.sync.enabled', enableSync ? 'on' : 'off')
    localStorage.setItem('kydon.data.v1', JSON.stringify(initial))
  }, { initial: store, session: stubSession(), enableSync: sync })
  await page.goto(path, { waitUntil: 'domcontentloaded' })
}

test('Retest-Vorschlag wird bewusst übernommen, geprüft und separat gespeichert', async ({ page }) => {
  const store = emptyData()
  const athlete = store.athletes[0]
  athlete.routines = [timedRoutine]
  athlete.routineVersions = [proposalVersion]
  athlete.routineHistory = [timedResult]
  athlete.benchmarks = [{ ...makeBenchmark(), protocols: [timedProtocol] }]
  await enterBenchmarkApp(page, '/plan/benchmarks', store)
  await page.getByTestId('benchmark-new-attempt').click()
  const form = page.getByTestId('benchmark-attempt')
  const manual = form.locator('[name=durationSeconds]')
  const source = form.locator('[name=workoutId]')
  await manual.fill('66')
  await source.selectOption('routine:timed-result')
  const proposal = form.getByTestId('benchmark-retest-proposal')
  await expect(proposal).toContainText('1:04')
  await expect(manual).toHaveValue('66')
  await proposal.getByRole('button', { name: 'Werte ins Formular übernehmen' }).click()
  await expect(manual).toHaveValue('64')
  await source.selectOption('')
  await expect(manual).toHaveValue('66')
  await source.selectOption('routine:timed-result')
  await proposal.getByRole('button', { name: 'Werte ins Formular übernehmen' }).click()
  await manual.fill('65')
  await form.getByRole('button', { name: 'Speichern' }).click()
  await expect(form).toHaveCount(0)
  await expect(page.getByTestId('benchmark-best')).toContainText('1:05')
  await expect(page.getByTestId('benchmark-history').getByRole('listitem')).toHaveCount(1)
  await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
  const timeline = page.getByTestId('activity-timeline')
  await expect(timeline.getByRole('link', { name: /Teststrecke/ })).toHaveCount(1)
  await timeline.getByRole('link', { name: /Teststrecke/ }).click()
  await expect(page).toHaveURL(/\/plan\/benchmarks\?benchmark=benchmark-1&attempt=/)
  await expect(page.getByTestId('benchmark-best')).toContainText('1:05')
})

test('Aktivitäten verbinden fünf Quellen und zeigen verknüpfte Einheiten einmal', async ({ page }) => {
  const store = emptyData()
  const day = '2026-10-12'
  const athlete = parseAthlete({
    ...store.athletes[0],
    routines: [timedRoutine], routineVersions: [proposalVersion], routineHistory: [timedResult],
    workouts: [{ id: 'linked-workout', title: 'Doppelte Satzansicht', day, diarySessionId: timedResult.diarySessionId, createdAt: instant, updatedAt: instant }],
    activities: [{ id: 'imported-bike', source: 'gpx', startedAt: instant, day, hour: 10, sport: 'bike', name: 'Synthetische Radausfahrt', movingS: 3600 }],
    diary: [{ id: 'day', day, createdAt: instant, updatedAt: instant, sessions: [
      { id: timedResult.diarySessionId, kind: 'strength', durationMin: 20, rpe: 6 },
      { id: 'manual-diary', kind: 'mobility', durationMin: 30, rpe: null },
    ] }],
    results: [{ id: 'timeline-test', testSlug: 'run_5k', performedAt: instant, createdAt: instant, values: {}, metrics: {}, score: 1200 }],
    benchmarks: [makeBenchmark([makeAttempt(2)])],
    competitionLab: { ...emptyCompetitionLab(), baselines: [{
      id: 'timeline-baseline', day, title: 'Synthetische Zwischenzeit', season: '', format: '', division: '', resultId: null,
      splits: [{ segment: 'run1', source: 'training', seconds: 100, distanceM: 500, loadKg: null, context: '' }],
    }] },
    motionEntries: [{ id: 'timeline-video', kind: 'bar_path', measuredAt: instant, createdAt: instant, analysisVersion: '1', unvalidated: true, barPath: { fps: 30, reps: 6 } }],
  })
  expect(athlete).not.toBeNull()
  store.athletes[0] = athlete!
  await enterBenchmarkApp(page, '/verlauf', store)
  const timeline = page.getByTestId('activity-timeline')
  const filter = timeline.getByRole('combobox', { name: 'Aktivitäten filtern' })
  await expect(timeline.getByRole('listitem')).toHaveCount(7)
  await expect(timeline.getByText('Doppelte Satzansicht')).toHaveCount(0)
  await filter.selectOption('training')
  await expect(timeline.getByRole('listitem')).toHaveCount(3)
  await expect(timeline.getByRole('link', { name: /Synthetische Radausfahrt/ })).toHaveAttribute('href', '/analyse/laeufe')
  await filter.selectOption('test')
  await expect(timeline.getByRole('link')).toHaveAttribute('href', '/ergebnis/timeline-test')
  await filter.selectOption('competition')
  await expect(timeline.getByRole('link')).toHaveText(/Synthetische Zwischenzeit/)
  await filter.selectOption('benchmark')
  await expect(timeline.getByRole('link')).toHaveAttribute('href', '/plan/benchmarks?benchmark=benchmark-1&attempt=attempt-2')
  await filter.selectOption('video')
  await expect(timeline.getByRole('link')).toHaveAttribute('href', '/plan/hantelweg')
  await expect(timeline.getByRole('link')).toHaveText(/nicht validiert/i)
})

test('Persönlichen Benchmark anlegen, Retest werten und über Neuladen behalten', async ({ page }) => {
  await enterBenchmarkApp(page, '/plan/benchmarks')
  await page.getByTestId('benchmark-new').click()
  const editor = page.getByTestId('benchmark-protocol')
  await editor.locator('[name=title]').fill('Synthetischer Zeitbenchmark')
  await editor.locator('[name=procedure]').fill('Zweimal um dieselbe markierte Bahn.')
  await editor.locator('[name=conditions]').fill('Hallenbahn')
  await editor.locator('[name=retestOn]').fill(new Date().toISOString().slice(0, 10))
  await editor.getByRole('button', { name: 'Speichern' }).click()
  await expect(editor).toHaveCount(0)
  async function logAttempt(day: string, seconds: string, variant = 'standard') {
    await page.getByTestId('benchmark-new-attempt').click()
    const form = page.getByTestId('benchmark-attempt')
    await form.locator('[name=day]').fill(day)
    await form.locator('[name=durationSeconds]').fill(seconds)
    await form.locator('[name=variant]').selectOption(variant)
    await page.context().setOffline(true)
    await form.getByRole('button', { name: 'Speichern' }).click()
    await page.context().setOffline(false)
    await expect(form).toHaveCount(0)
  }
  await logAttempt('2026-11-10', '122')
  await logAttempt('2026-11-12', '119')
  await expect(page.getByTestId('benchmark-best')).toHaveText('1:59')
  await expect(page.getByTestId('benchmark-previous')).toHaveText('2:02')
  await logAttempt('2026-11-13', '100', 'scaled')
  await expect(page.getByTestId('benchmark-previous')).toHaveText('–')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('benchmark-history').getByRole('listitem')).toHaveCount(3)
  await page.goto('/plan/kalender', { waitUntil: 'domcontentloaded' })
  const retest = page.getByTestId('cal-ev-benchmark_retest')
  await expect(retest).toContainText('Synthetischer Zeitbenchmark')
  await retest.click()
  await expect(page.getByRole('heading', { name: 'Synthetischer Zeitbenchmark' })).toBeVisible()
})

test('Wettkampfprofil zeigt Teilmessung als Lücke und verbindet einen Entwicklungsblock', async ({ page }) => {
  await enterBenchmarkApp(page, '/wettkampf')
  await expect(page.getByTestId('competition-no-forecast')).toContainText('Keine belastbare Prognose')
  await page.getByTestId('competition-add-baseline').click()
  const editor = page.getByRole('dialog')
  await editor.locator('[name=title]').fill('Erste Vorbereitung')
  await editor.locator('[name=run1]').fill('243')
  await editor.locator('[name=run1Source]').selectOption('training')
  await editor.locator('fieldset').filter({ has: page.locator('[name=run1]') }).locator('summary').click()
  await editor.locator('[name=run1Context]').fill('Hallenlauf')
  await editor.locator('[name=sledPush]').fill('87')
  await editor.locator('[name=sledPushSource]').selectOption('substitute')
  await editor.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByTestId('competition-split-coverage')).toHaveText('2 von 17 Abschnitten erfasst')
  await page.getByText('Abschnitte und Herkunft', { exact: true }).click()
  await expect(page.getByText(/1:27 · Ersatzmessung/)).toBeVisible()
  await expect(page.getByText('Hallenlauf', { exact: true })).toBeVisible()
  await expect(page.getByText('Eine Rennsumme braucht alle Abschnitte aus demselben Rennen.')).toBeVisible()
  await page.getByRole('link', { name: 'Entwicklungsblöcke' }).first().click()
  await page.getByRole('button', { name: 'Entwicklungsblock anlegen' }).click()
  await page.getByRole('dialog').locator('[name=title]').fill('Vorbereitung Dezember')
  await page.getByRole('dialog').locator('[name=basisId]').selectOption({ index: 1 })
  await page.getByRole('dialog').locator('[name=retestOn]').fill('2026-12-16')
  await page.getByRole('dialog').getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByRole('heading', { name: 'Vorbereitung Dezember' })).toBeVisible()
  await expect(page.getByText('Erste Vorbereitung', { exact: true })).toBeVisible()
})

test('Abgleich übernimmt ein v48-Dokument, sendet v48 und lässt einen neueren Stand unberührt', async ({ page }) => {
  const me = { id: '00000000-0000-4000-8000-000000000001', email: 'pruef@baseline.test' }
  const athlete = emptyData().athletes[0]
  const knownOld = { ...stripSeries(athlete), id: 'remote-legacy', name: 'Altgerät' }
  const rows = [
    { athlete_id: knownOld.id, schema_version: 48, document: knownOld, updated_at: instant, device_id: 'old', deleted_at: null },
    { athlete_id: 'future-athlete', schema_version: 50, document: { privateFutureValue: true }, updated_at: instant, device_id: 'future', deleted_at: null },
  ]
  const writes: { method: string; url: string; payload: Record<string, unknown> }[] = []
  await page.route(/https:\/\/[^/]+\.supabase\.(?:co|invalid)\//, async (route) => {
    const req = route.request()
    const url = req.url()
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.includes('/auth/v1/user')) return json(me)
    if (url.includes('my_pool_owner')) return json(me.id)
    if (url.includes('athlete_documents')) {
      if (req.method() === 'GET') return json(rows)
      writes.push({ method: req.method(), url, payload: req.postDataJSON() })
      return json({ updated_at: instant }, 201)
    }
    return json([])
  })
  const legacyLocal = {
    ...athlete, name: 'Lokaler Bestand',
    profile: { ...athlete.profile, onboardingCompletedAt: instant },
    benchmarks: [makeBenchmark()],
    trainingContext: { ...EMPTY_TRAINING_CONTEXT, days: [1, 4], minutes: 45 },
  }
  const store = emptyData()
  store.athletes = [legacyLocal, { ...legacyLocal, id: 'future-athlete', name: 'Anderes Gerät' }]
  store.activeAthleteId = legacyLocal.id
  await enterBenchmarkApp(page, '/profil', store, true)
  await page.getByTestId('sync-panel').getByRole('button', { name: 'Jetzt abgleichen' }).click()
  await expect.poll(() => writes.length, { timeout: 15_000 }).toBeGreaterThan(0)
  const sent = writes.find((item) => item.method === 'POST' && item.payload.athlete_id === athlete.id)?.payload
  expect(sent).toMatchObject({ schema_version: 48, document: { name: 'Lokaler Bestand' } })
  expect(sent?.document).not.toHaveProperty('benchmarks')
  expect(sent?.document).not.toHaveProperty('trainingContext')
  expect(writes.some((entry) => entry.payload.athlete_id === 'future-athlete' || entry.url.includes('future-athlete'))).toBe(false)
  const persisted = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))
  expect(persisted.athletes).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: 'remote-legacy', name: 'Altgerät', benchmarks: [] }),
    expect.objectContaining({ id: athlete.id, benchmarks: [expect.objectContaining({ id: 'benchmark-1' })] }),
  ]))
})
