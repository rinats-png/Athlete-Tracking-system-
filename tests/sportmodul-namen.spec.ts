import { expect, test } from '@playwright/test'
import { openGuest } from './helpers'

/** Unter der Zahl steht der Testname, nicht die Kennung; ein Prozentwert trägt «%». */
test('Sportmodul: Testname und Prozentzeichen', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const at = '2026-12-01T10:00:00.000Z'
    const a = s.athletes[0]
    a.profile = { ...a.profile, birthDate: '1996-01-15', sex: 'male', sportCategoryId: 'combat', disciplineId: 'judo' }
    a.results = [{ id: 'z', createdAt: at, updatedAt: at, testSlug: 'fatigue_circuit_4x30s', performedAt: at, values: { repsSet1: 30, repsSet2: 28, repsSet3: 26, repsSet4: 24 }, metrics: { fatigue_index_percent: 20, reps: 108 }, score: 108, deriveVersion: '2026.12.4', bodyWeightKg: 80, sex: 'male', ageYears: 30, note: '' }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  })
  await page.goto('/sportmodul', { waitUntil: 'domcontentloaded' })
  const main = page.locator('main')
  await expect(main).toContainText(/Ermüdungsindex\s*20,0\s%/)
  expect(await main.innerText()).not.toMatch(/[a-z]+_[a-z0-9_]+/)
})
