import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { LibraryExercise, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { materializePlan } from '../src/domain/library'
import { occurrences } from '../src/domain/trainingBlock'
import { parseActiveWorkout } from '../src/domain/activeWorkout'
import { invalidResultFields, EMPTY_RESULT } from '../src/domain/workoutResult'
import { mergeHr, parseHrSummary, parseIntervalTimer } from '../src/domain/workoutResume'
import { parseWorkoutExport } from '../src/domain/workoutImport'
import { planFit } from '../src/domain/library'
import { DISCIPLINES } from '../src/data/sportProfiles'
import { openDemo, querBlickDannHochkant } from './helpers'

/** F7-Reste: leeres Gewicht, Abschlussblatt, gemischte Einheit, Intervalluhr und Puls nach Neuladen. */

test.describe('Fachlogik', () => {
  test('Import: leeres Gewicht bleibt leer, 0 bleibt 0, über 300 Wdh zählt als ungültig', () => {
    const csv = [
      'Date,Workout Name,Exercise Name,Set Order,Weight,Reps',
      '2026-03-01 10:00:00,A,Squat,1,,5',
      '2026-03-01 10:00:00,A,Squat,2,0,300',
      '2026-03-01 10:00:00,A,Squat,3,50,301',
    ].join('\n')
    const report = parseWorkoutExport(csv)!
    expect(report.workouts[0].exercises[0].sets.map((s) => [s.weightKg, s.reps])).toEqual([[null, 5], [0, 300]])
    expect(report.skippedInvalid).toBe(1)
  })

  test('Abschlussblatt: Ungültiges wird benannt, leer und Bruchteile der Strecke gelten', () => {
    expect(invalidResultFields({ ...EMPTY_RESULT, distanceM: 1234.5 })).toEqual([])
    expect(invalidResultFields({ ...EMPTY_RESULT, rounds: 1.5 })).toEqual(['rounds'])
    expect(invalidResultFields({ ...EMPTY_RESULT, rounds: -1 })).toEqual(['rounds'])
  })

  test('Zwischenstand: ruhende Plan-Einheit nur eine Stufe und nur vom Typ Plan', () => {
    const base = { v: 1, title: 't', path: '/plan/uhr', startedAt: 1, pausedMs: 0, pausedAt: null, restEnd: null, data: null }
    const plan = { ...base, kind: 'plan', path: '/plan/heute?s=a&d=2026-01-01' }
    expect(parseActiveWorkout({ ...base, kind: 'clock', parent: { ...plan, parent: plan } })!.parent).toEqual(parseActiveWorkout(plan))
    expect(parseActiveWorkout({ ...base, kind: 'clock', parent: { ...base, kind: 'run' } })!.parent).toBeUndefined()
  })

  test('Intervalluhr und Puls: Gelesenes wird geprüft, Puls nach Zahl der Werte gewichtet', () => {
    expect(parseIntervalTimer({ step: 2, remaining: 10, endAt: null }, 3)).toEqual({ step: 2, remaining: 10, endAt: null })
    expect(parseIntervalTimer({ step: 3, remaining: 10 }, 3)).toBeNull()
    expect(parseIntervalTimer({ step: 0, remaining: -1 }, 3)).toBeNull()
    expect(parseHrSummary({ avg: 100, max: 120, samples: 0 })).toBeNull()
    expect(mergeHr({ avg: 100, max: 150, samples: 10 }, { avg: 160, max: 170, samples: 30 })).toEqual({ avg: 145, max: 170, samples: 40 })
    expect(mergeHr(null, null)).toBeNull()
  })

  test('Kampfsportpläne: keiner Fremdsportart empfohlen', () => {
    for (const d of DISCIPLINES.filter((d) => d.categoryId !== 'combat')) {
      for (const goal of ['COMBAT_SPORT_GRAPPLING', 'COMBAT_SPORT_STRIKING']) expect(planFit(goal, d), `${d.id} ${goal}`).toBe('other')
    }
  })
})

const dir = new URL('../src/data/library/', import.meta.url)
const exercises = JSON.parse(readFileSync(new URL('exerciseRegistry.json', dir), 'utf8')) as LibraryExercise[]
const index = JSON.parse(readFileSync(new URL('programIndex.json', dir), 'utf8')) as ProgramIndex
const weeksOf = (id: string) => JSON.parse(readFileSync(new URL(`plans/${id}.json`, dir), 'utf8')) as PlanWeek[]

const squat = { type: 'library_exercise', exerciseId: 'EX_STR_BAR_001_KNIEBEUGE', name: 'Kniebeuge', sets: 3, reps: '5', rpe: 7, restS: 60, intensity: null, intent: 'LOWER_BODY_SQUAT', role: 'primary', ruleId: null, note: '' }
const interval = { type: 'interval', modality: 'run', repetitions: 3, workSeconds: 300, recoverySeconds: 60, intensity: { type: 'rpe', min: 7, max: 8 } }

/** Ein Bibliotheksblock, dessen erste offene Einheit genau `blocks` enthält. Gibt die Adresse des Players zurück. */
async function seed(page: Page, blocks: unknown[]) {
  const today = new Date().toISOString().slice(0, 10)
  const monday = new Date(Date.now() - ((new Date().getUTCDay() + 6) % 7) * 86_400_000).toISOString().slice(0, 10)
  const p = index.plans.find((x) => x.plan_id === 'PLN_STR_BASE_8W')!
  const block = materializePlan(p, weeksOf(p.plan_id), index, exercises, { id: 'b-f7', startDay: monday, now: new Date().toISOString(), disciplineId: null })
  const o = occurrences(block, today).find((x) => x.date >= today)!
  for (const s of block.sessions) if (s.id === o.session.id) s.blocks = blocks as never
  await openDemo(page)
  await page.evaluate((b) => {
    localStorage.removeItem('kydon.workout.active.v1')
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    d.athletes[0].trainingBlocks = [b]
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, block)
  return `/plan/heute?s=${encodeURIComponent(o.session.id)}&d=${o.planned}`
}
const active = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.workout.active.v1') ?? 'null'))

test.describe('Bildschirme', () => {
  test.skip(!['preview', 'on'].includes(process.env.VITE_TRAINING_PLAN ?? ''), 'Trainingsbereich in diesem Bau aus')

  test('Gemischte Einheit: Sätze ruhen unter der Uhr, überstehen Ersetzen und kommen zur Erledigung zurück', async ({ page }) => {
    const url = await seed(page, [squat])
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.getByTestId('setlog-done-set').click()
    await page.getByTestId('setlog-rest-skip').click()
    await expect(page.getByTestId('setlog-count')).toContainText('1')
    await page.getByTestId('player-start-clock').click()
    await expect(page.getByTestId('workout-conflict')).toHaveCount(0)
    await page.getByTestId('clock-start').click()
    await expect(page.getByTestId('clock-run')).toBeVisible()
    await querBlickDannHochkant(page, ['clock-pause'])
    await expect(page.getByTestId('clock-run')).toBeVisible()
    expect(await active(page)).toMatchObject({ kind: 'clock', parent: { kind: 'plan' } })

    // Ein freier Lauf ersetzt die Uhr, nicht die ruhende Einheit.
    await page.goto('/plan/lauf', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('workout-conflict-replace').click()
    await expect(page.getByTestId('run-active')).toBeVisible()
    const run = await active(page)
    expect(run.kind).toBe('run')
    expect(run.parent.data.sets).toHaveLength(1)

    // Zurück in die Einheit: der Lauf wird verworfen, die Sätze sind da.
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.getByTestId('workout-conflict-replace').click()
    await expect(page.getByTestId('player-elapsed')).toBeVisible()
    await expect(page.getByTestId('setlog-count')).toContainText('1')

    await page.getByTestId('player-start-clock').click()
    await page.getByTestId('clock-start').click()
    await expect(page.getByTestId('clock-run')).toBeVisible()
    await querBlickDannHochkant(page, ['clock-pause'])
    await page.getByTestId('clock-pause').click()
    await page.getByTestId('clock-finish').click()
    // Abschlussblatt: Ungültiges bleibt stehen und sperrt das Speichern.
    await page.getByTestId('finish-rpe-6').click()
    await page.getByTestId('finish-rounds').fill('1.5')
    await expect(page.getByTestId('finish-invalid-rounds')).toBeVisible()
    await expect(page.getByTestId('finish-save')).toBeDisabled()
    await page.getByTestId('finish-rounds').fill('2')
    await page.getByTestId('finish-note').fill('Linke Seite schwerer')
    await page.getByTestId('finish-save').click()
    await expect(page.getByTestId('player-workout-note')).toHaveText('Linke Seite schwerer')

    await expect(page.getByTestId('player-from-workout')).toBeVisible()
    await expect(page.getByTestId('setlog-count')).toContainText('1')
    expect((await active(page)).kind).toBe('plan')
    await page.getByTestId('player-done').click()
    await expect(page).toHaveURL(/\/plan\/fertig/)
    // Die Notiz steht auch im Tagebuch, ohne die Kennung davor.
    await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('session-note').filter({ hasText: 'Linke Seite schwerer' })).toHaveText('Linke Seite schwerer')
    const done = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') as string).athletes[0].trainingBlocks[0].completions)
    expect(done).toHaveLength(1)
    expect(done[0].sets).toHaveLength(1)
    expect(done[0].rounds).toBe(2)
    expect(await active(page)).toBeNull()
  })

  test('Intervalluhr übersteht das Neuladen, laufend und angehalten', async ({ page }) => {
    await page.clock.install()
    const url = await seed(page, [interval])
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.getByTestId('player-toggle').click()
    await page.getByTestId('player-stage').waitFor()
    await page.clock.runFor(10_000)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('player-toggle')).toHaveText('Pause')
    await expect(page.getByTestId('player-clock')).toHaveText(/^4:(4\d|50)$/)
    await page.getByTestId('player-toggle').click()
    const paused = await page.getByTestId('player-clock').textContent()
    await page.clock.runFor(20_000)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('player-clock')).toHaveText(paused!)
    await expect(page.getByTestId('player-toggle')).not.toHaveText('Pause')
  })
})
