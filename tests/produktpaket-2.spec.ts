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
