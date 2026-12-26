import { expect, test, type Page } from '@playwright/test'
import registry from '../src/data/library/exerciseRegistry.json' with { type: 'json' }
import { openDemo, openGuest } from './helpers'

/**
 * Ergänzungspaket Produktverbesserung, K06 bis K13: je Abnahmefall ein Prüffall
 * gegen die App (Zuordnung und Stand: docs/sprint/PRODUKTPAKET.md).
 */

const store = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') as string))
/** Den gespeicherten Bestand ändern (`fn` läuft im Browser) und neu laden. */
async function mutate(page: Page, fn: (data: any, arg: any) => void, arg?: unknown) {
  await page.evaluate(([src, a]) => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    new Function('data', 'arg', `(${src})(data, arg)`)(data, a)
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  }, [fn.toString(), arg ?? null] as const)
  await page.reload({ waitUntil: 'domcontentloaded' })
}

async function startFreeStrength(page: Page) {
  await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('free-name')).not.toHaveValue('')
  await page.getByTestId('free-search').fill('Goblet')
  await page.getByTestId('free-add-EX_KB_082_GOBLET_SQUAT').click()
  await page.getByTestId('free-build-start').click()
  await page.getByTestId('setlog-stage-close').click()
}

test.describe('K06: Heute mit Begründung', () => {
  test('K06.1: erster Start führt zum Einstieg statt zu einer leeren Liste', async ({ page }) => {
    await openGuest(page)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('first-step')).toBeVisible()
    await expect(page.getByTestId('today-data')).toHaveCount(0)
  })

  test('K06.2: läuft eine Einheit, ist Fortsetzen die Hauptaktion und die Wiederholung Nebenaktion', async ({ page }) => {
    await openDemo(page)
    await mutate(page, (data) => {
      const old = new Date(Date.now() - 400 * 86_400_000).toISOString()
      for (const r of data.athletes[0].results) r.performedAt = old
    })
    await startFreeStrength(page)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('today-running')).toBeVisible()
    await expect(page.getByTestId('today-measure')).toHaveCount(0)
    await expect(page.getByTestId('today-session')).toHaveCount(0)
    await expect(page.getByTestId('today-running-alt')).toContainText('Auch fällig')
    await expect(page.getByTestId('today-running-go')).toContainText('Zurück')
    await page.getByTestId('today-running-go').click()
    await expect(page).toHaveURL(/\/plan\/frei/)
  })

  test('K06.3: ohne Angaben steht kein Bereitschaftswert da', async ({ page }) => {
    await openDemo(page)
    await mutate(page, (data) => {
      data.athletes[0].diary = []
      data.athletes[0].assessments = []
    })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('athlete-today')).toBeVisible()
    await expect(page.locator('main')).not.toContainText(/Bereitschaft\s*[0-9]/)
    await expect(page.getByTestId('readiness-summary')).toHaveCount(0)
  })
})

const mkSession = (id: string, day: number, over: Record<string, unknown> = {}) => ({ id, day, weekFrom: 1, weekTo: null, kind: 'open', ruleId: null, ruleVersion: null, primaryIntent: 'AEROBIC_BASE', evidenceStrength: null, evidenceSpecificity: null, plannedDurationMin: null, highIntensity: false, blocks: [], retestMetric: '', coachModified: false, coachModificationReason: null, removed: false, ...over })

/** Block, dessen erste Woche vor acht Tagen begann: Montag und Dienstag der Vorwoche sind verpasst. */
async function calendar(page: Page) {
  await page.clock.setFixedTime(new Date('2026-11-18T10:00:00'))
  await openDemo(page)
  await mutate(page, (data, sessions) => {
    const now = '2026-11-01T00:00:00.000Z'
    data.athletes[0].trainingBlocks = [{ id: 'b1', family: 'hybrid', disciplineId: 'hyrox', phase: 'BUILD', startDay: '2026-11-09', weeks: 6, retestMetrics: [], templateId: null, eventDay: null, sessions, completions: [], status: 'active', createdAt: now, updatedAt: now }]
  }, [mkSession('s1', 1, { weekTo: 1 }), mkSession('s2', 2, { weekTo: 1, primaryIntent: 'MAX_STRENGTH' }), mkSession('s3', 4, { weekFrom: 2 })])
  await page.goto('/plan/kalender', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('cal-missed')).toBeVisible()
}
const block = async (page: Page) => (await store(page)).athletes[0].trainingBlocks[0]

test.describe('K07: Woche neu planen', () => {
  test.skip(!['preview', 'on'].includes(process.env.VITE_TRAINING_PLAN ?? ''), 'Trainingsbereich in diesem Bau aus')

  test('K07.1: zwei Ausfälle werden nicht gestapelt, und die Verteilung lässt sich zurücknehmen', async ({ page }) => {
    await calendar(page)
    await page.getByTestId('cal-catchup-s1').click()
    await page.getByTestId('cal-catchup-s2').click()
    await expect(page.getByTestId('cal-catchup-error')).toContainText('schon eine nachgeholte')
    expect((await block(page)).moves).toHaveLength(1)
    await page.getByTestId('cal-spread').click()
    await expect(page.getByTestId('cal-spread-preview')).toContainText('20.11.')
    expect((await block(page)).moves).toHaveLength(1)
    await page.getByTestId('cal-spread-apply').click()
    const moves = (await block(page)).moves as { to: string }[]
    expect(moves).toHaveLength(2)
    expect(new Set(moves.map((m) => m.to)).size).toBe(2)
    expect(moves.map((m) => m.to).sort()).toEqual(['2026-11-18', '2026-11-20'])
    await page.getByTestId('cal-spread-undo').click()
    expect((await block(page)).moves).toHaveLength(1)
  })

  test('K07.2: Abbrechen lässt Kalender und Export unverändert', async ({ page }) => {
    await calendar(page)
    const download = page.waitForEvent('download')
    await page.getByTestId('cal-ics').click()
    await download
    const before = await block(page)
    await page.getByTestId('cal-spread').click()
    await page.getByTestId('cal-spread-cancel').click()
    await page.getByTestId('cal-catchpick-s1').click()
    await page.getByTestId('cal-move-5').click()
    await page.getByTestId('cal-cancel').click()
    expect(await block(page)).toEqual(before)
    await expect(page.getByTestId('cal-sync')).toHaveCount(0)
  })

  test('K07.3: ändert jemand anderes den Plan, steht der Konflikt vor der Übernahme', async ({ page, context }) => {
    await calendar(page)
    await page.getByTestId('cal-catchpick-s1').click()
    await page.getByTestId('cal-move-5').click()
    await expect(page.getByTestId('cal-confirm')).toBeVisible()
    const other = await context.newPage()
    await other.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await other.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      const b = data.athletes[0].trainingBlocks[0]
      b.sessions[2].day = 6
      b.sessions[2].coachModified = true
      b.updatedAt = new Date().toISOString()
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
    })
    await expect(page.getByTestId('cal-conflict')).toBeVisible()
    await expect(page.getByTestId('cal-confirm')).toHaveCount(0)
    await page.getByTestId('cal-conflict-again').click()
    await page.getByTestId('cal-confirm').click()
    const b = await block(page)
    expect(b.moves).toHaveLength(1)
    expect(b.sessions[2].day).toBe(6)
  })
})

async function freeExercise(page: Page, id: string, search: string) {
  await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('free-name')).not.toHaveValue('')
  await page.getByTestId('free-search').fill(search)
  await page.getByTestId(`free-add-${id}`).click()
  await page.getByTestId('free-build-start').click()
  await page.getByTestId('setlog-stage-close').click()
}

test.describe('K08: Gerät und Ort beim Training', () => {
  test.skip(!['preview', 'on'].includes(process.env.VITE_TRAINING_PLAN ?? ''), 'Trainingsbereich in diesem Bau aus')

  test('K08.1: ohne Langhantel werden nur verfügbare, freigegebene Alternativen angeboten, je Ort gemerkt', async ({ page }) => {
    await openDemo(page)
    await freeExercise(page, 'EX_STR_BAR_001_KNIEBEUGE', 'Back Squat')
    await page.getByTestId('setlog-swap-0').click()
    await page.getByTestId('setlog-place-home').click()
    await page.getByTestId('setlog-gear-eq_dumbbell').click()
    const options = page.locator('[data-testid^="setlog-option-"]')
    await expect(options.first()).toBeVisible()
    const ids = (await options.evaluateAll((l) => l.map((x) => x.getAttribute('data-testid')!.replace('setlog-option-', ''))))
    for (const id of ids) {
      const e = registry.find((x) => x.id === id)!
      expect(e.equipment.some((q) => q === 'eq_dumbbell' || q === 'eq_bodyweight'), id).toBe(true)
      expect(e.coachGate, id).not.toBe('COACH_REQUIRED')
    }
    await page.getByTestId('setlog-place-gym').click()
    await expect(page.getByTestId('setlog-gear-eq_dumbbell')).toHaveAttribute('aria-pressed', 'false')
    await page.getByTestId('setlog-place-home').click()
    await expect(page.getByTestId('setlog-gear-eq_dumbbell')).toHaveAttribute('aria-pressed', 'true')
  })

  test('K08.2: passt nichts, lässt sich die Übung überspringen oder selbst wählen', async ({ page }) => {
    await openDemo(page)
    await page.evaluate(() => localStorage.setItem('kydon.gear.v1', '["eq_none"]'))
    await freeExercise(page, 'EX_STR_ACC_022_BEINPRESSE', 'Beinpresse')
    await page.getByTestId('setlog-swap-0').click()
    await expect(page.locator('[data-testid^="setlog-option-"]')).toHaveCount(0)
    await page.getByTestId('setlog-skip-0').click()
    await expect(page.getByTestId('setlog-skipped-0')).toBeVisible()
    await expect(page.getByTestId('setlog-done-set')).toHaveCount(0)
    await page.getByTestId('setlog-unskip-0').click()
    await page.getByTestId('setlog-swap-0').click()
    await page.getByTestId('setlog-manual-0').fill('Goblet')
    await page.getByTestId('setlog-manual-0-EX_STR_ACC_021_GOBLET_SQUAT').click()
    await expect(page.getByTestId('setlog-swapped-0')).toContainText('Beinpresse')
  })

  test('K08.3: ein Ortswechsel ändert keine vergangene Messung und übernimmt keine Last', async ({ page }) => {
    await openDemo(page)
    const before = await store(page)
    await freeExercise(page, 'EX_STR_BAR_001_KNIEBEUGE', 'Back Squat')
    await page.getByTestId('setlog-0-0-weightKg').fill('120')
    await page.getByTestId('setlog-swap-0').click()
    await page.getByTestId('setlog-place-travel').click()
    await page.getByTestId('setlog-gear-eq_dumbbell').click()
    await page.locator('[data-testid^="setlog-option-"]').first().click()
    await expect(page.getByTestId('setlog-0-0-weightKg')).not.toHaveValue('120')
    const after = await store(page)
    expect(after.athletes[0].results).toEqual(before.athletes[0].results)
    expect(after.athletes[0].workouts).toEqual(before.athletes[0].workouts)
  })
})

const result = (id: string, testSlug: string, date: string, score: number, method: string | null, ageYears = 25) => ({
  id, testSlug, performedAt: `${date}T09:00:00.000Z`, values: { durationSeconds: score }, metrics: {}, score, notes: '',
  protocol: { version: null, method, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
  bodyWeightKg: 75, ageYears, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null, createdAt: `${date}T09:00:00.000Z`,
})

test.describe('K09: persönliche Rekorde', () => {
  test('K09.1: 120 kg × 4 und 110 kg × 3: genau 3 sind 110, mindestens 3 sind 120', async ({ page }) => {
    await openGuest(page)
    await mutate(page, (data) => {
      const set = (weightKg: number, reps: number, kind?: string) => ({ id: `${weightKg}x${reps}`, reps, weightKg, rir: null, ...(kind ? { kind } : {}) })
      const unit = (id: string, day: string, sets: unknown[]) => ({ id, day, title: id, exercises: [{ id: `${id}-1`, exerciseKey: 'back_squat', customName: '', sets }], durationMin: null, rpe: null, diarySessionId: null, note: '', createdAt: `${day}T10:00:00.000Z`, updatedAt: `${day}T10:00:00.000Z` })
      data.athletes[0].workouts = [unit('a', '2026-03-02', [set(140, 3, 'warmup'), set(120, 4)]), unit('b', '2026-04-07', [set(110, 3)])]
    })
    await page.goto('/training', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('best-reps').selectOption('3')
    await expect(page.getByTestId('best-exact-back_squat')).toContainText('110 kg · 07. Apr. 2026')
    await expect(page.getByTestId('best-atLeast-back_squat')).toContainText('120 kg · 02. März 2026')
    await page.getByTestId('best-atLeast-back_squat').click()
    await expect(page.getByRole('button', { name: 'Speichern' })).toBeVisible()
  })

  test('K09.2: Handzeit und Lichtschranke bleiben getrennte Reihen', async ({ page }) => {
    await openGuest(page)
    await mutate(page, (data, rs) => { data.athletes[0].results = rs }, [result('a', 'sprint_30m', '2026-01-01', 4.2, 'hand_stopwatch'), result('b', 'sprint_30m', '2026-02-01', 4.5, 'light_gate')])
    await page.goto('/ergebnis/b', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('development')).toHaveAttribute('data-stage', 'first')
    await expect(page.getByTestId('development-count')).toContainText('anders gemessen: 1')
  })

  test('K09.3: ohne passende Norm steht die eigene Veränderung da, kein Perzentil', async ({ page }) => {
    await openGuest(page)
    await mutate(page, (data, rs) => { data.athletes[0].results = rs }, [result('a', 'sprint_30m', '2026-01-01', 5.6, 'light_gate', 8), result('b', 'sprint_30m', '2026-02-01', 5.2, 'light_gate', 8)])
    await page.goto('/ergebnis/b', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('development')).toContainText('0,4')
    await expect(page.getByTestId('result-range')).toHaveCount(0)
    await expect(page.locator('main')).not.toContainText(/Perzentil\s*\d|\d+\.\s*Perzentil/)
  })
})

const USER = { id: '99999999-2222-4333-8444-555555555555', email: 'pruef@baseline.test' }
const signIn = (page: Page) =>
  page.addInitScript((u) => {
    localStorage.setItem('kydon.auth', JSON.stringify({ access_token: 'stub', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'stub', user: u }))
  }, USER)

/** Trainerseite gegen einen nachgebildeten Server: `links` Verbindungen (mit Seitengrenze wie dort), eine Zuweisung. */
async function coachServer(page: Page, links: number, row: () => Record<string, unknown>) {
  await signIn(page)
  await page.route('**/*.supabase.co/**', async (route) => {
    const url = new URL(route.request().url())
    const json = (body: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.pathname.includes('/auth/v1/user')) return json(USER)
    if (url.pathname.endsWith('/rpc/coach_plan_progress')) return json([{ session_key: 's-0', day: '2026-11-10', duration_min: 62, rpe: 7, avg_hr: null, max_hr: null, sets: [] }])
    if (url.pathname.includes('/rest/v1/plan_assignments')) return json(url.search.includes('status=in.') ? [] : [row()])
    if (url.pathname.includes('/rest/v1/coach_athlete_links')) {
      const offset = Number(url.searchParams.get('offset') ?? 0)
      const limit = Math.min(Number(url.searchParams.get('limit') ?? 1000), 1000)
      return json(Array.from({ length: links }, (_, i) => ({ athlete_id: `ath-${String(i).padStart(4, '0')}`, athletes: { first_name: 'Profil', last_name: String(i), user_id: `u-${i}` } })).slice(offset, offset + limit))
    }
    return json([])
  })
}
const row = (over: Record<string, unknown> = {}) => ({ id: '11111111-2222-4333-8444-555555555555', athlete_id: 'ath-0000', name: 'Aufbau', status: 'accepted', share_done: true, share_results: false, share_hr: false, share_details: false, share_details_confirmed_at: null, created_at: '2026-11-01T08:00:00Z', payload: { format: 'kydon-plan', version: 1, name: 'Aufbau', weeks: 4, phase: 'BUILD', sessions: [] }, ...over })

async function assignScreen(page: Page) {
  await openDemo(page)
  await mutate(page, (data) => {
    const now = new Date().toISOString()
    data.athletes[0].trainingBlocks = [{ id: 'x', name: 'Aufbau', family: null, disciplineId: null, phase: 'BUILD', startDay: '2026-11-09', weeks: 4, retestMetrics: [], templateId: null, eventDay: null, sessions: [{ id: 's-0', day: 1, weekFrom: 1, weekTo: null, kind: 'open', ruleId: null, ruleVersion: null, primaryIntent: 'AEROBIC_BASE', evidenceStrength: null, evidenceSpecificity: null, plannedDurationMin: 40, highIntensity: false, blocks: [], retestMetric: '', coachModified: false, coachModificationReason: null, removed: false }], completions: [], status: 'active', createdAt: now, updatedAt: now }]
  })
  await page.goto('/plan/zuweisen', { waitUntil: 'domcontentloaded' })
}

test.describe('K10: Trainerübersicht', () => {
  test.skip(!['preview', 'on'].includes(process.env.VITE_TRAINING_PLAN ?? ''), 'Trainingsbereich in diesem Bau aus')
  const AID = '11111111-2222-4333-8444-555555555555'

  test('K10.1: ohne Meldung steht «ausstehend», nicht «verpasst»; unbekannt ist getrennt', async ({ page }) => {
    let shared = true
    await coachServer(page, 1, () => row({ share_done: shared }))
    await assignScreen(page)
    await expect(page.getByTestId(`assignment-need-${AID}`)).toContainText('Ausstehend')
    await expect(page.getByTestId(`assignment-need-${AID}`).locator('svg')).toHaveCount(1)
    await expect(page.getByTestId('assign-list')).not.toContainText(/verpasst/i)
    await page.getByTestId('assign-need-unknown').click()
    await expect(page.getByTestId(`assignment-${AID}`)).toHaveCount(0)
    shared = false
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId(`assignment-need-${AID}`)).toContainText('Unbekannt')
  })

  test('K10.2: nach dem Widerruf verschwinden die Werte, und im Gerätespeicher liegen keine', async ({ page }) => {
    let shared = true
    await coachServer(page, 1, () => row({ share_done: shared }))
    await assignScreen(page)
    await page.getByTestId(`assignment-progress-${AID}`).click()
    await expect(page.getByTestId(`progress-${AID}`)).toContainText('62')
    const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }))
    expect(stored).not.toContain('duration_min')
    expect(stored).not.toContain('2026-11-10')
    shared = false
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await expect(page.getByTestId(`progress-${AID}`)).toHaveCount(0)
    await expect(page.getByTestId(`assignment-need-${AID}`)).toContainText('Unbekannt')
  })

  for (const n of [251, 1001]) {
    test(`K10.3: ${n} Profile stehen vollständig und ohne Doppel in der Liste`, async ({ page }) => {
      test.setTimeout(120_000)
      await coachServer(page, n, () => row())
      await assignScreen(page)
      const chips = page.locator('[data-testid^="assign-athlete-ath-"]')
      await expect(chips.first()).toBeVisible()
      const more = page.getByTestId('assign-athletes').getByTestId('show-more')
      while (await more.count()) await more.dispatchEvent('click')
      await expect(chips).toHaveCount(n)
      const ids = await chips.evaluateAll((l) => l.map((x) => x.getAttribute('data-testid')))
      expect(new Set(ids).size).toBe(n)
    })
  }
})

const gpxFile = (file: string, track: string, points: [number, number, string][]) => ({
  name: file,
  mimeType: 'application/gpx+xml',
  buffer: Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${track}</name><type>running</type><trkseg>${points.map(([a, b, t]) => `<trkpt lat="${a}" lon="${b}"><time>2026-06-10T${t}Z</time></trkpt>`).join('')}</trkseg></trk></gpx>`),
})
const WATCH = gpxFile('uhr.gpx', 'Uhr', [[48.8566, 2.3522, '07:30:00'], [48.857, 2.3525, '07:31:00'], [48.858, 2.3531, '07:33:00']])
const PHONE = gpxFile('telefon.gpx', 'Telefon', [[48.8566, 2.3522, '07:30:00'], [48.8572, 2.3527, '07:31:00'], [48.8583, 2.3534, '07:33:00']])
const activitiesOf = async (page: Page) => (await store(page)).athletes[0].activities as { name: string }[]

test.describe('K11: Import', () => {
  test.beforeEach(async ({ page }) => {
    await openDemo(page)
    await mutate(page, (data) => { data.athletes[0].activities = [] })
    await page.goto('/analyse/laeufe', { waitUntil: 'domcontentloaded' })
  })
  const importFiles = async (page: Page, files: ReturnType<typeof gpxFile>[]) => {
    await page.getByTestId('runs-file').setInputFiles(files)
    await page.getByTestId('runs-apply').click()
  }

  test('K11.1: dieselbe Datei zweimal ergibt eine Einheit', async ({ page }) => {
    await importFiles(page, [WATCH])
    await importFiles(page, [WATCH])
    await expect(page.getByTestId('runs-added')).toBeVisible()
    expect(await activitiesOf(page)).toHaveLength(1)
  })

  test('K11.2: zwei Geräte zur selben Uhrzeit: Vorschau, nichts wird still gelöscht', async ({ page }) => {
    await importFiles(page, [WATCH])
    await page.getByTestId('runs-file').setInputFiles([PHONE])
    await expect(page.getByTestId('runs-similar')).toContainText('Telefon')
    expect(await activitiesOf(page)).toHaveLength(1)
    await page.getByTestId('runs-similar-0').uncheck()
    await page.getByTestId('runs-apply').click()
    expect((await activitiesOf(page)).map((a) => a.name)).toEqual(['Uhr'])
  })

  test('K11.3: bei Teilfehler lässt sich die betroffene Datei einzeln neu wählen', async ({ page }) => {
    await page.getByTestId('runs-file').setInputFiles([WATCH, { name: 'kaputt.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from('<gpx') }])
    await expect(page.getByTestId('runs-failed')).toContainText('kaputt.gpx')
    await page.getByTestId('runs-retry-kaputt.gpx').setInputFiles(gpxFile('kaputt.gpx', 'Zweiter', [[48.9, 2.3, '18:00:00'], [48.901, 2.301, '18:03:00']]))
    await expect(page.getByTestId('runs-failed')).toHaveCount(0)
    await page.getByTestId('runs-apply').click()
    expect((await activitiesOf(page)).map((a) => a.name).sort()).toEqual(['Uhr', 'Zweiter'])
  })
})

test.describe('K12: Ton, Bewegung, ohne Netz', () => {
  test('K12.1: bei reduzierter Bewegung läuft keine Feieranimation; der Schalter wirkt genauso', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openGuest(page)
    await mutate(page, (data, rs) => { data.athletes[0].results = rs }, [result('a', 'sprint_30m', '2026-01-01', 4.6, 'light_gate')])
    await page.goto('/ergebnis/a', { waitUntil: 'domcontentloaded' })
    const core = page.getByTestId('result-core')
    await expect(core).toHaveClass(/k-feier/)
    expect(await core.evaluate((e) => getComputedStyle(e).animationName)).toBe('none')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    expect(await core.evaluate((e) => getComputedStyle(e).animationName)).toBe('k-feier')
    await page.evaluate(() => localStorage.setItem('kydon.anim', 'off'))
    await page.reload({ waitUntil: 'domcontentloaded' })
    expect(await core.evaluate((e) => getComputedStyle(e).animationName)).toBe('none')
  })

  test.describe('Training', () => {
    test.skip(!['preview', 'on'].includes(process.env.VITE_TRAINING_PLAN ?? ''), 'Trainingsbereich in diesem Bau aus')

    test('K12.2: stumm geschaltet ertönt nichts, die Pausenzeit bleibt sichtbar', async ({ page }) => {
      await page.addInitScript(() => {
        const w = window as unknown as { __toene: number }
        w.__toene = 0
        const count = (proto: { start: (...a: never[]) => void }) => {
          const start = proto.start
          proto.start = function (this: unknown, ...a: never[]) {
            w.__toene++
            return start.apply(this as never, a)
          }
        }
        count(OscillatorNode.prototype as never)
        count(AudioBufferSourceNode.prototype as never)
        window.speechSynthesis.speak = (u) => { if (u.text) w.__toene++ }
      })
      await page.clock.install()
      await openDemo(page)
      await page.goto('/profil', { waitUntil: 'domcontentloaded' })
      await page.evaluate(() => { localStorage.setItem('kydon.workout.sound', 'off'); localStorage.setItem('kydon.workout.voice', 'off') })
      await freeExercise(page, 'EX_KB_082_GOBLET_SQUAT', 'Goblet')
      await page.getByTestId('setlog-focus-reps').fill('8')
      await page.getByTestId('setlog-done-set').click()
      await expect(page.getByTestId('rest-clock')).toHaveText(/\d:\d\d/)
      await page.clock.fastForward(600_000)
      await page.clock.runFor(2000)
      await expect(page.getByTestId('setlog-rest-over').or(page.getByTestId('setlog-rest'))).toBeVisible()
      expect(await page.evaluate(() => (window as unknown as { __toene: number }).__toene)).toBe(0)
    })

    test('K12.3: ohne Netz und ohne Video bleiben Text und Satzprotokoll nutzbar', async ({ page, context }) => {
      await page.route(/\.(mp4|webm|webp|jpg|jpeg|png|mp3|m4a|ogg)(\?.*)?$/, (r) => r.abort())
      await openDemo(page)
      await freeExercise(page, 'EX_KB_082_GOBLET_SQUAT', 'Goblet')
      await context.setOffline(true)
      await expect(page.getByTestId('setlog-focus-name')).toContainText('Goblet')
      await page.getByTestId('setlog-focus-reps').fill('8')
      await page.getByTestId('setlog-done-set').click()
      await expect(page.getByTestId('setlog-count')).toHaveText('1')
    })
  })
})

/** Nachgebildeter Server für Teamziele: eine eigene Mitgliedschaft, eine Gruppe; `calls` hält die Schreibaufrufe fest. */
async function teamServer(page: Page) {
  const state = { member: null as null | { goal_id: string; visible: boolean; display_name: string }, weeks: new Map<string, number>(), calls: [] as string[], coach: 'coach' }
  const GOAL = () => ({ id: 'g1', coach_id: state.coach, name: 'Dreimal', target_units: 3 })
  await signIn(page)
  await page.route('**/*.supabase.co/**', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.pathname.includes('/auth/v1/user')) return json(USER)
    const table = /\/rest\/v1\/(team_goal\w*)/.exec(url.pathname)?.[1]
    if (table && req.method() !== 'GET') state.calls.push(`${req.method()} ${table} ${req.postData() ?? ''}`)
    if (table === 'team_goals') {
      const owner = url.searchParams.get('coach_id')?.replace('eq.', '')
      return json(req.method() === 'GET' && (!owner || owner === state.coach) ? [GOAL()] : [])
    }
    if (table === 'team_goal_members') {
      if (req.method() === 'GET') return json(state.member ? [state.member] : [])
      if (req.method() === 'POST') state.member = { goal_id: 'g1', visible: false, display_name: '' }
      if (req.method() === 'PATCH') {
        Object.assign(state.member!, req.postDataJSON())
        if (!state.member!.visible) state.weeks.clear()
      }
      if (req.method() === 'DELETE') { state.member = null; state.weeks.clear() }
      return json([], 201)
    }
    if (table === 'team_goal_weeks') {
      if (req.method() === 'POST') { const r = [req.postDataJSON()].flat()[0]; state.weeks.set(r.user_id, r.units) }
      if (req.method() === 'DELETE') state.weeks.clear()
      return json([], 201)
    }
    if (url.pathname.endsWith('/rpc/linked_to_coach')) return json(true)
    if (url.pathname.endsWith('/rpc/team_goal_board')) return json(state.member?.visible ? [{ display_name: state.member.display_name, units: state.weeks.get(USER.id) ?? null }] : [])
    return json([])
  })
  return state
}

/** Die Prüfläufe starten mit ausgeschaltetem Abgleich; gemeldet wird nur mit eingeschaltetem. */
const abgleichAn = (page: Page) => page.evaluate(() => localStorage.setItem('kydon.sync.enabled', 'on'))

test.describe('K13: Teamziele', () => {
  const join = async (page: Page) => {
    await abgleichAn(page)
    await page.goto('/team-ziel', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('team-goal-join-g1').click()
    await expect(page.getByTestId('team-goal-visible-g1')).toBeVisible()
  }
  const share = async (page: Page) => {
    await page.getByTestId('team-goal-name-g1').fill('Kim')
    await page.getByTestId('team-goal-visible-g1').click()
    await expect(page.getByTestId('team-goal-board-g1')).toContainText('Kim')
  }

  test('K13.1: beigetreten ist privat — nichts wird veröffentlicht', async ({ page }) => {
    const state = await teamServer(page)
    await openDemo(page)
    await join(page)
    await expect(page.getByTestId('team-goal-visible-g1')).not.toBeChecked()
    await expect(page.getByTestId('team-goal-board-g1')).toContainText('Niemand ist sichtbar')
    expect(state.calls.filter((c) => c.includes('team_goal_weeks'))).toEqual([])
    await share(page)
    const sent = state.calls.filter((c) => c.startsWith('POST team_goal_weeks')).at(-1)!
    expect(Object.keys(JSON.parse(sent.slice(sent.indexOf('{')))).sort()).toEqual(['goal_id', 'units', 'user_id', 'week_start'])
  })

  test('K13.2: Austreten entfernt den Beitrag aus der sichtbaren Gruppe', async ({ page }) => {
    const state = await teamServer(page)
    await openDemo(page)
    await join(page)
    await share(page)
    await page.getByTestId('team-goal-leave-g1').click()
    await expect(page.getByTestId('team-goal-join-g1')).toBeVisible()
    await expect(page.getByTestId('team-goal-board-g1')).toHaveCount(0)
    expect(state.weeks.size).toBe(0)
    expect(state.calls.some((c) => c.startsWith('DELETE team_goal_members'))).toBe(true)
  })

  test('K13.3: in der Erholungswoche kein Ziel, kein Verlust und kein Nachholen; nichts wird gemeldet', async ({ page }) => {
    const state = await teamServer(page)
    await openDemo(page)
    await join(page)
    await share(page)
    await page.getByTestId('team-goals-recovery').check()
    await expect(page.getByTestId('team-goal-own-g1')).toHaveText('Erholungswoche: kein Ziel, nichts nachzuholen.')
    await expect(page.getByTestId('team-goal-g1')).not.toContainText(/je Woche|verpasst|verloren|fehlt|aufholen|Serie/i)
    await expect.poll(() => state.weeks.size).toBe(0)
    await expect(page.getByTestId('team-goal-board-g1')).toContainText('–')
  })
})

/* ---------- Befunde der unabhängigen Prüfung (26.12.) ---------- */

/** Kontoinhaber (`isSelf`, ohne Namen) mit einer Einheit; gewählt ist eine betreute Person mit drei Einheiten und Übergangsblock. */
async function zweiProfile(page: Page) {
  await mutate(page, (data) => {
    const now = new Date()
    const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    const unit = (id: string) => ({ id, day, createdAt: now.toISOString(), updatedAt: now.toISOString() })
    const self = data.athletes[0]
    const other = data.athletes[1] ?? { ...JSON.parse(JSON.stringify(self)), id: 'betreut', name: 'Kim Beispiel' }
    data.athletes = [self, other]
    Object.assign(self, { isSelf: true, name: '', workouts: [unit('a')], trainingBlocks: [] })
    Object.assign(other, { isSelf: false, workouts: [unit('b'), unit('c'), unit('d')], trainingBlocks: [{ id: 'bt', family: 'hybrid', disciplineId: 'hyrox', phase: 'TRANSITION', startDay: day, weeks: 2, retestMetrics: [], templateId: null, eventDay: null, sessions: [], completions: [], status: 'active', createdAt: now.toISOString(), updatedAt: now.toISOString() }] })
    data.activeAthleteId = other.id
    data.role = 'coach'
  })
}

test.describe('Befunde: Teamziele', () => {
  test('H1: gezählt und gemeldet wird der Kontoinhaber, nicht das gewählte Profil', async ({ page }) => {
    const state = await teamServer(page)
    state.member = { goal_id: 'g1', visible: true, display_name: 'Kim' }
    await openDemo(page)
    await zweiProfile(page)
    await abgleichAn(page)
    await page.goto('/team-ziel', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('team-goal-own-g1')).toHaveText('Du diese Woche: 1 Einheit')
    await expect(page.getByTestId('team-goals-recovery')).not.toBeChecked()
    await expect.poll(() => [...state.weeks.values()]).toEqual([1])
  })

  test('M3: bei ausgeschaltetem Abgleich wird nichts gemeldet', async ({ page }) => {
    const state = await teamServer(page)
    state.member = { goal_id: 'g1', visible: true, display_name: 'Kim' }
    await openDemo(page)
    await page.evaluate(() => localStorage.setItem('kydon.sync.enabled', 'off'))
    await page.goto('/team-ziel', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('team-goal-board-g1')).toContainText('Kim')
    expect(state.calls.filter((c) => c.startsWith('POST team_goal_weeks'))).toEqual([])
  })

  test('M3: «Serverstand löschen» nimmt auch Teamziele mit', async ({ page }) => {
    const state = await teamServer(page)
    await openGuest(page)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    const panel = page.getByTestId('sync-panel')
    await panel.getByRole('button', { name: 'Serverstand löschen', exact: true }).click()
    state.member = { goal_id: 'g1', visible: true, display_name: 'Kim' }
    state.weeks.set(USER.id, 2)
    await panel.getByRole('alert').getByRole('button').click()
    await expect(page.getByTestId('server-erase')).toBeVisible()
    expect(state.member).toBeNull()
    expect(state.weeks.size).toBe(0)
    expect(state.calls.some((c) => c.startsWith('DELETE team_goals'))).toBe(true)
  })

  test('N3: Ziel löschen fragt nach; eine Namensänderung wird gespeichert', async ({ page }) => {
    const state = await teamServer(page)
    state.member = { goal_id: 'g1', visible: true, display_name: 'Kim' }
    await openDemo(page)
    await page.goto('/team-ziel', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('team-goal-name-g1').fill('Alex')
    await page.getByTestId('team-goal-name-g1').blur()
    await expect.poll(() => state.member?.display_name).toBe('Alex')
    await expect(page.getByTestId('team-goal-board-g1')).toContainText('Alex')
  })

  test('N3: Trainer löscht erst nach Rückfrage', async ({ page }) => {
    const state = await teamServer(page)
    state.coach = USER.id
    await openDemo(page)
    await page.goto('/team-ziel', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('team-goal-delete-g1').click()
    await expect(page.getByTestId('team-goal-delete-confirm-g1')).toBeVisible()
    expect(state.calls.filter((c) => c.startsWith('DELETE'))).toEqual([])
    await page.getByTestId('team-goal-delete-confirm-g1').click()
    await expect.poll(() => state.calls.some((c) => c.startsWith('DELETE team_goals'))).toBe(true)
  })
})

test('N1: «Zuhause» ohne Geräteangabe bietet nur Übungen ohne Gerät an', async ({ page }) => {
  test.skip(!['preview', 'on'].includes(process.env.VITE_TRAINING_PLAN ?? ''), 'Trainingsbereich in diesem Bau aus')
  await openDemo(page)
  await freeExercise(page, 'EX_STR_BAR_001_KNIEBEUGE', 'Back Squat')
  await page.getByTestId('setlog-swap-0').click()
  const options = page.locator('[data-testid^="setlog-option-"]')
  await expect(options.first()).toBeVisible()
  await page.getByTestId('setlog-place-home').click()
  const ids = await options.evaluateAll((l) => l.map((x) => x.getAttribute('data-testid')!.replace('setlog-option-', '')))
  for (const id of ids) expect(registry.find((x) => x.id === id)!.equipment, id).toContain('eq_bodyweight')
})

test('N2: eine nachgereichte Datei lässt abgewählte Dubletten abgewählt', async ({ page }) => {
  await openDemo(page)
  await mutate(page, (data) => { data.athletes[0].activities = [] })
  await page.goto('/analyse/laeufe', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('runs-file').setInputFiles([WATCH])
  await page.getByTestId('runs-apply').click()
  await page.getByTestId('runs-file').setInputFiles([PHONE, { name: 'kaputt.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from('<gpx') }])
  await page.getByTestId('runs-similar-0').uncheck()
  await page.getByTestId('runs-retry-kaputt.gpx').setInputFiles(gpxFile('kaputt.gpx', 'Zweiter', [[48.9, 2.3, '18:00:00'], [48.901, 2.301, '18:03:00']]))
  await expect(page.getByTestId('runs-failed')).toHaveCount(0)
  await expect(page.getByTestId('runs-similar-0')).not.toBeChecked()
  await page.getByTestId('runs-apply').click()
  expect((await activitiesOf(page)).map((a) => a.name).sort()).toEqual(['Uhr', 'Zweiter'])
})

test('N4: 122,25 kg stehen als 122,25 da, nicht gerundet', async ({ page }) => {
  await openGuest(page)
  await mutate(page, (data) => {
    const day = '2026-04-07'
    data.athletes[0].workouts = [{ id: 'a', day, title: 'a', exercises: [{ id: 'a-1', exerciseKey: 'back_squat', customName: '', sets: [{ id: 's', reps: 3, weightKg: 122.25, rir: null }] }], durationMin: null, rpe: null, diarySessionId: null, note: '', createdAt: `${day}T10:00:00.000Z`, updatedAt: `${day}T10:00:00.000Z` }]
  })
  await page.goto('/training', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('best-reps').selectOption('3')
  await expect(page.getByTestId('best-exact-back_squat')).toContainText('122,25 kg')
})
