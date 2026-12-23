import { expect, test, type Browser, type Page } from '@playwright/test'
import { stubSession } from './helpers'
import { emptyAthlete, emptyData } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'
import { FakeServer, AT, USER, TRAINER, blankStore, device, syncRun, syncState } from './syncServer'

/**
 * Gegenfälle der Fremdprüfung zu «Eingabe gehört ihrer Person» (bea652ef):
 * laufende Einheit, zwei Fenster, frisches Gerät, offene Rückfrage
 * (Bericht: docs/sprint/FREMDPRUEFUNG-P0.md). Rot heisst: nachgestellt und offen.
 *
 * Gegen den nachgestellten Server; nur synthetische Daten.
 */
test.beforeEach(() => { test.setTimeout(150_000) })

const person = (id: string, name: string): StoredAthlete => {
  const a = emptyAthlete(id)
  return { ...a, name, isSelf: false, createdAt: AT, profile: { ...a.profile, sex: 'female', birthDate: '1998-04-02', onboardingCompletedAt: AT }, consent: { grantedAt: AT, grantedBy: name, forMinor: false, withdrawnAt: null } }
}
const coach = (activeAthleteId = 'bea'): StoredData => ({ ...emptyData(), role: 'coach', athletes: [person('ada', 'Ada'), person('bea', 'Bea')], activeAthleteId })
const storeOf = (page: Page): Promise<StoredData> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))
const ids = async (page: Page) => (await storeOf(page)).athletes.map((a) => a.id)
const scores = async (page: Page) => Object.fromEntries((await storeOf(page)).athletes.map((a) => [a.id, a.results.map((r) => r.score)]))
const active = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.workout.active.v1') ?? 'null') as { athleteId?: string } | null)
const copies = (page: Page): Promise<{ who?: { names: string[] } }[]> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.unsent.v1') ?? '[]'))
const field = (page: Page) => page.getByLabel(/^Distanz/)
const save = (page: Page) => page.getByRole('button', { name: 'Ergebnis speichern' })

async function opened(browser: Browser, path: string, store = coach(), extra: Record<string, string> = {}) {
  const server = new FakeServer()
  server.pools = { [USER]: USER, [TRAINER]: TRAINER }
  const { page, context } = await device(browser, server, store, extra)
  await syncRun(page)
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(4_000)
  const second = async (to: string) => {
    const other = await context.newPage()
    await other.addInitScript(() => sessionStorage.setItem('geraet', '1'))
    await other.goto(to, { waitUntil: 'domcontentloaded' })
    await other.waitForTimeout(1_500)
    return other
  }
  return { server, page, context, second }
}
async function goneElsewhere(page: Page, server: FakeServer) {
  server.bury('bea')
  const before = (await syncState(page)).lastSyncedAt
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect.poll(async () => (await syncState(page)).lastSyncedAt !== before, { timeout: 25_000 }).toBe(true)
  await expect.poll(() => ids(page)).not.toContain('bea')
}
async function choose(page: Page, name: string) {
  const open = page.locator('header button[aria-haspopup=listbox]')
  await open.click()
  await page.locator('header').getByRole('option', { name: new RegExp(name) }).click()
  await expect(open).toContainText(name)
}
async function clock(page: Page) {
  await page.getByTestId('clock-preset-tabata').click()
  await page.getByTestId('clock-start').click()
  await expect.poll(async () => (await active(page))?.athleteId).toBeTruthy()
}
/** Als liefe sie schon so lange. */
const earlier = (page: Page, ms: number) => page.evaluate((ms) => {
  const w = JSON.parse(localStorage.getItem('kydon.workout.active.v1')!) as { startedAt: number }
  localStorage.setItem('kydon.workout.active.v1', JSON.stringify({ ...w, startedAt: w.startedAt - ms }))
}, ms)
/** Trainergerät ohne Bestand; auf dem Server liegen `people`. Die Antwort kommt erst mit `release`. */
async function fresh(browser: Browser, path: string, people: StoredAthlete[]) {
  const server = new FakeServer()
  await syncRun((await device(browser, server, { ...coach(people[0].id), athletes: people })).page)
  const { page, context } = await device(browser, server, { ...blankStore(), role: 'coach' })
  const holding = server.hold((m, url) => m === 'GET' && url.includes('athlete_documents'))
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  return { server, page, context, holding }
}

for (const [dauer, ms] of [['seit Sekunden', 0], ['seit fünf Minuten', 300_000]] as const) {
  test(`B1 zwei Fenster, Beas Einheit läuft ${dauer} im ersten, im zweiten steht Ada; Bea wird anderswo gelöscht: die Einheit läuft weiter`, async ({ browser }) => {
    const { server, page, second } = await opened(browser, '/plan/uhr')
    const other = await second('/verlauf')
    await choose(other, 'Ada')
    await page.bringToFront()
    await clock(page)
    if (ms) await earlier(page, ms)
    await goneElsewhere(page, server)
    await page.waitForTimeout(10_000)
    const a = await active(page)
    console.log(`B1 ${dauer}: läuft ${a?.athleteId ?? 'nicht mehr'}; Uhr zu sehen ${await page.getByTestId('clock-run').count()}; Sicherungen ${JSON.stringify((await copies(page)).map((c) => c.who?.names))}`)
    expect(a?.athleteId).toBe('bea')
    await expect(page.getByTestId('clock-run')).toBeVisible()
  })

  test(`B2 frisches Trainergerät, die Uhr läuft ${dauer}, dann kommen zwei Personen an: die Einheit läuft weiter`, async ({ browser }) => {
    const { page, holding } = await fresh(browser, '/plan/uhr', [person('ada', 'Ada'), person('bea', 'Bea')])
    await clock(page)
    if (ms) await earlier(page, ms)
    await holding.reached
    await page.waitForTimeout(3_000)
    holding.release()
    await expect.poll(() => ids(page), { timeout: 20_000 }).toEqual(['ada', 'bea'])
    await page.waitForTimeout(8_000)
    const a = await active(page)
    console.log(`B2 ${dauer}: läuft ${a?.athleteId ?? 'nicht mehr'}; Uhr zu sehen ${await page.getByTestId('clock-run').count()}; Sicherungen ${JSON.stringify((await copies(page)).map((c) => c.who?.names))}; Hinweis ${await page.getByTestId('gone-person').count()}`)
    expect(a, 'die laufende Einheit').not.toBeNull()
  })
}

test('B3 frisches Gerät, ein Wert ist getippt, dann kommt die eine Person an: der Wert steht noch da', async ({ browser }) => {
  const { page, holding } = await fresh(browser, '/tests/cooper_12min', [person('bea', 'Bea')])
  await field(page).fill('2222')
  await holding.reached
  holding.release()
  await expect.poll(() => ids(page), { timeout: 20_000 }).toEqual(['bea'])
  await page.waitForTimeout(1_500)
  await expect(field(page)).toHaveValue('2222')
})

test('B4 «Beides»: im eigenen Bereich ist ein Wert getippt, das andere Fenster wechselt zu Bea: der Wert kommt ins eigene Profil', async ({ browser }) => {
  const store = coach('ada')
  Object.assign(store, { role: 'solo' })
  Object.assign(store.athletes[0], { name: '', isSelf: true })
  const account = { name: 'Prueflauf', email: 'pruef@baseline.test', role: 'coach', tests: true, planId: null, createdAt: '2026-01-01T00:00:00.000Z', dpaAcceptedAt: null, dpaVersion: null }
  const { page, second } = await opened(browser, '/tests/cooper_12min', store, { 'kydon.account.v1': JSON.stringify(account) })
  await field(page).fill('2222')
  const other = await second('/')
  await other.getByRole('radiogroup', { name: 'Bereich' }).getByRole('radio', { name: 'Trainer' }).click()
  await expect.poll(async () => (await storeOf(page)).role).toBe('coach')
  await page.waitForTimeout(1_000)
  await expect(field(page)).toHaveValue('2222')
  await save(page).click()
  await expect.poll(() => scores(page)).toEqual({ ada: [2222], bea: [] })
})

test('B5 im Profil ist die Rückfrage «Athlet löschen» für Bea offen, Bea verschwindet: bestätigen löscht niemand anderen', async ({ browser }) => {
  const { server, page } = await opened(browser, '/profil')
  await page.getByRole('button', { name: 'Athlet löschen' }).last().click()
  const sure = page.getByRole('button', { name: 'Endgültig löschen', exact: true })
  await expect(sure).toBeVisible()
  await goneElsewhere(page, server)
  await page.waitForTimeout(500)
  if ((await sure.count()) && (await sure.isEnabled())) await sure.click()
  await page.waitForTimeout(1_500)
  expect(await ids(page)).toEqual(['ada'])
  await expect.poll(async () => server.documents.filter((d) => !d.deleted_at).map((d) => d.athlete_id)).toEqual(['ada'])
})

test('B6 der Vermerk über Verschwundene geht mit dem Konto', async ({ browser }) => {
  const { server, page, context } = await opened(browser, '/verlauf')
  await goneElsewhere(page, server)
  const notes = () => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('kydon.gone.')))
  await expect.poll(notes).toHaveLength(1)
  await context.route('**/functions/v1/delete-account', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: '{"ok":true}' }))
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('delete-account').click()
  await page.getByTestId('delete-account-confirm').click()
  await expect.poll(() => notes().catch(() => null), { timeout: 20_000 }).toEqual([])
})

test('B7 eine Datei ist auf dem frischen Gerät gewählt, Bea kommt an, dann wird Ada gewählt: der Plan geht nicht an Ada', async ({ browser }) => {
  const { server, page, holding } = await fresh(browser, '/plan/eigen', [person('bea', 'Bea')])
  await page.evaluate(() => {
    const w = window as unknown as { weiter: () => void }
    const open = new Promise<void>((ok) => (w.weiter = ok))
    const text = File.prototype.text
    File.prototype.text = async function () { await open; return text.call(this) }
  })
  await page.getByTestId('plan-import-input').setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ format: 'kydon-plan', version: 1, name: 'Fremder Plan', weeks: 6, phase: 'BUILD', sessions: [{ day: 1, intent: 'AEROBIC_BASE', title: 'Lauf' }] })) })
  await holding.reached
  holding.release()
  await expect.poll(() => ids(page), { timeout: 20_000 }).toEqual(['bea'])
  void server
  await page.locator('header button[aria-haspopup=listbox]').click()
  await page.locator('header').getByRole('button', { name: /Athlet.*(anlegen|hinzu)|hinzufügen/i }).click()
  await expect.poll(async () => (await ids(page)).length).toBe(2)
  await page.waitForTimeout(500)
  await page.evaluate(() => (window as unknown as { weiter: () => void }).weiter())
  await page.waitForTimeout(3_000)
  const plans = (await storeOf(page)).athletes.map((a) => [a.id === 'bea' ? 'bea' : 'neu', a.trainingBlocks.map((b) => b.name)])
  console.log('B7 ' + JSON.stringify(plans))
  expect(plans).toEqual([['bea', ['Fremder Plan']], ['neu', []]])
})

test('B8 das Fenster ist verdeckt, die Uhr läuft weiter: nach der Rückkehr gehört die Einheit noch Bea', async ({ browser }) => {
  const { page, second } = await opened(browser, '/plan/uhr')
  await clock(page)
  await earlier(page, 300_000)
  const other = await second('/third-party-notices.txt')
  const signedIn = (u: string) => other.evaluate((s) => localStorage.setItem('kydon.auth', s), JSON.stringify(stubSession(undefined, u)))
  await signedIn(TRAINER)
  await expect(page.getByTestId('window-cover')).toBeVisible()
  await page.waitForTimeout(6_000)
  await signedIn(USER)
  await expect(page.getByTestId('window-cover')).toHaveCount(0)
  await page.waitForTimeout(5_000)
  expect((await active(page))?.athleteId).toBe('bea')
  await expect(page.getByTestId('clock-run')).toBeVisible()
})

test('B9 Profil: das Gewicht ist für Bea getippt, Bea verschwindet, «Weiter»: es steht nicht bei Ada und wird dort nicht gespeichert', async ({ browser }) => {
  const { server, page } = await opened(browser, '/profil')
  const weight = page.getByLabel(/^Körpergewicht/).first()
  await weight.fill('61')
  await goneElsewhere(page, server)
  await page.getByTestId('gone-next').click()
  await expect(page.getByTestId('gone-person')).toHaveCount(0)
  await expect(weight).not.toHaveValue('61')
  expect((await storeOf(page)).athletes.map((a) => [a.id, a.biometrics.length])).toEqual([['ada', 0]])
})

test('B10 Kiosk: Beas Versuch ist getippt, Bea verschwindet, dann speichern: nichts bei Ada, der Wert liegt als Sicherung da', async ({ browser }) => {
  const { server, page } = await opened(browser, '/trainer/kiosk?test=grip_strength', coach('ada'))
  await page.getByTestId('kiosk-athlete-bea').click()
  await page.getByTestId('kiosk-input-1').fill('44')
  await goneElsewhere(page, server)
  await expect(page.getByTestId('kiosk-input-1')).toHaveValue('44')
  await page.getByTestId('kiosk-save').click()
  await expect.poll(async () => (await copies(page)).map((c) => c.who?.names)).toEqual([['Bea']])
  expect(await scores(page)).toEqual({ ada: [] })
})

test('B11 (K6 neu gefasst) im verdeckten Fenster des früheren Kontos ist «Konto löschen» weder zu sehen noch zu bedienen', async ({ browser }) => {
  const { page, context, second } = await opened(browser, '/profil')
  let gerufen = 0
  await context.route('**/functions/v1/delete-account', (r) => { gerufen += 1; return r.abort() })
  await expect(page.getByTestId('delete-account')).toBeVisible()
  const other = await second('/third-party-notices.txt')
  await other.evaluate((s) => localStorage.setItem('kydon.auth', s), JSON.stringify(stubSession(undefined, TRAINER)))
  await expect(page.getByTestId('window-cover')).toBeVisible()
  await expect(page.getByTestId('delete-account')).toBeHidden()
  for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); if (await page.evaluate(() => document.activeElement?.getAttribute('data-testid') === 'delete-account')) throw new Error('mit der Tastatur erreichbar') }
  expect(gerufen).toBe(0)
  expect(await ids(page)).toEqual(['ada', 'bea'])
})

test('B12 der Bestand stammt aus einer neueren Fassung und ist hier nicht lesbar: die laufende Einheit bleibt liegen', async ({ browser }) => {
  const { page } = await opened(browser, '/plan/uhr')
  await clock(page)
  await earlier(page, 300_000)
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('kydon.data.v1')!); localStorage.setItem('kydon.data.v1', JSON.stringify({ ...d, version: 999 })) })
  await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(9_000)
  const a = await active(page)
  console.log(`B12 läuft ${a?.athleteId ?? 'nicht mehr'}; Sicherungen ${JSON.stringify((await copies(page)).map((c) => c.who?.names ?? null))}; Hinweis ${/neueren KYDON-Version/.test(await page.evaluate(() => document.body.innerText))}`)
  expect(a?.athleteId).toBe('bea')
})

test('B13 frisches Gerät, ein Wert ist getippt, das Konto hat niemanden: der Wert steht noch da und wird einmal gespeichert', async ({ browser }) => {
  const server = new FakeServer()
  const { page } = await device(browser, server, { ...blankStore(), role: 'coach' })
  await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await page.getByLabel(/^Distanz/).fill('3000')
  await page.waitForTimeout(6_000)
  await expect(page.getByLabel(/^Distanz/)).toHaveValue('3000')
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await expect.poll(async () => (await storeOf(page)).athletes.map((a) => a.results.map((r) => r.score))).toEqual([[3000]])
})
