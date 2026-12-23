import { expect, test, type Page } from '@playwright/test'
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import { openDemo } from './helpers'
import { device, FakeServer, filledStore, syncRun } from './syncServer'
import type { LibraryExercise, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { materializePlan } from '../src/domain/library'
import { occurrences } from '../src/domain/trainingBlock'

/**
 * Klärung der offenen Fälle aus dem ersten Lauf in Firefox und WebKit:
 * dieselben Fragen ohne die Hilfsmittel, die dort im Verdacht stehen
 * (nachgestellte Uhr, Netzsperre des Prüfwerkzeugs).
 */

const lib = new URL('../src/data/library/', import.meta.url)
const lies = <T,>(name: string) => JSON.parse(readFileSync(new URL(name, lib), 'utf8')) as T

/** Ein laufender Block; Adresse der nächsten Einheit mit Übungen. */
async function seedBlock(page: Page) {
  const index = lies<ProgramIndex>('programIndex.json')
  const heute = new Date()
  const montag = new Date(Date.UTC(heute.getUTCFullYear(), heute.getUTCMonth(), heute.getUTCDate() - ((heute.getUTCDay() + 6) % 7))).toISOString().slice(0, 10)
  const p = index.plans.find((x) => x.plan_id === 'PLN_HYROX_PERF_12W')!
  const block = materializePlan(p, lies<PlanWeek[]>(`plans/${p.plan_id}.json`), index, lies<LibraryExercise[]>('exerciseRegistry.json'), { id: 'b-klaerung', startDay: montag, now: heute.toISOString(), disciplineId: null })
  const tag = heute.toISOString().slice(0, 10)
  const o = occurrences(block, tag).find((x) => x.date >= tag && x.session.blocks.some((b) => b.type === 'library_exercise'))!
  await page.evaluate((b) => {
    localStorage.removeItem('kydon.workout.active.v1')
    localStorage.setItem('kydon.workout.startCard', 'on')
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    d.athletes[0].trainingBlocks = [b]
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, { ...block, completions: [] })
  return `/plan/heute?s=${encodeURIComponent(o.session.id)}&d=${o.planned}`
}

test.describe('Angefangene Einheit nach dem Neuladen, echte Uhr', () => {
  for (const [name, pause] of [['sofort nach dem Haken', 0], ['nach 1,5 s', 1500]] as const)
    test(name, async ({ page }) => {
      await openDemo(page)
      await page.goto(await seedBlock(page), { waitUntil: 'domcontentloaded' })
      await page.getByTestId('setlog-tick-0-0').click()
      await page.waitForTimeout(pause)
      const vorher = await page.evaluate(() => localStorage.getItem('kydon.workout.active.v1'))
      await page.reload({ waitUntil: 'domcontentloaded' })
      const nachher = await page.evaluate(() => localStorage.getItem('kydon.workout.active.v1'))
      console.log(`[${test.info().project.name}] ${name}: gespeichert vorher ${vorher?.length ?? 'nichts'}, nachher ${nachher?.length ?? 'nichts'} Zeichen; Adresse ${page.url()}`)
      await expect(page.getByTestId('setlog-count')).toContainText('1', { timeout: 15_000 })
    })
})

/* Ohne Netz heisst hier: Der Server ist wirklich weg. */
const DIST = process.env.KYDON_DIST ?? 'dist'
const ART: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' }

test('Ohne Netz: Der Server ist abgeschaltet, die App startet neu und behält den Bestand', async ({ browser }) => {
  test.setTimeout(120_000)
  const server: Server = createServer((req, res) => {
    const name = decodeURIComponent(new URL(req.url!, 'http://x').pathname)
    const file = path.join(DIST, name)
    const da = existsSync(file) && statSync(file).isFile()
    if (!da && path.extname(name)) return void res.writeHead(404).end()
    const ziel = da ? file : path.join(DIST, 'index.html')
    res.writeHead(200, { 'content-type': ART[path.extname(ziel)] ?? 'application/octet-stream', 'cache-control': 'no-cache' })
    createReadStream(ziel).pipe(res)
  })
  await new Promise<void>((ok) => server.listen(0, 'localhost', ok))
  const url = `http://localhost:${(server.address() as AddressInfo).port}`
  const ctx = await browser.newContext({ serviceWorkers: 'allow', baseURL: url, viewport: { width: 390, height: 844 } })
  try {
    const page = await ctx.newPage()
    await openDemo(page)
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
    await page.waitForTimeout(2_000)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller != null), { timeout: 20_000 }).toBe(true)
    const vorher = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes.length)
    // Erst nichts Neues annehmen, dann trennen: umgekehrt verbindet sich der Browser dazwischen neu.
    server.close()
    server.closeAllConnections()
    for (const pfad of ['/', '/tests', '/diagnostik', '/verlauf']) {
      await page.goto(pfad, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('#main h1, #main h2').first(), pfad).toBeVisible({ timeout: 15_000 })
    }
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes.length)).toBe(vorher)
  } finally {
    await ctx.close()
    server.closeAllConnections()
    server.close()
  }
})

/**
 * Der Abgleich hängt in WebKit ab dem zweiten Laden, also sobald der Service Worker die Seite
 * steuert. App oder Prüfwerkzeug? Hier antwortet ein echter Server auf fremder Herkunft, einmal
 * unmittelbar und einmal hinter `route` des Prüfwerkzeugs.
 */
test('Gesteuerte Seite: Anfragen an eine fremde Herkunft kommen an, mit und ohne Nachstellung', async ({ browser }) => {
  test.setTimeout(120_000)
  const gesehen: string[] = []
  const dienst = createServer((req, res) => {
    let koerper = ''
    req.on('data', (d) => { koerper += d })
    req.on('end', () => {
      gesehen.push(`${req.method} ${req.url} ${koerper}`)
      res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type, apikey, x-client-info', 'access-control-allow-methods': 'GET, POST, DELETE' })
      res.end('"echt"')
    })
  })
  await new Promise<void>((ok) => dienst.listen(0, 'localhost', ok))
  const ziel = `http://localhost:${(dienst.address() as AddressInfo).port}`
  const ctx = await browser.newContext({ serviceWorkers: 'allow', baseURL: test.info().project.use.baseURL, viewport: { width: 390, height: 844 } })
  try {
    const page = await ctx.newPage()
    await openDemo(page)
    const frage = (pfad: string, method: string) =>
      page.evaluate(async ([u, m]) => {
        const lauf = fetch(u, { method: m, headers: { authorization: 'Bearer x', 'content-type': 'application/json' }, ...(m === 'POST' ? { body: '{"a":1}' } : {}) }).then((r) => r.json(), (e) => `Fehler ${e}`)
        return Promise.race([lauf, new Promise((r) => setTimeout(() => r('hängt'), 8_000))])
      }, [`${ziel}${pfad}`, method] as const)
    const gesteuert = () => page.evaluate(() => navigator.serviceWorker.controller != null)
    const zeile = async (wann: string) => {
      const steht = await gesteuert()
      const echt = [await frage('/echt', 'GET'), await frage('/echt', 'POST')]
      await ctx.route(`${ziel}/nach**`, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: '"nachgestellt"' }))
      const nach = [await frage('/nach', 'GET'), await frage('/nach', 'POST')]
      await ctx.unroute(`${ziel}/nach**`)
      console.log(`[${test.info().project.name}] ${wann}: gesteuert ${steht}; echt ${JSON.stringify(echt)}; hinter route ${JSON.stringify(nach)}`)
      return echt
    }
    await zeile('erstes Laden')
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
    await page.waitForTimeout(2_000)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect.poll(gesteuert, { timeout: 20_000 }).toBe(true)
    const echt = await zeile('zweites Laden')
    console.log(`[${test.info().project.name}] beim echten Dienst angekommen: ${gesehen.join(' | ')}`)
    expect(echt).toEqual(['echt', 'echt'])
    // Dieselbe Seite noch einmal: eine Sperre des verlassenen Dokuments darf den nächsten Lauf nicht aufhalten.
    await page.evaluate(() => { void navigator.locks.request('klaerung', () => new Promise(() => {})) })
    await page.reload({ waitUntil: 'domcontentloaded' })
    const frei = await page.evaluate(() => Promise.race([navigator.locks.request('klaerung', () => 'frei'), new Promise((r) => setTimeout(() => r('gesperrt'), 8_000))]))
    console.log(`[${test.info().project.name}] Sperre nach dem Neuladen: ${frei}`)
    expect(frei).toBe('frei')
  } finally {
    await ctx.close()
    dienst.closeAllConnections()
    dienst.close()
  }
})

/**
 * Zweimal stand ein Fall in WebKit zwei Minuten lang still, nach dem ersten Laden und vor der gesteuerten
 * Seite. Hier hat jeder Schritt eine Frist und nennt seinen Zustand: Richtet sich der Service Worker nicht
 * ein, lädt die Seite nicht neu, oder schliesst nur der Browser nicht?
 */
test('Einrichten des Service Workers: jeder Schritt mit Frist', async ({ browser }) => {
  test.setTimeout(150_000)
  const name = test.info().project.name
  const beginn = Date.now()
  const frist = <T,>(was: Promise<T>, ms: number) => Promise.race([was.then((v) => ({ v }), (e: Error) => ({ fehler: e.message.split('\n')[0] })), new Promise<{ steht: true }>((r) => setTimeout(() => r({ steht: true }), ms))])
  const sage = (schritt: string, was: unknown) => console.log(`[${name}] ${test.info().repeatEachIndex} ${((Date.now() - beginn) / 1000).toFixed(1)} s ${schritt}: ${JSON.stringify(was)}`)
  const laufend = new Map<number, string>()
  let nr = 0
  const dienst = createServer((req, res) => {
    const id = ++nr
    laufend.set(id, `${id} ${req.url} ${req.headers['sec-fetch-dest'] ?? '-'} ${req.headers['cache-control'] ?? '-'}`)
    res.on('close', () => laufend.delete(id))
    const pfad = decodeURIComponent(new URL(req.url!, 'http://x').pathname)
    const datei = path.join(DIST, pfad)
    const da = existsSync(datei) && statSync(datei).isFile()
    if (!da && path.extname(pfad)) return void res.writeHead(404).end()
    const ziel = da ? datei : path.join(DIST, 'index.html')
    res.writeHead(200, { 'content-type': ART[path.extname(ziel)] ?? 'application/octet-stream', 'cache-control': 'no-cache' })
    createReadStream(ziel).pipe(res)
  })
  await new Promise<void>((ok) => dienst.listen(0, '127.0.0.1', ok))
  const ctx = await browser.newContext({ serviceWorkers: 'allow', baseURL: `http://127.0.0.1:${(dienst.address() as AddressInfo).port}`, viewport: { width: 390, height: 844 } })
  const page = await ctx.newPage()
  const offen = new Set<string>()
  page.on('request', (r) => offen.add(r.url()))
  page.on('requestfinished', (r) => offen.delete(r.url()))
  page.on('requestfailed', (r) => offen.delete(r.url()))
  const zustand = () => page.evaluate(async () => {
    const r = await navigator.serviceWorker.getRegistration()
    return { gesteuert: navigator.serviceWorker.controller != null, installiert: r?.installing?.state ?? null, wartet: r?.waiting?.state ?? null, laeuft: r?.active?.state ?? null, ablagen: await Promise.all((await caches.keys()).map(async (k) => [k, (await (await caches.open(k)).keys()).length])) }
  })
  await openDemo(page)
  const bereit = await frist(page.evaluate(() => navigator.serviceWorker.ready.then(() => true)), 40_000)
  sage('bereit', bereit)
  sage('Dienst', { angenommen: nr, unfertig: [...laufend.values()].slice(0, 8) })
  sage('Zustand', await frist(zustand(), 10_000))
  const neu = await frist(page.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 }).then(() => true), 35_000)
  sage('neu geladen', neu)
  sage('Zustand', await frist(zustand(), 10_000))
  if (offen.size) sage('offene Anfragen', [...offen].slice(0, 10))
  const zu = await frist(ctx.close().then(() => true), 20_000)
  sage('geschlossen', zu)
  dienst.closeAllConnections()
  dienst.close()
  expect([bereit, neu]).toEqual([{ v: true }, { v: true }])
})

/**
 * Zweimal starb der ganze Läufer in WebKit, beide Male in Fällen, die das Profil öffnen. Hier nur das:
 * wie viele Anfragen, Meldungen und Umbauten der Seite je Sekunde, mit und ohne Service Worker.
 */
test('Profil offen: Die Seite kommt zur Ruhe', async ({ browser }) => {
  test.setTimeout(90_000)
  const name = test.info().project.name
  const { context, page } = await device(browser, new FakeServer(), filledStore())
  let anfragen = 0
  const meldungen = new Map<string, number>()
  page.on('request', () => { anfragen += 1 })
  page.on('console', (m) => meldungen.set(m.text().slice(0, 160), (meldungen.get(m.text().slice(0, 160)) ?? 0) + 1))
  page.on('pageerror', (e) => meldungen.set(`Fehler ${e.message.slice(0, 160)}`, (meldungen.get(`Fehler ${e.message.slice(0, 160)}`) ?? 0) + 1))
  await context.addInitScript(() => {
    const z = ((window as unknown as { z: Record<string, number> }).z = { umbau: 0, setItem: 0, fetch: 0, idb: 0 })
    new MutationObserver((l) => { z.umbau += l.length }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true })
    const { setItem } = Storage.prototype
    Storage.prototype.setItem = function (k: string, v: string) { z.setItem++; setItem.call(this, k, v) }
    const f = window.fetch
    window.fetch = (...a) => { z.fetch++; return f(...a) }
    const o = IDBFactory.prototype.open
    IDBFactory.prototype.open = function (...a: [string, number?]) { z.idb++; return o.apply(this, a) }
  })
  await syncRun(page)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  for (let i = 0; i < 12; i += 1) {
    await page.waitForTimeout(1_000)
    const z = await Promise.race([page.evaluate(() => (window as unknown as { z: Record<string, number> }).z), new Promise((r) => setTimeout(() => r('antwortet nicht'), 5_000))])
    console.log(`[${name}] Profil ${i + 1} s: ${JSON.stringify(z)}, Anfragen ${anfragen}`)
  }
  console.log(`[${name}] Meldungen: ${JSON.stringify([...meldungen].slice(0, 12))}`)
  await context.close()
})
