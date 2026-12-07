import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'

test('One clock distinguishes EMOM periods and keeps For Time running without a cap', async () => {
  const { CLOCK_PRESETS, clockAt, clockTotalS } = await import('../src/domain/workoutClock')
  for (const [preset, period] of [[CLOCK_PRESETS.emom, 60], [CLOCK_PRESETS.e2mom, 120], [CLOCK_PRESETS.e3mom, 180]] as const) {
    expect(clockAt(preset, preset.prepS + period - 0.1).round).toBe(1)
    expect(clockAt(preset, preset.prepS + period)).toMatchObject({ round: 2, done: false, remainingS: period })
  }
  expect(clockTotalS(CLOCK_PRESETS.fortime)).toBeNull()
  expect(clockAt(CLOCK_PRESETS.fortime, 720)).toMatchObject({ done: false, elapsedS: 720 })
  const capped = { ...CLOCK_PRESETS.fortime, workS: 60 }
  expect(clockTotalS(capped)).toBe(70)
  expect(clockAt(capped, 69).done).toBe(false)
  expect(clockAt(capped, 70).done).toBe(true)
})

test('Builder can save and reorder four independent clock formats', async ({ page }) => {
  await openDemo(page)
  await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('free-name').fill('Vier Zeitblöcke')
  for (const format of ['e2mom', 'amrap', 'fortime', 'tabata']) await page.getByTestId('routine-add-block').selectOption(format)
  await expect(page.getByTestId('routine-block-0')).toContainText('E2MOM')
  await expect(page.getByTestId('routine-block-3')).toContainText('Tabata')
  await page.getByTestId('routine-save-template').click()
  await expect(page.getByTestId('routine-templates')).toContainText('Vier Zeitblöcke')
  const blocks = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') as string).athletes[0].routines[0].blocks)
  expect(blocks.map((block: { preset: string }) => block.preset)).toEqual(['e2mom', 'amrap', 'fortime', 'tabata'])
})

test('Routine history and templates remain outside the athlete sync document', async () => {
  const { emptyData } = await import('../src/lib/store/schema')
  const { stripSeries } = await import('../src/lib/supabase/series')
  const athlete = emptyData().athletes[0]
  expect(athlete).toHaveProperty('routineHistory', [])
  expect(stripSeries(athlete)).not.toHaveProperty('routineHistory')
  expect(stripSeries(athlete)).not.toHaveProperty('routines')
})

test('A routine can be copied without modifying its source, and deletion can be undone', async ({ page }) => {
  await openDemo(page)
  await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('free-name').fill('Meine Testvorlage')
  await page.getByTestId('routine-add-block').selectOption('countdown')
  await page.getByTestId('routine-clock-workS').fill('180')
  await page.getByTestId('routine-save-template').click()
  const templates = page.getByTestId('routine-templates')
  await templates.getByRole('button', { name: 'Vorlage kopieren: Meine Testvorlage' }).click()
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') as string).athletes[0].routines)
  const [original, copy] = await read()
  expect(copy.id).not.toBe(original.id)
  expect(copy.blocks).toEqual(original.blocks)
  expect(copy.title).toBe('Kopie · Meine Testvorlage')
  await templates.getByRole('button', { name: /entfernen kopie/i }).click()
  expect(await read()).toEqual([original])
  await page.getByTestId('routine-template-undo').click()
  expect(await read()).toEqual([original, copy])
})

test('Mixed routine saves a template, restores its paused clock and logs the whole session once', async ({ page }) => {
  await openDemo(page)
  await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('free-name').fill('Goblet und Zeit')
  await page.getByTestId('free-open-picker').click()
  await page.getByTestId('free-search').fill('Goblet')
  await page.getByTestId('free-add-EX_KB_082_GOBLET_SQUAT').click()
  await page.getByTestId('free-add-selected').click()
  await page.getByRole('spinbutton', { name: 'Gewicht (kg)' }).fill('16')
  await page.getByTestId('routine-add-block').selectOption('fortime')
  await page.getByTestId('routine-clock-prepS').fill('0')
  await page.getByTestId('routine-save-template').click()
  await expect(page.getByTestId('routine-templates')).toContainText('Goblet und Zeit')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('routine-templates')).toContainText('Goblet und Zeit')
  await page.getByTestId('routine-templates').getByRole('button', { name: /start/i }).click()

  await page.getByTestId('setlog-stage-close').click()
  await expect(page.getByTestId('setlog-0-0-weightKg')).toHaveValue('16')
  await page.getByTestId('setlog-0-0-reps').fill('8')
  await page.getByTestId('setlog-tick-0-0').click()
  await page.getByTestId('routine-next-block').click()
  await page.getByTestId('routine-begin-block').click()
  await expect(page.getByTestId('clock-run')).toHaveAttribute('data-phase', 'work')
  await page.getByTestId('clock-pause').click()
  const shown = await page.getByTestId('clock-time').innerText()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('clock-paused')).toBeVisible()
  await expect(page.getByTestId('clock-time')).toHaveText(shown)
  await page.getByTestId('clock-finish').click()
  await page.getByTestId('finish-rpe-4').click()
  await page.getByTestId('finish-save').click()
  await expect(page.getByTestId('routine-player')).toBeVisible()
  await page.getByTestId('routine-next-block').click()
  await page.getByTestId('routine-finish-open').click()
  await page.getByTestId('finish-rpe-7').click()
  await page.getByTestId('finish-save').click()
  await expect(page).toHaveURL(/\/plan\/fertig/)
  const saved = await page.evaluate(() => {
    const athlete = JSON.parse(localStorage.getItem('kydon.data.v1') as string).athletes[0]
    const sessions = athlete.diary.flatMap((entry: { sessions: unknown[] }) => entry.sessions)
    return {
      notes: sessions.filter((session: { note: string }) => session.note.includes('Goblet und Zeit')),
      workout: athlete.workouts.find((workout: { title: string }) => workout.title === 'Goblet und Zeit'),
      active: localStorage.getItem('kydon.workout.active.v1'),
      routineHistory: athlete.routineHistory,
    }
  })
  expect(saved.notes).toHaveLength(1)
  expect(saved.notes[0]).toMatchObject({ rpe: 7 })
  expect(saved.notes[0].rounds).toBeUndefined()
  expect(saved.workout.exercises[0].sets[0]).toMatchObject({ reps: 8, weightKg: 16 })
  expect(saved.active).toBeNull()
  expect(saved.routineHistory).toHaveLength(1)
  expect(saved.routineHistory[0]).toMatchObject({
    diarySessionId: saved.notes[0].id,
    title: 'Goblet und Zeit',
    timedBlocks: [{ title: 'For Time', seconds: expect.any(Number), timeCapReached: false }],
  })
  await expect(page.getByTestId('summary-blocks')).toContainText('For Time')
  await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('routine-history').locator('summary').first().click()
  await expect(page.getByTestId('routine-history')).toContainText('Goblet und Zeit')
})

test('For Time exposes a reached cap and saves elapsed time without inferring completion', async ({ page }) => {
  await openDemo(page)
  await page.goto('/plan/uhr?go=1&preset=fortime&workS=5&prepS=0', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('clock-run')).toHaveAttribute('data-phase', 'done', { timeout: 12_000 })
  await expect(page.getByTestId('clock-phase')).toHaveText('Zeitlimit erreicht')
  await expect(page.getByTestId('clock-time')).toHaveText('0:05')
  await page.getByTestId('clock-finish').click()
  await page.getByTestId('finish-rpe-7').click()
  await page.getByTestId('finish-save').click()
  await expect(page.getByTestId('summary-duration')).toContainText('0:05')
  await expect(page.getByTestId('workout-summary')).toContainText('Zeitlimit erreicht')
  await expect(page.getByTestId('summary-rounds')).toHaveCount(0)
})

test('An active timed routine resumes after offline reload with the application cached', async ({ page }) => {
  test.setTimeout(90_000)
  await openDemo(page)
  await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('routine-add-block').selectOption('countdown')
  await page.getByTestId('free-build-start').click()
  await page.getByTestId('routine-begin-block').click()
  await page.getByTestId('clock-pause').click()
  const frozen = await page.getByTestId('clock-time').innerText()
  // Der erste Offline-Cache füllt sich unter paralleler Browserlast. Erst
  // nach Übernahme der Seite beginnt die eigentliche Offline-Prüfung.
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller != null), { timeout: 60_000 }).toBe(true)
  await page.context().setOffline(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('clock-paused')).toBeVisible()
  await expect(page.getByTestId('clock-time')).toHaveText(frozen)
  await page.getByTestId('clock-finish').click()
  await page.getByTestId('finish-rpe-4').click()
  await page.getByTestId('finish-save').click()
  await expect(page.getByTestId('routine-next-block')).toBeVisible()
  await page.context().setOffline(false)
})

test('Structured EMOM tasks restore manual interval marks and keep a chosen result classification', async ({ page }) => {
  test.setTimeout(75_000)
  await openDemo(page)
  await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('free-name').fill('Meine Intervalle')
  await page.getByTestId('routine-add-block').selectOption('e2mom')
  await page.getByTestId('routine-clock-prepS').fill('0')
  await page.getByTestId('routine-clock-rounds').fill('3')
  await page.getByTestId('routine-interval-tasks').fill('8 Kniebeugen\n6 Liegestütze\n30 s Seitstütz')
  await page.getByTestId('free-build-start').click()
  await page.getByTestId('routine-begin-block').click()
  await expect(page.getByTestId('clock-interval-task')).toContainText('8 Kniebeugen')
  await page.getByTestId('clock-interval-incomplete').click()
  await page.getByTestId('clock-pause').click()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('clock-interval-incomplete')).toHaveAttribute('aria-pressed', 'true')
  await page.getByTestId('clock-skip').click()
  await expect(page.getByTestId('clock-interval-task')).toContainText('6 Liegestütze')
  await page.getByTestId('clock-interval-skipped').click()
  await page.getByTestId('clock-finish').click()
  await expect(page.getByTestId('finish-outcome')).toHaveValue('unscored')
  await expect(page.getByTestId('finish-outcome').locator('option[value="capped"]')).toHaveCount(0)
  await page.getByTestId('finish-outcome').selectOption('scaled')
  await page.getByTestId('finish-rpe-4').click()
  await page.getByTestId('finish-save').click()
  await page.getByTestId('routine-next-block').click()
  await page.getByTestId('routine-finish-open').click()
  await page.getByTestId('finish-rpe-4').click()
  await page.getByTestId('finish-save').click()
  await expect(page).toHaveURL(/\/plan\/fertig/, { timeout: 20_000 })
  const history = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') as string).athletes[0].routineHistory)
  expect(history[0]?.timedBlocks[0]).toMatchObject({
    outcome: 'scaled',
    intervals: [{ status: 'incomplete' }, { status: 'skipped' }, { status: 'notStarted' }],
  })
  expect(history[0]?.timedBlocks[0]?.seconds).toBeLessThan(120)
  const summary = page.getByTestId('summary-blocks')
  await expect(summary).toContainText('Scaled', { timeout: 15_000 })
  await summary.getByTestId('interval-results').locator('summary').click()
  await expect(summary.locator('[data-status="incomplete"]')).toContainText('8 Kniebeugen')
  await expect(summary.locator('[data-status="skipped"]')).toContainText('6 Liegestütze')
  await expect(summary.locator('[data-status="notStarted"]')).toContainText('30 s Seitstütz')
})
