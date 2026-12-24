import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { grantConsent } from '../src/domain/health'
import { AT, FakeServer, TRAINER, USER, device, filledStore } from './syncServer'

/**
 * Ein zweites Fenster hält noch einen Stand für die Zweitschrift zurück
 * (`scheduleBackup`), während das erste das Konto löscht. Dass geräumt wurde,
 * erfährt es über ein Ereignis, und das kann nach seinem Zeitgeber kommen:
 * Dann schrieb es den gelöschten Bestand wieder in die Zweitschrift. Hier kommt
 * das Ereignis gar nicht an. Nur synthetische Daten.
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
const antwort = (context: BrowserContext, status = 200) =>
  context.route('**/functions/v1/delete-account', (r) => r.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: status === 200 ? '{"ok":true}' : '{"error":"unauthorized"}' }))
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


test('ein zweites Fenster hält noch einen Stand zurück und erfährt vom Löschen nichts: der gelöschte Bestand kommt nicht zurück', async ({ browser }) => {
  const { page, context } = await open(browser, TRAINER)
  await antwort(context)
  const zwei = await context.newPage()
  await zwei.addInitScript(() => {
    sessionStorage.setItem('geraet', '1')
    window.addEventListener('storage', (e) => e.stopImmediatePropagation(), true)
  })
  await zwei.goto('/profil', { waitUntil: 'domcontentloaded' })
  const name = zwei.getByLabel('Vorname')
  await expect(name).toBeVisible({ timeout: 20_000 })
  await page.bringToFront()
  await page.getByTestId('delete-account').click()
  // Der zweite Stand wartet hier, bis das andere Fenster geräumt hat.
  await zwei.evaluate(() => {
    const later = window.setTimeout.bind(window)
    const w = window as unknown as { __los?: () => void; __wartet?: number }
    w.__wartet = 0
    window.setTimeout = ((fn: () => void, ms?: number, ...rest: unknown[]) => {
      if (ms == null || ms < 1_000 || ms > 1_500) return later(fn, ms, ...rest)
      w.__wartet! += 1
      const before = w.__los
      w.__los = () => { before?.(); fn() }
      return later(() => {}, 0)
    }) as typeof window.setTimeout
  })
  await name.fill('QTIPP1')
  await name.fill('QTIPP2')
  await expect.poll(() => zwei.evaluate(() => (window as unknown as { __wartet: number }).__wartet), 'Ausgangslage: es wartet einer').toBeGreaterThan(0)
  await page.getByTestId('delete-account-confirm').click()
  await formed(page)
  await expect.poll(async () => vonMir(await liegt(page)), { timeout: 15_000 }).toEqual([])
  await zwei.evaluate(() => (window as unknown as { __los: () => void }).__los())
  await zwei.waitForTimeout(2_000)
  expect(vonMir(await liegt(page), ['QBESTAND', '4817', 'QTIPP'])).toEqual([])
})
