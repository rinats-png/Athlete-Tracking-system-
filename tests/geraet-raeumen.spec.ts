import { expect, test, type Browser, type Page } from '@playwright/test'
import { grantConsent } from '../src/domain/health'
import { AT, FakeServer, TRAINER, USER, device, filledStore } from './syncServer'

/**
 * Räumen und Sichern, wenn das Fenster dazwischen zugeht (`lib/store/backup.ts`,
 * `lib/store/unsent.ts`), und «Konto löschen» ohne klare Antwort
 * (`lib/supabase/deletionNote.ts`). Ergänzt `fremdpruefung-loeschen.spec.ts`.
 *
 * Gegen den nachgestellten Server; nur synthetische Daten.
 */

test.beforeEach(() => { test.setTimeout(120_000) })

const LAB = { id: 'l1', day: '2026-12-01', marker: 'ferritin' as const, value: 4817, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: AT, updatedAt: AT }
const ANDERE = '2026-12-03T08:00:00.000Z'

/** Angemeldet ist TRAINER; der Bestand gehört `owner`. */
async function open(browser: Browser, owner: string) {
  const server = new FakeServer()
  server.pools = { [USER]: USER, [TRAINER]: TRAINER }
  const store = filledStore()
  store.athletes[0].notes = 'QBESTAND'
  store.athletes[0].health = { ...grantConsent(store.athletes[0].health, 'lab', AT), labs: [LAB] }
  const { page, context } = await device(browser, server, store, { 'kydon.sync.user': owner, 'kydon.sync.enabled': 'false', 'kydon.unsent.v1': JSON.stringify([{ at: ANDERE, count: 1, user: USER, owner: '', kind: 'entered' }]) }, TRAINER)
  // Das Räumen leert auch die Marke des Prüfgeräts (`device`): ohne sie legte der Prüfaufbau den Bestand neu an.
  await context.addInitScript(() => {
    const clear = Storage.prototype.clear
    Storage.prototype.clear = function () {
      const session = this === sessionStorage
      clear.call(this)
      if (session) sessionStorage.setItem('geraet', '1')
    }
  })
  await profile(page)
  await page.evaluate(async (rows) => {
    const db = await new Promise<IDBDatabase>((done) => { const r = indexedDB.open('kydon'); r.onsuccess = () => done(r.result) })
    for (const [name, key, value] of rows) await new Promise<void>((done) => { const tx = db.transaction(name, 'readwrite'); tx.objectStore(name).put(value, key); tx.oncomplete = () => done() })
    db.close()
  }, [['snapshots', `unsent:${ANDERE}`, { text: 'QANDERE' }], ['healthKeys', TRAINER, 'QSCHLUESSEL']] as [string, string, unknown][])
  return { page, context }
}
async function profile(page: Page) {
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('delete-account')).toBeVisible({ timeout: 20_000 })
}
/** Ab jetzt antwortet IndexedDB nicht mehr: so weit kommt, wessen Fenster jetzt zugeht. */
const hang = (page: Page) => page.evaluate(() => { IDBFactory.prototype.open = (() => ({})) as never })
/** Was auf dem Gerät liegt, als Text. */
const lies = (page: Page) =>
  page.evaluate(async () => {
    const out = [JSON.stringify({ ...localStorage })]
    const db = await new Promise<IDBDatabase>((done) => { const r = indexedDB.open('kydon'); r.onsuccess = () => done(r.result) })
    for (const name of ['snapshots', 'healthKeys']) out.push(JSON.stringify(await new Promise<unknown[]>((done) => { const r = db.transaction(name).objectStore(name).getAll(); r.onsuccess = () => done(r.result) })))
    db.close()
    return out.join('\n')
  })
const of = (text: string, marks = ['QBESTAND', '4817', 'QANDERE', 'QSCHLUESSEL']) => marks.filter((m) => text.includes(m))

test('K1 «Abmelden und Gerät leeren», das Fenster schliesst dazwischen: der nächste Start räumt zu Ende', async ({ browser }) => {
  const { page } = await open(browser, TRAINER)
  await hang(page)
  await page.getByTestId('sign-out-wipe').click()
  await page.getByTestId('sign-out-wipe-confirm').click()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.data.v1')), { timeout: 15_000 }).toBeNull()
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.clearing.v1')), { timeout: 15_000 }).toBeNull()
  expect(of(await lies(page))).toEqual([])
})

test('K1 was nach dem Räumen neu dazukommt, räumt ein zweiter Lauf nicht mit weg', async ({ browser }) => {
  const { page } = await open(browser, TRAINER)
  await page.getByTestId('sign-out-wipe').click()
  await page.getByTestId('sign-out-wipe-confirm').click()
  await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 20_000 })
  expect(await page.evaluate(() => localStorage.getItem('kydon.clearing.v1'))).toBeNull()
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((done) => { const r = indexedDB.open('kydon'); r.onsuccess = () => done(r.result) })
    await new Promise<void>((done) => { const tx = db.transaction('snapshots', 'readwrite'); tx.objectStore('snapshots').put({ text: 'QNEU' }, 'unsent:neu'); tx.oncomplete = () => done() })
    db.close()
  })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2_000)
  expect(await lies(page)).toContain('QNEU')
})
