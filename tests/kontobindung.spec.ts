import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'
import { AT, FakeServer, TRAINER, USER, blankStore, changeHere, device, doc, filledStore, ids, leaveAccount, settled, syncRun, syncState, withResult, workout } from './syncServer'

/**
 * K-043: Was beim Abmelden noch nicht im Konto steht, bleibt auf dem Gerät,
 * gehört aber nur diesem Konto (`src/lib/store/place.ts`). Kein anderes sieht,
 * übernimmt, ändert oder sendet es; kommt das erste zurück, ist alles da und
 * geht hinaus.
 *
 * Gegen den nachgestellten Server und mit synthetischen Daten: belegt, was die
 * App tut, nicht das Verhalten der echten Datenbank.
 */

test.beforeEach(() => { test.setTimeout(180_000) })

/** Nichts davon darf jemand anderes zu Gesicht bekommen. */
const OF_A = /Ada|Bea|MARKE-A|"r77"|Nur auf dem Gerät/

const storeOf = (page: Page): Promise<StoredData | null> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') ?? 'null'))
const local = (page: Page): Promise<Record<string, string>> => page.evaluate(() => ({ ...localStorage }))
const setKeys = (page: Page, keys: Record<string, string>) => page.evaluate((k) => { for (const [key, value] of Object.entries(k)) localStorage.setItem(key, value) }, keys)
const rowsOf = (server: FakeServer, owner: string) => JSON.stringify([...server.documents, ...server.series].filter((r) => r.owner_id === owner))

/** Alle Ablagen in IndexedDB, Name → Inhalt als Text. */
const slots = (page: Page): Promise<Record<string, string>> =>
  page.evaluate(() => new Promise<Record<string, string>>((resolve, reject) => {
    const open = indexedDB.open('kydon', 2)
    open.onupgradeneeded = () => { for (const n of ['snapshots', 'healthKeys']) if (!open.result.objectStoreNames.contains(n)) open.result.createObjectStore(n) }
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const tx = open.result.transaction('snapshots')
      const keys = tx.objectStore('snapshots').getAllKeys()
      const values = tx.objectStore('snapshots').getAll()
      tx.oncomplete = () => { open.result.close(); resolve(Object.fromEntries(keys.result.map((k, i) => [String(k), JSON.stringify(values.result[i])]))) }
    }
  }))

/** Die laufende Zweitschrift, gleich welcher Fassung der App. */
const laufend = (all: Record<string, string>) => Object.entries(all).filter(([k]) => /^current(:|$)/.test(k)).map(([, v]) => v).join()

function storeOfA(): StoredData {
  const store = filledStore()
  store.role = 'coach'
  Object.assign(store.athletes[0], { name: 'Ada', notes: 'MARKE-A' })
  store.athletes.push({ ...filledStore().athletes[0], id: 'b2', name: 'Bea', isSelf: false, workouts: [workout('b-w1', 'Einheit von Bea')], results: [] })
  return store
}

function storeOfB(): StoredData {
  const store = blankStore()
  Object.assign(store.athletes[0], { id: 'athlete-b', name: 'Tomke', workouts: [workout('t1', 'Eigene Einheit')] })
  store.activeAthleteId = 'athlete-b'
  return store
}

async function signIn(page: Page) {
  await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 15_000 })
  await page.getByLabel('E-Mail').fill('pruef@baseline.test')
  await page.getByLabel('Passwort').fill('einLangesPasswort')
  await page.getByRole('button', { name: 'Anmelden' }).click()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.auth') != null), { timeout: 20_000 }).toBe(true)
  await settled(page)
}

async function serverAs(context: BrowserContext, server: FakeServer, user: string) {
  await context.unroute('**/*.supabase.co/**')
  await server.attach(context, user)
}

/** Ohne Netz zu den Daten; die Anmeldung geht, wie in einer Halle mit schlechtem Empfang. */
const noData = (context: BrowserContext) => context.route('**/rest/v1/**', (r) => r.abort())
const dataAgain = (context: BrowserContext) => context.unroute('**/rest/v1/**')

async function onDevice(browser: Browser, store = storeOfA(), extra: Record<string, string> = {}) {
  const server = new FakeServer()
  server.pools = { [USER]: USER, [TRAINER]: TRAINER }
  const { page, context } = await device(browser, server, store, extra)
  // Nach dem Löschen eines Kontos wird auch der Sitzungsspeicher leer: das darf das Gerät nicht neu bespielen.
  await context.addInitScript(() => {
    const clear = Storage.prototype.clear
    Storage.prototype.clear = function () { const session = this === sessionStorage; clear.call(this); if (session) sessionStorage.setItem('geraet', '1') }
  })
  await syncRun(page)
  return { server, page, context }
}

/** A misst und löscht ohne Netz: nichts davon ist im Konto. */
async function workOffline(page: Page, context: BrowserContext) {
  await noData(context)
  await changeHere(page, (a) => ({ ...withResult(a, 'r77'), workouts: [...a.workouts.filter((w) => w.id !== 'w2'), workout('w3', 'Nur auf dem Gerät')], deletions: [...a.deletions, { area: 'workouts', id: 'w2', at: new Date().toISOString(), n: 1, gone: true }] }))
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(500)
}

/** B meldet sich an diesem Gerät an; `mine`: und hat einen eigenen Bestand. */
async function comeB(page: Page, context: BrowserContext, server: FakeServer, mine = false) {
  await dataAgain(context)
  await serverAs(context, server, TRAINER)
  await signIn(page)
  if (!mine) return
  await setKeys(page, { 'kydon.data.v1': JSON.stringify(storeOfB()), 'kydon.mode': 'own' })
  await syncRun(page)
}
async function comeA(page: Page, context: BrowserContext, server: FakeServer) {
  await leaveAccount(page)
  await serverAs(context, server, USER)
  await signIn(page)
}

/** Was A gehört, steht nur auf dem Platz von A. */
async function expectHidden(page: Page) {
  const here = Object.entries(await local(page)).filter(([, v]) => OF_A.test(v)).map(([k]) => k)
  expect.soft(here, 'offen im Gerätespeicher').toEqual([])
  const there = Object.entries(await slots(page)).filter(([, v]) => OF_A.test(v)).map(([k]) => k)
  expect.soft(there.filter((k) => k !== `parked:${USER}` && !k.startsWith('unsent:')), 'offen in IndexedDB').toEqual([])
}

// =============================================================================

test('A misst ohne Netz und meldet sich ab: B sieht und sendet nichts davon, und nach der Rückkehr von A geht es hinaus', async ({ browser }) => {
  const { server, page, context } = await onDevice(browser)
  await workOffline(page, context)
  const before = await storeOf(page)
  // Beim Abmelden steht da, dass etwas zurückbleibt.
  await page.getByRole('button', { name: 'Abmelden', exact: true }).click()
  const left = page.getByTestId('sign-out-left')
  await expect(left).toBeVisible()
  expect(Number(await left.getAttribute('data-pending'))).toBeGreaterThan(0)
  await expect(left).toContainText('nur deinem Konto')
  await left.getByRole('button', { name: 'Abbrechen' }).click()
  await expect(left).toHaveCount(0)
  await leaveAccount(page)
  const account = rowsOf(server, USER)

  await comeB(page, context, server)
  await expectHidden(page)
  for (const path of ['/', '/verlauf', '/profil', '/training']) {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(1_000)
    expect.soft(await page.locator('body').innerText(), path).not.toMatch(OF_A)
  }
  await setKeys(page, { 'kydon.data.v1': JSON.stringify(storeOfB()), 'kydon.mode': 'own' })
  await syncRun(page)
  await expectHidden(page)
  await expect(page.getByTestId('foreign-store')).toHaveCount(0)
  expect(rowsOf(server, TRAINER)).toContain('Eigene Einheit')
  expect(rowsOf(server, TRAINER)).not.toMatch(OF_A)
  expect(rowsOf(server, USER), 'im Konto von A ändert sich nichts').toBe(account)

  await comeA(page, context, server)
  expect.soft((await storeOf(page))!.athletes.map((a) => [a.name, ids(a.results), ids(a.workouts)])).toEqual(before!.athletes.map((a) => [a.name, ids(a.results), ids(a.workouts)]))
  await syncRun(page)
  expect(ids(doc(server).results)).toEqual(['r1', 'r77'])
  expect(server.live('workout').filter((r) => r.owner_id === USER).map((r) => String(r.entry_id)).sort(), 'auch die Löschung kommt an').toEqual(['b-w1', 'w1', 'w3'])
  expect(rowsOf(server, USER)).not.toContain('Tomke')
  expect(JSON.stringify(await storeOf(page))).not.toContain('Tomke')
  // Und B findet seinen Bestand ebenso wieder.
  await leaveAccount(page)
  await serverAs(context, server, TRAINER)
  await signIn(page)
  expect((await storeOf(page))!.athletes.map((a) => a.name)).toEqual(['Tomke'])
  await expectHidden(page)
})

test('Abmelden ganz ohne Netz: es geht, und nach dem Anmelden ist alles da, ohne dass etwas wechselt', async ({ browser }) => {
  const { server, page, context } = await onDevice(browser)
  await workOffline(page, context)
  await page.getByRole('button', { name: 'Abmelden', exact: true }).click()
  await context.setOffline(true)
  await page.getByTestId('sign-out-go').click()
  // Danach lädt die App neu; ohne Service Worker steht dann die Fehlerseite des Browsers da, die keinen Speicher hat.
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.account.v1')).catch(() => null), { timeout: 20_000 }).toBeNull()
  await context.setOffline(false)
  await dataAgain(context)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  expect((await local(page))['kydon.account.v1'], 'wirklich abgemeldet').toBeUndefined()
  await signIn(page)
  expect(Object.keys(await slots(page)).filter((k) => k.startsWith('parked:'))).toEqual([])
  await syncRun(page)
  expect(ids(doc(server).results)).toEqual(['r1', 'r77'])
})

test('eine laufende Einheit mit Beschwerden gehört A: B sieht sie nicht und beendet sie nicht', async ({ browser }) => {
  const { server, page, context } = await onDevice(browser)
  await page.goto('/third-party-notices.txt', { waitUntil: 'domcontentloaded' })
  const at = Date.now() - 20 * 60_000
  const run = { v: 1, kind: 'free', title: 'Einheit von Ada', path: '/plan/frei', startedAt: at, pausedMs: 0, pausedAt: null, restEnd: null, data: { complaints: ['MARKE-A Knie'] }, lastActiveAt: Date.now(), athleteId: 'athlete-1' }
  await setKeys(page, { 'kydon.workout.active.v1': JSON.stringify(run) })
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Abmelden', exact: true }).click()
  await expect(page.getByTestId('sign-out-left')).toContainText('laufendes Training')
  await leaveAccount(page)
  await comeB(page, context, server, true)
  await expectHidden(page)
  await page.goto('/training', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1_500)
  expect(await page.locator('body').innerText()).not.toMatch(OF_A)
  // B beginnt eine eigene; A findet die seine trotzdem.
  await page.goto('/third-party-notices.txt', { waitUntil: 'domcontentloaded' })
  await setKeys(page, { 'kydon.workout.active.v1': JSON.stringify({ ...run, title: 'Einheit von Tomke', data: null, athleteId: 'athlete-b' }) })
  await comeA(page, context, server)
  expect(JSON.parse((await local(page))['kydon.workout.active.v1'])).toMatchObject({ title: 'Einheit von Ada', data: run.data })
  await comeB2(page, context, server)
  expect(JSON.parse((await local(page))['kydon.workout.active.v1'])).toMatchObject({ title: 'Einheit von Tomke' })
})
async function comeB2(page: Page, context: BrowserContext, server: FakeServer) {
  await leaveAccount(page)
  await serverAs(context, server, TRAINER)
  await signIn(page)
}

// =============================================================================

/** Stürzt nach `sessionStorage.tod` Speicherzugriffen ab: danach kommt nichts mehr an, auch keine offene Transaktion. */
const mortal = () => {
  const after = Number(sessionStorage.getItem('tod') ?? NaN)
  if (Number.isNaN(after)) return
  let used = 0
  const set = Storage.prototype.setItem, remove = Storage.prototype.removeItem
  const step = () => ++used > after
  const done = () => { document.documentElement.dataset.tot = String(used) }
  Storage.prototype.setItem = function (k, v) { if (this !== localStorage) return set.call(this, k, v); if (step()) return done(); set.call(this, k, v) }
  Storage.prototype.removeItem = function (k) { if (this !== localStorage) return remove.call(this, k); if (step()) return done(); remove.call(this, k) }
  for (const name of ['put', 'delete'] as const) {
    const own = IDBObjectStore.prototype[name] as (...a: unknown[]) => IDBRequest
    IDBObjectStore.prototype[name] = function (this: IDBObjectStore, ...a: unknown[]) {
      if (step()) { done(); try { this.transaction.abort() } catch { /* schon zu Ende */ } }
      return own.apply(this, a)
    } as never
  }
}
/** Gerätespeicher und IndexedDB lesen oder genau so herstellen. */
const world = (page: Page, put?: { local: Record<string, string>; slots: [string, unknown][] }) =>
  page.evaluate((put) => new Promise<{ local: Record<string, string>; slots: [string, unknown][] }>((resolve, reject) => {
    if (put) { localStorage.clear(); for (const [k, v] of Object.entries(put.local)) localStorage.setItem(k, v) }
    const open = indexedDB.open('kydon', 2)
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const tx = open.result.transaction('snapshots', put ? 'readwrite' : 'readonly')
      const store = tx.objectStore('snapshots')
      if (put) { store.clear(); for (const [k, v] of put.slots) store.put(v, k) }
      const keys = store.getAllKeys(), values = store.getAll()
      tx.oncomplete = () => { open.result.close(); resolve({ local: { ...localStorage }, slots: keys.result.map((k, i) => [String(k), values.result[i]]) }) }
    }
  }), put ?? null)

test('bricht der Wechsel an irgendeiner Stelle ab, führt ihn der nächste Start zu Ende: nichts fehlt, nichts liegt offen', async ({ browser }) => {
  test.setTimeout(400_000)
  const run = { v: 1, kind: 'free', title: 'Einheit von Ada', path: '/plan/frei', startedAt: Date.now(), pausedMs: 0, pausedAt: null, restEnd: null, data: null, lastActiveAt: Date.now(), athleteId: 'athlete-1' }
  const { server, page, context } = await onDevice(browser, storeOfA(), { 'kydon.quarantine.v1': JSON.stringify([{ kind: 'health.labs', id: 'a1/l9', reason: 'invalid', raw: { note: 'MARKE-A' }, savedAt: AT, schemaVersion: 1 }]) })
  await workOffline(page, context)
  await page.goto('/third-party-notices.txt', { waitUntil: 'domcontentloaded' })
  await setKeys(page, { 'kydon.workout.active.v1': JSON.stringify(run) })
  // B hatte hier schon etwas: beide Plätze sind belegt.
  await leaveAccount(page)
  await comeB(page, context, server, true)
  await comeA(page, context, server)
  await leaveAccount(page)
  await dataAgain(context)
  await context.addInitScript(mortal)
  await page.goto('/third-party-notices.txt', { waitUntil: 'domcontentloaded' })
  const start = await world(page)
  const session = async (user: string) => page.evaluate(({ user }) => {
    const u = { id: user, email: 'pruef@baseline.test', aud: 'authenticated', role: 'authenticated' }
    localStorage.setItem('kydon.auth', JSON.stringify({ access_token: 'stub', refresh_token: 'stub', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: u }))
    localStorage.setItem('kydon.account.v1', JSON.stringify({ name: 'Prueflauf', email: 'pruef@baseline.test', role: 'athlete', planId: null, createdAt: '2026-01-01T00:00:00.000Z', dpaAcceptedAt: null, dpaVersion: null }))
  }, { user })
  // Hier geht es nur um den Wechsel: kein Netz, damit danach niemand abgleicht.
  await noData(context)
  await serverAs(context, server, TRAINER)
  await noData(context)

  const keysOfA = Object.fromEntries(Object.entries(start.local).filter(([k]) => ['kydon.data.v1', 'kydon.workout.active.v1', 'kydon.quarantine.v1', 'kydon.sync.user', 'kydon.sync.v1'].includes(k)))
  expect(JSON.stringify(keysOfA)).toMatch(/Nur auf dem Gerät/)
  let died = true
  for (let after = 0; died; after++) {
    expect(after, 'irgendwann kommt er durch').toBeLessThan(120)
    await page.goto('/third-party-notices.txt', { waitUntil: 'domcontentloaded' })
    await page.evaluate(() => sessionStorage.removeItem('tod'))
    await world(page, start)
    await session(TRAINER)
    await page.evaluate((n) => sessionStorage.setItem('tod', String(n)), after)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    const state = () => page.evaluate(() => ({ dead: document.documentElement.dataset.tot != null, open: document.querySelector('[data-testid="settling"]') == null && document.querySelector('nav, main') != null }))
    await expect.poll(async () => { const s = await state(); return s.dead || s.open }, { timeout: 15_000 }).toBe(true)
    died = !(await state()).open
    // Auch vor dem zweiten Start zeigt die App nichts von A.
    expect.soft(await page.locator('body').innerText(), `Abbruch nach ${after}`).not.toMatch(OF_A)
    await page.goto('/third-party-notices.txt', { waitUntil: 'domcontentloaded' })
    await page.evaluate(() => sessionStorage.removeItem('tod'))
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await settled(page)
    await expect.poll(async () => (await storeOf(page))?.athletes.map((a) => a.name), { timeout: 15_000, message: `Abbruch nach ${after}: der Bestand von B` }).toEqual(['Tomke'])
    await page.goto('/third-party-notices.txt', { waitUntil: 'domcontentloaded' })
    const now = await world(page)
    const place = now.slots.find(([k]) => k === `parked:${USER}`)?.[1] as { keys: Record<string, string> } | undefined
    for (const [key, value] of Object.entries(keysOfA)) expect(place?.keys[key], `Abbruch nach ${after}: ${key} von A`).toBe(value)
    expect(Object.entries(now.local).filter(([, v]) => OF_A.test(v)).map(([k]) => k), `Abbruch nach ${after}: offen`).toEqual([])
    expect(now.local[`kydon.parked.v1:${USER}`], `Abbruch nach ${after}: der Vermerk`).toBeDefined()
    expect(now.slots.map(([k]) => k).filter((k) => k === 'moving')).toEqual([])
  }
})

// =============================================================================

test('zwei Fenster: meldet sich A im einen ab, ist das andere sofort verdeckt; was dort begonnen war, bleibt bei A', async ({ browser }) => {
  const { server, page, context } = await onDevice(browser)
  const old = await context.newPage()
  await old.addInitScript(() => sessionStorage.setItem('geraet', '1'))
  await old.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await old.getByLabel(/^Distanz/).fill('3100')
  await leaveAccount(page)
  // Niemand ist angemeldet, und das Fenster zeigt trotzdem nichts mehr.
  await expect(old.getByTestId('window-cover')).toBeVisible({ timeout: 10_000 })
  await expect(old.getByTestId('window-cover')).toContainText('abgemeldet')
  await expect(old.getByRole('button', { name: 'Ergebnis speichern' })).toBeHidden()
  await comeB(page, context, server, true)
  await expect(old.getByTestId('window-cover')).toBeVisible()
  // Auch wer dort trotzdem noch etwas auslöst, legt es für A ab, nicht in den Bestand von B.
  await old.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('Ergebnis speichern'))!.click())
  await expect.poll(async () => Object.entries(await slots(page)).filter(([k, v]) => k.startsWith('unsent:') && v.includes('3100')).length, { timeout: 15_000 }).toBe(1)
  await old.evaluate(() => window.dispatchEvent(new Event('pagehide')))
  await page.waitForTimeout(2_500)
  expect((await storeOf(page))!.athletes.map((a) => a.name)).toEqual(['Tomke'])
  expect(laufend(await slots(page)), 'die Zweitschrift bleibt die von B').not.toMatch(OF_A)
  await syncRun(page)
  expect(rowsOf(server, TRAINER)).not.toMatch(OF_A)
  // A kommt zurück: das Fenster zeigt wieder, was darin stand.
  await comeA(page, context, server)
  await expect(old.getByTestId('window-cover')).toHaveCount(0)
  await expect(old.getByLabel(/^Distanz/)).toHaveValue('3100')
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('sync-unsent')).toHaveCount(1)
})

test('mitten im Wechsel deckt das Fenster von A nicht auf, übernimmt nichts Halbes und meldet keinen vollen Speicher', async ({ browser }) => {
  const { page, context } = await onDevice(browser)
  const old = await context.newPage()
  await old.addInitScript(() => sessionStorage.setItem('geraet', '1'))
  await old.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await old.getByLabel(/^Distanz/).fill('3100')
  // So sieht es aus, wenn A zurückkommt und der Wechsel zwischen Ausräumen und Einräumen steht.
  await page.goto('/third-party-notices.txt', { waitUntil: 'domcontentloaded' })
  const whole = await local(page)
  await page.evaluate((user) => { localStorage.setItem('kydon.moving.v1', user); for (const k of ['kydon.data.v1', 'kydon.sync.user', 'kydon.sync.v1', 'kydon.sync.base.v1']) localStorage.removeItem(k) }, USER)
  await expect(old.getByTestId('window-cover')).toBeVisible({ timeout: 10_000 })
  await old.evaluate(() => { window.dispatchEvent(new Event('focus')); window.dispatchEvent(new Event('online')) })
  await old.waitForTimeout(3_000)
  expect((await local(page))['kydon.data.v1'], 'nichts dazwischengeschrieben').toBeUndefined()
  expect((await local(page))['kydon.sync.user']).toBeUndefined()
  await setKeys(page, { ...whole, 'kydon.moving.v1': 'done' })
  await expect(old.getByTestId('window-cover')).toHaveCount(0)
  await expect(old.getByLabel(/^Distanz/)).toHaveValue('3100')
  await old.waitForTimeout(1_500)
  await expect(old.getByText('zu wenig Speicher')).toHaveCount(0)
  expect((await storeOf(page))!.athletes.map((a) => a.name)).toEqual(['Ada', 'Bea'])
})

test('Beispieldaten von A sind nicht der Bestand von B, und der von A bleibt es, wenn B die Demo wählt', async ({ browser }) => {
  const { server, page, context } = await onDevice(browser)
  await workOffline(page, context)
  await leaveAccount(page)
  await comeB(page, context, server)
  await setKeys(page, { 'kydon.mode': 'demo' })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect.poll(async () => (await storeOf(page))?.athletes.map((a) => a.id) ?? [], { timeout: 20_000 }).toContain('demo-athlete')
  await expectHidden(page)
  await comeA(page, context, server)
  expect((await storeOf(page))!.athletes.map((a) => a.name)).toEqual(['Ada', 'Bea'])
  expect((await local(page))['kydon.mode']).toBe('own')
  await syncRun(page)
  expect(ids(doc(server).results)).toEqual(['r1', 'r77'])
  await comeB2(page, context, server)
  expect((await storeOf(page))!.athletes.map((a) => a.id)).toContain('demo-athlete')
})

test('geht der Wechsel nicht, bleibt der Bestand von A zu; B misst trotzdem, und die Messung liegt für B da', async ({ browser }) => {
  const { server, page, context } = await onDevice(browser)
  await workOffline(page, context)
  const before = (await storeOf(page))!
  await leaveAccount(page)
  // IndexedDB nimmt keinen Platz mehr an, sonst geht alles.
  await context.addInitScript(() => {
    if (sessionStorage.getItem('platz')) return
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (v: unknown, k?: IDBValidKey) { if (String(k).startsWith('parked:')) throw new DOMException('voll', 'QuotaExceededError'); return put.call(this, v, k) }
  })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await dataAgain(context)
  await serverAs(context, server, TRAINER)
  await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 15_000 })
  await page.getByLabel('E-Mail').fill('pruef@baseline.test')
  await page.getByLabel('Passwort').fill('einLangesPasswort')
  await page.getByRole('button', { name: 'Anmelden' }).click()
  await expect(page.getByTestId('foreign-store')).toBeVisible({ timeout: 20_000 })
  for (const path of ['/', '/verlauf', '/profil', '/training', '/trainer']) {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('foreign-store')).toBeVisible({ timeout: 20_000 })
    await page.waitForTimeout(700)
    expect.soft(await page.locator('body').innerText(), path).not.toMatch(OF_A)
  }
  await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await page.getByLabel(/^Distanz/).fill('3210')
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await expect(page.getByTestId('foreign-refused')).toHaveAttribute('data-kept', 'yes')
  await page.getByTestId('foreign-begin').click()
  await expect(page.getByTestId('foreign-failed')).toBeVisible()
  expect((await storeOf(page))!.athletes).toEqual(before.athletes)
  expect(rowsOf(server, TRAINER)).toBe('[]')
  // Wieder Platz: jetzt geht es.
  await page.evaluate(() => sessionStorage.setItem('platz', '1'))
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await settled(page)
  await expectHidden(page)
  // B beginnt seinen eigenen: erst dahinter gibt es das Profil.
  await setKeys(page, { 'kydon.data.v1': JSON.stringify(storeOfB()), 'kydon.mode': 'own' })
  await comeA(page, context, server)
  await syncRun(page)
  expect(ids(doc(server).results)).toEqual(['r1', 'r77'])
  expect(rowsOf(server, USER)).not.toContain('3210')
})

test('voller Gerätespeicher: der neueste Stand steht nur in der Zweitschrift und wartet ebenso auf A', async ({ browser }) => {
  const { server, page, context } = await onDevice(browser)
  await noData(context)
  await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await page.evaluate(() => {
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (k, v) { if (this === localStorage && k === 'kydon.data.v1') throw new DOMException('voll', 'QuotaExceededError'); return set.call(this, k, v) }
  })
  await page.getByLabel(/^Distanz/).fill('3177')
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await expect.poll(async () => laufend(await slots(page)), { timeout: 10_000 }).toContain('3177')
  expect(JSON.stringify(await storeOf(page))).not.toContain('3177')
  // Abmelden, ohne vorher neu zu laden: beim Start holte die App den neueren Stand sonst schon zurück.
  await page.evaluate(() => { localStorage.removeItem('kydon.auth'); localStorage.removeItem('kydon.account.v1') })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await comeB(page, context, server, true)
  expect(await page.locator('body').innerText()).not.toMatch(OF_A)
  await comeA(page, context, server)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect.poll(async () => JSON.stringify(await storeOf(page)), { timeout: 15_000 }).toContain('3177')
  await syncRun(page)
  expect(JSON.stringify(doc(server).results)).toContain('3177')
})

test('B löscht alle eigenen Daten, dann sein Konto: der Platz von A bleibt', async ({ browser }) => {
  const { server, page, context } = await onDevice(browser)
  await workOffline(page, context)
  await leaveAccount(page)
  await comeB(page, context, server, true)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Alle Daten löschen', exact: true }).click()
  await page.getByRole('button', { name: 'Ja, löschen' }).click()
  await expect.poll(async () => JSON.stringify(await storeOf(page)) ?? '').not.toContain('Tomke')
  // Die Frage, was mit der Kopie im Konto geschieht; ohne Antwort geht es hier nicht weiter.
  await page.getByTestId('restore-fetch').click()
  await page.waitForTimeout(1_000)
  expect(Object.keys(await slots(page))).toContain(`parked:${USER}`)
  await context.route('**/functions/v1/delete-account', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' }))
  await setKeys(page, { 'kydon.data.v1': JSON.stringify(storeOfB()), 'kydon.mode': 'own' })
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('delete-account').click()
  await page.getByRole('alertdialog').getByTestId('delete-account-confirm').click()
  await expect(page.getByLabel('E-Mail')).toBeVisible({ timeout: 30_000 })
  expect(Object.keys(await slots(page))).toContain(`parked:${USER}`)
  expect(JSON.stringify(await local(page)) + JSON.stringify(await slots(page))).not.toContain('Tomke')
  await serverAs(context, server, USER)
  await signIn(page)
  await syncRun(page)
  expect(ids(doc(server).results)).toEqual(['r1', 'r77'])
})

test('hat der Browser den Gerätespeicher geräumt, kommt die Zweitschrift auf den Platz ihres Kontos, nicht zu B', async ({ browser }) => {
  const { server, page, context } = await onDevice(browser)
  await workOffline(page, context)
  await expect.poll(async () => laufend(await slots(page)), { timeout: 15_000 }).toContain('Nur auf dem Gerät')
  await leaveAccount(page)
  await page.goto('/third-party-notices.txt', { waitUntil: 'domcontentloaded' })
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (!['kydon.locale', 'kydon.theme', 'kydon.intro', 'kydon.whatsnew.seen', 'kydon.analytics.consent.v1'].includes(k)) localStorage.removeItem(k) })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await comeB(page, context, server)
  await expectHidden(page)
  await setKeys(page, { 'kydon.data.v1': JSON.stringify(storeOfB()), 'kydon.mode': 'own' })
  await syncRun(page)
  expect(rowsOf(server, TRAINER)).not.toMatch(OF_A)
  await comeA(page, context, server)
  await setKeys(page, { 'kydon.mode': 'own' })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect.poll(async () => JSON.stringify(await storeOf(page)) ?? '', { timeout: 20_000 }).toContain('Nur auf dem Gerät')
  await syncRun(page)
  expect(ids(doc(server).results)).toEqual(['r1', 'r77'])
})

test('Einstellungen und Nebenstände gehen mit ihrem Konto: Abgleich aus, Abgewiesenes, vorgemerkte Löschung einer Person', async ({ browser }) => {
  const { server, page, context } = await onDevice(browser, storeOfA(), { 'kydon.quarantine.v1': JSON.stringify([{ kind: 'health.labs', id: 'a1/l9', reason: 'invalid', raw: { note: 'MARKE-A' }, savedAt: AT, schemaVersion: 1 }]) })
  await noData(context)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Athlet löschen' }).last().click()
  await page.getByRole('button', { name: 'Endgültig löschen', exact: true }).click()
  await expect.poll(async () => (await storeOf(page))!.athletes.map((a) => a.name)).toEqual(['Ada'])
  await setKeys(page, { 'kydon.sync.enabled': 'off' })
  await leaveAccount(page)
  await comeB(page, context, server, true)
  await expectHidden(page)
  expect(rowsOf(server, TRAINER), 'der Abgleich von B läuft, obwohl A ihn ausgeschaltet hat').toContain('Eigene Einheit')
  await comeA(page, context, server)
  const back = await local(page)
  expect(back['kydon.sync.enabled']).toBe('off')
  expect(back['kydon.quarantine.v1']).toContain('MARKE-A')
  expect(server.documents.find((d) => d.athlete_id === 'b2')!.deleted_at ?? null).toBeNull()
  await setKeys(page, { 'kydon.sync.enabled': 'on' })
  await syncRun(page)
  expect(server.documents.find((d) => d.athlete_id === 'b2')!.deleted_at ?? null, 'Bea ist jetzt auch im Konto gelöscht').not.toBeNull()
  expect((await storeOf(page))!.athletes.map((a: StoredAthlete) => a.name)).toEqual(['Ada'])
  expect((await syncState(page)).conflicts).toEqual([])
})

// =============================================================================
// Aktualisieren und Rückfall: dieselbe Adresse, derselbe Gerätespeicher, zwei Bauten.
//   KYDON_ALT=<Bau der ausgelieferten Fassung>  KYDON_RUECK=<Bau der Rückfallfassung (cloud/b-rueckfall)>
// Beide über scripts/cloud/bau.sh; fehlt einer, entfallen seine Fälle. Zurück geht es nur auf die Rückfallfassung.
// =============================================================================

const ALT = process.env.KYDON_ALT ?? '', RUECK = process.env.KYDON_RUECK ?? ''
const ohne = (bau: string) => !bau || !existsSync(join(bau, 'index.html'))
test.describe('Wechsel zwischen einer früheren Fassung und dieser', () => {
  // Der Service Worker brächte seine eigene Fassung mit; darum geht es hier nicht (`fassungswechsel.spec.ts`).
  test.use({ serviceWorkers: 'block' })

  /** Ab dem nächsten Laden liefert die Adresse die frühere Fassung (`true`) oder diese. */
  async function fassungen(context: BrowserContext, baseURL: string, bau: string, alt: boolean) {
    const lage = { alt }
    await context.route((url) => url.origin === new URL(baseURL).origin && lage.alt, (route) => {
      const file = join(bau, decodeURIComponent(new URL(route.request().url()).pathname))
      return route.fulfill({ path: existsSync(file) && statSync(file).isFile() ? file : join(bau, 'index.html') })
    })
    return lage
  }
  const istAlt = (page: Page) => page.evaluate(() => [...document.scripts].map((s) => s.src).join())
  const abmelden = async (page: Page) => {
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Abmelden', exact: true }).click()
    await expect(page.getByLabel('E-Mail')).toBeVisible({ timeout: 20_000 })
  }
  async function geraet(browser: Browser, baseURL: string, bau: string, alt: boolean) {
    const server = new FakeServer()
    server.pools = { [USER]: USER, [TRAINER]: TRAINER }
    const { page, context } = await device(browser, server, { ...storeOfA(), ...(alt ? { version: 42 as never } : {}) }, { 'kydon.sync.enabled': 'on', 'kydon.mode': 'guest' })
    const lage = await fassungen(context, baseURL, bau, alt)
    return { server, page, context, lage }
  }
  const alles = (s: StoredData | null) => ({ namen: s?.athletes.map((a) => a.name), einheiten: ids(s?.athletes[0].workouts ?? []), ergebnisse: ids(s?.athletes[0].results ?? []) })
  const VON_A = { namen: ['Ada', 'Bea'], einheiten: ['w1', 'w3'], ergebnisse: ['r1', 'r77'] }

  test('ein Altgerät verliert beim ersten Start nichts, und nichts wechselt den Platz', async ({ browser, baseURL }) => {
    test.skip(ohne(ALT), 'KYDON_ALT fehlt')
    const { server, page, context, lage } = await geraet(browser, baseURL!, ALT, true)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main')).toContainText('Ada', { timeout: 20_000 })
    const alt = await istAlt(page)
    await workOffline(page, context)
    expect(alles(await storeOf(page)), 'Ausgangslage in der ausgelieferten Fassung').toEqual(VON_A)
    lage.alt = false
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await settled(page)
    expect(await istAlt(page), 'es läuft eine andere Fassung').not.toBe(alt)
    expect(alles(await storeOf(page))).toEqual(VON_A)
    expect(Object.keys(await slots(page)).filter((k) => k.startsWith('parked:') || k === 'moving')).toEqual([])
    await dataAgain(context)
    await syncRun(page)
    expect(ids(doc(server).results)).toEqual(['r1', 'r77'])
  })

  test('abgemeldet aktualisiert: das nächste Konto sieht nichts vom Bestand, dessen Besitzer die alte Fassung nicht vermerkt hat', async ({ browser, baseURL }) => {
    test.skip(ohne(ALT), 'KYDON_ALT fehlt')
    const { server, page, context, lage } = await geraet(browser, baseURL!, ALT, true)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await workOffline(page, context)
    await abmelden(page)
    expect(alles(await storeOf(page))).toEqual(VON_A)
    lage.alt = false
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await dataAgain(context)
    await serverAs(context, server, TRAINER)
    await signIn(page)
    // Nichts auf dem Gerät sagt, wem er gehört: also fragt die App (`src/lib/store/unowned.ts`).
    await expect(page.getByTestId('owner-question')).toBeVisible({ timeout: 20_000 })
    await page.waitForTimeout(3_000)
    expect.soft(await page.locator('body').innerText()).not.toMatch(OF_A)
    await page.getByTestId('owner-no').click()
    await settled(page)
    await page.waitForTimeout(3_000)
    expect.soft(await page.locator('body').innerText()).not.toMatch(OF_A)
    expect.soft(rowsOf(server, TRAINER)).not.toMatch(OF_A)
    // B arbeitet weiter; A meldet sich an, sagt «Ja» und hat alles.
    await setKeys(page, { 'kydon.data.v1': JSON.stringify(storeOfB()), 'kydon.mode': 'own' })
    await syncRun(page)
    await leaveAccount(page)
    await serverAs(context, server, USER)
    await signIn(page)
    await page.getByTestId('owner-yes').click()
    await expect.poll(async () => alles(await storeOf(page)), { timeout: 20_000 }).toEqual(VON_A)
    await setKeys(page, { 'kydon.sync.enabled': 'on' })
    await syncRun(page)
    expect(ids(doc(server).results)).toEqual(['r1', 'r77'])
    expect(rowsOf(server, TRAINER)).not.toMatch(OF_A)
  })

  for (const mitBestand of [true, false])
    test(`Rückfall, während A beiseite liegt und B ${mitBestand ? 'schon etwas' : 'noch nichts'} hat: danach ist alles da`, async ({ browser, baseURL }) => {
      test.skip(ohne(RUECK), 'KYDON_RUECK fehlt')
      const { server, page, context, lage } = await geraet(browser, baseURL!, RUECK, false)
      await syncRun(page)
      await workOffline(page, context)
      await leaveAccount(page)
      await comeB(page, context, server, mitBestand)
      const platz = (await slots(page))[`parked:${USER}`]
      expect(platz).toContain('Nur auf dem Gerät')
      const vorher = await local(page)
      lage.alt = true
      await page.goto('/', { waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(2_500)
      expect(await page.locator('body').innerText()).not.toMatch(OF_A)
      // Hat B nichts, zeigt die Rückfallfassung ihren Einstieg: sie sucht nur nach einem Bestand, nicht nach
      // einem, der beiseite liegt (offen, `docs/offen.md`). Verloren geht dabei nichts.
      if (mitBestand) {
        expect.soft(await page.locator('body').innerText()).toContain('neuerer Datenbestand')
        expect.soft(await local(page), 'die Rückfallfassung schreibt nichts').toEqual(vorher)
      }
      expect((await slots(page))[`parked:${USER}`]).toBe(platz)
      lage.alt = false
      // Der Einstieg hat keinen Knopf «Abmelden»: B beginnt erst etwas Eigenes.
      if (!mitBestand) await setKeys(page, { 'kydon.data.v1': JSON.stringify(storeOfB()), 'kydon.mode': 'own' })
      await page.goto('/', { waitUntil: 'domcontentloaded' })
      await settled(page)
      await comeA(page, context, server)
      await expect.poll(async () => alles(await storeOf(page)), { timeout: 20_000 }).toEqual(VON_A)
      await syncRun(page)
      expect(ids(doc(server).results)).toEqual(['r1', 'r77'])
    })

  test('Rückfall mitten im abgebrochenen Wechsel: der Bestand von A ist danach vollständig', async ({ browser, baseURL }) => {
    test.skip(ohne(RUECK), 'KYDON_RUECK fehlt')
    test.setTimeout(400_000)
    const { server, page, context, lage } = await geraet(browser, baseURL!, RUECK, false)
    await syncRun(page)
    await workOffline(page, context)
    await leaveAccount(page)
    await context.addInitScript(mortal)
    await page.goto('/third-party-notices.txt', { waitUntil: 'domcontentloaded' })
    const start = await world(page)
    const session = (user: string) => page.evaluate((user) => {
      localStorage.setItem('kydon.auth', JSON.stringify({ access_token: 'stub', refresh_token: 'stub', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: user, email: 'pruef@baseline.test', aud: 'authenticated', role: 'authenticated' } }))
      localStorage.setItem('kydon.account.v1', JSON.stringify({ name: 'Prueflauf', email: 'pruef@baseline.test', role: 'athlete', planId: null, createdAt: '2026-01-01T00:00:00.000Z', dpaAcceptedAt: null, dpaVersion: null }))
    }, user)
    await dataAgain(context)
    await serverAs(context, server, TRAINER)
    await noData(context)
    let gestorben = 0
    for (let after = 0; after < 40; after += 3) {
      await page.goto('/third-party-notices.txt', { waitUntil: 'domcontentloaded' })
      await page.evaluate(() => sessionStorage.removeItem('tod'))
      await world(page, start)
      await session(TRAINER)
      await page.evaluate((n) => sessionStorage.setItem('tod', String(n)), after)
      lage.alt = false
      await page.goto('/', { waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(1_500)
      if (await page.evaluate(() => document.documentElement.dataset.tot != null)) gestorben++
      await page.goto('/third-party-notices.txt', { waitUntil: 'domcontentloaded' })
      await page.evaluate(() => sessionStorage.removeItem('tod'))
      lage.alt = true
      await page.goto('/', { waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(1_000)
      lage.alt = false
      await page.goto('/third-party-notices.txt', { waitUntil: 'domcontentloaded' })
      await session(USER)
      await page.goto('/', { waitUntil: 'domcontentloaded' })
      await settled(page)
      await expect.poll(async () => alles(await storeOf(page)), { timeout: 15_000, message: `Abbruch nach ${after}` }).toEqual(VON_A)
    }
    expect(gestorben, 'mehrere Abbrüche lagen im Wechsel').toBeGreaterThan(3)
  })
})
