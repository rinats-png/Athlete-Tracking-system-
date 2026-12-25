import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { FakeServer, USER, device, filledStore, syncRun } from './syncServer'

/** Migration B nachgestellt: der Zeitpunkt `my_data_deleted_at` schützt jedes Gerät, auch das, das offline war. */
test.beforeEach(() => { test.setTimeout(180_000) })

const stand = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes as { results: unknown[] }[]).reduce((n, a) => n + a.results.length, 0))
async function zwei(browser: Browser) {
  const server = new FakeServer()
  server.pools = { [USER]: USER }
  server.deletedAt = null
  const a = await device(browser, server, filledStore())
  await syncRun(a.page, '/profil')
  const b = await device(browser, server, filledStore())
  await syncRun(b.page, '/profil')
  return { server, a, b }
}
const leeren = (server: FakeServer) => {
  server.documents = []
  server.series = []
  server.purgedThrough = 1_000_000
}

/** Bis zur Antwort bleibt hier alles, und dort liegt nichts (Betreiberentscheid 25.12.2026). Dann: «Ja, wieder hochladen». */
async function hochladen(page: Page, server: FakeServer, vorher: number) {
  await expect(page.getByTestId('upload-question')).toBeVisible({ timeout: 30_000 })
  await page.waitForTimeout(3_000)
  expect([await stand(page), server.documents.length, server.series.length]).toEqual([vorher, 0, 0])
  await page.getByTestId('upload-yes').click()
}

test('das zweite Gerät war beim Löschen offline: es behält alles, fragt und bringt es erst auf Antwort zurück', async ({ browser }) => {
  const { server, a, b } = await zwei(browser)
  const vorher = await stand(b.page)
  const zeilen = [server.documents.length, server.series.length]
  await b.context.setOffline(true)
  leeren(server)
  server.deletedAt = '2030-01-01T00:00:00Z'
  await a.page.close()
  await b.context.setOffline(false)
  await b.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await hochladen(b.page, server, vorher)
  await expect.poll(async () => [await stand(b.page), server.documents.length, server.series.length], { timeout: 30_000 }).toEqual([vorher, ...zeilen])
  expect(await b.page.evaluate(() => localStorage.getItem('kydon.sync.enabled'))).not.toBe('off')
})

test('das auslösende Gerät: nach dem Zeitpunkt wird gefragt, dann hochgeladen, nichts entfernt; die alte Einwilligung gilt nicht mehr', async ({ browser }) => {
  const { server, a } = await zwei(browser)
  const vorher = await stand(a.page)
  await a.page.evaluate((id) => localStorage.setItem(`kydon.ai.consent.v1:${id}`, JSON.stringify({ state: 'granted', version: 1 })), USER)
  leeren(server)
  server.deletedAt = '2030-01-02T00:00:00Z'
  await a.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await hochladen(a.page, server, vorher)
  await expect.poll(() => server.documents.length, { timeout: 30_000 }).toBeGreaterThan(0)
  expect(await stand(a.page)).toBe(vorher)
  expect(await a.page.evaluate((id) => localStorage.getItem(`kydon.ai.consent.v1:${id}`), USER)).toBeNull()
})

for (const mitB of [true, false]) {
  test(`L1 die Daten werden gelöscht, während der Abgleich eines anderen Geräts liest (${mitB ? 'mit' : 'ohne'} Migration B): es leert sich nicht`, async ({ browser }) => {
    const { server, a, b } = await zwei(browser)
    await a.page.close()
    if (!mitB) server.deletedAt = undefined
    let flag = false
    await b.context.route('**/auth/v1/user', (r) => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify({ id: USER, email: 'pruef@baseline.test', app_metadata: flag ? { data_deleted: true } : {} }) }))
    const vorher = await stand(b.page)
    const halt = await anhalten(b.context)
    await b.page.reload({ waitUntil: 'domcontentloaded' })
    await halt.reached
    leeren(server)
    if (mitB) server.deletedAt = '2030-01-03T00:00:00Z'
    else flag = true
    halt.release()
    await b.page.waitForTimeout(8_000)
    expect(await stand(b.page)).toBe(vorher)
  })
}

/** Den nächsten Lauf beim ersten Lesen (Zähler) anhalten: was danach kommt, liest den Stand nach der Löschung. */
async function anhalten(context: BrowserContext) {
  let release = () => {}
  let arrived = () => {}
  const reached = new Promise<void>((r) => (arrived = r))
  const open = new Promise<void>((r) => (release = r))
  let once = true
  await context.route('**/rest/v1/sync_revisions*', async (r) => {
    if (!once) return r.fallback()
    once = false
    arrived()
    await open
    return r.fallback().catch(() => {})
  })
  return { reached, release: () => release() }
}

test('L2 solange das Konto gesperrt ist, merkt sich kein Abgleich den Zeitpunkt: der Hinweis bleibt «gelöscht»', async ({ browser }) => {
  const { server, a, b } = await zwei(browser)
  await a.page.close()
  await b.context.route('**/rest/v1/rpc/my_account_deletion', (r) => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: 'true' }))
  leeren(server)
  server.deletedAt = '2030-01-04T00:00:00Z'
  await b.page.reload({ waitUntil: 'domcontentloaded' })
  await expect(b.page.getByTestId('deletion-pending')).toContainText('sind gelöscht', { timeout: 20_000 })
  await b.page.getByRole('button', { name: /abgleichen/i }).first().click()
  await b.page.waitForTimeout(3_000)
  await b.page.reload({ waitUntil: 'domcontentloaded' })
  await expect(b.page.getByTestId('deletion-pending')).toContainText('sind gelöscht', { timeout: 20_000 })
  expect(server.documents.length).toBe(0)
})
