import { existsSync, readFileSync } from 'node:fs'
import { createServer, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo, Socket } from 'node:net'
import { extname, join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import config, { PRUEF_DIST } from '../playwright.config'
import { stubSession } from './helpers'
import { FakeServer, USER, device, syncState } from './syncServer'
import { person, storeOf } from './syncKern'

/**
 * Fremdprüfung Nachladen (docs/sprint/FREMDPRUEFUNG-P0.md): der Bau kommt von einem eigenen kleinen
 * Server mit den Kopfzeilen aus `_headers` und der Umleitung aus `_redirects` (Fehlendes → Startseite).
 * Er kann hängen, kappen und alte Dateien vergessen, und er zählt, was wirklich übertragen wurde.
 */
const TYP: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }
const CSP = /Content-Security-Policy: (.*)/.exec(readFileSync(join(PRUEF_DIST, '_headers'), 'utf8'))![1].replace('; upgrade-insecure-requests', '')

interface Lage { url: string; anfragen: string[]; bytes: number; wie: (pfad: string) => 'haengt' | 'kappt' | 'fehlt' | null; hoert: () => void; server: Server }
async function ausliefern(): Promise<Lage> {
  const leitungen = new Set<Socket>()
  const lage = { anfragen: [] as string[], bytes: 0, wie: () => null } as unknown as Lage
  const senden = (res: ServerResponse, datei: string, pfad: string) => {
    const roh = readFileSync(datei)
    const typ = TYP[extname(datei)] ?? 'application/octet-stream'
    const inhalt = /text|json|svg/.test(typ) ? gzipSync(roh) : roh
    lage.bytes += inhalt.length
    res.writeHead(200, {
      'content-type': typ,
      'content-security-policy': CSP,
      'x-content-type-options': 'nosniff',
      ...(inhalt === roh ? {} : { 'content-encoding': 'gzip' }),
      'cache-control': pfad.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate',
    })
    res.end(inhalt)
  }
  const server = createServer((req, res) => {
    const pfad = decodeURIComponent(req.url!.split('?')[0])
    lage.anfragen.push(pfad)
    const wie = lage.wie(pfad)
    if (wie === 'haengt') return
    if (wie === 'kappt') return void req.socket.destroy()
    const datei = join(PRUEF_DIST, pfad)
    senden(res, wie !== 'fehlt' && extname(pfad) && existsSync(datei) ? datei : join(PRUEF_DIST, 'index.html'), pfad)
  })
  server.on('connection', (s) => { leitungen.add(s); s.on('close', () => leitungen.delete(s)) })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  lage.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  lage.server = server
  lage.hoert = () => { server.close(); leitungen.forEach((s) => s.destroy()) }
  return lage
}

// Kein fremder Host ist erreichbar: es gibt nur den kleinen Server hier.
test.use({ launchOptions: { ...config.use?.launchOptions, args: [...(config.use?.launchOptions?.args ?? []), '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1'] } })

let lage: Lage
test.beforeEach(async () => { test.setTimeout(120_000); lage = await ausliefern() })
test.afterEach(() => lage.hoert())

const AT = '2026-12-01T08:00:00.000Z'
const bestand = () => {
  const a = person('athlete-1', 'Ada')
  a.profile = { ...a.profile, birthDate: '1998-04-02', onboardingCompletedAt: AT }
  return storeOf(a)
}
/** Ein eingerichteter Bestand mit einer Sitzung, deren Konto nicht erreichbar ist. Ohne `route`: das Abfangen schaltete den Zwischenspeicher des Browsers ab. */
const eingerichtet = (context: BrowserContext, worker: boolean, extra: Record<string, string> = {}) =>
  context.addInitScript(({ store, worker, extra, session }) => {
    if (!worker && navigator.serviceWorker) navigator.serviceWorker.register = () => Promise.reject(new Error('Prüfung'))
    if (localStorage.getItem('kydon.mode')) return
    const werte = { 'kydon.locale': 'de', 'kydon.intro': 'off', 'kydon.whatsnew.seen': '9999-12-31', 'kydon.mode': 'own', 'kydon.auth': JSON.stringify(session), 'kydon.data.v1': JSON.stringify(store), 'kydon.analytics.consent.v1': JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }), 'kydon.account.v1': JSON.stringify({ name: 'Prueflauf', email: 'pruef@baseline.test', role: 'athlete', planId: null, createdAt: '2026-01-01T00:00:00.000Z', dpaAcceptedAt: null, dpaVersion: null }), ...extra }
    for (const [k, v] of Object.entries(werte)) localStorage.setItem(k, v)
  }, { store: bestand(), worker, extra, session: stubSession(undefined, USER) })
const h1 = (page: Page) => page.locator('main h1:not(:text-is("KYDON"))').first()
/** Der Bildschirm steht, und es ist nicht die Anmeldung: dort wäre hier alles grün, ohne dass etwas geprüft ist. */
const angemeldet = (page: Page) => expect(page.locator('nav').filter({ visible: true }).first()).toBeVisible()
const gehe = (page: Page, pfad: string) => page.evaluate((p) => { history.pushState(null, '', p); window.dispatchEvent(new PopStateEvent('popstate')) }, pfad)

for (const kappen of [false, true]) {
  test(`N1 das Netz hängt beim Holen${kappen ? ', dann reisst es ab' : ' und meldet nie einen Fehler'}: ist es wieder da, wird abgeglichen`, async ({ browser }) => {
    const { context, page } = await device(browser, new FakeServer(), bestand())
    await context.addInitScript(() => { if (navigator.serviceWorker) navigator.serviceWorker.register = () => Promise.reject(new Error('Prüfung')) })
    const haengende = () => lage.anfragen.filter((p) => /\/assets\/sync-/.test(p)).length
    lage.wie = (p) => (/\/assets\/sync-/.test(p) ? 'haengt' : null)
    await page.goto(lage.url, { waitUntil: 'domcontentloaded' })
    await expect.poll(haengende, { timeout: 15_000 }).toBeGreaterThan(0)
    lage.wie = () => null
    if (kappen) (lage.server as Server & { closeAllConnections(): void }).closeAllConnections()
    const vorher = haengende()
    for (let i = 0; i < 12 && (await syncState(page)).lastSyncedAt == null; i++) {
      await page.evaluate(() => { window.dispatchEvent(new Event('online')); document.dispatchEvent(new Event('visibilitychange')) })
      await page.waitForTimeout(3_000)
    }
    expect((await syncState(page)).lastSyncedAt, `nach 36 s mit Netz; neue Anfragen: ${haengende() - vorher}`).not.toBeNull()
  })
}

for (const sprache of ['de', 'fr']) {
  test(`N2 erster Start ohne Service Worker (${sprache}): keine Datei wird zweimal übertragen`, async ({ browser }) => {
    const context = await browser.newContext()
    await eingerichtet(context, false, { 'kydon.locale': sprache })
    const page = await context.newPage()
    await page.goto(lage.url)
    await expect(h1(page)).toBeVisible()
    await angemeldet(page)
    await page.waitForTimeout(2_500)
    for (const p of ['/verlauf', '/plan', '/tests', '/profil']) { await gehe(page, p); await expect(h1(page)).toBeVisible(); await page.waitForTimeout(500) }
    const dateien = lage.anfragen.filter((p) => p.startsWith('/assets/'))
    console.log(`${sprache}: ${dateien.length} Anfragen, ${new Set(dateien).size} Dateien, ${Math.round(lage.bytes / 1024)} KB`)
    expect(dateien.filter((p, i) => dateien.indexOf(p) !== i)).toEqual([])
    await context.close()
  })
}

test('N3 nach dem ersten Besuch ohne Server: die App startet und jeder Bildschirm öffnet', async ({ browser }) => {
  const context = await browser.newContext()
  await eingerichtet(context, true)
  let page = await context.newPage()
  await page.goto(lage.url)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller != null || navigator.serviceWorker.getRegistration().then((r) => r?.active?.state === 'activated')), { timeout: 60_000 }).toBe(true)
  lage.wie = () => 'kappt'
  await page.close()
  page = await context.newPage()
  await page.goto(lage.url)
  await expect(h1(page)).toBeVisible()
  await angemeldet(page)
  const gesehen: string[] = []
  for (const p of ['/verlauf', '/verlauf/werte', '/verlauf/kalender', '/plan', '/plan/uebungen', '/plan/programme', '/tests', '/tests/cooper_12min', '/analyse', '/hinweise', '/profil', '/diagnostik/termine', '/']) {
    await gehe(page, p)
    await expect(h1(page), p).toBeVisible()
    await page.waitForTimeout(400)
    await expect(page.getByTestId('route-error'), p).toHaveCount(0)
    gesehen.push(`${p} ${await h1(page).textContent()}`)
  }
  console.log(gesehen.join(' | '))
  await context.close()
})

test('N4 nach einer Auslieferung fehlt die alte Datei (der Server schickt die Startseite): einmal neu laden, keine Schleife', async ({ browser }) => {
  const context = await browser.newContext()
  await eingerichtet(context, false)
  const page = await context.newPage()
  await page.goto(lage.url)
  await expect(h1(page)).toBeVisible()
  await angemeldet(page)
  await page.waitForTimeout(1_500)
  lage.wie = (p) => (/\/assets\/HistoryScreen-/.test(p) ? 'fehlt' : null)
  let geladen = 0
  page.on('load', () => { geladen++ })
  await gehe(page, '/verlauf/werte')
  await expect(page.getByTestId('route-error')).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(5_000)
  await expect(page.getByTestId('route-error')).toBeVisible()
  expect(geladen).toBe(1)
  await context.close()
})

test('N5 die Datei kam einmal falsch an (Startseite, ein Jahr haltbar) und ist jetzt da: «Neu laden» hilft', async ({ browser }) => {
  const context = await browser.newContext()
  await eingerichtet(context, false)
  const page = await context.newPage()
  await page.goto(lage.url)
  await expect(h1(page)).toBeVisible()
  await angemeldet(page)
  await page.waitForTimeout(1_500)
  lage.wie = (p) => (/\/assets\/HistoryScreen-/.test(p) ? 'fehlt' : null)
  await gehe(page, '/verlauf/werte')
  await expect(page.getByTestId('route-error')).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(1_500)
  lage.wie = () => null
  await page.getByRole('button', { name: 'Neu laden' }).click()
  await expect(h1(page)).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('route-error')).toHaveCount(0)
  await context.close()
})

test('N6 der Baustein bleibt eine Stunde aus: die Versuche häufen sich nicht', async ({ browser }) => {
  const { context, page } = await device(browser, new FakeServer(), bestand())
  await context.addInitScript(() => { if (navigator.serviceWorker) navigator.serviceWorker.register = () => Promise.reject(new Error('Prüfung')) })
  await page.clock.install()
  lage.wie = (p) => (/\/assets\/(sync|foreignKeep|unsent|withdrawnCopies|trainingRules)-/.test(p) ? 'kappt' : null)
  await page.goto(lage.url, { waitUntil: 'domcontentloaded' })
  const zahl = () => lage.anfragen.filter((p) => lage.wie(p)).length
  const je: number[] = []
  for (let m = 0; m < 60; m++) {
    const vor = zahl()
    await page.clock.runFor(60_000)
    await page.waitForTimeout(60)
    je.push(zahl() - vor)
  }
  console.log(`Versuche je Minute: ${je.join(' ')}`)
  expect(Math.max(...je.slice(10))).toBeLessThanOrEqual(6)
})

test('N7 die Inhaltsrichtlinie der Auslieferung lässt alles zu', async ({ browser }) => {
  const context = await browser.newContext()
  await eingerichtet(context, false, { 'kydon.locale': 'fr' })
  const page = await context.newPage()
  const verstoesse: string[] = []
  page.on('console', (m) => { if (/Content Security Policy|Refused to/.test(m.text())) verstoesse.push(m.text()) })
  page.on('pageerror', (e) => verstoesse.push(e.message))
  await page.goto(lage.url)
  await expect(h1(page)).toBeVisible()
  await angemeldet(page)
  for (const p of ['/verlauf', '/plan', '/tests', '/profil']) { await gehe(page, p); await expect(h1(page)).toBeVisible() }
  expect(verstoesse).toEqual([])
  await context.close()
})
