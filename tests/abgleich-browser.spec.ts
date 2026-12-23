import { expect, test, type Page } from '@playwright/test'
import { stubSession } from './helpers'
import { FakeServer, TRAINER, USER, changeElsewhere, device, filledStore, syncRun, syncState } from './syncServer'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'

/**
 * Abgleich dort, wo sich Browser unterscheiden: App eingefroren, Seite aus dem
 * Zurück-Speicher, zwei Reiter, einzeln geräumte Ablagen, privates Fenster.
 *
 * Eingegeben wird über die Oberfläche. Einfrieren kann der Prüfaufbau nicht; es ist
 * nachgestellt (Uhr steht, Seite verborgen, Leitung danach tot). Playwright-WebKit
 * ist nicht Safari auf dem Gerät. Nachgebauter Server, nur synthetische Daten.
 */
test.beforeEach(() => { test.setTimeout(120_000) })

const STATIC = '/third-party-notices.txt'
const storeOf = (page: Page): Promise<StoredData | null> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') ?? 'null'))
const scores = (d: StoredData | null) => (d?.athletes.flatMap((a) => a.results.map((r) => r.score)) ?? []).sort()
const onServer = (server: FakeServer) => server.documents.filter((d) => d.owner_id === USER && !d.deleted_at).flatMap((d) => (d.document as StoredAthlete).results.map((r) => r.score)).sort()
const writing = (m: string, url: string) => m !== 'GET' && url.includes('athlete_documents')
const online = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('online')))

async function enter(page: Page, metres: number, go = true) {
  if (go) await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await page.getByLabel(/^Distanz/).fill(String(metres))
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await expect.poll(async () => scores(await storeOf(page))).toContain(metres)
}
/** Die Seite gilt als verborgen oder sichtbar, mit dem Ereignis dazu. */
const show = (page: Page, state: 'hidden' | 'visible') =>
  page.evaluate((state) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => state === 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
  }, state)
const currentCopy = (page: Page): Promise<string> =>
  page.evaluate(() => new Promise<string>((ok) => {
    const o = indexedDB.open('kydon')
    o.onerror = () => ok('')
    o.onsuccess = () => {
      if (!o.result.objectStoreNames.contains('snapshots')) { o.result.close(); return ok('') }
      const g = o.result.transaction('snapshots').objectStore('snapshots').get('current')
      g.onsuccess = () => { o.result.close(); ok(JSON.stringify(g.result ?? null)) }
    }
  }))
async function setUp(browser: Parameters<typeof device>[0]) {
  const server = new FakeServer()
  const { page, context } = await device(browser, server, filledStore())
  await syncRun(page)
  await expect.poll(() => onServer(server)).toEqual([3000])
  return { server, page, context }
}

test.describe('App im Hintergrund', () => {
  test('eingefroren mitten im Lauf, die Leitung ist danach tot: von selbst holt sie alles nach, nichts doppelt', async ({ browser }) => {
    const { server, page } = await setUp(browser)
    await page.clock.install()
    await enter(page, 3100)
    const gate = server.hold(writing)
    server.faults.push({ match: writing, status: 'lost' })
    await page.clock.runFor(13_000)
    await gate.reached
    await show(page, 'hidden')
    // Die Anfrage kommt beim Server an, die Antwort trifft auf eine eingefrorene App.
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 1_000))
    gate.release()
    await expect.poll(() => onServer(server)).toEqual([3000, 3100])
    await page.clock.fastForward(20 * 60_000)
    await page.clock.resume()
    await show(page, 'visible')
    await page.clock.runFor(60_000)
    await expect.poll(async () => scores(await storeOf(page))).toEqual([3000, 3100])
    changeElsewhere(server, (a) => ({ results: [...a.results, { ...a.results[0], id: 'r-anderswo', score: 3300, values: { distance_m: 3300 }, createdAt: '2026-12-02T10:00:00.000Z' }] }))
    await online(page)
    await page.clock.runFor(20_000)
    await expect.poll(async () => scores(await storeOf(page)), { timeout: 20_000 }).toEqual([3000, 3100, 3300])
    expect(onServer(server)).toEqual([3000, 3100, 3300])
    expect((await syncState(page)).conflicts).toEqual([])
  })

  test('nach langer Pause wieder vorn: sie gleicht ab, ohne dass jemand etwas tut', async ({ browser }) => {
    const { server, page } = await setUp(browser)
    await page.clock.install()
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.clock.runFor(10_000)
    await expect.poll(async () => (await syncState(page)).lastSyncedAt).not.toBeNull()
    await show(page, 'hidden')
    await page.clock.fastForward(30 * 60_000)
    const before = server.calls.length
    await show(page, 'visible')
    await page.clock.runFor(3_000)
    await expect.poll(() => server.calls.length, { timeout: 15_000 }).toBeGreaterThan(before)
  })

  test('gleich nach der Eingabe verborgen und vom System beendet: sie steht in beiden Ablagen und geht beim nächsten Start hoch', async ({ browser }) => {
    const { server, page, context } = await setUp(browser)
    await enter(page, 3100)
    await show(page, 'hidden')
    await expect.poll(() => currentCopy(page)).toContain('3100')
    // Der Prüfaufbau sät in jedem neuen Fenster den Startbestand: danach steht wieder da, was das Gerät zuletzt hatte.
    const left = await page.evaluate(() => JSON.stringify(localStorage))
    await page.close({ runBeforeUnload: false })
    const next = await context.newPage()
    await next.goto(STATIC)
    await next.evaluate((all) => { localStorage.clear(); for (const [k, v] of Object.entries(JSON.parse(all) as Record<string, string>)) localStorage.setItem(k, v) }, left)
    expect(scores(await storeOf(next))).toEqual([3000, 3100])
    await syncRun(next)
    await expect.poll(() => onServer(server)).toEqual([3000, 3100])
  })
})

test.describe('Zurück-Speicher', () => {
  /** Weg von der App und mit «Zurück» wieder hin. Meldet, ob der Browser die Seite wirklich aufgehoben hatte. */
  async function awayAndBack(page: Page, there: () => Promise<void>) {
    await page.evaluate(() => {
      (window as never as { alt: boolean }).alt = true
      window.addEventListener('pageshow', (e) => sessionStorage.setItem('ausSpeicher', String(e.persisted)))
    })
    await page.goto(STATIC, { waitUntil: 'domcontentloaded' })
    await there()
    await page.goBack({ waitUntil: 'commit' })
    await expect.poll(() => page.evaluate(() => location.pathname).catch(() => '')).not.toBe(STATIC)
    await page.waitForLoadState('domcontentloaded')
    const held = await page.evaluate(() => (window as never as { alt?: boolean }).alt === true)
    test.info().annotations.push({ type: 'aus dem Zurück-Speicher', description: String(held) })
    console.log(`Zurück-Speicher ${test.info().project.name}: ${held}`)
    // Hebt der Prüfbrowser nichts auf, wird das Ereignis nachgestellt: für die App ist nur es zu sehen.
    if (!held) await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
  }

  test('zurück mit Ungesendetem: es geht hoch, einmal', async ({ browser }) => {
    const { server, page } = await setUp(browser)
    await enter(page, 3100)
    await awayAndBack(page, async () => undefined)
    await expect.poll(() => onServer(server), { timeout: 30_000 }).toEqual([3000, 3100])
    expect(scores(await storeOf(page))).toEqual([3000, 3100])
  })

  test('inzwischen hat sich ein anderes Konto angemeldet: die alte Seite zeigt nichts Bedienbares und sendet nichts darunter', async ({ browser }) => {
    const { server, page, context } = await setUp(browser)
    server.pools = { [USER]: USER, [TRAINER]: TRAINER }
    await enter(page, 3100)
    await awayAndBack(page, async () => {
      await page.evaluate((s) => localStorage.setItem('kydon.auth', s), JSON.stringify(stubSession(undefined, TRAINER)))
      await context.unroute('**/*.supabase.co/**')
      await server.attach(context, TRAINER)
    })
    await expect(page.getByTestId('window-cover').or(page.getByTestId('foreign-store')).first()).toBeVisible({ timeout: 15_000 })
    await page.waitForTimeout(6_000)
    expect(server.series.filter((r) => r.owner_id === TRAINER)).toEqual([])
    expect(server.documents.filter((r) => r.owner_id === TRAINER)).toEqual([])
    expect(scores(await storeOf(page))).toEqual([3000, 3100])
  })
})

test.describe('Zwei Reiter', () => {
  async function second(page: Page) {
    const [two] = await Promise.all([page.context().waitForEvent('page'), page.evaluate(() => void window.open('/tests/cooper_12min'))])
    await two.waitForLoadState('domcontentloaded')
    return two
  }

  test('in beiden eingegeben: beide Reiter und der Server haben beides, je einmal', async ({ browser }) => {
    const { server, page } = await setUp(browser)
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    const two = await second(page)
    await enter(page, 3100, false)
    await enter(two, 3200, false)
    await enter(page, 3300)
    await online(page)
    await online(two)
    await expect.poll(() => onServer(server), { timeout: 40_000 }).toEqual([3000, 3100, 3200, 3300])
    expect(scores(await storeOf(two))).toEqual([3000, 3100, 3200, 3300])
    expect((await syncState(page)).conflicts).toEqual([])
  })

  test('der abgleichende Reiter wird mitten im Lauf geschlossen: der andere macht weiter', async ({ browser }) => {
    const { server, page } = await setUp(browser)
    const two = await second(page)
    await enter(two, 3100, false)
    const gate = server.hold(writing)
    await online(two)
    await gate.reached
    await two.close()
    gate.release()
    await online(page)
    await expect.poll(() => onServer(server), { timeout: 40_000 }).toEqual([3000, 3100])
    const before = (await syncState(page)).lastSyncedAt
    await online(page)
    await expect.poll(async () => (await syncState(page)).lastSyncedAt, { timeout: 40_000 }).not.toBe(before)
    expect(onServer(server)).toEqual([3000, 3100])
  })
})

test.describe('Der Browser räumt nur eine Ablage', () => {
  test('nur IndexedDB: der Bestand bleibt, Ungesendetes geht hoch, die Zweitschrift entsteht neu', async ({ browser }) => {
    const { server, page } = await setUp(browser)
    await enter(page, 3100)
    await page.goto(STATIC, { waitUntil: 'domcontentloaded' })
    expect(await page.evaluate(() => new Promise((ok) => { const r = indexedDB.deleteDatabase('kydon'); r.onsuccess = () => ok('weg'); r.onerror = () => ok('Fehler') }))).toBe('weg')
    await syncRun(page)
    await expect.poll(() => onServer(server)).toEqual([3000, 3100])
    expect(scores(await storeOf(page))).toEqual([3000, 3100])
    await enter(page, 3200)
    await expect.poll(() => currentCopy(page)).toContain('3200')
  })

  for (const [wer, user] of [['dasselbe Konto', USER], ['ein anderes Konto', TRAINER]] as const)
    test(`nur localStorage, mit Ungesendetem, danach meldet sich ${wer} an`, async ({ browser }) => {
      const { server, page, context } = await setUp(browser)
      server.pools = { [USER]: USER, [TRAINER]: TRAINER }
      await enter(page, 3100)
      await expect.poll(() => currentCopy(page)).toContain('3100')
      await page.goto(STATIC, { waitUntil: 'domcontentloaded' })
      const copy = await currentCopy(page)
      expect(copy).toContain('3100')
      await page.evaluate(() => localStorage.clear())
      await context.unroute('**/*.supabase.co/**')
      await server.attach(context, user)
      await page.goto('/', { waitUntil: 'domcontentloaded' })
      await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 15_000 })
      expect(await page.locator('body').innerText()).not.toContain('3100')
      await page.getByLabel('E-Mail').fill('pruef@baseline.test')
      await page.getByLabel('Passwort').fill('einLangesPasswort')
      await page.getByRole('button', { name: 'Anmelden' }).click()
      await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.account.v1') != null), { timeout: 20_000 }).toBe(true)
      // Mit dem Gerätespeicher ging auch die Wahl zwischen Beispiel und eigenem Bestand.
      await page.getByRole('button', { name: /Eigenen Bestand anlegen/ }).click()
      if (user === USER) {
        await expect.poll(() => onServer(server), { timeout: 40_000 }).toEqual([3000, 3100])
        await expect.poll(async () => scores(await storeOf(page)), { timeout: 20_000 }).toEqual([3000, 3100])
      } else {
        await page.waitForTimeout(8_000)
        // Zurückgeholt vor der Anmeldung: der Bestand bleibt der des früheren Kontos, ansehbar, gesperrt und nie abgeglichen.
        await expect(page.getByTestId('foreign-store').first()).toBeVisible()
        expect(scores(await storeOf(page))).toEqual([3000, 3100])
        expect(onServer(server)).toEqual([3000])
        expect(server.documents.filter((d) => d.owner_id === TRAINER)).toEqual([])
        expect(server.series.filter((r) => r.owner_id === TRAINER)).toEqual([])
      }
      expect(server.series.filter((r) => r.owner_id === USER && r.deleted_at)).toEqual([])
      expect(server.documents.filter((d) => d.owner_id === USER && d.deleted_at)).toEqual([])
    })
})

test.describe('Privates Fenster', () => {
  for (const [wie, stub] of [
    ['IndexedDB fehlt', () => Object.defineProperty(window, 'indexedDB', { configurable: true, value: undefined })],
    ['IndexedDB lässt sich nicht öffnen', () => { IDBFactory.prototype.open = function () { throw new DOMException('privat', 'InvalidStateError') } }],
    ['IndexedDB nimmt keine Schlüssel', () => { const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (v: unknown, k?: IDBValidKey) { if (this.name === 'healthKeys') throw new DOMException('privat', 'DataCloneError'); return put.call(this, v, k) } }],
  ] as const)
    test(`${wie}: eingeben, abgleichen, abmelden mit Leeren`, async ({ browser }) => {
      const server = new FakeServer()
      const { page, context } = await device(browser, server, filledStore())
      await context.addInitScript(stub)
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      await syncRun(page)
      await enter(page, 3100)
      await online(page)
      await expect.poll(() => onServer(server), { timeout: 40_000 }).toEqual([3000, 3100])
      await page.goto('/profil', { waitUntil: 'domcontentloaded' })
      // Das Räumen leert auch den Sitzungsspeicher; ohne die Marke säte der Prüfaufbau den Startbestand neu.
      await page.evaluate(() => { const clear = Storage.prototype.clear; Storage.prototype.clear = function () { clear.call(this); sessionStorage.setItem('geraet', '1') } })
      await page.getByTestId('sign-out-wipe').click()
      await page.getByTestId('sign-out-wipe-confirm').click()
      await expect(page.getByLabel('E-Mail')).toBeVisible({ timeout: 20_000 })
      const left = await page.evaluate(() => JSON.stringify(localStorage))
      expect(left).not.toContain('3100')
      expect(left).not.toContain('Einheit')
      expect(onServer(server)).toEqual([3000, 3100])
      expect(errors).toEqual([])
    })
})
