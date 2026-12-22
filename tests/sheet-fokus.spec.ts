import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'

test('Blatt: Tab bleibt im Blatt, Escape schließt und gibt den Fokus zurück', async ({ page }) => {
  await openDemo(page)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  const opener = page.getByTestId('checkin-open')
  await opener.click()
  const sheet = page.getByRole('dialog')
  await expect(sheet).toBeVisible()
  const inside = () => page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab')
    expect(await inside()).toBe(true)
  }
  await sheet.focus()
  await page.keyboard.press('Shift+Tab')
  expect(await inside()).toBe(true)
  // Eine Eingabe rendert den Aufrufer neu: der Fokus bleibt, wo er ist.
  const control = sheet.getByRole('radio').nth(2)
  await control.focus()
  await page.keyboard.press('Enter')
  await expect(control).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  await expect(opener).toBeFocused()
})
