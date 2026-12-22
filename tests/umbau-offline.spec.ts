import { expect, test, type Browser, type BrowserContext, type Page, type Route } from '@playwright/test'
import { emptyData, parseStoredData } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData, StoredWorkout } from '../src/lib/store/localStore'
import { isBlankPlaceholder } from '../src/lib/store/placeholder'
import { stubSession } from './helpers'

/**
 * Datenverlust beim Abgleich (Umbau, Auftrag G).
 *
 * Gegen einen gefälschten Server mit Zustand (Dokumente, Zeitreihen,
 * Serverzeit), den sich mehrere Geräte teilen. Nur synthetische Daten; keine
 * Anfrage geht nach aussen.
 */

const USER = '00000000-0000-4000-8000-000000000001'

type Row = Record<string, unknown>

/** PostgREST im Kleinen: eq/gt/is, order, limit/offset, insert, update, upsert. */
class FakeServer {
  documents: Row[] = []
  series: Row[] = []
  private clock = 0
  /** Wessen Bestand `my_pool_owner` nennt — für Teams ein anderer als das Konto. */
  poolOwner = USER
  /** Höchstens so viele Zeilen je Antwort, wie beim echten Dienst. */
  maxRows = 1000
  private gate: { match: (method: string, url: string) => boolean; reached: () => void; open: Promise<void> } | null = null

  now(): string {
    this.clock = Math.max(Date.now(), this.clock + 1)
    return new Date(this.clock).toISOString()
  }

  /** Die nächste passende Anfrage anhalten. `reached` meldet ihr Eintreffen, `release` lässt sie durch. */
  hold(match: (method: string, url: string) => boolean): { reached: Promise<void>; release: () => void } {
    let release!: () => void
    let reached!: () => void
    const open = new Promise<void>((r) => (release = r))
    const arrived = new Promise<void>((r) => (reached = r))
    this.gate = { match, reached, open }
    return { reached: arrived, release }
  }

  live(kind: string): Row[] {
    return this.series.filter((r) => r.kind === kind && !r.deleted_at)
  }

  async attach(context: BrowserContext) {
    await context.route('**/*.supabase.co/**', (route) => this.handle(route))
  }

  private async handle(route: Route) {
    const req = route.request()
    const url = new URL(req.url())
    const method = req.method()
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    const gate = this.gate
    if (gate?.match(method, req.url())) {
      this.gate = null
      gate.reached()
      await gate.open
    }
    const path = url.pathname
    if (path.endsWith('/auth/v1/user')) return json(200, { id: USER, email: 'pruef@baseline.test' })
    if (path.endsWith('/rest/v1/rpc/my_pool_owner')) return json(200, this.poolOwner)
    const table = path.endsWith('/rest/v1/athlete_documents') ? this.documents : path.endsWith('/rest/v1/athlete_series') ? this.series : null
    if (!table) return path.includes('/rest/v1/') ? json(200, []) : route.abort()

    const filters = [...url.searchParams].filter(([k]) => !['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k))
    const matches = (row: Row) =>
      filters.every(([key, value]) => {
        const [op, ...rest] = value.split('.')
        const arg = rest.join('.')
        if (op === 'eq') return String(row[key]) === arg
        if (op === 'gt') return String(row[key]) > arg
        if (op === 'is') return row[key] == null
        if (op === 'in') return arg.slice(1, -1).split(',').map((v) => v.replace(/^"|"$/g, '')).includes(String(row[key]))
        throw new Error(`Filter ${op} nicht nachgebildet`)
      })
    const single = (req.headers()['accept'] ?? '').includes('pgrst.object')
    const answer = (rows: Row[]) => {
      if (!single) return json(200, rows)
      return rows.length === 1 ? json(200, rows[0]) : json(406, { code: 'PGRST116', details: 'The result contains 0 rows', message: 'no rows' })
    }

    if (method === 'GET') {
      let rows = table.filter(matches)
      const order = (url.searchParams.get('order') ?? '').split(',').filter(Boolean).map((o) => o.split('.'))
      if (order.length) {
        rows = [...rows].sort((a, b) => {
          for (const [key, dir] of order) {
            const c = String(a[key]).localeCompare(String(b[key]))
            if (c) return dir === 'desc' ? -c : c
          }
          return 0
        })
      }
      const offset = Number(url.searchParams.get('offset') ?? 0)
      const limit = Math.min(Number(url.searchParams.get('limit') ?? this.maxRows), this.maxRows)
      return answer(rows.slice(offset, offset + limit))
    }

    const body = req.postDataJSON() as Row | Row[]
    if (method === 'PATCH') {
      const rows = table.filter(matches)
      for (const row of rows) Object.assign(row, body, { updated_at: this.now() })
      return answer(rows)
    }
    if (method === 'POST') {
      const conflict = url.searchParams.get('on_conflict')?.split(',') ?? (table === this.documents ? ['owner_id', 'athlete_id'] : [])
      const written: Row[] = []
      for (const incoming of Array.isArray(body) ? body : [body]) {
        const found = table.find((r) => conflict.every((k) => r[k] === incoming[k]))
        if (found && !url.searchParams.get('on_conflict')) return json(409, { code: '23505', message: 'duplicate key' })
        const row = found ?? { deleted_at: null }
        Object.assign(row, JSON.parse(JSON.stringify(incoming)), { updated_at: this.now() })
        if (!found) table.push(row)
        written.push(row)
      }
      return answer(written)
    }
    return route.abort()
  }
}

// --- Synthetischer Bestand ----------------------------------------------------

const AT = '2026-12-01T10:00:00.000Z'

function workout(id: string, title: string): StoredWorkout {
  return {
    id, day: '2026-12-01', title, durationMin: null, rpe: null, diarySessionId: null, note: '', createdAt: AT, updatedAt: AT,
    exercises: [{ id: `${id}-e`, exerciseKey: 'back_squat', customName: '', sets: [{ id: `${id}-s`, weightKg: 100, reps: 5, rir: 2 }] }],
  }
}

function blankStore(): StoredData {
  const store = emptyData()
  store.athletes[0].profile.onboardingCompletedAt = AT
  return store
}

function filledStore(): StoredData {
  const store = blankStore()
  const a = store.athletes[0]
  a.results = [{
    id: 'r1', testSlug: 'cooper_12min', performedAt: AT, values: { distance_m: 3000 }, metrics: {}, score: 3000,
    bodyWeightKg: 75, ageYears: 30, sex: 'male', assessmentId: null, createdAt: AT,
  } as unknown as StoredAthlete['results'][number]]
  a.workouts = [workout('w1', 'Erste Einheit'), workout('w2', 'Zweite Einheit')]
  const parsed = parseStoredData(JSON.parse(JSON.stringify(store)))
  expect(parsed.report.rejected).toEqual([])
  return parsed.data!
}

// --- Geräte -------------------------------------------------------------------

async function device(browser: Browser, server: FakeServer, store: StoredData, extra: Record<string, string> = {}): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext()
  await context.route('**/fonts.g**', (route) => route.abort())
  await server.attach(context)
  await context.addInitScript(({ store, session, extra }) => {
    if (sessionStorage.getItem('geraet')) return
    sessionStorage.setItem('geraet', '1')
    localStorage.setItem('kydon.theme', 'dark')
    localStorage.setItem('kydon.locale', 'de')
    localStorage.setItem('kydon.intro', 'off')
    localStorage.setItem('kydon.whatsnew.seen', '9999-12-31')
    localStorage.setItem('kydon.mode', 'own')
    localStorage.setItem('kydon.analytics.consent.v1', JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }))
    localStorage.setItem('kydon.account.v1', JSON.stringify({ name: 'Prueflauf', email: 'pruef@baseline.test', role: 'athlete', planId: null, createdAt: '2026-01-01T00:00:00.000Z', dpaAcceptedAt: null, dpaVersion: null }))
    localStorage.setItem('kydon.auth', JSON.stringify(session))
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    for (const [key, value] of Object.entries(extra)) localStorage.setItem(key, value)
  }, { store, session: stubSession(), extra })
  const page = await context.newPage()
  return { context, page }
}

const athlete = (page: Page): Promise<StoredAthlete> =>
  page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0])

const syncState = (page: Page): Promise<{ lastSyncedAt: string | null; conflicts: string[] }> =>
  page.evaluate(() => JSON.parse(localStorage.getItem('kydon.sync.v1') ?? '{"lastSyncedAt":null,"conflicts":[]}'))

/** Seite (neu) laden und warten, bis der automatische Abgleich einmal durch ist. */
async function syncRun(page: Page, path = '/') {
  const before = page.url() === 'about:blank' ? null : (await syncState(page)).lastSyncedAt
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  await expect.poll(async () => (await syncState(page)).lastSyncedAt, { timeout: 20_000 }).not.toBe(before)
}

test.describe('Löschen einzelner Einträge', () => {
  test('ein gelöschtes Training verschwindet auf dem Server und auf dem zweiten Gerät', async ({ browser }) => {
    const server = new FakeServer()
    const a = await device(browser, server, filledStore())
    await syncRun(a.page, '/training')
    expect(server.live('workout')).toHaveLength(2)

    const b = await device(browser, server, filledStore())
    await syncRun(b.page)

    await a.page.getByRole('button', { name: 'Training löschen: Erste Einheit' }).or(a.page.getByRole('button', { name: /löschen: Erste Einheit/i })).first().click()
    await expect.poll(async () => (await athlete(a.page)).workouts.map((w) => w.id)).toEqual(['w2'])
    await syncRun(a.page, '/training')

    expect(server.live('workout').map((r) => r.entry_id)).toEqual(['w2'])
    await syncRun(b.page)
    await expect.poll(async () => (await athlete(b.page)).workouts.map((w) => w.id)).toEqual(['w2'])
    await a.context.close()
    await b.context.close()
  })

  test('ein geleerter Tagebuchtag bekommt einen Grabstein', async ({ browser }) => {
    const server = new FakeServer()
    const store = filledStore()
    const a = await device(browser, server, store)
    await syncRun(a.page, '/tagebuch')
    const weight = a.page.getByLabel(/^Gewicht|Körpergewicht/).first()
    await weight.fill('80')
    await weight.blur()
    await expect.poll(async () => (await athlete(a.page)).diary.length).toBe(1)
    await syncRun(a.page, '/tagebuch')
    expect(server.live('diary')).toHaveLength(1)

    await weight.fill('')
    await weight.blur()
    await expect.poll(async () => (await athlete(a.page)).diary.length).toBe(0)
    await syncRun(a.page, '/tagebuch')
    expect(server.live('diary')).toHaveLength(0)
    await a.context.close()
  })
})

test.describe('Einträge während eines Abgleichs', () => {
  test('ein Eintrag, der während eines Laufs entsteht, geht beim nächsten hoch', async ({ browser }) => {
    const server = new FakeServer()
    const a = await device(browser, server, filledStore())
    // Der Lauf hängt beim ersten Holen: sein Bestand ist gelesen, geschrieben ist noch nichts.
    const gate = server.hold((method, url) => method === 'GET' && url.includes('athlete_documents'))
    await a.page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
    await gate.reached
    const weight = a.page.getByLabel(/^Gewicht|Körpergewicht/).first()
    await weight.fill('80')
    await weight.blur()
    await expect.poll(async () => (await athlete(a.page)).diary.length).toBe(1)
    gate.release()
    await expect.poll(async () => (await syncState(a.page)).lastSyncedAt).not.toBeNull()
    expect(server.live('workout'), 'der erste Lauf hat die alten Einträge geschrieben').toHaveLength(2)

    await syncRun(a.page, '/tagebuch')
    expect(server.live('diary'), 'der Tagebuchtag liegt auf dem Server').toHaveLength(1)
    await a.context.close()
  })
})

test.describe('Der Platzhalter «athlete-1»', () => {
  async function seeded(browser: Browser) {
    const server = new FakeServer()
    const a = await device(browser, server, filledStore())
    await syncRun(a.page)
    expect(server.documents).toHaveLength(1)
    return { server, a }
  }

  test('ein zweites, leeres Gerät bekommt Ergebnisse und Trainings', async ({ browser }) => {
    const { server, a } = await seeded(browser)
    const b = await device(browser, server, blankStore())
    await syncRun(b.page)
    await expect.poll(async () => (await athlete(b.page)).results.map((r) => r.id)).toEqual(['r1'])
    await expect.poll(async () => (await athlete(b.page)).workouts.length).toBe(2)
    expect((await syncState(b.page)).conflicts).toEqual([])
    await a.context.close()
    await b.context.close()
  })

  test('nach dem Einstieg (Profil, Gewicht) kommt der Kontostand, das Gewicht bleibt, der Server verliert nichts', async ({ browser }) => {
    const { server, a } = await seeded(browser)
    const store = blankStore()
    store.athletes[0].profile.sex = 'male'
    store.athletes[0].biometrics = [{ id: 'm1', measuredOn: '2026-12-20', bodyWeightKg: 81, bodyFatPercent: null, restingHr: null, createdAt: AT }]
    const b = await device(browser, server, store)
    await syncRun(b.page)
    await expect.poll(async () => (await athlete(b.page)).results.map((r) => r.id)).toEqual(['r1'])
    expect((await athlete(b.page)).biometrics.map((m) => m.bodyWeightKg)).toContain(81)
    expect((await syncState(b.page)).conflicts).toEqual([])
    await syncRun(b.page)
    const doc = server.documents[0].document as StoredAthlete
    expect(doc.results.map((r) => r.id)).toEqual(['r1'])
    expect(doc.biometrics.map((m) => m.bodyWeightKg)).toContain(81)
    await a.context.close()
    await b.context.close()
  })

  test('nach «alles löschen» auf demselben Gerät kommen auch die Trainings zurück', async ({ browser }) => {
    const { server, a } = await seeded(browser)
    await syncRun(a.page)
    await a.page.evaluate((store) => localStorage.setItem('kydon.data.v1', JSON.stringify(store)), blankStore())
    await syncRun(a.page)
    await expect.poll(async () => (await athlete(a.page)).results.length).toBe(1)
    await expect.poll(async () => (await athlete(a.page)).workouts.length).toBe(2)
    expect(server.live('workout')).toHaveLength(2)
    await a.context.close()
  })

  test('im Team weicht der eigene Einstiegsstand nicht in den Athleten des Inhabers', async ({ browser }) => {
    const server = new FakeServer()
    server.poolOwner = '00000000-0000-4000-8000-000000000002'
    server.documents = [{ owner_id: server.poolOwner, athlete_id: 'athlete-1', schema_version: filledStore().version, document: { ...filledStore().athletes[0], workouts: [] }, device_id: 'fremd', updated_at: server.now(), deleted_at: null }]
    const store = blankStore()
    store.athletes[0].biometrics = [{ id: 'm1', measuredOn: '2026-12-20', bodyWeightKg: 81, bodyFatPercent: null, restingHr: null, createdAt: AT }]
    const b = await device(browser, server, store, { 'kydon.team.carry': 'carry' })
    await syncRun(b.page)
    await syncRun(b.page)
    expect((server.documents[0].document as StoredAthlete).biometrics).toEqual([])
    expect((await athlete(b.page)).biometrics.map((m) => m.bodyWeightKg)).toEqual([81])
    expect((await syncState(b.page)).conflicts).toEqual(['athlete-1'])
    await b.context.close()
  })

  test('ein Athlet mit Plan, Notiz oder Vorlage gilt nicht als leer', () => {
    const blank = emptyData().athletes[0]
    expect(isBlankPlaceholder(blank)).toBe(true)
    for (const patch of [
      { notes: 'x' },
      { trainingBlocks: [{ id: 'b' }] },
      { planTemplates: [{ id: 't' }] },
      { customExercises: [{ id: 'c' }] },
      { health: { ...blank.health, labs: [{ id: 'l' }] } },
      { audit: [{ action: 'deleted' }] },
    ]) {
      expect(isBlankPlaceholder({ ...blank, ...(patch as unknown as Partial<StoredAthlete>) }), Object.keys(patch)[0]).toBe(false)
    }
  })
})
