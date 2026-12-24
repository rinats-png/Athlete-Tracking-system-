import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'
import { SENSITIVE_CONSENT_VERSION } from '../src/lib/sensitiveConsent'
import { AT, FakeServer, TRAINER, USER, athlete, blankStore, changeHere, device, doc, filledStore, ids, leaveAnyway, seriesRow, syncRun, syncState, workout, type Row, settled, storeOf } from './syncServer'

/**
 * Gegenfälle der unabhängigen Prüfsitzung zum zusammengeführten Abgleich
 * (Bericht: docs/sprint/ABNAHME-ABGLEICH-BROWSER.md): falsches Konto,
 * Gesundheitsangaben ohne Einwilligung, Teamwechsel, zwei Reiter, Abbruch
 * mitten im Lauf, falsche Uhr, grosse Bestände.
 *
 * Gegen den gefälschten Server aus `syncServer.ts` — das belegt die
 * Entscheidungen der App, nicht das Verhalten der echten Datenbank. Nur
 * synthetische Daten.
 */

test.beforeEach(() => { test.setTimeout(180_000) })

const DAY_MS = 86_400_000
const now = () => new Date().toISOString()
const consentOf = (user: string, patch: Row = {}): Row => ({ user_id: user, version: SENSITIVE_CONSENT_VERSION, kind: 'self', withdrawn_at: null, ...patch })
const raw = (page: Page): Promise<string> => page.evaluate(() => JSON.stringify(localStorage))
const fresh = (id: string, title = id) => ({ ...workout(id, title), createdAt: now(), updatedAt: now() })
const add = (id: string) => (a: StoredAthlete) => ({ workouts: [...a.workouts, fresh(id)] })
const rowsOf = (server: FakeServer, owner: string) => [...server.documents, ...server.series].filter((r) => r.owner_id === owner)
const liveIds = (server: FakeServer, kind = 'workout', athleteId = 'athlete-1') => server.live(kind).filter((r) => r.athlete_id === athleteId).map((r) => String(r.entry_id)).sort()

/** Laden und EINEN vollständigen Lauf abwarten — auch nach einem Abbruch, wenn schon ein alter Zeitpunkt dasteht. */
async function settle(page: Page, path = '/', timeout = 45_000) {
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  const before = (await syncState(page)).lastSyncedAt
  await expect.poll(async () => (await syncState(page)).lastSyncedAt, { timeout }).not.toBe(before)
}

/** Ein zweiter Reiter desselben Geräts (mit derselben Sitzungsmarke, sonst säte der Startbestand neu). */
async function secondTab(page: Page, path = '/'): Promise<Page> {
  const [tab] = await Promise.all([page.context().waitForEvent('page'), page.evaluate((p) => void window.open(p), path)])
  await tab.waitForLoadState('domcontentloaded')
  return tab
}

/** Über die Oberfläche abmelden, der Bestand bleibt auf dem Gerät. */
async function signOutKeeping(page: Page) {
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Abmelden', exact: true }).click()
  await leaveAnyway(page)
}

/** Über die Oberfläche anmelden; wer es ist, sagt der Server. */
async function signIn(page: Page) {
  // Bis die Fläche steht, nimmt das Formular die Eingabe nicht an (wie in auth.spec.ts).
  await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 15_000 })
  await page.getByLabel('E-Mail').fill('pruef@baseline.test')
  await page.getByLabel('Passwort').fill('einLangesPasswort')
  await page.getByRole('button', { name: 'Anmelden' }).click()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.auth') != null), { timeout: 20_000 }).toBe(true)
  await settled(page)
  await page.waitForTimeout(500)
}

/** Die gesicherten, nie übertragenen Bestände auf diesem Gerät. */
const unsentCopies = (page: Page): Promise<StoredData[]> =>
  page.evaluate(async () => {
    const list = JSON.parse(localStorage.getItem('kydon.unsent.v1') ?? '[]') as { at: string }[]
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('kydon')
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    const out: unknown[] = []
    for (const c of list) {
      out.push(await new Promise((resolve) => {
        const get = db.transaction('snapshots').objectStore('snapshots').get(`unsent:${c.at}`)
        get.onsuccess = () => resolve(get.result)
      }))
    }
    db.close()
    return out as never
  })

const TEAM_NAME = 'Teamathlet'
/** Inhaber (`USER`) mit einem Athleten, Trainer im selben Bestand. */
async function team(browser: Browser) {
  const server = new FakeServer()
  server.pools = { [TRAINER]: USER }
  const store = filledStore()
  store.athletes[0].name = TEAM_NAME
  await syncRun((await device(browser, server, store)).page)
  const { page: trainer, context } = await device(browser, server, blankStore(), {}, TRAINER)
  await syncRun(trainer)
  expect((await athlete(trainer)).name).toBe(TEAM_NAME)
  return { server, trainer, context }
}

async function pair(browser: Browser, store = filledStore()) {
  const server = new FakeServer()
  const a = await device(browser, server, store)
  await syncRun(a.page)
  const b = await device(browser, server, store)
  await syncRun(b.page)
  return { server, a: a.page, b: b.page, contextB: b.context }
}

// =============================================================================

test.describe('Falsches Konto', () => {
  for (const removed of [false, true]) {
    test(`Trainer meldet sich ab und wieder an${removed ? ', inzwischen aus dem Team entfernt' : ', weiter im Team'}: der Teambestand kommt nicht in sein eigenes Konto`, async ({ browser }) => {
      const { server, trainer } = await team(browser)
      await signOutKeeping(trainer)
      if (removed) server.pools = { [TRAINER]: TRAINER }
      await signIn(trainer)
      await settle(trainer)
      expect.soft(rowsOf(server, TRAINER).map((r) => [r.athlete_id, (r.document as { name?: string } | undefined)?.name ?? r.entry_id]), 'im eigenen Konto des Trainers').toEqual([])
      if (removed) expect(await raw(trainer), 'und verlässt das Gerät').not.toContain(TEAM_NAME)
    })
  }

  test('ein zweiter Reiter räumt das Gerät mitten im Abgleich: der erste schreibt nichts zurück, das nächste Konto bekommt nichts', async ({ browser }) => {
    const server = new FakeServer()
    server.pools = { [USER]: USER, [TRAINER]: TRAINER }
    const store = filledStore()
    store.athletes[0].name = 'Vorgaenger'
    const { page: first, context } = await device(browser, server, store)
    await syncRun(first)
    const second = await secondTab(first, '/profil')
    await expect(second.getByTestId('sign-out-wipe')).toBeVisible({ timeout: 20_000 })
    await second.waitForTimeout(4_000)
    // Reiter 1 liest gerade vom Server …
    const gate = server.hold((method, url) => method === 'GET' && url.includes('athlete_series'))
    await first.goto('/', { waitUntil: 'domcontentloaded' })
    await gate.reached
    // Das Räumen leert auch den Sitzungsspeicher; ohne die Marke säte der Prüfaufbau (nicht die App) den Startbestand neu.
    await second.evaluate(() => {
      const clear = Storage.prototype.clear
      Storage.prototype.clear = function () { clear.call(this); sessionStorage.setItem('geraet', '1') }
    })
    // … da meldet sich der Mensch in Reiter 2 ab und lässt alles löschen.
    await second.getByTestId('sign-out-wipe').click()
    await second.getByTestId('sign-out-wipe-confirm').click()
    await expect(second.getByLabel('E-Mail')).toBeVisible({ timeout: 20_000 })
    gate.release()
    await first.waitForTimeout(3_000)
    expect.soft(await raw(second), 'nach dem Räumen steht nichts mehr da').not.toContain('Vorgaenger')
    // Am selben Gerät meldet sich ein anderes Konto an.
    await first.close()
    await context.unroute('**/*.supabase.co/**')
    await server.attach(context, TRAINER)
    await signIn(second)
    await second.goto('/', { waitUntil: 'domcontentloaded' })
    await second.waitForTimeout(8_000)
    expect(JSON.stringify(rowsOf(server, TRAINER)), 'im Konto des Nächsten').not.toContain('Vorgaenger')
    expect(rowsOf(server, TRAINER).filter((r) => r.entry_id === 'w1')).toEqual([])
  })

  test('das Konto wechselt in einem anderen Reiter mitten im Lauf: nichts vom ersten landet im zweiten', async ({ browser }) => {
    const server = new FakeServer()
    server.pools = { [USER]: USER, [TRAINER]: TRAINER }
    const { page, context } = await device(browser, server, filledStore())
    await syncRun(page)
    await changeHere(page, add('neu'))
    const gate = server.hold((method, url) => method === 'GET' && url.includes('athlete_series'))
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await gate.reached
    await context.unroute('**/*.supabase.co/**')
    await server.attach(context, TRAINER)
    await page.evaluate((id) => {
      const s = JSON.parse(localStorage.getItem('kydon.auth')!)
      localStorage.setItem('kydon.auth', JSON.stringify({ ...s, user: { ...s.user, id } }))
    }, TRAINER)
    gate.release()
    await page.waitForTimeout(6_000)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    // Der Bestand kommt beiseite (K-043), samt dem, was noch nicht gesendet ist.
    const beiseite = () => page.evaluate((slot) => new Promise<string[]>((ok) => {
      const open = indexedDB.open('kydon')
      open.onsuccess = () => {
        const get = open.result.transaction('snapshots').objectStore('snapshots').get(slot)
        get.onsuccess = () => {
          open.result.close()
          const text = (get.result as { keys: Record<string, string> } | undefined)?.keys['kydon.data.v1']
          ok(text ? (JSON.parse(text) as StoredData).athletes[0].workouts.map((w) => w.id).sort() : [])
        }
      }
    }), `parked:${USER}`)
    await expect.poll(beiseite, { timeout: 20_000, message: 'Ungesendetes bleibt liegen' }).toEqual(['neu', 'w1', 'w2'])
    expect(rowsOf(server, TRAINER)).toEqual([])
    expect(await page.evaluate(() => localStorage.getItem('kydon.data.v1') ?? ''), 'B hat nichts davon').not.toContain('"neu"')
  })

  test('Athlet gelöscht und gleich danach ab- und wieder angemeldet: er kommt nicht still zurück', async ({ browser }) => {
    const store = filledStore()
    store.athletes.push({ ...filledStore().athletes[0], id: 'b2', name: 'Bea', isSelf: false })
    store.role = 'coach'
    const server = new FakeServer()
    const { page } = await device(browser, server, store)
    await syncRun(page, '/profil')
    // Löschen und Abmelden über die Oberfläche, vor dem nächsten Abgleich (12 s nach der Änderung).
    await page.getByRole('button', { name: 'Athlet löschen' }).last().click()
    await page.getByRole('button', { name: 'Endgültig löschen', exact: true }).click()
    await expect.poll(async () => (await storeOf(page)).athletes.map((x) => x.id)).toEqual(['athlete-1'])
    await page.getByRole('button', { name: 'Abmelden', exact: true }).click()
    await leaveAnyway(page)
    expect(server.documents.find((d) => d.athlete_id === 'b2')!.deleted_at ?? null, 'der Server weiss noch nichts').toBeNull()
    await signIn(page)
    await settle(page)
    const back = (await storeOf(page)).athletes.some((x) => x.id === 'b2')
    const asked = (await syncState(page)).conflicts.includes('b2')
    expect(back && !asked, 'still zurückgeholt').toBe(false)
  })
})

// =============================================================================

test.describe('Gesundheitsangaben ohne Einwilligung', () => {
  /** Auffällige Werte an jeder Stelle aus `domain/sensitiveData.ts`. */
  function marked(): StoredData {
    const store = filledStore()
    const a = store.athletes[0]
    a.profile.restingHr = 47
    a.biometrics = [{ id: 'm1', measuredOn: '2026-12-10', bodyWeightKg: 75, bodyFatPercent: 13.731, restingHr: 46, createdAt: AT }] as StoredAthlete['biometrics']
    a.observations = [{ id: 'o-hrv', key: 'hrv_rmssd_ms', observedAt: AT, value: 61.731, device: '', note: 'GEHEIM-HRV', createdAt: AT }] as StoredAthlete['observations']
    a.diary = [{ id: 'd1', day: '2026-12-10', weightKg: 75, sleepHours: 6.731, sleepQuality: 2, energy: 2, stress: 5, soreness: 4, steps: 9000, adherence: 4, sessions: [{ id: 's1', kind: 'endurance', durationMin: 45, rpe: 6, note: '', giScore: 3, energyFeel: 2 }], note: '', createdAt: AT, updatedAt: AT }] as unknown as StoredAthlete['diary']
    return store
  }
  /** Ein Zeitpunkt mit 731 Millisekunden ist kein Schlafwert. */
  const LEAK = /\.731(?!\d*Z)|GEHEIM|"(sleepHours|sleepQuality|energy|stress|soreness|giScore|energyFeel|bodyFatPercent|restingHr)":\d/

  /** Alles, was das Gerät an irgendeine Adresse des Dienstes schickt. */
  function listen(context: BrowserContext): string[] {
    const sent: string[] = []
    context.on('request', (r) => { if (r.url().includes('supabase.co') && r.method() !== 'GET') sent.push(`${r.method()} ${new URL(r.url()).pathname} ${r.postData() ?? ''}`) })
    return sent
  }

  for (const [name, rows] of [
    ['nie gefragt', []],
    ['Einwilligung zu einer älteren Fassung', [consentOf(USER, { version: '2020-01-01' })]],
    ['auf einem anderen Gerät widerrufen', [consentOf(USER, { withdrawn_at: AT })]],
  ] as [string, Row[]][]) {
    test(`${name}: in keiner einzigen Anfrage steht eine, das Gerät behält alles`, async ({ browser }) => {
      const server = new FakeServer()
      server.consent = rows
      const { page, context } = await device(browser, server, marked())
      const sent = listen(context)
      await syncRun(page)
      await changeHere(page, (a) => ({ notes: 'geändert', diary: a.diary.map((d) => ({ ...d, weightKg: 76, sleepHours: 5.731, updatedAt: now() })) }))
      await settle(page)
      expect(sent.length).toBeGreaterThan(1)
      expect(sent.filter((s) => LEAK.test(s))).toEqual([])
      expect(JSON.stringify(rowsOf(server, USER))).not.toMatch(LEAK)
      expect((server.live('diary')[0].payload as { weightKg: number }).weightKg, 'das Erlaubte geht mit').toBe(76)
      const a = await athlete(page)
      expect(a.diary[0]).toMatchObject({ sleepHours: 5.731, stress: 5 })
      expect([a.profile.restingHr, a.biometrics[0].bodyFatPercent, a.observations.length]).toEqual([47, 13.731, 1])
    })
  }

  test('Widerruf auf A, während B ohne Netz weiter Schlaf einträgt: danach steht im Konto nichts davon, B behält alles', async ({ browser }) => {
    const server = new FakeServer()
    server.consent = [consentOf(USER)]
    const a = await device(browser, server, marked())
    await syncRun(a.page)
    const b = await device(browser, server, marked())
    await syncRun(b.page)
    expect(JSON.stringify(rowsOf(server, USER)), 'mit Einwilligung ging es hoch').toMatch(LEAK)
    server.consent = [consentOf(USER, { withdrawn_at: now() })]
    await settle(a.page)
    await changeHere(b.page, (x) => ({ diary: [...x.diary, { ...x.diary[0], id: 'd2', day: '2026-12-11', sleepHours: 4.731, updatedAt: now() }] }))
    const sent = listen(b.context)
    await settle(b.page)
    await settle(a.page)
    expect(sent.filter((s) => LEAK.test(s))).toEqual([])
    expect(JSON.stringify(rowsOf(server, USER))).not.toMatch(LEAK)
    expect((await athlete(b.page)).diary.map((d) => [d.id, d.sleepHours])).toEqual([['d1', 6.731], ['d2', 4.731]])
    expect((await athlete(a.page)).diary.find((d) => d.id === 'd1')!.sleepHours).toBe(6.731)
  })

  test('Widerruf mitten in einem laufenden Abgleich: spätestens der nächste räumt', async ({ browser }) => {
    const server = new FakeServer()
    server.consent = [consentOf(USER)]
    const { page } = await device(browser, server, marked())
    const gate = server.hold((method, url) => method === 'GET' && url.includes('athlete_series'))
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await gate.reached
    server.consent = [consentOf(USER, { withdrawn_at: now() })]
    gate.release()
    await expect.poll(async () => (await syncState(page)).lastSyncedAt, { timeout: 20_000 }).not.toBeNull()
    await settle(page)
    expect(JSON.stringify(rowsOf(server, USER))).not.toMatch(LEAK)
    expect((await athlete(page)).diary[0]).toMatchObject({ sleepHours: 6.731 })
  })
})

// =============================================================================

test.describe('Teamwechsel', () => {
  const OWNER_2 = '00000000-0000-4000-8000-000000000007'

  test('von einem Team direkt ins nächste: nichts wandert mit, Ungesendetes bleibt als Sicherung', async ({ browser }) => {
    const { server, trainer } = await team(browser)
    const other = filledStore()
    other.athletes[0] = { ...other.athletes[0], name: 'Zweitteam', results: [], workouts: [workout('z1', 'Zweitteam-Einheit')] }
    server.pools[OWNER_2] = OWNER_2
    await syncRun((await device(browser, server, other, {}, OWNER_2)).page)
    const before = [USER, OWNER_2].map((o) => JSON.stringify(rowsOf(server, o)))
    await changeHere(trainer, add('ungesendet'))
    server.pools[TRAINER] = OWNER_2
    await settle(trainer)
    expect(JSON.stringify(await storeOf(trainer)), 'das alte Team ist sofort weg').not.toContain(TEAM_NAME)
    await settle(trainer)
    expect((await storeOf(trainer)).athletes.map((a) => [a.name, ids(a.workouts)])).toEqual([['Zweitteam', ['z1']]])
    expect([USER, OWNER_2].map((o) => JSON.stringify(rowsOf(server, o))), 'beide Teams unverändert').toEqual(before)
    expect(rowsOf(server, TRAINER)).toEqual([])
    expect((await unsentCopies(trainer)).map((d) => ids(d.athletes[0].workouts))).toEqual([['ungesendet']])
  })

  test('entfernt mit offenem Widerspruch: die eigene Fassung liegt in der Sicherung', async ({ browser }) => {
    const { server, trainer } = await team(browser)
    await changeHere(trainer, (a) => ({ workouts: a.workouts.map((w) => (w.id === 'w1' ? { ...w, title: 'Fassung Trainer', updatedAt: now() } : w)) }))
    const row = server.series.find((r) => r.entry_id === 'w1')!
    server.stamp(Object.assign(row, { payload: { ...(row.payload as object), title: 'Fassung Inhaber' }, device_id: 'fremd' }))
    await settle(trainer)
    expect((await syncState(trainer)).conflicts).toEqual(['athlete-1'])
    server.pools = { [TRAINER]: TRAINER }
    await trainer.goto('/', { waitUntil: 'domcontentloaded' })
    await expect.poll(async () => (await athlete(trainer)).name, { timeout: 20_000 }).toBe('')
    expect((await unsentCopies(trainer)).flatMap((d) => d.athletes.flatMap((a) => a.workouts.map((w) => w.title)))).toEqual(['Fassung Trainer'])
    expect((row.payload as { title: string }).title).toBe('Fassung Inhaber')
    expect(rowsOf(server, TRAINER)).toEqual([])
  })

  test('Beitritt mit «mitnehmen»: zwei Menschen unter derselben Kennung bleiben zwei', async ({ browser }) => {
    const server = new FakeServer()
    server.pools = { [TRAINER]: TRAINER }
    const owner = filledStore()
    owner.athletes[0].name = TEAM_NAME
    await syncRun((await device(browser, server, owner)).page)
    const mine = filledStore()
    mine.athletes[0] = { ...mine.athletes[0], name: 'Mitgebracht', createdAt: '2025-01-01T00:00:00.000Z', results: [], workouts: [workout('m1', 'Mitgebracht')] }
    const { page: trainer } = await device(browser, server, mine, {}, TRAINER)
    await syncRun(trainer)
    await trainer.evaluate(() => localStorage.setItem('kydon.team.carry', 'carry'))
    server.pools = { [TRAINER]: USER }
    await settle(trainer)
    await settle(trainer)
    const athletes = (await storeOf(trainer)).athletes
    expect(athletes.map((a) => [a.name, ids(a.workouts)]).sort()).toEqual([['Mitgebracht', ['m1']], [TEAM_NAME, ['w1', 'w2']]])
    expect(server.documents.filter((d) => d.owner_id === USER && !d.deleted_at)).toHaveLength(2)
    expect((doc(server) as StoredAthlete).name).toBe(TEAM_NAME)
  })

  test('das Gerät geht aus, während beim Verlassen gesichert wird: danach ist genau das Ungesendete gesichert und nichts Fremdes mehr da', async ({ browser }) => {
    const { server, trainer } = await team(browser)
    await changeHere(trainer, add('ungesendet'))
    server.pools = { [TRAINER]: TRAINER }
    // Die Sicherung wird nie fertig: das Schreiben in IndexedDB bleibt einmal hängen.
    await trainer.addInitScript(() => {
      if (sessionStorage.getItem('gehangen')) return
      const open = IDBDatabase.prototype.transaction
      IDBDatabase.prototype.transaction = function (this: IDBDatabase, ...args: Parameters<typeof open>) {
        const tx = open.apply(this, args)
        const store = tx.objectStore.bind(tx)
        tx.objectStore = (name: string) => {
          const s = store(name)
          const put = s.put.bind(s)
          s.put = (value: unknown, key?: IDBValidKey) => {
            if (String(key).startsWith('unsent:') && !sessionStorage.getItem('gehangen')) {
              sessionStorage.setItem('gehangen', '1')
              Object.defineProperty(tx, 'oncomplete', { set() {}, get: () => null })
            }
            return put(value, key)
          }
          return s
        }
        return tx
      }
    })
    await trainer.goto('/', { waitUntil: 'domcontentloaded' })
    await expect.poll(() => trainer.evaluate(() => sessionStorage.getItem('gehangen')), { timeout: 20_000 }).toBe('1')
    await trainer.goto('about:blank')
    await trainer.goto('/', { waitUntil: 'domcontentloaded' })
    await expect.poll(async () => (await athlete(trainer)).name, { timeout: 30_000 }).toBe('')
    await trainer.waitForTimeout(1_000)
    expect((await unsentCopies(trainer)).map((d) => ids(d.athletes[0].workouts))).toEqual([['ungesendet']])
    expect(rowsOf(server, TRAINER)).toEqual([])
    expect(JSON.stringify(await storeOf(trainer))).not.toContain('Erste Einheit')
  })
})

// =============================================================================

test.describe('Zwei Reiter', () => {
  test('beide tragen etwas ein, während ein Abgleich läuft: beides bleibt und steht genau einmal auf dem Server', async ({ browser }) => {
    const server = new FakeServer()
    const { page: first } = await device(browser, server, filledStore())
    await syncRun(first)
    const second = await secondTab(first, '/tests/cooper_12min')
    await second.waitForTimeout(4_000)
    // Von einem anderen Gerät kommt gerade etwas herein.
    server.series.push(server.stamp(seriesRow(server, workout('fern', 'Fern'))))
    const gate = server.hold((method, url) => method === 'GET' && url.includes('athlete_series'))
    await first.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await gate.reached
    for (const [tab, value] of [[first, '2700'], [second, '2800']] as const) {
      await tab.getByLabel(/^Distanz/).fill(value)
      await tab.getByRole('button', { name: 'Ergebnis speichern' }).click()
      await tab.waitForURL('**/ergebnis/**')
    }
    gate.release()
    await expect.poll(async () => ids((await athlete(first)).workouts), { timeout: 20_000 }).toEqual(['fern', 'w1', 'w2'])
    await second.close()
    await settle(first)
    const scores = (list: { score: number | null }[]) => list.map((r) => r.score).sort()
    expect(scores((await athlete(first)).results)).toEqual([2700, 2800, 3000])
    expect(scores(doc(server).results)).toEqual([2700, 2800, 3000])
    expect(liveIds(server)).toEqual(['fern', 'w1', 'w2'])
    expect((await syncState(first)).conflicts).toEqual([])
  })

  test('in Reiter 1 entschieden, in Reiter 2 steht die Frage noch: der alte Knopf dreht die Entscheidung nicht um', async ({ browser }) => {
    const { server, b } = await pair(browser)
    await changeHere(b, (a) => ({ workouts: a.workouts.map((w) => (w.id === 'w1' ? { ...w, title: 'Hier', updatedAt: now() } : w)) }))
    const row = server.series.find((r) => r.entry_id === 'w1')!
    server.stamp(Object.assign(row, { payload: { ...(row.payload as object), title: 'Dort' }, device_id: 'fremd' }))
    await settle(b, '/profil')
    const second = await secondTab(b, '/profil')
    await expect(second.getByTestId('conflict-keep-local')).toBeVisible({ timeout: 20_000 })
    await second.waitForTimeout(4_000)
    await b.getByTestId('conflict-keep-server').click()
    await expect.poll(async () => (await syncState(b)).conflicts).toEqual([])
    const stale = second.getByTestId('conflict-keep-local')
    if (await stale.count()) await stale.click({ timeout: 2_000 }).catch(() => undefined)
    await second.close()
    await settle(b)
    const title = (await athlete(b)).workouts.find((w) => w.id === 'w1')!.title
    expect(title).toBe('Dort')
    expect((row.payload as { title: string }).title).toBe('Dort')
    expect((await syncState(b)).conflicts).toEqual([])
  })
})

// =============================================================================

test.describe('Abbruch mitten im Abgleich', () => {
  /** An der n-ten Datenanfrage verschwindet die Seite: davor (`arrived: false`) oder nach dem Schreiben auf dem Server. */
  for (const arrived of [false, true]) {
    test(`Seite bei jeder einzelnen Anfrage geschlossen (${arrived ? 'der Server hatte schon geschrieben' : 'der Server hat nichts bekommen'}): beide Seiten stimmen am Ende, Gelöschtes bleibt gelöscht`, async ({ browser }) => {
      test.setTimeout(420_000)
      const { server, a, b, contextB } = await pair(browser)
      let step = 0
      let finished = false
      for (; step < 14 && !finished; step++) {
        // Jede Runde: auf A Neues und eine Änderung, auf B Neues, eine Änderung und eine Löschung.
        await changeHere(a, (x) => ({ ...add(`a${step}`)(x), notes: `Notiz ${step}` }))
        await settle(a)
        await changeHere(b, (x) => {
          const gone = x.workouts.find((w) => w.id === `b${step - 1}`)
          return {
            workouts: [...x.workouts.filter((w) => w !== gone).map((w) => (w.id === 'w2' ? { ...w, title: `Runde ${step}`, updatedAt: now() } : w)), fresh(`b${step}`)],
            deletions: gone ? [...x.deletions, { area: 'workouts', id: gone.id, at: now(), n: 1, gone: true }] as StoredAthlete['deletions'] : x.deletions,
          }
        })
        let seen = 0
        let hit!: () => void
        const reached = new Promise<void>((r) => (hit = r))
        const target = step
        const handler = async (route: import('@playwright/test').Route) => {
          if (seen++ !== target) return route.fallback()
          if (arrived) {
            // Den Server arbeiten lassen, die Antwort aber nie zustellen.
            const fake = Object.create(route, { fulfill: { value: async () => undefined }, abort: { value: async () => undefined }, request: { value: () => route.request() } })
            await (server as unknown as { handle: (r: unknown, u: string) => Promise<void> }).handle(fake, USER)
          }
          hit()
        }
        await contextB.route(/\/rest\/v1\/(athlete_documents|athlete_series|sync_revisions|rpc\/push_series)/, handler)
        await b.goto('/', { waitUntil: 'domcontentloaded' })
        const outcome = await Promise.race([reached.then(() => 'getroffen'), b.waitForTimeout(7_000).then(() => 'durch')])
        // Kommt der Lauf mit weniger Anfragen aus, sind alle Stellen geprüft.
        if (outcome === 'durch') finished = true
        await b.goto('about:blank')
        await contextB.unroute(/\/rest\/v1\/(athlete_documents|athlete_series|sync_revisions|rpc\/push_series)/, handler)
        await settle(b)
        await settle(a)
        const expected = ['w1', 'w2', `b${step}`, ...Array.from({ length: step + 1 }, (_, i) => `a${i}`)].sort()
        for (const [name, page] of [['A', a], ['B', b]] as const) {
          const x = await athlete(page)
          expect(ids(x.workouts), `Anfrage ${step}, ${name}`).toEqual(expected)
          expect([x.workouts.find((w) => w.id === 'w2')!.title, x.notes], `Anfrage ${step}, ${name}`).toEqual([`Runde ${step}`, `Notiz ${step}`])
          expect((await syncState(page)).conflicts, `Anfrage ${step}, ${name}: keine Frage`).toEqual([])
        }
        expect(liveIds(server), `Anfrage ${step}, Server`).toEqual(expected)
      }
      expect(step, 'mindestens die sechs Stellen eines gewöhnlichen Laufs').toBeGreaterThanOrEqual(6)
      expect(finished, 'alle Stellen erreicht').toBe(true)
    })
  }
})

// =============================================================================

test.describe('Falsche Uhr', () => {
  for (const days of [-400, 400]) {
    test(`Uhr von B ${Math.abs(days)} Tage ${days < 0 ? 'nach' : 'vor'}: Neues, Geändertes und Gelöschtes gilt auf beiden, ohne Frage`, async ({ browser }) => {
      const server = new FakeServer()
      const a = (await device(browser, server, filledStore())).page
      await syncRun(a)
      const { page: b, context } = await device(browser, server, filledStore())
      await context.clock.install({ time: new Date(Date.now() + days * DAY_MS) })
      await syncRun(b, '/training')
      await b.getByRole('button', { name: /löschen: Erste Einheit/i }).first().click()
      await expect.poll(async () => ids((await athlete(b)).workouts)).toEqual(['w2'])
      const there = new Date(Date.now() + days * DAY_MS).toISOString()
      await changeHere(b, (x) => ({ workouts: [...x.workouts.map((w) => ({ ...w, title: 'Von B', updatedAt: there })), { ...workout('b1', 'Neu B'), createdAt: there, updatedAt: there }] }))
      await changeHere(a, add('a1'))
      await settle(b)
      await settle(a)
      await settle(b)
      for (const page of [a, b]) {
        expect((await athlete(page)).workouts.map((w) => [w.id, w.title]).sort()).toEqual([['a1', 'a1'], ['b1', 'Neu B'], ['w2', 'Von B']])
        expect((await syncState(page)).conflicts).toEqual([])
      }
      expect(liveIds(server)).toEqual(['a1', 'b1', 'w2'])
      // Und danach ändert A denselben Eintrag: die «jüngere» Zeit von B gewinnt nicht.
      await changeHere(a, (x) => ({ workouts: x.workouts.map((w) => (w.id === 'w2' ? { ...w, title: 'Zuletzt A', updatedAt: now() } : w)) }))
      await settle(a)
      await settle(b)
      expect((await athlete(b)).workouts.find((w) => w.id === 'w2')!.title).toBe('Zuletzt A')
    })
  }

  test('im Konto gelöschter Athlet, neues Gerät mit nachgehender Uhr hat unter derselben Kennung schon gemessen: nichts verschwindet still', async ({ browser }) => {
    const server = new FakeServer()
    await syncRun((await device(browser, server, filledStore())).page)
    server.bury('athlete-1')
    const past = new Date(Date.now() - 30 * DAY_MS).toISOString()
    const store = blankStore()
    store.athletes[0] = { ...store.athletes[0], name: 'Neu', createdAt: past, workouts: [{ ...workout('n1', 'Neu'), createdAt: past, updatedAt: past }] }
    const { page, context } = await device(browser, server, store)
    await context.clock.install({ time: new Date(Date.now() - 30 * DAY_MS) })
    await settle(page)
    const s = await storeOf(page)
    expect(s.athletes.flatMap((x) => ids(x.workouts))).toEqual(['n1'])
    const up = server.live('workout').some((r) => r.entry_id === 'n1')
    expect(up || (await syncState(page)).conflicts.length > 0, 'hochgeladen oder gefragt').toBe(true)
  })
})

// =============================================================================

test.describe('Über 1000 Einträge', () => {
  const day = (i: number) => new Date(Date.UTC(2018, 0, 1) + i * DAY_MS).toISOString().slice(0, 10)
  const slim = (i: number) => ({ id: `d${String(i).padStart(4, '0')}`, day: day(i), weightKg: 70 + (i % 10), sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: AT, updatedAt: AT }) as unknown as StoredAthlete['diary'][number]

  test('2300 Tage hoch, Antwort und Netz fallen zwischendrin aus; 1100 gelöscht: das zweite Gerät hat genau den Rest', async ({ browser }) => {
    test.setTimeout(300_000)
    const server = new FakeServer()
    const store = filledStore()
    store.athletes[0].diary = Array.from({ length: 2300 }, (_, i) => slim(i))
    const { page: a } = await device(browser, server, store)
    const isPush = (_m: string, url: string) => url.includes('push_series')
    let n = 0
    server.faults.push({ match: (m, u) => isPush(m, u) && ++n === 3, status: 'lost' }, { match: (m, u) => isPush(m, u) && n >= 3, status: 503 })
    await a.goto('/', { waitUntil: 'domcontentloaded' })
    await expect.poll(() => server.live('diary').length, { timeout: 30_000 }).toBeGreaterThan(300)
    await settle(a, '/', 90_000)
    await expect.poll(() => server.live('diary').length, { timeout: 60_000 }).toBe(2300)
    const b = (await device(browser, server, blankStore())).page
    await settle(b, '/', 60_000)
    expect((await athlete(b)).diary).toHaveLength(2300)
    await changeHere(b, (x) => {
      const gone = x.diary.filter((d) => d.id < 'd1100')
      return { diary: x.diary.filter((d) => d.id >= 'd1100'), deletions: [...x.deletions, ...gone.map((d) => ({ area: 'diary', id: d.id, at: now(), n: 1, gone: true }))] as StoredAthlete['deletions'] }
    })
    await settle(b, '/', 90_000)
    await settle(a, '/', 90_000)
    expect(server.days()).toHaveLength(1200)
    for (const page of [a, b]) {
      const x = await athlete(page)
      expect([x.diary.length, ids(x.diary)[0]]).toEqual([1200, 'd1100'])
      expect((await syncState(page)).conflicts).toEqual([])
    }
  })

  test('1100 Athleten: ein neues Gerät bekommt alle, danach wird nichts noch einmal geschrieben', async ({ browser }) => {
    test.setTimeout(300_000)
    const server = new FakeServer()
    const seed = (await device(browser, server, filledStore())).page
    await syncRun(seed)
    const base = server.documents[0]
    for (let i = 2; i <= 1100; i++) {
      const id = `p${String(i).padStart(4, '0')}`
      const document = { ...(base.document as object), id, name: `Person ${i}`, isSelf: false, results: [], audit: [] }
      server.documents.push(server.stamp({ ...base, athlete_id: id, document }))
    }
    const { page } = await device(browser, server, blankStore())
    await settle(page, '/', 120_000)
    const got = (await storeOf(page)).athletes
    expect(got).toHaveLength(1100)
    expect(new Set(got.map((x) => x.name)).size).toBe(1100)
    const writes = server.writes.length
    await settle(page, '/', 60_000)
    expect(server.writes.length).toBe(writes)
  })

  test('volle Liste der Löschmarken und nachgehende Uhr: eine neue Löschung geht nicht unter', async ({ browser }) => {
    const store = filledStore()
    store.athletes[0].deletions = Array.from({ length: 2000 }, (_, i) => ({ area: 'workouts', id: `alt${i}`, at: AT, n: 1, gone: true })) as StoredAthlete['deletions']
    const server = new FakeServer()
    const { page, context } = await device(browser, server, store)
    await context.clock.install({ time: new Date(Date.parse(AT) - 30 * DAY_MS) })
    await syncRun(page, '/training')
    await page.getByRole('button', { name: /löschen: Erste Einheit/i }).first().click()
    await expect.poll(async () => ids((await athlete(page)).workouts)).toEqual(['w2'])
    await settle(page)
    await settle(page)
    expect(ids((await athlete(page)).workouts), 'Gerät').toEqual(['w2'])
    expect(liveIds(server), 'Server').toEqual(['w2'])
  })

  test('mehr als 2000 Einträge auf einmal ohne Netz gelöscht: keiner kommt zurück', async ({ browser }) => {
    test.setTimeout(300_000)
    const server = new FakeServer()
    const store = filledStore()
    store.athletes[0].diary = Array.from({ length: 2300 }, (_, i) => slim(i))
    const { page } = await device(browser, server, store)
    await settle(page, '/', 60_000)
    await expect.poll(() => server.live('diary').length, { timeout: 60_000 }).toBe(2300)
    // So legen es `markDeletions` und `trackDays` ab: dieselben Funktionen, die jede Handlung in der App durchläuft.
    const { markDeletions } = await import('../src/domain/syncRecords')
    const { trackDays } = await import('../src/domain/trackDays')
    const before = await storeOf(page)
    const after = trackDays(before, markDeletions(before, { ...before, athletes: before.athletes.map((x) => ({ ...x, diary: x.diary.slice(2250) })) }), () => crypto.randomUUID())
    await page.evaluate((d) => localStorage.setItem('kydon.data.v1', JSON.stringify(d)), after)
    await settle(page, '/', 90_000)
    await settle(page, '/', 90_000)
    expect([(await athlete(page)).diary.length, server.days().length]).toEqual([50, 50])
  })
})
