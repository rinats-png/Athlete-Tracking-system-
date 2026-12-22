import { expect, test, type Page } from '@playwright/test'
import { openGuest, PLAN_ON, PLAN_OFF_REASON } from './helpers'
import { bestand, ueberMehr } from './r12-ablauf-helfer'

/**
 * R12.1b – Trainingsabläufe über die Oberfläche: Übungsdatenbank durchsuchen,
 * Detail und Ersatz (T17); freie Krafteinheit zweimal fahren, die zweite
 * Zusammenfassung vergleicht mit dem letzten Mal (W07).
 */

async function zuTraining(page: Page) {
  await ueberMehr(page, /Training/)
  await page.waitForURL('**/plan')
}

async function freieEinheit(page: Page, kg: string, wdh: string) {
  await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('free-search').fill('Goblet')
  await page.getByTestId('free-add-EX_KB_082_GOBLET_SQUAT').click()
  await page.getByTestId('free-build-start').click()
  await page.getByTestId('setlog-stage-close').click()
  await page.getByTestId('setlog-focus-weightKg').fill(kg)
  await page.getByTestId('setlog-focus-reps').fill(wdh)
  await page.getByTestId('setlog-done-set').click()
  await page.getByTestId('setlog-rest-skip').click()
  await page.getByTestId('free-rpe-7').click()
  await page.getByTestId('free-save').click()
  await expect(page.getByTestId('workout-summary')).toBeVisible()
}

test.describe('Training (R12.1b)', () => {
  test('T17: Übung suchen, Detail öffnen, Ersatzübung wählen, zurück', async ({ page }) => {
    test.skip(!PLAN_ON, PLAN_OFF_REASON)
    await openGuest(page)
    await zuTraining(page)
    await page.getByTestId('hub-to-exercises').click()
    await expect(page.getByTestId('exdb')).toBeVisible()

    // Suche: ein Treffer, ein Nicht-Treffer mit leerem Zustand.
    await page.getByTestId('exdb-search').fill('Kniebeuge')
    await expect(page.getByRole('link', { name: /Kniebeuge \(Back Squat\)/ })).toBeVisible()
    await page.getByTestId('exdb-search').fill('xyzxyz')
    await expect(page.getByRole('link', { name: /Back Squat/ })).toHaveCount(0)
    await page.getByTestId('exdb-search').fill('Kniebeuge')

    // Detail: Ausführung, Ersatz im selben Bewegungsmuster.
    await page.getByRole('link', { name: /Kniebeuge \(Back Squat\)/ }).first().click()
    await expect(page.getByTestId('exercise-detail')).toBeVisible()
    await expect(page.getByTestId('ex-steps')).toBeVisible()
    const ersatz = page.getByTestId('ex-substitutes')
    await expect(ersatz.getByRole('link', { name: /Goblet Squat/ })).toBeVisible()
    // Die Beinpresse ist kein Ersatz für die Kniebeuge (anderes Muster).
    await expect(ersatz.getByRole('link', { name: /Beinpresse/ })).toHaveCount(0)

    // Ersatz öffnen: eigene Detailseite, und «zurück» führt zur Kniebeuge.
    await ersatz.getByRole('link', { name: /Goblet Squat/ }).click()
    await expect(page.getByTestId('exercise-detail')).toContainText('Goblet Squat')
    await page.goBack()
    await expect(page.getByTestId('exercise-detail')).toContainText('Back Squat')

    // Neu laden: das Detail ist ohne Zwischenzustand wieder da.
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('ex-substitutes')).toBeVisible()
  })

  test('W07: zweite freie Einheit vergleicht mit der ersten, Speicherung bleibt nach Neuladen', async ({ page }) => {
    await openGuest(page)
    await freieEinheit(page, '24', '10')
    await expect(page.getByTestId('summary-row').first()).toHaveAttribute('data-verdict', 'first')
    let a = (await bestand(page)).athletes[0]
    expect(a.workouts).toHaveLength(1)

    await freieEinheit(page, '28', '10')
    // Beim zweiten Mal gibt es einen Vorgänger: nicht mehr «first».
    await expect(page.getByTestId('summary-row').first()).not.toHaveAttribute('data-verdict', 'first')
    await expect(page.getByTestId('workout-summary')).toContainText(/%/)

    await page.reload({ waitUntil: 'domcontentloaded' })
    a = (await bestand(page)).athletes[0]
    expect(a.workouts).toHaveLength(2)
    expect(a.workouts.map((w: { exercises: { sets: { weightKg: number }[] }[] }) => w.exercises[0].sets[0].weightKg).sort()).toEqual([24, 28])
  })
})
