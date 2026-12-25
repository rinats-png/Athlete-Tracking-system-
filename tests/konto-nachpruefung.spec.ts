import { expect, test, type Browser, type Page } from '@playwright/test'
import { FakeServer, USER, device, filledStore, syncRun } from './syncServer'

/** Nachbesserung zur Fremdprüfung von `cloud/b-konto-abo` 71b79bab. Nachgestellter Server, synthetische Daten. */
test.beforeEach(() => { test.setTimeout(120_000) })

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
const json = (status: number, body: unknown) => ({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(body) })

async function open(browser: Browser) {
  const server = new FakeServer()
  server.pools = { [USER]: USER }
  const { page, context } = await device(browser, server, filledStore())
  await syncRun(page)
  return { server, page, context }
}
/** Ab jetzt sind die Daten auf dem Server gelöscht, das Anmeldekonto besteht und trägt den Vermerk. */
async function halb(server: FakeServer, context: Awaited<ReturnType<typeof open>>['context']) {
  server.documents = []
  server.series = []
  await context.route('**/auth/v1/user', (r) => r.fulfill(json(200, { id: USER, email: 'pruef@baseline.test', app_metadata: { data_deleted: true } })))
}
const athletes = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes.map((a: { id: string; results: unknown[] }) => [a.id, a.results.length]))
const profil = async (page: Page) => {
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('delete-account')).toBeVisible({ timeout: 20_000 })
}

test('L3: ohne Vermerk auf dem Gerät liest die App vor der Meldung den Vermerk am Konto', async ({ browser }) => {
  const { server, page, context } = await open(browser)
  await profil(page)
  await halb(server, context)
  await context.route('**/functions/v1/delete-account', (r) => r.fulfill(json(502, { error: 'billing_cancel_failed' })))
  await page.getByTestId('delete-account').click()
  await page.getByTestId('delete-account-confirm').click()
  const alert = page.getByRole('alertdialog').getByRole('alert')
  await expect(alert).toContainText('wurden entfernt')
  await expect(alert).not.toContainText('nicht gelöscht')
  await expect(alert).toContainText('auf jedem neuen Gerät')
})

test('L3: eine neue Anmeldung nimmt den Vermerk nicht weg', async ({ browser }) => {
  const { page } = await open(browser)
  await page.evaluate((user) => {
    localStorage.setItem('kydon.account.deleting.v1', JSON.stringify({ user, at: Date.now() - 600_000, partial: true }))
    localStorage.removeItem('kydon.auth')
  }, USER)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('tab', { name: 'Anmelden' }).click()
  await page.locator('input[type="email"]').fill('pruef@baseline.test')
  await page.locator('input[type="password"]').fill('pruef-passwort-123')
  await page.locator('input[type="password"]').press('Enter')
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.auth')), { timeout: 20_000 }).not.toBeNull()
  await page.waitForTimeout(1_000)
  expect(await page.evaluate(() => localStorage.getItem('kydon.account.deleting.v1'))).toContain('"partial":true')
})

test('Abgleich nach halber Löschung einschalten: erst die Warnung, dann wird hochgeladen und nichts entfernt', async ({ browser }) => {
  const { server, page, context } = await open(browser)
  const before = await athletes(page)
  // Wie mit Revisionszähler: was dort endgültig entfernt wurde, gälte dem Abgleich als gelöscht.
  server.purgedThrough = 1_000_000
  await halb(server, context)
  await profil(page)
  await expect(page.getByTestId('sync-paused')).toBeVisible({ timeout: 20_000 })
  const enable = page.getByTestId('sync-panel').getByRole('button', { name: 'Abgleich wieder einschalten' })
  await enable.click()
  await expect(page.getByTestId('sync-after-delete')).toContainText('nichts entfernt')
  await page.getByTestId('sync-after-delete').getByRole('button', { name: 'Abbrechen' }).click()
  await page.waitForTimeout(5_000)
  expect([server.documents.length, await athletes(page)]).toEqual([0, before])
  await enable.click()
  await page.getByTestId('sync-after-delete-confirm').click()
  await expect.poll(() => server.documents.length, { timeout: 30_000 }).toBeGreaterThan(0)
  expect(await athletes(page)).toEqual(before)
})
