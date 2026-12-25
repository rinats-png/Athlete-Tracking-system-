import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { CURRENT_SCHEMA_VERSION, emptyData } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'
import { DELETIONS_KEEP, markDeletions, packMarks, type DeletionMark } from '../src/domain/syncRecords'
import { stubSession } from './helpers'
import { AT, FakeServer, TRAINER, USER, athlete, blankStore, changeElsewhere, changeHere, device, doc, filledStore, freimachen, ids, leaveAnyway, seriesRow, syncRun, syncState, versperren, withResult, workout, settled } from './syncServer'

/**
 * Wem der Bestand auf dem Gerät gehört, was schon gemeinsam war und was noch
 * gelöscht werden muss — auf jedem Weg, auf dem das verloren gehen könnte,
 * während die Daten liegen bleiben: abmelden, Kontowechsel, geräumter
 * Speicher, «alles löschen» und Geräteräumen mitten in einem Lauf, ein
 * gescheiterter Beitritt, übervolle Löschmarken.
 *
 * Gegen den gefälschten Server aus `syncServer.ts`: belegt die Entscheidungen
 * der App, nicht das Verhalten der echten Datenbank. Nur synthetische Daten.
 */

test.beforeEach(() => { test.setTimeout(150_000) })

const now = () => new Date().toISOString()
const storeOf = (page: Page): Promise<StoredData> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') ?? 'null'))
const rowsOf = (server: FakeServer, owner: string) => [...server.documents, ...server.series].filter((r) => r.owner_id === owner)
const live = (server: FakeServer) => server.live('workout').map((r) => String(r.entry_id)).sort()
const ownPools = () => ({ [USER]: USER, [TRAINER]: TRAINER })
const setKeys = (page: Page, keys: Record<string, string>) => page.evaluate((k) => { for (const [key, value] of Object.entries(k)) localStorage.setItem(key, value) }, keys)
const mark = (area: DeletionMark['area'], id: string, at = now()): DeletionMark => ({ area, id, at, n: 1, gone: true })
const height = (a: StoredAthlete) => a.profile.heightCm

/** Der eigene Athlet und eine Klientin. */
function twoAthletes(): StoredData {
  const store = filledStore()
  store.role = 'coach'
  store.athletes[0].name = 'Ada'
  store.athletes.push({ ...filledStore().athletes[0], id: 'b2', name: 'Bea', isSelf: false, workouts: [workout('b-w1', 'Beas Einheit')], results: [] })
  return store
}

/** Nur eingerichtet, nichts gemessen: Körpergrösse und ein Gewicht. */
function profileOnly(): StoredData {
  const store = blankStore()
  const a = store.athletes[0]
  a.createdAt = AT
  a.profile.heightCm = 180
  a.biometrics = [{ id: 'm1', measuredOn: '2026-12-01', bodyWeightKg: 80, bodyFatPercent: null, restingHr: null, createdAt: AT }]
  return store
}

/** Laden und einen ganzen Lauf abwarten, auch wenn schon ein Zeitpunkt dasteht. */
async function settle(page: Page, path = '/') {
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  const before = (await syncState(page)).lastSyncedAt
  // Ein Bestandswechsel leert den Zeitpunkt zwischendurch: das ist noch kein fertiger Lauf.
  await expect.poll(async () => { const at = (await syncState(page)).lastSyncedAt; return at != null && at !== before }, { timeout: 45_000 }).toBe(true)
}

async function signOut(page: Page) {
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Abmelden', exact: true }).click()
  await leaveAnyway(page)
}

/** Anmelden; wer es ist, sagt der Server am Kontext. */
async function signIn(page: Page) {
  await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 15_000 })
  await page.getByLabel('E-Mail').fill('pruef@baseline.test')
  await page.getByLabel('Passwort').fill('einLangesPasswort')
  await page.getByRole('button', { name: 'Anmelden' }).click()
  // Erst mit der Kontoangabe ist die Anmeldung fertig; ein Seitenwechsel davor führt zurück zur Anmeldung.
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.auth') != null && localStorage.getItem('kydon.account.v1') != null), { timeout: 20_000 }).toBe(true)
  await settled(page)
  await page.waitForTimeout(500)
}

/** Ab jetzt antwortet der Server diesem Gerät als `user`. */
async function serverAs(context: BrowserContext, server: FakeServer, user: string) {
  await context.unroute('**/*.supabase.co/**')
  await server.attach(context, user)
}

/** Was in IndexedDB unter `key` liegt. */
const snapshot = (page: Page, key: string): Promise<unknown> =>
  page.evaluate(async (key) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('kydon')
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    const value = await new Promise((resolve) => {
      if (!db.objectStoreNames.contains('snapshots')) return resolve(null)
      const get = db.transaction('snapshots').objectStore('snapshots').get(key)
      get.onsuccess = () => resolve(get.result ?? null)
      get.onerror = () => resolve(null)
    })
    db.close()
    return value
  }, key)

const unsentCopies = async (page: Page): Promise<StoredData[]> => {
  const list = JSON.parse((await page.evaluate(() => localStorage.getItem('kydon.unsent.v1'))) ?? '[]') as { at: string }[]
  return Promise.all(list.map((c) => snapshot(page, `unsent:${c.at}`) as Promise<StoredData>))
}

/** Der Browser räumt den Gerätespeicher, IndexedDB bleibt; angemeldet ist wieder dasselbe Konto. */
async function evict(page: Page) {
  // Eine Datei ohne App darin: eine laufende schriebe ihren Stand gleich wieder zurück.
  await page.goto('/third-party-notices.txt', { waitUntil: 'domcontentloaded' })
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!['kydon.locale', 'kydon.theme', 'kydon.intro', 'kydon.whatsnew.seen', 'kydon.mode', 'kydon.analytics.consent.v1', 'kydon.account.v1', 'kydon.auth'].includes(key)) localStorage.removeItem(key)
    }
  })
}

interface BackupShape { savedAt: string; data: StoredData; ownership?: { user: string | null; pool: string | null; lastSyncedAt: string | null } }

/** Die laufende Zweitschrift lesen oder — mit `record` — ersetzen. */
const backup = (page: Page, record: BackupShape | null, schluessel = `current:${CURRENT_SCHEMA_VERSION}`): Promise<BackupShape | null> =>
  page.evaluate(([record, schluessel]) => new Promise<BackupShape | null>((resolve, reject) => {
    const open = indexedDB.open('kydon', 2)
    open.onupgradeneeded = () => { for (const n of ['snapshots', 'healthKeys']) if (!open.result.objectStoreNames.contains(n)) open.result.createObjectStore(n) }
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const tx = open.result.transaction('snapshots', 'readwrite')
      const store = tx.objectStore('snapshots')
      if (record) store.put(record, schluessel)
      const value = store.get(schluessel)
      tx.oncomplete = () => { open.result.close(); resolve((value.result as BackupShape | undefined) ?? null) }
    }
  }), [record, schluessel] as const)
const putBackup = (page: Page, record: BackupShape) => backup(page, record)
const readBackup = (page: Page) => backup(page, null)

async function clearAll(page: Page) {
  await page.getByRole('button', { name: 'Alle Daten löschen', exact: true }).click()
  await page.getByRole('button', { name: 'Ja, löschen' }).click()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.data.v1'))).toBeNull()
}

async function deleteLastAthlete(page: Page) {
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Athlet löschen' }).last().click()
  await page.getByRole('button', { name: 'Endgültig löschen', exact: true }).click()
  await expect.poll(async () => (await storeOf(page)).athletes.map((x) => x.id)).toEqual(['athlete-1'])
}

/** Inhaber (`USER`) mit zwei Athleten, Trainer im selben Bestand. */
async function team(browser: Browser) {
  const server = new FakeServer()
  server.pools = { [USER]: USER, [TRAINER]: USER }
  const owner = (await device(browser, server, twoAthletes())).page
  await syncRun(owner)
  const { page: trainer } = await device(browser, server, blankStore(), {}, TRAINER)
  await syncRun(trainer)
  expect((await storeOf(trainer)).athletes.map((a) => a.name)).toEqual(['Ada', 'Bea'])
  return { server, owner, trainer }
}

// =============================================================================

test.describe('Ungesendetes beim Abmelden bleibt seinem Bestand zugeordnet', () => {
  test('weiter im Team: die Messung geht nach dem Anmelden ins Team, nicht ins eigene Konto', async ({ browser }) => {
    const { server, owner, trainer } = await team(browser)
    await changeHere(trainer, (a) => withResult(a, 'r2'))
    await signOut(trainer)
    expect(ids(doc(server).results), 'noch nicht oben').toEqual(['r1'])
    await signIn(trainer)
    await settle(trainer)
    expect(rowsOf(server, TRAINER)).toEqual([])
    expect(ids(doc(server).results)).toEqual(['r1', 'r2'])
    await settle(owner)
    expect(ids((await athlete(owner)).results)).toEqual(['r1', 'r2'])
    expect(await unsentCopies(trainer)).toEqual([])
  })

  test('inzwischen entfernt: sie liegt in der Sicherung, und die App sagt es', async ({ browser }) => {
    const { server, trainer } = await team(browser)
    await changeHere(trainer, (a) => withResult(a, 'r2'))
    await signOut(trainer)
    server.pools[TRAINER] = TRAINER
    const before = JSON.stringify(rowsOf(server, USER))
    await signIn(trainer)
    await settle(trainer)
    expect(rowsOf(server, TRAINER)).toEqual([])
    expect(JSON.stringify(rowsOf(server, USER)), 'das Team bleibt unberührt').toBe(before)
    expect((await unsentCopies(trainer)).map((c) => c.athletes.map((a) => [a.name, ids(a.results), a.workouts.length]))).toEqual([[['Ada', ['r2'], 0]]])
    expect(JSON.stringify(await storeOf(trainer)), 'der Teambestand hat das Gerät verlassen').not.toContain('Bea')
    await setKeys(trainer, { 'kydon.data.v1': JSON.stringify(blankStore()) })
    await trainer.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(trainer.getByTestId('sync-attention')).toHaveAttribute('data-kind', 'unsent', { timeout: 20_000 })
    await trainer.goto('/profil', { waitUntil: 'domcontentloaded' })
    await expect(trainer.getByTestId('sync-unsent')).toHaveAttribute('data-count', '1')
  })

  test('abgelaufene Anmeldung statt abgemeldet, dann entfernt: ebenso', async ({ browser }) => {
    const { server, trainer } = await team(browser)
    await changeHere(trainer, (a) => withResult(a, 'r2'))
    for (let i = 0; i < 20; i++) server.faults.push({ match: (_m, url) => url.includes('/auth/v1/user'), status: 401 })
    await trainer.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(trainer.getByTestId('sync-attention')).toHaveAttribute('data-kind', 'signedOut', { timeout: 20_000 })
    await trainer.getByRole('button', { name: 'Neu anmelden' }).click()
    await trainer.getByRole('tab', { name: 'Anmelden' }).click()
    server.faults = []
    server.pools[TRAINER] = TRAINER
    await signIn(trainer)
    await settle(trainer)
    expect(rowsOf(server, TRAINER)).toEqual([])
    expect((await unsentCopies(trainer)).map((c) => ids(c.athletes[0].results))).toEqual([['r2']])
  })

  test('eine Änderung nur am Profil übersteht Ab- und Anmelden', async ({ browser }) => {
    const server = new FakeServer()
    const { page } = await device(browser, server, profileOnly())
    await syncRun(page)
    await changeHere(page, (a) => ({ profile: { ...a.profile, heightCm: 190, sport: 'Judo' } }))
    await signOut(page)
    await signIn(page)
    await settle(page)
    expect([height(await athlete(page)), height(doc(server)), doc(server).profile.sport]).toEqual([190, 190, 'Judo'])
    expect((await syncState(page)).conflicts).toEqual([])
  })

  test('auf einem Gerät, das eine ältere Fassung abgemeldet hat, ist die Herkunft unbekannt: nichts geht ins eigene Konto, alles bleibt als Sicherung', async ({ browser }) => {
    const server = new FakeServer()
    server.pools = { [USER]: USER, [TRAINER]: USER }
    await syncRun((await device(browser, server, twoAthletes())).page)
    // So hinterliess es die Abmeldung bis zu dieser Fassung: Besitzer bekannt, Bestand und gemeinsamer Stand vergessen.
    const { page } = await device(browser, server, twoAthletes(), { 'kydon.sync.user': TRAINER }, TRAINER)
    await settle(page)
    expect(rowsOf(server, TRAINER)).toEqual([])
    expect((await storeOf(page)).athletes.map((a) => a.name).sort()).toEqual(['Ada', 'Bea'])
    expect((await unsentCopies(page)).map((c) => c.athletes.map((a) => a.name))).toEqual([['Ada', 'Bea']])
  })
})

// =============================================================================

test.describe('Mitten im Abgleich geleert', () => {
  test('«Alle Daten löschen» während eines Laufs: im Konto bleibt alles, wie es war', async ({ browser }) => {
    const server = new FakeServer()
    const store = filledStore()
    Object.assign(store.athletes[0], { name: 'Ada', notes: 'Notiz' })
    Object.assign(store.athletes[0].profile, { heightCm: 184, sport: 'Judo' })
    const { page } = await device(browser, server, store)
    await syncRun(page, '/profil')
    await expect(page.getByTestId('sync-panel')).toBeVisible({ timeout: 20_000 })
    const there = () => ({ name: doc(server).name, notes: doc(server).notes, heightCm: height(doc(server)), sport: doc(server).profile.sport, results: ids(doc(server).results), workouts: live(server) })
    const before = there()
    const gate = server.hold((m, url) => m === 'GET' && url.includes('athlete_series'))
    server.series.push(seriesRow(server, workout('w9', 'Neu')))
    before.workouts.push('w9')
    await page.evaluate(() => window.dispatchEvent(new Event('online')))
    await gate.reached
    await clearAll(page)
    gate.release()
    await page.waitForTimeout(5_000)
    expect(there()).toEqual(before)
    // Von selbst kommt nichts zurück; auf Wunsch holt der nächste Lauf den Bestand wieder (Betreiberentscheid 25.12.2026).
    expect(await page.evaluate(() => localStorage.getItem('kydon.data.v1') ?? '')).not.toContain('Ada')
    await page.getByTestId('restore-fetch').click()
    await setKeys(page, { 'kydon.data.v1': JSON.stringify(blankStore()) })
    await settle(page)
    expect([(await athlete(page)).name, height(await athlete(page))]).toEqual(['Ada', 184])
    expect(there()).toEqual(before)
  })

  test('«Alle Daten löschen», während der Lauf schreibt: er schreibt nichts weiter und merkt sich nichts', async ({ browser }) => {
    const server = new FakeServer()
    const { page } = await device(browser, server, filledStore())
    await syncRun(page)
    await changeHere(page, (a) => ({ notes: 'neu', workouts: [...a.workouts, workout('w3', 'Dritte Einheit')] }))
    // Das Dokument ist unterwegs, die Einheit wäre danach dran.
    const gate = server.hold((m, url) => m === 'PATCH' && url.includes('athlete_documents'))
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await gate.reached
    await clearAll(page)
    gate.release()
    await page.waitForTimeout(4_000)
    expect(live(server), 'nach dem Löschen geht nichts mehr hoch').toEqual(['w1', 'w2'])
    expect(await page.evaluate(() => localStorage.getItem('kydon.sync.base.v1')), 'kein gemeinsamer Stand zu einem Bestand, den es hier nicht mehr gibt').toBeNull()
  })

  test('abmelden und Gerät leeren, während in einem zweiten Reiter ein Abgleich läuft: das Gerät bleibt leer', async ({ browser }) => {
    const server = new FakeServer()
    const { page: first } = await device(browser, server, twoAthletes())
    await syncRun(first, '/profil')
    const [second] = await Promise.all([first.context().waitForEvent('page'), first.evaluate(() => void window.open('/'))])
    await second.waitForLoadState('domcontentloaded')
    await second.waitForTimeout(4_000)
    server.series.push(seriesRow(server, workout('w9', 'Neu')))
    const gate = server.hold((m, url) => m === 'GET' && url.includes('athlete_series'))
    await second.evaluate(() => window.dispatchEvent(new Event('online')))
    await gate.reached
    // Das Räumen leert auch den Sitzungsspeicher; ohne die Marke säte der Prüfaufbau den Startbestand neu.
    await first.evaluate(() => {
      const clear = Storage.prototype.clear
      Storage.prototype.clear = function () { clear.call(this); sessionStorage.setItem('geraet', '1') }
    })
    await first.getByTestId('sign-out-wipe').click()
    await first.getByTestId('sign-out-wipe-confirm').click()
    await expect(first.getByLabel('E-Mail')).toBeVisible({ timeout: 20_000 })
    gate.release()
    await second.waitForTimeout(5_000)
    const left = await first.evaluate(() => JSON.stringify(localStorage))
    expect.soft(left).not.toContain('Bea')
    expect.soft(left).not.toContain('Einheit')
    expect.soft(await first.evaluate(() => [localStorage.getItem('kydon.sync.base.v1'), localStorage.getItem('kydon.sync.user')])).toEqual([null, null])
    expect(JSON.stringify(await snapshot(first, `current:${CURRENT_SCHEMA_VERSION}`)) ?? '', 'auch nicht in der Zweitschrift').not.toContain('Bea')
    expect(live(server)).toEqual(['b-w1', 'w1', 'w2', 'w9'])
  })

  test('abgemeldet mitten im Lauf: er schreibt nichts mehr, nach dem Anmelden geht es weiter', async ({ browser }) => {
    const server = new FakeServer()
    const { page } = await device(browser, server, filledStore())
    await syncRun(page)
    await changeHere(page, (a) => ({ workouts: [...a.workouts, workout('w3', 'Dritte Einheit')] }))
    const gate = server.hold((m, url) => m === 'GET' && url.includes('athlete_series'))
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await gate.reached
    const auth = await page.evaluate(() => { const a = localStorage.getItem('kydon.auth')!; localStorage.removeItem('kydon.auth'); return a })
    gate.release()
    await page.waitForTimeout(3_000)
    expect(live(server)).toEqual(['w1', 'w2'])
    await setKeys(page, { 'kydon.auth': auth })
    await settle(page)
    expect(live(server)).toEqual(['w1', 'w2', 'w3'])
  })
})

// =============================================================================

test.describe('Ein anderes Konto am selben Gerät', () => {
  test('nichts wird übernommen, nichts gelöscht, und es entscheidet nicht über fremde Konflikte; danach geht es für das erste weiter', async ({ browser }) => {
    const server = new FakeServer()
    server.pools = ownPools()
    const { page, context } = await device(browser, server, twoAthletes())
    await syncRun(page)
    // Offen: ein Widerspruch, eine neue Einheit, ein gelöschter Athlet, eine gelöschte Einheit.
    changeElsewhere(server, () => ({ notes: 'Fassung dort' }))
    await changeHere(page, () => ({ notes: 'Fassung hier' }))
    await settle(page)
    expect((await syncState(page)).conflicts).toEqual(['athlete-1'])
    await deleteLastAthlete(page)
    await changeHere(page, (a) => ({ workouts: [...a.workouts.filter((w) => w.id !== 'w1'), workout('w3', 'Ungesendet')], deletions: [...a.deletions, mark('workouts', 'w1')] }))
    const before = JSON.stringify(rowsOf(server, USER))
    await versperren(page)
    await signOut(page)

    await serverAs(context, server, TRAINER)
    await signIn(page)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('sync-attention')).toHaveAttribute('data-kind', 'otherAccount', { timeout: 20_000 })
    await page.waitForTimeout(3_000)
    await expect.soft(page.getByTestId('sync-panel')).toContainText('noch der Bestand eines anderen Kontos')
    await expect.soft(page.getByTestId('conflict'), 'fremde Konflikte stehen nicht zur Wahl').toHaveCount(0)
    expect(rowsOf(server, TRAINER), 'nichts im Konto des anderen').toEqual([])
    expect(JSON.stringify(rowsOf(server, USER)), 'nichts am Konto des ersten').toBe(before)
    expect(ids((await athlete(page)).workouts), 'das Gerät behält alles').toEqual(['w2', 'w3'])
    await signOut(page)

    await serverAs(context, server, USER)
    await signIn(page)
    await settle(page)
    expect.soft(live(server)).toEqual(['w2', 'w3'])
    expect.soft(server.documents.find((d) => d.athlete_id === 'b2')!.deleted_at ?? null, 'die vorgemerkte Löschung kommt an').not.toBeNull()
    expect.soft((await storeOf(page)).athletes.map((x) => x.id)).toEqual(['athlete-1'])
    expect((await syncState(page)).conflicts, 'der Widerspruch steht noch zur Wahl').toEqual(['athlete-1'])
    expect((await athlete(page)).notes).toBe('Fassung hier')
  })

  test('der Bestand war noch nie abgeglichen: er gehört trotzdem dem, der ihn angelegt hat', async ({ browser }) => {
    const server = new FakeServer()
    server.pools = ownPools()
    const { page, context } = await device(browser, server, twoAthletes(), { 'kydon.sync.enabled': 'off' })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(1_000)
    await versperren(page)
    await signOut(page)
    await serverAs(context, server, TRAINER)
    await signIn(page)
    await setKeys(page, { 'kydon.sync.enabled': 'on' })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(6_000)
    expect(rowsOf(server, TRAINER)).toEqual([])
    await expect(page.getByTestId('sync-attention')).toHaveAttribute('data-kind', 'otherAccount')
    expect((await storeOf(page)).athletes.map((a) => a.name)).toEqual(['Ada', 'Bea'])
  })

  test('leert es das Gerät, gehört das Gerät danach ihm; das erste Konto bleibt unberührt', async ({ browser }) => {
    const server = new FakeServer()
    server.pools = ownPools()
    const { page, context } = await device(browser, server, twoAthletes())
    await syncRun(page)
    const before = JSON.stringify(rowsOf(server, USER))
    await signOut(page)
    await serverAs(context, server, TRAINER)
    await signIn(page)
    // B wählt seinen eigenen Bestand; davor gibt es kein Profil.
    await setKeys(page, { 'kydon.data.v1': JSON.stringify(blankStore()), 'kydon.mode': 'own' })
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await clearAll(page)
    const mine = blankStore()
    Object.assign(mine.athletes[0], { name: 'Tomke', workouts: [workout('t1', 'Eigene Einheit')] })
    await setKeys(page, { 'kydon.data.v1': JSON.stringify(mine) })
    await settle(page)
    expect(JSON.stringify(rowsOf(server, USER))).toBe(before)
    expect(server.series.filter((r) => r.owner_id === TRAINER).map((r) => r.entry_id)).toEqual(['t1'])
    expect(JSON.stringify(rowsOf(server, TRAINER))).not.toMatch(/Ada|Bea/)
    expect((await parkedOf(page, USER))?.athletes.map((a) => a.name), 'was hier für das erste wartet, bleibt').toEqual(['Ada', 'Bea'])
  })
})

// =============================================================================

/** Was auf dem Platz eines Kontos wartet (`src/lib/store/place.ts`). */
const parkedOf = async (page: Page, user: string): Promise<StoredData | null> => {
  const place = (await snapshot(page, `parked:${user}`)) as { keys: Record<string, string> } | null
  return place && JSON.parse(place.keys['kydon.data.v1'])
}

/**
 * Bestand von A, abgeglichen; abgemeldet; danach ist B am selben Gerät angemeldet. Der Bestand von A liess
 * sich dabei nicht beiseitelegen und liegt noch da, bis {@link begin}.
 */
async function handedOver(browser: Browser, extra: Record<string, string> = {}) {
  const server = new FakeServer()
  server.pools = ownPools()
  const { page, context } = await device(browser, server, twoAthletes(), extra)
  await syncRun(page)
  await versperren(page)
  await signOut(page)
  await serverAs(context, server, TRAINER)
  await signIn(page)
  return { server, page, context, before: await storeOf(page), account: JSON.stringify(rowsOf(server, USER)) }
}

/** Jetzt geht es: B macht sich Platz. */
async function begin(page: Page) {
  // Erst wenn der Start es vergeblich versucht hat: sonst räumt er selbst auf, und den Knopf gibt es nie.
  await expect(page.getByTestId('foreign-begin')).toBeVisible({ timeout: 20_000 })
  await freimachen(page)
  // Danach lädt die App neu: bis dahin ist die Seite noch die alte.
  const fresh = page.waitForEvent('domcontentloaded')
  await page.getByTestId('foreign-begin').click()
  await fresh
  await expect.poll(async () => JSON.stringify(await storeOf(page).catch(() => 'Ada')) ?? '').not.toMatch(/Ada|Bea/)
}

/** Zurück zu A am selben Gerät. */
async function backToFirst(page: Page, context: BrowserContext, server: FakeServer) {
  await signOut(page)
  await serverAs(context, server, USER)
  await signIn(page)
}

const copiesOf = (page: Page, user: string) =>
  page.evaluate((user) => (JSON.parse(localStorage.getItem('kydon.unsent.v1') ?? '[]') as { at: string; user: string; count: number }[]).filter((c) => c.user === user), user)
const copyData = async (page: Page, user: string) =>
  Promise.all((await copiesOf(page, user)).map((c) => snapshot(page, `unsent:${c.at}`) as Promise<StoredData>))

async function measure(page: Page, metres: string) {
  await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await page.getByLabel(/^Distanz/).fill(metres)
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
}

const notice = (page: Page) => page.getByTestId('foreign-store')

test.describe('Fremder Bestand: weder ansehen noch schreiben', () => {
  test('die Messung von B geht nicht in den Bestand und nicht ins Konto von A; sie liegt als Sicherung für B da', async ({ browser }) => {
    const { server, page, context, before, account } = await handedOver(browser)
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    // Vor der Messung, nicht erst beim Speichern.
    await expect.soft(notice(page)).toBeVisible()
    await expect.soft(page.getByTestId('foreign-begin')).toBeVisible()
    await measure(page, '3210')
    await page.waitForTimeout(2_000)
    expect.soft(JSON.stringify((await storeOf(page)).athletes), 'der Bestand von A').toBe(JSON.stringify(before.athletes))
    await expect.soft(page.getByLabel(/^Distanz/), 'die Eingabe steht noch da').toHaveValue('3210')
    await expect.soft(page.getByTestId('foreign-refused')).toHaveAttribute('data-kept', 'yes')
    const kept = await copyData(page, TRAINER)
    expect.soft(kept.flatMap((d) => d.athletes.flatMap((a) => a.results.map((r) => r.score)))).toEqual([3210])
    expect.soft(JSON.stringify(kept), 'nichts vom Bestand des anderen').not.toMatch(/Einheit w1|"w1"/)

    await backToFirst(page, context, server)
    await settle(page)
    expect(JSON.stringify(rowsOf(server, USER)), 'das Konto von A').not.toContain('3210')
    expect((await storeOf(page)).athletes.flatMap((a) => a.results)).toEqual(before.athletes.flatMap((a) => a.results))
    expect(rowsOf(server, TRAINER)).toEqual([])
    expect(JSON.parse(account).length).toBe(rowsOf(server, USER).length)
  })

  test('Check-in, Profil, Athlet löschen und Plan: auch davon kommt nichts bei A an, und nichts wird gelöscht', async ({ browser }) => {
    const { server, page, context, before } = await handedOver(browser)
    await page.goto('/checkin', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('checkin-open').first()).toBeVisible()
    if (!(await page.getByTestId('checkin-panel').isVisible())) await page.getByTestId('checkin-open').first().click()
    for (const next of ['checkin-next', 'checkin-next', 'checkin-save']) {
      await page.getByTestId('checkin-panel').getByRole('radio').nth(3).click()
      await page.getByTestId(next).click()
    }
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByLabel('Grösse').first().fill('201')
    await page.getByLabel('Grösse').first().blur()
    // Die Athleten von A sind nicht zu sehen, also auch nicht zu löschen.
    await expect(page.getByRole('button', { name: 'Athlet löschen' })).toHaveCount(0)
    expect.soft(await page.locator('body').innerText()).not.toMatch(/Ada|Bea/)
    await page.goto('/plan/programme/PLN_RUN5K_BASE_8W', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('prog-adopt-button').click()
    await page.waitForTimeout(1_000)
    expect.soft(JSON.stringify((await storeOf(page)).athletes)).toBe(JSON.stringify(before.athletes))
    const kept = await copyData(page, TRAINER)
    expect.soft(kept.flatMap((d) => d.athletes.flatMap((a) => a.diary.map((e) => [e.energy, e.soreness, e.stress])))).toEqual([[4, 4, 4]])
    expect.soft(kept.flatMap((d) => d.athletes.flatMap((a) => a.trainingBlocks.length))).toEqual([1])

    await backToFirst(page, context, server)
    await settle(page)
    expect((await storeOf(page)).athletes.map((a) => a.id), 'keine Löschung vorgemerkt').toEqual(before.athletes.map((a) => a.id))
    expect(server.documents.filter((d) => d.owner_id === USER && d.deleted_at)).toEqual([])
    expect(JSON.stringify(rowsOf(server, USER))).not.toMatch(/"heightCm":201|PLN_RUN5K/)
  })

  test('«Eigenen Bestand beginnen»: A liegt vollständig beiseite, B beginnt leer; kommt A zurück, ist alles da', async ({ browser }) => {
    const { server, page, context, before } = await handedOver(browser)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await begin(page)
    expect((await parkedOf(page, USER))!.athletes).toEqual(before.athletes)
    // B legt los und gleicht ab: nur B in B.
    const mine = blankStore()
    Object.assign(mine.athletes[0], { name: 'Tomke', workouts: [workout('t1', 'Eigene Einheit')] })
    await setKeys(page, { 'kydon.data.v1': JSON.stringify(mine), 'kydon.mode': 'own' })
    await settle(page)
    expect(server.series.filter((r) => r.owner_id === TRAINER).map((r) => r.entry_id)).toEqual(['t1'])
    expect(JSON.stringify(rowsOf(server, TRAINER))).not.toMatch(/Ada|Bea/)

    await backToFirst(page, context, server)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await expect(notice(page), 'der eigene Bestand ist wieder da, niemand muss etwas einspielen').toHaveCount(0)
    expect((await storeOf(page)).athletes).toEqual(before.athletes)
    expect(JSON.stringify(await parkedOf(page, TRAINER))).toContain('Eigene Einheit')
    await settle(page)
    expect((await storeOf(page)).athletes.map((a) => a.name)).toEqual(['Ada', 'Bea'])
  })

  test('was am Bestand von A nicht zu lesen war, geht mit ihm: B bekommt es nicht, A findet es wieder', async ({ browser }) => {
    const raw = [{ kind: 'health.labs', id: 'a1/l9', reason: 'invalid', raw: { note: 'QROHWERT' }, savedAt: AT, schemaVersion: 1 }]
    const { server, page, context } = await handedOver(browser, { 'kydon.quarantine.v1': JSON.stringify(raw) })
    const where = () => page.evaluate(() => Object.keys(localStorage).filter((k) => localStorage.getItem(k)!.includes('QROHWERT')))
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    // Ein angefangener Gruppentest von A wartet ebenso auf A.
    const draft = `kydon.draft.group.${USER}|cmj|2026-12-23`
    await page.evaluate((k) => sessionStorage.setItem(k, '{"a1":41}'), draft)
    await begin(page)
    expect(await where()).toEqual([])
    expect(JSON.stringify(await snapshot(page, `parked:${USER}`))).toContain('QROHWERT')
    expect(await page.evaluate((k) => sessionStorage.getItem(k), draft)).toBe('{"a1":41}')
    const mine = blankStore()
    Object.assign(mine.athletes[0], { name: 'Tomke', workouts: [workout('t1', 'Eigene Einheit')] })
    await setKeys(page, { 'kydon.data.v1': JSON.stringify(mine), 'kydon.mode': 'own' })
    await settle(page)

    await backToFirst(page, context, server)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    expect(JSON.stringify(await storeOf(page))).not.toContain('Tomke')
    expect(await where()).toEqual(['kydon.quarantine.v1'])
  })

  test('lässt sich der Bestand nicht beiseitelegen, bleibt alles stehen, und die Meldung sagt es', async ({ browser }) => {
    const { page, before } = await handedOver(browser)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(notice(page)).toBeVisible()
    // Voller Gerätespeicher: IndexedDB nimmt nichts mehr an.
    await page.evaluate(() => {
      IDBObjectStore.prototype.put = function () { throw new DOMException('voll', 'QuotaExceededError') }
    })
    await page.getByTestId('foreign-begin').click()
    await expect(page.getByTestId('foreign-failed')).toBeVisible()
    expect((await storeOf(page)).athletes).toEqual(before.athletes)
    expect(await page.evaluate(() => localStorage.getItem('kydon.sync.user'))).toBe(USER)
    expect(await copiesOf(page, USER)).toEqual([])
    // Auch der Vermerk dazu (localStorage voll) zählt: ohne ihn wüsste nach einem Abbruch niemand, dass etwas zu Ende zu bringen ist.
    await freimachen(page)
    await page.evaluate(() => localStorage.setItem('versperrt', '1'))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(notice(page)).toBeVisible()
    await page.evaluate(() => {
      const set = Storage.prototype.setItem
      Storage.prototype.setItem = function (key: string, value: string) {
        if (key === 'kydon.moving.v1') throw new DOMException('voll', 'QuotaExceededError')
        return set.call(this, key, value)
      }
    })
    await page.getByTestId('foreign-begin').click()
    await expect(page.getByTestId('foreign-failed')).toBeVisible()
    expect((await storeOf(page)).athletes).toEqual(before.athletes)
  })

  test('ohne Netz: Hinweis, Sicherung der Messung und eigener Bestand gehen auch in der Halle', async ({ browser }) => {
    const { page, context, before } = await handedOver(browser, { 'kydon.sync.enabled': 'on' })
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await expect(notice(page)).toBeVisible()
    await context.setOffline(true)
    await page.getByLabel(/^Distanz/).fill('2900')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await expect(page.getByTestId('foreign-refused')).toHaveAttribute('data-kept', 'yes')
    await begin(page)
    expect((await parkedOf(page, USER))!.athletes).toEqual(before.athletes)
    expect(JSON.stringify(await copyData(page, TRAINER))).toContain('2900')
  })

  test('auch in der Demo: liegt dort der Bestand von A, schreibt B nicht hinein', async ({ browser }) => {
    const { page, before } = await handedOver(browser)
    await setKeys(page, { 'kydon.mode': 'demo' })
    await measure(page, '3210')
    await page.waitForTimeout(1_500)
    expect(JSON.stringify((await storeOf(page)).athletes)).toBe(JSON.stringify(before.athletes))
    await expect(notice(page)).toBeVisible()
  })

  test('eine laufende Einheit von A wartet auf A: sie landet weder in der Sicherung noch im Bestand von B', async ({ browser }) => {
    const { page, context, server } = await handedOver(browser)
    await page.goto('/third-party-notices.txt', { waitUntil: 'domcontentloaded' })
    // Vor vier Stunden liegen geblieben: beim nächsten Start sichert die App sie von selbst.
    const at = Date.now() - 4 * 3600_000
    await setKeys(page, { 'kydon.workout.active.v1': JSON.stringify({ v: 1, kind: 'run', title: 'Lauf von A', path: '/plan/lauf', startedAt: at, pausedMs: 0, pausedAt: null, restEnd: null, data: null, lastActiveAt: at + 1_800_000 }) })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(notice(page)).toBeVisible()
    await page.waitForTimeout(2_000)
    expect.soft(await copiesOf(page, TRAINER), 'nicht für B gesichert').toEqual([])
    await begin(page)
    const mine = blankStore()
    Object.assign(mine.athletes[0], { name: 'Tomke' })
    await setKeys(page, { 'kydon.data.v1': JSON.stringify(mine), 'kydon.mode': 'own' })
    await settle(page)
    expect((await athlete(page)).workouts).toEqual([])

    await backToFirst(page, context, server)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    // Vergessen ist sie immer noch: die App speichert sie jetzt, und zwar bei A.
    await expect.poll(async () => JSON.stringify((await storeOf(page)).athletes), { timeout: 15_000 }).toContain('"durationMin":30')
    expect(JSON.stringify(await parkedOf(page, TRAINER))).not.toContain('"durationMin":30')
  })

  test('zweiter Reiter, unter A geöffnet: wechselt das Konto mitten in der Messung, bleibt sie A zugeordnet — auch wenn B inzwischen neu begonnen hat', async ({ browser }) => {
    const server = new FakeServer()
    server.pools = ownPools()
    const { page, context } = await device(browser, server, twoAthletes())
    await syncRun(page)
    const old = await context.newPage()
    await old.addInitScript(() => sessionStorage.setItem('geraet', '1'))
    await old.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await old.getByLabel(/^Distanz/).fill('3100')
    await signOut(page)
    await serverAs(context, server, TRAINER)
    await signIn(page)
    // Der Wechsel ist im alten Reiter zu sehen, bevor gespeichert wird: er zeigt nichts mehr, die Eingabe steht noch dahinter.
    await expect(old.getByTestId('window-cover')).toBeVisible()
    await expect(old.getByRole('button', { name: 'Ergebnis speichern' })).toBeHidden()
    await expect(old.getByLabel(/^Distanz/)).toHaveValue('3100')
    // Auch wer dort trotzdem noch etwas auslöst, legt es für A ab.
    await old.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('Ergebnis speichern'))!.click())
    await expect.poll(async () => JSON.stringify((await copyData(page, USER)).flatMap((d) => d.athletes.flatMap((a) => a.results.map((r) => r.score)))), { timeout: 15_000 }).toBe('[3100]')

    await page.goto('/', { waitUntil: 'domcontentloaded' })
    expect(JSON.stringify(await storeOf(page)) ?? '').not.toMatch(/Ada|Bea/)
    const mine = blankStore()
    Object.assign(mine.athletes[0], { name: 'Tomke' })
    await setKeys(page, { 'kydon.data.v1': JSON.stringify(mine), 'kydon.mode': 'own' })
    await settle(page)
    await expect(old.getByTestId('window-cover')).toBeVisible()

    // A kommt zurück: das Fenster zeigt wieder, was darin stand, und schreibt weiter nur für A.
    await signOut(page)
    await serverAs(context, server, USER)
    await signIn(page)
    await expect(old.getByTestId('window-cover')).toHaveCount(0)
    await expect(notice(old)).toHaveCount(0)
    await old.getByLabel(/^Distanz/).fill('3105')
    await old.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await expect.poll(async () => JSON.stringify((await storeOf(page)).athletes.map((a) => [a.name, a.results.map((r) => r.score)])), { timeout: 15_000 }).toContain('3105')
    expect((await parkedOf(page, TRAINER))!.athletes.flatMap((a) => a.results), 'nichts von A im Bestand von B').toEqual([])
    expect(JSON.stringify(rowsOf(server, TRAINER))).not.toMatch(/310[05]/)
  })
})

// =============================================================================

test.describe('Der Browser hat den Gerätespeicher geräumt', () => {
  test('eine Zweitschrift ohne Besitzer landet nicht im Konto des Nächsten — und geht nicht verloren', async ({ browser }) => {
    const server = new FakeServer()
    server.pools = ownPools()
    const { page } = await device(browser, server, emptyData(), {}, TRAINER)
    await page.goto('/third-party-notices.txt', { waitUntil: 'domcontentloaded' })
    // Wie sie Fassungen vor der Besitzermarke ablegten: unter dem alten Schlüssel.
    await backup(page, { savedAt: '2026-12-20T10:00:00.000Z', data: twoAthletes() }, 'current')
    await page.evaluate(() => localStorage.removeItem('kydon.data.v1'))
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    // Niemand weiss, wem sie gehört: also fragt die App (`src/lib/store/unowned.ts`), und bis zur Antwort geht nichts hinaus.
    await expect(page.getByTestId('owner-question')).toBeVisible({ timeout: 20_000 })
    await page.waitForTimeout(8_000)
    const nirgends = async () => {
      expect(JSON.stringify(rowsOf(server, TRAINER)), 'im Konto des Nächsten').not.toMatch(/Ada|Bea|Einheit/)
      expect(JSON.stringify(await storeOf(page)) ?? '').not.toContain('Bea')
      expect(await page.locator('body').innerText()).not.toMatch(/Ada|Bea/)
    }
    await nirgends()
    // Noch einmal starten, ohne geantwortet zu haben, dann «Nein»: sie liegt genau einmal beiseite.
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('owner-no').click()
    await expect(page.getByTestId('owner-question')).toHaveCount(0, { timeout: 20_000 })
    await page.waitForTimeout(3_000)
    await nirgends()
    const beiseite = await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((done) => { const r = indexedDB.open('kydon'); r.onsuccess = () => done(r.result) })
      const store = db.transaction('snapshots').objectStore('snapshots')
      const [keys, values] = await Promise.all([store.getAllKeys(), store.getAll()].map((r) => new Promise<unknown[]>((done) => { r.onsuccess = () => done(r.result) })))
      db.close()
      return keys.flatMap((k, i) => (/"name":"Bea"/.test(JSON.stringify(values[i])) ? [[String(k), JSON.stringify(values[i])]] : []))
    })
    expect(beiseite.map(([k]) => k.split(':')[0])).toEqual(['parked'])
    expect(beiseite[0][1]).toContain('"name":"Ada"')
    expect(beiseite[0][1], 'kein erfundener Besitzer').not.toContain(TRAINER)
  })

  test('danach die Demo: der eigene Bestand kommt zurück, und die Zweitschrift behält ihn', async ({ browser }) => {
    const { page } = await device(browser, new FakeServer(), twoAthletes())
    await syncRun(page)
    await changeHere(page, (a) => ({ workouts: [...a.workouts, workout('w3', 'Nur hier')] }))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect.poll(async () => JSON.stringify(await readBackup(page)), { timeout: 20_000 }).toContain('Nur hier')
    await evict(page)
    await setKeys(page, { 'kydon.mode': 'demo' })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('navigation').first()).toBeVisible({ timeout: 30_000 })
    await expect.poll(async () => JSON.stringify(await storeOf(page))).toContain('Nur hier')
    // Zurück im eigenen Bestand ersetzt nichts mehr die Zweitschrift durch Beispieldaten.
    await setKeys(page, { 'kydon.mode': 'own' })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(3_000)
    const kept = JSON.stringify(await readBackup(page))
    expect(kept).toContain('Nur hier')
    expect(kept).not.toContain('demo-athlete')
  })

  test('ein anderes Konto wählt danach die Demo: es bekommt Beispieldaten, der Bestand des ersten liegt für dieses beiseite', async ({ browser }) => {
    const { server, page, context, before } = await handedOver(browser)
    expect(JSON.stringify(await readBackup(page))).toContain('Bea')
    await evict(page)
    await setKeys(page, { 'kydon.mode': 'demo' })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect.poll(async () => (await storeOf(page))?.athletes.map((a) => a.id), { timeout: 20_000 }).toContain('demo-athlete')
    expect(JSON.stringify(await storeOf(page))).not.toMatch(/Ada|Bea/)
    expect(JSON.stringify(await readBackup(page)) ?? '').not.toMatch(/Ada|Bea/)
    // Kommt das erste zurück, ist sein Bestand wieder da. Mit dem Gerätespeicher ging auch seine Wahl: die trifft es noch einmal.
    await backToFirst(page, context, server)
    await page.getByRole('button', { name: 'Eigenen Bestand anlegen' }).click()
    await expect.poll(async () => (await storeOf(page))?.athletes.map((a) => a.id), { timeout: 20_000 }).toEqual(before.athletes.map((a) => a.id))
  })

  test('nach dem Abgleich kennt die Zweitschrift ihren Besitzer, auch wenn sich danach nichts mehr ändert', async ({ browser }) => {
    const server = new FakeServer()
    server.pools = ownPools()
    const { context, page } = await device(browser, server, twoAthletes())
    // Der erste Abgleich legt alles im Konto ab; der zweite Start findet nur noch Gleiches vor.
    await syncRun(page)
    await page.goto('/third-party-notices.txt', { waitUntil: 'domcontentloaded' })
    await putBackup(page, { savedAt: '2026-12-20T10:00:00.000Z', data: await storeOf(page) })
    await syncRun(page)
    await expect.poll(async () => (await readBackup(page))?.ownership?.user, { timeout: 10_000 }).toBe(USER)
    const kept = (await readBackup(page))!
    expect(kept.ownership!.pool).toBe(USER)
    expect(kept.ownership!.lastSyncedAt).not.toBeNull()
    expect(kept.data.athletes.map((a) => a.name)).toEqual(['Ada', 'Bea'])

    // Geräumt, und der Nächste meldet sich an: nichts davon gelangt in sein Konto.
    await evict(page)
    await serverAs(context, server, TRAINER)
    await setKeys(page, { 'kydon.auth': JSON.stringify(stubSession(undefined, TRAINER)) })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(8_000)
    expect(JSON.stringify(rowsOf(server, TRAINER))).not.toMatch(/Ada|Bea|Einheit/)
  })

  test('beim Beitritt mitgenommen, sonst nichts geändert: die Zweitschrift kennt den Teambestand', async ({ browser }) => {
    const server = new FakeServer()
    server.pools = ownPools()
    const { page } = await device(browser, server, twoAthletes(), {}, TRAINER)
    await syncRun(page)
    await page.waitForTimeout(2_000)
    server.pools[TRAINER] = USER
    await setKeys(page, { 'kydon.team.carry': 'carry' })
    await settle(page)
    expect((await syncState(page) as { pool?: string }).pool).toBe(USER)
    await expect.poll(async () => (await readBackup(page))?.ownership, { timeout: 10_000 }).toMatchObject({ user: TRAINER, pool: USER })
  })

  test('nicht übertragene Löschungen aus der Zweitschrift kommen nicht still zurück', async ({ browser }) => {
    const server = new FakeServer()
    const { page } = await device(browser, server, twoAthletes())
    await syncRun(page)
    await setKeys(page, { 'kydon.sync.enabled': 'off' })
    await deleteLastAthlete(page)
    await page.goto('/training', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: /löschen: Erste Einheit/i }).first().click()
    await expect.poll(async () => ids((await athlete(page)).workouts)).toEqual(['w2'])
    await page.waitForTimeout(2_500)
    await evict(page)
    await settle(page)
    const { conflicts } = await syncState(page)
    const store = await storeOf(page)
    expect.soft(store.athletes.some((a) => a.id === 'b2') && !conflicts.includes('b2'), 'der Athlet, still zurückgeholt').toBe(false)
    expect(ids(store.athletes[0].workouts).includes('w1') && !conflicts.includes('athlete-1'), 'die Einheit, still zurückgeholt').toBe(false)
  })

  test('eine Änderung nur am Profil weicht nicht still dem Stand vom Konto', async ({ browser }) => {
    const server = new FakeServer()
    const { page } = await device(browser, server, profileOnly())
    await syncRun(page)
    expect(height(doc(server))).toBe(180)
    await setKeys(page, { 'kydon.sync.enabled': 'off' })
    await changeHere(page, (a) => ({ profile: { ...a.profile, heightCm: 190 } }))
    // Die Zweitschrift mit diesem Stand, wie ihn das nächste Speichern ablegt.
    const { pool, lastSyncedAt } = (await syncState(page)) as { pool?: string; lastSyncedAt: string | null }
    await putBackup(page, { savedAt: new Date().toISOString(), data: await storeOf(page), ownership: { user: USER, pool: pool ?? null, lastSyncedAt } })
    await evict(page)
    await settle(page)
    const here = height(await athlete(page))
    expect(here === 190 || (await syncState(page)).conflicts.includes('athlete-1'), `hier steht ${here}, ohne Rückfrage`).toBe(true)
  })
})

// =============================================================================

test.describe('«Mitnehmen» beim Beitritt', () => {
  async function coach(browser: Browser) {
    const server = new FakeServer()
    server.pools = ownPools()
    const owner = filledStore()
    owner.athletes[0].name = 'Teamathlet'
    await syncRun((await device(browser, server, owner)).page)
    const store = blankStore()
    store.role = 'coach'
    Object.assign(store.athletes[0], { id: 't-privat', name: 'Privatkunde', workouts: [workout('p1', 'Privat')] })
    store.activeAthleteId = 't-privat'
    const { page } = await device(browser, server, store, {}, TRAINER)
    await syncRun(page)
    await page.goto(`/team/beitreten#${'a'.repeat(64)}`, { waitUntil: 'domcontentloaded' })
    await page.getByRole('radio').first().check()
    return { server, page, join: () => page.getByRole('button', { name: 'Beitreten', exact: true }).click() }
  }
  const namesOf = (server: FakeServer, owner: string) => server.documents.filter((d) => d.owner_id === owner).map((d) => (d.document as StoredAthlete).name).sort()

  test('ein gescheiterter Beitritt lässt die Wahl nicht liegen: der spätere mit «behalten» nimmt niemanden mit', async ({ browser }) => {
    const { server, page, join } = await coach(browser)
    server.faults.push({ match: (_m, url) => url.includes('accept_team_invite'), status: 400 })
    await join()
    await expect.poll(() => server.faults.length).toBe(0)
    await expect(page.getByRole('button', { name: 'Beitreten', exact: true })).toBeEnabled()
    // Später tritt er auf einem anderen Gerät bei und behält seinen Bestand.
    server.pools[TRAINER] = USER
    await settle(page)
    expect(namesOf(server, USER)).toEqual(['Teamathlet'])
    expect(namesOf(server, TRAINER)).toEqual(['Privatkunde'])
    expect((await storeOf(page)).athletes.map((a) => a.name)).toEqual(['Teamathlet'])
  })

  test('eine früher liegen gebliebene Wahl verfällt mit dem nächsten Abgleich', async ({ browser }) => {
    const { server, page } = await coach(browser)
    await setKeys(page, { 'kydon.team.carry': 'carry' })
    await settle(page)
    server.pools[TRAINER] = USER
    await settle(page)
    expect(namesOf(server, USER)).toEqual(['Teamathlet'])
  })

  test('gelingt der Beitritt, geht der Bestand mit wie gewählt', async ({ browser }) => {
    const { server, page, join } = await coach(browser)
    const gate = server.hold((_m, url) => url.includes('accept_team_invite'))
    await join()
    await gate.reached
    // Der Server nimmt ihn auf, die Antwort kommt später.
    server.pools[TRAINER] = USER
    gate.release()
    await expect(page.getByTestId('team-joined')).toBeVisible({ timeout: 40_000 })
    await expect.poll(() => namesOf(server, USER), { timeout: 20_000 }).toEqual(['Privatkunde', 'Teamathlet'])
    expect(await page.evaluate(() => localStorage.getItem('kydon.team.carry'))).toBeNull()
  })
})

// =============================================================================

test.describe('Übervolle Löschmarken', () => {
  const full = () => Array.from({ length: DELETIONS_KEEP }, (_, i) => mark('results', `alt-${i}`))

  test('«Aktivitäten löschen» verdrängt keine Löschung, die noch nicht im Konto ist', async ({ browser }) => {
    const server = new FakeServer()
    const store = filledStore()
    store.athletes[0].activities = Array.from({ length: DELETIONS_KEEP + 500 }, (_, i) => ({ id: `strava-${i}`, source: 'strava', startedAt: '2026-11-01T10:00:00.000Z', day: '2026-11-01', hour: 10, sport: 'run', name: '', distanceM: 5000, movingS: 1500, elapsedS: 1500, avgHr: 150, maxHr: null, elevM: null, gear: null, calories: null, cadence: null })) as StoredAthlete['activities']
    const { page } = await device(browser, server, store)
    await syncRun(page)
    await setKeys(page, { 'kydon.sync.enabled': 'off' })
    await changeHere(page, (a) => ({ results: [], workouts: a.workouts.filter((w) => w.id !== 'w1'), deletions: [...a.deletions, mark('results', 'r1'), mark('workouts', 'w1')] }))
    await page.goto('/analyse/laeufe', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('runs-clear').click()
    await page.getByTestId('runs-clear-confirm').click()
    await expect.poll(async () => (await athlete(page)).activities.length).toBe(0)
    expect((await athlete(page)).deletions.length, 'die Liste bleibt trotzdem begrenzt').toBeLessThanOrEqual(DELETIONS_KEEP)
    await setKeys(page, { 'kydon.sync.enabled': 'on' })
    await settle(page)
    expect([ids(doc(server).results), live(server)]).toEqual([[], ['w2']])
    expect([ids((await athlete(page)).results), ids((await athlete(page)).workouts)]).toEqual([[], ['w2']])
  })

  test('ist die Marke im Konto schon verdrängt, bringt ein lange abwesendes Gerät den Eintrag nicht zurück', async ({ browser }) => {
    const server = new FakeServer()
    const { page } = await device(browser, server, filledStore())
    await syncRun(page)
    // Anderswo gelöscht; danach so viel mehr, dass die Marke herausgefallen ist.
    changeElsewhere(server, () => ({ results: [], deletions: full() }))
    await settle(page)
    expect([ids((await athlete(page)).results), ids(doc(server).results)]).toEqual([[], []])
    expect((await syncState(page)).conflicts).toEqual([])
  })

  test('… und was es inzwischen geändert hat, fragt es', async ({ browser }) => {
    const server = new FakeServer()
    const { page } = await device(browser, server, filledStore())
    await syncRun(page)
    changeElsewhere(server, () => ({ results: [], deletions: full() }))
    await changeHere(page, (a) => ({ results: a.results.map((r) => ({ ...r, score: 3111, values: { distance_m: 3111 } })) }))
    await settle(page)
    expect((await syncState(page)).conflicts).toEqual(['athlete-1'])
    expect((await athlete(page)).results.map((r) => r.score)).toEqual([3111])
  })

  test('gekürzt wird zuerst, was erledigt ist; Offenes bleibt bis zur Obergrenze des Bestands', () => {
    const pack = packMarks as (marks: Iterable<DeletionMark>, open?: (m: DeletionMark) => boolean) => DeletionMark[]
    const many = (n: number, area: DeletionMark['area'], at: string) => Array.from({ length: n }, (_, i) => mark(area, `${area}-${i}`, at))
    const open = (m: DeletionMark) => m.area === 'workouts'
    // Die offenen sind die ältesten — wie bei einer nachgehenden Uhr.
    const packed = pack([...many(3000, 'results', '2026-12-01T00:00:00.000Z'), ...many(30, 'workouts', '2020-01-01T00:00:00.000Z')], open)
    expect(packed).toHaveLength(DELETIONS_KEEP)
    expect(packed.filter(open)).toHaveLength(30)
    expect(pack(many(2600, 'workouts', AT), open)).toHaveLength(2600)
    expect(pack(many(5007, 'workouts', AT), open), 'mehr nimmt das Schema nicht an').toHaveLength(5000)
    // Gleiche Auswahl bei anderer Reihenfolge: zwei Geräte streiten sich nicht.
    const all = [...many(1500, 'results', AT), ...many(1500, 'observations', AT)]
    const keys = (list: DeletionMark[]) => list.map((m) => `${m.area}/${m.id}`).sort()
    expect(keys(pack([...all].reverse()))).toEqual(keys(pack(all)))
  })

  test('ohne Wissen über das Konto gilt jede Löschung als offen, die hochgehen könnte', () => {
    const before = filledStore()
    before.athletes[0].workouts = Array.from({ length: 2300 }, (_, i) => workout(`v${i}`, 'E'))
    before.athletes[0].deletions = Array.from({ length: DELETIONS_KEEP }, (_, i) => mark('labs', `l${i}`))
    const after = markDeletions(before, { ...before, athletes: [{ ...before.athletes[0], workouts: [] }] }, '2020-01-01T00:00:00.000Z')
    expect(after.athletes[0].deletions.filter((m) => m.area === 'workouts')).toHaveLength(2300)
  })
})
