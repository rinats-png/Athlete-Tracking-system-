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
