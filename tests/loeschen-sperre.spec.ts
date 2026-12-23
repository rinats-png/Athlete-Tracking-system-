import { expect, test, type Browser, type Route } from '@playwright/test'
import { FakeServer, USER, device, filledStore, syncRun } from './syncServer'

/** Wer auf DIESEM Gerät löscht, lässt den eigenen Abgleich vorher zu Ende laufen und hält ihn bis zum Schluss an. */
test.beforeEach(() => { test.setTimeout(120_000) })

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
const gate = () => { let open!: () => void; const wait = new Promise<void>((done) => { open = done }); return { wait, open } }
const halb = (server: FakeServer, r: Route) => {
  server.documents = []
  server.series = []
  return r.fulfill({ status: 500, contentType: 'application/json', headers: cors, body: '{"error":"auth_delete_failed"}' })
}
async function open(browser: Browser) {
  const server = new FakeServer()
  server.pools = { [USER]: USER }
  return { server, ...(await device(browser, server, filledStore())) }
}

test('ein Abgleich, der beim Tippen auf «Löschen» schon schreibt, ist fertig, bevor gelöscht wird', async ({ browser }) => {
  const { server, page, context } = await open(browser)
  const hold = gate()
  let writing = false
  let asked = false
  await context.route('**/rest/v1/athlete_documents*', async (r) => {
    if (r.request().method() === 'GET') return r.fallback()
    writing = true
    await hold.wait
    return r.fallback()
  })
  await context.route('**/functions/v1/delete-account', (r) => { asked = true; return halb(server, r) })
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect.poll(() => writing, { timeout: 30_000 }).toBe(true)
  await page.getByTestId('delete-account').click()
  await page.getByTestId('delete-account-confirm').click()
  await page.waitForTimeout(2_000)
  const early = asked
  hold.open()
  await expect(page.getByRole('alertdialog').getByRole('alert')).toContainText('Nur zum Teil gelöscht', { timeout: 30_000 })
  await page.waitForTimeout(3_000)
  expect([early, server.documents.length, server.series.length]).toEqual([false, 0, 0])
})

test('ein Abgleich, der während des Löschens fällig wird, schreibt nichts zurück', async ({ browser }) => {
  const { server, page, context } = await open(browser)
  await syncRun(page, '/profil')
  const hold = gate()
  await context.route('**/functions/v1/delete-account', async (r) => {
    server.documents = []
    server.series = []
    await hold.wait
    return halb(server, r)
  })
  await page.getByTestId('delete-account').click()
  await page.getByTestId('delete-account-confirm').click()
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await page.waitForTimeout(4_000)
  const during = server.documents.length
  hold.open()
  await expect(page.getByRole('alertdialog').getByRole('alert')).toContainText('Nur zum Teil gelöscht', { timeout: 30_000 })
  await page.waitForTimeout(3_000)
  expect([during, server.documents.length, server.series.length]).toEqual([0, 0, 0])
})
