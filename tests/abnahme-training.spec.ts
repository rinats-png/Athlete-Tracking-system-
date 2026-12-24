import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { LibraryExercise, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import type { StoredTrainingBlock, StoredWorkout } from '../src/lib/store/localStore'
import { libraryPlanUsable, materializePlan } from '../src/domain/library'
import { withheldReason } from '../src/domain/withheldPlans'
import { isReviewed } from '../src/domain/trainingRules'
import { customSession, type FreePick } from '../src/domain/freeSession'
import { addDays, addExercise, addOwnSession, createOwnBlock, mondayOf, moveOccurrence, occurrences } from '../src/domain/trainingBlock'
import { TRAINING_RULES } from '../src/data/trainingRules'
import { exportPlan } from '../src/domain/planFile'
import { blocksFor, familyOfDiscipline } from '../src/domain/trainingPlan'
import { openDemo, PLAN_ON, PLAN_OFF_REASON, PLAN_LIVE } from './helpers'
import { netz } from './ohneNetz'

/**
 * Unabhängige Abnahme A10: Trainingsfehler T1 bis T11 (Auftrag F.7,
 * `docs/sprint/AUDIT-TRAINING.md`), in der Oberfläche nachgestellt. Geprüft
 * wird jeweils der Gerätespeicher (`kydon.data.v1`).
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
const SHOTS = '/tmp/claude-0/s/479909395648/scratchpad/bilder/A10'
const pick = (exerciseId: string, sets = 3, reps: string | null = '5'): FreePick => ({ exerciseId, name: exercises.find((e) => e.id === exerciseId)!.name, sets, reps })

/** Eigener Block aus Bibliotheksübungen, alle Einheiten heute fällig. */
function todayBlock(...units: { id: string; title: string; picks: FreePick[] }[]): StoredTrainingBlock {
  const now = new Date().toISOString()
  let b = createOwnBlock({ id: 'b-abn', name: 'Abnahme', family: null, disciplineId: null, phase: 'BUILD', weeks: 4, startDay: mondayOf(today()), now })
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
/** Eigener Plan mit einer leeren eigenen Einheit `s-a`. */
function ownBlock(): StoredTrainingBlock {
  const b = createOwnBlock({ id: 'b-own', name: 'Eigen', family: null, disciplineId: null, phase: 'BUILD', weeks: 4, startDay: mondayOf(today()), now: NOW })
  const r = addOwnSession(b, { id: 's-a', day: 2, intent: 'MAX_STRENGTH', title: 'Beine', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, NOW)
  if (!r.ok) throw new Error(r.error)
  return r.block
}
const workout = (id: string, day: string, over: Partial<StoredWorkout>): StoredWorkout => ({ id, day, title: '', exercises: [], durationMin: null, rpe: null, diarySessionId: null, note: '', createdAt: NOW, updatedAt: NOW, ...over })
const logged = (id: string, weightKg: number | null, reps: number, kind?: 'warmup' | 'drop') => ({ id, weightKg, reps, rir: null, ...(kind ? { kind } : {}) })

async function seed(page: Page, data: { blocks?: StoredTrainingBlock[]; workouts?: StoredWorkout[] } = {}) {
  await openDemo(page)
  await page.evaluate((d) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    const a = store.athletes[0]
    a.trainingBlocks = d.blocks ?? []
    a.workouts = d.workouts ?? []
    a.diary = []
    localStorage.removeItem('kydon.workout.active.v1')
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, data as Record<string, unknown>)
}
const athlete = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') as string).athletes[0])
const diarySessions = async (page: Page) => (await athlete(page)).diary.flatMap((e: { day: string; sessions: Record<string, unknown>[] }) => e.sessions.map((s) => ({ day: e.day, ...s })))
const activeData = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.workout.active.v1') ?? 'null'))
const go = (page: Page, path: string) => page.goto(path, { waitUntil: 'domcontentloaded' })
const unit = (page: Page, title: string) => page.getByRole('button', { name: title, exact: true })

/** Freie Einheit ganz über die Oberfläche zusammenstellen und starten. */
async function buildFree(page: Page, title: string, exerciseIds: string[]) {
  await go(page, '/plan/frei/neu')
  await page.getByTestId('free-name').fill(title)
  for (const id of exerciseIds) {
    await page.getByTestId('free-search').fill(exercises.find((e) => e.id === id)!.name)
    await page.getByTestId(`free-add-${id}`).click()
  }
  await page.getByTestId('free-build-start').click()
  await expect(page.getByTestId('free-player')).toBeVisible()
  // Start öffnet das Satz-Vollbild; zurück zur Karte.
  const close = page.getByTestId('setlog-stage-close')
  if (await close.first().isVisible().catch(() => false)) await close.first().click()
}
/** Trainingslog: Eintrag öffnen, `fn` anwenden, speichern. */
async function editLog(page: Page, name: RegExp, fn: () => Promise<void>) {
  await go(page, '/training')
  await page.getByTestId('training-list').getByRole('button', { name }).first().click()
  await fn()
  await page.getByTestId('workout-editor').getByRole('button', { name: 'Einheit speichern', exact: true }).click()
  await expect(page.getByTestId('workout-editor')).toHaveCount(0)
}
const titleField = (page: Page) => page.getByTestId('workout-editor').locator('input[type="text"]').first()

test.describe('A10 Oberfläche', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('kydon.workout.startCard', 'on'))
  })

  test.describe('T1 Trainingslog bearbeiten', () => {
    test('freie Einheit: mehrfach ändern, Komma-Gewicht, Dauer und RPE nachtragen, Datum ändern', async ({ page }) => {
      await seed(page)
      await buildFree(page, 'Frei Kraft', [SQUAT])
      await page.getByTestId('setlog-0-0-weightKg').fill('102,5')
      await page.getByTestId('setlog-0-0-reps').fill('5')
      await page.getByTestId('setlog-tick-0-0').click()
      await page.getByTestId('free-minutes').fill('50')
      await page.getByTestId('free-rpe-7').click()
      await page.getByTestId('free-save').click()
      await expect(page.getByTestId('workout-summary')).toBeVisible()
      await expect(page.getByTestId('summary-sets')).toContainText('1')
      await expect(page.getByTestId('summary-duration')).toContainText('50')
      let a = await athlete(page)
      expect(a.workouts).toHaveLength(1)
      expect(a.workouts[0].exercises[0].sets[0]).toMatchObject({ weightKg: 102.5, reps: 5 })
      const [d0] = await diarySessions(page)
      expect(d0).toMatchObject({ kind: 'strength', durationMin: 50, rpe: 7, note: 'frei:Frei Kraft' })

      for (const n of [1, 2, 3]) {
        await editLog(page, /Frei Kraft/, async () => {
          await titleField(page).fill(`Frei Kraft ${n}`)
          await page.getByTestId('workout-editor').getByLabel('Satz 1: Gewicht').fill(`${100 + n},5`)
        })
        a = await athlete(page)
        expect(a.workouts[0]).toMatchObject({ title: `Frei Kraft ${n}`, diarySessionId: d0.id })
        expect(a.workouts[0].exercises[0].sets[0].weightKg).toBe(100.5 + n)
        expect(await diarySessions(page)).toEqual([d0])
      }

      // RPE nachtragen/ändern und Dauer setzen: dieselbe Einheit, neue Werte.
      await editLog(page, /Frei Kraft/, async () => {
        await page.getByTestId('workout-editor').getByRole('radio', { name: /: 9$/ }).click()
        const slider = page.getByTestId('workout-editor').locator('input[type="range"]')
        await slider.fill('65')
      })
      expect(await diarySessions(page)).toEqual([{ ...d0, durationMin: 65, rpe: 9 }])

      // Datum ändern: die Tagebuch-Einheit zieht mit, keine zweite bleibt zurück.
      const yesterday = addDays(today(), -1)
      await editLog(page, /Frei Kraft/, async () => {
        await page.getByTestId('workout-editor').locator('input[type="date"]').fill(yesterday)
      })
      expect(await diarySessions(page)).toEqual([{ ...d0, day: yesterday, durationMin: 65, rpe: 9 }])
    })

    test('Planeinheit: abschliessen, im Log korrigieren, Last bleibt; Erledigung bleibt genau einmal', async ({ page }) => {
      await seed(page, { blocks: [todayBlock({ id: 's-a', title: 'Einheit A', picks: [pick(SQUAT)] })] })
      await go(page, '/plan/heute')
      await page.getByTestId('setlog-0-0-weightKg').fill('100')
      await page.getByTestId('setlog-tick-0-0').click()
      await page.getByTestId('player-minutes').fill('45')
      await page.getByTestId('player-rpe-8').click()
      await page.getByTestId('player-done').click()
      await expect(page).toHaveURL(/\/plan\/fertig/)
      const [d0] = await diarySessions(page)
      expect(d0).toMatchObject({ durationMin: 45, rpe: 8, note: 'plan:s-a' })
      await editLog(page, /Einheit A/, async () => {
        await page.getByTestId('workout-editor').getByLabel('Satz 1: Gewicht').fill('110')
      })
      expect(await diarySessions(page)).toEqual([d0])
      const a = await athlete(page)
      expect(a.trainingBlocks[0].completions).toHaveLength(1)
      expect(a.workouts[0].exercises[0].sets[0].weightKg).toBe(110)
    })

    test('Beobachtung: Löschen eines Plan-Eintrags im Log nimmt die Last mit, der Plan bleibt «erledigt»', async ({ page }) => {
      await seed(page, { blocks: [todayBlock({ id: 's-a', title: 'Einheit A', picks: [pick(SQUAT)] })] })
      await go(page, '/plan/heute')
      await page.getByTestId('setlog-tick-0-0').click()
      await page.getByTestId('player-minutes').fill('45')
      await page.getByTestId('player-rpe-8').click()
      await page.getByTestId('player-done').click()
      await expect(page).toHaveURL(/\/plan\/fertig/)
      // Erst die Seite selbst abwarten: sonst bricht der Wechsel dorthin den nächsten Aufruf ab.
      await expect(page.locator('main h1').first()).toBeVisible()
      await go(page, '/training')
      await page.getByRole('button', { name: /löschen: Einheit A/i }).click()
      const a = await athlete(page)
      test.info().annotations.push({ type: 'IST', description: `nach Löschen: workouts=${a.workouts.length} diary=${(await diarySessions(page)).length} completions=${a.trainingBlocks[0].completions.length}` })
      expect(a.workouts).toHaveLength(0)
      expect(a.trainingBlocks[0].completions).toHaveLength(1)
    })
  })

  test.describe('T2/T3 Wechsel zwischen offenen Einheiten', () => {
    const three = () => todayBlock({ id: 's-a', title: 'Einheit A', picks: [pick(SQUAT)] }, { id: 's-b', title: 'Einheit B', picks: [pick(BENCH)] }, { id: 's-c', title: 'Einheit C', picks: [pick(SQUAT, 2, '8')] })

    test('Neuladen mitten im Satz behält Eingaben und Haken', async ({ page }) => {
      await seed(page, { blocks: [three()] })
      await go(page, '/plan/heute')
      await unit(page, 'Einheit A').click()
      await page.getByTestId('setlog-0-0-weightKg').fill('100')
      await page.getByTestId('setlog-tick-0-0').click()
      await page.getByTestId('setlog-0-1-weightKg').fill('102,5')
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(page.getByTestId('setlog-count')).toContainText('1')
      await expect(page.getByTestId('setlog-0-1-weightKg')).toHaveValue('102,5')
      await expect(unit(page, 'Einheit B')).toBeDisabled()
    })

    test('ohne Haken: Eingaben je Einheit, auch über drei; mit Haken gesperrt; Entsperren nach Abwählen', async ({ page }) => {
      await seed(page, { blocks: [three()] })
      await go(page, '/plan/heute')
      await unit(page, 'Einheit A').click()
      await page.getByTestId('setlog-0-0-weightKg').fill('101')
      await unit(page, 'Einheit B').click()
      await expect(page.getByTestId('setlog-name-0')).toContainText('Bankdrücken')
      await expect(page.getByTestId('setlog-0-0-weightKg')).toHaveValue('')
      await page.getByTestId('setlog-0-0-weightKg').fill('60')
      await unit(page, 'Einheit C').click()
      await expect(page.getByTestId('setlog-0-0-weightKg')).toHaveValue('')
      await unit(page, 'Einheit A').click()
      await expect(page.getByTestId('setlog-0-0-weightKg')).toHaveValue('101')
      await unit(page, 'Einheit B').click()
      await expect(page.getByTestId('setlog-0-0-weightKg')).toHaveValue('60')
      await page.getByTestId('setlog-tick-0-0').click()
      for (const n of ['Einheit A', 'Einheit C']) await expect(unit(page, n)).toBeDisabled()
      await page.getByTestId('setlog-tick-0-0').click()
      await unit(page, 'Einheit A').click()
      await expect(page.getByTestId('setlog-0-0-weightKg')).toHaveValue('101')
      expect((await activeData(page)).data.sets).toHaveLength(0)
      await page.getByTestId('setlog-tick-0-0').click()
      await page.getByTestId('player-minutes').fill('30')
      await page.getByTestId('player-rpe-6').click()
      await page.getByTestId('player-done').click()
      await expect(page).toHaveURL(/\/plan\/fertig/)
      const done = (await athlete(page)).trainingBlocks[0].completions
      expect(done).toHaveLength(1)
      expect(done[0]).toMatchObject({ sessionId: 's-a', sets: [expect.objectContaining({ exerciseId: SQUAT, weightKg: 101 })] })
    })

    test('T3: Ersatz in A gilt nicht in B; bleibt in A nach Hin und Zurück und nach Neuladen', async ({ page }) => {
      await seed(page, { blocks: [three()] })
      await go(page, '/plan/heute')
      await unit(page, 'Einheit A').click()
      await page.getByTestId('setlog-swap-0').click()
      const option = page.locator('[data-testid^="setlog-option-"]').first()
      const id = (await option.getAttribute('data-testid'))!.replace('setlog-option-', '')
      await option.click()
      const name = await page.getByTestId('setlog-name-0').textContent()
      expect(id).not.toBe(SQUAT)
      await unit(page, 'Einheit B').click()
      await expect(page.getByTestId('setlog-name-0')).toContainText('Bankdrücken')
      await expect(page.getByTestId('setlog-swapped-0')).toHaveCount(0)
      await unit(page, 'Einheit C').click()
      await expect(page.getByTestId('setlog-swapped-0')).toHaveCount(0)
      await unit(page, 'Einheit A').click()
      await expect(page.getByTestId('setlog-name-0')).toHaveText(name!)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(page.getByTestId('setlog-name-0')).toHaveText(name!)
    })
  })

  test('T4: zweimal ersetzen und zurücktauschen — jeder Satz bleibt bei seiner Übung', async ({ page }) => {
    await seed(page, { blocks: [todayBlock({ id: 's-a', title: 'Einheit A', picks: [pick(SQUAT, 4)] })] })
    await go(page, '/plan/heute')
    const tick = async (n: number, kg: string) => {
      await page.getByTestId(`setlog-0-${n}-weightKg`).fill(kg)
      await page.getByTestId(`setlog-tick-0-${n}`).click()
    }
    const swap = async (nth: number) => {
      await page.getByTestId('setlog-swap-0').click()
      const option = page.locator('[data-testid^="setlog-option-"]').nth(nth)
      const id = (await option.getAttribute('data-testid'))!.replace('setlog-option-', '')
      await option.click()
      return id
    }
    await tick(0, '100')
    await tick(1, '105')
    const first = await swap(0)
    await expect(page.getByTestId('setlog-count')).toContainText('2')
    await tick(2, '40')
    const second = await swap(1)
    expect(new Set([SQUAT, first, second]).size).toBe(3)
    await expect(page.getByTestId('setlog-count')).toContainText('3')
    await tick(3, '20')
    // Zurücktauschen: die Kniebeuge-Sätze gehören wieder zur gezeigten Übung.
    await page.getByTestId('setlog-swap-0').click()
    await page.getByTestId('setlog-unswap-0').click()
    await expect(page.getByTestId('setlog-count')).toContainText('4')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('setlog-count')).toContainText('4')
    await page.getByTestId('player-minutes').fill('40')
    await page.getByTestId('player-rpe-7').click()
    await page.getByTestId('player-done').click()
    await expect(page).toHaveURL(/\/plan\/fertig/)
    const sets = (await athlete(page)).trainingBlocks[0].completions[0].sets
    expect(sets.map((s: { exerciseId: string; weightKg: number }) => [s.exerciseId, s.weightKg])).toEqual([[SQUAT, 100], [SQUAT, 105], [first, 40], [second, 20]])
  })

  test.describe('T5 Rotation', () => {
    test('zwölf Abschlüsse über Tage, mit Vorziehen und Doppeltipp: jeder genau einmal', async ({ page }) => {
      test.setTimeout(240_000)
      await page.clock.install()
      await page.clock.resume()
      const now = new Date().toISOString()
      let b = createOwnBlock({ id: 'b-rot', name: 'Rot', family: null, disciplineId: null, phase: 'BUILD', weeks: 8, startDay: mondayOf(today()), now })
      b.sessions = [{ ...customSession('s-a', 'Einheit A', [pick(SQUAT, 1)]), day: 1 }, { ...customSession('s-b', 'Einheit B', [pick(BENCH, 1)]), day: 2 }]
      b = { ...b, rotation: true }
      await seed(page, { blocks: [b] })
      let day = today()
      for (let k = 1; k <= 12; k++) {
        await go(page, '/plan/start')
        const links = page.locator('[data-testid^="start-occ-"]')
        await expect(links.first()).toBeVisible()
        // Jedes dritte Mal die zweite angebotene Einheit vorziehen.
        await links.nth(k % 3 === 0 ? 1 : 0).click()
        await expect(page.getByTestId('session-player')).toBeVisible()
        await page.getByTestId('setlog-tick-0-0').click()
        await page.getByTestId('player-minutes').fill('30')
        await page.getByTestId('player-rpe-6').click()
        await page.getByTestId('player-done').dblclick()
        await expect(page).toHaveURL(/\/plan\/fertig/)
        const a = await athlete(page)
        expect([a.trainingBlocks[0].completions.length, a.workouts.length, (await diarySessions(page)).length], `Abschluss ${k}`).toEqual([k, k, k])
        day = addDays(day, k % 4 === 0 ? 3 : 1)
        await page.clock.setSystemTime(new Date(`${day}T10:00:00Z`))
      }
    })

    for (const gapMs of [0, 120]) {
      test(`Freie Einheit: Doppeltipp (${gapMs} ms) auf Speichern ergibt genau eine Tagebuch-Einheit`, async ({ page }) => {
        await seed(page)
        await buildFree(page, 'Doppel', [SQUAT])
        await page.getByTestId('setlog-0-0-reps').fill('5')
        await page.getByTestId('setlog-tick-0-0').click()
        await page.getByTestId('free-minutes').fill('20')
        await page.getByTestId('free-rpe-5').click()
        await page.getByTestId('free-save').dblclick({ delay: gapMs / 2 }).catch(() => {})
        await expect(page.getByTestId('workout-summary')).toBeVisible()
        const n = [(await athlete(page)).workouts.length, (await diarySessions(page)).length]
        test.info().annotations.push({ type: 'IST', description: `workouts/diary=${n}` })
        expect(n).toEqual([1, 1])
      })
    }
  })

  test.describe('T7 Wochentag einer Serie ändern', () => {
    test('mehrfach ändern: vergangene Wochen bleiben erledigt, nichts doppelt', async ({ page }) => {
      const start = addDays(mondayOf(today()), -21)
      let b = createOwnBlock({ id: 'b-t7', name: 'T7', family: null, disciplineId: null, phase: 'BUILD', weeks: 6, startDay: start, now: NOW })
      b.sessions = [{ ...customSession('s-a', 'Montag', [pick(SQUAT)]), day: 1 }]
      b.completions = [0, 7, 14].map((o) => ({ sessionId: 's-a', day: addDays(start, o), durationMin: 30, rpe: 6, diarySessionId: null, avgHr: null, maxHr: null, feedback: null, pain: false, planDay: null, sets: [], swaps: [] }))
      await seed(page, { blocks: [b] })
      await go(page, '/plan/block')
      const weeks = async () => Promise.all([1, 2, 3].map((w) => page.getByTestId(`block-check-${w}`).locator('.readout').textContent()))
      const before = await weeks()
      expect(before.every((x) => /1\D+1/.test(x!)), `Ausgang ${before}`).toBe(true)
      for (const day of ['3', '7', '2', '5', '1']) {
        await page.getByTestId('block-edit-open-s-a').click()
        await page.getByTestId('block-edit-day').selectOption(day)
        await page.getByTestId('block-edit-reason').fill(`Tag ${day}`)
        await page.getByTestId('block-edit-move').click()
        await expect(page.getByTestId('block-edit')).toHaveCount(0)
        expect(await weeks(), `Tag ${day}`).toEqual(before)
      }
      const a = await athlete(page)
      expect(a.trainingBlocks[0].completions).toEqual(b.completions)
      await go(page, '/plan/heute?s=s-a&d=' + addDays(start, 0))
      await expect(page.getByTestId('set-logger')).toHaveCount(0)
    })
  })

  test('T8: Zeit- und Streckenvorgaben stehen in den Feldern, auch nach Neuladen', async ({ page }) => {
    const has = (e: LibraryExercise, ...k: string[]) => k.every((x) => e.parameters.includes(x))
    const timed = exercises.find((e) => has(e, 'duration_s') && !e.parameters.includes('reps'))!
    const carry = exercises.find((e) => has(e, 'distance_m', 'load_kg') && !e.parameters.includes('reps'))!
    await seed(page, { blocks: [todayBlock({ id: 's-a', title: 'Zeit', picks: [pick(timed.id, 2, '30 s'), pick(carry.id, 2, '20 m'), pick(timed.id, 1, '2 min')] })] })
    await go(page, '/plan/heute')
    await expect(page.getByTestId('setlog-0-0-durationS')).toHaveValue('30')
    await expect(page.getByTestId('setlog-0-1-durationS')).toHaveValue('30')
    await expect(page.getByTestId('setlog-1-0-distanceM')).toHaveValue('20')
    await expect(page.getByTestId('setlog-2-0-durationS')).toHaveValue('120')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('setlog-0-0-durationS')).toHaveValue('30')
    await expect(page.getByTestId('setlog-1-0-distanceM')).toHaveValue('20')
    await page.getByTestId('setlog-tick-0-0').click()
    await page.getByTestId('setlog-tick-1-0').click()
    await page.getByTestId('player-minutes').fill('15')
    await page.getByTestId('player-rpe-4').click()
    await page.getByTestId('player-done').click()
    await expect(page).toHaveURL(/\/plan\/fertig/)
    const a = await athlete(page)
    expect(a.trainingBlocks[0].completions[0].sets).toEqual([expect.objectContaining({ durationS: 30, reps: null }), expect.objectContaining({ distanceM: 20, reps: null })])
    expect(a.workouts[0].exercises.map((x: { sets: unknown[] }) => x.sets[0])).toEqual([expect.objectContaining({ durationS: 30 }), expect.objectContaining({ distanceM: 20 })])
  })

  test('T8 im Bibliotheksplan «Basiskraft 8 Wochen»: Unterarmstütz «30 s» hat ein Sekundenfeld mit 30 und landet im Trainingslog', async ({ page }) => {
    const p = index.plans.find((x) => x.plan_id === 'PLN_STR_BASE_8W')!
    const block = materializePlan(p, weeksOf(p.plan_id), index, exercises, { id: 'b-bib', startDay: mondayOf(today()), now: new Date().toISOString(), disciplineId: null })
    const first = block.sessions[0]
    const at = first.blocks.findIndex((b) => b.type === 'library_exercise' && b.exerciseId === 'EX_CORE_107_UNTERARMSTUTZ')
    expect(at).toBeGreaterThanOrEqual(0)
    block.sessions = [{ ...first, day: weekday(today()), blocks: [first.blocks[at]] }]
    await seed(page, { blocks: [block] })
    await go(page, '/plan/heute')
    await expect(page.getByTestId('setlog-name-0')).toContainText('Unterarmst')
    await page.screenshot({ path: `${SHOTS}/t8-unterarmstuetz.png`, fullPage: true })
    await page.getByTestId('setlog-tick-0-0').click()
    await page.getByTestId('player-minutes').fill('10')
    await page.getByTestId('player-rpe-4').click()
    const seconds = await page.getByTestId('setlog-0-0-durationS').count()
    await page.getByTestId('player-done').click()
    await expect(page).toHaveURL(/\/plan\/fertig/)
    const a = await athlete(page)
    test.info().annotations.push({ type: 'IST', description: `Sekundenfeld=${seconds} Erledigung=${JSON.stringify(a.trainingBlocks[0].completions[0].sets)} workouts=${a.workouts.length}` })
    expect(seconds).toBe(1)
    expect(a.workouts[0]?.exercises[0].sets[0]).toMatchObject({ durationS: 30 })
  })

  test('T9: Katalogübung im eigenen Plan (über die Oberfläche) behält Kennung; nächste Woche steht das Gewicht da', async ({ page }) => {
    await page.clock.install()
    await page.clock.resume()
    await seed(page)
    await go(page, '/plan/eigen')
    await page.getByTestId('own-name').fill('Eigen')
    await page.getByTestId('own-create-button').click()
    await page.getByTestId('own-day').selectOption(String(weekday(today())))
    await page.getByTestId('own-title').fill('Beine')
    await page.getByTestId('own-add-button').click()
    const sid = (await athlete(page)).trainingBlocks[0].sessions[0].id
    await page.getByTestId(`own-ex-search-${sid}`).fill('Kniebeuge')
    await page.getByTestId(`own-ex-hit-back_squat`).click()
    await page.getByTestId(`own-ex-sets-${sid}`).fill('2')
    await page.getByTestId(`own-ex-reps-${sid}`).fill('5')
    await page.getByTestId(`own-ex-add-${sid}`).click()
    // Der Plan beginnt am nächsten Montag: Uhr dorthin, dann trainieren, dann eine Woche weiter.
    const start = (await athlete(page)).trainingBlocks[0].startDay
    const first = addDays(start, weekday(today()) - 1)
    await page.clock.setSystemTime(new Date(`${first}T10:00:00Z`))
    await go(page, '/plan/heute')
    await page.getByTestId('setlog-0-0-weightKg').fill('100')
    await page.getByTestId('setlog-tick-0-0').click()
    await page.getByTestId('player-minutes').fill('30')
    await page.getByTestId('player-rpe-6').click()
    await page.getByTestId('player-done').click()
    await expect(page).toHaveURL(/\/plan\/fertig/)
    const a = await athlete(page)
    expect(a.trainingBlocks[0].completions[0].sets[0].exerciseId).toBe(SQUAT)
    expect(a.workouts[0].exercises[0].exerciseKey).toBe('back_squat')
    await page.clock.setSystemTime(new Date(`${addDays(first, 7)}T10:00:00Z`))
    await go(page, '/plan/heute')
    await expect(page.getByTestId('setlog-0-0-weightKg')).toHaveValue('100')
    await expect(page.getByTestId('setlog-last-0')).toContainText('100')
    await go(page, '/training')
    await expect(page.getByTestId('training-list')).toContainText('Beine')
  })

  test.describe('T10 Aufwärm- und Drop-Sätze', () => {
    const history = () => [workout('w0', addDays(today(), -7), { title: 'alt', exercises: [{ id: 'x', exerciseKey: 'back_squat', customName: '', sets: [logged('a', 40, 8, 'warmup'), logged('b', 60, 5, 'warmup'), logged('c', 80, 3, 'warmup'), logged('d', 100, 5), logged('e', 102.5, 5), logged('f', 105, 5), logged('g', 70, 10, 'drop')] }] })]
    const block = () => todayBlock({ id: 's-a', title: 'Einheit A', picks: [pick(SQUAT, 3)] })

    test('Karte: Arbeitssätze werden mit Arbeitssätzen vorbelegt', async ({ page }) => {
      await seed(page, { blocks: [block()], workouts: history() })
      await go(page, '/plan/heute')
      for (const [n, kg] of ['100', '102,5', '105'].entries()) await expect(page.getByTestId(`setlog-0-${n}-weightKg`)).toHaveValue(kg)
    })

    test('Einstellungsblatt «Training starten»: Vorgabe stammt vom Arbeitssatz, nicht vom Drop-Satz', async ({ page }) => {
      await seed(page, { blocks: [block()], workouts: history() })
      await go(page, '/plan/heute')
      await page.getByTestId('player-go').click()
      await expect(page.getByTestId('start-sheet')).toBeVisible()
      await page.screenshot({ path: `${SHOTS}/t10-startblatt.png` })
      await page.getByTestId('start-sheet-go').click()
      await page.waitForTimeout(500)
      const rows = (await activeData(page)).data.logger.rows['0']
      expect(rows.map((r: { values: { weightKg: number } }) => r.values.weightKg)).not.toContain(70)
    })
  })

  test('T13: freie Rudereinheit wird als Ausdauer gebucht', async ({ page }) => {
    const rower = exercises.find((e) => e.id === 'EX_COND_119_RUDERERGOMETER')!
    await seed(page)
    await buildFree(page, 'Rudern', [rower.id])
    await page.getByTestId('free-minutes').fill('30')
    await page.getByTestId('free-rpe-6').click()
    await page.getByTestId('free-save').click()
    await expect(page.getByTestId('workout-summary')).toBeVisible()
    const [d] = await diarySessions(page)
    test.info().annotations.push({ type: 'IST', description: `kind=${d.kind}` })
    expect(d.kind).toBe('endurance')
  })
})

/* ---------- T6: Export, Vorlage, Zuweisung ---------- */

const USER = { id: '00000000-0000-4000-8000-000000000001', email: 'pruef@baseline.test' }
const AID = '11111111-1111-4111-8111-111111111111'
/** Angemeldet mit abgefangenem Server; Anfragen werden mitgeschrieben. */
async function signedIn(page: Page, handlers: { offers?: unknown[]; links?: unknown[] }) {
  const calls: string[] = []
  await page.addInitScript((u) => {
    localStorage.setItem('kydon.auth', JSON.stringify({ access_token: 'stub', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'stub', user: u }))
  }, USER)
  await page.route('**/*.supabase.co/**', async (route) => {
    const url = route.request().url()
    const json = (body: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
    calls.push(url)
    if (url.includes('/auth/v1/user')) return json(USER)
    if (url.includes('/rpc/respond_plan_assignment') || url.includes('/rpc/set_plan_assignment_share')) return json(true)
    if (url.includes('/rpc/offer_plan_assignment')) return json(AID)
    if (url.includes('/rest/v1/coach_athlete_links')) return json(handlers.links ?? [])
    if (url.includes('/rest/v1/plan_assignments')) return json(url.includes('status=in.') ? (handlers.offers ?? []) : [])
    return json([])
  })
  return calls
}

const ruleSession = (ruleId: string, id: string, day: number) => {
  const r = TRAINING_RULES.find((x) => x.id === ruleId)!
  return { ...customSession(id, '', []), day, kind: 'rule' as const, ruleId: r.id, ruleVersion: r.version, primaryIntent: r.intent, evidenceStrength: r.evidence.strength, blocks: blocksFor(r) as never, retestMetric: r.retestMetric }
}
function ruleBlock(): StoredTrainingBlock {
  const b = createOwnBlock({ id: 'b-rule', name: 'Regelplan', family: 'hybrid', disciplineId: 'hyrox', phase: 'BUILD', weeks: 4, startDay: mondayOf(today()), now: NOW })
  b.sessions = [ruleSession('vo2_4x4', 'r1', 1), ruleSession('max_strength_80', 'r2', 3), ruleSession('rst_30m', 'r3', 5)]
  return b
}

test.describe('A10 T6', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)

  test('alle Bibliothekspläne: Datei aus der Oberfläche liest sich verlustfrei wieder ein, Vorlage und Zuweisung sind frei', async ({ page }) => {
    test.setTimeout(300_000)
    await signedIn(page, { links: [{ athlete_id: 'ath-1', display_name: 'A' }] })
    await seed(page)
    expect(index.plans.length).toBe(16)
    // Was der Plan vorgibt, ohne die beim Einlesen neu vergebenen Kennungen.
    const content = (b: StoredTrainingBlock) => b.sessions.map((s) => ({ day: s.day, weekFrom: s.weekFrom, weekTo: s.weekTo, kind: s.kind, title: s.title, intent: s.primaryIntent, blocks: s.blocks })).map((s) => JSON.stringify(s)).sort()
    for (const p of index.plans) {
      const block = materializePlan(p, weeksOf(p.plan_id), index, exercises, { id: `b-${p.plan_id}`.slice(0, 60), startDay: mondayOf(today()), now: new Date().toISOString(), disciplineId: null })
      await page.evaluate((b) => {
        const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
        d.athletes[0].trainingBlocks = [b]
        d.athletes[0].planTemplates = []
        localStorage.setItem('kydon.data.v1', JSON.stringify(d))
      }, block)
      await go(page, '/plan/block')
      const before = content((await athlete(page)).trainingBlocks[0])
      const download = page.waitForEvent('download')
      await page.getByTestId('plan-export').click()
      const path = (await (await download).path())!
      await page.getByTestId('save-template-open').click()
      await page.getByTestId('save-template-name').fill('V')
      await page.getByTestId('save-template-confirm').click()
      await expect.poll(async () => (await athlete(page)).planTemplates.length, p.plan_id).toBe(1)
      await go(page, '/plan/zuweisen')
      await expect(page.getByTestId('assign-loss'), p.plan_id).toHaveCount(0)
      // Zurückgehaltene Pläne gehen in keinem Bau neu weiter, ungeprüfte nur in der Vorschau (Regel 11).
      const withheld = withheldReason(p.plan_id)
      const refused = withheld ? /zurückgehalten/ : libraryPlanUsable(p, index.methodRules, PLAN_LIVE ? 'live' : 'preview') ? null : /noch nicht geprüfte/
      if (withheld) await expect(page.getByTestId('assign-withheld'), p.plan_id).toBeVisible()
      await page.evaluate(() => {
        const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
        d.athletes[0].trainingBlocks = []
        localStorage.setItem('kydon.data.v1', JSON.stringify(d))
      })
      await go(page, '/plan/eigen')
      await page.getByTestId('plan-import-input').setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: readFileSync(path) })
      if (refused) {
        await expect(page.getByTestId('plan-import-error'), p.plan_id).toContainText(refused)
        expect((await athlete(page)).trainingBlocks, p.plan_id).toHaveLength(0)
        continue
      }
      await expect.poll(async () => (await athlete(page)).trainingBlocks.length, p.plan_id).toBe(1)
      expect(content((await athlete(page)).trainingBlocks[0]), p.plan_id).toEqual(before)
    }
  })

  test('Gegenprobe: eigener Plan mit Katalog- und eigener Übung — Vorlage trägt alles, Kennung bleibt', async ({ page }) => {
    let b = createOwnBlock({ id: 'b-own', name: 'Eigen', family: null, disciplineId: null, phase: 'BUILD', weeks: 4, startDay: mondayOf(today()), now: NOW })
    const r = addOwnSession(b, { id: 's-a', day: 2, intent: 'MAX_STRENGTH', title: 'Beine', note: 'ruhig', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: true }, NOW)
    if (!r.ok) throw new Error(r.error)
    b = r.block
    for (const e of [{ exerciseKey: 'back_squat', name: 'Kniebeuge', sets: 4, reps: 100, load: '102,5 kg' }, { exerciseKey: null, name: 'Sandsack', sets: 2, reps: null, load: '' }]) {
      const x = addExercise(b, 's-a', e, NOW)
      if (!x.ok) throw new Error(x.error)
      b = x.block
    }
    await seed(page, { blocks: [b] })
    await go(page, '/plan/eigen')
    const download = page.waitForEvent('download')
    await page.getByTestId('plan-export').click()
    const file = JSON.parse(readFileSync((await (await download).path())!, 'utf8'))
    expect(file.sessions[0]).toMatchObject({ day: 2, title: 'Beine', note: 'ruhig', minutes: 60, highIntensity: true, exercises: [{ key: 'back_squat', name: 'Kniebeuge', sets: 4, reps: 100, load: '102,5 kg' }, { name: 'Sandsack', sets: 2, reps: null }] })
    await page.getByTestId('save-template-open').click()
    await page.getByTestId('save-template-name').fill('V')
    await page.getByTestId('save-template-confirm').click()
    const tpl = (await athlete(page)).planTemplates[0]
    expect(JSON.parse(tpl.versions[0].content).sessions).toEqual(file.sessions)
  })

  for (const [label, discipline] of [['ohne Sportart', null], ['gleiche Sportart, Trainingsjahre nicht erfasst', 'hyrox']] as const) test(`Zuweisung eines Regelplans (${label}): keine leeren Einheiten`, async ({ page }) => {
    const payload = JSON.parse(exportPlan(ruleBlock()))
    await signedIn(page, { offers: [{ id: AID, athlete_id: 'ath-1', name: 'Vom Trainer', status: 'offered', share_done: false, share_results: false, share_hr: false, created_at: NOW, payload }] })
    await seed(page)
    await page.evaluate((id) => {
      const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      d.athletes[0].profile.disciplineId = id
      d.athletes[0].profile.trainingAgeYears = null
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    }, discipline)
    await go(page, '/plan')
    await page.getByTestId(`offer-open-${AID}`).click()
    await page.screenshot({ path: `${SHOTS}/t6-angebot.png`, fullPage: true })
    // Behoben durch Sperre mit Erklärung: solange Einheiten leer ankämen, ist «Annehmen» aus.
    await expect(page.getByTestId('offer-empty')).toContainText(/Einheiten kämen leer an.*Prüfe Sportart und Trainingsjahre im Profil/)
    await expect(page.getByTestId(`offer-accept-${AID}`)).toBeDisabled()
    expect((await athlete(page)).trainingBlocks).toHaveLength(0)
    // Mit den Angaben kommt der Plan vollständig an — im Betrieb bleibt er gesperrt, weil seine Regeln ungeprüft sind.
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      d.athletes[0].profile.disciplineId = 'hyrox'
      d.athletes[0].profile.trainingAgeYears = 5
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    })
    await go(page, '/plan')
    await page.getByTestId(`offer-open-${AID}`).click()
    if (PLAN_LIVE) {
      await expect(page.getByTestId('offer-empty')).toContainText(/Einheiten kämen leer an.*noch nicht geprüft/)
      await expect(page.getByTestId(`offer-accept-${AID}`)).toBeDisabled()
      expect((await athlete(page)).trainingBlocks).toHaveLength(0)
      return
    }
    await page.getByTestId(`offer-accept-${AID}`).click()
    await expect.poll(async () => (await athlete(page)).trainingBlocks.length).toBe(1)
    for (const x of (await athlete(page)).trainingBlocks[0].sessions) expect(x.blocks.length).toBeGreaterThan(0)
  })

  /* ---------- T11: Regel und Phase beim Import ---------- */
  test('T11: Import über die Oberfläche — jede Regel in jeder Phase und Sportfamilie nur, wo zulässig', async ({ page }) => {
    test.setTimeout(180_000)
    await seed(page)
    let checked = 0
    for (const discipline of ['judo', 'boxing', 'hyrox']) {
      for (const phase of ['GPP', 'BUILD', 'SPECIFIC', 'TAPER', 'TRANSITION']) {
        const file = { format: 'kydon-plan', version: 1, name: 'T11', weeks: TRAINING_RULES.length, phase, sessions: TRAINING_RULES.map((r, i) => ({ day: 1, weekFrom: i + 1, weekTo: i + 1, intent: r.intent, title: r.id, ruleId: r.id, exercises: [] })) }
        await page.evaluate((d) => {
          const s = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
          s.athletes[0].trainingBlocks = []
          s.athletes[0].profile.disciplineId = d
          s.athletes[0].profile.trainingAgeYears = 3
          localStorage.setItem('kydon.data.v1', JSON.stringify(s))
        }, discipline)
        await go(page, '/plan/eigen')
        await page.getByTestId('plan-import-input').setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) })
        await expect(page.getByTestId('plan-import-report')).toBeVisible()
        const got = (await athlete(page)).trainingBlocks[0].sessions
        const family = familyOfDiscipline(discipline)!
        const allowed = TRAINING_RULES.filter((r) => r.eligibleFamilies.includes(family) && r.eligiblePhases.includes(phase as never) && (!PLAN_LIVE || isReviewed(r))).map((r) => r.id)
        expect(got.filter((x: { kind: string }) => x.kind === 'rule').map((x: { ruleId: string }) => x.ruleId).sort(), `${discipline} ${phase}`).toEqual(allowed.sort())
        expect(got.filter((x: { kind: string }) => x.kind !== 'rule').every((x: { ruleId: unknown; evidenceStrength: unknown }) => x.ruleId === null && x.evidenceStrength === null)).toBe(true)
        await expect(page.getByTestId('plan-import-report')).toContainText(`${TRAINING_RULES.length - allowed.length} mit unbekannter`)
        checked += TRAINING_RULES.length
      }
    }
    expect(checked).toBeGreaterThanOrEqual(75)
  })

  test('T12: «Rückgängig» stellt den alten Stand her und lässt sich nicht ein zweites Mal auslösen', async ({ page }) => {
    const p = index.plans.find((x) => x.plan_id === 'PLN_STR_BASE_8W')!
    const block = materializePlan(p, weeksOf(p.plan_id), index, exercises, { id: 'b-t12', startDay: mondayOf(today()), now: new Date().toISOString(), disciplineId: null })
    await seed(page, { blocks: [block] })
    await go(page, '/plan/block')
    const rpe = async () => JSON.stringify((await athlete(page)).trainingBlocks[0].sessions.map((s: { blocks: { rpe?: number }[] }) => s.blocks.map((b) => b.rpe ?? null)))
    const start = await rpe()
    await page.getByTestId('adjust--10').click()
    await page.getByTestId('adjust-accept').click()
    const reduced = await rpe()
    expect(reduced).not.toBe(start)
    await page.getByTestId('adjust-revert').click()
    expect(await rpe()).toBe(start)
    await expect(page.getByTestId('adjust-revert')).toHaveCount(0)
  })
})

/* ---------- F.7: Grenzwerte, leer und null, Übereinstimmung, Uhr ---------- */

test.describe('A10 F.7', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('kydon.workout.startCard', 'on'))
  })

  test('100, 101 und 300 Wiederholungen und Komma-Gewicht: vollständig gespeichert; 301 wird sichtbar abgelehnt', async ({ page }) => {
    await seed(page)
    await buildFree(page, 'Viele', [SQUAT])
    for (const [n, reps] of ['100', '101', '300'].entries()) {
      await page.getByTestId(`setlog-0-${n}-weightKg`).fill('22,5')
      await page.getByTestId(`setlog-0-${n}-reps`).fill(reps)
      await page.getByTestId(`setlog-tick-0-${n}`).click()
    }
    await page.getByTestId('setlog-add-0').click()
    await page.getByTestId('setlog-0-3-reps').fill('301')
    await page.getByTestId('setlog-tick-0-3').click()
    await expect(page.getByTestId('setlog-invalid-0-3')).toBeVisible()
    await expect(page.getByTestId('setlog-count')).toContainText('3')
    await page.getByTestId('free-minutes').fill('25')
    await page.getByTestId('free-rpe-6').click()
    await page.getByTestId('free-save').click()
    await expect(page.getByTestId('summary-sets')).toContainText('3')
    const sets = async () => (await athlete(page)).workouts[0].exercises[0].sets.map((s: { reps: number; weightKg: number }) => [s.reps, s.weightKg])
    const soll = [[100, 22.5], [101, 22.5], [300, 22.5]]
    expect(await sets()).toEqual(soll)
    await editLog(page, /Viele/, async () => {
      await expect(page.getByTestId('workout-editor')).toContainText('300')
    })
    expect(await sets()).toEqual(soll)
    // Wochenwerte: 3 Sätze, 501 × 22,5 kg.
    await go(page, '/training')
    await expect(page.getByText(/11[.\u202f\u00a0’']?273|11[.\u202f\u00a0’']?272/).first()).toBeVisible()
  })

  test('leer bleibt leer, 0 kg bleibt 0; ungültiger Text wird nicht stillschweigend zu einer Zahl', async ({ page }) => {
    await seed(page)
    await buildFree(page, 'Leer', [SQUAT])
    await page.getByTestId('setlog-0-0-reps').fill('5')
    await page.getByTestId('setlog-tick-0-0').click()
    await page.getByTestId('setlog-0-1-weightKg').fill('0')
    await page.getByTestId('setlog-0-1-reps').fill('6')
    await page.getByTestId('setlog-tick-0-1').click()
    await page.getByTestId('setlog-0-2-weightKg').fill('1,2,3')
    await page.getByTestId('setlog-0-2-reps').fill('7')
    await expect(page.getByTestId('setlog-0-2-weightKg')).toHaveAttribute('data-number-state', 'invalid')
    await page.getByTestId('setlog-tick-0-2').click()
    const marked = await page.getByTestId('setlog-count').textContent()
    test.info().annotations.push({ type: 'IST', description: `ungültiges Gewicht abgehakt? Zähler: ${marked}` })
    await page.getByTestId('free-minutes').fill('10')
    await page.getByTestId('free-rpe-5').click()
    await page.getByTestId('free-save').click()
    await expect(page.getByTestId('workout-summary')).toBeVisible()
    const sets = (await athlete(page)).workouts[0].exercises[0].sets.map((s: { reps: number; weightKg: number | null }) => [s.reps, s.weightKg])
    test.info().annotations.push({ type: 'IST', description: `gespeichert: ${JSON.stringify(sets)}` })
    expect(sets.slice(0, 2)).toEqual([[5, null], [6, 0]])
  })

  test('ungültiger Gewichtstext: Satz zählt nicht als erfasst', async ({ page }) => {
    await seed(page)
    await buildFree(page, 'Ungültig', [SQUAT])
    await page.getByTestId('setlog-0-0-weightKg').fill('1,2,3')
    await page.getByTestId('setlog-0-0-reps').fill('7')
    await page.getByTestId('setlog-tick-0-0').click()
    const count = await page.getByTestId('setlog-count').textContent()
    test.info().annotations.push({ type: 'IST', description: `Zähler: ${count}; Feld: ${await page.getByTestId('setlog-0-0-weightKg').inputValue()}` })
    expect(count).toContain('0')
  })

  test('eigener Plan: 101 Wiederholungen werden sichtbar abgelehnt, 100 gespeichert', async ({ page }) => {
    await seed(page, { blocks: [ownBlock()] })
    await go(page, '/plan/eigen')
    const add = async (reps: string) => {
      await page.getByTestId('own-ex-search-s-a').fill('Kniebeuge')
      await page.getByTestId('own-ex-hit-back_squat').click()
      await page.getByTestId('own-ex-sets-s-a').fill('2')
      await page.getByTestId('own-ex-reps-s-a').fill(reps)
      await page.getByTestId('own-ex-add-s-a').click()
    }
    await add('101')
    await expect(page.getByTestId('own-message')).toBeVisible()
    expect((await athlete(page)).trainingBlocks[0].sessions[0].blocks).toHaveLength(0)
    await add('100')
    await expect.poll(async () => (await athlete(page)).trainingBlocks[0].sessions[0].blocks.map((b: { reps: number }) => b.reps)).toEqual([100])
  })

  test('Ausdauerplan «5 km Basis»: Art bleibt Ausdauer; Dauer und RPE gleich in Abschluss, Tagebuch und Sicherung', async ({ page }) => {
    const p = index.plans.find((x) => x.plan_id === 'PLN_RUN5K_BASE_8W')!
    const block = materializePlan(p, weeksOf(p.plan_id), index, exercises, { id: 'b-run', startDay: mondayOf(today()), now: new Date().toISOString(), disciplineId: null })
    const ga = block.sessions.find((x) => x.primaryIntent === 'AEROBIC_BASE')!
    block.sessions = [{ ...ga, day: weekday(today()) }]
    await seed(page, { blocks: [block] })
    await go(page, '/plan/heute')
    await page.getByTestId('player-minutes').fill('47')
    await page.getByTestId('player-rpe-3').click()
    await page.getByTestId('player-done').click()
    await expect(page).toHaveURL(/\/plan\/fertig/)
    await expect(page.getByTestId('summary-duration')).toContainText('47')
    const [d] = await diarySessions(page)
    expect(d).toMatchObject({ durationMin: 47, rpe: 3 })
    expect(d.kind).not.toBe('strength')
    const c = (await athlete(page)).trainingBlocks[0].completions[0]
    expect(c).toMatchObject({ durationMin: 47, rpe: 3, avgHr: null, maxHr: null })
    await go(page, '/tagebuch')
    await expect(page.getByText(/47 min ·\s*RPE 3/)).toBeVisible()
    await go(page, '/profil')
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: /export|sicher/i }).first().click()
    const file = readFileSync((await (await download).path())!, 'utf8')
    const json = JSON.parse(file)
    const a = (json.data ?? json).athletes[0]
    expect(a.diary.flatMap((e: { sessions: unknown[] }) => e.sessions)).toEqual([expect.objectContaining({ kind: d.kind, durationMin: 47, rpe: 3 })])
  })

  test('Puls: Mittel und Höchstwert in Abschluss und Erledigung gleich; Art Ausdauer', async ({ page }) => {
    const b = ruleBlock()
    b.sessions = [{ ...b.sessions[0], day: weekday(today()) }]
    await seed(page, { blocks: [b] })
    await go(page, '/plan/heute')
    await page.getByTestId('player-toggle').click()
    const close = page.getByTestId('player-stage-close')
    if (await close.isVisible().catch(() => false)) await close.click()
    for (const v of ['150', '160', '176']) {
      await page.getByTestId('hr-manual').fill(v)
      await page.getByTestId('hr-manual-add').click()
    }
    await page.getByTestId('player-minutes').fill('28')
    await page.getByTestId('player-rpe-8').click()
    await page.getByTestId('player-done').click()
    await expect(page).toHaveURL(/\/plan\/fertig/)
    await expect(page.getByTestId('summary-hr')).toContainText('162/176')
    await expect(page.getByTestId('summary-duration')).toContainText('28')
    expect((await athlete(page)).trainingBlocks[0].completions[0]).toMatchObject({ avgHr: 162, maxHr: 176, durationMin: 28 })
    const [d] = await diarySessions(page)
    expect([d.kind === 'strength', d.durationMin]).toEqual([false, 28])
  })

  for (const manual of [null, '45'] as const)
    test(`Uhr: Start, Pause, Hintergrund, Neuladen, Fortsetzen — ${manual ? 'eigene Angabe gilt' : 'gemessene Zeit ohne Pause'}`, async ({ page }) => {
      await page.clock.install()
      await page.clock.resume()
      await seed(page, { blocks: [todayBlock({ id: 's-a', title: 'Einheit A', picks: [pick(SQUAT)] }, { id: 's-b', title: 'Einheit B', picks: [pick(BENCH)] })] })
      await go(page, '/plan/heute')
      await unit(page, 'Einheit A').click()
      await page.getByTestId('setlog-tick-0-0').click()
      const timing = async () => (await activeData(page))
      await page.clock.fastForward('10:00')
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(page.getByTestId('setlog-count')).toContainText('1')
      await page.clock.fastForward('05:00')
      const placeholder = await page.getByTestId('player-minutes').getAttribute('placeholder')
      test.info().annotations.push({ type: 'IST', description: `gemessen nach 10+5 min: ${placeholder}; ${JSON.stringify({ ...(await timing()), data: undefined })}` })
      expect(Number(placeholder)).toBeGreaterThanOrEqual(15)
      expect(Number(placeholder)).toBeLessThanOrEqual(16)
      if (manual) await page.getByTestId('player-minutes').fill(manual)
      await page.getByTestId('player-rpe-6').click()
      await page.getByTestId('player-done').click()
      await expect(page).toHaveURL(/\/plan\/fertig/)
      const [d] = await diarySessions(page)
      const want = manual ? 45 : Number(placeholder)
      expect([d.durationMin, (await athlete(page)).trainingBlocks[0].completions[0].durationMin, d.note]).toEqual([want, want, 'plan:s-a'])
      await expect(page.getByTestId('summary-duration')).toContainText(String(want))
    })
})

/* ---------- Über Mitternacht ---------- */

test.describe('A10 laufende Einheit über Mitternacht', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)
  test.use({ timezoneId: 'UTC' })
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('kydon.workout.startCard', 'on'))
  })
  for (const uhr of ['12:00', '23:50'])
    for (const neuladen of [true, false])
      test(`Start ${uhr}, 15 Minuten später${neuladen ? ' neu geladen' : ' ohne Neuladen'}: Satz-Log bleibt und wird gesichert`, async ({ page }) => {
        await page.clock.install({ time: new Date(`${today()}T${uhr}:00Z`) })
        await page.clock.resume()
        await seed(page, { blocks: [todayBlock({ id: 's-a', title: 'Einheit A', picks: [pick(SQUAT)] })] })
        await go(page, '/plan/heute')
        await page.getByTestId('setlog-0-0-weightKg').fill('100')
        await page.getByTestId('setlog-tick-0-0').click()
        await expect(page.getByTestId('setlog-count')).toContainText('1')
        await page.clock.fastForward('15:00')
        if (neuladen) await page.reload({ waitUntil: 'domcontentloaded' })
        await expect(page.getByTestId('setlog-count')).toContainText('1')
        await expect(page.getByTestId('setlog-0-0-weightKg')).toHaveValue('100')
        await page.getByTestId('player-rpe-6').click()
        await page.getByTestId('player-done').click()
        await expect(page).toHaveURL(/\/plan\/fertig/)
        const a = await athlete(page)
        expect(a.workouts[0].exercises[0].sets[0]).toMatchObject({ weightKg: 100 })
        expect(a.trainingBlocks[0].completions).toHaveLength(1)
      })
})

/* ---------- Darstellung, Sprachen, ohne Netz ---------- */

test.describe('A10 Oberflächenbedingungen', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('kydon.workout.startCard', 'on'))
  })
  for (const theme of ['light', 'dark'])
    test(`Satz-Log mit Ersatz und Auswahl bei 320 px, ${theme}: kein Überlauf`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 720 })
      await seed(page, { blocks: [todayBlock({ id: 's-a', title: 'Einheit A', picks: [pick(SQUAT)] }, { id: 's-b', title: 'Einheit B', picks: [pick(BENCH)] })] })
      await page.evaluate((t) => localStorage.setItem('kydon.theme', t), theme)
      await go(page, '/plan/heute')
      await unit(page, 'Einheit A').click()
      await page.getByTestId('setlog-0-0-weightKg').fill('102,5')
      await page.getByTestId('setlog-tick-0-0').click()
      await page.getByTestId('setlog-swap-0').click()
      // Kein Ersatz mit sehr langem Wort: das ist Mangel A10-6 und hat unten einen eigenen Fall.
      await page.locator('[data-testid^="setlog-option-"]').filter({ hasNotText: 'Kettlebell)' }).first().click()
      await expect(unit(page, 'Einheit B')).toBeDisabled()
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
      await page.getByTestId('setlog-name-0').scrollIntoViewIfNeeded()
      await page.screenshot({ path: `${SHOTS}/t4-ersatz-${theme}-320.png` })
    })

  test('Satz-Log: langer Übungsname schiebt die Seite bei 320 px nicht seitwärts', async ({ page }) => {
    const goblet = exercises.find((e) => e.name === 'Goblet Squat (Kurzhantel/Kettlebell)')!
    await page.setViewportSize({ width: 320, height: 720 })
    await seed(page, { blocks: [todayBlock({ id: 's-a', title: 'Einheit A', picks: [pick(goblet.id)] })] })
    await go(page, '/plan/heute')
    await expect(page.getByTestId('setlog-focus-name')).toContainText('Goblet')
    await page.getByTestId('setlog-focus-name').scrollIntoViewIfNeeded()
    await page.screenshot({ path: `${SHOTS}/langer-name-320.png` })
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    test.info().annotations.push({ type: 'IST', description: `Überlauf ${over} px` })
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 720 })
      test.info().annotations.push({ type: 'IST', description: `bei ${width} px: ${await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)} px` })
    }
    expect(over).toBeLessThanOrEqual(0)
  })

  test('ohne Netz: Einheit ganz erfassen, abschliessen, neu laden — Daten da, Log änderbar', async ({ page, context }) => {
    await seed(page, { blocks: [todayBlock({ id: 's-a', title: 'Einheit A', picks: [pick(SQUAT)] })] })
    await go(page, '/plan/heute')
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.reload({ waitUntil: 'load' })
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)
    await netz(context, false)
    await go(page, '/plan/heute')
    await page.getByTestId('setlog-0-0-weightKg').fill('97,5')
    await page.getByTestId('setlog-tick-0-0').click()
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('setlog-count')).toContainText('1')
    await page.getByTestId('player-minutes').fill('33')
    await page.getByTestId('player-rpe-7').click()
    await page.getByTestId('player-done').click()
    await expect(page).toHaveURL(/\/plan\/fertig/)
    await expect(page.locator('main h1').first()).toBeVisible()
    await page.reload({ waitUntil: 'domcontentloaded' })
    const a = await athlete(page)
    expect(a.trainingBlocks[0].completions).toHaveLength(1)
    expect(a.workouts[0].exercises[0].sets[0].weightKg).toBe(97.5)
    expect(await diarySessions(page)).toEqual([expect.objectContaining({ durationMin: 33, rpe: 7 })])
    await editLog(page, /Einheit A/, async () => {
      await page.getByTestId('workout-editor').getByLabel('Satz 1: Gewicht').fill('100')
    })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('training-list')).toContainText('Einheit A')
    expect((await athlete(page)).workouts[0].exercises[0].sets[0].weightKg).toBe(100)
  })
})

test.describe('A10 Rand der Korrekturen', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('kydon.workout.startCard', 'on'))
  })

  test('nicht abgehakte Eingabe der Einheit A übersteht Wechsel zu B und Neuladen', async ({ page }) => {
    await seed(page, { blocks: [todayBlock({ id: 's-a', title: 'Einheit A', picks: [pick(SQUAT)] }, { id: 's-b', title: 'Einheit B', picks: [pick(BENCH)] })] })
    await go(page, '/plan/heute')
    await unit(page, 'Einheit A').click()
    await page.getByTestId('setlog-0-0-weightKg').fill('101')
    await unit(page, 'Einheit B').click()
    await page.getByTestId('setlog-0-0-weightKg').fill('60')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await unit(page, 'Einheit A').click()
    await expect(page.getByTestId('setlog-0-0-weightKg')).toHaveValue('101', { timeout: 4000 })
  })

  test('Korrektur im Trainingslog gilt auch für die Planerledigung («zuletzt», Sicherung)', async ({ page }) => {
    await seed(page, { blocks: [todayBlock({ id: 's-a', title: 'Einheit A', picks: [pick(SQUAT)] })] })
    await go(page, '/plan/heute')
    await page.getByTestId('setlog-0-0-weightKg').fill('100')
    await page.getByTestId('setlog-tick-0-0').click()
    await page.getByTestId('player-minutes').fill('45')
    await page.getByTestId('player-rpe-8').click()
    await page.getByTestId('player-done').click()
    await expect(page).toHaveURL(/\/plan\/fertig/)
    await editLog(page, /Einheit A/, async () => {
      await page.getByTestId('workout-editor').getByLabel('Satz 1: Gewicht').fill('110')
    })
    const a = await athlete(page)
    test.info().annotations.push({ type: 'IST', description: `Log ${a.workouts[0].exercises[0].sets[0].weightKg} / Erledigung ${a.trainingBlocks[0].completions[0].sets[0].weightKg}` })
    expect(a.trainingBlocks[0].completions[0].sets[0].weightKg).toBe(110)
  })
})

test.describe('A10 Doppeltipp bei langsamem Nachladen', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)
  test.use({ serviceWorkers: 'block' })

  test('Freie Einheit: zweiter Tipp nach 400 ms, während die Abschlussansicht lädt, bucht nicht doppelt', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('kydon.workout.startCard', 'on'))
    await page.route('**/assets/WorkoutSummaryScreen*.js', async (route) => {
      await new Promise((done) => setTimeout(done, 2000))
      await route.continue()
    })
    await seed(page)
    await buildFree(page, 'Langsam', [SQUAT])
    await page.getByTestId('setlog-0-0-reps').fill('5')
    await page.getByTestId('setlog-tick-0-0').click()
    await page.getByTestId('free-minutes').fill('20')
    await page.getByTestId('free-rpe-5').click()
    await page.getByTestId('free-save').click()
    await page.waitForTimeout(400)
    await page.getByTestId('free-save').click({ timeout: 1000 }).catch(() => {})
    await expect(page.getByTestId('workout-summary')).toBeVisible({ timeout: 10_000 })
    expect((await diarySessions(page)).length).toBe(1)
  })
})
