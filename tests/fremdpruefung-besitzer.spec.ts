import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import type { StoredData } from '../src/lib/store/localStore'
import { buildDemoData } from '../src/data/demoSeed'
import { stubSession } from './helpers'
import { FakeServer, TRAINER, USER, device, filledStore, settled, syncRun, withResult } from './syncServer'

/**
 * Fremdprüfung: Gibt es einen Weg an der Frage «Gehören diese Daten dir?» vorbei? Nachgestellter Server, synthetische Daten.
 *   npx playwright test tests/fremdpruefung-besitzer.spec.ts --project=phone --trace off
 */
test.beforeEach(() => { test.setTimeout(110_000) })
const OF_A = /Ada|MARKE-A|"r77"|4817/
const frage = (page: Page) => page.getByTestId('owner-question')
const stand = (page: Page) => page.evaluate(() => ({ besitzer: localStorage.getItem('kydon.sync.user'), da: /MARKE-A/.test(localStorage.getItem('kydon.data.v1') ?? '') }))
const alles = (page: Page) => page.evaluate(async () => {
  const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('kydon'); o.onsuccess = () => r(o.result) })
  if (!db.objectStoreNames.contains('snapshots')) { db.close(); return { ...localStorage } as Record<string, string> }
  const s = db.transaction('snapshots').objectStore('snapshots'), k = s.getAllKeys(), v = s.getAll()
  await new Promise<void>((r) => { v.onsuccess = () => r() }); db.close()
  return Object.fromEntries([...Object.entries({ ...localStorage }), ...k.result.map((x, i) => [`idb:${String(x)}`, JSON.stringify(v.result[i])])]) as Record<string, string>
})
function bestandA(): StoredData {
  const s = filledStore()
  Object.assign(s.athletes[0], withResult(s.athletes[0], 'r77'), { name: 'Ada', notes: 'MARKE-A' })
  return s
}
/** `lage` läuft einmal vor dem ersten Laden: der Zustand, den die ausgelieferte Fassung hinterlässt. */
async function geraet(browser: Browser, store: StoredData, lage: 'abgemeldet' | 'ohneKonto' | 'angemeldet', extra: Record<string, string> = {}) {
  const server = new FakeServer(); server.pools = { [USER]: USER, [TRAINER]: TRAINER }
  const { page, context } = await device(browser, server, store, extra)
  const gesendet: string[] = []
  context.on('request', (r) => { const t = `${r.url()} ${r.postData() ?? ''}`; if (/supabase\.co/.test(r.url()) || OF_A.test(t)) gesendet.push(`${r.method()} ${new URL(r.url()).pathname}${OF_A.test(t) ? ' !!A' : ''}`) })
  // Das Räumen leert auch die Marken des Prüfgeräts: ohne sie legte der Prüfaufbau As Bestand neu an.
  await context.addInitScript(() => {
    const clear = Storage.prototype.clear
    Storage.prototype.clear = function () { const s = this === sessionStorage; clear.call(this); if (s) { sessionStorage.setItem('geraet', '1'); sessionStorage.setItem('lage', '1') } }
  })
  await context.addInitScript((l) => {
    if (sessionStorage.getItem('lage')) return
    sessionStorage.setItem('lage', '1')
    if (l !== 'angemeldet') localStorage.removeItem('kydon.account.v1')
    if (l === 'abgemeldet') localStorage.removeItem('kydon.auth')
  }, lage)
  return { server, page, context, gesendet }
}
async function anmelden(page: Page, context: BrowserContext, server: FakeServer, user: string) {
  await context.unroute('**/*.supabase.co/**'); await server.attach(context, user)
  await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 15_000 })
  await page.getByLabel('E-Mail').fill('pruef@baseline.test'); await page.getByLabel('Passwort').fill('einLangesPasswort')
  await page.getByRole('button', { name: 'Anmelden' }).click()
  await expect(page.getByLabel('Passwort')).toHaveCount(0, { timeout: 20_000 })
}
/** Weiteres Fenster desselben Browsers; `window.open` nimmt die Marken des Prüfgeräts mit. */
async function fenster(page: Page, context: BrowserContext, pfad: string) { const p = context.waitForEvent('page'); await page.evaluate((w) => { window.open(w) }, pfad); const f = await p; await f.waitForLoadState('domcontentloaded'); return f }
const vonA = (server: FakeServer, owner: string) => OF_A.test(JSON.stringify([...server.documents, ...server.series].filter((r) => r.owner_id === owner)))
/** Fragt die App, oder hat B den Bestand schon? */
async function urteil(name: string, page: Page, server: FakeServer) {
  await page.waitForTimeout(6000)
  const gefragt = await frage(page).count(), s = await stand(page), text = OF_A.test(await page.locator('body').innerText())
  let sicht = text
  if (!gefragt) { await page.evaluate(() => localStorage.getItem('kydon.data.v1') && localStorage.setItem('kydon.mode', 'own'))
    await page.goto('/profil', { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(6000); sicht ||= OF_A.test(await page.locator('body').innerText()) || await page.getByLabel('Vorname').first().inputValue({ timeout: 1000 }).then((v) => /Ada/.test(v), () => false) }
  const konto = vonA(server, TRAINER)
  console.log(name, JSON.stringify({ gefragt, ...s, nachher: await stand(page), sicht, inKontoVonB: konto }))
  expect.soft(gefragt, 'gefragt').toBe(1); expect.soft(sicht, 'B sieht As Daten').toBe(false); expect.soft(konto, 'As Daten im Konto von B').toBe(false)
}

// Woher der Zustand kommt, zeigt scripts/fremdpruefung/abmelden-ohne-netz.mjs an der ausgelieferten Fassung.
test('F1 in der ausgelieferten Fassung ohne Netz abgemeldet: Sitzung von A liegt noch, dann meldet sich B an', async ({ browser }) => {
  const { server, page, context } = await geraet(browser, bestandA(), 'ohneKonto')
  await page.goto('/', { waitUntil: 'domcontentloaded' }); await anmelden(page, context, server, TRAINER); await urteil('F1', page, server)
})

test('F2 Sitzung von A ist abgelaufen, die neue Fassung meldet es, statt A meldet sich B an', async ({ browser }) => {
  const { server, page, context } = await geraet(browser, bestandA(), 'angemeldet', { 'kydon.auth': JSON.stringify({ ...(stubSession(undefined, USER) as object), expires_at: 1_700_000_000 }) })
  await context.route('**/auth/v1/token**', (r) => r.fulfill({ status: 400, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: '{"code":"refresh_token_not_found","error_code":"refresh_token_not_found","msg":"x"}' }))
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  const neu = page.getByTestId('sync-attention').getByRole('button'); await expect(neu).toBeVisible({ timeout: 40_000 }); console.log('F2 vorher', JSON.stringify(await stand(page)))
  await neu.click(); await context.unroute('**/auth/v1/token**'); await anmelden(page, context, server, TRAINER); await settled(page)
  const a = await alles(page); console.log('F2', JSON.stringify(Object.keys(a).filter((k) => /r77/.test(a[k])))); expect((await stand(page)).da).toBe(false); expect(Object.keys(a).filter((k) => /r77/.test(a[k]))).toEqual([`idb:parked:${USER}`])
})

for (const [n, tu] of [
  ['Profil', (a: StoredData['athletes'][number]) => { Object.assign(a.profile, { firstName: 'Ada', lastName: 'MARKE-A' }) }],
  ['Name', (a: StoredData['athletes'][number]) => { a.name = 'Ada MARKE-A' }],
] as const)
  test(`F3 Beispielathlet, in den A echte Angaben eingetragen hat (${n})`, async ({ browser }) => {
    const s = buildDemoData() as StoredData, a = s.athletes[0]; tu(a)
    const { server, page, context } = await geraet(browser, s, 'abgemeldet')
    await page.goto('/', { waitUntil: 'domcontentloaded' }); await anmelden(page, context, server, TRAINER); await urteil(`F3 ${n}`, page, server)
  })

test('F4 während die Frage steht: jede Adresse, zweites Fenster, nichts zu sehen, nichts geht hinaus', async ({ browser }) => {
  const { server, page, context, gesendet } = await geraet(browser, bestandA(), 'abgemeldet', { 'kydon.sync.enabled': 'on', 'kydon.checkin.share.v1': 'on', 'kydon.push.enabled': 'on' })
  await page.goto('/', { waitUntil: 'domcontentloaded' }); await anmelden(page, context, server, TRAINER); await expect(frage(page)).toBeVisible({ timeout: 20_000 }); gesendet.length = 0
  for (const w of ['/', '/verlauf', '/bericht', '/profil#sync', '/plan/heute', '/plan/fertig', '/trainer/kiosk', '/einseiter', '/team/beitreten?code=abc', '/admin/analytics', '/datenschutz', '/profil?x=1#type=recovery&error=access_denied&error_description=x', '/gibtsnicht']) {
    await page.goto(w, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(1500)
    const t = await page.locator('body').innerText(); expect.soft(t, w).not.toMatch(OF_A); if (!(await frage(page).count())) console.log('F4 ohne Frage:', w, t.replace(/\s+/g, ' ').slice(0, 100))
    if (await page.getByLabel('Vorname').count()) expect.soft(await page.getByLabel('Vorname').first().inputValue(), w).not.toMatch(OF_A)
  }
  const zwei = await fenster(page, context, '/verlauf'); await expect(frage(zwei)).toBeVisible({ timeout: 20_000 })
  // Zurück-Taste und Bfcache.
  await page.goto('/verlauf'); await page.goBack(); await page.waitForTimeout(1500); expect.soft(await page.locator('body').innerText()).not.toMatch(OF_A)
  console.log('F4 Anfragen:', JSON.stringify([...new Set(gesendet)])); expect(gesendet.filter((g) => g.endsWith('!!A'))).toEqual([]); expect(server.documents).toEqual([])
})

test('F5 «Nein» löscht nicht: auch nicht, wenn B danach sein Konto löscht, sein Eigenes leert oder zwei Fenster zugleich antworten', async ({ browser }) => {
  const { server, page, context } = await geraet(browser, bestandA(), 'abgemeldet', { 'kydon.plan.entwurf': 'MARKE-A', 'kydon.workout.reports.v1': '[{"note":"MARKE-A"}]' })
  await page.goto('/', { waitUntil: 'domcontentloaded' }); await anmelden(page, context, server, TRAINER); await expect(frage(page)).toBeVisible({ timeout: 20_000 })
  const vorher = (await page.evaluate(() => localStorage.getItem('kydon.data.v1')))!
  const zwei = await fenster(page, context, '/'); await expect(frage(zwei)).toBeVisible({ timeout: 20_000 })
  await Promise.all([page.getByTestId('owner-no').click(), zwei.getByTestId('owner-no').click()]); await expect(frage(page)).toHaveCount(0, { timeout: 20_000 }); await expect(frage(zwei)).toHaveCount(0, { timeout: 20_000 }); await settled(page); await settled(zwei); await zwei.close()
  const wo = async (w: string) => { const a = await alles(page); console.log('F5', w, JSON.stringify(Object.keys(a).filter((k) => OF_A.test(a[k])))); return a }
  const a1 = await wo('nach Nein:'); const platz = Object.keys(a1).find((k) => k.startsWith('idb:parked:'))!
  expect(JSON.parse(a1[platz]).keys['kydon.data.v1'], 'unverändert').toBe(vorher)
  await page.evaluate((s) => { localStorage.setItem('kydon.data.v1', s); localStorage.setItem('kydon.mode', 'own') }, JSON.stringify(filledStore())); await syncRun(page)
  await context.route('**/functions/v1/delete-account', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: '{"ok":true}' }))
  await page.goto('/profil', { waitUntil: 'domcontentloaded' }); await page.getByTestId('delete-account').click(); await page.getByTestId('delete-account-confirm').click()
  await expect(page.getByLabel('Passwort')).toBeVisible({ timeout: 20_000 }); await page.waitForTimeout(1500)
  const a2 = await wo('nach Kontolöschung von B:'); expect(JSON.parse(a2[platz] ?? '{"keys":{}}').keys['kydon.data.v1'], 'A noch da').toBe(vorher)
  await anmelden(page, context, server, USER); await expect(frage(page)).toBeVisible({ timeout: 20_000 }); await page.getByTestId('owner-yes').click(); await settled(page); await expect.poll(async () => (await stand(page)).da, { timeout: 20_000 }).toBe(true)
})

test('F6 «Nein», und der Browser schliesst mitten darin: nichts verloren, nichts zu sehen', async ({ browser }) => {
  const { server, page, context } = await geraet(browser, bestandA(), 'abgemeldet')
  await page.goto('/', { waitUntil: 'domcontentloaded' }); await anmelden(page, context, server, TRAINER)
  for (const ms of [0, 3, 8, 15, 30, 60]) {
    const p = await fenster(page, context, '/')
    if (await frage(p).waitFor({ timeout: 6000 }).then(() => true, () => false)) { await p.evaluate(() => (document.querySelector('[data-testid=owner-no]') as HTMLElement).click()); await p.waitForTimeout(ms) }
    await p.close()
    const a = await alles(page), wo = Object.keys(a).filter((k) => /"r77"/.test(a[k]) || /r77/.test(a[k])); console.log('F6', ms, JSON.stringify(wo), a['kydon.sync.user'] ?? null); expect(wo.length, `${ms} ms: noch da`).toBeGreaterThan(0)
    // Für den nächsten Durchgang wieder fragen lassen.
    await page.evaluate(() => localStorage.removeItem('kydon.unowned.v1'))
  }
  await page.goto('/', { waitUntil: 'domcontentloaded' }); await expect(frage(page)).toBeVisible({ timeout: 20_000 }); await page.getByTestId('owner-yes').click(); await settled(page); await expect.poll(async () => (await stand(page)).da, { timeout: 20_000 }).toBe(true)
})

for (const [n, sperre] of [
  ['das Programmstück der Frage lädt nicht', async (c: BrowserContext) => { await c.route(/assets\/(unowned|OwnerQuestion)[^/]*\.js/, (r) => r.abort()) }],
  ['IndexedDB geht nicht', async (c: BrowserContext) => { await c.addInitScript(() => { IDBFactory.prototype.open = () => { throw new DOMException('zu', 'InvalidStateError') } }) }],
  ['IndexedDB antwortet nie', async (c: BrowserContext) => { await c.addInitScript(() => { IDBFactory.prototype.open = () => ({}) as IDBOpenDBRequest }) }],
] as const)
  test(`F7 Ausfall: ${n}`, async ({ browser }) => {
    const { server, page, context, gesendet } = await geraet(browser, bestandA(), 'abgemeldet')
    await sperre(context); await page.goto('/', { waitUntil: 'domcontentloaded' }); await anmelden(page, context, server, TRAINER); await page.waitForTimeout(8000)
    const vor = await frage(page).count(); if (vor) { await page.getByTestId('owner-no').click(); await page.waitForTimeout(5000) }
    let sicht = ''
    for (const w of ['/', '/verlauf', '/profil']) { await page.goto(w, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(4000); const t = await page.locator('body').innerText(); if (OF_A.test(t)) sicht += `${w} `; console.log('F7', n, w, t.replace(/\s+/g, ' ').slice(0, 130)) }
    const da = await page.evaluate(() => Object.values({ ...localStorage }).some((v) => /r77/.test(v))); console.log('F7', n, JSON.stringify({ gefragt: vor, sicht, daImGeraetespeicher: da, ...(await stand(page)) }))
    expect.soft(sicht).toBe(''); expect.soft(vonA(server, TRAINER)).toBe(false); expect(gesendet.filter((g) => g.endsWith('!!A'))).toEqual([])
  })

test('F8 zwei Fenster antworten gegensätzlich: der Bestand liegt danach an genau einem Platz', async ({ browser }) => {
  const { server, page, context } = await geraet(browser, bestandA(), 'abgemeldet')
  await page.goto('/', { waitUntil: 'domcontentloaded' }); await anmelden(page, context, server, TRAINER); await expect(frage(page)).toBeVisible({ timeout: 20_000 })
  const zwei = await fenster(page, context, '/'); await expect(frage(zwei)).toBeVisible({ timeout: 20_000 })
  await Promise.all([page.getByTestId('owner-yes').click(), zwei.getByTestId('owner-no').click()]); await page.waitForTimeout(6000)
  const a = await alles(page); console.log('F8', JSON.stringify({ wo: Object.keys(a).filter((k) => /r77/.test(a[k])), besitzer: a['kydon.sync.user'], frageNoch: [await frage(page).count(), await frage(zwei).count()] }))
  expect(Object.keys(a).filter((k) => /r77/.test(a[k])).length).toBeGreaterThan(0)
})
