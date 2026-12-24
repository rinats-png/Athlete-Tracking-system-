import { expect, test, type Page } from '@playwright/test'
import { parseStoredData } from '../src/lib/store/schema'
import { readAthlete } from '../src/lib/store/readAthlete'
import type { StoredData } from '../src/lib/store/localStore'
import { messung, openStore, trainerDemo } from './trainerDemo'
import { athlete, device, doc, FakeServer, filledStore, ids, syncRun } from './syncServer'

/**
 * Unmögliche Temperatur am Testtag («21.5» stand als 215 im Bestand): Sie darf
 * weder den Testtag noch die Ergebnisse mitnehmen, die seine Bedingungen
 * übernommen haben. Früher Herausgefallenes kommt aus der Quarantäne zurück.
 */

const Q = 'kydon.quarantine.v1'
const FRUEHER = '2099-01-01T00:00:00.000Z'
type Lose = Record<string, any>
const klon = <T,>(x: T): T => JSON.parse(JSON.stringify(x))
const demo = () => klon(trainerDemo())
const person = (s: StoredData) => s.athletes[s.athletes.length - 1].id

const tag = (athleteIds: string[], temperatureC: unknown, extra: Lose = {}): Lose => ({
  id: 'tag-1', title: 'Hallentag', plannedOn: '2026-10-10', batterySlug: null, testSlugs: ['grip_strength'], athleteIds, absentIds: [], skipped: [],
  stationMinutes: 20, startTime: null, breakMinutes: 0, conditions: { surface: 'Halle', temperatureC, equipment: '' }, createdAt: '2026-10-01T10:00:00.000Z', completedAt: null, ...extra,
})
const wert = (id: string, temperatureC: unknown): Lose => {
  const r = klon(messung('grip_strength', { left: 41, right: 43 }, 5, id)) as Lose
  return { ...r, context: { ...r.context, temperatureC } }
}
const inQuarantaene = (kind: 'testDays' | 'results', id: string, raw: Lose, extra: Lose = {}): Lose => ({
  kind, id, raw, reason: `${kind === 'testDays' ? 'conditions' : 'context'}.temperatureC: Too big: expected number to be <=55`, savedAt: FRUEHER, schemaVersion: 52, ...extra,
})
const lies = (page: Page): Promise<StoredData> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))
const liesQ = (page: Page): Promise<Lose[]> => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '[]'), Q)
const neuLaden = async (page: Page) => {
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.locator('h1').first().waitFor()
}
async function mitQuarantaene(page: Page, store: StoredData, held: Lose[]) {
  await openStore(page, store)
  await page.locator('h1').first().waitFor()
  await page.evaluate(([k, h]) => localStorage.setItem(k as string, JSON.stringify(h)), [Q, held] as const)
  await neuLaden(page)
}

test.describe('Lesen', () => {
  test('Testtag und Ergebnis mit 215 °C bleiben, nur die Temperatur geht', () => {
    const s = demo() as Lose
    const p = person(s as StoredData)
    s.testDays = [tag([p], 215), tag([p], 21, { id: 'tag-2' })]
    s.athletes.at(-1).results = [wert('kaputt', 215), wert('gut', 21)]
    const { data, report } = parseStoredData(klon(s))
    expect(data!.testDays.map((d) => [d.id, d.conditions.temperatureC, d.conditions.surface])).toEqual([['tag-1', null, 'Halle'], ['tag-2', 21, 'Halle']])
    const results = data!.athletes.at(-1)!.results
    expect(results.map((r) => [r.id, r.context.temperatureC]).sort()).toEqual([['gut', 21], ['kaputt', null]])
    expect(results.find((r) => r.id === 'kaputt')!.values).toEqual({ left: 41, right: 43 })
    expect(report.rejected).toEqual([])
    expect(report.repaired.map((r) => [r.kind, r.id])).toEqual([['testDays', '-/tag-1'], ['results', `${p}/kaputt`]])
    expect((report.repaired[0].raw as Lose).conditions.temperatureC, 'Rohwert bleibt vermerkt').toBe(215)
  })

  test('ist noch mehr falsch, bleibt der Eintrag in der Quarantäne', () => {
    const s = demo() as Lose
    s.testDays = [tag([person(s as StoredData)], 215, { stationMinutes: 999 })]
    const { data, report } = parseStoredData(klon(s))
    expect(data!.testDays).toEqual([])
    expect(report.repaired).toEqual([])
    expect(report.rejected).toHaveLength(1)
  })

  test('ein Serverdokument mit dieser Angabe gilt als lesbar', () => {
    const a = klon(demo().athletes[0]) as Lose
    a.results = [wert('kaputt', 215)]
    const read = readAthlete(a, 52)
    expect(read.quarantine).toEqual([])
    expect(read.athlete!.results.map((r) => r.id)).toEqual(['kaputt'])
  })
})

test('beim Laden: Meldung mit Wert, gleich gespeichert, Rohwert in der Quarantäne; bestätigt bleibt bestätigt', async ({ page }) => {
  const s = demo() as Lose
  const p = person(s as StoredData)
  s.testDays = [tag([p], 215)]
  s.athletes.at(-1).results = [wert('kaputt', 215)]
  await openStore(page, s as StoredData)
  const meldung = page.getByTestId('repaired-notice')
  await expect(meldung).toContainText('Testtag «Hallentag»: Die Temperatur 215 °C war nicht plausibel und wurde entfernt. Bitte nachtragen')
  await expect(meldung).toContainText('1 Messwert vom Testtag')
  await expect(page.getByTestId('rejected-notice')).toHaveCount(0)
  expect((await lies(page)).testDays[0].conditions.temperatureC).toBeNull()
  const q = await liesQ(page)
  expect(q.map((e) => [e.kind, (e.raw.conditions ?? e.raw.context).temperatureC])).toEqual([['testDays', 215], ['results', 215]])

  await neuLaden(page)
  await expect(meldung, 'unbestätigt steht sie wieder da').toBeVisible()
  await meldung.getByRole('button', { name: 'Verstanden' }).click()
  await expect(meldung).toHaveCount(0)
  await neuLaden(page)
  await expect(page.getByTestId('data-load-notice')).toHaveCount(0)
  expect(await liesQ(page)).toHaveLength(2)
})

test('aus der Quarantäne: Testtag und Ergebnis kommen einmal zurück, auch nach zweimal Laden; Gelöschtes bleibt gelöscht', async ({ page }) => {
  const s = demo()
  const p = person(s)
  const vorher = s.athletes.at(-1)!.results.length
  await mitQuarantaene(page, s, [inQuarantaene('testDays', '-/tag-1', tag([p], 215)), inQuarantaene('results', `${p}/kaputt`, wert('kaputt', 215))])
  await expect(page.getByTestId('repaired-notice')).toContainText('215 °C')
  await neuLaden(page)
  const da = await lies(page)
  expect(da.testDays.filter((d) => d.id === 'tag-1')).toHaveLength(1)
  const results = da.athletes.find((a) => a.id === p)!.results
  expect(results).toHaveLength(vorher + 1)
  expect(results.find((r) => r.id === 'kaputt')).toMatchObject({ values: { left: 41, right: 43 }, context: { temperatureC: null } })

  // Danach gelöscht: die Quarantäne holt ihn nicht wieder.
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    d.testDays = []
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  })
  await neuLaden(page)
  expect((await lies(page)).testDays).toEqual([])
})

test('nichts wird überschrieben, verdoppelt oder gegen den Willen zurückgeholt', async ({ page }) => {
  const s = demo()
  const p = person(s)
  const neu = tag([p], 22, { title: 'Neu angelegt' })
  const gleich = tag([p], 20, { id: 'tag-neu', title: 'Gleich', plannedOn: '2026-10-11' })
  s.testDays = [neu, gleich] as unknown as StoredData['testDays']
  s.deletions = [{ area: 'testDays', id: 'tag-weg', at: '2026-10-12T00:00:00.000Z', n: 1, gone: true }] as unknown as StoredData['deletions']
  await mitQuarantaene(page, s, [
    inQuarantaene('testDays', '-/tag-1', tag([p], 215)),
    inQuarantaene('testDays', '-/tag-alt', tag([p], 200, { id: 'tag-alt', title: 'Gleich', plannedOn: '2026-10-11' })),
    inQuarantaene('testDays', '-/tag-weg', tag([p], 215, { id: 'tag-weg' })),
    inQuarantaene('testDays', '-/tag-fremd', tag(['gibt-es-nicht'], 215, { id: 'tag-fremd' })),
    // Vor dem Zurücksetzen abgewiesen: die Person mit derselben Kennung ist jünger.
    inQuarantaene('testDays', '-/tag-vorher', tag([p], 215, { id: 'tag-vorher' }), { savedAt: '2000-01-01T00:00:00.000Z' }),
    inQuarantaene('results', 'gibt-es-nicht/kaputt', wert('kaputt', 215)),
  ])
  const da = await lies(page)
  expect(da.testDays.map((d) => [d.id, d.title, d.conditions.temperatureC])).toEqual([['tag-1', 'Neu angelegt', 22], ['tag-neu', 'Gleich', 20]])
  expect((await liesQ(page)).every((e) => e.settledAt && !e.repaired)).toBe(true)
  await expect(page.getByTestId('repaired-notice')).toHaveCount(0)
})

test('nachgetragen verschwindet die Meldung', async ({ page }) => {
  const s = demo() as Lose
  s.testDays = [tag([person(s as StoredData)], 215)]
  await openStore(page, s as StoredData)
  await expect(page.getByTestId('repaired-notice')).toBeVisible()
  await page.goto('/trainer/testtag/tag-1')
  const feld = page.getByLabel(/Temperatur/).first()
  await feld.fill('21,5')
  await feld.blur()
  await expect(page.getByTestId('repaired-notice')).toHaveCount(0)
  expect((await lies(page)).testDays[0].conditions.temperatureC).toBe(21.5)
})

test('Abgleich: das Zurückgeholte gilt als eigener Eintrag, das Konto bleibt lesbar', async ({ browser }) => {
  test.setTimeout(150_000)
  const server = new FakeServer()
  const store = filledStore()
  const { page } = await device(browser, server, store)
  await syncRun(page)
  // Oben steht das Ergebnis mit 215 °C; auf dem Gerät ist es schon herausgefallen.
  const oben = doc(server) as unknown as Lose
  oben.results = [...oben.results, wert('kaputt', 215)]
  await page.evaluate(([k, h]) => localStorage.setItem(k as string, JSON.stringify(h)), [Q, [inQuarantaene('results', 'athlete-1/kaputt', wert('kaputt', 215))]] as const)
  await syncRun(page)
  await syncRun(page)
  const hier = await athlete(page)
  expect(ids(hier.results).filter((id) => id === 'kaputt')).toHaveLength(1)
  expect(hier.deletions.filter((m) => m.id === 'kaputt' && m.gone)).toEqual([])
  expect(ids(doc(server).results)).toContain('kaputt')
  await expect(page.getByTestId('sync-attention')).toHaveCount(0)
})
