import { expect, test, type Page } from '@playwright/test'
import { FakeServer, USER, device, filledStore, syncRun } from './syncServer'

/**
 * Fremdprüfung Löschschutz (`cloud/b-loeschschutz-app` bd1799c1, docs/sprint/FREMDPRUEFUNG-P0.md). Migration B ist
 * nachgestellt. Braucht einen Bau jenes Stands (`KYDON_DIST`).
 */
test.beforeEach(() => { test.setTimeout(120_000) })

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
const json = (status: number, body: unknown) => ({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(body) })
const ergebnisse = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes as { results: unknown[] }[]).reduce((n, a) => n + a.results.length, 0))

for (const weg of [true, false]) {
  /** `delete-account` entfernt zwischen Datenlöschung und Vermerk alle Dateien, je Athlet zwei Anfragen: bricht es dort ab, fehlt der Vermerk. */
  test(`D1 vorgemerkt, Daten ${weg ? 'schon weg, aber ohne Vermerk am Konto' : 'noch da (Kontrolle)'}: «Konto weiter nutzen» leert das Gerät nicht`, async ({ browser }) => {
    const server = new FakeServer()
    server.pools = { [USER]: USER }
    const { page, context } = await device(browser, server, filledStore())
    await syncRun(page)
    const vorher = await ergebnisse(page)
    expect(vorher).toBeGreaterThan(0)
    let vorgemerkt = true
    await context.route('**/rest/v1/rpc/my_account_deletion', (r) => r.fulfill(json(200, vorgemerkt)))
    await context.route('**/rest/v1/rpc/resume_account', (r) => { vorgemerkt = false; return r.fulfill(json(200, null)) })
    // Der Räumungsstand rückt beim Löschen der Kontodaten auch in der echten Datenbank nach (gemessen); ohne ihn wäre D1 leer grün.
    if (weg) { server.documents = []; server.series = []; server.purgedThrough = 1_000_000 }
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('deletion-pending')).toContainText('noch da', { timeout: 20_000 })
    await page.getByTestId('deletion-resume').click()
    await expect(page.getByTestId('deletion-pending')).toHaveCount(0)
    await page.waitForTimeout(15_000)
    expect(await ergebnisse(page), 'Messungen auf dem Gerät').toBe(vorher)
  })
}

test('D2 Daten weg, «Konto weiter nutzen» gewählt: danach steht nirgends mehr «Bitte lösche noch einmal»', async ({ browser }) => {
  const server = new FakeServer()
  server.pools = { [USER]: USER }
  const { page, context } = await device(browser, server, filledStore())
  await syncRun(page)
  let vorgemerkt = true
  server.documents = []
  server.series = []
  await context.route('**/rest/v1/rpc/my_account_deletion', (r) => r.fulfill(json(200, vorgemerkt)))
  await context.route('**/rest/v1/rpc/resume_account', (r) => { vorgemerkt = false; return r.fulfill(json(200, null)) })
  await context.route('**/auth/v1/user', (r) => r.fulfill(json(200, { id: USER, email: 'pruef@baseline.test', app_metadata: vorgemerkt ? { data_deleted: true } : {} })))
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('deletion-pending')).toContainText('sind gelöscht', { timeout: 20_000 })
  await page.waitForTimeout(5_000)
  await page.getByTestId('deletion-resume').click()
  await expect(page.getByTestId('deletion-pending')).toHaveCount(0)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('delete-account')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('Bitte lösche noch einmal')).toHaveCount(0)
})
