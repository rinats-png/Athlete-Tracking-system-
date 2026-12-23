import { expect, test, type Browser, type Page } from '@playwright/test'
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

test('das zweite Gerät war beim Löschen offline: es behält alles und bringt es zurück', async ({ browser }) => {
  const { server, a, b } = await zwei(browser)
  const vorher = await stand(b.page)
  const zeilen = [server.documents.length, server.series.length]
  await b.context.setOffline(true)
  leeren(server)
  server.deletedAt = '2030-01-01T00:00:00Z'
  await a.page.close()
  await b.context.setOffline(false)
  await syncRun(b.page, '/profil')
  await b.page.waitForTimeout(3_000)
  expect([await stand(b.page), server.documents.length, server.series.length]).toEqual([vorher, ...zeilen])
  expect(await b.page.evaluate(() => localStorage.getItem('kydon.sync.enabled'))).not.toBe('off')
})

test('das auslösende Gerät: nach dem Zeitpunkt wird hochgeladen, nichts entfernt; die alte Einwilligung gilt nicht mehr', async ({ browser }) => {
  const { server, a } = await zwei(browser)
  const vorher = await stand(a.page)
  await a.page.evaluate((id) => localStorage.setItem(`kydon.ai.consent.v1:${id}`, JSON.stringify({ state: 'granted', version: 1 })), USER)
  leeren(server)
  server.deletedAt = '2030-01-02T00:00:00Z'
  await syncRun(a.page, '/profil')
  await a.page.waitForTimeout(3_000)
  expect(await stand(a.page)).toBe(vorher)
  expect(server.documents.length).toBeGreaterThan(0)
  expect(await a.page.evaluate((id) => localStorage.getItem(`kydon.ai.consent.v1:${id}`), USER)).toBeNull()
})
