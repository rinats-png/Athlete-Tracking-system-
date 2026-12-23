import { expect, test } from '@playwright/test'
import { FakeServer, USER, device, filledStore } from './syncServer'

/**
 * Ein Abgleich dieses Geräts hängt 15 s im Schreiben, länger als das Löschen wartet. Kommt die Antwort danach,
 * darf der Lauf nichts mehr schreiben. Was beim Server schon unterwegs ist, hält nur die Serverregel auf.
 */
for (const wo of ['im selben Fenster', 'in einem zweiten Fenster'] as const) test(`nach dem Löschen schreibt ein hängender Lauf ${wo} nichts mehr`, async ({ browser }) => {
  test.setTimeout(120_000)
  const server = new FakeServer()
  server.pools = { [USER]: USER }
  const { page, context } = await device(browser, server, filledStore())
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
  let released = false
  let hanging = false
  const later: string[] = []
  await context.route('**/rest/v1/athlete_documents*', async (r) => {
    if (r.request().method() === 'GET' || hanging) return r.fallback()
    hanging = true
    await new Promise((done) => setTimeout(done, 15_000))
    released = true
    // Die hängende Anfrage selbst speichert hier nichts: es geht um die Schreibvorgänge DANACH.
    await r.fulfill({ status: 201, headers: cors, contentType: 'application/json', body: JSON.stringify({ updated_at: '2030-01-01T00:00:00Z' }) }).catch(() => {})
  })
  context.on('request', (r) => {
    if (released && /\/rest\/v1\/(athlete_|rpc\/push_series|health_)/.test(r.url()) && !['GET', 'OPTIONS'].includes(r.method())) later.push(`${r.method()} ${new URL(r.url()).pathname}`)
  })
  await context.route('**/functions/v1/delete-account', (r) => {
    server.documents = []
    server.series = []
    return r.fulfill({ status: 500, headers: cors, contentType: 'application/json', body: '{"error":"auth_delete_failed"}' })
  })
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect.poll(() => hanging, { timeout: 30_000 }).toBe(true)
  // Im zweiten Fenster lässt sich nichts abbrechen: dort hält nur die Laufmarke.
  const hier = wo === 'im selben Fenster' ? page : await context.newPage()
  if (hier !== page) await hier.goto('/profil', { waitUntil: 'domcontentloaded' })
  await hier.getByTestId('delete-account').click()
  await hier.getByTestId('delete-account-confirm').click()
  await expect(hier.getByRole('alertdialog').getByRole('alert')).toContainText('Nur zum Teil gelöscht', { timeout: 40_000 })
  await expect.poll(() => released, { timeout: 20_000 }).toBe(true)
  await page.waitForTimeout(5_000)
  expect([later, server.documents.length, server.series.length]).toEqual([[], 0, 0])
})
