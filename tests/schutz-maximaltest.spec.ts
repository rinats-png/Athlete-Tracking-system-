import { expect, test, type Page } from '@playwright/test'
import { openDemo, openGuest } from './helpers'

/**
 * Sicherheitshinweise vor Maximaltests (docs/forschung/schwellen/vorschlaege.md,
 * L7–L9). KYDON-Regel, nicht wissenschaftlich geprüft. Nichts davon wird
 * gespeichert: es wäre eine Gesundheitsangabe.
 */

test.describe('Test durchführen', () => {
  test('Maximaltest: Warnzeichen mit Notruf und «heute nicht testen» über dem Häkchen', async ({ page }) => {
    await openGuest(page)
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    const abort = page.locator('[data-field="abort"]')
    for (const word of ['KYDON-Regel', 'Brustschmerz', 'Atemnot', 'Herzstolpern', 'Notruf']) await expect(abort).toContainText(word)
    const gate = page.getByTestId('effort-gate')
    for (const word of ['KYDON-Regel', 'Fieber', 'Schwangerschaft']) await expect(gate).toContainText(word)
    // Ein Häkchen, keine zweite Abfrage.
    await expect(gate.getByRole('checkbox')).toHaveCount(1)
  })

  test('submaximaler Test ohne diese Zeilen', async ({ page }) => {
    await openGuest(page)
    await page.goto('/tests/vt1_talk_test', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('[data-field="abort"]')).toBeVisible()
    await expect(page.locator('[data-field="abort"]')).not.toContainText('Herzstolpern')
  })
})

async function asCoach(page: Page) {
  await openDemo(page)
  await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    store.role = 'coach'
    const today = new Date().toISOString().slice(0, 10)
    store.testDays = [{ id: 'td', title: 'Testtag', plannedOn: today, batterySlug: null, testSlugs: ['standing_broad_jump'], athleteIds: [store.athletes[0].id], stationMinutes: 20, startTime: '09:00', breakMinutes: 5, conditions: { surface: '', temperatureC: null, equipment: '' }, createdAt: new Date().toISOString(), completedAt: null }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
  await page.reload({ waitUntil: 'domcontentloaded' })
}

test.describe('Trainerbereich', () => {
  test('Gruppentest zeigt den Hinweis, ohne zu sperren', async ({ page }) => {
    await asCoach(page)
    await page.goto('/trainer/gruppentest?test=standing_broad_jump', { waitUntil: 'domcontentloaded' })
    const warn = page.getByTestId('group-warning')
    for (const word of ['KYDON-Regel', 'Fieber', 'Brustschmerz', 'Atemnot', 'Notruf']) await expect(warn).toContainText(word)
    await expect(page.locator('main').getByRole('textbox').first()).toBeEnabled()
  })

  test('Kiosk zeigt den Hinweis', async ({ page }) => {
    await asCoach(page)
    await page.goto('/trainer/kiosk?test=standing_broad_jump', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('group-warning')).toContainText('Brustschmerz')
  })

  test('Stationsblatt druckt Hinweis und Abbruchgründe', async ({ page }) => {
    await asCoach(page)
    await page.goto('/trainer/testtag/td', { waitUntil: 'domcontentloaded' })
    await page.emulateMedia({ media: 'print' })
    const sheet = page.getByTestId('station-sheet').first()
    await expect(sheet).toContainText('Brustschmerz')
    await expect(sheet).toContainText('Abbruch')
  })
})

test('am Feld «Abbruchgrund» steht: keine Gesundheitsangaben eintragen', async ({ page }) => {
  await openGuest(page)
  await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await page.getByRole('checkbox', { name: /Leistungsgrenze/ }).check()
  await expect(page.getByTestId('abort-no-health')).toContainText('keine Gesundheitsangaben')
})
