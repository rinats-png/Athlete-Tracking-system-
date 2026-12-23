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

type Wie = 'haengt' | 'kappt' | 'fehlt' | 'reisst' | 'stockt' | 'tropft' | null
interface Lage { bau: string; url: string; anfragen: string[]; bytes: number; wie: (pfad: string) => Wie; hoert: () => void; server: Server }
async function ausliefern(): Promise<Lage> {
  const leitungen = new Set<Socket>()
  const lage = { bau: PRUEF_DIST, anfragen: [] as string[], bytes: 0, wie: () => null } as unknown as Lage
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
  /** Die halbe Datei, dann Abriss oder Stille; oder die ganze in kleinen Stücken über 40 Sekunden. */
  const stueckweise = (res: ServerResponse, datei: string, wie: Wie) => {
    const roh = readFileSync(datei)
    res.writeHead(200, { 'content-type': TYP[extname(datei)], 'content-length': roh.length, 'cache-control': 'public, max-age=31536000, immutable' })
    if (wie !== 'tropft') return void res.write(roh.subarray(0, roh.length >> 1), () => { if (wie === 'reisst') setTimeout(() => res.destroy(), 300) })
    let i = 0
    const uhr = setInterval(() => {
      res.write(roh.subarray(Math.floor((roh.length * i) / 40), Math.floor((roh.length * (i + 1)) / 40)))
      if (++i === 40) { clearInterval(uhr); res.end() }
    }, 1_000)
    res.on('close', () => clearInterval(uhr))
  }
  const server = createServer((req, res) => {
    const pfad = decodeURIComponent(req.url!.split('?')[0])
    lage.anfragen.push(pfad)
    const wie = lage.wie(pfad)
    if (wie === 'haengt') return
    if (wie === 'kappt') return void req.socket.destroy()
    const datei = join(lage.bau, pfad)
    if (wie === 'reisst' || wie === 'stockt' || wie === 'tropft') return void stueckweise(res, datei, wie)
    senden(res, wie !== 'fehlt' && extname(pfad) && existsSync(datei) ? datei : join(lage.bau, 'index.html'), pfad)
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

/**
 * Fassungswechsel, Abbruch, Offline-Start (ce0cedd7). `KYDON_DIST_NEU` ist ein zweiter Bau desselben
 * Stands mit anderem Schlüsselwert (`KEY=platzhalter2 scripts/cloud/bau.sh …`): gut die Hälfte der
 * Dateinamen ist anders, wie nach einer Auslieferung.
 */
const NEU = process.env.KYDON_DIST_NEU
const start = (bau: string) => /src="\/(assets\/index-[^"]+)"/.exec(readFileSync(join(bau, 'index.html'), 'utf8'))![1]
const laeuft = (page: Page) => page.evaluate(() => document.querySelector('script[type="module"]')!.getAttribute('src')!.slice(1))
const bereit = (page: Page) => expect.poll(() => page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r?.active?.state === 'activated')), { timeout: 60_000 }).toBe(true)
const daten = (page: Page) => page.evaluate(() => { const s = JSON.parse(localStorage.getItem('kydon.data.v1')!); return s.athletes.map((a: { name: string }) => a.name) })

/**
 * Chrome 151 (Actions) merkt sich ein gescheitertes `modulepreload` oder `import()` bis zum Neuladen,
 * Chrome 159 (hier) nicht mehr. Nachgebildet: was als Skript scheiterte, scheitert als Skript weiter.
 */
for (const spaet of [false, true])
  test(`S1 das erste Laden der Sprachdatei bricht ab, der Browser merkt es sich${spaet ? ', vorab.js kommt spät' : ''}: die Sprache kommt trotzdem`, async ({ browser }) => {
    const context = await browser.newContext({ serviceWorkers: 'block' })
    await eingerichtet(context, false, { 'kydon.locale': 'fr' })
    const page = await context.newPage()
    const verdorben = new Set<string>()
    const folge: string[] = []
    let n = 0
    if (spaet) await page.route('**/vorab.js', async (r) => { await new Promise((f) => setTimeout(f, 3_000)); await r.continue() })
    await page.route(/\/assets\/fr-[^/]*\.js$/, (r) => {
      const { pathname } = new URL(r.request().url())
      const skript = r.request().resourceType() !== 'fetch'
      const weg = n++ === 0 || (skript && verdorben.has(pathname))
      if (weg && skript) verdorben.add(pathname)
      folge.push(`${r.request().resourceType()} ${weg ? 'x' : 'ok'}`)
      return weg ? r.abort() : r.continue()
    })
    await page.goto(lage.url, { waitUntil: 'domcontentloaded' })
    await expect(h1(page)).toBeVisible()
    await page.waitForTimeout(4_000)
    console.log(`spät=${spaet}: ${folge.join(', ')}`)
    if (spaet) await page.evaluate(() => window.dispatchEvent(new Event('online')))
    await expect(h1(page)).toHaveText(/Aperçu|Vue|ensemble/, { timeout: 5_000 })
    await context.close()
  })

test('F1 Auslieferung bei offenem Fenster ohne Service Worker (mit: `fremdpruefung-vorrat.spec.ts`): jeder Bildschirm öffnet, höchstens ein Neuladen, danach die neue Fassung', async ({ browser }) => {
  test.skip(!NEU, 'KYDON_DIST_NEU fehlt')
  const context = await browser.newContext()
  await eingerichtet(context, false)
  const page = await context.newPage()
  await page.goto(lage.url)
  await angemeldet(page)
  await page.waitForTimeout(1_500)
  lage.bau = NEU!
  let geladen = 0
  page.on('load', () => { geladen++ })
  expect(geladen, 'kein Neuladen ohne Bildschirmwechsel').toBe(0)
  for (const p of ['/verlauf/werte', '/plan/uebungen', '/tests/cooper_12min', '/profil', '/analyse']) {
    await gehe(page, p)
    await page.waitForTimeout(3_500)
    await expect(h1(page), p).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('route-error'), p).toHaveCount(0)
    expect(new URL(page.url()).pathname, p).toBe(p)
  }
  expect(geladen).toBe(1)
  expect(await laeuft(page)).toBe(start(NEU!))
  expect(await daten(page)).toEqual(['Ada'])
  await context.close()
})

for (const wie of ['reisst', 'stockt', 'tropft'] as const)
  test(`A1 die Datei ${wie === 'reisst' ? 'reisst mitten drin ab' : wie === 'stockt' ? 'bleibt mitten drin stehen' : 'tröpfelt 40 Sekunden lang'}: der Bildschirm öffnet von selbst`, async ({ browser }) => {
    const context = await browser.newContext()
    await eingerichtet(context, false)
    const page = await context.newPage()
    await page.goto(lage.url)
    await angemeldet(page)
    await page.waitForTimeout(1_500)
    const zahl = () => lage.anfragen.filter((p) => /\/HistoryScreen-/.test(p)).length
    const vor = zahl()
    let geladen = 0
    page.on('load', () => { geladen++ })
    lage.wie = (p) => (/\/assets\/HistoryScreen-/.test(p) ? wie : null)
    await gehe(page, '/verlauf/werte')
    await expect.poll(zahl).toBeGreaterThan(vor)
    if (wie !== 'tropft') lage.wie = () => null
    await page.waitForTimeout(wie === 'reisst' ? 6_000 : wie === 'stockt' ? 36_000 : 44_000)
    await expect(h1(page)).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('route-error')).toHaveCount(0)
    console.log(`${wie}: ${zahl() - vor} Anfragen, ${geladen} Neuladen`)
    if (wie === 'tropft') expect([zahl() - vor, geladen]).toEqual([1, 0])
    await context.close()
  })

test('A2 ein Fenster bleibt offen und wird bearbeitet, während ein Baustein im Hintergrund hängt: kein Neuladen', async ({ browser }) => {
  const context = await browser.newContext()
  await eingerichtet(context, false)
  const page = await context.newPage()
  let geladen = 0
  lage.wie = (p) => (/\/assets\/(sync|foreignKeep|unsent|withdrawnCopies|trainingRules)-/.test(p) ? 'haengt' : null)
  await page.goto(lage.url, { waitUntil: 'domcontentloaded' })
  await angemeldet(page)
  page.on('framenavigated', (f) => { if (f === page.mainFrame() && !/#|\?/.test(f.url())) geladen++ })
  await page.evaluate(() => { (window as unknown as { __da: number }).__da = 1 })
  await page.waitForTimeout(65_000)
  expect(await page.evaluate(() => (window as unknown as { __da?: number }).__da), `Seite neu geladen (${geladen})`).toBe(1)
  await expect(page.getByTestId('route-error')).toHaveCount(0)
  await context.close()
})

test('O1 ohne Netz gestartet, ein Skript liegt als Startseite im Vorrat: Hinweis statt Schleife, mit Netz wieder da', async ({ browser }) => {
  const context = await browser.newContext()
  await eingerichtet(context, true)
  lage.wie = (p) => (/\/assets\/HistoryScreen-/.test(p) ? 'fehlt' : null)
  let page = await context.newPage()
  await page.goto(lage.url)
  await angemeldet(page)
  await bereit(page)
  await page.close()
  lage.wie = () => 'kappt'
  await context.setOffline(true)
  page = await context.newPage()
  let geladen = 0
  page.on('load', () => { geladen++ })
  await page.goto(lage.url)
  await angemeldet(page)
  await gehe(page, '/verlauf/werte')
  await expect(page.getByTestId('route-error')).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(6_000)
  expect(geladen, 'nur der Start selbst').toBe(1)
  await gehe(page, '/tests/cooper_12min')
  await expect(h1(page)).toHaveText(/Cooper/)
  lage.wie = () => null
  await context.setOffline(false)
  await gehe(page, '/verlauf/werte')
  await page.waitForTimeout(4_000)
  await expect(page.getByTestId('route-error')).toHaveCount(0)
  await expect(h1(page)).toBeVisible()
  await context.close()
})

test('O2 ohne Netz gestartet in einer anderen Sprache: die Sprache steht, keine Schlüsselnamen', async ({ browser }) => {
  const context = await browser.newContext()
  await eingerichtet(context, true, { 'kydon.locale': 'fr' })
  let page = await context.newPage()
  await page.goto(lage.url)
  await angemeldet(page)
  await bereit(page)
  await page.close()
  lage.wie = () => 'kappt'
  await context.setOffline(true)
  page = await context.newPage()
  await page.goto(lage.url)
  await expect(h1(page)).toHaveText(/Aperçu|Vue|ensemble/)
  for (const p of ['/profil', '/diagnostik', '/plan']) {
    await gehe(page, p)
    await expect(h1(page)).toBeVisible()
    await page.waitForTimeout(800)
    expect(await page.evaluate(() => document.querySelector('main')!.innerText.match(/\b(auth|app|plan|profile|diag|cal|sync|billing)\.[a-zA-Z.]+\b/g) ?? []), p).toEqual([])
  }
  await context.close()
})
