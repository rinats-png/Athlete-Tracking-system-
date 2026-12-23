import { expect, test, type Browser, type Page } from '@playwright/test'
import type { StoredData } from '../src/lib/store/localStore'
import { AT, FakeServer, USER, device, filledStore, type Row } from './syncServer'

/**
 * Was die AUSGELIEFERTE Fassung (`origin/main`, Bestandsfassung 42) mit einem
 * reinen Ruhetag macht. Der Fall führt deren eigenen Bau aus, nichts ist
 * nachgebaut; der Server ist der nachgestellte aus `syncServer.ts`.
 *
 * Er hält den HEUTIGEN Zustand fest (auch den Verlust), er ist keine Abnahme.
 * Ohne `KYDON_ALTFASSUNG=1` wird er übersprungen. So läuft er:
 *
 *   git worktree add --detach <alt> origin/main && (cd <alt> && npm ci)
 *   (Prüfbau von <alt> nach <bau-alt>, mit Platzhalter-Server wie scripts/cloud/bau.sh)
 *   KYDON_ALTFASSUNG=1 scripts/cloud/lauf.sh <log> 4462 <bau-alt> 600 1 phone tests/ruhetag-altfassung.spec.ts
 */
test.skip(process.env.KYDON_ALTFASSUNG !== '1', 'braucht den Bau der ausgelieferten Fassung')
test.beforeEach(() => { test.setTimeout(120_000) })

/** Die ausgelieferte Fassung kennt nur `guest` und `demo`, nicht `own`; abgeglichen wird dort erst nach dem Einschalten. */
const OLD = { 'kydon.mode': 'guest', 'kydon.sync.enabled': 'on' }

const day = new Date().toLocaleDateString('sv')
const LATER = new Date(Date.now() - 60_000).toISOString()
const rest = { id: 'ruhe1', day, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, restDay: true, sessions: [], note: '', createdAt: LATER, updatedAt: LATER }

/** Bestand, wie ihn die alte Fassung führt. */
function oldStore(): StoredData {
  const store = filledStore()
  return { ...store, version: 42, athletes: store.athletes.map((a) => ({ ...a, diary: [] })) } as unknown as StoredData
}

/** Der Server, nachdem ein neues Gerät nur einen Ruhetag hochgeladen hat. */
function serverWithRestDay(): FakeServer {
  const server = new FakeServer()
  server.series.push(server.stamp({ owner_id: USER, athlete_id: 'athlete-1', kind: 'diary', entry_id: rest.id, day, payload: { ...rest }, device_id: 'neu', schema_version: 55, deleted_at: null }))
  return server
}

const serverEntry = (server: FakeServer) => server.series.find((r) => r.entry_id === rest.id)!
const payload = (server: FakeServer) => serverEntry(server).payload as Row
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))
const localEntry = async (page: Page) => ((await stored(page)).athletes[0].diary as Row[]).find((e) => e.day === day)

async function oldDevice(browser: Browser, server: FakeServer) {
  const { page } = await device(browser, server, oldStore(), OLD)
  return page
}

/** Die alte Fassung gleicht nur auf Knopfdruck ab (Profil). */
async function sync(page: Page) {
  const at = () => page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.sync.v1') ?? '{}') as { lastSyncedAt?: string }).lastSyncedAt ?? null)
  await page.goto('/profil')
  const before = await at()
  await page.getByRole('button', { name: 'Jetzt abgleichen' }).click()
  await expect.poll(async () => (await at()) !== before, { timeout: 20_000 }).toBe(true)
}

test('lokal: einen Bestand neuerer Fassung liest die alte nicht und überschreibt ihn beim Öffnen nicht', async ({ browser }) => {
  const server = new FakeServer()
  const store = filledStore()
  store.athletes[0].diary = [rest as never]
  const { page } = await device(browser, server, store, OLD)
  await page.goto('/tagebuch')
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
  await page.waitForTimeout(3000)
  const after = await stored(page)
  expect(after.version).toBe(store.version)
  expect(after.athletes[0].diary[0]).toMatchObject({ id: 'ruhe1', restDay: true })
  expect(server.series).toEqual([])
})

test('Abgleich: Holen und Zurückschreiben allein lassen den Ruhetag am Server stehen', async ({ browser }) => {
  const server = serverWithRestDay()
  const page = await oldDevice(browser, server)
  await sync(page)
  await sync(page)
  expect(await localEntry(page)).toMatchObject({ id: 'ruhe1' })
  expect(serverEntry(server).deleted_at).toBeNull()
  expect(payload(server).restDay).toBe(true)
  // Nach dem Neuladen kennt die alte Fassung das Feld nicht mehr.
  await page.goto('/tagebuch')
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
  await expect(page.getByText('Ruhetag', { exact: false })).toHaveCount(0)
})

/** Das Gewichtsfeld im Tagebuch der alten Fassung. */
const weight = (page: Page) => page.getByRole('spinbutton', { name: 'Gewicht' })

test('Abgleich: trägt die alte Fassung nach dem Neuladen am selben Tag etwas ein, verliert der Server den Ruhetag', async ({ browser }) => {
  const server = serverWithRestDay()
  const page = await oldDevice(browser, server)
  await sync(page)
  await page.goto('/tagebuch')
  await weight(page).fill('80')
  await weight(page).blur()
  await expect.poll(async () => (await localEntry(page))?.weightKg).toBe(80)
  await sync(page)
  expect(payload(server).weightKg).toBe(80)
  expect(payload(server).restDay, 'das Feld fehlt in der hochgeschriebenen Zeile').toBeUndefined()
  expect(serverEntry(server).deleted_at).toBeNull()
})

test('Abgleich: trägt die alte Fassung etwas ein und nimmt es zurück, verschwindet der Tag nur auf diesem Gerät', async ({ browser }) => {
  const server = serverWithRestDay()
  const page = await oldDevice(browser, server)
  await sync(page)
  await page.goto('/tagebuch')
  await weight(page).fill('80')
  await expect.poll(async () => (await localEntry(page))?.weightKg).toBe(80)
  await weight(page).fill('')
  await weight(page).blur()
  await expect.poll(async () => (await localEntry(page)) ?? null).toBeNull()
  await sync(page)
  await sync(page)
  expect(serverEntry(server).deleted_at, 'kein Grabstein').toBeNull()
  expect(payload(server).restDay).toBe(true)
  expect(await localEntry(page), 'die unveränderte Zeile holt sie nicht wieder').toBeUndefined()
})

test('erster Abgleich: eine ältere Abschrift ohne das Feld auf dem alten Gerät überschreibt den Ruhetag nicht', async ({ browser }) => {
  const server = serverWithRestDay()
  const store = oldStore()
  // Dieselbe Zeile liegt älter und ohne das Feld auf dem alten Gerät, nie abgeglichen.
  const { restDay, ...copy } = rest
  void restDay
  store.athletes[0].diary = [{ ...copy, weightKg: 79, createdAt: AT, updatedAt: AT } as never]
  const { page } = await device(browser, server, store, OLD)
  await sync(page)
  expect(serverEntry(server).deleted_at).toBeNull()
  expect(payload(server).restDay).toBe(true)
})
