import { expect, test, type Browser, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { emptyAthlete, emptyData, parseStoredData } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'
import { AT, FakeServer, device, syncRun, syncState } from './syncServer'

/**
 * Gegenfälle der Fremdprüfung zur Behebung der falschen Athletenzuordnung
 * (Bericht: docs/sprint/FREMDPRUEFUNG-P0.md). Rot heisst: nachgestellt und offen.
 *
 * Gegen den nachgestellten Server; nur synthetische Daten.
 */

test.beforeEach(() => { test.setTimeout(120_000) })

const NAMES = { ada: 'Ada', bea: 'Bea', cara: 'Cara' }
type Id = keyof typeof NAMES

const person = (id: Id): StoredAthlete => {
  const a = emptyAthlete(id)
  return { ...a, name: NAMES[id], isSelf: false, createdAt: AT, profile: { ...a.profile, sex: 'female', birthDate: '1998-04-02', onboardingCompletedAt: AT }, consent: { grantedAt: AT, grantedBy: NAMES[id], forMinor: false, withdrawnAt: null } }
}
const coach = (...ids: Id[]): StoredData => ({ ...emptyData(), role: 'coach', athletes: ids.map(person), activeAthleteId: 'bea' })

const storeOf = (page: Page): Promise<StoredData> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))
const scores = async (page: Page) => Object.fromEntries((await storeOf(page)).athletes.map((a) => [a.id, a.results.map((r) => r.score)]))
const copies = (page: Page): Promise<number> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.unsent.v1') ?? '[]').length)
const field = (page: Page) => page.getByLabel(/^Distanz/)
const save = (page: Page) => page.getByRole('button', { name: 'Ergebnis speichern' })

async function opened(browser: Browser, store: StoredData, path = '/tests/cooper_12min', extra: Record<string, string> = {}) {
  const server = new FakeServer()
  const { page, context } = await device(browser, server, store, extra)
  await syncRun(page)
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  // Der Lauf beim Öffnen soll durch sein, sonst träfe die Löschung mitten hinein.
  await page.waitForTimeout(4_000)
  return { server, page, context }
}

async function pull(page: Page) {
  const before = (await syncState(page)).lastSyncedAt
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect.poll(async () => (await syncState(page)).lastSyncedAt !== before, { timeout: 25_000 }).toBe(true)
  await page.waitForTimeout(500)
}

test('Z1 Neuladen, nachdem Bea verschwunden ist: die App sagt, dass jetzt jemand anderes gewählt ist', async ({ browser }) => {
  const { server, page } = await opened(browser, coach('ada', 'bea'))
  await field(page).fill('2222')
  server.bury('bea')
  await pull(page)
  await expect(page.getByTestId('gone-person')).toContainText('Bea')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(field(page)).toBeVisible()
  await expect(page.getByTestId('gone-person'), 'Hinweis nach dem Neuladen').toBeVisible({ timeout: 10_000 })
})

test('Z2 «Weiter» bei noch gefüllter Eingabe: Beas Wert landet nicht bei Ada', async ({ browser }) => {
  const { server, page } = await opened(browser, coach('ada', 'bea'))
  await field(page).fill('2222')
  server.bury('bea')
  await pull(page)
  await page.getByTestId('gone-next').click()
  await expect(page.getByTestId('gone-person')).toHaveCount(0)
  if ((await field(page).inputValue()) === '2222' && (await save(page).isEnabled())) await save(page).click()
  await page.waitForTimeout(1_000)
  expect(await scores(page)).toEqual({ ada: [] })
})

test('Z3 erst Bea, dann Ada gelöscht: Beas Wert landet nicht bei Cara und liegt als Sicherung da', async ({ browser }) => {
  const { server, page } = await opened(browser, coach('ada', 'bea', 'cara'))
  await field(page).fill('2222')
  server.bury('bea')
  await pull(page)
  server.bury('ada')
  await pull(page)
  await save(page).click()
  await expect.poll(() => copies(page)).toBe(1)
  expect(await scores(page)).toEqual({ cara: [] })
})

test('Z4 die letzte Person wird gelöscht: der Wert liegt als Sicherung da, die App bleibt bedienbar', async ({ browser }) => {
  const { server, page } = await opened(browser, coach('bea'))
  await field(page).fill('2222')
  server.bury('bea')
  await pull(page)
  await save(page).click()
  await expect.poll(() => copies(page)).toBe(1)
  expect(Object.values(await scores(page)).flat()).toEqual([])
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator('main, h1').first()).toBeVisible()
})

test('Z5 gelöscht und wiederhergestellt, während die Eingabe offen ist: der Wert kommt zu Bea', async ({ browser }) => {
  const { server, page } = await opened(browser, coach('ada', 'bea'))
  await field(page).fill('2222')
  const row = server.documents.find((d) => d.athlete_id === 'bea')!
  const before = structuredClone(row.document)
  server.bury('bea')
  await pull(page)
  // Ein anderes Gerät spielt sie unter derselben Kennung wieder ein.
  ;(server as unknown as { number: () => void }).number()
  server.stamp(Object.assign(row, { deleted_at: null, document: before, device_id: 'fremd' }))
  await pull(page)
  await expect(page.getByTestId('gone-person')).toHaveCount(0)
  await save(page).click()
  await expect.poll(() => scores(page)).toEqual({ ada: [], bea: [2222] })
})

test('Z6 ein zweites Fenster wechselt Person und Rolle: der offene Wert bleibt bei Bea', async ({ browser }) => {
  const { page, context } = await opened(browser, coach('ada', 'bea'))
  await field(page).fill('2222')
  const other = await context.newPage()
  await other.goto('/datenschutz', { waitUntil: 'domcontentloaded' })
  await other.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    localStorage.setItem('kydon.data.v1', JSON.stringify({ ...d, role: 'solo', activeAthleteId: 'ada' }))
  })
  await page.waitForTimeout(800)
  if ((await field(page).count()) && (await field(page).inputValue()) === '2222') await save(page).click()
  await page.waitForTimeout(800)
  expect((await scores(page)).ada).toEqual([])
})

test('Z7 nach dem Abweisen neu geladen: die Sicherung ist im Profil zu finden und lässt sich speichern', async ({ browser }) => {
  const { server, page } = await opened(browser, coach('ada', 'bea'))
  await field(page).fill('2222')
  server.bury('bea')
  await pull(page)
  await save(page).click()
  await expect.poll(() => copies(page)).toBe(1)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const copy = page.getByTestId('sync-unsent')
  await expect(copy).toBeVisible()
  const download = page.waitForEvent('download')
  await copy.getByTestId('sync-unsent-save').click()
  expect((await (await download).createReadStream()).readable).toBe(true)
  await expect(copy, 'für wen die Sicherung ist').toContainText('Bea')
})

test('Z8 Gruppentest neu geladen, nachdem Bea verschwunden ist: ihr getippter Wert fällt nicht still weg', async ({ browser }) => {
  const { server, page } = await opened(browser, coach('ada', 'bea'), '/trainer/gruppentest?test=grip_strength')
  const bea = page.getByLabel('Bea', { exact: true })
  await bea.fill('44')
  server.bury('bea')
  await pull(page)
  await expect(bea).toHaveValue('44')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2_000)
  await expect(page.getByLabel('Ada', { exact: true })).toBeVisible()
  await expect(bea.or(page.getByTestId('gone-person')).first(), 'Beas Zeile oder ein Hinweis').toBeVisible()
})

test('Z9 Bea wird anderswo umbenannt, während ihre Eingabe offen ist: der Wert bleibt ihrer', async ({ browser }) => {
  const { server, page } = await opened(browser, coach('ada', 'bea'))
  await field(page).fill('2222')
  const row = server.documents.find((d) => d.athlete_id === 'bea')!
  const next = JSON.parse(JSON.stringify(row.document).replaceAll('"Bea"', '"Beate"'))
  ;(server as unknown as { number: () => void }).number()
  server.stamp(Object.assign(row, { document: next, device_id: 'fremd' }))
  await pull(page)
  await expect.poll(async () => (await storeOf(page)).athletes.map((a) => a.name)).toEqual(['Ada', 'Beate'])
  await save(page).click()
  await expect.poll(() => scores(page)).toEqual({ ada: [], bea: [2222] })
})

test('Z10 «Beides»: ein zweites Fenster wechselt in den eigenen Bereich, der offene Wert für Bea landet nicht im eigenen Profil', async ({ browser }) => {
  const store = coach('ada', 'bea')
  Object.assign(store.athletes[0], { name: '', isSelf: true })
  const account = { name: 'Prueflauf', email: 'pruef@baseline.test', role: 'coach', tests: true, planId: null, createdAt: '2026-01-01T00:00:00.000Z', dpaAcceptedAt: null, dpaVersion: null }
  const { page, context } = await opened(browser, store, '/tests/cooper_12min', { 'kydon.account.v1': JSON.stringify(account) })
  await field(page).fill('2222')
  const other = await context.newPage()
  await other.addInitScript(() => sessionStorage.setItem('geraet', '1'))
  await other.goto('/', { waitUntil: 'domcontentloaded' })
  await other.getByRole('radiogroup', { name: 'Bereich' }).getByRole('radio', { name: 'Athlet' }).click()
  await expect.poll(async () => (await storeOf(page)).activeAthleteId).toBe('ada')
  await page.waitForTimeout(1_000)
  if ((await field(page).count()) && (await field(page).inputValue()) === '2222' && (await save(page).isEnabled())) await save(page).click()
  await page.waitForTimeout(1_000)
  expect((await scores(page)).ada, 'eigenes Profil').toEqual([])
})

test('Z11 Rückweg der Sicherung: als Datei gespeichert und eingelesen ist Beas Wert wieder bei Bea, auch nach dem Abgleich', async ({ browser }) => {
  const { server, page } = await opened(browser, coach('ada', 'bea'))
  await field(page).fill('2222')
  server.bury('bea')
  await pull(page)
  await save(page).click()
  await expect.poll(() => copies(page)).toBe(1)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const download = page.waitForEvent('download')
  await page.getByTestId('sync-unsent-save').click()
  const file = await (await download).path()
  await page.locator('input[type=file][accept="application/json"]').first().setInputFiles({ name: 'sicherung.json', mimeType: 'application/json', buffer: readFileSync(file) })
  await expect(page.getByTestId('restore-apply')).toBeVisible()
  for (const box of await page.locator('[data-testid^="restore-all-"]').all()) await box.check()
  await page.getByTestId('restore-apply').click()
  await expect.poll(() => scores(page)).toEqual({ ada: [], bea: [2222] })
  await pull(page)
  await pull(page)
  expect(await scores(page), 'nach dem Abgleich').toEqual({ ada: [], bea: [2222] })
})

test('Z12 Gruppentest, Bea und Cara verschwinden: jeder Wert liegt unter seiner eigenen Person in der Sicherung', async ({ browser }) => {
  const { server, page } = await opened(browser, coach('ada', 'bea', 'cara'), '/trainer/gruppentest?test=grip_strength')
  await page.getByLabel('Ada', { exact: true }).fill('40')
  await page.getByLabel('Bea', { exact: true }).fill('44')
  await page.getByLabel('Cara', { exact: true }).fill('48')
  server.bury('bea')
  await pull(page)
  server.bury('cara')
  await pull(page)
  await page.getByRole('button', { name: /Werte speichern/ }).click()
  await expect.poll(() => copies(page)).toBe(1)
  expect(await scores(page)).toEqual({ ada: [40] })
  const kept = await page.evaluate(async () => {
    const at = JSON.parse(localStorage.getItem('kydon.unsent.v1')!)[0].at
    const db = await new Promise<IDBDatabase>((ok) => { const o = indexedDB.open('kydon'); o.onsuccess = () => ok(o.result) })
    return new Promise<StoredData>((ok) => { const g = db.transaction('snapshots').objectStore('snapshots').get(`unsent:${at}`); g.onsuccess = () => ok(g.result) })
  })
  expect(Object.fromEntries(kept.athletes.map((a) => [a.id, a.results.map((r) => r.score)]))).toEqual({ bea: [44], cara: [48] })
})

test('Z13 Laden: ist die Kennung der gewählten Person unlesbar, steht das im Bericht und nicht still Ada da', () => {
  const store = JSON.parse(JSON.stringify(coach('ada', 'bea')))
  store.athletes[1].id = 7
  const { data, report } = parseStoredData(store)
  expect(data!.athletes.map((a) => a.name)).toEqual(['Ada', 'Bea'])
  const active = data!.athletes.find((a) => a.id === data!.activeAthleteId)!.name
  expect(active === 'Bea' || report.rejected.length > 0, `gewählt ist jetzt ${active}, Bericht leer`).toBe(true)
})
