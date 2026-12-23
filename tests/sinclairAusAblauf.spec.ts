import { expect, test, type Page } from '@playwright/test'
import { openGuest } from './helpers'

/**
 * Sinclair abgeschaltet, im Bildschirm: Ein alter gespeicherter Wert steht in
 * keinem Ergebnis, Sportmodul oder Bericht — und bleibt im Bestand, auch wenn
 * das Ergebnis erneut gespeichert wird.
 */

/** Ein Bestand mit einem alten Ergebnis, das noch Sinclair-Punkte trägt. */
async function mitAltwert(page: Page) {
  await openGuest(page)
  await page.evaluate(() => {
    localStorage.setItem('kydon.billing.mode', 'on')
    localStorage.setItem(
      'kydon.billing.v1',
      JSON.stringify({ entitlements: [{ product: 'athlete_elite', status: 'active', currentPeriodEnd: null }], coachGrant: false, checkedAt: null }),
    )
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const athlete = store.athletes[0]
    athlete.profile.sportCategoryId = 'strength'
    athlete.profile.sex = 'male'
    athlete.biometrics = [{ id: 'bio-1', measuredOn: '2026-05-01', bodyWeightKg: 80, bodyFatPercent: null, restingHr: null, createdAt: '2026-05-01T08:00:00.000Z' }]
    athlete.results = [
      {
        id: 'alt-sinclair',
        testSlug: 'clean_1rm',
        performedAt: '2026-06-01T10:00:00.000Z',
        values: { loadKg: 100, reps: 1 },
        metrics: { one_rm_kg: 100, relative_strength_bw: 1.25, sinclair_points: 111.111 },
        score: 100,
        bodyWeightKg: 80,
        ageYears: null,
        sex: 'male',
        assessmentId: null,
        attempts: [],
        attemptSelection: null,
        protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
        context: { equipment: '', surface: '', temperatureC: null, timeOfDay: null, trainingStatus: '' },
        photo: null,
        createdAt: '2026-06-01T10:00:00.000Z',
      },
    ]
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
}

for (const [pfad, name] of [['/ergebnis/alt-sinclair', 'Ergebnis'], ['/sportmodul', 'Sportmodul'], ['/bericht', 'Bericht']]) {
  test(`${name}: kein Sinclair`, async ({ page }) => {
    await mitAltwert(page)
    await page.goto(pfad, { waitUntil: 'domcontentloaded' })
    const main = page.locator('main')
    // Erst da sein, dann prüfen: eine leere Seite bestünde sonst.
    await expect(main).toContainText(/1RM|Relativkraft/)
    await expect(main).not.toContainText('Sinclair')
  })
}

test('Testlauf: die Vorschau zeigt keinen Sinclair-Wert', async ({ page }) => {
  await mitAltwert(page)
  await page.goto('/tests/clean_1rm', { waitUntil: 'domcontentloaded' })
  await page.getByLabel(/^Gewicht/).first().fill('110')
  await page.getByLabel(/^Wiederholungen/).first().fill('1')
  await expect(page.locator('main')).toContainText('Relativkraft')
  await expect(page.locator('main')).not.toContainText('Sinclair')
})

test('erneutes Speichern lässt den gespeicherten Wert unverändert', async ({ page }) => {
  await mitAltwert(page)
  await page.goto('/ergebnis/alt-sinclair', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Wert korrigieren' }).click()
  await page.getByRole('button', { name: 'Korrektur speichern' }).click()
  await expect(page.getByText('Gespeichert.')).toBeVisible()
  const metrics = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].results[0].metrics)
  expect(metrics.sinclair_points).toBe(111.111)
})
