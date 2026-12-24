import { expect, test, type Browser, type Page } from '@playwright/test'
import { grantConsent } from '../src/domain/health'
import { AT, FakeServer, TRAINER, USER, device, filledStore, versperren } from './syncServer'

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
  const { page, context } = await device(browser, server, store, { 'kydon.sync.user': owner, 'kydon.sync.enabled': 'false', versperrt: '1', 'kydon.unsent.v1': JSON.stringify([{ at: ANDERE, count: 1, user: USER, owner: '', kind: 'entered' }]) }, TRAINER)
  // Der Bestand eines anderen Kontos lässt sich hier nicht beiseitelegen: um das, was dann geschieht, geht es.
  await versperren(page)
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
  }, [['snapshots', `unsent:${ANDERE}`, { text: 'QANDERE' }], ['snapshots', 'current:52', { savedAt: AT, data: { notes: 'QBESTAND' } }], ['healthKeys', TRAINER, 'QSCHLUESSEL']] as [string, string, unknown][])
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
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
async function answer(page: Page, status: number, error: string) {
  await page.context().unroute('**/functions/v1/delete-account')
  await page.context().route('**/functions/v1/delete-account', (r) => r.fulfill({ status, contentType: 'application/json', headers: cors, body: status === 200 ? '{"ok":true}' : JSON.stringify({ error }) }))
}
async function remove(page: Page) {
  await page.getByTestId('delete-account').click()
  await page.getByTestId('delete-account-confirm').click()
}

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

test('K3 ein zweites Fenster schreibt gerade seine Zweitschrift, während hier geräumt wird: sie kommt nicht danach', async ({ browser }) => {
  const { page, context } = await open(browser, TRAINER)
  const zwei = await context.newPage()
  // Der langsame Rechner: IndexedDB antwortet diesem Fenster erst nach dem Räumen.
  await zwei.addInitScript(() => {
    sessionStorage.setItem('geraet', '1')
    const open = IDBFactory.prototype.open
    IDBFactory.prototype.open = function (...args) {
      const request = open.apply(this, args)
      Object.defineProperty(request, 'onsuccess', { set: (then: (e: Event) => void) => request.addEventListener('success', (e) => void setTimeout(() => then.call(request, e), 6_000)) })
      return request
    }
  })
  await zwei.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  await expect(zwei.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 })
  await page.bringToFront()
  await page.getByTestId('sign-out-wipe').click()
  await page.getByTestId('sign-out-wipe-confirm').click()
  await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 20_000 })
  await page.waitForTimeout(8_000)
  expect(of(await lies(page))).toEqual([])
})

test.describe('K2 «Konto löschen» ohne klare Antwort', () => {
  const offer = (page: Page) => page.getByTestId('delete-unclear')

  test('auch nach dem Neuladen steht das Angebot da; erst die Bestätigung räumt, und nur dieses Konto', async ({ browser }) => {
    const { page, context } = await open(browser, USER)
    await expect(offer(page)).toHaveCount(0)
    await context.route('**/functions/v1/delete-account', (r) => r.abort())
    await remove(page)
    // Abgerissen ist nicht «nichts entfernt» und nicht bloss «keine Verbindung»: die App weiss es nicht.
    await expect(page.getByRole('alertdialog').getByRole('alert')).toContainText('Ob dein Konto schon gelöscht ist')
    await expect(page.getByText('nichts entfernt')).toHaveCount(0)
    await expect(offer(page)).toBeVisible()
    await profile(page)
    await offer(page).getByTestId('delete-unclear-wipe').click()
    expect(of(await lies(page)), 'noch nichts geräumt').toEqual(['QBESTAND', '4817', 'QANDERE', 'QSCHLUESSEL'])
    await offer(page).getByTestId('delete-unclear-confirm').click()
    await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 20_000 })
    const text = await lies(page)
    expect(of(text)).toEqual(['QBESTAND', '4817', 'QANDERE'])
    expect(text).not.toContain(TRAINER)
  })

  test('kam die Anfrage nie an, verschwindet das Angebot von selbst, aber nicht sofort', async ({ browser }) => {
    const { page, context } = await open(browser, TRAINER)
    await context.route('**/functions/v1/delete-account', (r) => r.abort())
    await remove(page)
    await expect(offer(page)).toBeVisible()
    await profile(page)
    await page.waitForTimeout(2_000)
    await expect(offer(page), 'der Dienst arbeitet vielleicht noch daran').toBeVisible()
    await page.evaluate(() => localStorage.setItem('kydon.account.deleting.v1', localStorage.getItem('kydon.account.deleting.v1')!.replace(/"at":\d+/, `"at":${Date.now() - 600_000}`)))
    await profile(page)
    await expect(offer(page), 'das Konto gibt es noch').toHaveCount(0)
    expect(of(await lies(page))).toEqual(['QBESTAND', '4817', 'QANDERE', 'QSCHLUESSEL'])
  })

  test('das Fenster schliesst, bevor die Antwort da ist: beim nächsten Mal steht das Angebot da', async ({ browser }) => {
    const { page, context } = await open(browser, TRAINER)
    let asked = false
    await context.route('**/functions/v1/delete-account', () => { asked = true })
    await remove(page)
    await expect.poll(() => asked).toBe(true)
    await profile(page)
    await expect(offer(page)).toBeVisible()
  })

  test('eine abgelaufene Sitzung allein ist kein Grund, und ein klares Nein auch nicht', async ({ browser }) => {
    const { page } = await open(browser, TRAINER)
    for (const [status, error] of [[401, 'unauthorized'], [500, 'delete_failed'], [502, 'billing_cancel_failed']] as const) {
      await answer(page, status, error)
      await remove(page)
      await expect(page.getByRole('alertdialog').getByRole('alert')).toBeVisible()
      await expect(offer(page), error).toHaveCount(0)
      await profile(page)
      await expect(offer(page), error).toHaveCount(0)
    }
  })

  test('die Datenbank nimmt das Löschen zurück (40P01): die App sagt «nicht gelöscht», und derselbe Knopf löscht danach', async ({ browser }) => {
    const { page } = await open(browser, TRAINER)
    await answer(page, 500, 'delete_failed')
    await remove(page)
    await expect(page.getByRole('alertdialog').getByRole('alert')).toContainText(/Dein Konto besteht noch|wurde nicht gelöscht/)
    expect(of(await lies(page), ['QBESTAND']), 'auf dem Gerät ist noch alles da').not.toEqual([])
    await page.route('**/functions/v1/delete-account', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify({ ok: true }) }))
    await page.getByTestId('delete-account-confirm').click()
    await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 20_000 })
    expect(of(await lies(page), ['QBESTAND', '4817'])).toEqual([])
  })

  test('die Antwort ging verloren: der nächste Versuch erkennt das gelöschte Konto und räumt', async ({ browser }) => {
    const { page, context } = await open(browser, TRAINER)
    await context.route('**/functions/v1/delete-account', (r) => r.abort())
    await remove(page)
    await expect(offer(page)).toBeVisible()
    await answer(page, 401, 'unauthorized')
    await context.route('**/auth/v1/user', (r) => r.fulfill({ status: 403, contentType: 'application/json', headers: cors, body: JSON.stringify({ code: 'user_not_found', error_code: 'user_not_found', msg: 'User from sub claim in JWT does not exist' }) }))
    await page.getByTestId('delete-account-confirm').click()
    await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 20_000 })
    expect(of(await lies(page), ['QBESTAND', '4817'])).toEqual([])
  })

  test('unklar, dann ein klares Nein: ob schon gelöscht ist, bleibt offen', async ({ browser }) => {
    const { page } = await open(browser, TRAINER)
    await answer(page, 500, 'irgendein_fehler')
    await remove(page)
    await expect(offer(page)).toBeVisible()
    await answer(page, 401, 'unauthorized')
    await page.getByTestId('delete-account-confirm').click()
    await expect(page.getByRole('alertdialog').getByRole('alert')).toBeVisible()
    await expect(offer(page), 'die abgelaufene Sitzung klärt nichts').toBeVisible()
    for (const [error, status] of [['delete_failed', 500], ['billing_cancel_failed', 502]] as const) {
      await answer(page, status, error)
      await page.getByTestId('delete-account-confirm').click()
      await expect(page.getByRole('alertdialog').getByRole('alert')).toContainText('Ob ein früherer Versuch schon Daten gelöscht hat')
      await expect(page.getByText(/Dein Konto besteht noch|wurde nicht gelöscht/)).toHaveCount(0)
      await expect(offer(page), error).toBeVisible()
    }
    expect(await page.evaluate(() => localStorage.getItem('kydon.sync.enabled'))).toBe('off')
    // Auch wenn der Dienst das Konto später wieder sieht, bleibt der offene Ausgang vermerkt.
    await page.evaluate(() => localStorage.setItem('kydon.account.deleting.v1', localStorage.getItem('kydon.account.deleting.v1')!.replace(/"at":\d+/, `"at":${Date.now() - 600_000}`)))
    await profile(page)
    await expect(offer(page)).toHaveCount(0)
    await answer(page, 500, 'delete_failed')
    await remove(page)
    await expect(page.getByRole('alertdialog').getByRole('alert')).toContainText('Ob ein früherer Versuch schon Daten gelöscht hat')
  })
})

test.describe('K9 vor fremdem Bestand eingetragen und sofort neu geladen', () => {
  const copies = (page: Page) =>
    page.evaluate(async (user) => {
      const list = (JSON.parse(localStorage.getItem('kydon.unsent.v1') ?? '[]') as { at: string; user: string; count: number }[]).filter((c) => c.user === user)
      const db = await new Promise<IDBDatabase>((done) => { const r = indexedDB.open('kydon'); r.onsuccess = () => done(r.result) })
      const out: unknown[] = []
      for (const c of list) out.push(await new Promise((done) => { const r = db.transaction('snapshots').objectStore('snapshots').get(`unsent:${c.at}`); r.onsuccess = () => done(r.result) }))
      db.close()
      return (out as { athletes: { results: { score: number }[] }[] }[]).map((d) => d.athletes.flatMap((a) => a.results.map((r) => r.score)).sort())
    }, TRAINER)
  async function measure(page: Page, metres: string) {
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('foreign-store')).toBeVisible({ timeout: 20_000 })
    await page.waitForTimeout(1_000)
    await page.getByLabel(/^Distanz/).fill(metres)
  }

  test('die Messung liegt danach in der Sicherung, einmal; die nächste kommt zur selben', async ({ browser }) => {
    const { page } = await open(browser, USER)
    await measure(page, '3210')
    await hang(page)
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect.poll(() => copies(page), { timeout: 20_000 }).toEqual([[3210]])
    await measure(page, '3300')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await expect(page.getByTestId('foreign-refused')).toHaveAttribute('data-kept', 'yes')
    expect(await copies(page)).toEqual([[3210, 3300]])
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(2_000)
    expect(await copies(page)).toEqual([[3210, 3300]])
    expect(await page.evaluate(() => localStorage.getItem('kydon.unsent.entering.v1'))).toBeNull()
  })

  test('löscht das andere Konto sich vorher selbst, bleibt die Eingabe', async ({ browser }) => {
    const { page } = await open(browser, USER)
    await measure(page, '3210')
    await hang(page)
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    const entering = await page.evaluate(() => localStorage.getItem('kydon.unsent.entering.v1'))
    expect(entering).toContain('3210')
    expect((JSON.parse(entering!) as { copy: { user: string } }[]).map((e) => e.copy.user)).toEqual([TRAINER])
    // USER räumt sein Konto: der Bestand geht, das Angefangene von TRAINER nicht.
    const signedIn = await page.evaluate((user) => {
      const before = Object.entries(localStorage).filter(([k]) => /^kydon\.(auth|account)/.test(k))
      const s = JSON.parse(localStorage.getItem('kydon.auth')!)
      s.user.id = user
      localStorage.setItem('kydon.auth', JSON.stringify(s))
      sessionStorage.clear()
      return before
    }, USER)
    await answer(page, 200, '')
    await profile(page)
    await remove(page)
    await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 20_000 })
    await expect.poll(async () => of(await lies(page), ['QBESTAND'])).toEqual([])
    // TRAINER meldet sich wieder an: die Eingabe liegt in der Sicherung.
    await page.evaluate((entries) => entries.forEach(([k, v]) => localStorage.setItem(k, v)), signedIn)
    await page.reload({ waitUntil: 'domcontentloaded' })
    // Das Gerät ist geräumt: es beginnt vorn. Bis dahin liegt die Eingabe unverändert da.
    expect(await page.evaluate(() => localStorage.getItem('kydon.unsent.entering.v1'))).toBe(entering)
    await page.getByRole('button', { name: 'Eigenen Bestand anlegen' }).first().click()
    await expect.poll(() => copies(page), { timeout: 30_000 }).toEqual([[3210]])
  })
})
