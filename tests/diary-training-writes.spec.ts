import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'
import type { StoredData } from '../src/lib/store/localStore'

test('freier Abschluss, Planabschluss und Trainingslog speichern einen vollen Tagebuchstag atomar', async ({ page }) => {
  test.setTimeout(75_000)
  const day = '2026-10-12'
  const now = `${day}T12:00:00.000Z`
  await page.clock.setFixedTime(new Date(now))
  await openDemo(page)
  await page.evaluate(({ day, now }) => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const athlete = data.athletes[0]
    athlete.workouts = []
    athlete.routineHistory = []
    athlete.diary = [day, '2026-10-11', '2026-10-10'].map((date, index) => ({
      id: `diary-${index}`, day: date, weightKg: 80, note: 'Tagesnotiz bleibt erhalten',
      sessions: Array.from({ length: index === 0 ? 6 : 1 }, (_, slot) => ({
        id: `seed-${index}-${slot}`, kind: 'strength', durationMin: 10, rpe: 2, note: '',
      })),
      createdAt: now, updatedAt: now,
    }))
    athlete.trainingBlocks = [{
      id: 'b-r16', name: 'Testplan', family: 'hybrid', phase: 'BUILD', startDay: day, weeks: 4,
      sessions: [{
        id: 's-r16', day: 1, weekFrom: 1, kind: 'own', title: 'Planeinheit', note: '',
        primaryIntent: 'AEROBIC_BASE', plannedDurationMin: 20, highIntensity: false, blocks: [],
        retestMetric: '', coachModified: false, removed: false,
      }],
      completions: [], status: 'active', createdAt: now, updatedAt: now,
    }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  }, { day, now })

  const raw = () => page.evaluate(() => localStorage.getItem('kydon.data.v1')!)
  const athlete = async () => (JSON.parse(await raw()) as StoredData).athletes[0]
  const verifyFailedSave = async (click: () => Promise<void>, activeExpected: boolean) => {
    const before = await raw()
    const active = () => page.evaluate(() => localStorage.getItem('kydon.workout.active.v1'))
    if (activeExpected) expect(await active()).not.toBeNull()
    await page.evaluate(() => {
      const setItem = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) {
        if (key === 'kydon.data.v1') throw new DOMException('synthetic quota', 'QuotaExceededError')
        return setItem.call(this, key, value)
      }
      Reflect.set(window, 'restoreTrainingWrite', () => { Storage.prototype.setItem = setItem })
    })
    await click()
    await expect(page.getByText('Das Speichern ist fehlgeschlagen. Dein Training ist weiter geöffnet.')).toBeVisible()
    expect(await raw()).toBe(before)
    if (activeExpected) expect(await active()).not.toBeNull()
    await page.evaluate(() => Reflect.get(window, 'restoreTrainingWrite')())
  }
  const verifyReload = async (count: number, load: number) => {
    await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('diary-session')).toHaveCount(count)
    await expect(page.getByText(`Tageslast ${load} AU`)).toBeVisible()
    const diary = (await athlete()).diary.filter((entry) => entry.day === day)
    expect(diary).toHaveLength(1)
    expect(diary[0]).toMatchObject({ weightKg: 80, note: 'Tagesnotiz bleibt erhalten' })
    expect(new Set(diary[0].sessions.map(({ id }) => id)).size).toBe(count)
    expect(diary[0].sessions.slice(0, 6).map(({ id }) => id)).toEqual(Array.from({ length: 6 }, (_, index) => `seed-0-${index}`))
    return diary[0].sessions
  }

  await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('free-name').fill('Freie Einheit R16')
  await page.getByTestId('free-open-picker').click()
  await page.getByTestId('free-search').fill('Goblet')
  await page.getByTestId('free-add-EX_KB_082_GOBLET_SQUAT').click()
  await page.getByTestId('free-add-selected').click()
  await page.getByTestId('routine-add-block').selectOption('fortime')
  await page.getByTestId('routine-clock-prepS').fill('0')
  await page.getByTestId('free-build-start').click()
  await page.getByTestId('setlog-stage-close').click()
  await page.getByTestId('setlog-0-0-reps').fill('8')
  await page.getByTestId('setlog-tick-0-0').click()
  await page.getByTestId('routine-next-block').click()
  await page.getByTestId('routine-begin-block').click()
  await page.getByTestId('clock-pause').click()
  await page.getByTestId('clock-finish').click()
  await page.getByTestId('finish-rpe-4').click()
  await page.getByTestId('finish-save').click()
  await page.getByTestId('routine-next-block').click()
  await page.getByTestId('routine-finish-open').click()
  await page.getByTestId('finish-rpe-6').click()
  const finishRoutine = () => page.getByTestId('finish-save').click()
  await verifyFailedSave(finishRoutine, true)
  await finishRoutine()
  await expect(page).toHaveURL(/\/plan\/fertig/)
  const [routine] = (await athlete()).routineHistory
  expect((await athlete()).routineHistory).toHaveLength(1)
  expect(routine).toMatchObject({ title: 'Freie Einheit R16', rpe: 6 })
  expect((await athlete()).workouts).toEqual([expect.objectContaining({ diarySessionId: routine.diarySessionId })])
  const routineLoad = routine.durationMin * 6
  const seven = await verifyReload(7, 120 + routineLoad)
  expect(seven[6]).toMatchObject({ id: routine.diarySessionId, durationMin: routine.durationMin, rpe: 6 })

  await page.goto(`/plan/heute?s=s-r16&d=${day}`, { waitUntil: 'domcontentloaded' })
  await page.getByTestId('player-minutes').fill('20')
  await page.getByTestId('player-rpe-7').click()
  const finishPlan = () => page.getByTestId('player-done').click()
  await verifyFailedSave(finishPlan, false)
  await finishPlan()
  await expect(page).toHaveURL(/\/plan\/fertig/)
  const completions = (await athlete()).trainingBlocks[0].completions
  expect(completions).toEqual([expect.objectContaining({ sessionId: 's-r16', durationMin: 20, rpe: 7 })])
  const eight = await verifyReload(8, 260 + routineLoad)
  expect(eight.slice(0, 7)).toEqual(seven)
  expect(eight[7]).toMatchObject({ id: completions[0].diarySessionId, durationMin: 20, rpe: 7 })

  await page.goto('/training', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Neue Einheit' }).click()
  await page.getByLabel('Übung hinzufügen').fill('knie')
  await page.getByRole('option', { name: /Kniebeuge \(Langhantel\)/ }).click()
  await page.getByLabel('Satz 1: Gewicht').fill('100')
  await page.getByLabel('Dauer').fill('25')
  await page.getByRole('radio', { name: 'Anstrengung (RPE 1–10): 5' }).click()
  const saveManual = () => page.getByRole('button', { name: 'Einheit speichern' }).click()
  await verifyFailedSave(saveManual, false)
  await expect(page.getByLabel('Dauer')).toHaveValue('25')
  await saveManual()
  await expect(page.getByTestId('workout-editor')).toHaveCount(0)
  const nine = await verifyReload(9, 385 + routineLoad)
  expect(nine.slice(0, 8)).toEqual(eight)
  expect(nine[8]).toMatchObject({ durationMin: 25, rpe: 5 })
  expect((await athlete()).workouts.filter(({ diarySessionId }) => diarySessionId === nine[8].id)).toHaveLength(1)
  await page.goto('/belastung', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('load-sums')).toContainText(String(425 + routineLoad))
})
