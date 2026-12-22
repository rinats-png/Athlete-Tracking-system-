import { expect, test, type Browser, type BrowserContext, type Page, type Route } from '@playwright/test'
import { emptyData, parseStoredData } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData, StoredWorkout } from '../src/lib/store/localStore'
import { isBlankPlaceholder } from '../src/lib/store/placeholder'
import { importAthlete, HANDOVER_FORMAT } from '../src/lib/store/handover'
import { mergeConflict } from '../src/domain/documentMerge'
import { SENSITIVE_CONSENT_VERSION } from '../src/lib/sensitiveConsent'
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
  consent: Row[] = []
  private clock = 0
  /** Wessen Bestand `my_pool_owner` nennt — für Teams ein anderer als das Konto. */
  poolOwner = USER
  /** Höchstens so viele Zeilen je Antwort, wie beim echten Dienst. */
  maxRows = 1000
  /** Antworten auf Bestellung: die nächste passende Anfrage bekommt diesen Fehler; 'lost' = geschrieben, Antwort verloren. */
  faults: { match: (method: string, url: string) => boolean; status: number | 'lost' }[] = []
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
    const at = this.faults.findIndex((f) => f.match(method, req.url()))
    const fault = at >= 0 ? this.faults.splice(at, 1)[0].status : null
    if (typeof fault === 'number') return json(fault, { message: 'Fehler im Prüflauf' })
    if (path.endsWith('/auth/v1/token')) return json(200, stubSession())
    if (path.endsWith('/auth/v1/logout')) return route.fulfill({ status: 204 })
    if (path.endsWith('/auth/v1/user')) return json(200, { id: USER, email: 'pruef@baseline.test' })
    if (path.endsWith('/rest/v1/rpc/my_pool_owner')) return json(200, this.poolOwner)
    const table = path.endsWith('/rest/v1/athlete_documents') ? this.documents : path.endsWith('/rest/v1/athlete_series') ? this.series : path.endsWith('/rest/v1/sensitive_consents') ? this.consent : null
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
      if (fault === 'lost') return route.abort('connectionreset')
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
      for (const row of rows) {
        // Wie der Auslöser athlete_document_tombstone: ein Grabstein leert Dokument und Zeitreihen.
        const buried = table === this.documents && (body as Row).deleted_at && row.deleted_at !== (body as Row).deleted_at
        Object.assign(row, body, { updated_at: this.now() })
        if (!buried) continue
        row.document = {}
        for (const r of this.series.filter((r) => r.athlete_id === row.athlete_id)) Object.assign(r, { deleted_at: r.deleted_at ?? row.deleted_at, payload: {}, updated_at: this.now() })
      }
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
// --- Zweite Runde: Seitenabfrage, Zurückspielen, Konflikt, Wiederholung --------

const doc = (server: FakeServer, id = 'athlete-1') => server.documents.find((d) => d.athlete_id === id)!.document as StoredAthlete

/** Ein anderes Gerät ändert das Dokument. */
function changeElsewhere(server: FakeServer, patch: (a: StoredAthlete) => Partial<StoredAthlete>, id = 'athlete-1') {
  const row = server.documents.find((d) => d.athlete_id === id)!
  const current = JSON.parse(JSON.stringify(row.document)) as StoredAthlete
  Object.assign(row, { document: { ...current, ...patch(current) }, device_id: 'fremd', updated_at: server.now() })
}

function seriesRow(server: FakeServer, payload: { id: string; day: string }, kind = 'workout', athleteId = 'athlete-1'): Row {
  return { owner_id: USER, athlete_id: athleteId, kind, entry_id: payload.id, day: payload.day, payload, device_id: 'fremd', updated_at: server.now(), deleted_at: null }
}

const withResult = (a: StoredAthlete, id: string): Partial<StoredAthlete> => ({ results: [...a.results, { ...filledStore().athletes[0].results[0], id }] })

/** Den Bestand auf dem Gerät ändern, wie es eine Handlung in der App täte. */
async function changeHere(page: Page, patch: (a: StoredAthlete) => Partial<StoredAthlete>) {
  const next = await athlete(page)
  Object.assign(next, patch(next))
  await page.evaluate((a) => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    d.athletes[0] = a
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, next)
}

/** Eine Exportdatei im Profil einlesen. */
async function restore(page: Page, data: StoredData) {
  await page.locator('input[type=file][aria-label]').first().setInputFiles({
    name: 'kydon-export.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ format: 'KYDON_DATA_EXPORT', schemaVersion: data.version, appVersion: 'x', createdAt: AT, data })),
  })
}

const ids = (list: { id: string }[]) => list.map((e) => e.id).sort()

test.beforeEach(() => { test.setTimeout(150_000) })
const T = (min: number) => new Date(Date.now() + min * 60_000).toISOString()
const day0 = new Date().toLocaleDateString('sv')
const diary = (id: string, patch: object, at = AT) => ({ id, day: day0, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: AT, updatedAt: at, ...patch }) as unknown as StoredAthlete['diary'][number]
const session = (id: string) => ({ id, kind: 'strength', durationMin: 60, rpe: 7, note: 'Einheit' })
const editW1 = (at: string) => (a: StoredAthlete) => ({ workouts: a.workouts.map((w) => (w.id === 'w1' ? { ...w, title: 'Ergaenzt', updatedAt: at } : w)) })
const del = (page: Page) => page.getByRole('button', { name: /löschen: Erste Einheit/i }).first().click()

async function pair(browser: Browser, store = filledStore()) {
  const server = new FakeServer()
  const a = await device(browser, server, store)
  await syncRun(a.page)
  const b = await device(browser, server, store)
  await syncRun(b.page)
  return { server, a: a.page, b: b.page }
}

test('G1 geloescht auf A, DANACH auf B geaendert: Aenderung bleibt oder es wird gemeldet', async ({ browser }) => {
  const { server, a, b } = await pair(browser)
  await a.goto('/training'); await del(a)
  await expect.poll(async () => (await athlete(a)).workouts.length).toBe(1)
  await syncRun(a, '/training')
  await changeHere(b, editW1(T(0)))
  await syncRun(b)
  console.log('G1', server.live('workout').map((r) => r.entry_id), (await athlete(b)).workouts.map((w) => w.title), await b.getByTestId('sync-attention').count())
  expect((await athlete(b)).workouts.map((w) => w.title)).toContain('Ergaenzt')
})

test('G2 auf A geloescht (noch nicht oben), danach auf B geaendert und hochgeladen, dann A', async ({ browser }) => {
  const { server, a, b } = await pair(browser)
  await a.goto('/training'); await del(a)
  await expect.poll(async () => (await athlete(a)).workouts.length).toBe(1)
  await changeHere(b, editW1(T(0)))
  await syncRun(b)
  await syncRun(a, '/training'); await syncRun(b)
  console.log('G2', server.live('workout').map((r) => r.entry_id), (await athlete(b)).workouts.map((w) => w.title))
  expect((await athlete(b)).workouts.map((w) => w.title)).toContain('Ergaenzt')
})

test('G3 derselbe Tag auf zwei Geraeten neu angelegt, dann auf A weitergeschrieben', async ({ browser }) => {
  const { server, a, b } = await pair(browser)
  await changeHere(b, () => ({ diary: [diary('dB', { sessions: [session('sB')], note: 'Notiz B' }, T(0))] }))
  await a.goto('/tagebuch')
  const weight = a.getByLabel(/^Gewicht|Körpergewicht/).first()
  await weight.fill('80'); await weight.blur()
  await expect.poll(async () => (await athlete(a)).diary.length).toBe(1)
  await syncRun(b); await syncRun(a, '/tagebuch')
  const zwischen = (await athlete(a)).diary
  console.log('G3 zusammen', JSON.stringify(zwischen.map((d) => [d.id === 'dB' ? 'dB' : 'dA', d.weightKg, d.sessions.length, d.note])))
  await weight.fill('81'); await weight.blur()
  await expect.poll(async () => (await athlete(a)).diary.some((d) => d.weightKg === 81)).toBe(true)
  await syncRun(a, '/tagebuch'); await syncRun(b)
  const ende = (await athlete(b)).diary
  console.log('G3 ende', JSON.stringify(ende.map((d) => [d.id === 'dB' ? 'dB' : 'dA', d.weightKg, d.sessions.length, d.note])), 'server', server.live('diary').length)
  expect(ende.flatMap((d) => d.sessions)).toHaveLength(1)
})

test('G4 ohne Einwilligung: Schlaf auf A, Gewicht auf B am selben Eintrag', async ({ browser }) => {
  const s = filledStore(); s.athletes[0].diary = [diary('d1', { weightKg: 80, sleepHours: 7.5, stress: 3 })]
  const { a, b } = await pair(browser, s)
  // B kennt den Schlafwert nicht (neues Geraet): wie vom Server geholt.
  await changeHere(b, () => ({ diary: [diary('d1', { weightKg: 81 }, T(0))] }))
  await syncRun(b); await syncRun(a)
  const d = (await athlete(a)).diary[0]
  console.log('G4', d.weightKg, d.sleepHours, d.stress)
  expect(d.weightKg).toBe(81); expect(d.sleepHours).toBe(7.5)
})

test('G5 zwei Ergaenzungen am selben Tageseintrag', async ({ browser }) => {
  const s = filledStore(); s.athletes[0].diary = [diary('d1', { note: 'x' })]
  const { a, b } = await pair(browser, s)
  await changeHere(a, (x) => ({ diary: x.diary.map((d) => ({ ...d, weightKg: 80, updatedAt: T(-2) })) }))
  await changeHere(b, (x) => ({ diary: x.diary.map((d) => ({ ...d, sessions: [session('sB')] as never, updatedAt: T(-1) })) }))
  await syncRun(b); await syncRun(a); await syncRun(b)
  const d = (await athlete(a)).diary[0]
  console.log('G5', d.weightKg, d.sessions.length)
  expect(d.weightKg).toBe(80); expect(d.sessions).toHaveLength(1)
})

test('G6 Training mit Tagebuch-Einheit geloescht: Einheit auch auf B weg', async ({ browser }) => {
  const s = filledStore(); s.athletes[0].diary = [diary('d1', { day: '2026-12-01', weightKg: 80, sessions: [session('sA')] })]
  s.athletes[0].workouts[0] = { ...s.athletes[0].workouts[0], diarySessionId: 'sA', durationMin: 60, rpe: 7 }
  const { server, a, b } = await pair(browser, s)
  await a.goto('/training'); await del(a)
  await expect.poll(async () => (await athlete(a)).workouts.length).toBe(1)
  await syncRun(a, '/training'); await syncRun(b)
  console.log('G6 A', (await athlete(a)).diary[0].sessions.length, 'B', (await athlete(b)).diary[0].sessions.length, 'Server', ((server.live('diary')[0].payload as { sessions: [] }).sessions).length)
  expect((await athlete(b)).workouts).toHaveLength(1)
  expect((await athlete(b)).diary[0].sessions).toHaveLength(0)
})

test('G7 Athlet auf A geloescht, auf B danach gemessen: Messung bleibt oder es wird gemeldet', async ({ browser }) => {
  const s = filledStore(); s.athletes.push({ ...filledStore().athletes[0], id: 'b2', name: 'Bea', isSelf: false })
  const { server, b } = await pair(browser, s)
  Object.assign(server.documents.find((d) => d.athlete_id === 'b2')!, { deleted_at: new Date().toISOString(), document: {}, updated_at: server.now(), device_id: 'fremd' })
  await b.evaluate(() => { const d = JSON.parse(localStorage.getItem('kydon.data.v1')!); const x = d.athletes[1]; x.results.push({ ...x.results[0], id: 'spaeter', performedAt: new Date().toISOString() }); localStorage.setItem('kydon.data.v1', JSON.stringify(d)) })
  await syncRun(b)
  const n = await b.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes.length)
  console.log('G7 Athleten', n, 'Hinweis', await b.getByTestId('sync-attention').count())
  expect(n).toBe(2)
})

test('G8 Ergebnis auf A geloescht, B hat nur etwas anderes ergaenzt: beide Knoepfe', async () => {
  const base = filledStore().athletes[0]
  const audit = [{ id: 'x', at: AT, action: 'deleted', entity: 'result', entityId: 'r1', label: '' }] as StoredAthlete['audit']
  const A = { ...base, results: [], audit }, B = { ...base, ...withResult(base, 'r3') } as StoredAthlete
  console.log('G8 A gewinnt', ids(mergeConflict(A, B).results), 'B gewinnt', ids(mergeConflict(B, A).results))
  const ab = mergeConflict(A, B), edited = { ...base, results: [{ ...base.results[0], score: 3100 }] } as StoredAthlete
  console.log('G8 geaendert dort, geloescht hier', ids(mergeConflict(A, edited).results))
  const eq = mergeConflict({ ...base }, { ...base, consent: { grantedAt: AT, grantedBy: 'x', forMinor: false, withdrawnAt: null } })
  console.log('G8 Einwilligung nur dort, hier gewinnt', eq.consent.grantedAt)
  const w = (id: string, kg: number) => ({ id, measuredOn: '2026-12-20', bodyWeightKg: kg, bodyFatPercent: null, restingHr: null, createdAt: AT })
  console.log('G8 zwei Gewichte am selben Tag', mergeConflict({ ...base, biometrics: [w('a', 80)] }, { ...base, biometrics: [w('b', 81)] }).biometrics.map((b) => b.bodyWeightKg))
  expect(ab.results.map((r) => r.id)).toEqual(['r3'])
})

for (const keep of ['local', 'server'] as const)
  test(`G9 Knopf ${keep} nach echtem Loeschen gegen Aendern, drei Runden`, async ({ browser }) => {
    const { server, a, b } = await pair(browser)
    await changeHere(a, (d) => ({ ...withResult(d, 'rA'), name: 'A', biometrics: [{ id: 'mA', measuredOn: '2026-12-10', bodyWeightKg: 80, bodyFatPercent: 11, restingHr: 50, createdAt: AT }] }))
    await changeHere(b, (d) => ({ ...withResult(d, 'rB'), name: 'B', workouts: [...d.workouts, { ...workout('wB', 'Neu B'), updatedAt: T(0) }] }))
    await syncRun(a); await syncRun(b, '/profil')
    expect((await syncState(b)).conflicts).toEqual(['athlete-1'])
    await b.getByTestId(`conflict-keep-${keep}`).click()
    await expect.poll(async () => (await syncState(b)).conflicts).toEqual([])
    await syncRun(b); await syncRun(a); await syncRun(b)
    for (const p of [a, b]) {
      const x = await athlete(p)
      expect(ids(x.results)).toEqual(['r1', 'rA', 'rB']); expect(ids(x.workouts)).toEqual(['w1', 'w2', 'wB']); expect(x.name).toBe(keep === 'local' ? 'B' : 'A')
      expect(x.biometrics.map((m) => m.bodyWeightKg)).toEqual([80])
      expect((await syncState(p)).conflicts).toEqual([])
    }
    expect((await athlete(a)).biometrics[0].bodyFatPercent, 'nur auf A').toBe(11)
    expect(ids(doc(server).results)).toEqual(['r1', 'rA', 'rB'])
  })

test('G10 Zurueckspielen auf A, B arbeitet weiter: nichts verschwindet', async ({ browser }) => {
  const { server, a, b } = await pair(browser)
  await changeHere(b, (d) => ({ ...withResult(d, 'r2'), workouts: [...d.workouts, { ...workout('w3', 'Neu'), updatedAt: T(0) }] }))
  await syncRun(b); await syncRun(a, '/profil')
  await restore(a, filledStore())
  await expect.poll(async () => ids((await athlete(a)).results)).toEqual(['r1'])
  await expect.poll(async () => (await syncState(a)).conflicts, { timeout: 25_000 }).toEqual(['athlete-1'])
  await a.getByTestId('conflict-keep-local').click()
  await expect.poll(async () => (await syncState(a)).conflicts).toEqual([])
  await syncRun(a); await syncRun(b)
  for (const p of [a, b]) { expect(ids((await athlete(p)).results)).toEqual(['r1', 'r2']); expect(ids((await athlete(p)).workouts)).toEqual(['w1', 'w2', 'w3']) }
  expect(ids(doc(server).results)).toEqual(['r1', 'r2'])
})

test('G11 Zurueckspielen und sofort danach (vor dem Abgleich) auf A geloescht', async ({ browser }) => {
  const { server, a, b } = await pair(browser)
  await syncRun(a, '/profil')
  await restore(a, filledStore())
  await a.waitForTimeout(500)
  await a.goto('/training'); await del(a)
  await syncRun(a, '/training'); await syncRun(b)
  console.log('G11', ids((await athlete(a)).workouts), ids((await athlete(b)).workouts), server.live('workout').map((r) => r.entry_id))
  expect(ids((await athlete(b)).workouts)).toEqual(['w2'])
})

test('G12 Dokument vom Konto nicht lesbar: neues Geraet sagt es', async ({ browser }) => {
  const server = new FakeServer()
  const a = await device(browser, server, filledStore()); await syncRun(a.page)
  changeElsewhere(server, (d) => ({ results: [...d.results, { id: 'kaputt' }] as never }))
  const b = await device(browser, server, blankStore()); await syncRun(b.page, '/profil')
  console.log('G12', (await athlete(b.page)).results.length, JSON.stringify(await syncState(b.page)), await b.page.getByTestId('sync-attention').count())
  expect((await athlete(b.page)).results.length > 0 || (await b.page.getByTestId('sync-attention').count()) > 0).toBe(true)
})

test('G13 falsch gehende Uhr: spaetere Aenderung auf B (Uhr 1 h nach) gegen fruehere auf A', async ({ browser }) => {
  const { server, a, b } = await pair(browser)
  await changeHere(a, (x) => ({ workouts: x.workouts.map((w) => (w.id === 'w1' ? { ...w, title: 'A frueher', updatedAt: T(0) } : w)) }))
  await syncRun(a)
  await changeHere(b, (x) => ({ workouts: x.workouts.map((w) => (w.id === 'w1' ? { ...w, title: 'B spaeter', updatedAt: T(-60) } : w)) }))
  await syncRun(b)
  const t = (await athlete(b)).workouts.find((w) => w.id === 'w1')!.title
  console.log('G13', t, (server.series.find((r) => r.entry_id === 'w1')!.payload as StoredWorkout).title)
  expect(t).toBe('B spaeter')
})

test('G14 Zurueckspielen nach bewusstem Loeschen: Eintrag kommt nicht still auf B und Server zurueck', async ({ browser }) => {
  const { server, a, b } = await pair(browser)
  await a.goto('/training'); await del(a)
  await syncRun(a, '/profil'); await syncRun(b)
  expect(ids((await athlete(b)).workouts)).toEqual(['w2'])
  await restore(a, filledStore())
  await a.waitForTimeout(1500)
  const dialog = await a.getByRole('dialog').count()
  await syncRun(a); await syncRun(b)
  console.log('G14 Vorschau', dialog, 'B', ids((await athlete(b)).workouts), 'Server', server.live('workout').map((r) => r.entry_id))
  expect(ids((await athlete(b)).workouts)).toEqual(['w2'])
})

test('G15 dieselbe Messung auf beiden Seiten geaendert: beide Fassungen sichtbar', async ({ browser }) => {
  const { server, a, b } = await pair(browser)
  const set = (v: number) => (d: StoredAthlete) => ({ results: d.results.map((r) => ({ ...r, score: v, values: { distance_m: v } })) })
  await changeHere(a, set(3100)); await syncRun(a)
  await changeHere(b, set(3200)); await syncRun(b, '/profil')
  await b.getByTestId('conflict-keep-local').waitFor()
  const text = await b.getByTestId('sync-panel').innerText()
  console.log('G15 nennt Werte', /3[.]?100/.test(text), /3[.]?200/.test(text))
  await b.getByTestId('conflict-keep-local').click()
  await expect.poll(() => (doc(server).results[0] as { score: number }).score).toBe(3200)
  console.log('G15 danach', JSON.stringify(doc(server).results.map((r) => r.score)))
  expect(/3[.]?100/.test(text) && /3[.]?200/.test(text)).toBe(true)
})
