import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { buildDemoData } from '../src/data/demoSeed'
import type { StoredData } from '../src/lib/store/localStore'
import { CURRENT_SCHEMA_VERSION, emptyData } from '../src/lib/store/schema'
import { FakeServer, TRAINER, USER, blankStore, device, filledStore, ids, leaveAccount, settled, syncRun, versperren, withResult, workout } from './syncServer'

/**
 * Ein Bestand, der kein Konto nennt (`src/lib/store/unowned.ts`): Die bis
 * Dezember 2026 ausgelieferte Fassung vermerkte keinen Besitzer. Wer sich dort
 * abgemeldet hatte, dessen Bestand bekam das nächste Konto. Jetzt fragt die App,
 * und bis zur Antwort zeigt und sendet sie nichts.
 *
 * Gegen den nachgestellten Server und mit synthetischen Daten. Der Wechsel aus
 * der wirklich ausgelieferten Fassung steht in `kontobindung.spec.ts`.
 */
test.beforeEach(() => { test.setTimeout(180_000) })

const OF_A = /Ada|MARKE-A|"r77"/
const frage = (page: Page) => page.getByTestId('owner-question')
const storeOf = (page: Page): Promise<StoredData | null> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') ?? 'null'))
const setKeys = (page: Page, keys: Record<string, string>) => page.evaluate((k) => { for (const [key, value] of Object.entries(k)) localStorage.setItem(key, value) }, keys)
const rowsOf = (server: FakeServer, owner: string) => JSON.stringify([...server.documents, ...server.series].filter((r) => r.owner_id === owner))
const slots = (page: Page): Promise<Record<string, string>> =>
  page.evaluate(() => new Promise<Record<string, string>>((resolve) => {
    const open = indexedDB.open('kydon')
    open.onsuccess = () => {
      const tx = open.result.transaction('snapshots')
      const keys = tx.objectStore('snapshots').getAllKeys(), values = tx.objectStore('snapshots').getAll()
      tx.oncomplete = () => { open.result.close(); resolve(Object.fromEntries(keys.result.map((k, i) => [String(k), JSON.stringify(values.result[i])]))) }
    }
  }))
const beiseite = async (page: Page) => Object.keys(await slots(page)).filter((k) => k.startsWith('parked:'))

function storeOfA(): StoredData {
  const store = filledStore()
  Object.assign(store.athletes[0], withResult(store.athletes[0], 'r77'), { name: 'Ada', notes: 'MARKE-A' })
  return store
}
function storeOfB(): StoredData {
  const store = blankStore()
  Object.assign(store.athletes[0], { id: 'athlete-b', name: 'Tomke', workouts: [workout('t1', 'Eigene Einheit')] })
  store.activeAthleteId = 'athlete-b'
  return store
}

/** Ein Gerät, auf dem sich in der ausgelieferten Fassung jemand abgemeldet hat: Bestand da, kein Konto, kein Besitzer. */
async function abgemeldet(browser: Browser, store: StoredData = storeOfA()) {
  const server = new FakeServer()
  server.pools = { [USER]: USER, [TRAINER]: TRAINER }
  const { page, context } = await device(browser, server, store)
  await context.addInitScript(() => {
    if (sessionStorage.getItem('abgemeldet')) return
    sessionStorage.setItem('abgemeldet', '1')
    localStorage.removeItem('kydon.auth')
    localStorage.removeItem('kydon.account.v1')
  })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  return { server, page, context }
}
async function anmelden(page: Page, context: BrowserContext, server: FakeServer, user: string) {
  await context.unroute('**/*.supabase.co/**')
  await server.attach(context, user)
  await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 15_000 })
  await page.getByLabel('E-Mail').fill('pruef@baseline.test')
  await page.getByLabel('Passwort').fill('einLangesPasswort')
  await page.getByRole('button', { name: 'Anmelden' }).click()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.auth') != null), { timeout: 20_000 }).toBe(true)
}
async function gefragt(page: Page) {
  await expect(frage(page)).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(500)
  expect(await page.locator('body').innerText()).not.toMatch(OF_A)
}
async function sagen(page: Page, was: 'yes' | 'no') {
  await page.getByTestId(`owner-${was}`).click()
  await expect(frage(page)).toHaveCount(0, { timeout: 20_000 })
  await settled(page)
}
async function eigenerBestand(page: Page) {
  await setKeys(page, { 'kydon.data.v1': JSON.stringify(storeOfB()), 'kydon.mode': 'own' })
  await syncRun(page)
}

test('B wird gefragt und sagt «Nein»: nichts davon ist zu sehen oder geht hinaus; A sagt später «Ja» und hat alles', async ({ browser }) => {
  const { server, page, context } = await abgemeldet(browser)
  await anmelden(page, context, server, TRAINER)
  await gefragt(page)
  // Keine Antwort ist kein Ja, auch nicht nach einem Neuladen und mit Zeit für einen Abgleich.
  await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
  await gefragt(page)
  await page.waitForTimeout(4_000)
  expect(server.documents).toEqual([])
  expect(server.series).toEqual([])
  await sagen(page, 'no')
  expect(JSON.stringify(await page.evaluate(() => ({ ...localStorage })))).not.toMatch(OF_A)
  expect(await beiseite(page)).toHaveLength(1)
  // Dasselbe Konto wird nicht bei jedem Start wieder gefragt.
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await settled(page)
  await expect(frage(page)).toHaveCount(0)
  await eigenerBestand(page)
  for (const path of ['/', '/verlauf', '/profil']) {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(1_000)
    expect.soft(await page.locator('body').innerText(), path).not.toMatch(OF_A)
  }
  expect(rowsOf(server, TRAINER)).toContain('Eigene Einheit')
  expect(rowsOf(server, TRAINER)).not.toMatch(OF_A)

  await leaveAccount(page)
  await anmelden(page, context, server, USER)
  await gefragt(page)
  await sagen(page, 'yes')
  await expect.poll(async () => ids((await storeOf(page))?.athletes[0].results ?? []), { timeout: 20_000 }).toEqual(['r1', 'r77'])
  await syncRun(page)
  expect(rowsOf(server, USER)).toMatch(/Ada/)
  expect(rowsOf(server, USER)).not.toContain('Tomke')
  expect(await beiseite(page)).toEqual([`parked:${TRAINER}`])
  // Und B hat danach seinen eigenen, ohne Frage.
  await leaveAccount(page)
  await anmelden(page, context, server, TRAINER)
  await settled(page)
  await expect(frage(page)).toHaveCount(0)
  expect((await storeOf(page))!.athletes.map((a) => a.name)).toEqual(['Tomke'])
})

test('A sagt gleich «Ja»: der Bestand ist da und gehört ab jetzt diesem Konto', async ({ browser }) => {
  const { server, page, context } = await abgemeldet(browser)
  await anmelden(page, context, server, USER)
  await gefragt(page)
  await sagen(page, 'yes')
  await syncRun(page)
  expect(await page.evaluate(() => localStorage.getItem('kydon.sync.user'))).toBe(USER)
  expect(rowsOf(server, USER)).toMatch(/Ada/)
  await leaveAccount(page)
  await anmelden(page, context, server, TRAINER)
  await settled(page)
  await expect(frage(page)).toHaveCount(0)
  expect(JSON.stringify(await storeOf(page))).not.toMatch(OF_A)
})

test('«Nein» war falsch: nach dem Ab- und Anmelden wird wieder gefragt, und «Ja» holt alles', async ({ browser }) => {
  const { server, page, context } = await abgemeldet(browser)
  await anmelden(page, context, server, USER)
  await gefragt(page)
  await sagen(page, 'no')
  // Im Einstieg gibt es keinen Knopf «Abmelden»: hier endet die Sitzung von aussen.
  await page.evaluate(() => { localStorage.removeItem('kydon.auth'); localStorage.removeItem('kydon.account.v1') })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await anmelden(page, context, server, USER)
  await gefragt(page)
  await sagen(page, 'yes')
  await expect.poll(async () => ids((await storeOf(page))?.athletes[0].results ?? []), { timeout: 20_000 }).toEqual(['r1', 'r77'])
  expect(await beiseite(page)).toEqual([])
})

test('abmelden statt antworten: es bleibt alles, wie es war, und der Nächste wird gefragt', async ({ browser }) => {
  const { server, page, context } = await abgemeldet(browser)
  await anmelden(page, context, server, TRAINER)
  await gefragt(page)
  const vorher = await page.evaluate(() => localStorage.getItem('kydon.data.v1'))
  await page.getByTestId('owner-sign-out').click()
  await expect(page.getByLabel('E-Mail')).toBeVisible({ timeout: 20_000 })
  expect(await page.evaluate(() => localStorage.getItem('kydon.data.v1'))).toBe(vorher)
  await anmelden(page, context, server, USER)
  await gefragt(page)
})

test('A hat hier schon einen eigenen Bestand: «Ja» ersetzt ihn nicht, der andere kommt als Sicherung dazu', async ({ browser }) => {
  const { server, page, context } = await abgemeldet(browser)
  await anmelden(page, context, server, TRAINER)
  await gefragt(page)
  await sagen(page, 'no')
  await eigenerBestand(page)
  await leaveAccount(page)
  await anmelden(page, context, server, TRAINER)
  await gefragt(page)
  await sagen(page, 'yes')
  expect((await storeOf(page))!.athletes.map((a) => a.name)).toEqual(['Tomke'])
  const alle = await slots(page)
  expect(Object.keys(alle).filter((k) => k.startsWith('parked:'))).toEqual([])
  expect(Object.entries(alle).filter(([k, v]) => k.startsWith('unsent:') && /"r77"/.test(v))).toHaveLength(1)
  await syncRun(page)
  expect(rowsOf(server, TRAINER)).not.toMatch(OF_A)
})

test('zwei Bestände ohne Konto nacheinander: keiner ersetzt den anderen', async ({ browser }) => {
  const { server, page, context } = await abgemeldet(browser)
  await anmelden(page, context, server, TRAINER)
  await gefragt(page)
  await sagen(page, 'no')
  await page.evaluate((store) => {
    for (const k of ['kydon.auth', 'kydon.account.v1', 'kydon.sync.user']) localStorage.removeItem(k)
    localStorage.setItem('kydon.data.v1', store)
  }, JSON.stringify(storeOfB()))
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await anmelden(page, context, server, TRAINER)
  await gefragt(page)
  await page.getByTestId('owner-no').click()
  await expect.poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.unowned.v1') ?? '{}').ids?.length)).toBe(1)
  await gefragt(page)
  await sagen(page, 'no')
  const alle = await slots(page)
  expect(Object.entries(alle).filter(([k]) => k.startsWith('parked:')).map(([, v]) => (/Tomke/.test(v) ? 'Tomke' : 'Ada')).sort()).toEqual(['Ada', 'Tomke'])
})

for (const antwort of ['yes', 'no'] as const)
  test(`nur die Zweitschrift ist übrig und nennt kein Konto: gefragt wird auch dann («${antwort === 'yes' ? 'Ja' : 'Nein'}»)`, async ({ browser }) => {
    const { server, page, context } = await abgemeldet(browser, emptyData())
    await page.goto('/third-party-notices.txt', { waitUntil: 'domcontentloaded' })
    await page.evaluate(async (data) => {
      for (const k of Object.keys(localStorage)) if (!['kydon.locale', 'kydon.theme', 'kydon.intro', 'kydon.whatsnew.seen', 'kydon.analytics.consent.v1'].includes(k)) localStorage.removeItem(k)
      const db = await new Promise<IDBDatabase>((r) => {
        const o = indexedDB.open('kydon', 2)
        o.onupgradeneeded = () => { for (const n of ['snapshots', 'healthKeys']) if (!o.result.objectStoreNames.contains(n)) o.result.createObjectStore(n) }
        o.onsuccess = () => r(o.result)
      })
      const tx = db.transaction('snapshots', 'readwrite')
      tx.objectStore('snapshots').put({ savedAt: '2026-12-20T10:00:00.000Z', data }, 'current')
      await new Promise<void>((r) => { tx.oncomplete = () => r() })
      db.close()
    }, storeOfA() as unknown)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await anmelden(page, context, server, USER)
    await gefragt(page)
    await sagen(page, antwort)
    if (antwort === 'no') {
      const alle = await slots(page)
      expect(Object.entries(alle).filter(([, v]) => OF_A.test(v)).map(([k]) => k.slice(0, 7))).toEqual(['parked:'])
      return
    }
    await page.getByRole('button', { name: 'Eigenen Bestand anlegen' }).click()
    await expect.poll(async () => ids((await storeOf(page))?.athletes[0].results ?? []), { timeout: 20_000 }).toEqual(['r1', 'r77'])
    expect(await page.evaluate(() => localStorage.getItem('kydon.sync.user'))).toBe(USER)
  })

test('lässt sich nichts beiseitelegen, bleibt der Bestand nach «Nein» trotzdem zu', async ({ browser }) => {
  const { server, page, context } = await abgemeldet(browser)
  await versperren(page)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await anmelden(page, context, server, TRAINER)
  await gefragt(page)
  await sagen(page, 'no')
  await expect(page.getByTestId('foreign-store')).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(4_000)
  expect(await page.locator('body').innerText()).not.toMatch(OF_A)
  expect(rowsOf(server, TRAINER)).not.toMatch(OF_A)
  expect(ids((await storeOf(page))!.athletes[0].results), 'unverändert').toEqual(['r1', 'r77'])
})

test('auf dem Gerät ist kein Platz mehr für den Vermerk: gefragt wird trotzdem', async ({ browser }) => {
  const { server, page, context } = await abgemeldet(browser)
  await page.evaluate(() => {
    for (const k of ['kydon.sync.user', 'kydon.reserve']) localStorage.removeItem(k)
    // Bis zum letzten Zeichen füllen.
    let n = 0
    for (let size = 1 << 20; size >= 1; size = Math.floor(size / 2)) for (;;) {
      try { localStorage.setItem(`fremd.${n}`, 'x'.repeat(size)); n++ } catch { break }
    }
  })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  expect(await page.evaluate(() => localStorage.getItem('kydon.sync.user')), 'Ausgangslage: er passt nicht').toBeNull()
  await context.unroute('**/*.supabase.co/**')
  await server.attach(context, TRAINER)
  await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 15_000 })
  await page.getByLabel('E-Mail').fill('pruef@baseline.test')
  await page.getByLabel('Passwort').fill('einLangesPasswort')
  await page.getByRole('button', { name: 'Anmelden' }).click()
  await page.waitForTimeout(5_000)
  // Lässt sich nicht einmal die Anmeldung ablegen, bleibt das Tor zu; sonst steht die Frage.
  await expect(frage(page).or(page.getByLabel('E-Mail'))).toBeVisible()
  expect(await page.locator('body').innerText()).not.toMatch(OF_A)
  expect(rowsOf(server, TRAINER)).not.toMatch(OF_A)
})

test('ein leerer Bestand ist keine Frage wert', async ({ browser }) => {
  const { server, page, context } = await abgemeldet(browser, emptyData())
  await anmelden(page, context, server, USER)
  await settled(page)
  await page.waitForTimeout(1_500)
  await expect(frage(page)).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('kydon.sync.user') ?? '')).not.toMatch(/^f{8}-/)
})

test('reine Beispieldaten sind keine Frage wert', async ({ browser }) => {
  const { server, page, context } = await abgemeldet(browser, buildDemoData())
  await anmelden(page, context, server, TRAINER)
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.sync.user')), { timeout: 20_000 }).toBe(TRAINER)
  await expect(frage(page)).toHaveCount(0)
})

test('ohne Netz abgemeldet, die alte Sitzung liegt noch: gefragt wird auch A selbst, und «Ja» lässt alles da', async ({ browser }) => {
  const server = new FakeServer()
  server.pools = { [USER]: USER }
  const { page, context } = await device(browser, server, storeOfA())
  await context.addInitScript(() => {
    if (sessionStorage.getItem('abgemeldet')) return
    sessionStorage.setItem('abgemeldet', '1')
    localStorage.removeItem('kydon.account.v1')
  })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await anmelden(page, context, server, USER)
  await gefragt(page)
  await sagen(page, 'yes')
  await settled(page)
  expect(await page.evaluate(() => localStorage.getItem('kydon.sync.user'))).toBe(USER)
  expect(JSON.stringify(await storeOf(page))).toContain('MARKE-A')
})

test('IndexedDB antwortet nie: keine leere Seite, sondern der Hinweis, und der Bestand bleibt zu', async ({ browser }) => {
  const { server, page, context } = await abgemeldet(browser)
  await context.addInitScript(() => { IDBFactory.prototype.open = () => ({}) as IDBOpenDBRequest })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await anmelden(page, context, server, TRAINER)
  await expect(page.getByText('liess sich nicht beiseitelegen')).toBeVisible({ timeout: 30_000 })
  await page.waitForTimeout(3_000)
  expect(await page.locator('body').innerText()).not.toMatch(OF_A)
  expect(JSON.stringify(await storeOf(page))).toContain('MARKE-A')
  expect(rowsOf(server, TRAINER)).toBe('[]')
})

test('wer über die Aktualisierung hinweg angemeldet bleibt, wird nicht gefragt', async ({ browser }) => {
  const server = new FakeServer()
  server.pools = { [USER]: USER }
  const { page } = await device(browser, server, storeOfA())
  await syncRun(page)
  await expect(frage(page)).toHaveCount(0)
  expect(rowsOf(server, USER)).toMatch(/Ada/)
})

test('nach einem Platzwechsel gehört die eigene Zweitschrift noch zum Bestand: was eine ältere Fassung überschrieb, kommt zurück', async ({ browser }) => {
  const server = new FakeServer()
  server.pools = { [USER]: USER, [TRAINER]: TRAINER }
  const { page, context } = await device(browser, server, storeOfA())
  await syncRun(page)
  await expect.poll(async () => (await slots(page))[`current:${CURRENT_SCHEMA_VERSION}`] ?? '', { timeout: 15_000 }).toContain('"r77"')
  await leaveAccount(page)
  // Zuletzt speicherte hier noch ein Fenster der älteren Fassung, das «r77» nicht kennt.
  await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    store.version = 42
    store.athletes[0].results = store.athletes[0].results.filter((r: { id: string }) => r.id !== 'r77')
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
  await anmelden(page, context, server, TRAINER)
  await settled(page)
  await leaveOrDrop(page)
  await anmelden(page, context, server, USER)
  await settled(page)
  await expect.poll(async () => ids((await storeOf(page))?.athletes[0].results ?? []), { timeout: 20_000 }).toEqual(['r1', 'r77'])
})
/** Der Einstieg hat keinen Knopf «Abmelden». */
async function leaveOrDrop(page: Page) {
  await page.evaluate(() => { localStorage.removeItem('kydon.auth'); localStorage.removeItem('kydon.account.v1') })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
}
