import { expect, test, type Browser, type Page } from '@playwright/test'
import { addOwnSession, createOwnBlock } from '../src/domain/trainingBlock'
import type { StoredData } from '../src/lib/store/localStore'
import { AT, FakeServer, TRAINER, USER, device, filledStore, syncRun, workout } from './syncServer'
import { CURRENT_SCHEMA_VERSION } from '../src/lib/store/schema'

/**
 * Dritte unabhängige Prüfung, Nachtrag zu P1 und P2: eigene Gegenbeispiele zu
 * gemerkten Beschwerden beim Umbenennen und beim Wechsel des Bestands.
 * Nachgebauter Server; kein Nachweis für den echten Abgleich.
 */
type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any
const REPORTS = 'kydon.workout.reports.v1'
const ACTIVE = 'kydon.workout.active.v1'
const STORE = 'kydon.data.v1'
const CONSENT = { 'kydon.sensitive.consent.v1': JSON.stringify({ state: 'granted', kind: 'self', pending: false, ageConfirmed: true, email: null, at: '2026-10-13T09:00:00.000Z', version: '2026-10-13' }) }
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10)
const read = (page: Page, key: string): Promise<Any> => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key)
const note = (text: string) => test.info().annotations.push({ type: 'Befund', description: text })

function plan(id = 'b-eigen'): Any {
  const now = `${day(-20)}T08:00:00.000Z`
  const weekday = new Date(`${day(0)}T12:00:00Z`).getUTCDay() || 7
  const r = addOwnSession(createOwnBlock({ id, name: 'Eigenplan', family: null, disciplineId: null, phase: 'BUILD', weeks: 6, startDay: day(-14), now }), { id: 's-heute', day: weekday, intent: 'MAX_STRENGTH', title: 'Krafttag', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, now)
  if (!r.ok) throw new Error(r.error)
  return { ...r.block, sessions: [{ ...r.block.sessions[0], blocks: [{ type: 'exercise', exerciseKey: null, name: 'Kreuzheben', sets: 3, reps: 5, load: '100 kg' }] }] }
}
const sets = [1, 2].map((set) => ({ part: 0, exerciseId: null, name: 'Kreuzheben', set, reps: 5, weightKg: 100, rir: 2 }))
const report = (id: string, athleteId: string, owner: string) => ({ id, athleteId, owner, sessionId: 's-heute', blockId: 'b-eigen', slot: day(0), day: day(0), title: 'Krafttag', pain: true, feedback: null, minutes: 20, sets, ask: true })
const unit = (athleteId: string, user: string, extra: Any = {}): Any => {
  const at = Date.now() - 60_000
  return { v: 1, kind: 'plan', title: 'Krafttag', path: `/plan/heute?s=s-heute&d=${day(0)}`, startedAt: at - 1_200_000, lastActiveAt: at, pausedAt: null, pausedMs: 0, restEnd: null, athleteId, user, data: { sets, finish: { rpe: null, minutes: null, feedback: null, pain: true } }, ...extra }
}
const store = (change?: (s: StoredData) => void): StoredData => {
  const s = filledStore()
  s.athletes[0].trainingBlocks = [plan()]
  change?.(s)
  return s
}
async function askedAndLocked(page: Page) {
  await expect(page.getByTestId('report-ask')).toBeVisible()
  await page.goto('/plan/block')
  await page.getByTestId('own-adjust-10').click()
  await expect(page.getByTestId('own-adjust-blocked')).toBeVisible()
}

test.describe('Umbenennung über den nachgebauten Abgleich', () => {
  test.beforeEach(() => { test.setTimeout(90_000) })

  test('Grabstein: Meldung, laufende Uhr und ruhende Planeinheit ziehen mit; Frage und Sperre bleiben', async ({ browser }) => {
    const server = new FakeServer()
    server.documents.push({ owner_id: USER, athlete_id: 'athlete-1', schema_version: CURRENT_SCHEMA_VERSION, document: {}, device_id: 'fremd', deleted_at: AT })
    const { page } = await device(browser, server, store(), { ...CONSENT, [REPORTS]: JSON.stringify([report('r', 'athlete-1', USER)]), [ACTIVE]: JSON.stringify(unit('athlete-1', USER, { kind: 'clock', title: 'Uhr', path: '/plan/uhr', data: {}, parent: unit('athlete-1', USER) })) })
    await syncRun(page)
    const id = (await read(page, STORE)).athletes[0].id
    expect(id).not.toBe('athlete-1')
    const w = await read(page, ACTIVE)
    expect([w.athleteId, w.parent.athleteId, w.parent.data.finish.pain]).toEqual([id, id, true])
    expect((await read(page, REPORTS)).map((r: Any) => r.athleteId)).toEqual([id])
    await askedAndLocked(page)
  })

  test('Teambeitritt mit eigenem Bestand: gleiche Kennung, andere Person', async ({ browser }) => {
    const server = new FakeServer()
    server.pools = { [USER]: USER, [TRAINER]: USER }
    const team = filledStore()
    team.athletes[0] = { ...team.athletes[0], name: 'Inhaber', createdAt: '2026-11-01T08:00:00.000Z', workouts: [workout('wT', 'Im Team')], results: [] }
    await syncRun((await device(browser, server, team)).page)
    const { page } = await device(browser, server, store((s) => { s.athletes[0].name = 'Trainerin' }), { ...CONSENT, 'kydon.team.carry': 'carry', [REPORTS]: JSON.stringify([report('r', 'athlete-1', TRAINER)]), [ACTIVE]: JSON.stringify(unit('athlete-1', TRAINER)) }, TRAINER)
    await syncRun(page)
    const s = await read(page, STORE)
    const mineId = s.athletes.find((a: Any) => a.name === 'Trainerin')?.id
    note(`Athleten: ${s.athletes.map((a: Any) => `${a.name}=${a.id.slice(0, 9)}`).join(', ')}; gewählt ${s.activeAthleteId.slice(0, 9)}`)
    expect(mineId).toBeTruthy()
    expect(mineId).not.toBe('athlete-1')
    expect((await read(page, REPORTS)).map((r: Any) => r.athleteId)).toEqual([mineId])
    expect((await read(page, ACTIVE)).athleteId).toBe(mineId)
  })

  for (const both of [false, true]) {
    test(`Zwei Athleten mit gleichem createdAt, ${both ? 'beide' : 'einer'} umbenannt`, async ({ browser }) => {
      const server = new FakeServer()
      for (const id of both ? ['athlete-1', 'a-zwei'] : ['athlete-1']) server.documents.push({ owner_id: USER, athlete_id: id, schema_version: CURRENT_SCHEMA_VERSION, document: {}, device_id: 'fremd', deleted_at: AT })
      const { page } = await device(browser, server, store((s) => { s.athletes.push({ ...structuredClone(s.athletes[0]), id: 'a-zwei', name: 'Zwei', isSelf: false }) }), { ...CONSENT, [REPORTS]: JSON.stringify([report('eins', 'athlete-1', USER), report('zwei', 'a-zwei', USER)]) })
      await syncRun(page)
      const s = await read(page, STORE)
      const of = (name: (n: string) => boolean) => s.athletes.find((a: Any) => name(a.name)).id
      const want = { eins: of((n) => n !== 'Zwei'), zwei: of((n) => n === 'Zwei') }
      const got = Object.fromEntries((await read(page, REPORTS)).map((r: Any) => [r.id, r.athleteId]))
      note(`Kennungen bleiben im Bestand: ${Object.values(got).every((id) => s.athletes.some((a: Any) => a.id === id))}`)
      expect(got).toEqual(want)
    })
  }
})

test.describe('Wechsel des Bestands ohne Umbenennung', () => {
  /** Beitritt mit «mein Bestand bleibt bei mir»: Der eigene Athlet und der des Teams heissen beide `athlete-1`. */
  async function joinKeeping(browser: Browser, teamPlan: boolean, extra: Record<string, string>): Promise<Page> {
    const server = new FakeServer()
    server.pools = { [USER]: USER, [TRAINER]: TRAINER }
    const team = store((s) => { s.athletes[0] = { ...s.athletes[0], name: 'Inhaber', createdAt: '2026-11-01T08:00:00.000Z', workouts: [workout('wT', 'Im Team')], results: [], trainingBlocks: teamPlan ? [plan('b-inhaber')] : [] } })
    await syncRun((await device(browser, server, team)).page)
    const { page } = await device(browser, server, store((s) => { s.athletes[0].name = 'Trainerin' }), { ...CONSENT, ...extra }, TRAINER)
    await syncRun(page)
    server.pools = { [USER]: USER, [TRAINER]: USER }
    await page.evaluate(() => localStorage.setItem('kydon.team.carry', 'keep'))
    await syncRun(page)
    await expect.poll(async () => (await read(page, STORE)).athletes.map((a: Any) => a.name)).toEqual(['Inhaber'])
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await page.waitForTimeout(800)
    return page
  }
  test.beforeEach(() => { test.setTimeout(120_000) })

  for (const old of [false, true]) test(`Gemerkte Beschwerden ${old ? 'aus der Zeit vor P3 (ohne Anlagezeitpunkt) ' : ''}sperren nicht den Plan der gleich benannten Person des Teams`, async ({ browser }) => {
    if (old) test.fail(true, 'P3, Rest: Eine Meldung ohne `athleteCreatedAt` gilt weiter nach der Kennung und trifft die andere Person')
    const page = await joinKeeping(browser, true, { [REPORTS]: JSON.stringify([{ ...report('r', 'athlete-1', TRAINER), ...(old ? {} : { athleteCreatedAt: store().athletes[0].createdAt }) }]) })
    note(`Frage bei der fremden Person: ${await page.getByTestId('report-ask').count()}`)
    await page.goto('/plan/block')
    await page.getByTestId('own-adjust-10').click()
    await expect(page.getByTestId('own-adjust-preview')).toBeVisible()
    note(`Plan der fremden Person gesperrt: ${await page.getByTestId('own-adjust-blocked').count()}`)
    await expect(page.getByTestId('own-adjust-blocked')).toHaveCount(0)
  })

  test('Laufende Einheit der Trainerin, nach drei Stunden: nicht bei der fremden Person gesichert', async ({ browser }) => {
    const old = Date.now() - 4 * 3_600_000
    const page = await joinKeeping(browser, false, { [ACTIVE]: JSON.stringify(unit('athlete-1', TRAINER, { startedAt: old - 1_200_000, lastActiveAt: old })) })
    // Beim ersten Öffnen sichert die App noch in den eigenen Bestand; danach darf beim Inhaber nichts auftauchen.
    const a = (await read(page, STORE)).athletes[0]
    note(`beim Inhaber: ${a.workouts.map((w: Any) => w.title).join(', ')}; Frage ${await page.getByTestId('report-ask').count()}`)
    expect(a.workouts.map((w: Any) => w.title)).toEqual(['Im Team'])
    expect(await page.getByTestId('report-ask').count()).toBe(0)
  })
})
