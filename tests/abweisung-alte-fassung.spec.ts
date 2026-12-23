import { expect, test } from '@playwright/test'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { FakeServer, blankStore, device, filledStore, workout } from './syncServer'

/**
 * Der Server nimmt von einer zu alten App-Fassung nichts mehr an (Status 426).
 * Heute schickt ihn niemand; die App muss ihn kennen, bevor sie auf Geräten ist.
 * Gegen eine Nachbildung des Servers: belegt ist, was die App daraus macht.
 */
const abweisen = (server: FakeServer) => server.faults.push(...Array.from({ length: 400 }, () => ({ match: (_m: string, url: string) => url.includes('/rest/v1/'), status: 426 })))
const annehmen = (server: FakeServer) => server.faults.splice(0)
const eigenes = () => storeOf(person('athlete-1', 'Ich', { workouts: [workout('w1', 'A')] }))

test.beforeEach(() => test.setTimeout(90_000))

test('der Abgleich nennt den Grund, behält alles vor und holt es nach dem Aktualisieren nach', async () => {
  const server = new KernServer()
  const a = await Geraet.neu(server, eigenes())
  expect((await a.sync()).ok).toBe(true)
  a.edit('athlete-1', (x) => ({ workouts: [...x.workouts, workout('w2', 'B')] }))
  abweisen(server)
  for (let i = 0; i < 2; i++) expect(await a.sync()).toMatchObject({ ok: false, reason: 'update_required' })
  expect(a.athlete('athlete-1')!.workouts.map((w) => w.id)).toEqual(['w1', 'w2'])
  expect(server.live('workout').map((r) => r.entry_id)).toEqual(['w1'])
  annehmen(server)
  expect(await a.sync()).toMatchObject({ ok: true, reason: null })
  expect(server.live('workout').map((r) => r.entry_id).sort()).toEqual(['w1', 'w2'])
})

test('auch mitten im Lauf und bei der Anmeldung; andere Serverfehler heissen weiter «unbekannt»', async () => {
  const server = new KernServer()
  const a = await Geraet.neu(server, eigenes())
  server.faults.push({ match: (_m, url) => url.includes('push_series'), status: 426 })
  expect((await a.sync()).reason).toBe('update_required')
  server.faults.push({ match: (_m, url) => url.includes('/auth/v1/user'), status: 426 })
  expect((await a.sync()).reason).toBe('update_required')
  server.faults.push({ match: (_m, url) => url.includes('push_series'), status: 500 })
  a.edit('athlete-1', (x) => ({ workouts: [...x.workouts, workout('w2', 'B')] }))
  expect((await a.sync()).reason).toBe('unknown')
  expect(await a.sync()).toMatchObject({ ok: true, reason: null })
})

test('auf dem Bildschirm steht, was zu tun ist; «Jetzt aktualisieren» lädt neu, und die Einträge gehen dann hinaus', async ({ browser }) => {
  const server = new FakeServer()
  abweisen(server)
  const { page } = await device(browser, server, filledStore())
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const hinweis = page.locator('[data-testid="sync-attention"][data-kind="updateRequired"]')
  await expect(hinweis).toBeVisible({ timeout: 30_000 })
  await expect(hinweis).toContainText('bleiben auf diesem Gerät')
  expect(server.writes).toEqual([])
  await page.getByRole('button', { name: 'Jetzt abgleichen' }).click()
  await expect(page.getByTestId('sync-update-required')).toBeVisible({ timeout: 20_000 })
  annehmen(server)
  await page.evaluate(() => ((window as unknown as { alt: number }).alt = 1))
  await hinweis.getByRole('button', { name: 'Jetzt aktualisieren' }).click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { alt?: number }).alt ?? 0).catch(() => 1), { timeout: 45_000 }).toBe(0)
  await expect(page.getByTestId('sync-status')).toHaveAttribute('data-state', 'synced', { timeout: 30_000 })
  await expect(page.getByTestId('sync-attention')).toHaveCount(0)
  expect(server.writes.length).toBeGreaterThan(0)
})

test('ein leeres Gerät behält den Hinweis auch ohne eigene Einträge', async ({ browser }) => {
  const server = new FakeServer()
  abweisen(server)
  const { page } = await device(browser, server, blankStore())
  await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[data-testid="sync-attention"][data-kind="updateRequired"]')).toBeVisible({ timeout: 30_000 })
})

test('weist der Server auch das Erneuern der Anmeldung ab, bleibt man angemeldet und liest den Hinweis', async ({ browser }) => {
  const server = new FakeServer()
  abweisen(server)
  server.faults.push(...Array.from({ length: 400 }, () => ({ match: (_m: string, url: string) => url.includes('/auth/v1/'), status: 426 })))
  const { page } = await device(browser, server, filledStore())
  await page.addInitScript(() => {
    const auth = JSON.parse(localStorage.getItem('kydon.auth') ?? 'null')
    if (auth) localStorage.setItem('kydon.auth', JSON.stringify({ ...auth, expires_in: -60, expires_at: Math.floor(Date.now() / 1000) - 60 }))
  })
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[data-testid="sync-attention"][data-kind="updateRequired"]')).toBeVisible({ timeout: 40_000 })
  await expect(page.getByText('Deine Anmeldung ist abgelaufen')).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('kydon.auth'))).not.toBeNull()
})
