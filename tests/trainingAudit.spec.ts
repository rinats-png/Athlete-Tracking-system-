import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { LibraryExercise, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import type { StoredTrainingBlock, StoredWorkout } from '../src/lib/store/localStore'
import { materializePlan } from '../src/domain/library'
import { applyAdjustment, applySubstitution, canRevert, proposeAdjustment, revertLast } from '../src/domain/adaptation'
import { diaryKindOfSession, ERGOMETER_IDS } from '../src/domain/activeWorkout'
import { customSession, type FreePick } from '../src/domain/freeSession'
import { exportPlan, importPlan, planFileLosses } from '../src/domain/planFile'
import { saveAsTemplate } from '../src/domain/planLibrary'
import { addDays, addExercise, addOwnSession, createOwnBlock, mondayOf, moveOccurrence, occurrences, overrideSession, setRotation, weekChecks } from '../src/domain/trainingBlock'
import { openDemo, PLAN_ON, PLAN_OFF_REASON, PLAN_LIVE } from './helpers'

/**
 * Regressionsfälle zu `docs/sprint/AUDIT-TRAINING.md`, T1–T11: erfasste
 * Sätze, Belastung und Pläne gehen weder verloren noch werden sie falsch.
 */
const dir = new URL('../src/data/library/', import.meta.url)
const exercises = JSON.parse(readFileSync(new URL('exerciseRegistry.json', dir), 'utf8')) as LibraryExercise[]
const index = JSON.parse(readFileSync(new URL('programIndex.json', dir), 'utf8')) as ProgramIndex
const weeksOf = (id: string) => JSON.parse(readFileSync(new URL(`plans/${id}.json`, dir), 'utf8')) as PlanWeek[]

const NOW = '2026-10-27T10:00:00.000Z'
const today = () => new Date().toISOString().slice(0, 10)
const weekday = (d: string) => ((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7) + 1
const SQUAT = 'EX_STR_BAR_001_KNIEBEUGE'
const BENCH = 'EX_STR_BAR_005_BANKDRUCKEN'
const ROWER = 'EX_COND_119_RUDERERGOMETER'
const pick = (exerciseId: string, sets = 3, reps: string | null = '5'): FreePick => ({ exerciseId, name: exercises.find((e) => e.id === exerciseId)!.name, sets, reps })

/** Eigener Block mit Einheiten aus Bibliotheksübungen, alle heute fällig. */
function todayBlock(...units: { id: string; title: string; picks: FreePick[] }[]): StoredTrainingBlock {
  const now = new Date().toISOString()
  let b = createOwnBlock({ id: 'b-audit', name: 'Audit', family: null, disciplineId: null, phase: 'BUILD', weeks: 4, startDay: mondayOf(today()), now })
  b.sessions = units.map((u, i) => ({ ...customSession(u.id, u.title, u.picks), day: ((weekday(today()) - 1 + i) % 7) + 1 }))
  for (const [i, u] of units.entries()) {
    if (i === 0) continue
    const o = occurrences(b).find((x) => x.session.id === u.id && x.week === 1)!
    const r = moveOccurrence(b, u.id, o.planned, today(), today(), now)
    if (!r.ok) throw new Error(r.error)
    b = r.block
  }
  return b
}

const workout = (id: string, day: string, over: Partial<StoredWorkout>): StoredWorkout => ({ id, day, title: '', exercises: [], durationMin: null, rpe: null, diarySessionId: null, note: '', createdAt: NOW, updatedAt: NOW, ...over })
const loggedSet = (id: string, weightKg: number | null, reps: number, kind?: 'warmup' | 'drop') => ({ id, weightKg, reps, rir: null, ...(kind ? { kind } : {}) })

async function seed(page: Page, data: { blocks?: StoredTrainingBlock[]; workouts?: StoredWorkout[]; diary?: unknown[] }) {
  await openDemo(page)
  await page.evaluate((d) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    const a = store.athletes[0]
    if (d.blocks) a.trainingBlocks = d.blocks
    a.workouts = d.workouts ?? []
    if (d.diary) a.diary = d.diary
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, data as Record<string, unknown>)
}
const athlete = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') as string).athletes[0])
const activeData = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.workout.active.v1') ?? 'null'))
const unit = (page: Page, title: string) => page.getByRole('button', { name: title, exact: true })

test.describe('T1: Trainingslog bearbeiten behält die Tagebuch-Einheit', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)

  test('Titel ändern lässt Dauer, RPE und Notiz der Player-Einheit stehen', async ({ page }) => {
    const day = today()
    const diary = [{ id: 'e1', day, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [{ id: 'd1', kind: 'strength', durationMin: 50, rpe: 7, note: 'plan:s-a' }], note: '', createdAt: NOW, updatedAt: NOW }]
    const w = workout('w1', day, { title: 'Plan A', diarySessionId: 'd1', exercises: [{ id: 'x1', exerciseKey: 'back_squat', customName: '', sets: [loggedSet('a', 100, 5)] }] })
    await seed(page, { workouts: [w], diary })
    await page.goto('/training', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('training-list').getByRole('button', { name: /Plan A/ }).first().click()
    await page.getByTestId('workout-editor').locator('input[type="text"]').first().fill('Plan A korrigiert')
    await page.getByTestId('workout-editor').getByRole('button', { name: 'Einheit speichern', exact: true }).click()
    await expect(page.getByTestId('workout-editor')).toHaveCount(0)
    const a = await athlete(page)
    expect(a.workouts[0]).toMatchObject({ title: 'Plan A korrigiert', diarySessionId: 'd1' })
    expect(a.diary.flatMap((e: { sessions: unknown[] }) => e.sessions)).toEqual([expect.objectContaining({ id: 'd1', durationMin: 50, rpe: 7, note: 'plan:s-a' })])
  })
})

test.describe('T2–T4: Sätze im Player gehen weder verloren noch wandern sie', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)
  const two = () => todayBlock({ id: 's-a', title: 'Einheit A', picks: [pick(SQUAT)] }, { id: 's-b', title: 'Einheit B', picks: [pick(BENCH)] })

  test('T2: mit abgehakten Sätzen ist der Wechsel gesperrt, die Sätze bleiben', async ({ page }) => {
    await seed(page, { blocks: [two()] })
    await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
    await unit(page, 'Einheit A').click()
    await page.getByTestId('setlog-0-0-weightKg').fill('100')
    await page.getByTestId('setlog-tick-0-0').click()
    await page.getByTestId('setlog-tick-0-1').click()
    await expect(page.getByTestId('setlog-count')).toContainText('2')
    await expect(unit(page, 'Einheit B')).toBeDisabled()
    await expect(page.getByTestId('player-switch-locked')).toBeVisible()
    await expect(page.getByTestId('setlog-count')).toContainText('2')
    expect((await activeData(page)).data.sets).toHaveLength(2)
    // Haken gelöst: der Wechsel geht wieder, und zurück stehen die Zahlen noch da.
    await page.getByTestId('setlog-tick-0-0').click()
    await page.getByTestId('setlog-tick-0-1').click()
    await unit(page, 'Einheit B').click()
    await expect(page.getByTestId('setlog-name-0')).toContainText('Bankdrücken')
    await unit(page, 'Einheit A').click()
    await expect(page.getByTestId('setlog-0-0-weightKg')).toHaveValue('100')
  })

  test('T2: nach dem Wechsel gehört der Zwischenstand der neuen Einheit und übersteht Neuladen', async ({ page }) => {
    await seed(page, { blocks: [two()] })
    await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
    await unit(page, 'Einheit A').click()
    await unit(page, 'Einheit B').click()
    await expect(page.getByTestId('workout-conflict')).toHaveCount(0)
    await page.getByTestId('setlog-tick-0-0').click()
    await expect.poll(async () => (await activeData(page)).data.sets.length).toBe(1)
    expect((await activeData(page)).path).toContain('s=s-b')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('setlog-name-0')).toContainText('Bankdrücken')
    await expect(page.getByTestId('setlog-count')).toContainText('1')
    await expect(page.getByTestId('workout-conflict')).toHaveCount(0)
  })

  test('T3: ein Ersatz aus Einheit A gilt nicht in Einheit B', async ({ page }) => {
    await seed(page, { blocks: [two()] })
    await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
    await unit(page, 'Einheit A').click()
    await page.getByTestId('setlog-swap-0').click()
    await page.locator('[data-testid^="setlog-option-"]').first().click()
    await expect(page.getByTestId('setlog-swapped-0')).toBeVisible()
    await unit(page, 'Einheit B').click()
    await expect(page.getByTestId('setlog-name-0')).toContainText('Bankdrücken')
    await expect(page.getByTestId('setlog-swapped-0')).toHaveCount(0)
    await unit(page, 'Einheit A').click()
    await expect(page.getByTestId('setlog-swapped-0')).toBeVisible()
  })

  test('T4: Ersetzen behält die erledigten Sätze bei der alten Übung', async ({ page }) => {
    await seed(page, { blocks: [todayBlock({ id: 's-a', title: 'Einheit A', picks: [pick(SQUAT)] })] })
    await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('setlog-0-0-weightKg').fill('100')
    await page.getByTestId('setlog-tick-0-0').click()
    await page.getByTestId('setlog-tick-0-1').click()
    await page.getByTestId('setlog-swap-0').click()
    const option = page.locator('[data-testid^="setlog-option-"]').first()
    const to = ((await option.getAttribute('data-testid')) as string).replace('setlog-option-', '')
    await option.click()
    await expect(page.getByTestId('setlog-count')).toContainText('2')
    await expect(page.getByTestId('setlog-was-0-0')).toContainText('Kniebeuge')
    await page.getByTestId('setlog-tick-0-2').click()
    await expect(page.getByTestId('setlog-count')).toContainText('3')
    await page.getByTestId('player-rpe-6').click()
    await page.getByTestId('player-done').click()
    await expect(page).toHaveURL(/\/plan\/fertig/)
    const c = (await athlete(page)).trainingBlocks[0].completions[0]
    expect(c.sets.map((s: { exerciseId: string; set: number }) => [s.set, s.exerciseId])).toEqual([[1, SQUAT], [2, SQUAT], [3, to]])
    expect(c.sets[0].weightKg).toBe(100)
  })
})

test.describe('T5: Rotation verwirft keinen Abschluss', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)

  test('vorgezogene Einheit, danach weitertrainiert: der Abschluss wird gespeichert', async ({ page }) => {
    const day = today()
    let b = todayBlock({ id: 's-a', title: 'Einheit A', picks: [pick(SQUAT)] })
    b = setRotation(b, true, NOW)
    // Gestern vorgezogen: der Abschluss trägt als Plantermin den damals errechneten Tag — heute.
    b.completions = [{ sessionId: 's-a', day: addDays(day, -1), durationMin: 40, rpe: 6, diarySessionId: null, avgHr: null, maxHr: null, feedback: null, pain: false, planDay: day, sets: [], swaps: [] }]
    await seed(page, { blocks: [b] })
    await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('setlog-tick-0-0').click()
    await page.getByTestId('player-minutes').fill('45')
    await page.getByTestId('player-rpe-7').click()
    await page.getByTestId('player-done').click()
    await expect(page).toHaveURL(/\/plan\/fertig/)
    const a = await athlete(page)
    expect(a.trainingBlocks[0].completions).toHaveLength(2)
    expect(a.trainingBlocks[0].completions[1]).toMatchObject({ day, durationMin: 45, rpe: 7, planDay: null })
    expect(a.diary.flatMap((e: { sessions: { note: string }[] }) => e.sessions).filter((s: { note: string }) => s.note === 'plan:s-a')).toHaveLength(1)
  })

  test('Rotation: Doppel ist nur, was in allem gleich ist; der Bericht zählt beide Einheiten', async () => {
    const { isRecordedCompletion, planDayFor, uniqueCompletions } = await import('../src/domain/trainingBlock')
    const base = setRotation(todayBlock({ id: 's-a', title: 'A', picks: [pick(SQUAT)] }), true, NOW)
    const c = { sessionId: 's-a', day: '2026-10-28', durationMin: 40, rpe: 6, diarySessionId: null, avgHr: null, maxHr: null, feedback: null, pain: false, planDay: null, sets: [], swaps: [] }
    const b = { ...base, completions: [c] }
    expect(planDayFor(b, '2026-11-02', '2026-10-28')).toBeNull()
    expect(isRecordedCompletion(b, c)).toBe(true)
    expect(isRecordedCompletion(b, { ...c, durationMin: 25 })).toBe(false)
    expect(isRecordedCompletion(b, { ...c, day: '2026-10-29' })).toBe(false)
    expect(uniqueCompletions({ ...b, completions: [c, { ...c }, { ...c, durationMin: 25 }] })).toHaveLength(2)
    // Wochenplan unverändert: je Einheit und Plantermin eine.
    const weekly = { ...base, rotation: undefined, completions: [c] }
    expect(planDayFor(weekly, '2026-11-02', '2026-10-28')).toBe('2026-11-02')
    expect(isRecordedCompletion(weekly, { ...c, durationMin: 25 })).toBe(true)
  })
})

// Alle 16 Bibliothekspläne hin und zurück: tests/planFileV2.spec.ts.
test.describe('T6: Export, Vorlage und Zuweisung verfälschen nichts', () => {
  test('was die Grenzen der Datei sprengt, wird abgelehnt statt gekürzt', () => {
    const b = createOwnBlock({ id: 'o', name: 'Zu groß', family: null, disciplineId: null, phase: 'BUILD', weeks: 26, startDay: '2026-10-26', now: NOW })
    const one = customSession('a', 'A', [pick(ROWER, 3, '20 s hart / 40 s locker')])
    b.sessions = Array.from({ length: 121 }, (_, i) => ({ ...one, id: `s${i}`, day: (i % 7) + 1, weekFrom: Math.floor(i / 7) + 1, weekTo: Math.floor(i / 7) + 1 }))
    expect(planFileLosses(b)).toEqual(['limits'])
    expect(() => exportPlan(b)).toThrow('plan_not_representable')
    expect(saveAsTemplate([], b, 'V', () => 'id', NOW)).toEqual({ ok: false, error: 'not_representable' })
  })

  test('Zeitvorgabe einer freien Einheit und Eigenes gehen verlustfrei', () => {
    const free = todayBlock({ id: 's-a', title: 'A', picks: [pick(ROWER, 3, '20 s hart / 40 s locker')] })
    const round = importPlan(exportPlan(free), { newId: () => 'n', now: NOW, startDay: '2026-10-26', disciplineId: null, family: null, trainingAgeYears: null, mode: 'preview' })
    if (!round.ok) throw new Error(round.error)
    expect(round.block.sessions[0].blocks).toEqual(free.sessions[0].blocks)

    const own = createOwnBlock({ id: 'o', name: 'Eigen', family: null, disciplineId: null, phase: 'BUILD', weeks: 4, startDay: '2026-10-26', now: NOW })
    const s = addOwnSession(own, { id: 'a', day: 1, intent: 'MAX_STRENGTH', title: 'Beine', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: true }, NOW)
    if (!s.ok) throw new Error(s.error)
    const e = addExercise(s.block, 'a', { exerciseKey: 'back_squat', name: 'Kniebeuge', sets: 3, reps: 5, load: '80 kg' }, NOW)
    if (!e.ok) throw new Error(e.error)
    expect(planFileLosses(e.block)).toEqual([])
    const back = importPlan(exportPlan(e.block), { newId: () => 'n', now: NOW, startDay: '2026-10-26', disciplineId: null, family: null, trainingAgeYears: null, mode: 'preview' })
    if (!back.ok) throw new Error(back.error)
    expect(back.block.sessions[0]).toMatchObject({ highIntensity: true, blocks: [{ type: 'exercise', exerciseKey: 'back_squat', name: 'Kniebeuge', sets: 3, reps: 5, load: '80 kg' }] })
  })

  test('Bildschirm: Bibliotheksplan exportieren, aus der Datei und aus der Vorlage wieder laden', async ({ page }) => {
    test.skip(!PLAN_ON, PLAN_OFF_REASON)
    const p = index.plans.find((x) => x.plan_id === 'PLN_HYROX_BASE_8W')!
    const block = materializePlan(p, weeksOf(p.plan_id), index, exercises, { id: 'b-lib', startDay: mondayOf(today()), now: new Date().toISOString(), disciplineId: null })
    const vorgaben = (b: StoredTrainingBlock) => b.sessions.map((x) => ({ day: x.day, week: x.weekFrom, kind: x.kind, title: x.title, minutes: x.plannedDurationMin, blocks: x.blocks }))
    const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') as string).athletes[0].trainingBlocks as StoredTrainingBlock[])
    const clear = () =>
      page.evaluate(() => {
        const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
        d.athletes[0].trainingBlocks = []
        localStorage.setItem('kydon.data.v1', JSON.stringify(d))
      })
    await seed(page, { blocks: [block] })
    await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('plan-export').click()])
    const file = readFileSync(await download.path(), 'utf8')
    expect(JSON.parse(file).version).toBe(2)
    await page.getByTestId('save-template-open').click()
    await page.getByTestId('save-template-confirm').click()
    await expect(page.getByTestId('save-template-message')).toContainText('1')

    await clear()
    await page.goto('/plan/eigen', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('plan-import-input').setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(file) })
    if (PLAN_LIVE) {
      // Ungeprüfter Bibliotheksplan: im Betrieb weder aus der Datei noch aus der Vorlage (Regel 11).
      await expect(page.getByTestId('plan-import-error')).toContainText('noch nicht geprüfte')
      expect(await stored()).toHaveLength(0)
      await page.goto('/plan/vorlagen', { waitUntil: 'domcontentloaded' })
      await page.locator('[data-testid^="my-template-use-"]').click()
      await expect(page.getByTestId('my-templates').getByRole('alert')).toContainText('noch nicht geprüfte')
      expect(await stored()).toHaveLength(0)
      return
    }
    await expect(page.getByTestId('plan-import-report')).toContainText(`${block.sessions.length} aus der Bibliothek`)
    let [back] = await stored()
    expect(back).toMatchObject({ libraryPlanId: p.plan_id, libraryVersion: p.version })
    expect(vorgaben(back)).toEqual(vorgaben(block))

    await clear()
    await page.goto('/plan/vorlagen', { waitUntil: 'domcontentloaded' })
    await page.locator('[data-testid^="my-template-use-"]').click()
    await expect(page).toHaveURL(/\/plan\/block/)
    ;[back] = await stored()
    expect(vorgaben(back)).toEqual(vorgaben(block))
  })
})

test.describe('T7: Wochentag einer Serie ändern', () => {
  test('erledigte Wochen bleiben erledigt, mit ihrem damaligen Termin', () => {
    let b = createOwnBlock({ id: 'b', name: '', family: null, disciplineId: null, phase: 'BUILD', weeks: 4, startDay: '2026-10-05', now: NOW })
    const s = addOwnSession(b, { id: 'a', day: 1, intent: 'MAX_STRENGTH', title: 'A', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, NOW)
    if (!s.ok) throw new Error(s.error)
    const done = (day: string, planDay: string | null = null) => ({ sessionId: 'a', day, durationMin: 30, rpe: 6, diarySessionId: null, avgHr: null, maxHr: null, feedback: null, pain: false, planDay, sets: [], swaps: [] })
    b = { ...s.block, completions: [done('2026-10-05'), done('2026-10-14', '2026-10-12')] }
    const o = overrideSession(b, 'a', { day: 3 }, 'Schicht', NOW)
    if (!o.ok) throw new Error(o.error)
    expect(weekChecks(o.block, '2026-10-22').map((w) => [w.done, w.planned])).toEqual([[1, 1], [1, 1], [0, 1]])
    const occ = occurrences(o.block)
    expect(occ.slice(0, 4).map((x) => [x.date, x.done])).toEqual([['2026-10-05', true], ['2026-10-12', true], ['2026-10-21', false], ['2026-10-28', false]])
  })
})

test.describe('T8–T10: Vorbelegung', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)

  test('T8: eine Zeitvorgabe steht im Sekundenfeld, auch wenn die Übungsdatenbank später lädt', async ({ page }) => {
    await seed(page, { blocks: [todayBlock({ id: 's-a', title: 'Einheit A', picks: [pick(ROWER, 2, '30 s')] })] })
    await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('setlog-0-0-durationS')).toHaveValue('30')
    await expect(page.getByTestId('setlog-0-1-durationS')).toHaveValue('30')
  })

  const ownBlock = () => {
    let b = createOwnBlock({ id: 'b-own', name: 'Eigen', family: null, disciplineId: null, phase: 'BUILD', weeks: 4, startDay: mondayOf(today()), now: NOW })
    const s = addOwnSession(b, { id: 'a', day: weekday(today()), intent: 'MAX_STRENGTH', title: 'Beine', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, NOW)
    if (!s.ok) throw new Error(s.error)
    for (const [key, name] of [['back_squat', 'Kniebeuge'], ['hack_squat', 'Hackenschmidt-Kniebeuge']] as const) {
      const e = addExercise(s.block, 'a', { exerciseKey: key, name, sets: 3, reps: 5, load: '' }, NOW)
      if (!e.ok) throw new Error(e.error)
      s.block = e.block
    }
    b = s.block
    return b
  }

  test('T9: die Katalogübung eines eigenen Plans behält ihre Kennung', async ({ page }) => {
    const last = workout('w1', addDays(today(), -7), { exercises: [{ id: 'x1', exerciseKey: 'back_squat', customName: '', sets: [loggedSet('a', 100, 5)] }] })
    await seed(page, { blocks: [ownBlock()], workouts: [last] })
    await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('setlog-0-0-weightKg')).toHaveValue('100')
    await page.getByTestId('setlog-tick-0-0').click()
    await page.getByTestId('setlog-tick-1-0').click()
    await page.getByTestId('player-rpe-7').click()
    await page.getByTestId('player-minutes').fill('40')
    await page.getByTestId('player-done').click()
    await expect(page).toHaveURL(/\/plan\/fertig/)
    const logged = (await athlete(page)).workouts.find((w: StoredWorkout) => w.id !== 'w1')
    expect(logged.exercises.map((e: { exerciseKey: string }) => e.exerciseKey)).toEqual(['back_squat', 'hack_squat'])
  })

  test('T10: der Aufwärmsatz vom letzten Mal wird nicht zum ersten Arbeitssatz', async ({ page }) => {
    const last = workout('w1', addDays(today(), -7), { exercises: [{ id: 'x1', exerciseKey: 'back_squat', customName: '', sets: [loggedSet('a', 40, 8, 'warmup'), loggedSet('b', 100, 5), loggedSet('c', 102.5, 5), loggedSet('d', 105, 5)] }] })
    await seed(page, { blocks: [todayBlock({ id: 's-a', title: 'Einheit A', picks: [pick(SQUAT)] })], workouts: [last] })
    await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
    for (const [n, kg] of [[0, '100'], [1, '102,5'], [2, '105']] as const) await expect(page.getByTestId(`setlog-0-${n}-weightKg`)).toHaveValue(kg)
  })
})

test.describe('T11: Import beachtet die Phase der Regel', () => {
  test('eine Regel ausserhalb ihrer Phase wird nicht als Regel-Einheit angelegt', () => {
    const file = (phase: string) => JSON.stringify({ format: 'kydon-plan', version: 1, name: 'x', weeks: 4, phase, sessions: [{ day: 1, intent: 'VO2MAX', ruleId: 'vo2_4x4' }] })
    const ctx = { newId: () => 'n', now: NOW, startDay: '2026-10-05', disciplineId: 'hyrox', family: 'hybrid' as const, trainingAgeYears: 5, mode: 'preview' as const }
    const taper = importPlan(file('TAPER'), ctx)
    if (!taper.ok) throw new Error(taper.error)
    expect(taper.block.sessions[0]).toMatchObject({ kind: 'own', ruleId: null, evidenceStrength: null })
    expect(taper.report).toMatchObject({ fromRules: 0, unknownRules: 1 })
    const build = importPlan(file('BUILD'), ctx)
    expect(build.ok && build.block.sessions[0].kind).toBe('rule')
  })
})

test.describe('T12: ein zweites «Rückgängig» wendet nichts wieder an', () => {
  test('Rücknahmen gehen rückwärts durch den Verlauf und enden beim Ausgangsplan', () => {
    const p = index.plans.find((x) => x.plan_id === 'PLN_STR_BASE_8W')!
    const start = materializePlan(p, weeksOf(p.plan_id), index, exercises, { id: 'b', startDay: '2026-10-26', now: NOW, disciplineId: null })
    let b = applyAdjustment(start, proposeAdjustment(start, -10, index.methodRules, '2026-10-26'), { id: 'a1', now: NOW, source: 'manual' })
    const once = b.sessions
    expect(once).not.toEqual(start.sessions)
    // Zweiter Schritt an einer anderen Stellgröße (Sätze).
    b = applyAdjustment(b, proposeAdjustment(b, -20, index.methodRules, '2026-10-26'), { id: 'a2', now: NOW, source: 'manual' })
    expect(b.sessions).not.toEqual(once)
    b = revertLast(b, { now: NOW })
    expect(b.sessions).toEqual(once)
    b = revertLast(b, { now: NOW })
    expect(b.sessions).toEqual(start.sessions)
    expect(canRevert(b)).toBe(false)
    expect(revertLast(b, { now: NOW })).toBe(b)
  })

  test('die Rücknahme eines Übungsersatzes steht mit 0 % im Verlauf', () => {
    const p = index.plans.find((x) => x.plan_id === 'PLN_STR_BASE_8W')!
    const start = materializePlan(p, weeksOf(p.plan_id), index, exercises, { id: 'b', startDay: '2026-10-26', now: NOW, disciplineId: null })
    const first = start.sessions[0].blocks[0]
    if (first.type !== 'library_exercise') throw new Error('keine Übung')
    const swapped = applySubstitution(start, { from: first.exerciseId, fromName: first.name, to: BENCH, toName: 'Bankdrücken' }, { id: 's1', now: NOW, today: '2026-10-26' })
    const back = revertLast(swapped, { now: NOW })
    expect(back.sessions[0].blocks[0]).toMatchObject({ exerciseId: first.exerciseId })
    expect(back.adjustments.at(-1)!.intentPct).toBe(0)
  })

  test('Bildschirm: nach der letzten Rücknahme ist der Knopf weg', async ({ page }) => {
    test.skip(!PLAN_ON, PLAN_OFF_REASON)
    const p = index.plans.find((x) => x.plan_id === 'PLN_STR_BASE_8W')!
    const start = materializePlan(p, weeksOf(p.plan_id), index, exercises, { id: 'b', startDay: mondayOf(today()), now: new Date().toISOString(), disciplineId: null })
    const changed = applyAdjustment(start, proposeAdjustment(start, -10, index.methodRules, mondayOf(today())), { id: 'a1', now: new Date().toISOString(), source: 'manual' })
    await seed(page, { blocks: [changed] })
    await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('adjust-revert').click()
    await expect(page.getByTestId('adjust-history')).toBeVisible()
    await expect(page.getByTestId('adjust-revert')).toHaveCount(0)
  })
})

test.describe('T13: freie Ausdauereinheit', () => {
  test('nur Ergometer ist Ausdauer, jede Mischung bleibt Kraft', () => {
    expect(diaryKindOfSession(customSession('a', 'Rudern', [pick(ROWER, 3, '5 min')]))).toBe('endurance')
    expect(diaryKindOfSession(customSession('a', 'Gemischt', [pick(ROWER), pick(SQUAT)]))).toBe('strength')
    expect(diaryKindOfSession(customSession('a', 'Kraft', [pick(SQUAT)]))).toBe('strength')
    // Die Liste der Ergometer ist die der Übungsdatenbank.
    expect([...ERGOMETER_IDS].sort()).toEqual(exercises.filter((e) => e.parameters.includes('pace_optional')).map((e) => e.id).sort())
  })

  test('Bildschirm: eine Ruder-Einheit steht als Ausdauer im Tagebuch', async ({ page }) => {
    test.skip(!PLAN_ON, PLAN_OFF_REASON)
    await seed(page, {})
    await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('free-search').fill('Ruderergometer')
    await page.getByTestId(`free-add-${ROWER}`).click()
    await page.getByTestId('free-build-start').click()
    await page.getByTestId('setlog-stage-close').click()
    await page.getByTestId('free-minutes').fill('30')
    await page.getByTestId('free-rpe-5').click()
    await page.getByTestId('free-save').click()
    await expect(page.getByTestId('workout-summary')).toBeVisible()
    const diary = (await athlete(page)).diary as { sessions: { kind: string }[] }[]
    expect(diary.flatMap((e) => e.sessions).at(-1)!.kind).toBe('endurance')
  })
})
