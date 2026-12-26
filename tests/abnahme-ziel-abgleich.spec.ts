import { expect, test, type Browser } from '@playwright/test'
import { FakeServer, athlete, changeHere, device, doc, filledStore, syncRun, syncState, withResult } from './syncServer'

/**
 * Unabhängige Abnahme A19, D10: eigene Ziele auf zwei Geräten eines Kontos.
 * Nachgestellter Server: belegt die Entscheidungen der App, nicht die echte Datenbank.
 */
test.beforeEach(() => { test.setTimeout(120_000) })
async function paar(browser: Browser, ziele: Record<string, number> = {}) {
  const server = new FakeServer()
  const store = filledStore()
  store.athletes[0].profile.testGoals = ziele
  const a = await device(browser, server, store)
  await syncRun(a.page)
  const b = await device(browser, server, store)
  await syncRun(b.page)
  return { server, a: a.page, b: b.page }
}
const setze = (testGoals: Record<string, number>) => (x: Awaited<ReturnType<typeof athlete>>) => ({ profile: { ...x.profile, testGoals } })
const ziele = async (p: Parameters<typeof athlete>[0]) => (await athlete(p)).profile.testGoals

test('Ziel wandert auf das andere Gerät, Entfernen auch', async ({ browser }) => {
  const { server, a, b } = await paar(browser)
  await a.goto('/ergebnis/r1?ansicht=ziele')
  await a.getByRole('button', { name: 'Ziel setzen' }).click()
  await a.getByLabel(/Zielwert/).fill('3200')
  await a.getByRole('button', { name: 'Speichern' }).click()
  await syncRun(a)
  expect(doc(server).profile.testGoals).toEqual({ cooper_12min: 3200 })
  await syncRun(b, '/ergebnis/r1?ansicht=ziele')
  expect(await ziele(b)).toEqual({ cooper_12min: 3200 })
  await b.reload()
  await b.getByRole('button', { name: 'Ziel entfernen' }).click()
  await expect(b.getByRole('button', { name: 'Ziel setzen' })).toBeVisible()
  await syncRun(b)
  await syncRun(a)
  expect(await ziele(a)).toEqual({})
  expect((await syncState(a)).conflicts).toEqual([])
})

test('Ziele für zwei verschiedene Tests auf zwei Geräten: keines geht verloren, keine Rückfrage nötig', async ({ browser }) => {
  const { a, b } = await paar(browser)
  await changeHere(a, setze({ cooper_12min: 3200 }))
  await changeHere(b, setze({ grip_strength: 55 }))
  await syncRun(a)
  await syncRun(b)
  await syncRun(a)
  expect(await ziele(b)).toEqual({ cooper_12min: 3200, grip_strength: 55 })
  expect(await ziele(a)).toEqual({ cooper_12min: 3200, grip_strength: 55 })
})

test('dasselbe Ziel auf zwei Geräten verschieden: es wird gefragt, nichts still überschrieben', async ({ browser }) => {
  const { a, b } = await paar(browser)
  await changeHere(a, setze({ cooper_12min: 3200 }))
  await changeHere(b, setze({ cooper_12min: 3300 }))
  await syncRun(a)
  await syncRun(b, '/profil')
  expect((await syncState(b)).conflicts.length).toBeGreaterThan(0)
  expect(await ziele(b)).toEqual({ cooper_12min: 3300 })
  // Die Rückfrage sagt, worum es geht.
  await expect(b.getByTestId('conflict')).toContainText(/Ziel · .*Cooper/)
})

const VOLL = { testGoals: { cooper_12min: 3200 }, reminderIntervalDays: { cooper_12min: 30 }, constraints: 'Knie rechts', competition: { name: 'Lauf', on: '2027-05-01' }, trainingAgeYears: 5 }
for (const [name, leer] of [
  ['Text, Zahl und Wettkampf', { constraints: '', competition: null, trainingAgeYears: null }],
  ['letztes Ziel', { testGoals: {} }],
  ['letzter eigener Testabstand', { reminderIntervalDays: {} }],
] as const)
  test(`Geleert auf B (${name}): auf A leer, und die übrigen Änderungen von B kommen mit`, async ({ browser }) => {
    const server = new FakeServer()
    const store = filledStore()
    Object.assign(store.athletes[0].profile, VOLL)
    const { page: a } = await device(browser, server, store)
    await syncRun(a)
    const { page: b } = await device(browser, server, store)
    await syncRun(b)
    await changeHere(b, (x) => ({ ...withResult(x, 'r2'), profile: { ...x.profile, sessionsPerWeek: 4, ...leer } as typeof x.profile }))
    await syncRun(b)
    await syncRun(a, '/profil')
    const lies = async (p: typeof a) => {
      const x = await athlete(p)
      const profil = x.profile as unknown as Record<string, unknown>
      return { ...Object.fromEntries(Object.keys(leer).map((k) => [k, profil[k]])), sessionsPerWeek: profil.sessionsPerWeek, ergebnisse: x.results.map((r) => r.id).sort() }
    }
    // Danach ändert A selbst etwas: Gelangt das noch nach oben, und kehrt Gelöschtes zurück?
    await changeHere(a, (x) => ({ profile: { ...x.profile, sessionsPerWeek: 6 } }))
    await syncRun(a)
    await syncRun(b)
    expect(await lies(a)).toEqual({ ...leer, sessionsPerWeek: 6, ergebnisse: ['r1', 'r2'] })
    expect(await lies(b)).toEqual({ ...leer, sessionsPerWeek: 6, ergebnisse: ['r1', 'r2'] })
  })

test('Letztes Ziel auf B entfernt: eine danach auf A gemessene Leistung geht nach oben, auch nach mehreren Abgleichen', async ({ browser }) => {
  const server = new FakeServer()
  const store = filledStore()
  store.athletes[0].profile.testGoals = { cooper_12min: 3200 }
  const { page: a } = await device(browser, server, store)
  await syncRun(a)
  const { page: b } = await device(browser, server, store)
  await syncRun(b, '/ergebnis/r1?ansicht=ziele')
  await b.getByRole('button', { name: 'Ziel entfernen' }).click()
  await syncRun(b)
  await syncRun(a)
  await a.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await a.getByLabel(/^Distanz/).fill('3150')
  await a.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await a.waitForURL('**/ergebnis/**')
  for (let i = 0; i < 3; i++) await syncRun(a, '/profil')
  // Gewartet wird sichtbar, aber ohne Ende.
  await expect(a.getByTestId('sync-status')).not.toContainText('wartet')
  expect(doc(server).results).toHaveLength(2)
  await syncRun(b)
  expect((await athlete(b)).results).toHaveLength(2)
})

test('Der Trainer leert die eigene Altersgrenze eines Tests: der Athlet bleibt auf dem anderen Gerät lesbar', async ({ browser }) => {
  const server = new FakeServer()
  const store = filledStore()
  store.athletes[0].coachMaxAge = { defaultDays: null, perTest: { cooper_12min: 60 } }
  const { page: a } = await device(browser, server, store)
  await syncRun(a)
  const { page: b } = await device(browser, server, store)
  await syncRun(b)
  await changeHere(b, () => ({ coachMaxAge: { defaultDays: null, perTest: {} } }))
  await syncRun(b)
  await syncRun(a)
  expect((await athlete(a)).coachMaxAge).toEqual({ defaultDays: null, perTest: {} })
  await changeHere(a, (x) => withResult(x, 'r2'))
  await syncRun(a)
  expect(doc(server).results).toHaveLength(2)
})
