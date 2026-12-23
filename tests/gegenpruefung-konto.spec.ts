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

test('Profil: ein unmögliches Gewicht lässt sich nicht speichern, eine halb getippte Körpergrösse landet nicht im Bestand', async ({ page }) => {
  await openGuest(page)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const speichern = page.getByRole('button', { name: 'Gewicht speichern' })
  await page.getByLabel('Körpergewicht', { exact: true }).fill('9999')
  await expect(speichern).toBeDisabled()
  await page.getByLabel('Körpergewicht', { exact: true }).fill('80')
  await expect(speichern).toBeEnabled()
  const groesse = page.getByLabel('Körpergrösse', { exact: true })
  await groesse.fill('1')
  await expect(groesse).toHaveValue('1')
  const profil = () => page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    return (d.athletes.find((a: { id: string }) => a.id === d.activeAthleteId) ?? d.athletes[0]).profile.heightCm
  })
  await groesse.fill('181')
  await expect.poll(profil).toBe(181)
  await groesse.fill('9')
  await page.waitForTimeout(1500)
  expect(await profil()).toBe(181)
})

test('Profil: ein Geburtsdatum aus dem Jahr 19 wird gemeldet und nicht gespeichert', async ({ page }) => {
  await openGuest(page)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const feld = page.getByTestId('profile-birth-date')
  const geboren = () => page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    return (d.athletes.find((a: { id: string }) => a.id === d.activeAthleteId) ?? d.athletes[0]).profile.birthDate
  })
  await feld.fill('1990-05-05')
  await expect.poll(geboren).toBe('1990-05-05')
  await feld.fill('0019-05-05')
  await expect(feld).toHaveAttribute('aria-invalid', 'true')
  await page.waitForTimeout(1500)
  expect(await geboren()).toBe('1990-05-05')
})

for (const pfad of ['/training', '/profil', '/tagebuch', '/plan/block']) {
  test(`Doppelte Schrift bei 320 px verschiebt ${pfad} nicht`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 })
    await openDemo(page)
    await page.goto(pfad, { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main h1, main h2').first()).toBeVisible()
    await page.waitForTimeout(800)
    // Jede Schrift wirklich verdoppeln: die Schrift steht in px und folgt der Wurzelgrösse nicht.
    await page.evaluate(() => {
      const alle = [...document.querySelectorAll<HTMLElement>('body *')].filter((e) => !e.closest('svg'))
      const px = alle.map((e) => parseFloat(getComputedStyle(e).fontSize))
      alle.forEach((e, i) => e.style.setProperty('font-size', `${px[i] * 2}px`, 'important'))
    })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  })
}
