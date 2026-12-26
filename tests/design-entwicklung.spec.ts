import { expect, test, type Page } from '@playwright/test'
import { resetState, openComparisons } from './helpers'
import { emptyData } from '../src/lib/store/schema'
import type { StoredResult } from '../src/lib/store/localStore'

/** Gestaltung des Entwicklungsblocks: Umschalter bei 320 px, Farbe nur bei belegbarem Urteil. */
async function open(page: Page, values: number[]) {
  const results = values.map((v, i) => {
    const at = new Date(Date.UTC(2026, 0, 1 + i * 30, 10)).toISOString()
    return {
      id: `r${i}`, testSlug: 'countermovement_jump', performedAt: at, values: {}, metrics: {}, score: v,
      bodyWeightKg: 75, ageYears: null, sex: null, assessmentId: null, attempts: [], attemptSelection: null,
      protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
      context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, photo: null, createdAt: at,
    } as unknown as StoredResult
  })
  await resetState(page)
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '1998-01-01' })
  data.athletes[0].results = results
  await page.evaluate((store) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.mode', 'guest')
  }, data)
  await page.goto(`/ergebnis/${results[results.length - 1].id}`, { waitUntil: 'domcontentloaded' })
  await openComparisons(page)
  const block = page.getByTestId('development')
  await expect(block).toBeVisible()
  return block
}

test('320 px: fünf Vergleiche stehen in höchstens drei Zeilen, alle sichtbar', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  const block = await open(page, [40, 41, 40, 41, 52])
  const group = block.getByRole('radiogroup', { name: 'Vergleichen mit' })
  const radios = group.getByRole('radio')
  expect(await radios.count()).toBeGreaterThanOrEqual(5)
  const boxes = await radios.evaluateAll((els) => els.map((e) => ({ top: Math.round(e.getBoundingClientRect().top), h: e.getBoundingClientRect().height, clipped: e.scrollWidth > e.clientWidth + 1 })))
  expect(new Set(boxes.map((b) => b.top)).size).toBeLessThanOrEqual(3)
  for (const b of boxes) {
    expect(b.h).toBeGreaterThanOrEqual(44)
    expect(b.clipped).toBe(false)
  }
})

test('ohne belegbares Urteil trägt auch die Langfrist-Zahl keine Besser-Farbe', async ({ page }) => {
  const block = await open(page, [40, 42, 44, 46])
  await block.getByRole('radio', { name: 'Langfristig' }).click()
  await expect(block.getByTestId('development-change')).toBeVisible()
  await expect(block.locator('.text-good, .text-critical')).toHaveCount(0)
})

test('Verlauf ohne belegbares Urteil: das Veränderungsetikett der Wertkarte ist nicht grün', async ({ page }) => {
  await open(page, [40, 42])
  await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
  const pill = page.locator('.deep-card span.rounded-pill').first()
  await expect(pill).toBeVisible()
  const [r, g] = await pill.evaluate((e) => getComputedStyle(e).backgroundColor.match(/\d+/g)!.map(Number))
  expect(Math.abs(g - r)).toBeLessThanOrEqual(6)
})
