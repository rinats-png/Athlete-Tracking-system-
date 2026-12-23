import { expect, test, type Browser, type Page } from '@playwright/test'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { AT, FakeServer, athlete, device, filledStore, syncRun, syncState, type Row } from './syncServer'

/**
 * Der Ruhetag im Abgleich OHNE Einwilligung zu Schlaf und Befinden: die
 * Serverzeile trägt Schlaf, den dieses Gerät nicht vergleichen darf, und das
 * Zurücknehmen muss trotzdem ankommen. Gegen den nachgestellten Server.
 */
test.beforeEach(() => { test.setTimeout(150_000) })

const day = new Date().toLocaleDateString('sv')
const entry = (patch: object) => ({ id: 'tag1', day, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: AT, updatedAt: AT, ...patch }) as unknown as StoredAthlete['diary'][number]
const row = (server: FakeServer) => server.series.find((r) => r.kind === 'diary')!
const payload = (server: FakeServer) => (row(server).deleted_at ? null : (row(server).payload as Record<string, unknown>))
const local = async (page: Page) => (await athlete(page)).diary.find((e) => e.day === day)

async function setup(browser: Browser, extra: object) {
  const store = filledStore()
  store.athletes[0].diary = [entry({ restDay: true, ...extra })]
  const server = new FakeServer()
  const a = await device(browser, server, store)
  await syncRun(a.page)
  // Ein Gerät mit Einwilligung hat früher Schlaf dazugeschrieben.
  Object.assign(row(server), { payload: { ...(row(server).payload as Row), sleepHours: 7 }, device_id: 'fremd' })
  server.stamp(row(server))
  await syncRun(a.page)
  const b = await device(browser, server, store)
  await syncRun(b.page)
  return { server, a: a.page, b: b.page }
}

for (const [name, extra] of [['nur der Ruhetag', {}], ['mit Notiz', { note: 'frei' }]] as const) {
  test(`zurückgenommen ohne Einwilligung (${name}): bleibt zurückgenommen, ohne Rückfrage`, async ({ browser }) => {
    const { server, a, b } = await setup(browser, extra)
    // Wie in der App: ein Tipp. Bleibt sonst nichts am Tag, verschwindet der Eintrag hier ganz.
    await a.goto('/tagebuch')
    await a.getByRole('button', { name: 'Ruhetag zurücknehmen' }).click()
    await expect.poll(async () => (await local(a))?.restDay ?? false).toBe(false)
    for (const page of [a, a, b, b, a]) await syncRun(page)
    expect((await syncState(a)).conflicts).toEqual([])
    expect((await syncState(b)).conflicts).toEqual([])
    expect(payload(server)?.restDay ?? null).not.toBe(true)
    expect(payload(server)?.sleepHours, 'der fremde Schlaf bleibt').toBe(7)
    expect((await local(a))?.restDay ?? null).not.toBe(true)
    expect((await local(b))?.restDay ?? null).not.toBe(true)
  })
}

test('zurückgenommen, während anderswo der Schlaf geändert wird: keine Rückfrage, der Ruhetag bleibt weg', async ({ browser }) => {
  const { server, a } = await setup(browser, {})
  await a.goto('/tagebuch')
  await a.context().setOffline(true)
  await a.getByRole('button', { name: 'Ruhetag zurücknehmen' }).click()
  Object.assign(row(server), { payload: { ...(row(server).payload as Row), sleepHours: 8 }, device_id: 'fremd' })
  server.stamp(row(server))
  await a.context().setOffline(false)
  for (let i = 0; i < 3; i++) await syncRun(a)
  expect((await syncState(a)).conflicts).toEqual([])
  expect(payload(server)?.restDay ?? null).not.toBe(true)
  expect(payload(server)?.sleepHours).toBe(8)
  expect((await local(a))?.restDay ?? null).not.toBe(true)
})
