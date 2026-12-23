import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { FakeServer, device, filledStore, syncRun } from './syncServer'

/**
 * Was noch unterwegs ist, wenn jemand sich abmeldet, das Gerät leert oder alles
 * löscht, schreibt danach nichts mehr hin. Ergänzt `geraet-raeumen.spec.ts` (das
 * Fenster geht dazwischen zu) und `nachladen.spec.ts` (ein Baustein kommt später).
 *
 * Gegen den nachgestellten Server; nur synthetische Daten.
 */

test.beforeEach(() => { test.setTimeout(90_000) })

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-expose-headers': '*' }
/** Hält eine Antwort zurück, bis `los()` gerufen wird. */
async function verspaetet(context: BrowserContext, muster: string, body: unknown) {
  const stand = { gefragt: 0, los: () => {} }
  const frei = new Promise<void>((da) => { stand.los = da })
  await context.route(muster, async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 200, headers: cors })
    stand.gefragt++
    await frei
    await route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(body) }).catch(() => undefined)
  })
  return stand
}
const PRO = [{ product: 'athlete_pro', status: 'active', current_period_end: null }]
const stufe = (page: Page) => page.evaluate(() => localStorage.getItem('kydon.billing.v1'))

async function offen(browser: Browser) {
  const store = filledStore()
  store.athletes[0].notes = 'QBESTAND'
  const { page, context } = await device(browser, new FakeServer(), store, { 'kydon.billing.mode': 'on' })
  // Das Räumen leert auch die Marke des Prüfgeräts (`device`): ohne sie meldete der Prüfaufbau es neu an.
  await context.addInitScript(() => {
    const clear = Storage.prototype.clear
    Storage.prototype.clear = function () {
      const session = this === sessionStorage
      clear.call(this)
      if (session) sessionStorage.setItem('geraet', '1')
    }
  })
  await syncRun(page)
  return { page, context }
}

test('Abmelden, während die Bezahlstufe unterwegs ist: das nächste Konto erbt sie nicht', async ({ browser }) => {
  const { page, context } = await offen(browser)
  const antwort = await verspaetet(context, '**/rest/v1/entitlements**', PRO)
  const abmelden = await verspaetet(context, '**/auth/v1/logout**', {})
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect.poll(() => antwort.gefragt, { timeout: 15_000 }).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Abmelden', exact: true }).click()
  await expect.poll(() => abmelden.gefragt, { timeout: 15_000 }).toBeGreaterThan(0)
  // Die Sitzung gilt noch, bis der Dienst das Abmelden bestätigt.
  antwort.los()
  await page.waitForTimeout(1_000)
  abmelden.los()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.auth')).catch(() => 'unterwegs'), { timeout: 15_000 }).toBeNull()
  await page.waitForTimeout(1_000)
  expect(await stufe(page)).toBeNull()
})

test('Gerät leeren, während ein zweites Fenster auf die Bezahlstufe wartet: es legt sie nicht mehr ab', async ({ browser }) => {
  const { page, context } = await offen(browser)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('sign-out-wipe')).toBeVisible({ timeout: 20_000 })
  const antwort = await verspaetet(context, '**/rest/v1/entitlements**', PRO)
  const zwei = await context.newPage()
  await zwei.addInitScript(() => sessionStorage.setItem('geraet', '1'))
  await zwei.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  await expect.poll(() => antwort.gefragt, { timeout: 15_000 }).toBeGreaterThan(0)
  await page.bringToFront()
  await page.getByTestId('sign-out-wipe').click()
  await page.getByTestId('sign-out-wipe-confirm').click()
  await expect.poll(() => zwei.evaluate(() => localStorage.getItem('kydon.auth')), { timeout: 15_000 }).toBeNull()
  antwort.los()
  await zwei.waitForTimeout(2_000)
  expect(await stufe(zwei)).toBeNull()
})

test('Alle Daten löschen, während ein zweites Fenster seine Zweitschrift schreibt: der alte Stand kommt nicht zurück', async ({ browser }) => {
  const { page, context } = await offen(browser)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('button', { name: 'Alle Daten löschen' })).toBeVisible({ timeout: 20_000 })
  const zwei = await context.newPage()
  // Der langsame Rechner: IndexedDB antwortet diesem Fenster erst nach dem Löschen.
  await zwei.addInitScript(() => {
    sessionStorage.setItem('geraet', '1')
    const open = IDBFactory.prototype.open
    IDBFactory.prototype.open = function (...args) {
      const request = open.apply(this, args)
      if (!sessionStorage.getItem('langsam')) return request
      Object.defineProperty(request, 'onsuccess', { set: (then: (e: Event) => void) => request.addEventListener('success', (e) => void setTimeout(() => then.call(request, e), 6_000)) })
      return request
    }
    // Was dieses Fenster ablegt, obwohl es im Bestand nicht mehr steht. Sein nächster Stand deckte es wieder zu.
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args: Parameters<typeof put>) {
      const alt = JSON.stringify(args[0]).includes('QBESTAND') && !(localStorage.getItem('kydon.data.v1') ?? '').includes('QBESTAND')
      if (alt) sessionStorage.setItem('verspaetet', String(args[1]))
      return put.apply(this, args)
    }
  })
  await zwei.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  await expect(zwei.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 })
  await zwei.waitForTimeout(3_000)
  // Es erfährt, dass sein Bestand einmal abgeglichen ist, und führt die Zweitschrift nach.
  await zwei.evaluate(() => {
    sessionStorage.setItem('langsam', '1')
    const stand = JSON.parse(localStorage.getItem('kydon.sync.v1')!)
    localStorage.setItem('kydon.sync.v1', JSON.stringify({ ...stand, lastSyncedAt: null }))
    window.dispatchEvent(new Event('kydon:sync-state'))
  })
  await page.getByRole('button', { name: 'Alle Daten löschen' }).click()
  await page.getByRole('button', { name: 'Ja, löschen' }).click()
  await page.waitForTimeout(9_000)
  expect(await zwei.evaluate(() => sessionStorage.getItem('verspaetet'))).toBeNull()
  const liegt = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((da) => { const r = indexedDB.open('kydon'); r.onsuccess = () => da(r.result) })
    const alle = await new Promise<unknown[]>((da) => { const r = db.transaction('snapshots').objectStore('snapshots').getAll(); r.onsuccess = () => da(r.result) })
    db.close()
    return JSON.stringify(alle)
  })
  expect(liegt).not.toContain('QBESTAND')
})
