import { expect, test, type Page } from '@playwright/test'
import { diaryKindOf, mislabelledEnduranceIds, validMinutes } from '../src/domain/activeWorkout'
import { invalidSetFields, MAX_SET_REPS } from '../src/domain/setLog'
import { openGuest } from './helpers'

/** Umbau Welle 1, Trainingsdaten: nichts still ersetzen, Art und Uhr stimmen. */

test('Satzwerte: Grenzen gelten, leer bleibt gültig, nichts wird gerundet', () => {
  expect(invalidSetFields({ reps: null, weightKg: null })).toEqual([])
  expect(invalidSetFields({ reps: 0, weightKg: 0 })).toEqual([])
  expect(invalidSetFields({ reps: MAX_SET_REPS })).toEqual([])
  expect(invalidSetFields({ reps: MAX_SET_REPS + 1 })).toEqual(['reps'])
  expect(invalidSetFields({ reps: 10.5, durationS: -1, weightKg: 1001 })).toEqual(['weightKg', 'reps', 'durationS'])
})

test('Dauer: nur ganze Minuten von 1 bis 600', () => {
  expect([1, 600].map(validMinutes)).toEqual([true, true])
  expect([0, 601, 1.5, -5].map(validMinutes)).toEqual([false, false, false, false])
})

test('Alte Fehleinträge: nur bei eindeutiger Plan-Herkunft', () => {
  const athlete = {
    trainingBlocks: [{ sessions: [{ id: 'a', primaryIntent: 'THRESHOLD' }, { id: 'b', primaryIntent: 'MAX_STRENGTH' }], completions: [{ sessionId: 'a', diarySessionId: 'd1' }, { sessionId: 'b', diarySessionId: 'd2' }] }],
    diary: [{ sessions: [{ id: 'd1', kind: 'strength', note: 'plan:a' }, { id: 'd2', kind: 'strength', note: 'plan:b' }, { id: 'd3', kind: 'strength', note: 'frei:Schwelle' }] }],
  }
  expect(mislabelledEnduranceIds(athlete)).toEqual(['d1'])
  expect(diaryKindOf('RECOVERY_AEROBIC')).toBe('endurance')
})

async function freeSession(page: Page) {
  await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('free-search').fill('Kniebeuge')
  await page.getByTestId('free-add-EX_STR_BAR_001_KNIEBEUGE').click()
  await page.getByTestId('free-build-start').click()
  await expect(page.getByTestId('setlog-stage')).toBeVisible()
  await page.getByTestId('setlog-stage-close').click()
}
const active = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.workout.active.v1') ?? 'null'))

test('Ungültige Wiederholungen: Meldung, Satz bleibt offen, Eingabe bleibt', async ({ page }) => {
  await openGuest(page)
  await freeSession(page)
  await page.getByTestId('setlog-focus-reps').fill('301')
  await page.getByTestId('setlog-done-set').click()
  await expect(page.getByTestId('setlog-focus-invalid')).toBeVisible()
  await expect(page.getByTestId('setlog-count')).toContainText('0')
  await expect(page.getByTestId('setlog-focus-reps')).toHaveValue('301')
})

test('Eine neue freie Einheit übernimmt nicht die Uhr der vorigen', async ({ page }) => {
  await openGuest(page)
  await freeSession(page)
  const first = await active(page)
  await freeSession(page)
  await expect(page.getByTestId('player-elapsed')).toHaveCount(0)
  expect((await active(page)).data.session.id).toBe(first.data.session.id)
  // Ohne eigene Uhr wird keine Dauer erfunden.
  await page.getByTestId('free-rpe-5').click()
  await expect(page.getByTestId('free-save')).toBeDisabled()
  await expect(page.getByTestId('free-minutes-problem')).toBeVisible()
})
