import { expect, test } from '@playwright/test'
import { openDemo, PLAN_ON, PLAN_OFF_REASON } from './helpers'

/**
 * Unabhängige Nachprüfung der Gestaltungsrunde 2 (Uhr, Satzerfassung).
 * Jeder Fall beschreibt einen neuen Mangel aus docs/design/NACHPRUEFUNG-DESIGN-2.md
 * und ist rot, solange der Mangel besteht.
 */

test('N1: Escape im Abschlussblatt verwirft keine Eingaben', async ({ page }) => {
  await openDemo(page)
  await page.goto('/plan/uhr')
  await page.getByTestId('clock-start').click()
  await page.getByTestId('clock-finish-hold').press('Enter')
  await page.getByTestId('finish-note').fill('Schulter zog in Runde zwei')
  await page.keyboard.press('Escape')
  // Entweder bleibt das Blatt offen, oder die Notiz steht beim nächsten Öffnen noch da.
  if ((await page.getByTestId('finish-sheet').count()) === 0) await page.getByTestId('clock-finish-hold').or(page.getByTestId('clock-finish')).press('Enter')
  await expect(page.getByTestId('finish-note')).toHaveValue('Schulter zog in Runde zwei')
})

test('N2: der Plan-Player zeigt auch in reinen Ausdauereinheiten keine Übungskennungen', async ({ page }) => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)
  await openDemo(page)
  await page.goto('/plan/programme/PLN_RUN5K_BASE_8W')
  await page.getByTestId('prog-adopt-button').click()
  await page.goto('/plan/start')
  const einheiten = page.locator('[data-testid^="start-occ-"]')
  await einheiten.first().waitFor()
  const ziele = await einheiten.evaluateAll((els) => els.map((e) => e.getAttribute('href')!))
  // Die erste Einheit mit dem Lauf-ABC (nur Ausdauerblöcke).
  for (const ziel of ziele) {
    await page.goto(ziel)
    const text = page.locator('main')
    await expect(page.locator('h1')).toBeVisible()
    if ((await page.locator('h1').innerText()).includes('Lauf-ABC')) {
      await expect(text).toContainText('Beinschwingen')
      await expect(text).not.toContainText(/EX_[A-Z]+_\d+/)
      return
    }
  }
  throw new Error('keine Einheit mit Lauf-ABC gefunden')
})
