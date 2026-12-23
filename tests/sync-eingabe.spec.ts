import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { PLAN_OFF_REASON, PLAN_ON, stubSession } from './helpers'
import { emptyAthlete, emptyData, parseStoredData } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'
import { GONE_NOTE_HOURS, NOBODY, begunFor, departed, handedBack, noteGone, recalledGone, shownStore, type GoneNote } from '../src/domain/goneAthletes'
import { AT, FakeServer, TRAINER, USER, blankStore, device, syncRun, syncState } from './syncServer'

/**
 * Eine Eingabe gehört der Person, für die sie begonnen wurde, und dem Konto,
 * unter dem sie begonnen wurde: auch wenn sie erst fertig wird, nachdem der
 * Bildschirm schon jemand anderen zeigt, und auch nach einem Neuladen. Was im
 * Fenster eines früheren Kontos steht, ist verdeckt und bleibt erhalten.
 *
 * Gegen den gefälschten Server aus `syncServer.ts`. Nur synthetische Daten.
 */

test.beforeEach(() => { test.setTimeout(120_000) })

const person = (id: string, name: string): StoredAthlete => {
  const a = emptyAthlete(id)
  return { ...a, name, isSelf: false, createdAt: AT, profile: { ...a.profile, sex: 'female', birthDate: '1998-04-02', onboardingCompletedAt: AT }, consent: { grantedAt: AT, grantedBy: name, forMinor: false, withdrawnAt: null } }
}
function coach(change: (d: StoredData) => void = () => undefined): StoredData {
  const store: StoredData = { ...emptyData(), role: 'coach', athletes: [person('ada', 'Ada'), person('bea', 'Bea')], activeAthleteId: 'bea' }
  change(store)
  const parsed = parseStoredData(JSON.parse(JSON.stringify(store)))
  expect(parsed.report.rejected).toEqual([])
  return parsed.data!
}

const storeOf = (page: Page): Promise<StoredData> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))
const scores = async (page: Page) => Object.fromEntries((await storeOf(page)).athletes.map((a) => [a.id, a.results.map((r) => r.score)]))
const copies = (page: Page): Promise<{ user: string; data: StoredData }[]> =>
  page.evaluate(async () => {
    const list = JSON.parse(localStorage.getItem('kydon.unsent.v1') ?? '[]') as { at: string; user: string }[]
    const db = await new Promise<IDBDatabase>((ok) => { const o = indexedDB.open('kydon'); o.onsuccess = () => ok(o.result) })
    const out = []
    for (const c of list) out.push({ user: c.user, data: await new Promise((ok) => { const g = db.transaction('snapshots').objectStore('snapshots').get(`unsent:${c.at}`); g.onsuccess = () => ok(g.result) }) })
    db.close()
    return out as never
  })
const field = (page: Page) => page.getByLabel(/^Distanz/)
const save = (page: Page) => page.getByRole('button', { name: 'Ergebnis speichern' })

async function opened(browser: Browser, path: string, store = coach(), extra: Record<string, string> = {}) {
  const server = new FakeServer()
  server.pools = { [USER]: USER, [TRAINER]: TRAINER }
  const { page, context } = await device(browser, server, store, extra)
  await syncRun(page)
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  return { server, page, context }
}

async function goneElsewhere(page: Page, server: FakeServer, id = 'bea') {
  // Der Lauf beim Öffnen soll durch sein, sonst träfe er mitten hinein.
  await page.waitForTimeout(4_000)
  server.bury(id)
  const before = (await syncState(page)).lastSyncedAt
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect.poll(async () => (await syncState(page)).lastSyncedAt !== before, { timeout: 20_000 }).toBe(true)
  await expect.poll(async () => (await storeOf(page)).athletes.map((a) => a.id)).not.toContain(id)
}

/** In der Kopfzeile jemand anderen wählen. */
async function choose(page: Page, name: string) {
  const open = page.locator('header button[aria-haspopup=listbox]')
  await open.click()
  await page.locator('header').getByRole('option', { name: new RegExp(name) }).click()
  await expect(open).toContainText(name)
}

// =============================================================================

test.describe('Die Eingabe wird fertig, nachdem jemand anderes gewählt ist', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)

  const PLAN = JSON.stringify({ format: 'kydon-plan', version: 1, name: 'Beas Plan', weeks: 6, phase: 'BUILD', sessions: [{ day: 1, intent: 'AEROBIC_BASE', title: 'Lauf' }] })
  /** Das Gerät liest die Datei erst, wenn der Prüffall es sagt. */
  async function slowFile(page: Page) {
    await page.evaluate(() => {
      const w = window as unknown as { weiter: () => void }
      const open = new Promise<void>((ok) => (w.weiter = ok))
      const text = File.prototype.text
      File.prototype.text = async function () { await open; return text.call(this) }
    })
    await page.getByTestId('plan-import-input').setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(PLAN) })
  }
  const plans = async (page: Page) => Object.fromEntries((await storeOf(page)).athletes.map((a) => [a.id, a.trainingBlocks.map((b) => b.name)]))

  test('der eingelesene Plan kommt zu Bea; gezeigt wird weiter Ada', async ({ browser }) => {
    const { page } = await opened(browser, '/plan/eigen')
    await slowFile(page)
    await choose(page, 'Ada')
    await page.evaluate(() => (window as unknown as { weiter: () => void }).weiter())
    await expect.poll(async () => Object.values(await plans(page)).flat()).toEqual(['Beas Plan'])
    expect(await plans(page)).toEqual({ ada: [], bea: ['Beas Plan'] })
    await expect(page.locator('header button[aria-haspopup=listbox]')).toContainText('Ada')
    expect((await storeOf(page)).activeAthleteId).toBe('ada')
  })

  test('ist Bea inzwischen gelöscht, wird daraus eine Sicherung', async ({ browser }) => {
    const { page, server } = await opened(browser, '/plan/eigen')
    await slowFile(page)
    await choose(page, 'Ada')
    await goneElsewhere(page, server)
    await page.evaluate(() => (window as unknown as { weiter: () => void }).weiter())
    await expect.poll(async () => (await copies(page)).length, { timeout: 15_000 }).toBe(1)
    expect((await copies(page))[0].data.athletes.map((a) => [a.id, a.trainingBlocks.map((b) => b.name)])).toEqual([['bea', ['Beas Plan']]])
    expect(await plans(page)).toEqual({ ada: [] })
  })
})

// =============================================================================

test.describe('Fenster des früheren Kontos', () => {
  const signedIn = (page: Page, user: string) => page.evaluate((s) => localStorage.setItem('kydon.auth', s), JSON.stringify(stubSession(undefined, user)))
  /** Der Bestand auf dem Gerät ist jetzt der dieses Kontos. */
  const belongsTo = (page: Page, user: string) => page.evaluate((user) => {
    localStorage.setItem('kydon.sync.user', user)
    localStorage.setItem('kydon.sync.v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('kydon.sync.v1') ?? '{}'), pool: user }))
  }, user)
  /** Ein weiteres Fenster, in dem sich jemand anmeldet, ohne dass dort die App läuft. */
  async function door(context: BrowserContext) {
    const page = await context.newPage()
    await page.addInitScript(() => sessionStorage.setItem('geraet', '1'))
    await page.goto('/third-party-notices.txt', { waitUntil: 'domcontentloaded' })
    return page
  }
  const cover = (page: Page) => page.getByTestId('window-cover')
  const seen = (page: Page) => page.evaluate(() => document.body.innerText)

  test('verdeckt, sobald sich ein anderes Konto anmeldet; die Eingabe bleibt und gehört danach weiter Bea', async ({ browser }) => {
    const { page, context } = await opened(browser, '/tests/cooper_12min')
    await field(page).fill('2222')
    const other = await door(context)
    await signedIn(other, TRAINER)
    await expect(cover(page)).toBeVisible()
    await expect(cover(page)).toContainText('frühere Konto')
    await expect(field(page)).toBeHidden()
    await expect(field(page)).toHaveValue('2222')
    expect(await seen(page)).not.toMatch(/Ada|Bea|Distanz/)
    await signedIn(other, USER)
    await expect(cover(page)).toHaveCount(0)
    await expect(field(page)).toHaveValue('2222')
    await save(page).click()
    await expect.poll(() => scores(page)).toEqual({ ada: [], bea: [2222] })
  })

  test('auch ein offener Dialog ist verdeckt, und die Tastatur kommt nicht dahinter', async ({ browser }) => {
    const { page, context } = await opened(browser, '/profil')
    await page.getByRole('button', { name: 'Athlet löschen' }).last().click()
    await expect(page.getByRole('button', { name: 'Endgültig löschen', exact: true })).toBeVisible()
    await signedIn(await door(context), TRAINER)
    await expect(cover(page)).toBeVisible()
    expect(await seen(page)).not.toMatch(/Ada|Bea|Endgültig/)
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab')
      expect(await page.evaluate(() => { const a = document.activeElement; return !a || a === document.body || a.closest('[data-cover]') != null })).toBe(true)
    }
    await page.keyboard.press('Enter')
    expect((await storeOf(page)).athletes.map((a) => a.id)).toEqual(['ada', 'bea'])
  })

  test('hat das andere Konto inzwischen eigene Daten begonnen, bleibt verdeckt, bis der eigene Bestand wieder da ist; Beas Wert bleibt ihrer', async ({ browser }) => {
    const { page, context } = await opened(browser, '/tests/cooper_12min')
    await field(page).fill('2222')
    const other = await door(context)
    await signedIn(other, TRAINER)
    await expect(cover(page)).toBeVisible()
    const mine = blankStore()
    Object.assign(mine.athletes[0], { name: 'Tomke' })
    const ours = JSON.stringify(await storeOf(page))
    await belongsTo(other, TRAINER)
    await other.evaluate((store) => localStorage.setItem('kydon.data.v1', store), JSON.stringify(mine))
    await page.waitForTimeout(500)
    expect(await seen(page)).not.toMatch(/Ada|Bea|Tomke/)
    // Das Konto ist zurück, sein Bestand noch nicht: Auf dem Gerät liegt Tomkes.
    await signedIn(other, USER)
    await page.waitForTimeout(1_000)
    await expect(cover(page)).toBeVisible()
    expect(await seen(page)).not.toMatch(/Ada|Bea|Tomke/)
    expect((await storeOf(page)).athletes.map((a) => [a.name, a.results.length])).toEqual([['Tomke', 0]])
    // Der Platzwechsel (`parkedStore.ts`) räumt ihn wieder ein.
    await other.evaluate((store) => localStorage.setItem('kydon.data.v1', store), ours)
    await belongsTo(other, USER)
    await expect(cover(page)).toHaveCount(0)
    await expect(field(page)).toHaveValue('2222')
    await save(page).click()
    await expect.poll(() => scores(page)).toEqual({ ada: [], bea: [2222] })
  })

  test('angefangene Gruppenwerte sieht das nächste Konto im selben Reiter nicht', async ({ browser }) => {
    const { page } = await opened(browser, '/trainer/gruppentest?test=grip_strength')
    await page.getByLabel('Bea', { exact: true }).fill('44')
    // Dieselben Kennungen kommen vor: «athlete-1» heisst der erste auf jedem Gerät.
    await signedIn(page, TRAINER)
    await belongsTo(page, TRAINER)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByLabel('Bea', { exact: true })).toHaveValue('')
    await signedIn(page, USER)
    await belongsTo(page, USER)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByLabel('Bea', { exact: true })).toHaveValue('44')
  })
})

// =============================================================================

test.describe('Nach einem Neuladen', () => {
  test('Gruppentest, gewählt ist Ada: Beas Zeile bleibt, ihr Wert wird eine Sicherung mit ihrem Namen', async ({ browser }) => {
    const { server, page } = await opened(browser, '/trainer/gruppentest?test=grip_strength', coach((d) => { d.activeAthleteId = 'ada' }))
    const bea = page.getByLabel('Bea', { exact: true })
    await page.getByLabel('Ada', { exact: true }).fill('40')
    await bea.fill('44')
    await goneElsewhere(page, server)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(bea).toHaveValue('44')
    await page.getByRole('button', { name: /Werte speichern/ }).click()
    await expect.poll(() => scores(page)).toEqual({ ada: [40] })
    await expect.poll(async () => (await copies(page)).flatMap((c) => c.data.athletes.map((a) => [a.id, a.name, a.results.map((r) => r.score)]))).toEqual([['bea', 'Bea', [44]]])
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('sync-unsent-who')).toHaveText('Für: Bea')
  })

  test('nach «Weiter» kommt der Hinweis nicht wieder', async ({ browser }) => {
    const { server, page } = await opened(browser, '/tests/cooper_12min')
    await goneElsewhere(page, server)
    await page.getByTestId('gone-next').click()
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(field(page)).toBeVisible()
    await page.waitForTimeout(1_000)
    await expect(page.getByTestId('gone-person')).toHaveCount(0)
  })

  test('hier selbst gelöscht: kein Hinweis und kein Vermerk', async ({ browser }) => {
    const { page } = await opened(browser, '/profil')
    await page.getByRole('button', { name: 'Athlet löschen' }).last().click()
    await page.getByRole('button', { name: 'Endgültig löschen', exact: true }).click()
    await expect.poll(async () => (await storeOf(page)).athletes.length).toBe(1)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(1_500)
    await expect(page.getByTestId('gone-person')).toHaveCount(0)
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('kydon.gone.')))).toEqual([])
  })
})

// =============================================================================

test.describe('Laufende Einheit', () => {
  const active = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.workout.active.v1') ?? 'null') as { athleteId?: string } | null)
  async function clock(page: Page) {
    await page.getByTestId('clock-preset-tabata').click()
    await page.getByTestId('clock-start').click()
    await expect.poll(async () => (await active(page))?.athleteId).toBeTruthy()
  }

  test('Bea ist gelöscht und es geht mit Ada weiter: ihre Einheit wird gesichert und nicht Ada angeboten', async ({ browser }) => {
    const { server, page } = await opened(browser, '/plan/uhr')
    await clock(page)
    await page.waitForTimeout(2_000)
    await goneElsewhere(page, server)
    // Unter einer Minute ohne Satz gibt es nichts zu sichern.
    await page.evaluate(() => {
      const w = JSON.parse(localStorage.getItem('kydon.workout.active.v1')!) as { startedAt: number }
      localStorage.setItem('kydon.workout.active.v1', JSON.stringify({ ...w, startedAt: w.startedAt - 300_000 }))
    })
    // Die laufende Uhr verdeckt den Hinweis; auf jeder anderen Seite steht er.
    await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('gone-next').click()
    await expect.poll(async () => (await copies(page)).flatMap((c) => c.data.athletes.map((a) => a.id)), { timeout: 20_000 }).toEqual(['bea'])
    await expect.poll(() => active(page)).toBeNull()
    await page.goto('/plan/uhr', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('clock-start')).toBeVisible()
    await expect(page.getByTestId('clock-run')).toHaveCount(0)
    const ada = (await storeOf(page)).athletes[0]
    expect([ada.id, ada.diary.length, ada.workouts.length]).toEqual(['ada', 0, 0])
  })

  // Nach drei Sekunden sucht die App nach Einheiten, deren Person es nicht mehr gibt.
  for (const [netz, wartenMs] of [['schnell', 0], ['langsam', 4_000]] as const) test(`auf einem frischen Gerät begonnen, dann kommt ${netz} die eine Person: die Einheit ist ihre`, async ({ browser }) => {
    const server = new FakeServer()
    await syncRun((await device(browser, server, coach((d) => { d.athletes = [d.athletes[1]] }))).page)
    const { page } = await device(browser, server, { ...blankStore(), role: 'coach' })
    const holding = server.hold((m, url) => m === 'GET' && url.includes('athlete_documents'))
    await page.goto('/plan/uhr', { waitUntil: 'domcontentloaded' })
    await clock(page)
    await holding.reached
    await page.waitForTimeout(wartenMs)
    holding.release()
    await expect.poll(async () => (await storeOf(page)).athletes.map((a) => a.id), { timeout: 20_000 }).toEqual(['bea'])
    await expect.poll(async () => (await active(page))?.athleteId).toBe('bea')
    await page.waitForTimeout(4_000)
    expect((await active(page))?.athleteId, 'sie läuft weiter').toBe('bea')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('clock-run')).toBeVisible()
  })
})

// =============================================================================

test.describe('Bildschirme, auf denen die Person gewählt wird', () => {
  test('Wochenbericht: Satz und Häkchen für Bea stehen nicht unter Adas Bericht', async ({ browser }) => {
    const { page } = await opened(browser, '/trainer/wochenbericht')
    const who = page.getByTestId('report-athlete')
    await who.selectOption('bea')
    await page.getByTestId('report-note').fill('Knie schonen')
    await page.getByTestId('report-checked').check()
    await expect(page.getByTestId('report-copy')).toBeEnabled()
    await who.selectOption('ada')
    await expect(page.getByTestId('report-note')).toHaveValue('')
    await expect(page.getByTestId('report-note-text')).toHaveCount(0)
    await expect(page.getByTestId('report-copy')).toBeDisabled()
    await who.selectOption('bea')
    await expect(page.getByTestId('report-note')).toHaveValue('Knie schonen')
  })

  test('Wochenbericht: verschwindet Bea, steht ihr Satz nicht unter Adas Bericht', async ({ browser }) => {
    const { page, server } = await opened(browser, '/trainer/wochenbericht', coach((d) => { d.activeAthleteId = 'ada' }))
    await page.getByTestId('report-athlete').selectOption('bea')
    await page.getByTestId('report-note').fill('Knie schonen')
    await page.getByTestId('report-checked').check()
    await goneElsewhere(page, server)
    await expect(page.getByTestId('report-athlete')).toHaveValue('ada')
    await expect(page.getByTestId('report-body')).not.toContainText('Knie schonen')
    await expect(page.getByTestId('report-copy')).toBeDisabled()
  })

  test('CSV-Import: verschwindet Bea, wird ihre Datei nach «Weiter» nicht Ada angeboten', async ({ browser }) => {
    const { page, server } = await opened(browser, '/profil/import')
    const take = page.locator('main').getByRole('button', { name: /übernehmen|importieren/i })
    await page.locator('main input[type=file]').setInputFiles({ name: 'w.csv', mimeType: 'text/csv', buffer: Buffer.from('Datum;Griffkraft\n2026-12-01;52\n') })
    await expect(take.first()).toBeVisible()
    await goneElsewhere(page, server)
    await page.getByTestId('gone-next').click()
    await expect(page.getByTestId('gone-person')).toHaveCount(0)
    await expect(take).toHaveCount(0)
    expect(await scores(page)).toEqual({ ada: [] })
  })
})

// =============================================================================

test.describe('Rechenregeln (domain/goneAthletes)', () => {
  const store = coach()
  const after: StoredData = { ...store, athletes: [store.athletes[0]], activeAthleteId: 'ada' }
  const NOTHING: GoneNote = { shown: null, people: [], renamed: [] }
  const T0 = '2026-12-23T08:00:00.000Z'
  const later = (h: number) => new Date(Date.parse(T0) + h * 3_600_000).toISOString()

  test('der Vermerk überlebt das Neuladen, aber keine zwei Tage und keine Rückkehr', () => {
    const gone = departed(NOBODY, store, after)
    const note = noteGone(NOTHING, NOBODY, gone, T0)
    expect(shownStore(after, recalledGone(note, after, later(1))).activeAthleteId).toBe('bea')
    expect(recalledGone(note, after, later(GONE_NOTE_HOURS))).toBe(NOBODY)
    expect(recalledGone(note, store, later(1))).toBe(NOBODY)
  })

  test('im Vermerk steht nur, wer es ist und was eine Messung zum Einordnen braucht', () => {
    const full = coach((d) => { Object.assign(d.athletes[1], { notes: 'vertraulich' }); d.athletes[1].profile.heightCm = 171 })
    const note = noteGone(NOTHING, NOBODY, departed(NOBODY, full, after), T0)
    expect(note.people.map((p) => p.person.name)).toEqual(['Bea'])
    expect(JSON.stringify(note)).not.toMatch(/vertraulich|171/)
  })

  test('geht der ganze Bestand, hält das Gerät von niemandem etwas fest', () => {
    expect(noteGone(NOTHING, NOBODY, departed(NOBODY, store, after, true), T0)).toEqual(NOTHING)
  })

  test('ein Reiter, der weitergeht, nimmt dem anderen den Hinweis nicht weg', () => {
    const shown = departed(NOBODY, store, after)
    const note = noteGone(NOTHING, NOBODY, shown, T0)
    expect(noteGone(note, NOBODY, { ...shown, shown: null }, T0).shown).toBe('bea')
    expect(noteGone(note, shown, { ...shown, shown: null }, T0).shown).toBeNull()
  })

  test('eine verspätete Eingabe rechnet für ihre Person, geschrieben wird mit der gezeigten', () => {
    const begun = begunFor({ ...store, activeAthleteId: 'ada' }, 'bea')
    expect(begun.activeAthleteId).toBe('bea')
    const next = handedBack({ ...begun, athletes: begun.athletes.map((a) => (a.id === begun.activeAthleteId ? { ...a, notes: 'x' } : a)) })
    expect([next.activeAthleteId, next.athletes.map((a) => a.notes)]).toEqual(['ada', ['', 'x']])
    expect(Object.getOwnPropertySymbols(next)).toEqual([])
    expect(handedBack(store)).toBe(store)
  })

  test('weicht der leere Platzhalter genau einer Person, gehört ihr, was für ihn begonnen wurde', () => {
    const blank = blankStore()
    const one: StoredData = { ...store, athletes: [store.athletes[1]], activeAthleteId: 'bea' }
    expect(departed(NOBODY, blank, one)).toMatchObject({ yielded: { from: blank.activeAthleteId, to: one.activeAthleteId }, unsure: null })
    expect(departed(NOBODY, { ...blank, role: 'coach' }, store)).toMatchObject({ yielded: { from: blank.activeAthleteId, to: null }, unsure: blank.activeAthleteId })
  })
})
