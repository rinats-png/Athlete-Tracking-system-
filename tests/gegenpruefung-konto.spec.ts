import { expect, test } from '@playwright/test'
import { openColdStart, openDemo, openGuest, stubAuth } from './helpers'

/** Befunde der Gegenprüfung «Einstieg und Konto»: was Bedienung oder Lesbarkeit brach. */

test('Registrierung: «Zurück» und wieder «Weiter» behält Name und E-Mail, nicht das Passwort', async ({ page }) => {
  await stubAuth(page)
  await openColdStart(page)
  await page.getByRole('tab', { name: 'Konto anlegen' }).click()
  await page.getByRole('button', { name: /Ich betreue ein Team/ }).click()
  await page.getByRole('button', { name: /Coach Team/ }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByLabel('Name').fill('Sam Trainer')
  await page.getByLabel('E-Mail').fill('sam@example.org')
  await page.getByLabel('Passwort').fill('einLangesPasswort')
  await page.getByRole('button', { name: 'Zurück' }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect(page.getByLabel('Name')).toHaveValue('Sam Trainer')
  await expect(page.getByLabel('E-Mail')).toHaveValue('sam@example.org')
  await expect(page.getByLabel('Passwort')).toHaveValue('')
})

test('Datenimport: die Auswahlfelder bleiben im Bildschirm', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await openGuest(page)
  await page.goto('/profil/import', { waitUntil: 'domcontentloaded' })
  await page.setInputFiles('input[type="file"]', { name: 'werte.csv', mimeType: 'text/csv', buffer: Buffer.from('Datum;Griffkraft\n05.01.2026;48\n', 'utf-8') })
  const felder = page.locator('li select')
  await expect(felder).toHaveCount(2)
  const raus = await felder.evaluateAll((l) => l.filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > window.innerWidth }).length)
  expect(raus).toBe(0)
})

test('Flächenkopf mit Knopf: bei 320 px und Französisch zerfällt der Titel nicht', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await openDemo(page)
  await page.evaluate(() => localStorage.setItem('kydon.locale', 'fr'))
  await page.goto('/peakweek', { waitUntil: 'domcontentloaded' })
  const titel = page.locator('.panel h2').first()
  await expect(titel).toBeVisible()
  // Höchstens zwei Zeilen für ein einziges Wort.
  const zeilen = await titel.evaluate((e) => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)))
  expect(zeilen).toBeLessThanOrEqual(2)
})
