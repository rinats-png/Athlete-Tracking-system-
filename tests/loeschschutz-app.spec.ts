import { expect, test, type Browser } from '@playwright/test'
import { FakeServer, device, filledStore, syncState } from './syncServer'

/**
 * Die App-Seite des Löschschutzes (`lib/supabase/accountDeletion.ts`, `features/auth/DeletionPending.tsx`).
 * Migration B ist nachgestellt; nur synthetische Daten.
 */
test.beforeEach(() => { test.setTimeout(120_000) })

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }

/** `mark`: true/false wie der Server, null = der Server kennt die Funktion nicht. */
async function open(browser: Browser, mark: boolean | null, { deleted = false } = {}) {
  const { page, context } = await device(browser, new FakeServer(), filledStore())
  // Das Räumen leert auch die Marke des Prüfgeräts (`device`): ohne sie legte der Prüfaufbau den Bestand neu an.
  await context.addInitScript(() => {
    const clear = Storage.prototype.clear
    Storage.prototype.clear = function () {
      const session = this === sessionStorage
      clear.call(this)
      if (session) sessionStorage.setItem('geraet', '1')
    }
  })
  const server = { mark, asked: 0, resumed: 0, deletions: 0 }
  const json = (status: number, body: unknown) => ({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(body) })
  await context.route('**/rest/v1/rpc/my_account_deletion', (r) => {
    server.asked++
    return r.fulfill(server.mark === null ? json(404, { code: 'PGRST202', message: 'not found' }) : json(200, server.mark))
  })
  await context.route('**/rest/v1/rpc/resume_account', (r) => { server.resumed++; server.mark = false; return r.fulfill(json(200, null)) })
  await context.route('**/functions/v1/delete-account', (r) => { server.deletions++; return r.fulfill(json(200, { ok: true })) })
  if (deleted) await context.route('**/auth/v1/user', (r) => r.fulfill(json(200, { id: '00000000-0000-0000-0000-000000000001', app_metadata: { data_deleted: true } })))
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('delete-account')).toBeVisible({ timeout: 20_000 })
  return { page, server }
}

test('Server ohne die Funktion: kein Hinweis, der Abgleich läuft wie bisher', async ({ browser }) => {
  const { page, server } = await open(browser, null)
  await expect.poll(async () => (await syncState(page)).lastSyncedAt, { timeout: 20_000 }).not.toBeNull()
  expect(server.asked).toBe(1)
  await expect(page.getByTestId('deletion-pending')).toHaveCount(0)
})

test('vorgemerkt: der Hinweis nennt den Stand, der Abgleich ruht, «Konto weiter nutzen» hebt es auf', async ({ browser }) => {
  const { page, server } = await open(browser, true)
  const note = page.getByTestId('deletion-pending')
  await expect(note).toContainText('noch da')
  await page.waitForTimeout(6_000)
  expect((await syncState(page)).lastSyncedAt).toBeNull()
  expect(server.resumed).toBe(0)
  await page.getByTestId('deletion-resume').click()
  await expect(note).toHaveCount(0)
  expect(server.resumed).toBe(1)
  await expect.poll(async () => (await syncState(page)).lastSyncedAt, { timeout: 20_000 }).not.toBeNull()
})

test('Daten schon gelöscht: das steht da, und der Abgleich ist aus', async ({ browser }) => {
  const { page } = await open(browser, true, { deleted: true })
  const note = page.getByTestId('deletion-pending')
  await expect(note).toContainText('sind gelöscht')
  await expect(note).toContainText('Abgleich ist aus')
})

test('«Erneut löschen» braucht zwei Tipps und räumt danach das Gerät', async ({ browser }) => {
  const { page, server } = await open(browser, true)
  await page.getByTestId('deletion-retry').click()
  expect(server.deletions).toBe(0)
  await page.getByTestId('deletion-retry').click()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.data.v1')).catch(() => 'lädt'), { timeout: 20_000 }).toBeNull()
  expect(server.deletions).toBe(1)
})
