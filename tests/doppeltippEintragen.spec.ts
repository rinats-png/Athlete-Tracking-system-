import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { openDemo } from './helpers'
import type { LibraryExercise, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { materializePlan } from '../src/domain/library'
import { occurrences } from '../src/domain/trainingBlock'

/** Ein Doppeltipp auf «Eintragen» darf die nachrückende Einheit nicht mitbuchen. */

const dir = new URL('../src/data/library/', import.meta.url)
const exercises = JSON.parse(readFileSync(new URL('exerciseRegistry.json', dir), 'utf8')) as LibraryExercise[]
const index = JSON.parse(readFileSync(new URL('programIndex.json', dir), 'utf8')) as ProgramIndex
const THRUSTER = 'EX_OLY_076_FRONT_SQUAT_THRUSTER'

/** Ein Block, der seit Montag läuft; Adresse der ersten passenden Einheit ab heute. */
async function seedBlock(page: Page) {
  const heute = new Date()
  const montag = new Date(Date.UTC(heute.getUTCFullYear(), heute.getUTCMonth(), heute.getUTCDate() - ((heute.getUTCDay() + 6) % 7))).toISOString().slice(0, 10)
  const p = index.plans.find((x) => x.plan_id === 'PLN_HYROX_PERF_12W')!
  const weeks = JSON.parse(readFileSync(new URL(`plans/${p.plan_id}.json`, dir), 'utf8')) as PlanWeek[]
  const block = materializePlan(p, weeks, index, exercises, { id: 'b-pruef', startDay: montag, now: heute.toISOString(), disciplineId: null })
  const tag = heute.toISOString().slice(0, 10)
  const o = occurrences(block, tag).find((x) => x.date >= tag && x.session.blocks.some((b) => 'exerciseId' in b && b.exerciseId === THRUSTER))!
  await page.evaluate((b) => {
    localStorage.removeItem('kydon.workout.active.v1')
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    d.athletes[0].trainingBlocks = [b]
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, { ...block, completions: [] })
  return `/plan/heute?s=${encodeURIComponent(o.session.id)}&d=${o.planned}`
}

test.describe('Eintragen im Player', () => {
  test.skip(!['preview', 'on'].includes(process.env.VITE_TRAINING_PLAN ?? ''), 'Trainingsbereich in diesem Bau aus')

  test('Doppeltipp auf «Eintragen» bucht genau eine Einheit', async ({ page }) => {
    await openDemo(page)
    await page.goto(await seedBlock(page), { waitUntil: 'domcontentloaded' })
    await page.getByTestId('player-minutes').fill('30')
    await page.getByTestId('player-rpe-7').click()
    await page.getByTestId('player-done').dblclick()
    await expect(page).toHaveURL(/plan\/fertig/)
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') as string).athletes[0].trainingBlocks[0].completions.length)).toBe(1)
  })
})
