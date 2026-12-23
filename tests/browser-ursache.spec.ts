import { expect, test } from '@playwright/test'
import { FakeServer, device, filledStore, syncRun, syncState } from './syncServer'

/** Sucht die Ursache, wenn nach dem ersten Abgleich keiner mehr durchkommt. Meldet nur, was der Browser sieht. */
test('erster Abgleich, neu geladen, zweiter Abgleich', async ({ browser }) => {
  test.setTimeout(90_000)
  const server = new FakeServer()
  const { page } = await device(browser, server, filledStore())
  const log: string[] = []
  page.on('requestfailed', (r) => { if (r.url().includes('supabase')) log.push(`gescheitert ${r.method()} ${new URL(r.url()).pathname} ${r.failure()?.errorText}`) })
  page.on('console', (m) => { if (m.type() === 'error') log.push(`Konsole ${m.text().slice(0, 160)}`) })
  const lage = async (wann: string) =>
    console.log(`LAGE ${test.info().project.name} ${wann}`, JSON.stringify({
      ...(await page.evaluate(async () => ({ sw: navigator.serviceWorker?.controller != null, sperren: navigator.locks ? await navigator.locks.query().then((q) => ({ gehalten: q.held?.map((l) => l.name), wartend: q.pending?.map((l) => l.name) })) : 'keine' }))),
      zuletzt: (await syncState(page)).lastSyncedAt, server: server.calls.length, log: log.slice(-8),
    }))
  await syncRun(page)
  await lage('nach dem ersten')
  const before = (await syncState(page)).lastSyncedAt
  for (const n of [1, 2]) {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(12_000)
    await lage(`neu geladen ${n}`)
  }
  expect((await syncState(page)).lastSyncedAt).not.toBe(before)
})
