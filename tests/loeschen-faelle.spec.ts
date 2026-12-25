import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { FakeServer, USER, device, filledStore, syncRun } from './syncServer'

/**
 * «Konto löschen», wenn es halb gelingt, hängt oder das Fenster dazwischen
 * zugeht. Regel: nie «erledigt», solange etwas übrig ist, nie «fehlgeschlagen»,
 * wenn alles gelöscht ist, und jeder Schritt lässt sich wiederholen.
 */

test.beforeEach(() => { test.setTimeout(120_000) })

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
async function setUp(browser: import('@playwright/test').Browser) {
  const server = new FakeServer()
  server.pools = { [USER]: USER }
  const { page, context } = await device(browser, server, filledStore())
  // Das Räumen leert auch die Marke des Prüfgeräts (`device`): ohne sie legte der Prüfaufbau den Bestand neu an.
  await context.addInitScript(() => {
    const clear = Storage.prototype.clear
    Storage.prototype.clear = function () {
      const session = this === sessionStorage
      clear.call(this)
      if (session) sessionStorage.setItem('geraet', '1')
    }
  })
  await syncRun(page)
  return { server, page, context }
}
/** Die Antwort der Funktion; wie beim echten Dienst sind die Daten danach je nach Fall schon weg. */
async function answer(context: BrowserContext, status: number, error: string, before: () => void = () => {}, more: object = {}) {
  await context.unroute('**/functions/v1/delete-account')
  await context.route('**/functions/v1/delete-account', (r) => {
    before()
    return r.fulfill({ status, contentType: 'application/json', headers: cors, body: status === 200 ? '{"ok":true}' : JSON.stringify({ error, ...more }) })
  })
}
const profile = async (page: Page) => {
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('delete-account')).toBeVisible({ timeout: 20_000 })
}
async function remove(page: Page) {
  await page.getByTestId('delete-account').click()
  await page.getByTestId('delete-account-confirm').click()
}
const alert = (page: Page) => page.getByRole('alertdialog').getByRole('alert')
const athletes = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.data.v1') ?? '{"athletes":[]}').athletes as { name: string }[]).length)

test('halb gelöscht: die Meldung sagt es, der Abgleich lädt nichts zurück, und es bleibt wahr', async ({ browser }) => {
  const { server, page, context } = await setUp(browser)
  await answer(context, 500, 'auth_delete_failed', () => { server.documents = []; server.series = [] })
  await profile(page)
  await remove(page)
  await expect(alert(page)).toContainText('Nur zum Teil gelöscht')
  await expect(page.getByTestId('delete-unclear')).toHaveCount(0)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(8_000)
  expect([server.documents.length, server.series.length]).toEqual([0, 0])
  await profile(page)
  await expect(page.getByTestId('delete-partial')).toBeVisible()
  // Ein späteres Nein nimmt nicht zurück, was schon gelöscht ist.
  for (const [status, error] of [[500, 'delete_failed'], [502, 'billing_cancel_failed']] as const) {
    await answer(context, status, error)
    await remove(page)
    await expect(alert(page)).toContainText('Nur zum Teil gelöscht')
    await profile(page)
  }
  await answer(context, 200, '')
  await remove(page)
  await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 20_000 })
  expect(await athletes(page)).toBe(0)
  expect(await page.evaluate(() => localStorage.getItem('kydon.account.deleting.v1'))).toBeNull()
})

test('Abo nicht beendet: die Meldung nennt das Abo, alles bleibt', async ({ browser }) => {
  const { page, context } = await setUp(browser)
  await answer(context, 502, 'billing_cancel_failed')
  await profile(page)
  await remove(page)
  await expect(alert(page)).toContainText('dass kein Abo weiterläuft')
  expect(await athletes(page)).toBe(1)
})

test('Daten gelöscht, Abo danach nicht beendet (`cancel_failed`): die Meldung nennt beides', async ({ browser }) => {
  const { page, context } = await setUp(browser)
  await answer(context, 502, 'auth_delete_failed', undefined, { billing: 'cancel_failed', data_deleted: true })
  await profile(page)
  await remove(page)
  await expect(alert(page)).toContainText('Nur zum Teil gelöscht')
  await expect(alert(page)).toContainText('Abo')
  expect(await athletes(page)).toBe(1)
})

test('gelöscht, aber das Fenster ging vor dem Räumen zu: der nächste Start räumt', async ({ browser }) => {
  const { page } = await setUp(browser)
  await page.evaluate((user) => localStorage.setItem('kydon.account.deleting.v1', JSON.stringify({ user, at: Date.now(), done: true })), USER)
  await page.reload()
  await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 20_000 })
  expect(await athletes(page)).toBe(0)
  expect(await page.evaluate(() => localStorage.getItem('kydon.account.v1'))).toBeNull()
})

test('die Antwort bleibt aus: nach einer Minute «unklar», der Knopf ist wieder frei', async ({ browser }) => {
  const { page, context } = await setUp(browser)
  let asked = false
  await context.route('**/functions/v1/delete-account', () => void (asked = true))
  await page.clock.install()
  await profile(page)
  await remove(page)
  // Die Minute zählt ab der Anfrage. Unter Last ging sie erst nach dem Vorstellen der Uhr hinaus, und die Frist begann neu.
  await expect.poll(() => asked, { timeout: 20_000 }).toBe(true)
  await expect(page.getByTestId('delete-account-confirm')).toBeDisabled()
  await page.clock.fastForward(61_000)
  await expect(page.getByTestId('delete-unclear')).toBeVisible()
  await expect(page.getByTestId('delete-account-confirm')).toBeEnabled()
})

test('zweites Fenster: nach dem Löschen im ersten schreibt es nichts zurück', async ({ browser }) => {
  const { page, context } = await setUp(browser)
  await profile(page)
  const other = await context.newPage()
  await other.addInitScript(() => sessionStorage.setItem('geraet', '1'))
  await profile(other)
  await answer(context, 200, '')
  await remove(page)
  await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 20_000 })
  // Das zweite Fenster wird wieder benutzt.
  await other.bringToFront()
  await other.evaluate(() => { window.dispatchEvent(new Event('focus')); window.dispatchEvent(new Event('pagehide')) })
  await other.waitForTimeout(3_000)
  await other.close({ runBeforeUnload: true })
  await page.waitForTimeout(1_000)
  expect(await athletes(page)).toBe(0)
})

test('Teaminhaber: die Meldung nennt das Team, alles bleibt', async ({ browser }) => {
  const { page, context } = await setUp(browser)
  await answer(context, 409, 'team_has_members')
  await profile(page)
  await remove(page)
  await expect(alert(page)).toContainText('Du leitest ein Team')
  expect(await athletes(page)).toBe(1)
})

for (const [status, error, text] of [[409, 'team_has_members', 'Du leitest ein Team'], [500, 'delete_failed', 'Dein Konto besteht noch'], [502, 'billing_cancel_failed', 'dass kein Abo weiterläuft']] as const)
  test(`Nein (${error}), nachdem ein Abo schon beendet ist: die Meldung nennt es (KL-1)`, async ({ browser }) => {
    const { page, context } = await setUp(browser)
    await answer(context, status, error, undefined, { subscriptions_ended: true })
    await profile(page)
    await remove(page)
    await expect(alert(page)).toContainText(text)
    await expect(alert(page)).toContainText('Ein laufendes Abo wurde bereits beendet.')
    expect(await athletes(page)).toBe(1)
  })

test('vor dem Bestätigen steht, was mit einem Abo geschieht', async ({ browser }) => {
  const { page, context } = await setUp(browser)
  await context.addInitScript(() => localStorage.setItem('kydon.billing.mode', 'on'))
  await profile(page)
  await page.getByTestId('delete-account').click()
  await expect(page.getByTestId('delete-subscription')).toContainText('nicht anteilig erstattet')
})
