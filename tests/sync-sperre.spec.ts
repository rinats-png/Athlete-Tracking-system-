import { expect, test } from '@playwright/test'
import { FakeServer, device, filledStore, syncRun, syncState } from './syncServer'

/**
 * `withSyncLock` wartete ohne Frist auf `navigator.locks`. Hielt ein anderes Fenster die Sperre und kam nicht weiter
 * (vom Browser eingefroren), wartete jeder Abgleich hier für immer. Jetzt: Nach einer Frist sagt der
 * Status es ehrlich, übertragen wird nichts an der Sperre vorbei, und später wird es von selbst noch einmal versucht.
 *
 * Die Uhr ist gestellt (`page.clock`): Die Frist muss über `setTimeout` laufen, `AbortSignal.timeout` sähe sie nicht.
 */
test('ein anderes Fenster hält den Abgleich und kommt nicht weiter: dieses sagt es, statt endlos zu warten', async ({ browser }) => {
  test.setTimeout(90_000)
  const server = new FakeServer()
  const { page, context } = await device(browser, server, filledStore())
  await syncRun(page)
  const held = await context.newPage()
  await held.addInitScript(() => sessionStorage.setItem('geraet', '1'))
  await held.goto('/hilfe', { waitUntil: 'domcontentloaded' })
  await held.evaluate(() => new Promise<void>((there) => void navigator.locks.request('kydon-sync', () => (there(), new Promise(() => {})))))

  const last = (await syncState(page)).lastSyncedAt
  await page.clock.install()
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('sync-panel').getByRole('button', { name: 'Jetzt abgleichen' }).click()
  await expect(page.getByTestId('sync-status')).toHaveAttribute('data-state', 'working')
  const writes = server.writes.length
  await page.clock.fastForward('20:00')
  await expect(page.getByTestId('sync-held'), 'ein anderes Fenster hält den Abgleich').toBeVisible({ timeout: 5_000 })
  await expect(page.getByTestId('sync-status')).not.toHaveAttribute('data-state', 'working')
  expect((await syncState(page)).lastSyncedAt, 'kein «abgeglichen»').toBe(last)
  expect(server.writes.length, 'nichts an der Sperre vorbei').toBe(writes)

  // Das andere Fenster ist zu: Es geht von selbst weiter, ohne dass jemand tippt.
  await held.close()
  await page.clock.fastForward('20:00')
  await expect.poll(async () => (await syncState(page)).lastSyncedAt, { timeout: 20_000 }).not.toBe(last)
  await expect(page.getByTestId('sync-attention')).toHaveCount(0)
})
