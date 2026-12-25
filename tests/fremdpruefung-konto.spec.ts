import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { FakeServer, USER, device, filledStore, syncRun } from './syncServer'

/**
 * Fremdprüfung der Kontolöschung (`cloud/b-konto-abo` 94d4a6f6): halb gelöscht
 * UND Antwort verloren. Am echten lokalen Stapel gemessen, hier nachgestellt.
 * Braucht einen Bau jenes Stands (`KYDON_DIST`).
 */

test.beforeEach(() => { test.setTimeout(120_000) })

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
async function halbUndOhneAntwort(browser: Browser) {
  const server = new FakeServer()
  server.pools = { [USER]: USER }
  const { page, context } = await device(browser, server, filledStore())
  await syncRun(page)
  await context.route('**/functions/v1/delete-account', (r) => { server.documents = []; server.series = []; return r.abort() })
  await profil(page)
  await loeschen(page)
  await expect(page.getByTestId('delete-unclear')).toBeVisible()
  return { server, page, context }
}
async function profil(page: Page) {
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('delete-account')).toBeVisible({ timeout: 20_000 })
}
async function loeschen(page: Page) {
  await page.getByTestId('delete-account').click()
  await page.getByTestId('delete-account-confirm').click()
}
async function nein(context: BrowserContext, status: number, error: string) {
  await context.unroute('**/functions/v1/delete-account')
  await context.route('**/functions/v1/delete-account', (r) => r.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify({ error }) }))
}

test('L1: Daten sind weg, Antwort verloren, dann Nein wegen des Abos: die App darf nicht «nicht gelöscht» sagen', async ({ browser }) => {
  const { page, context } = await halbUndOhneAntwort(browser)
  await nein(context, 502, 'billing_cancel_failed')
  await loeschen(page)
  const meldung = page.getByRole('alertdialog').getByRole('alert')
  await expect(meldung).toContainText('Abo')
  await expect(meldung).not.toContainText('wurde nicht gelöscht', { timeout: 2_000 })
})

test('L2: nach einem unklaren Versuch vergisst die App den Verdacht nicht durch ein späteres Nein', async ({ browser }) => {
  const { page, context } = await halbUndOhneAntwort(browser)
  await nein(context, 500, 'delete_failed')
  await loeschen(page)
  await expect(page.getByRole('alertdialog').getByRole('alert')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('kydon.account.deleting.v1'))).not.toBeNull()
})

/** Zweites Gerät nach halber Löschung (B3): Der Server vermerkt am Anmeldekonto, dass die Daten gelöscht sind. */
test('B3: das zweite Gerät leert sich nicht und lädt nichts hinauf', async ({ browser }) => {
  const server = new FakeServer()
  server.pools = { [USER]: USER }
  const { page, context } = await device(browser, server, filledStore())
  await syncRun(page)
  const before = await page.evaluate(() => localStorage.getItem('kydon.data.v1'))
  server.documents = []
  server.series = []
  await context.route('**/auth/v1/user', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify({ id: USER, email: 'pruef@baseline.test', app_metadata: { data_deleted: true } }) }))
  await page.reload()
  await page.waitForTimeout(6_000)
  expect([server.documents.length, server.series.length]).toEqual([0, 0])
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('kydon.data.v1')))!).athletes).toHaveLength(JSON.parse(before!).athletes.length)
  await profil(page)
  await expect(page.getByTestId('delete-partial')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('kydon.sync.enabled'))).toBe('off')
})

const nutzer = (vermerk: boolean) => ({ id: USER, aud: 'authenticated', role: 'authenticated', email: 'pruef@baseline.test', created_at: '2026-01-01T00:00:00.000Z', user_metadata: { role: 'athlete', display_name: 'P' }, app_metadata: vermerk ? { data_deleted: true } : {} })
async function kennt(context: BrowserContext, vermerk: boolean) {
  await context.route('**/auth/v1/user', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(nutzer(vermerk)) }))
}

/** Am echten lokalen Stapel gemessen (71b79bab): die Meldung rät selbst zur neuen Anmeldung, und die löscht den Verdacht. */
test('L3: nach einem unklaren Versuch neu angemeldet, wie geraten: ein Nein wegen des Abos sagt nicht «nicht gelöscht»', async ({ browser }) => {
  const { page, context } = await halbUndOhneAntwort(browser)
  await kennt(context, true)
  await context.route('**/auth/v1/logout*', (r) => r.fulfill({ status: 204, headers: cors }))
  await context.route('**/auth/v1/token*', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify({ access_token: 'stub.stub.stub', refresh_token: 'stub', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: nutzer(true) }) }))
  await profil(page)
  await page.getByRole('button', { name: 'Abmelden', exact: true }).first().click()
  // Nach dem Abmelden lädt die Seite neu: ohne diese Pause gingen die Eingaben verloren.
  await page.waitForTimeout(3_000)
  await page.locator('input[type=email]').first().fill('pruef@baseline.test')
  await page.locator('input[type=password]').first().fill('Pruef-12345678')
  await page.locator('input[type=password]').first().press('Enter')
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.auth') != null), { message: 'wieder angemeldet', timeout: 20_000 }).toBe(true)
  await nein(context, 502, 'billing_cancel_failed')
  await profil(page)
  await loeschen(page)
  const meldung = page.getByRole('alertdialog').getByRole('alert')
  await expect(meldung).toContainText('Abo')
  await expect(meldung).not.toContainText('wurde nicht gelöscht', { timeout: 2_000 })
})

/** Der Vermerk am Konto fällt nie: auch wer das Konto danach bewusst weiter nutzt, bekommt auf jedem neuen Gerät nichts. */
for (const mitB of [true, false]) test(`B3b: nach halber Löschung weiter genutzt: ein neues Gerät bekommt den neuen Stand${mitB ? '' : ', ohne Migration B'}`, async ({ browser }) => {
  // Bekannter Rest ohne Migration B: der Abgleich bleibt dort aus, bis ihn jemand von Hand einschaltet. Verloren geht nichts.
  test.fail(!mitB)
  const server = new FakeServer()
  if (mitB) server.deletedAt = '2026-12-01T08:00:00.000Z'
  server.pools = { [USER]: USER }
  const { page: a } = await device(browser, server, filledStore())
  await syncRun(a)
  expect(server.documents.length, 'der neue Stand liegt auf dem Server').toBeGreaterThan(0)
  const leer = filledStore()
  leer.athletes[0].results = []
  const { page: c, context } = await device(browser, server, leer)
  await kennt(context, true)
  await profil(c)
  await c.waitForTimeout(8_000)
  expect(await c.evaluate(() => localStorage.getItem('kydon.sync.enabled')), 'der Abgleich läuft').not.toBe('off')
})
