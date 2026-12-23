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
