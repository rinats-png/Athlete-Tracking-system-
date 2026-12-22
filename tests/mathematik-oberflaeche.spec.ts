import { expect, test } from '@playwright/test'
import { openGuest } from './helpers'

/** Abweichungen aus docs/sprint/MATHEMATIK-PRUEFUNG.md, so wie sie auf dem Bildschirm erscheinen. */
test('M-A04: 25 Klimmzüge sind ein Ergebnis und keine 1RM-Schätzung', async ({ page }) => {
  test.fail(true, 'Mangel M-A04: jede Wiederholungszahl über 10 gilt als geschätztes 1RM (dataQuality.ts)')
  await openGuest(page)
  await page.goto('/tests/pull_up_max_reps', { waitUntil: 'domcontentloaded' })
  const form = page.locator('#ergebnis-erfassen')
  await form.locator('input:not([type="date"]):not([type="checkbox"])').first().fill('25')
  await page.getByRole('button', { name: /speichern/i }).last().click()
  await expect(page).toHaveURL(/\/ergebnis\//)
  await expect(page.getByRole('main')).toContainText('25')
  await page.screenshot({ path: '/tmp/claude-0/s/479909395648/scratchpad/bilder/ma04.png', fullPage: true })
  expect((await page.getByRole('main').innerText()).match(/.*(Datenqualität|1RM|1-RM|geschätzt).*/gi) ?? []).not.toContainEqual(expect.stringMatching(/1RM|geschätzt/i))
})
