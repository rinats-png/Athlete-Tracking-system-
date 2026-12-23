import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { LibraryExercise } from '../src/domain/libraryTypes'
import type { StoredTrainingBlock } from '../src/lib/store/localStore'
import { applyAdjustment, canRevert, revertLast, SESSION_PART } from '../src/domain/adaptation'
import { customSession, wholeRepsInput } from '../src/domain/freeSession'
import { diaryKindOfSession } from '../src/domain/activeWorkout'
import { createOwnBlock } from '../src/domain/trainingBlock'
import { openDemo, PLAN_ON, PLAN_OFF_REASON } from './helpers'

/**
 * Rest aus `docs/sprint/AUDIT-TRAINING.md`: T12 (zweites «Rückgängig»),
 * T13 (freie Ausdauer als «Kraft»), F1 (Satzpause) und F3 (eigene Übung).
 */
const exercises = JSON.parse(readFileSync(new URL('../src/data/library/exerciseRegistry.json', import.meta.url), 'utf8')) as LibraryExercise[]
const byId = new Map(exercises.map((e) => [e.id, e]))
const NOW = '2026-10-27T10:00:00.000Z'
const ROWER = 'EX_COND_119_RUDERERGOMETER'
const SQUAT = 'EX_STR_BAR_001_KNIEBEUGE'
const pick = (exerciseId: string) => ({ exerciseId, name: byId.get(exerciseId)!.name, sets: 3, reps: null })

test('T12: ein zweites «Rückgängig» wendet die Anpassung nicht wieder an', () => {
  const block: StoredTrainingBlock = {
    ...createOwnBlock({ id: 'b', name: 'B', family: null, disciplineId: null, phase: 'BUILD', weeks: 4, startDay: '2026-10-26', now: NOW }),
    sessions: [{ ...customSession('s1', 'A', [pick(SQUAT)]), plannedDurationMin: 40 }],
  }
  const change = (from: string, to: string) => ({ pct: 10 as const, changes: [{ sessionId: 's1', part: SESSION_PART, field: 'durationMin' as const, from, to, ruleId: null }], atLimit: 0, blocked: false })
  const up = applyAdjustment(block, change('40', '44'), { id: 'a', now: NOW, source: 'manual' })
  const two = applyAdjustment(up, change('44', '48'), { id: 'b', now: NOW, source: 'manual' })
  const back1 = revertLast(two, { id: 'r1', now: NOW })
  expect(back1.sessions[0].plannedDurationMin).toBe(44)
  const back2 = revertLast(back1, { id: 'r2', now: NOW })
  expect(back2.sessions[0].plannedDurationMin).toBe(40)
  expect(canRevert(back2)).toBe(false)
  expect(revertLast(back2, { id: 'r3', now: NOW })).toBe(back2)
})

test('T13: nur Ergometer ergeben eine Ausdauereinheit, Katalogeinheiten behalten ihre Absicht', () => {
  expect(diaryKindOfSession(customSession('a', 'Rudern', [pick(ROWER)]))).toBe('endurance')
  expect(diaryKindOfSession(customSession('b', 'Gemischt', [pick(ROWER), pick(SQUAT)]))).toBe('strength')
  expect(diaryKindOfSession(customSession('c', 'Kraft', [pick(SQUAT)]))).toBe('strength')
  // Eine Katalogeinheit mit Ausdauerteil bleibt nach ihrer Absicht Ausdauer.
  expect(diaryKindOfSession({ kind: 'library', primaryIntent: 'AEROBIC_BASE', blocks: [{ type: 'library_conditioning' }] })).toBe('endurance')
})

test('eigene Übung: das Feld behält nur Zahlen von 1 bis 100', () => {
  expect([wholeRepsInput('30 s'), wholeRepsInput('150'), wholeRepsInput('0'), wholeRepsInput('abc')]).toEqual(['30', '100', '', ''])
  expect(wholeRepsInput('8-10')).toBe('8')
})

test('F1/F3: Pause je Übung und eigene Übung landen in der freien Einheit', () => {
  const s = customSession('x', 'T', [{ ...pick(SQUAT), restS: 180 }, { exerciseId: '', name: ' Hüftbrücke einbeinig ', sets: 2, reps: '12' }, { exerciseId: '', name: 'Halten', sets: 2, reps: '30 s' }])
  expect(s.blocks[0]).toMatchObject({ type: 'library_exercise', restS: 180 })
  expect(s.blocks[1]).toEqual({ type: 'exercise', exerciseKey: null, name: 'Hüftbrücke einbeinig', sets: 2, reps: 12, load: '' })
  expect(s.blocks[2]).toMatchObject({ reps: null })
})

test.describe('F1/F3 in der Oberfläche', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)

  test('eigene Übung anlegen, Geräte-Satzpause gilt beim Abhaken', async ({ page }) => {
    await openDemo(page)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('settings-rest').selectOption('180')
    await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('free-search').fill('Türrahmen-Rudern')
    await page.getByTestId('free-add-own').click()
    await expect(page.getByTestId('free-picks')).toContainText('Türrahmen-Rudern')
    await expect(page.getByTestId('free-rest-0')).toHaveCount(0)
    await page.getByTestId('free-build-start').click()
    await expect(page.getByTestId('free-player')).toBeVisible()
    await expect(page.getByText('Türrahmen-Rudern').first()).toBeVisible()
    await page.getByTestId('setlog-stage-plus-reps').click()
    await page.getByTestId('setlog-stage-done').click()
    await expect(page.getByTestId('rest-clock').first()).toContainText(/3:00|2:5\d/)
  })
})
