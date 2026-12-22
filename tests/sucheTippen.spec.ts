import { expect, test } from '@playwright/test'
import { openGuest } from './helpers'

/** A14-13: Das Suchfeld darf auf einem langsamen Gerät keine Zeichen verlieren. */
test('Suche: schnelles Tippen bei gedrosseltem Prozessor verliert nichts', async ({ page }) => {
  await openGuest(page)
  await page.goto('/suche', { waitUntil: 'domcontentloaded' })
  const field = page.locator('main input').first()
  await field.waitFor()
  await page.waitForTimeout(1500) // Bibliothek nachgeladen
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await field.pressSequentially('Griffkraft', { delay: 100 })
  await expect(field).toHaveValue('Griffkraft')
  await expect(page).toHaveURL(/q=Griffkraft/)
})

test('Suche: über die Lupe leeren und «zurück» zeigt die Eingabe wieder', async ({ page }) => {
  await openGuest(page)
  await page.goto('/suche', { waitUntil: 'domcontentloaded' })
  const field = page.locator('main input').first()
  await field.pressSequentially('Griffkraft', { delay: 20 })
  await expect(page).toHaveURL(/q=Griffkraft/)
  await page.locator('a[href="/suche"]').first().click()
  await expect(field).toHaveValue('')
  await page.goBack()
  await expect(field).toHaveValue('Griffkraft')
})
