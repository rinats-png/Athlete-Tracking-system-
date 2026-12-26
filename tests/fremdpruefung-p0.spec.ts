import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'
import { AI_CONSENT_VERSION } from '../supabase/functions/_shared/phrase'
import { AT, FakeServer, TRAINER, USER, blankStore, device, filledStore, freimachen, leaveAnyway, syncRun, syncState, versperren, settled } from './syncServer'

/**
 * Gegenfälle der Fremdprüfung P0 (Bericht: docs/sprint/FREMDPRUEFUNG-P0.md).
 * Rot heisst: der Fehler ist nachgestellt und noch offen.
 *
 * Gegen den nachgestellten Server; nur synthetische Daten. Belegt, was die App
 * tut und sendet, nicht das Verhalten der echten Datenbank.
 */

test.beforeEach(() => { test.setTimeout(120_000) })

const storeOf = (page: Page): Promise<StoredData> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') ?? '{"athletes":[]}'))

async function settle(page: Page, path = '/') {
  const before = (await syncState(page)).lastSyncedAt
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  await expect.poll(async () => (await syncState(page)).lastSyncedAt, { timeout: 25_000 }).not.toBe(before)
}

async function signOut(page: Page, atOnce?: (page: Page) => Promise<void>) {
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('button', { name: 'Abmelden', exact: true })).toBeVisible({ timeout: 20_000 })
  await atOnce?.(page)
  await page.getByRole('button', { name: 'Abmelden', exact: true }).click()
  await leaveAnyway(page)
}

async function signIn(page: Page) {
  await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 15_000 })
  await page.getByLabel('E-Mail').fill('pruef@baseline.test')
  await page.getByLabel('Passwort').fill('einLangesPasswort')
  await page.getByRole('button', { name: 'Anmelden' }).click()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.auth') != null), { timeout: 20_000 }).toBe(true)
  await settled(page)
  await page.waitForTimeout(500)
}

interface Sent { method: string; table: string; query: string; body: string }

/** Jede schreibende Anfrage an den Dienst; `answers` beantwortet Tabellen, die der Server nicht nachbildet. */
async function record(context: BrowserContext, answers: Record<string, (method: string) => unknown> = {}): Promise<Sent[]> {
  const sent: Sent[] = []
  await context.route('**/*.supabase.co/**', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const table = url.pathname.split('/').pop()!
    if (req.method() !== 'GET') sent.push({ method: req.method(), table, query: url.search, body: req.postData() ?? '' })
    const answer = answers[table]?.(req.method())
    if (answer === undefined) return route.fallback()
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(answer) })
  })
  return sent
}

/**
 * A arbeitet, gleicht ab und meldet sich ab; am selben Gerät meldet sich B an. Der Bestand von A lässt sich dabei
 * nicht beiseitelegen und liegt B im Weg, sonst wäre er seit K-043 gar nicht mehr da ({@link begin}).
 */
async function handOver(browser: Browser, store: StoredData, answers: Record<string, (method: string) => unknown> = {}, between?: (page: Page) => Promise<void>, atOnce?: (page: Page) => Promise<void>) {
  const server = new FakeServer()
  server.pools = { [USER]: USER, [TRAINER]: TRAINER }
  const { page, context } = await device(browser, server, store)
  await syncRun(page)
  await between?.(page)
  await versperren(page)
  await signOut(page, atOnce)
  await context.unroute('**/*.supabase.co/**')
  await server.attach(context, TRAINER)
  const sent = await record(context, answers)
  await signIn(page)
  return { server, page, context, sent }
}

/** Jetzt geht es: B macht sich Platz. */
async function begin(page: Page) {
  // Erst wenn der Versuch beim Start vergeblich war: sonst wechselt der Bestand von selbst, und es gibt nichts zu drücken.
  await expect(page.getByTestId('foreign-begin')).toBeVisible({ timeout: 20_000 })
  await freimachen(page)
  await page.getByTestId('foreign-begin').click()
  await expect.poll(async () => JSON.stringify(await storeOf(page).catch(() => 'Ada'))).not.toMatch(/Ada|Bea|MARKE-A/)
}

async function backToFirst(server: FakeServer, page: Page, context: BrowserContext) {
  await signOut(page)
  await context.unroute('**/*.supabase.co/**')
  await server.attach(context, USER)
  await signIn(page)
}

/** Laufender Plan über zwei Wochen, ab dem Montag dieser Woche. */
function block() {
  const monday = new Date(); monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7))
  const session = (day: number) => ({ id: `s${day}`, day, weekFrom: 1, weekTo: 2, kind: 'own', title: `Einheit ${day}`, blocks: [], note: '', ruleId: null, ruleVersion: null, primaryIntent: 'AEROBIC_BASE', evidenceStrength: null, evidenceSpecificity: null, plannedDurationMin: 45, highIntensity: false, retestMetric: '', coachModified: false, coachModificationReason: null })
  return { id: 'bf', name: 'Abo', family: 'hybrid', disciplineId: null, phase: 'BUILD', startDay: monday.toISOString().slice(0, 10), weeks: 2, retestMetrics: [], templateId: null, assignmentId: null, eventDay: null, sessions: [1, 3, 5].map(session), completions: [], libraryPlanId: null, libraryVersion: null, planVersion: 1, adjustments: [], moves: [], status: 'active', createdAt: AT, updatedAt: AT }
}

function withPlan(): StoredData {
  const store = filledStore()
  store.athletes[0].name = 'Ada'
  store.athletes[0].trainingBlocks = [block()] as unknown as StoredAthlete['trainingBlocks']
  return store
}

test.describe('Fremder Bestand: Nebenwege am Abgleich vorbei', () => {
  test('FP1 Kalender-Abo: der Plan von A geht nicht in das Abo von B', async ({ browser }) => {
    const { page, sent } = await handOver(browser, withPlan(), {
      calendar_feeds: (method) => (method === 'GET' ? { updated_at: AT, last_fetch_at: null } : [{ user_id: TRAINER }]),
    })
    // B öffnet den Plankalender; sein Abo besteht schon auf dem Server.
    await page.goto('/plan/kalender', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('foreign-store')).toBeVisible()
    // Seit der Bestand von A B nicht mehr gezeigt wird, sieht B hier auch den Plan nicht.
    await expect(page.getByTestId('cal-empty')).toContainText('Noch kein aktiver Plan')
    await page.waitForTimeout(19_000)
    expect((await storeOf(page)).athletes[0].trainingBlocks.length, 'A hat einen Plan').toBe(1)
    expect(sent.filter((s) => s.table === 'calendar_feeds').map((s) => `${s.method} ${s.query} ${s.body.includes('BEGIN:VEVENT') ? 'mit Terminen von A' : ''}`)).toEqual([])
  })

  test('FP2 Widerruf der KI-Einwilligung ohne Netz: er trifft nicht das Konto des Nächsten', async ({ browser }) => {
    const { page, sent } = await handOver(browser, filledStore(), { ai_consents: () => [] }, undefined, async (first) => {
      // A widerruft ohne Netz und meldet sich ab; der Widerruf wartet (`withdrawAiConsent`).
      await first.waitForTimeout(1_500)
      await first.evaluate((version) => localStorage.setItem('kydon.ai.consent.v1', JSON.stringify({ state: 'withdrawn', version, at: '2026-12-01T10:00:00.000Z', serverPending: true })), AI_CONSENT_VERSION)
    })
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(4_000)
    expect.soft(sent.filter((s) => s.table === 'ai_consents').map((s) => `${s.method} ${s.query}`), 'Widerruf im Konto von B').toEqual([])
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.ai.consent.v1') ?? '{}').serverPending), 'der Widerruf von A wartet weiter').toBe(true)
  })

  test('FP3 Push: Fälligkeiten von A werden nicht unter B gemeldet', async ({ browser }) => {
    const store = filledStore()
    Object.assign(store.athletes[0].profile, { remindersEnabled: true, competition: { name: 'Lauf', on: '2027-03-01' } })
    const { page, sent } = await handOver(browser, store, {}, (first) => first.evaluate(() => localStorage.setItem('kydon.push.v1', 'on')))
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(6_000)
    expect(sent.filter((s) => s.table.startsWith('push_')).map((s) => `${s.method} ${s.table} ${s.body}`)).toEqual([])
  })

  test('FP4 KI-Text: Werte von A gehen nicht unter der Einwilligung von B an die Funktion', async ({ browser }) => {
    const store = filledStore()
    store.athletes[0].name = 'Ada'
    const { page, sent } = await handOver(browser, store, { phrase: () => ({ text: 'x' }) })
    await page.evaluate((version) => localStorage.setItem('kydon.ai.consent.v1', JSON.stringify({ state: 'granted', version, at: '2026-12-01T10:00:00.000Z', serverPending: false })), AI_CONSENT_VERSION)
    await page.goto('/brief', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('foreign-store')).toBeVisible()
    const run = page.getByTestId('phrase-run')
    await page.waitForTimeout(2_000)
    if (await run.count()) { await run.first().click(); await page.waitForTimeout(3_000) }
    expect(sent.filter((s) => s.table === 'phrase').map((s) => s.body.slice(0, 200))).toEqual([])
  })
})

test('FP5 «Eigenen Bestand beginnen»: was A ohne Netz gelöscht hat, kommt für A nicht still zurück', async ({ browser }) => {
  const store = filledStore()
  store.athletes[0].name = 'Ada'
  store.athletes.push({ ...filledStore().athletes[0], id: 'b2', name: 'Bea', isSelf: false })
  store.role = 'coach'
  const { server, page, context } = await handOver(browser, store, {}, async (first) => {
    await first.goto('/profil', { waitUntil: 'domcontentloaded' })
    // Ohne Netz zum Dienst: die Löschung bleibt auf dem Gerät. Nach dem Wechsel antwortet der Server wieder (`attach`).
    await first.context().route('**/rest/v1/**', (r) => r.abort())
    await first.getByRole('button', { name: 'Athlet löschen' }).last().click()
    await first.getByRole('button', { name: 'Endgültig löschen', exact: true }).click()
    await expect.poll(async () => (await storeOf(first)).athletes.map((x) => x.id)).toEqual(['athlete-1'])
  })
  expect(server.documents.find((d) => d.athlete_id === 'b2')!.deleted_at ?? null, 'der Server weiss noch nichts').toBeNull()
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await begin(page)
  // B richtet sich ein und gleicht ab; dann kommt A zurück.
  const mine = blankStore()
  mine.athletes[0].name = 'Tomke'
  await page.evaluate((d) => { localStorage.setItem('kydon.data.v1', d); localStorage.setItem('kydon.mode', 'own') }, JSON.stringify(mine))
  await settle(page)
  await backToFirst(server, page, context)
  await settle(page)
  await expect.poll(async () => (await storeOf(page))?.athletes.map((x) => x.name) ?? [], { timeout: 25_000 }).toContain('Ada')
  await page.waitForTimeout(1_000)
  expect((await storeOf(page)).athletes.map((x) => x.name), 'der Abgleich hat geholt').toContain('Ada')
  const back = (await storeOf(page)).athletes.some((x) => x.id === 'b2')
  const asked = (await syncState(page)).conflicts.includes('b2')
  expect(back && !asked, 'Bea ist wieder da, ohne Frage').toBe(false)
  expect(server.documents.find((d) => d.athlete_id === 'b2')!.deleted_at ?? null, 'die Löschung kommt jetzt an').not.toBeNull()
})

test('FP6 Trainer: der Athlet wird anderswo gelöscht, während seine Messung eingegeben wird — sie landet nicht bei einem anderen', async ({ browser }) => {
  const store = filledStore()
  Object.assign(store.athletes[0], { name: 'Ada', results: [] })
  store.athletes.push({ ...filledStore().athletes[0], id: 'b2', name: 'Bea', isSelf: false, results: [], workouts: [] })
  store.role = 'coach'
  store.activeAthleteId = 'b2'
  const server = new FakeServer()
  const { page } = await device(browser, server, store)
  await syncRun(page)
  await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await page.getByLabel(/^Distanz/).fill('2222')
  server.bury('b2')
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect.poll(async () => (await storeOf(page)).athletes.map((a) => a.id), { timeout: 20_000 }).toEqual(['athlete-1'])
  await page.waitForTimeout(500)
  const field = page.getByLabel(/^Distanz/)
  const still = (await field.count()) ? await field.inputValue() : ''
  if (still === '2222') await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await page.waitForTimeout(1_000)
  expect((await storeOf(page)).athletes.map((a) => [a.name, a.results.map((r) => r.score)]), 'Beas Messung bei Ada').toEqual([['Ada', []]])
})

test('FP7 ohne Neuladen nach dem Anmelden: die erste Messung von B liegt für B da, nicht für A', async ({ browser }) => {
  const { page } = await handOver(browser, filledStore())
  // Kein `goto`: weiter in derselben Seite, wie ein Mensch.
  await expect(page.getByTestId('foreign-store')).toBeVisible({ timeout: 20_000 })
  expect(await page.getByTestId('foreign-store').getAttribute('data-foreign')).toBe('store')
})

test('FP8 nach «Eigenen Bestand beginnen» steht ausser auf dem Platz von A nichts mehr von A auf dem Gerät', async ({ browser }) => {
  const store = withPlan()
  store.athletes[0].notes = 'MARKE-A'
  const { page } = await handOver(browser, store, {}, async (page) => {
    // Zweitschriften früherer Fassungen der App: auch sie sind von A.
    await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('kydon'); o.onsuccess = () => r(o.result) })
      const tx = db.transaction('snapshots', 'readwrite')
      for (const key of ['current', 'current:52']) tx.objectStore('snapshots').put({ savedAt: '2026-12-01T08:00:00.000Z', data: { notes: 'MARKE-A' } }, key)
      await new Promise<void>((r) => { tx.oncomplete = () => r() })
      db.close()
    })
  })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await begin(page)
  await page.waitForTimeout(3_000)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3_000)
  const left = await page.evaluate(async () => {
    const found: string[] = []
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (localStorage.getItem(k)!.includes('MARKE-A')) found.push(k) }
    const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('kydon'); o.onsuccess = () => r(o.result) })
    for (const name of [...db.objectStoreNames]) {
      const os = db.transaction(name).objectStore(name)
      const [keys, values] = await Promise.all([new Promise<IDBValidKey[]>((r) => { const g = os.getAllKeys(); g.onsuccess = () => r(g.result) }), new Promise<unknown[]>((r) => { const g = os.getAll(); g.onsuccess = () => r(g.result) })])
      keys.forEach((k, i) => { if (JSON.stringify(values[i])?.includes('MARKE-A')) found.push(`${name}/${String(k)}`) })
    }
    db.close()
    return found
  })
  expect(left).toEqual([`snapshots/parked:${USER}`])
})

test('FP9 zwei Reiter: im zweiten wird der Athlet gelöscht, der im ersten gerade misst — sein Wert landet nicht bei einem anderen', async ({ browser }) => {
  const store = filledStore()
  Object.assign(store.athletes[0], { name: 'Ada', results: [] })
  store.athletes.push({ ...filledStore().athletes[0], id: 'b2', name: 'Bea', isSelf: false, results: [], workouts: [] })
  store.role = 'coach'
  store.activeAthleteId = 'b2'
  const server = new FakeServer()
  const { page, context } = await device(browser, server, store, { 'kydon.sync.enabled': 'off' })
  await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await page.getByLabel(/^Distanz/).fill('2222')
  const other = await context.newPage()
  await other.addInitScript(() => sessionStorage.setItem('geraet', '1'))
  await other.goto('/profil', { waitUntil: 'domcontentloaded' })
  await other.getByRole('button', { name: 'Athlet löschen' }).last().click()
  await other.getByRole('button', { name: 'Endgültig löschen', exact: true }).click()
  await expect.poll(async () => (await storeOf(page)).athletes.length).toBe(1)
  await page.waitForTimeout(500)
  const save = page.getByRole('button', { name: 'Ergebnis speichern' })
  if ((await save.count()) && (await page.getByLabel(/^Distanz/).inputValue()) === '2222' && (await save.isEnabled())) await save.click()
  await page.waitForTimeout(1_000)
  expect((await storeOf(page)).athletes.map((a) => [a.id, a.results.map((r) => r.score)]).filter(([, r]) => (r as number[]).length > 0), 'Wert eines Gelöschten bei einem anderen').toEqual([])
})

const LAUF = 'Activity ID,Activity Date,Activity Name,Activity Type,Elapsed Time,Distance,Max Heart Rate,Activity Gear,Elapsed Time,Moving Time,Distance,Elevation Gain,Max Heart Rate,Average Heart Rate,Average Cadence,Calories\n1,"Sep 27, 2026, 6:02:11 AM",Morgenlauf,Run,3000,10.5,171,,3000,2900,10500.0,85.0,171,148,86,720'

const keptOf = (page: Page, user: string) =>
  page.evaluate((user) => (JSON.parse(localStorage.getItem('kydon.unsent.v1') ?? '[]') as { user: string }[]).filter((c) => c.user === user).length, user)

test.describe('Fremder Bestand: weitere Schreibwege', () => {
  test('FP10 Läufe einlesen: abgewiesen und für B aufbewahrt, aber nicht als übernommen gemeldet', async ({ browser }) => {
    const { page } = await handOver(browser, withPlan())
    const before = await storeOf(page)
    await page.goto('/analyse/laeufe', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('runs-file').setInputFiles({ name: 'activities.csv', mimeType: 'text/csv', buffer: Buffer.from(LAUF, 'utf-8') })
    await page.getByTestId('runs-apply').click()
    await expect(page.getByTestId('foreign-refused')).toBeVisible()
    expect((await storeOf(page)).athletes[0].activities, 'Bestand von A').toEqual(before.athletes[0].activities)
    await expect.poll(() => keptOf(page, TRAINER), { message: 'für B aufbewahrt' }).toBeGreaterThan(0)
    await expect(page.getByTestId('runs-added'), 'Meldung «neue Einheiten»').not.toContainText('1 neue')
  })

  test('FP11 Plan vom Trainer: im fremden Bestand nicht auf dem Server annehmen, was hier nicht gespeichert wird', async ({ browser }) => {
    const id = '11111111-2222-4333-8444-555555555555'
    const payload = { format: 'kydon-plan', version: 1, name: 'Vom Trainer', weeks: 4, phase: 'BUILD', sessions: [{ day: 2, intent: 'MAX_STRENGTH', title: 'Beine', note: '', minutes: 60, ruleId: null, exercises: [] }] }
    const offer = { id, athlete_id: 'ath-1', name: 'Vom Trainer', status: 'offered', share_done: false, share_results: false, share_hr: false, created_at: AT, payload }
    const store = withPlan()
    store.athletes[0].trainingBlocks = []
    const { page, sent } = await handOver(browser, store, { plan_assignments: () => [offer], respond_plan_assignment: () => true })
    await page.goto('/plan', { waitUntil: 'domcontentloaded' })
    await page.getByTestId(`offer-open-${id}`).click()
    const accept = page.getByTestId(`offer-accept-${id}`)
    if (await accept.isEnabled()) await accept.click()
    await page.waitForTimeout(1_500)
    expect((await storeOf(page)).athletes[0].trainingBlocks, 'Bestand von A').toEqual([])
    expect.soft(await keptOf(page, TRAINER), 'der Plan liegt wenigstens als Sicherung für B da').toBeGreaterThan(0)
    expect(sent.filter((s) => s.table === 'respond_plan_assignment').map((s) => s.body), 'Annahme auf dem Server').toEqual([])
  })
})

function twoAthletes(): StoredData {
  const store = filledStore()
  const none = { results: [], workouts: [], diary: [] }
  Object.assign(store.athletes[0], { name: 'Ada', ...none })
  store.athletes.push({ ...filledStore().athletes[0], id: 'b2', name: 'Bea', isSelf: false, ...none })
  store.role = 'coach'
  store.activeAthleteId = 'b2'
  return store
}

/** Wie viele Einheiten bei wem liegen: [Tagebuch, Training]. */
const sessionsOf = async (page: Page) =>
  Object.fromEntries((await storeOf(page)).athletes.map((a) => [a.name, [a.diary.flatMap((d) => d.sessions).length, a.workouts.length]]))

async function switchTo(page: Page, from: string, to: string) {
  await page.getByRole('button', { name: from, exact: true }).first().click()
  await page.getByRole('option', { name: new RegExp(`^${to}`) }).click()
  await expect.poll(async () => (await storeOf(page)).activeAthleteId).toBe(to === 'Ada' ? 'athlete-1' : 'b2')
}

async function openSession(page: Page) {
  await page.goto('/training', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Neue Einheit' }).click()
  await page.getByLabel('Übung hinzufügen').fill('knie')
  await page.getByRole('option', { name: /Kniebeuge \(Langhantel\)/ }).click()
  await page.getByLabel('Satz 1: Gewicht').fill('100')
}

test.describe('Trainer: offene Eingabe, während sich der Athlet ändert', () => {
  test('FP12 laufende Einheit für Bea, dazwischen zu Ada gewechselt: sie wird nicht bei Ada gespeichert', async ({ browser }) => {
    const { page } = await device(browser, new FakeServer(), twoAthletes(), { 'kydon.sync.enabled': 'off' })
    await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('free-search').fill('Kniebeuge')
    await page.getByTestId('free-add-EX_STR_BAR_001_KNIEBEUGE').click()
    await page.getByTestId('free-build-start').click()
    await page.getByTestId('setlog-stage-close').click()
    await page.getByTestId('setlog-focus-weightKg').fill('100')
    await page.getByTestId('setlog-focus-reps').fill('5')
    await page.getByTestId('setlog-done-set').click()
    await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await switchTo(page, 'Bea', 'Ada')
    await page.getByTestId('active-workout-back').click()
    await page.getByTestId('free-rpe-7').click()
    await page.getByTestId('free-save').click()
    await expect(page.getByTestId('workout-summary')).toBeVisible()
    expect((await sessionsOf(page)).Ada, 'Beas Einheit bei Ada').toEqual([0, 0])
  })

  test('FP13 offener Trainingseintrag für Bea, sie wird anderswo gelöscht: er landet nicht bei Ada', async ({ browser }) => {
    const server = new FakeServer()
    const { page } = await device(browser, server, twoAthletes())
    await syncRun(page)
    await openSession(page)
    server.bury('b2')
    await page.evaluate(() => window.dispatchEvent(new Event('online')))
    await expect.poll(async () => (await storeOf(page)).athletes.map((a) => a.id), { timeout: 20_000 }).toEqual(['athlete-1'])
    await page.waitForTimeout(500)
    const save = page.getByRole('button', { name: 'Einheit speichern' })
    if (await save.count()) await save.click()
    await page.waitForTimeout(500)
    expect(await sessionsOf(page), 'Beas Einheit bei Ada').toEqual({ Ada: [0, 0] })
  })

  test('FP14 offener Trainingseintrag für Bea, oben zu Ada gewechselt: er wird nicht bei Ada gespeichert', async ({ browser }) => {
    const { page } = await device(browser, new FakeServer(), twoAthletes(), { 'kydon.sync.enabled': 'off' })
    await openSession(page)
    await switchTo(page, 'Bea', 'Ada')
    const save = page.getByRole('button', { name: 'Einheit speichern' })
    if (await save.count()) await save.click()
    await page.waitForTimeout(500)
    expect((await sessionsOf(page)).Ada, 'Beas Einheit bei Ada').toEqual([0, 0])
  })

  test('FP15 offene Testeingabe für Bea, oben zu Ada gewechselt: der Wert wird nicht bei Ada gespeichert', async ({ browser }) => {
    const { page } = await device(browser, new FakeServer(), twoAthletes(), { 'kydon.sync.enabled': 'off' })
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/^Distanz/).fill('2222')
    await switchTo(page, 'Bea', 'Ada')
    const save = page.getByRole('button', { name: 'Ergebnis speichern' })
    if ((await save.count()) && (await page.getByLabel(/^Distanz/).inputValue()) === '2222' && (await save.isEnabled())) await save.click()
    await page.waitForTimeout(1_000)
    expect((await storeOf(page)).athletes.map((a) => [a.name, a.results.map((r) => r.score)]), 'Beas Wert bei Ada').toEqual([['Ada', []], ['Bea', []]])
  })
})
