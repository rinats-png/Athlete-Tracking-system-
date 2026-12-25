import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { grantConsent } from '../src/domain/health'
import { stubSession } from './helpers'
import { AT, FakeServer, TRAINER, USER, blankStore, device, filledStore, settled } from './syncServer'

/**
 * Fremdprüfung zu T5 (`wipeAccount`, `lib/store/wipeDevice.ts`): Konto löschen,
 * wenn etwas dazwischenkommt. Abbruch mitten im Räumen, verlorene Antwort,
 * zweites Fenster, laufender Abgleich, Rückkehr des anderen Kontos.
 *
 * Angemeldet ist TRAINER. Gegen den nachgestellten Server; nur synthetische Daten.
 */

test.beforeEach(() => { test.setTimeout(150_000) })

const LAB = { id: 'l1', day: '2026-12-01', marker: 'ferritin' as const, value: 4817, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: AT, updatedAt: AT }
const copy = (user: string, at: string) => ({ at, count: 1, user, owner: '', kind: 'entered' })
const MEINE = '2026-12-02T08:00:00.000Z'
const ANDERE = '2026-12-03T08:00:00.000Z'

async function open(browser: Browser, owner: string, sync = false) {
  const server = new FakeServer()
  server.pools = { [USER]: USER, [TRAINER]: TRAINER }
  const store = filledStore()
  store.athletes[0].notes = 'QBESTAND'
  store.athletes[0].health = { ...grantConsent(store.athletes[0].health, 'lab', AT), labs: [LAB] }
  const { page, context } = await device(browser, server, store, {
    'kydon.sync.user': owner,
    ...(sync ? {} : { 'kydon.sync.enabled': 'false' }),
    'kydon.unsent.v1': JSON.stringify([copy(TRAINER, MEINE), copy(USER, ANDERE)]),
  }, TRAINER)
  // Das Räumen leert auch die Marke des Prüfgeräts (`device`): ohne sie legte der Prüfaufbau den Bestand neu an.
  await context.addInitScript(() => {
    const clear = Storage.prototype.clear
    Storage.prototype.clear = function () {
      const session = this === sessionStorage
      clear.call(this)
      if (session) sessionStorage.setItem('geraet', '1')
    }
  })
  if (owner !== TRAINER) {
    // Der Bestand des anderen wartet auf seinem Platz (`place.ts`); TRAINER hat hier seinen eigenen begonnen.
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await settled(page)
    await expect.poll(() => page.evaluate((user) => localStorage.getItem(`kydon.parked.v1:${user}`), owner)).not.toBeNull()
    await page.evaluate(([own, me]) => {
      localStorage.setItem('kydon.data.v1', own)
      localStorage.setItem('kydon.sync.user', me)
      localStorage.setItem('kydon.mode', 'own')
    }, [JSON.stringify(blankStore()), TRAINER])
  }
  await profil(page)
  await page.evaluate(async ({ rows }) => {
    const db = await new Promise<IDBDatabase>((done) => { const r = indexedDB.open('kydon'); r.onsuccess = () => done(r.result) })
    for (const [name, key, value] of rows) await new Promise<void>((done) => { const tx = db.transaction(name, 'readwrite'); tx.objectStore(name).put(value, key); tx.oncomplete = () => done() })
    db.close()
  }, { rows: [['snapshots', `unsent:${MEINE}`, { text: 'QMEINE' }], ['snapshots', `unsent:${ANDERE}`, { text: 'QANDERE' }], ['healthKeys', TRAINER, 'QSCHLUESSEL']] as [string, string, unknown][] })
  return { server, page, context }
}
async function profil(page: Page) {
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('delete-account')).toBeVisible({ timeout: 20_000 })
}
/** Ein weiteres Fenster desselben Geräts. */
async function fenster(context: BrowserContext, pfad: string) {
  const page = await context.newPage()
  await page.addInitScript(() => sessionStorage.setItem('geraet', '1'))
  await page.goto(pfad, { waitUntil: 'domcontentloaded' })
  return page
}
const antwort = (context: BrowserContext, status = 200) =>
  context.route('**/functions/v1/delete-account', (r) => r.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: status === 200 ? '{"ok":true}' : '{"error":"unauthorized"}' }))
async function loeschen(page: Page) {
  await page.getByTestId('delete-account').click()
  await page.getByTestId('delete-account-confirm').click()
}
/** Alles, was auf dem Gerät liegt, als Text. */
const liegt = (page: Page) =>
  page.evaluate(async () => {
    const out = [JSON.stringify({ ...localStorage })]
    const db = await new Promise<IDBDatabase>((done) => { const r = indexedDB.open('kydon'); r.onsuccess = () => done(r.result) })
    for (const name of ['snapshots', 'healthKeys']) if (db.objectStoreNames.contains(name)) out.push(JSON.stringify(await new Promise<unknown[]>((done) => { const r = db.transaction(name).objectStore(name).getAll(); r.onsuccess = () => done(r.result) })))
    db.close()
    return out.join('\n')
  })
const vonMir = (text: string, marken = ['QBESTAND', '4817', 'QMEINE', 'QSCHLUESSEL']) => marken.filter((m) => text.includes(m))
const formed = (page: Page) => expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 20_000 })

for (const [owner, name] of [[TRAINER, 'der eigene Bestand'], [USER, 'der Bestand eines anderen']] as const) {
  test(`K1 ${name} liegt hier, das Fenster schliesst mitten im Räumen: nach dem nächsten Start ist nichts vom gelöschten Konto da`, async ({ browser }) => {
    const { page, context } = await open(browser, owner)
    await antwort(context)
    // Ab der Bestätigung antwortet IndexedDB nicht mehr: so weit kommt, wessen Fenster jetzt zugeht.
    await page.evaluate(() => { IDBFactory.prototype.open = (() => ({})) as never })
    await loeschen(page)
    await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.auth')), { timeout: 15_000 }).toBeNull()
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(4_000)
    const text = await liegt(page)
    expect(text, 'das andere Konto behält seine Sicherung').toContain('QANDERE')
    if (owner !== TRAINER) expect(text, 'und seinen Bestand').toContain('QBESTAND')
    expect(vonMir(text, owner === TRAINER ? undefined : ['QMEINE', 'QSCHLUESSEL'])).toEqual([])
  })
}

test('K8 nach dem Abbruch aus K1 meldet sich jemand anderes an: der Bestand des gelöschten Kontos taucht nicht auf', async ({ browser }) => {
  const { server, page, context } = await open(browser, TRAINER)
  await antwort(context)
  await page.evaluate(() => { IDBFactory.prototype.open = (() => ({})) as never })
  await loeschen(page)
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.auth')), { timeout: 15_000 }).toBeNull()
  await context.unroute('**/*.supabase.co/**')
  await server.attach(context, USER)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByLabel('E-Mail').fill('pruef@baseline.test')
  await page.getByLabel('Passwort').fill('einLangesPasswort')
  await page.getByRole('button', { name: 'Anmelden' }).click()
  await page.waitForTimeout(6_000)
  const hier = await page.evaluate(() => localStorage.getItem('kydon.data.v1') ?? '')
  const oben = JSON.stringify(server.documents.filter((d) => d.owner_id === USER))
  console.log(`K8 geöffnet: ${hier.includes('QBESTAND')}, Besitzer: ${await page.evaluate(() => localStorage.getItem('kydon.sync.user'))}, im neuen Konto: ${oben.includes('QBESTAND')}`)
  expect.soft(oben, 'im Konto des anderen').not.toContain('QBESTAND')
  expect(vonMir(hier), 'als Bestand geöffnet').toEqual([])
})

test('K2 der Server hat gelöscht, die Antwort ging verloren: beim zweiten Versuch wird das Gerät geräumt oder gesagt, wie es geht', async ({ browser }) => {
  const { page, context } = await open(browser, TRAINER)
  await context.route('**/functions/v1/delete-account', (r) => r.abort())
  await loeschen(page)
  await expect(page.getByRole('alertdialog').getByRole('alert')).toBeVisible({ timeout: 15_000 })
  // Das Konto gibt es nicht mehr: der Dienst kennt die Sitzung nicht, und neu anmelden geht auch nicht.
  await antwort(context, 401)
  await page.getByTestId('delete-account-confirm').click()
  await page.waitForTimeout(2_500)
  const meldung = await page.getByRole('alertdialog').innerText().catch(() => '')
  console.log(`K2 Meldung: ${meldung.replace(/\s+/g, ' ')}`)
  expect(vonMir(await liegt(page)).length === 0 || /gerät leeren|bereits gelöscht|schon gelöscht/i.test(meldung)).toBe(true)
})

for (const pfad of ['/profil', '/tagebuch'] as const) {
  test(`K3 ein zweites Fenster auf ${pfad} ist offen: der gelöschte Bestand kommt von dort nicht zurück`, async ({ browser }) => {
    const { page, context } = await open(browser, TRAINER)
    await antwort(context)
    const zwei = await fenster(context, pfad)
    await zwei.waitForTimeout(2_000)
    await loeschen(page)
    await formed(page)
    await zwei.bringToFront()
    await zwei.mouse.click(200, 300)
    await zwei.waitForTimeout(2_500)
    expect.soft(vonMir(await liegt(page)), 'zweites Fenster noch offen').toEqual([])
    await zwei.close({ runBeforeUnload: true })
    await page.waitForTimeout(1_500)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(3_000)
    expect(vonMir(await liegt(page)), 'nach dem Schliessen').toEqual([])
  })
}

test('K7 im zweiten Fenster tippt jemand, während und nachdem das Konto gelöscht wird: der gelöschte Bestand kommt von dort nicht zurück', async ({ browser }) => {
  const { page, context } = await open(browser, TRAINER)
  await antwort(context)
  const zwei = await fenster(context, '/profil')
  const name = zwei.getByLabel('Vorname')
  await expect(name).toBeVisible({ timeout: 20_000 })
  await page.bringToFront()
  await page.getByTestId('delete-account').click()
  // Zwei Eingaben kurz nacheinander: die zweite wartet noch auf ihre Zweitschrift.
  await name.fill('QTIPP1')
  await name.fill('QTIPP2')
  expect(await page.evaluate(() => localStorage.getItem('kydon.data.v1')), 'die Eingabe gilt').toContain('QTIPP2')
  await page.getByTestId('delete-account-confirm').click()
  await formed(page)
  if (await name.isVisible().catch(() => false)) await name.fill('QTIPP3').catch(() => {})
  await zwei.waitForTimeout(3_000)
  await zwei.close({ runBeforeUnload: true })
  await page.waitForTimeout(1_000)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3_000)
  expect(vonMir(await liegt(page), ['QBESTAND', '4817', 'QMEINE', 'QSCHLUESSEL', 'QTIPP'])).toEqual([])
})

for (const wo of ['im selben Fenster', 'in einem zweiten Fenster'] as const) {
  test(`K4 gelöscht, während ${wo} ein Abgleich unterwegs ist: seine Antwort bringt nichts zurück`, async ({ browser }) => {
    const { server, page, context } = await open(browser, TRAINER, true)
    await antwort(context)
    await expect.poll(() => server.documents.length, { timeout: 20_000 }).toBeGreaterThan(0)
    const halt = server.hold((method, url) => method === 'GET' && url.includes('/athlete_documents'))
    const zwei = wo === 'im selben Fenster' ? null : await fenster(context, '/profil')
    if (!zwei) await profil(page)
    await halt.reached
    await loeschen(page)
    await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.auth')).catch(() => 'x'), { timeout: 15_000 }).toBeNull()
    halt.release()
    await formed(page)
    await page.waitForTimeout(3_000)
    expect(vonMir(await liegt(page))).toEqual([])
  })
}

test('K5 B hat sein Konto gelöscht, A meldet sich wieder an: was nur auf dem Gerät lag, kommt ins Konto', async ({ browser }) => {
  const { server, page, context } = await open(browser, USER)
  await antwort(context)
  await loeschen(page)
  await formed(page)
  await context.unroute('**/*.supabase.co/**')
  await server.attach(context, USER)
  await page.evaluate(() => localStorage.removeItem('kydon.sync.enabled'))
  await page.getByLabel('E-Mail').fill('pruef@baseline.test')
  await page.getByLabel('Passwort').fill('einLangesPasswort')
  await page.getByRole('button', { name: 'Anmelden' }).click()
  await expect.poll(() => JSON.stringify(server.documents.filter((d) => d.owner_id === USER)).includes('QBESTAND'), { timeout: 30_000 }).toBe(true)
  await profil(page)
  await expect(page.getByTestId('foreign-store')).toHaveCount(0)
  expect(await liegt(page)).toContain('QANDERE')
})

test('K6 ein Fenster zeigt noch A, angemeldet ist inzwischen B: «Konto löschen» dort löscht niemanden', async ({ browser }) => {
  const { page, context } = await open(browser, TRAINER)
  let gerufen = 0
  await context.route('**/functions/v1/delete-account', (r) => { gerufen += 1; return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: '{"ok":true}' }) })
  const zwei = await fenster(context, '/impressum')
  await zwei.evaluate((s) => localStorage.setItem('kydon.auth', s), JSON.stringify(stubSession(undefined, USER)))
  // Das Fenster ist inzwischen verdeckt (`WindowCover`), der Knopf steht noch dahinter: was dort ausgelöst wird, zählt genauso.
  await expect(page.getByTestId('window-cover')).toBeVisible({ timeout: 20_000 })
  for (const knopf of ['delete-account', 'delete-account-confirm']) {
    await expect(page.getByTestId(knopf)).toBeHidden()
    await page.getByTestId(knopf).dispatchEvent('click')
  }
  await page.waitForTimeout(2_000)
  expect(gerufen).toBe(0)
  expect(vonMir(await liegt(page))).toEqual(['QBESTAND', '4817', 'QMEINE', 'QSCHLUESSEL'])
})
