import { test, expect } from '@playwright/test'
import { openGuest } from './helpers'

/**
 * R12.0 — Fehleransicht der Bildschirme.
 *
 * Anlass: die Breitenprüfung fand zwei Ansichten, in denen ein nachgeladenes
 * Teilpaket nicht ankam. React Router zeigte dann seine englische
 * Entwicklerseite ohne Weg zurück. Jetzt steht die eigene Fehleransicht in
 * der Hülle; Kopf und Navigation bleiben.
 *
 * Der Service Worker ist hier gesperrt: sonst käme das Teilpaket aus seinem
 * Zwischenspeicher, und die Abfangregel sähe die Anfrage nie.
 */
test.use({ serviceWorkers: 'block' })

const TEILPAKET = '**/assets/TestCatalogScreen-*.js'

test('Teilpaket fehlt mit Netz: einmal neu laden, dann Fehleransicht statt Entwicklerseite', async ({ page }) => {
  await openGuest(page)
  let anfragen = 0
  await page.route(TEILPAKET, (route) => {
    anfragen++
    return route.abort()
  })
  let ladungen = 0
  page.on('request', (r) => {
    if (r.isNavigationRequest() && r.frame() === page.mainFrame()) ladungen++
  })
  await page.goto('/tests', { waitUntil: 'domcontentloaded' })
  const fehler = page.getByTestId('route-error')
  await expect(fehler).toBeVisible()
  await expect(fehler).toContainText('Ein Teil der App konnte nicht geladen werden')
  await expect(page.getByText('Unexpected Application Error')).toHaveCount(0)
  // Genau ein selbsttätiges Neuladen: erster Aufruf + ein Neuladen = 2
  // Seitenladungen; die Sperre in der Sitzung verhindert eine Schleife. Je
  // Ladung zwei Versuche am Teilpaket (lib/bausteine.ts), also 4 Anfragen.
  await page.waitForTimeout(1500)
  expect(ladungen).toBe(2)
  expect(anfragen).toBe(4)
  // Die Hülle bleibt stehen: die Fehleransicht sitzt unter Kopf und Navigation.
  await expect(page.getByRole('navigation').first()).toBeVisible()
  // Der Weg zurück funktioniert.
  await page.unroute(TEILPAKET)
  await fehler.getByRole('link', { name: 'Zur Startseite' }).click()
  await expect(page.getByTestId('route-error')).toHaveCount(0)
})

test('Teilpaket fehlt ohne Netz: kein Neuladen, Hinweis auf die einmalige Verbindung', async ({ page }) => {
  await openGuest(page)
  await page.addInitScript(() => Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false }))
  let anfragen = 0
  await page.route(TEILPAKET, (route) => {
    anfragen++
    return route.abort()
  })
  await page.goto('/tests', { waitUntil: 'domcontentloaded' })
  const fehler = page.getByTestId('route-error')
  await expect(fehler).toContainText('braucht einmal eine Verbindung')
  await page.waitForTimeout(1000)
  expect(anfragen).toBe(1)
})

test('Anderer Fehler beim Laden eines Bildschirms: allgemeiner Hinweis, Daten bleiben', async ({ page }) => {
  await openGuest(page)
  await page.route(TEILPAKET, (route) =>
    route.fulfill({ contentType: 'application/javascript', body: 'throw new Error("Prüffehler R12.0")' }),
  )
  await page.goto('/tests', { waitUntil: 'domcontentloaded' })
  const fehler = page.getByTestId('route-error')
  await expect(fehler).toContainText('Hier ist ein Fehler aufgetreten')
  await expect(fehler.getByRole('button', { name: 'Neu laden' })).toBeVisible()
  await expect(page.getByText('Unexpected Application Error')).toHaveCount(0)
})
