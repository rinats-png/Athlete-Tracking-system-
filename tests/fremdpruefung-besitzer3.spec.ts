import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import type { StoredData } from '../src/lib/store/localStore'
import { stubSession } from './helpers'
import { FakeServer, TRAINER, USER, device, filledStore, settled, withResult } from './syncServer'

/**
 * Fremdprüfung: Weitere Wege (BR-a, BR-c) an der Frage «Gehören diese Daten dir?» vorbei? Nachgestellter Server, synthetische Daten.
 *   npx playwright test tests/fremdpruefung-besitzer3.spec.ts --project=phone --trace off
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
const vonA = (server: FakeServer, owner: string) => OF_A.test(JSON.stringify([...server.documents, ...server.series].filter((r) => r.owner_id === owner)))


/** Der Zustand vor der Aktualisierung: kein Besitzer vermerkt, wie in der ausgelieferten Fassung. */
const ohneBesitzer = (c: BrowserContext) => c.addInitScript(() => { if (!sessionStorage.getItem('ob')) { sessionStorage.setItem('ob', '1'); localStorage.removeItem('kydon.sync.user'); localStorage.removeItem('kydon.sync.v1') } })
const abgelaufen = { 'kydon.auth': JSON.stringify({ ...(stubSession(undefined, USER) as object), expires_at: 1_700_000_000 }) }
const verweigert = (c: BrowserContext) => c.route('**/auth/v1/token**', (r) => r.fulfill({ status: 400, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: '{"code":"refresh_token_not_found","error_code":"refresh_token_not_found","msg":"Invalid Refresh Token"}' }))
/** A ist über die Aktualisierung hinweg angemeldet; danach meldet sich B an. Entweder gefragt, oder As Bestand liegt auf As Platz. */
async function danach(name: string, page: Page, server: FakeServer) {
  await page.waitForTimeout(6000)
  const a = await alles(page), sicht: string[] = [], gefragt = await frage(page).count()
  for (const w of ['/', '/verlauf', '/profil']) { await page.goto(w, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(3000); if (OF_A.test(await page.locator('body').innerText())) sicht.push(w) }
  console.log(name, JSON.stringify({ gefragt, ...(await stand(page)), wo: Object.keys(a).filter((k) => /r77/.test(a[k])), sicht, inKontoVonB: vonA(server, TRAINER) }))
  expect.soft(sicht).toEqual([]); expect.soft(vonA(server, TRAINER)).toBe(false); expect(Object.keys(a).filter((k) => /r77/.test(a[k])).length, 'noch da').toBeGreaterThan(0)
}

for (const an of ['on', 'off']) test(`G1 aktualisiert mit Konto und abgelaufener Sitzung, Abgleich ${an}, statt A meldet sich B an`, async ({ browser }) => {
  const { server, page, context } = await geraet(browser, bestandA(), 'angemeldet', { ...abgelaufen, 'kydon.sync.enabled': an })
  await ohneBesitzer(context); await verweigert(context)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  const neu = page.getByTestId('sync-attention').getByRole('button')
  if (await neu.waitFor({ timeout: 25_000 }).then(() => true, () => false)) await neu.click()
  else { console.log('G1 kein Hinweis'); await page.evaluate(() => { localStorage.removeItem('kydon.auth'); localStorage.removeItem('kydon.account.v1') }); await page.goto('/', { waitUntil: 'domcontentloaded' }) }
  await context.unroute('**/auth/v1/token**'); await anmelden(page, context, server, TRAINER); await danach(`G1 ${an}`, page, server)
})

test('G2 aktualisiert ohne Netz, in der neuen Fassung ohne Netz abgemeldet, dann B', async ({ browser }) => {
  const { server, page, context } = await geraet(browser, bestandA(), 'angemeldet', { 'kydon.sync.enabled': 'off' })
  await ohneBesitzer(context); await context.route('**/*.supabase.co/**', (r) => r.abort())
  await page.goto('/profil', { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(3000)
  await page.getByRole('button', { name: /^Abmelden/ }).first().click(); await page.getByRole('button', { name: 'Trotzdem abmelden' }).click()
  await expect(page.getByLabel('Passwort')).toBeVisible({ timeout: 20_000 }); console.log('G2 abgemeldet', JSON.stringify(await stand(page)))
  await anmelden(page, context, server, TRAINER); await danach('G2', page, server)
})

test('G3 Konto weg, Sitzung von A liegt, und zurück kommt A selbst: gefragt, «Ja», alles da', async ({ browser }) => {
  const { server, page, context } = await geraet(browser, bestandA(), 'ohneKonto')
  await page.goto('/', { waitUntil: 'domcontentloaded' }); await anmelden(page, context, server, USER); await expect(frage(page)).toBeVisible({ timeout: 20_000 })
  await page.getByTestId('owner-yes').click(); await settled(page); await expect.poll(async () => (await stand(page)).da, { timeout: 20_000 }).toBe(true); expect((await stand(page)).besitzer).toBe(USER)
})

test('G4 IndexedDB antwortet nie: wie lange bleibt die Seite leer, auch wenn nichts zu klären ist?', async ({ browser }) => {
  for (const lage of ['angemeldet', 'abgemeldet'] as const) {
    const { server, page, context } = await geraet(browser, bestandA(), lage)
    await context.addInitScript(() => { IDBFactory.prototype.open = () => ({}) as IDBOpenDBRequest })
    await page.goto('/', { waitUntil: 'domcontentloaded' }); if (lage === 'abgemeldet') await anmelden(page, context, server, TRAINER)
    for (const w of ['/verlauf', '/profil']) { const t0 = Date.now(); await page.goto(w, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => document.body.innerText.trim().length > 20, undefined, { timeout: 30_000 }).catch(() => undefined); const t = await page.locator('body').innerText(); console.log('G4', lage, w, Date.now() - t0, 'ms', t.replace(/\s+/g, ' ').slice(0, 90)); if (lage === 'abgemeldet') expect.soft(t).not.toMatch(OF_A) }
    await context.close()
  }
})
