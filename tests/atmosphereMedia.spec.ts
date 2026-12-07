import { expect, test } from '@playwright/test'
import { archivedExerciseImageUrl, exerciseImageUrl } from '../src/data/exerciseImages'
import { archivedTestImageUrl, testImageUrl } from '../src/data/testImages'
import { openDemo } from './helpers'

test('historische Technikmotive bleiben für Kniebeuge und Klimmzugtest dem Archiv vorbehalten', () => {
  expect(archivedExerciseImageUrl('back_squat')).toBe('/testbilder/U_back_squat.jpg')
  expect(exerciseImageUrl('back_squat')).toBeNull()
  expect(archivedTestImageUrl('pull_up_max_reps')).toBe('/testbilder/S_pull_up_max_reps.webp')
  expect(testImageUrl('pull_up_max_reps')).toBeNull()
})

test('Technikdetails zeigen das Protokoll ohne historisches Bild', async ({ page }) => {
  await openDemo(page)
  await page.goto('/plan/uebungen/EX_STR_BAR_001_KNIEBEUGE', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('exercise-detail').waitFor()
  await expect(page.getByTestId('ex-steps').locator('ol li').first()).toBeVisible()
  await expect(page.getByTestId('exercise-detail').locator('img[src*="/testbilder/"]')).toHaveCount(0)
  await page.goto('/tests/pull_up_max_reps/details', { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: /Klimmzüge maximal/ }).waitFor()
  await expect(page.getByRole('heading', { name: /Protokoll/i }).first()).toBeVisible()
  await expect(page.locator('main img[src*="/testbilder/"]')).toHaveCount(0)
})
