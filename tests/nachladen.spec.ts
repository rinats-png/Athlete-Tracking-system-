import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { grantConsent, withdrawConsent } from '../src/domain/health'
import type { StoredData } from '../src/lib/store/localStore'
import { openGuest } from './helpers'
import { FakeServer, TRAINER, USER, device, syncState } from './syncServer'
import { person, storeOf } from './syncKern'

/**
 * Ein nachgeladener Baustein scheitert am Netz, dann ist das Netz wieder da, und
 * niemand lädt neu (`src/lib/bausteine.ts`, `src/lib/nachladen.ts`).
 *
 * Chrome bis mindestens 151, Firefox und WebKit behalten den Fehlschlag bis zum
 * Neuladen (`scripts/cloud/messung-nachladen.mjs`); ein neues Chrome nicht. Grün auf
 * einem neuen Chrome allein beweist hier also nichts.
 */

test.beforeEach(() => { test.setTimeout(90_000) })

const AT = '2026-12-01T08:00:00.000Z'
const bestand = (widerrufen = false): StoredData => {
  const a = person('athlete-1', 'Ada')
  a.profile = { ...a.profile, birthDate: '1998-04-02', onboardingCompletedAt: AT }
  const health = grantConsent(a.health, 'lab', AT)
  return storeOf({ ...a, health: widerrufen ? withdrawConsent(health, 'lab', '2026-12-03T08:00:00.000Z') : health })
}
const ohneWorker = (context: BrowserContext) =>
  context.addInitScript(() => { if (navigator.serviceWorker) navigator.serviceWorker.register = () => Promise.reject(new Error('Prüfung')) })
/** Kappt die Dateien, bis `an()` gerufen wird, und zählt, wie oft nach ihnen gefragt wurde. */
async function gekappt(context: BrowserContext, muster: RegExp, inhalt?: string) {
  await ohneWorker(context)
  const stand = { gefragt: 0, weg: true, an: () => { stand.weg = false } }
  await context.route(muster, async (route) => {
    // Mehrere Bausteine heissen «index»: dann entscheidet, was darin steht.
    if (inhalt && !(await (await route.fetch()).text()).includes(inhalt)) return route.fallback()
    stand.gefragt++
    return stand.weg ? route.abort() : route.fallback()
  })
  return stand
}
const netzDa = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('online')))
const abgeglichen = (page: Page) => expect.poll(async () => (await syncState(page)).lastSyncedAt, { timeout: 20_000 }).not.toBeNull()

for (const [was, muster, inhalt] of [
  ['der Baustein selbst', /\/assets\/sync-[^/]+\.js/, undefined],
  ['ein Teil, den er mitbringt', /\/assets\/healthMetaRow-[^/]+\.js/, undefined],
  ['die Bibliothek für das Konto', /\/assets\/index-[^/]+\.js/, 'GoTrueClient'],
] as const) {
  test(`Abgleich: es fehlte ${was}`, async ({ browser }) => {
    const { context, page } = await device(browser, new FakeServer(), bestand())
    const netz = await gekappt(context, muster, inhalt)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect.poll(() => netz.gefragt, { timeout: 15_000 }).toBeGreaterThan(0)
    await page.waitForTimeout(1_500)
    expect((await syncState(page)).lastSyncedAt).toBeNull()
    netz.an()
    await netzDa(page)
    await abgeglichen(page)
  })
}

test('Rückzug einer Freigabe: es fehlte ein Teil, den er mitbringt', async ({ browser }) => {
  const server = new FakeServer()
  server.shares = [{ owner_id: USER, coach_id: TRAINER, athlete_id: 'athlete-1', category: 'lab', envelope: 'x', payload: 'v1.x', updated_at: '2026-12-02T08:00:00.000Z' }]
  const { context, page } = await device(browser, server, bestand(true))
  const netz = await gekappt(context, /\/assets\/shareCopy-[^/]+\.js/)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect.poll(() => netz.gefragt, { timeout: 15_000 }).toBeGreaterThan(0)
  await page.waitForTimeout(1_500)
  expect(server.shares.length).toBe(1)
  netz.an()
  await netzDa(page)
  await expect.poll(() => server.shares.length, { timeout: 20_000 }).toBe(0)
})

test('Widerrufenes geht aus den abgewiesenen Rohwerten, sobald das Aufräumen doch ankommt', async ({ browser }) => {
  const roh = { id: 'q1', day: 'kaputt', marker: 'ferritin', value: 48, note: 'N-L-q1', createdAt: AT, updatedAt: AT }
  const { context, page } = await device(browser, new FakeServer(), bestand(true), {
    'kydon.quarantine.v1': JSON.stringify([{ kind: 'health.labs', id: 'athlete-1/q1', reason: 'invalid', raw: roh, savedAt: AT, schemaVersion: 1 }]),
  })
  const netz = await gekappt(context, /\/assets\/withdrawnCopies-[^/]+\.js/)
  const liegt = () => page.evaluate(() => (localStorage.getItem('kydon.quarantine.v1') ?? '').includes('N-L-q1'))
  await page.goto('/hinweise', { waitUntil: 'domcontentloaded' })
  await expect.poll(() => netz.gefragt, { timeout: 15_000 }).toBeGreaterThan(0)
  await page.waitForTimeout(1_000)
  expect(await liegt()).toBe(true)
  netz.an()
  await netzDa(page)
  await expect.poll(liegt, { timeout: 15_000 }).toBe(false)
})

test('Sprache: fehlten alle Wörterbücher beim Start, kommt sie ohne Neuladen', async ({ page, context }) => {
  await openGuest(page)
  await page.evaluate(() => localStorage.setItem('kydon.locale', 'fr'))
  const netz = await gekappt(context, /\/assets\/(fr|en)(\.extra)?-[^/]*\.js/)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('main h1').first()).toBeVisible()
  await expect(page.locator('main h1').first()).not.toHaveText(/Aperçu|Vue|ensemble/)
  netz.an()
  await netzDa(page)
  await expect(page.locator('main h1').first()).toHaveText(/Aperçu|Vue|ensemble/, { timeout: 15_000 })
})

test('Kein Baustein läuft zweimal: jede Datei hat genau eine Adresse', async ({ browser }) => {
  const { context, page } = await device(browser, new FakeServer(), bestand())
  const netz = await gekappt(context, /\/assets\/sync-[^/]+\.js/)
  const adressen: string[] = []
  page.on('request', (r) => { if (r.url().includes('/assets/')) adressen.push(r.url()) })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect.poll(() => netz.gefragt, { timeout: 15_000 }).toBeGreaterThan(0)
  netz.an()
  await netzDa(page)
  await abgeglichen(page)
  expect(adressen.filter((a) => /[?#]/.test(a))).toEqual([])
})
