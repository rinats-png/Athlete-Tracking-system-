import { expect, test, type Page } from '@playwright/test'
import { CURRENT_SCHEMA_VERSION } from '../src/lib/store/schema'
import { openGuest } from './helpers'

/**
 * Ein Fenster läuft mit der alten Fassung weiter, während ein anderes schon die
 * neue hat: die getippte Eingabe darf nicht still verloren gehen.
 * Mit echten Bauten: tests/fassungswechsel.spec.ts, tests/fremdpruefung-uebernahme.spec.ts.
 */
const DATA = 'kydon.data.v1'
const messwert = (page: Page) => page.getByLabel(/^Distanz/)
const tippen = async (page: Page) => {
  await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await messwert(page).fill('2800')
}
const anheben = (page: Page) =>
  page.evaluate(([key, v]) => {
    const d = JSON.parse(localStorage.getItem(key) as string)
    d.version = v
    localStorage.setItem(key, JSON.stringify(d))
    return localStorage.getItem(key)
  }, [DATA, CURRENT_SCHEMA_VERSION + 1] as const)

test('hebt ein anderes Fenster den Bestand an, verwirft «Speichern» die Messung nicht', async ({ page, context }) => {
  await openGuest(page)
  await tippen(page)
  const zweites = await context.newPage()
  await zweites.goto('/favicon.svg')
  const stand = await anheben(zweites)

  const hinweis = page.getByTestId('outdated-window')
  await expect(hinweis).toContainText('nichts mehr gespeichert')
  await expect(page.getByTestId('newer-version-notice')).toHaveCount(0)
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await page.waitForTimeout(1_200)
  expect(new URL(page.url()).pathname).toBe('/tests/cooper_12min')
  await expect(messwert(page)).toHaveValue('2800')
  await expect(hinweis).toBeInViewport()
  await expect(hinweis).toBeFocused()
  expect(await page.evaluate((k) => localStorage.getItem(k), DATA)).toBe(stand)

  // Wege hinaus bleiben offen, das Neuladen auch.
  await page.locator('main a[href="/tests"]').first().click()
  await expect.poll(() => new URL(page.url()).pathname).toBe('/tests')
  await hinweis.getByRole('button', { name: 'Neu laden' }).click()
  await expect(page.getByTestId('newer-version-notice')).toBeVisible()
})

test('ein offenes Dialogfenster geht mit seinem Knopf zu und gibt «Neu laden» frei', async ({ page, context }) => {
  await openGuest(page)
  await page.addInitScript(() => localStorage.setItem('kydon.whatsnew.seen', '2026-01-01'))
  await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
  const fenster = page.getByTestId('whats-new')
  await expect(fenster).toBeVisible()
  const zweites = await context.newPage()
  await zweites.goto('/favicon.svg')
  await anheben(zweites)
  const hinweis = page.getByTestId('outdated-window')
  await expect(hinweis).toHaveCount(1)
  await fenster.getByRole('button').click()
  await expect(fenster).toBeHidden()
  await expect(hinweis).toBeFocused()
  await hinweis.getByRole('button', { name: 'Neu laden' }).click()
  await expect(page.getByTestId('newer-version-notice')).toBeAttached()
})

test('ohne neuere Fassung im anderen Fenster speichert alles wie immer', async ({ page, context }) => {
  await openGuest(page)
  await tippen(page)
  const zweites = await context.newPage()
  await zweites.goto('/favicon.svg')
  await zweites.evaluate((k) => localStorage.setItem(k, `${localStorage.getItem(k)} `), DATA)
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await page.waitForURL('**/ergebnis/**')
  await expect(page.getByTestId('outdated-window')).toHaveCount(0)
})

test('kommt der Timer nicht an, bleibt der Bildschirm mit der Eingabe stehen', async ({ page }) => {
  await openGuest(page)
  await page.route(/QuickTimerPanel.*\.js/, (r) => r.abort())
  await tippen(page)
  await page.evaluate(() => ((window as unknown as { marke: number }).marke = 1))
  await page.getByRole('button', { name: 'Schnellaktionen öffnen' }).click()
  await page.getByTestId('orb-timer').click()
  await expect(page.getByTestId('part-missing')).toContainText('Deine Eingaben bleiben stehen')
  await expect(page.getByTestId('route-error')).toHaveCount(0)
  await expect(messwert(page)).toHaveValue('2800')
  expect(await page.evaluate(() => (window as unknown as { marke?: number }).marke)).toBe(1)
  // Schliessen und noch einmal öffnen: der Hinweis kommt wieder, nie ein stummer Knopf.
  await page.getByTestId('part-missing').getByRole('button', { name: 'Schliessen' }).click()
  await expect(page.getByTestId('part-missing')).toHaveCount(0)
  await page.getByRole('button', { name: 'Schnellaktionen öffnen' }).click()
  await page.getByTestId('orb-timer').click()
  await expect(page.getByTestId('part-missing')).toBeVisible()
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await page.waitForURL('**/ergebnis/**')
})
