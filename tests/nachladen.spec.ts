import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { grantConsent, withdrawConsent } from '../src/domain/health'
import type { StoredData } from '../src/lib/store/localStore'
import { openGuest, stubSession } from './helpers'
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

/** Der Gerätespeicher wurde geräumt, die Zweitschrift gehört einem anderen Konto, und zum Weglegen fehlt der Baustein. */
async function fremdeZweitschrift(browser: Browser) {
  const { context, page } = await device(browser, new FakeServer(), bestand())
  await ohneWorker(context)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await abgeglichen(page)
  await expect.poll(() => page.evaluate(() => new Promise<boolean>((da) => {
    const o = indexedDB.open('kydon')
    o.onsuccess = () => {
      const r = o.result.transaction('snapshots').objectStore('snapshots').get('current')
      r.onsuccess = () => { o.result.close(); da(!!r.result?.ownership?.user) }
    }
  })), { timeout: 20_000 }).toBe(true)
  // Ohne laufende App, sonst schriebe sie den Bestand wieder hin.
  await page.goto('/favicon.svg')
  await page.evaluate((session) => {
    for (const k of Object.keys(localStorage)) if (/^kydon\.(data|sync|unsent)/.test(k)) localStorage.removeItem(k)
    // Der Reiter merkt sich, wer ihn geöffnet hat: hier beginnt das andere Konto neu.
    sessionStorage.clear()
    sessionStorage.setItem('geraet', '1')
    localStorage.setItem('kydon.auth', JSON.stringify(session))
    localStorage.setItem('kydon.sync.user', session.user.id)
  }, stubSession(undefined, TRAINER))
  const netz = await gekappt(context, /\/assets\/unsent-[^/]+\.js/)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  const abgelegt = () => page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.unsent.v1') ?? '[]') as { user: string }[]).map((c) => c.user))
  return { page, netz, abgelegt }
}

test('Fremde Zweitschrift: sie liegt sofort als Sicherung da, auch wenn kein Baustein ankommt, und geht mit «Alle Daten löschen»', async ({ browser }) => {
  const { page, netz, abgelegt } = await fremdeZweitschrift(browser)
  // Wartete sie auf den Baustein, überschriebe der Bestand des neuen Kontos sie inzwischen.
  await expect.poll(abgelegt, { timeout: 5_000 }).toEqual([USER])
  // Ein anderes Fenster hat inzwischen einen eigenen Bestand angelegt: sonst stünde hier der Einstieg.
  await page.evaluate((newValue) => {
    localStorage.setItem('kydon.data.v1', newValue)
    window.dispatchEvent(new StorageEvent('storage', { key: 'kydon.data.v1', newValue, storageArea: localStorage }))
  }, JSON.stringify(bestand()))
  netz.an()
  await page.evaluate(() => { history.pushState(null, '', '/profil'); window.dispatchEvent(new PopStateEvent('popstate')) })
  await page.getByRole('button', { name: 'Alle Daten löschen' }).click()
  await page.getByRole('button', { name: 'Ja, löschen' }).click()
  await netzDa(page)
  await page.waitForTimeout(3_000)
  expect(await abgelegt()).toEqual([])
})

test('Verlassen der Seite: ein abgebrochener Baustein lädt nicht neu und zeigt keine Fehleransicht', async ({ browser }) => {
  const { context, page } = await device(browser, new FakeServer(), bestand())
  await ohneWorker(context)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await abgeglichen(page)
  // Der Bildschirm ist unterwegs, als die Seite verlassen wird; das Ziel antwortet langsam.
  let weg = () => {}
  const gegangen = new Promise<void>((da) => { weg = da })
  let gefragt = 0
  await context.route(/\/assets\/[^/]+\.js/, async (route) => { gefragt++; await gegangen; await route.abort().catch(() => undefined) })
  await context.route('**/ziel.html', async (route) => { await new Promise((da) => setTimeout(da, 3_000)); await route.fulfill({ contentType: 'text/html', body: '<h1>Ziel</h1>' }) })
  const seiten: string[] = []
  page.on('request', (r) => { if (r.isNavigationRequest()) seiten.push(new URL(r.url()).pathname) })
  await page.evaluate(() => { history.pushState(null, '', '/tagebuch'); window.dispatchEvent(new PopStateEvent('popstate')) })
  await expect.poll(() => gefragt, { timeout: 10_000 }).toBeGreaterThan(0)
  await page.evaluate(() => { setTimeout(() => window.location.assign('/ziel.html'), 0) })
  await page.waitForTimeout(500)
  weg()
  await page.waitForTimeout(1_000)
  await expect(page.getByRole('heading', { name: 'Ziel' })).toBeVisible({ timeout: 10_000 })
  expect(seiten).toEqual(['/ziel.html'])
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

/** Schlüsselnamen, die gerade irgendwo stehen (`auth.signIn`), auch in Beschriftungen. */
const schluessel = (page: Page) =>
  page.evaluate(() => {
    const t = [document.body.innerText, ...[...document.querySelectorAll('[aria-label],[title],[placeholder]')].flatMap((e) => ['aria-label', 'title', 'placeholder'].map((a) => e.getAttribute(a) ?? ''))].join('\n')
    return (t.match(/\b[a-z][a-zA-Z]+(?:\.[a-zA-Z_0-9]+)+\b/g) ?? []).filter((x) => !/^(www|kydon)\.|\.(de|com|csv|json|ch|org|ts|test)$/.test(x))
  })
/** Sammelt sie laufend, auch wenn sie nur kurz aufblitzen; übersteht ein Neuladen. */
async function sammleSchluessel(page: Page) {
  await page.addInitScript(() => {
    setInterval(() => {
      for (const m of (document.body?.innerText ?? '').match(/\b[a-z][a-zA-Z]+(?:\.[a-zA-Z_0-9]+)+\b/g) ?? []) {
        if (/^(www|kydon)\.|\.(de|com|csv|json|ch|org|ts|test)$/.test(m)) continue
        sessionStorage.setItem('gesehen', [...new Set([...(sessionStorage.getItem('gesehen') ?? '').split(' ').filter(Boolean), m])].join(' '))
      }
    }, 40)
  })
  return () => page.evaluate(() => sessionStorage.getItem('gesehen') ?? '')
}

for (const pfad of ['/profil', '/verlauf', '/plan'])
  test(`Zusatzwörterbuch kommt nicht an, ${pfad}: Ausweichsprache, danach von selbst die eigene`, async ({ page, context }) => {
    await openGuest(page)
    await page.evaluate(() => localStorage.setItem('kydon.locale', 'fr'))
    const netz = await gekappt(context, /\/assets\/fr\.extra-[^/]*\.js/)
    const gesehen = await sammleSchluessel(page)
    await page.goto(pfad, { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main h1').first()).toBeVisible()
    await expect.poll(() => netz.gefragt, { timeout: 15_000 }).toBeGreaterThan(0)
    await page.waitForTimeout(1_500)
    const vorher = await page.locator('main').innerText()
    expect(await schluessel(page)).toEqual([])
    await page.evaluate(() => { (window as unknown as { gleich: boolean }).gleich = true })
    netz.an()
    await netzDa(page)
    // Derselbe Bildschirm, ohne Neuladen.
    await expect.poll(() => page.locator('main').innerText(), { timeout: 15_000 }).not.toBe(vorher)
    expect(await page.evaluate(() => (window as unknown as { gleich?: boolean }).gleich)).toBe(true)
    expect(await gesehen()).toBe('')
  })

test('Zusatzwörterbuch fehlt in jeder Sprache: Hinweis mit «Neu laden» statt Schlüsselnamen', async ({ page, context }) => {
  await openGuest(page)
  const netz = await gekappt(context, /\/assets\/\w\w\.extra-[^/]*\.js/)
  const gesehen = await sammleSchluessel(page)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('route-error').getByRole('button', { name: 'Neu laden' })).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(1_500)
  expect(await gesehen()).toBe('')
  netz.an()
  await page.getByTestId('route-error').getByRole('button', { name: 'Neu laden' }).click()
  await expect(page.getByRole('button', { name: 'Alle Daten löschen' })).toBeVisible({ timeout: 15_000 })
  expect(await gesehen()).toBe('')
})

test('Sprachwechsel, und der Zusatzteil der neuen Sprache fehlt: nie Schlüsselnamen, danach die neue Sprache', async ({ page, context }) => {
  await openGuest(page)
  await page.evaluate(() => localStorage.setItem('kydon.locale', 'fr'))
  // Von Französisch auf Deutsch: Deutsch hatte bisher keine Ausweichsprache.
  const netz = await gekappt(context, /\/assets\/(de|en)\.extra-[^/]*\.js/)
  const gesehen = await sammleSchluessel(page)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('main h1').first()).toBeVisible()
  await page.locator('main select').filter({ has: page.locator('option[value="sv"]') }).first().selectOption('de')
  await expect.poll(() => netz.gefragt, { timeout: 15_000 }).toBeGreaterThan(0)
  await page.waitForTimeout(1_500)
  expect(await schluessel(page)).toEqual([])
  netz.an()
  await netzDa(page)
  await expect(page.getByRole('button', { name: 'Alle Daten löschen' })).toBeVisible({ timeout: 15_000 })
  expect(await gesehen()).toBe('')
})
