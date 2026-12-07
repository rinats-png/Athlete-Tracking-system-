import { expect, test, type Page } from '@playwright/test'
import { emptyData } from '../src/lib/store/schema'
import type { StoredDiaryEntry } from '../src/lib/store/localStore'
import { ATHLETE_DOCUMENT_SCHEMA_VERSION, stripSeries } from '../src/lib/supabase/series'
import type { AthleteDocumentRow } from '../src/lib/supabase/syncReads'
import { openGuest, stubSession } from './helpers'

const athleteId = 'athlete-1'
const otherPool = '00000000-0000-4000-8000-000000000009'
const user = stubSession().user
const stableTime = '2026-09-01T10:00:00.000Z'

const diary = (id: string, day: string, weightKg: number, time = stableTime): StoredDiaryEntry => ({
  id, day, weightKg, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null,
  steps: null, adherence: null, sessions: [], note: '', createdAt: time, updatedAt: time,
})

interface FixtureSeries {
  owner_id: string
  athlete_id: string
  kind: string
  entry_id: string
  day: string
  payload: Record<string, unknown>
  device_id: string
  updated_at: string
  deleted_at: string | null
}

class FixtureServer {
  documents = new Map<string, AthleteDocumentRow>()
  series = new Map<string, FixtureSeries>()
  poolUnavailable = false
  queries: URL[] = []
  onBeforeSeriesWrite?: () => void
  onBeforeDocumentsRead?: () => Promise<void>

  addDiary(entry: StoredDiaryEntry, updatedAt = stableTime) {
    this.series.set(entry.id, {
      owner_id: user.id, athlete_id: athleteId, kind: 'diary', entry_id: entry.id, day: entry.day,
      payload: { ...entry }, device_id: 'external-device', updated_at: updatedAt, deleted_at: null,
    })
  }

  async attach(page: Page) {
    await page.route(/https:\/\/[^/]+\.supabase\.(?:co|invalid)\//, async (route) => {
      const request = route.request()
      const url = new URL(request.url())
      const params = url.searchParams
      const method = request.method()
      const from = (key: string) => params.get(key)?.replace(/^eq\./, '')
      const limit = Number(params.get('limit') ?? 1000)
      const json = (body: unknown, status = 200) =>
        route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
      const noRow = () => json({ code: 'PGRST116', message: 'Cannot coerce the result to a single object', details: 'The result contains 0 rows' }, 406)
      this.queries.push(url)
      if (url.pathname === '/auth/v1/user') return json(user)
      if (url.pathname.endsWith('/my_pool_owner')) {
        return this.poolUnavailable ? json({ code: '08006', message: 'Testverbindung unterbrochen' }, 503) : json(user.id)
      }
      if (url.pathname.endsWith('/athlete_documents')) {
        if (from('owner_id') && from('owner_id') !== user.id) return json([])
        if (method === 'GET') {
          const beforeRead = this.onBeforeDocumentsRead
          this.onBeforeDocumentsRead = undefined
          await beforeRead?.()
          return json([...this.documents.values()].filter((row) => {
            const filter = params.get('athlete_id')
            return filter?.startsWith('gt.') ? row.athlete_id > filter.slice(3) : true
          }).sort((a, b) => a.athlete_id.localeCompare(b.athlete_id)).slice(0, limit))
        }
        const payload = request.postDataJSON() as AthleteDocumentRow & { owner_id: string }
        if (payload.owner_id !== user.id) return json({ code: '42501' }, 403)
        if (method === 'POST' && this.documents.has(payload.athlete_id)) return json({ code: '23505' }, 409)
        const previous = this.documents.get(payload.athlete_id)
        if (method === 'PATCH' && (!previous || previous.updated_at !== from('updated_at'))) return noRow()
        const row = { ...payload, deleted_at: null, updated_at: new Date().toISOString() }
        this.documents.set(row.athlete_id, row)
        return json({ updated_at: row.updated_at }, 201)
      }
      if (url.pathname.endsWith('/athlete_series')) {
        if (method === 'GET') {
          if (from('owner_id') !== user.id) return json([])
          const ids = params.get('entry_id')?.match(/^in\.\((.*)\)$/)?.[1]?.split(',')
          const since = params.get('updated_at')?.slice(4)
          const pageAfter = params.get('or')?.match(/entry_id\.gt\."([^"]+)"/)?.[1]
          const cursorTime = params.get('or')?.match(/updated_at\.gt\."([^"]+)"/)?.[1]
          return json([...this.series.values()]
            .filter((row) => !ids || ids.includes(row.entry_id))
            .filter((row) => !since || row.updated_at >= since)
            .filter((row) => !pageAfter || row.updated_at > cursorTime! || (row.updated_at === cursorTime && row.entry_id > pageAfter))
            .sort((a, b) => a.updated_at.localeCompare(b.updated_at) || a.entry_id.localeCompare(b.entry_id))
            .slice(0, limit))
        }
        const hook = this.onBeforeSeriesWrite
        this.onBeforeSeriesWrite = undefined
        hook?.()
        if (method === 'POST') {
          const rows = request.postDataJSON() as FixtureSeries[]
          if (rows.some((row) => row.owner_id !== user.id)) return json({ code: '42501' }, 403)
          if (rows.some((row) => this.series.has(row.entry_id))) return json({ code: '23505' }, 409)
          for (const row of rows) this.series.set(row.entry_id, { ...row, updated_at: new Date().toISOString() })
          return json([], 201)
        }
        const id = from('entry_id') ?? ''
        const previous = this.series.get(id)
        if (!previous || previous.owner_id !== from('owner_id') || previous.deleted_at || previous.updated_at !== from('updated_at')) return noRow()
        const row = { ...previous, ...request.postDataJSON(), updated_at: new Date().toISOString() }
        this.series.set(id, row)
        return json({ entry_id: id })
      }
      return json([])
    })
  }
}

async function prepare(page: Page, fixture: FixtureServer, withAthlete = false) {
  await fixture.attach(page)
  await openGuest(page)
  if (withAthlete) {
    const store = emptyData()
    const original = store.athletes[0]
    store.athletes[0] = {
      ...original, id: athleteId, name: 'Synthetisches Geräteprofil',
      profile: { ...original.profile, onboardingCompletedAt: stableTime },
    }
    store.activeAthleteId = athleteId
    await page.evaluate((data) => localStorage.setItem('kydon.data.v1', JSON.stringify(data)), store)
  }
  await page.evaluate(() => localStorage.removeItem('kydon.sync.enabled'))
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
}

async function sync(page: Page) {
  const button = page.getByTestId('sync-panel').getByRole('button', { name: 'Jetzt abgleichen' })
  await button.click()
  await expect(button).toBeEnabled()
}

async function entries(page: Page): Promise<StoredDiaryEntry[]> {
  return page.evaluate((id) => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    return data.athletes.find((athlete: { id: string }) => athlete.id === id)?.diary ?? []
  }, athleteId)
}

test('zwei Browser übernehmen Änderungen und löschen denselben Eintrag ohne Wiederbelebung', async ({ browser, page }) => {
  const fixture = new FixtureServer()
  await prepare(page, fixture, true)
  await sync(page)
  expect(fixture.documents.get(athleteId)?.schema_version).toBe(ATHLETE_DOCUMENT_SCHEMA_VERSION)
  const secondDevice = await browser.newContext({ locale: 'de-DE', serviceWorkers: 'block' })
  try {
    const second = await secondDevice.newPage()
    await prepare(second, fixture)
    await sync(second)
    await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
    const weight = page.getByRole('spinbutton', { name: 'Gewicht', exact: true })
    await expect(weight).toBeVisible()
    await page.context().setOffline(true)
    await weight.fill('78')
    await weight.press('Tab')
    await expect.poll(async () => (await entries(page))[0]?.weightKg).toBe(78)
    expect(fixture.series.size).toBe(0)
    await page.context().setOffline(false)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await sync(page)
    await expect.poll(() => fixture.series.size).toBe(1)
    await sync(second)
    expect((await entries(second))[0]?.weightKg).toBe(78)

    await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
    await weight.fill('')
    await weight.press('Tab')
    await expect.poll(async () => (await entries(page)).length).toBe(0)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await sync(page)
    const tombstone = [...fixture.series.values()][0]
    expect(tombstone.deleted_at).toBeTruthy()
    expect(tombstone.payload).toEqual({})

    await sync(second)
    expect(await entries(second)).toEqual([])
    await sync(page)
    expect(await entries(page)).toEqual([])
  } finally {
    await secondDevice.close()
  }
})

test('ein Zeitstempel mit mehr als einer Seite wird vollständig gelesen', async ({ page }) => {
  const fixture = new FixtureServer()
  await prepare(page, fixture, true)
  await sync(page)
  for (let i = 0; i < 253; i++) {
    const day = new Date(Date.UTC(2025, 0, i + 1)).toISOString().slice(0, 10)
    fixture.addDiary(diary(`day-${String(i).padStart(3, '0')}`, day, 80))
  }
  await sync(page)
  expect(await entries(page)).toHaveLength(253)
  const next = fixture.queries.find((url) => url.searchParams.has('or'))
  expect(next?.searchParams.get('or')).toContain('entry_id.gt."day-249"')
})

test('ein zwischen Lesen und Schreiben geänderter Eintrag bleibt erhalten', async ({ page }) => {
  const fixture = new FixtureServer()
  await prepare(page, fixture, true)
  await sync(page)
  await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  const weight = page.getByRole('spinbutton', { name: 'Gewicht', exact: true })
  await weight.fill('77')
  await weight.press('Tab')
  await expect.poll(async () => (await entries(page))[0]?.weightKg).toBe(77)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await sync(page)
  const saved = (await entries(page))[0]
  await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  await weight.fill('78')
  await weight.press('Tab')
  await expect.poll(async () => (await entries(page))[0]?.weightKg).toBe(78)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  fixture.onBeforeSeriesWrite = () => {
    const later = new Date(Date.now() + 1_000).toISOString()
    fixture.addDiary({ ...saved, weightKg: 79, updatedAt: later }, later)
  }
  await sync(page)
  expect(fixture.series.get(saved.id)?.payload.weightKg).toBe(79)
  await sync(page)
  expect((await entries(page))[0]?.weightKg).toBe(79)
})

test('ein Pool-Fehler lässt einen vorhandenen Team-Bestand unangetastet', async ({ page }) => {
  const fixture = new FixtureServer()
  fixture.poolUnavailable = true
  await prepare(page, fixture, true)
  await page.evaluate(({ pool }) => localStorage.setItem('kydon.sync.v1', JSON.stringify({ pool, seen: {} })), { pool: otherPool })
  await sync(page)
  expect(fixture.queries.some((url) => url.pathname.endsWith('/my_pool_owner'))).toBe(true)
  expect(fixture.queries.filter((url) => /\/athlete_(?:documents|series)$/.test(url.pathname))).toEqual([])
  const preserved = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))
  expect(preserved.activeAthleteId).toBe(athleteId)
  expect(preserved.athletes[0].name).toBe('Synthetisches Geräteprofil')
})

test('eine verspätete Antwort wird nach einem Kontowechsel nicht übernommen', async ({ page }) => {
  const fixture = new FixtureServer()
  const athlete = { ...emptyData().athletes[0], name: 'Synthetischer Altbestand' }
  fixture.documents.set(athleteId, {
    athlete_id: athleteId, schema_version: ATHLETE_DOCUMENT_SCHEMA_VERSION, document: stripSeries(athlete),
    updated_at: stableTime, device_id: 'external-device', deleted_at: null,
  })
  fixture.onBeforeDocumentsRead = () => page.evaluate((newOwner) => {
    localStorage.setItem('kydon.sync.user', newOwner)
  }, otherPool)
  await prepare(page, fixture)
  await sync(page)
  expect(fixture.queries.some((url) => url.pathname.endsWith('/athlete_documents'))).toBe(true)
  expect(fixture.queries.some((url) => url.pathname.endsWith('/athlete_series'))).toBe(false)
  const text = await page.evaluate(() => localStorage.getItem('kydon.data.v1'))
  expect(text).not.toContain(athlete.name)
})
