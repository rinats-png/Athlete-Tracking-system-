import { expect, test } from '@playwright/test'
import { sledLoss } from '../src/domain/sledLoss'
import { openGuest } from './helpers'

/** Methode 12: Tempoverlust aus zwei Zeiten, ohne Zielzone und ohne Speichern. */
test('Rechnung: gleiche Strecke, Verlust des mittleren Tempos', () => {
  // 20 m in 3,0 s sind 6,67 m/s, in 4,0 s sind es 5,0 m/s: 25 % weniger.
  expect(sledLoss(3, 4)).toEqual({ state: 'ok', percent: 25 })
  expect(sledLoss(3, 3)).toEqual({ state: 'ok', percent: 0 })
  expect(sledLoss(4, 3)).toEqual({ state: 'faster' })
  for (const [a, b] of [[null, 4], [3, null], [0, 4], [3, 0], [-1, 4], [Number.NaN, 4], [3, Infinity]] as const) expect(sledLoss(a, b)).toEqual({ state: 'open' })
})

test('Oberfläche: Verlust erscheint, vertauschte Zeiten werden benannt, nichts wird gespeichert', async ({ page }) => {
  test.skip(process.env.VITE_TRAINING_PLAN !== 'preview', 'Übungsdetail nur mit Trainingsplan')
  await openGuest(page)
  await page.goto('/plan/uebungen/EX_PLYO_066_SPRINT_START_BESCHLEUNIGUNG_')
  const box = page.getByTestId('sled-loss')
  const before = await page.evaluate(() => localStorage.getItem('kydon.data.v1'))
  await expect(box.getByTestId('sled-result')).toBeEmpty()
  await box.getByLabel('Zeit ohne').fill('3,00')
  await box.getByLabel('Zeit mit').fill('4,00')
  await expect(box.getByTestId('sled-result')).toHaveText('Du bist mit Schlitten 25 % langsamer.')
  await expect(box).not.toContainText('—')
  // Neben dem Rechner steht keine Spanne, die sich als Zielzone läse.
  await expect(page.getByTestId('ex-steps')).not.toContainText('%')
  await box.scrollIntoViewIfNeeded()
  await box.screenshot({ path: test.info().outputPath('schlitten.png') })
  await box.getByLabel('Zeit mit').fill('2,00')
  await expect(box.getByTestId('sled-result')).toContainText('vertauscht')
  expect(await page.evaluate(() => localStorage.getItem('kydon.data.v1'))).toBe(before)
  await page.goto('/plan/uebungen/EX_MOB_132_AKTIVE_ARABESQUE')
  await expect(page.getByTestId('ex-steps')).toBeVisible()
  await expect(page.getByTestId('sled-loss')).toHaveCount(0)
  await page.screenshot({ path: test.info().outputPath('arabesque.png'), fullPage: true })
})
