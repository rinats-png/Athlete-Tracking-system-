import { expect, test } from '@playwright/test'
import { openDemo, openGuest } from './helpers'
import { athleteNames } from '../src/domain/athleteName'

/** Bedienmängel der Abnahme (PR-6, A13-2, A14-2, A14-4). */

test('A13-2: doppelte Leerzeichen und zerlegte Umlaute gelten als derselbe Name', () => {
  const namen = ['Max Muster', 'Max  Muster', 'Max Müller', 'Max Müller'.normalize('NFD')]
  const out = athleteNames(namen.map((name, i) => ({ id: `id-000${i}`, name, profile: {} as never })))
  expect([...out.values()]).toEqual(['Max Muster #0000', 'Max Muster #0001', 'Max Müller #0002', 'Max Müller #0003'])
})

test('PR-6: die Anforderung steht als eigene Festlegung da, nicht als Perzentil', async ({ page }) => {
  await openDemo(page)
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    for (const a of data.athletes) a.profile.disciplineId = 'judo'
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  })
  await page.goto('/analyse', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: /Tabelle/ }).first().click()
  const tabelle = page.locator('table').filter({ hasText: 'Anforderung' }).first()
  await expect(tabelle).toContainText('von 1')
  expect(await tabelle.innerText()).not.toMatch(/\t(100|90|70)\t/)
  // Entscheid 02: in der Spalte «Einordnung» steht eine Stufe, nie ein einzelner Rang.
  await expect(tabelle.locator('thead')).toContainText('Einordnung')
  for (const zelle of await tabelle.locator('tbody tr td:nth-child(2)').allInnerTexts()) expect(zelle).not.toMatch(/\d/)
  await expect(page.getByTestId('radar-requirement-source')).toContainText('Festlegung von KYDON, ohne Studienquelle')
})

test('A14-4 und A14-2: eigener Titel je Seite, ohne Namen; der Fokus folgt auf die Überschrift', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    data.athletes[0].profile.firstName = 'Quirin'
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page).toHaveTitle('Übersicht · KYDON')
  await page.goto('/mehr', { waitUntil: 'domcontentloaded' })
  await expect(page).toHaveTitle(/ · KYDON$/)
  const vorher = await page.title()
  await page.locator('main a[href="/profil"]').first().press('Enter')
  await expect(page.locator('main h1')).toBeFocused()
  await expect(page).not.toHaveTitle(vorher)
})

test('/profil/import rollt bei 320 px nicht quer, auch mit gelesener Datei', async ({ page }) => {
  await openGuest(page)
  await page.setViewportSize({ width: 320, height: 693 })
  await page.goto('/profil/import', { waitUntil: 'domcontentloaded' })
  await page.locator('input[type="file"]').setInputFiles({ name: 'a.csv', mimeType: 'text/csv', buffer: Buffer.from('Datum;run_5k\n2025-03-01;1234') })
  await expect(page.locator('ul select').first()).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
})
