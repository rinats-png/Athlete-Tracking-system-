import { expect, test, type Page } from '@playwright/test'
import { addOwnSession, createOwnBlock } from '../src/domain/trainingBlock'
import type { StoredTrainingBlock } from '../src/lib/store/localStore'
import { openGuest } from './helpers'
import { AT, FakeServer, TRAINER, USER, device, filledStore, syncRun } from './syncServer'
import { CURRENT_SCHEMA_VERSION } from '../src/lib/store/schema'

/**
 * Gemerkte Beschwerden (`lib/pendingReports.ts`) folgen ihrem Athleten, wenn der
 * Abgleich ihm eine neue Kennung gibt, und gehen mit, wenn gelöscht wird. Nur
 * nachgebaute Konten und der nachgebaute Server.
 */
const ACTIVE = 'kydon.workout.active.v1'
const STORE = 'kydon.data.v1'

type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10)
const unitPath = `/plan/heute?s=s-heute&d=${day(0)}`

function block(foreign: boolean): StoredTrainingBlock {
  const now = `${day(-20)}T08:00:00.000Z`
  const weekday = new Date(`${day(0)}T12:00:00Z`).getUTCDay() || 7
  const r = addOwnSession(createOwnBlock({ id: foreign ? 'b-tpl' : 'b-eigen', name: foreign ? 'Vorlagenplan' : 'Eigenplan', family: null, disciplineId: null, phase: 'BUILD', weeks: 6, startDay: day(-14), now }), { id: 's-heute', day: weekday, intent: 'MAX_STRENGTH', title: 'Krafttag', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, now)
  if (!r.ok) throw new Error(r.error)
  const s = { ...r.block.sessions[0], blocks: [{ type: 'exercise' as const, exerciseKey: null, name: 'Kreuzheben', sets: 3, reps: 5, load: '100 kg' }] }
  return { ...r.block, templateId: foreign ? 'grappling_gpp' : null, sessions: [s] }
}
function runningUnit(extra: Record<string, unknown> = {}): Any {
  const at = Date.now() - 60_000
  const sets = [1, 2].map((set) => ({ part: 0, exerciseId: null, name: 'Kreuzheben', set, reps: 5, weightKg: 100, rir: 2 }))
  return { v: 1, kind: 'plan', title: 'Krafttag', path: unitPath, startedAt: at - 20 * 60_000, lastActiveAt: at, pausedAt: null, pausedMs: 0, restEnd: null, data: { sets, ...extra } }
}

const put = (page: Page, key: string, value: unknown) => page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify(value)] as const)
const read = (page: Page, key: string): Promise<Any> => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key)
const athlete = async (page: Page): Promise<Any> => {
  const s = await read(page, STORE)
  return s.athletes.find((a: Any) => a.id === s.activeAthleteId)
}
async function seed(page: Page, blocks: StoredTrainingBlock[], unit?: unknown) {
  await openGuest(page)
  const s = await read(page, STORE)
  s.athletes.find((a: Any) => a.id === s.activeAthleteId).trainingBlocks = blocks
  await put(page, STORE, s)
  await page.evaluate(() => localStorage.setItem('kydon.sensitive.consent.v1', JSON.stringify({ state: 'granted', kind: 'self', pending: false, ageConfirmed: true, email: null, at: '2026-10-13T09:00:00.000Z', version: '2026-10-13' })))
  if (unit) await put(page, ACTIVE, unit)
}
const REPORTS = 'kydon.workout.reports.v1'
const NOTICE = 'kydon.workout.autosaved.v1'
const OTHER = '00000000-0000-4000-8000-0000000000b2'
const CONSENT = JSON.stringify({ state: 'granted', kind: 'self', pending: false, ageConfirmed: true, email: null, at: '2026-10-13T09:00:00.000Z', version: '2026-10-13' })

const report = (id: string, athleteId: string, owner: string, extra: Record<string, unknown> = {}) => ({ id, athleteId, owner, sessionId: 's-heute', blockId: 'b-eigen', slot: day(0), day: day(0), title: 'Krafttag', pain: true, feedback: null, minutes: 20, sets: [], swaps: [], workoutId: null, ask: true, ...extra })
const ids = async (page: Page) => ((await read(page, REPORTS)) ?? []).map((r: Any) => r.id).sort()

test('P1: Gibt der Abgleich dem Athleten eine neue Kennung, ziehen Meldung und laufende Einheit mit', async ({ browser }) => {
  test.setTimeout(90_000)
  const server = new FakeServer()
  // Ein früher gelöschter Athlet unter derselben Kennung: der hiesige bekommt eine neue (`separate`).
  server.documents.push({ owner_id: USER, athlete_id: 'athlete-1', schema_version: CURRENT_SCHEMA_VERSION, document: {}, device_id: 'fremd', deleted_at: AT })
  const store = filledStore()
  store.athletes[0].trainingBlocks = [block(false)]
  const { context, page } = await device(browser, server, store, {
    [REPORTS]: JSON.stringify([report('r-mein', 'athlete-1', USER), report('r-fremd', 'athlete-1', OTHER)]),
    [ACTIVE]: JSON.stringify({ ...runningUnit(), athleteId: 'athlete-1', user: USER }),
    'kydon.sensitive.consent.v1': CONSENT,
  })
  await syncRun(page)
  const id = (await athlete(page)).id
  expect(id).not.toBe('athlete-1')
  const reports = await read(page, REPORTS)
  expect(reports.map((r: Any) => [r.id, r.athleteId])).toEqual([['r-mein', id], ['r-fremd', id]])
  expect((await read(page, ACTIVE)).athleteId).toBe(id)
  await expect(page.getByTestId('report-ask')).toBeVisible()
  await page.goto('/plan/block')
  await page.getByTestId('own-adjust-10').click()
  await expect(page.getByTestId('own-adjust-blocked')).toBeVisible()
  await context.close()
})

test('P2: «Alle Daten löschen» nimmt Meldungen, Hinweis und laufende Einheit des Kontos mit, fremde bleiben', async ({ page }) => {
  await seed(page, [block(false)], { ...runningUnit({ finish: { rpe: null, minutes: null, feedback: null, pain: true } }), user: '00000000-0000-4000-8000-000000000001' })
  const me = (await read(page, STORE)).activeAthleteId
  await put(page, REPORTS, [report('r-mein', me, '00000000-0000-4000-8000-000000000001'), report('r-weg', 'geloescht', '00000000-0000-4000-8000-000000000001'), report('r-fremd', me, OTHER)])
  await put(page, NOTICE, { title: 'Krafttag', minutes: 20, sets: 0, report: 'ask', owner: '00000000-0000-4000-8000-000000000001' })
  await page.goto('/profil')
  await page.getByRole('button', { name: 'Alle Daten löschen' }).click()
  await page.getByRole('button', { name: 'Ja, löschen' }).click()
  await expect.poll(() => ids(page)).toEqual(['r-fremd'])
  expect(await read(page, ACTIVE)).toBeNull()
  expect(await read(page, NOTICE)).toBeNull()
})

test('P2: Athlet löschen nimmt seine Meldungen und seine laufende Einheit mit, sonst nichts', async ({ page }) => {
  await seed(page, [block(false)])
  const s = await read(page, STORE)
  const first = s.activeAthleteId
  s.athletes.push({ ...structuredClone(s.athletes[0]), id: 'a-zwei', name: 'Zweite Person', trainingBlocks: [] })
  s.role = 'coach'
  await put(page, STORE, s)
  await put(page, ACTIVE, { ...runningUnit({ finish: { rpe: null, minutes: null, feedback: null, pain: true } }), athleteId: 'a-zwei', user: '00000000-0000-4000-8000-000000000001' })
  await put(page, REPORTS, [report('r-eins', first, '00000000-0000-4000-8000-000000000001'), report('r-zwei', 'a-zwei', '00000000-0000-4000-8000-000000000001'), report('r-andere', 'a-zwei', '00000000-0000-4000-8000-000000000001', { athleteCreatedAt: '2000-01-01T00:00:00.000Z' }), report('r-fremd', 'a-zwei', OTHER)])
  await page.goto('/profil')
  const row = page.locator('li').filter({ hasText: 'Zweite Person' })
  await row.getByRole('button', { name: 'Athlet löschen' }).click()
  await row.getByRole('button', { name: 'Endgültig löschen' }).click()
  await expect.poll(async () => (await read(page, STORE)).athletes.length).toBe(1)
  expect(await ids(page), '«r-andere» stammt von einer anderen Person mit derselben Kennung').toEqual(['r-andere', 'r-eins', 'r-fremd'])
  expect(await read(page, ACTIVE)).toBeNull()
})

test('P2: «Gerät leeren» räumt Meldungen und laufende Einheit (alle Konten)', async ({ page }) => {
  await seed(page, [block(false)], runningUnit())
  await put(page, REPORTS, [report('r-mein', 'x', '00000000-0000-4000-8000-000000000001'), report('r-fremd', 'x', OTHER)])
  await page.goto('/profil')
  await page.getByTestId('sign-out-wipe').click()
  await page.getByTestId('sign-out-wipe-confirm').click()
  // Danach lädt die App neu: beides in einem Zug lesen.
  await expect.poll(() => page.evaluate((k) => k.map((x) => localStorage.getItem(x)), [REPORTS, ACTIVE]).catch(() => 'lädt')).toEqual([null, null])
})

const HOUR = 3_600_000
/** Bestand mit eigener Person (`athlete-1`) samt Plan; `createdAt` unterscheidet die Personen. */
const person = (createdAt: string) => {
  const store = filledStore()
  Object.assign(store.athletes[0], { createdAt, trainingBlocks: [block(false)] })
  return store
}
const blocked = async (page: Page, expected: boolean) => {
  await page.goto('/plan/block')
  await page.getByTestId('own-adjust-10').click()
  await expect(page.getByTestId('own-adjust-blocked')).toHaveCount(expected ? 1 : 0)
}

test('P3: Beitritt mit «bleibt bei mir»: Meldung und laufende Einheit gelten nicht für die Person des Teams, nach der Rückkehr wieder für die eigene', async ({ browser }) => {
  test.setTimeout(150_000)
  const server = new FakeServer()
  server.pools = { [TRAINER]: TRAINER }
  const owner = (await device(browser, server, person('2026-03-03T08:00:00.000Z'))).page
  await syncRun(owner)
  const { context, page } = await device(browser, server, person('2026-02-02T08:00:00.000Z'), { 'kydon.sensitive.consent.v1': CONSENT }, TRAINER)
  await syncRun(page)
  // Vergessene Einheit mit Schmerz ohne Anstrengung: die App merkt die Meldung selbst.
  const old = { ...runningUnit({ finish: { rpe: null, minutes: null, feedback: null, pain: true } }), startedAt: Date.now() - 5 * HOUR, lastActiveAt: Date.now() - 4 * HOUR, athleteId: 'athlete-1', user: TRAINER }
  await put(page, ACTIVE, old)
  await page.goto('/')
  await expect(page.getByTestId('report-ask')).toBeVisible()
  await blocked(page, true)
  // Eine zweite Einheit über den echten Player beginnen, mit Sätzen.
  await page.goto(unitPath)
  await expect.poll(async () => (await read(page, ACTIVE))?.path).toBe(unitPath)
  const fresh = await read(page, ACTIVE)
  const running = { ...fresh, data: runningUnit({ finish: { rpe: null, minutes: null, feedback: null, pain: true } }).data }
  await put(page, ACTIVE, running)

  await page.evaluate(() => localStorage.setItem('kydon.team.carry', 'keep'))
  server.pools = { [TRAINER]: USER }
  await syncRun(page)
  expect((await athlete(page)).createdAt).toBe('2026-03-03T08:00:00.000Z')
  const before = (await athlete(page)).workouts.length
  await expect.soft(page.getByTestId('report-ask'), 'Frage beim Team-Athleten').toHaveCount(0)
  await blocked(page, false)
  await page.goto(unitPath)
  await expect(page.getByTestId('workout-conflict')).toBeVisible()
  await expect(page.getByTestId('unit-save')).toHaveCount(0)
  // Auch vergessen wird sie nicht in die fremde Person gespeichert; sie bleibt liegen.
  await put(page, ACTIVE, { ...running, lastActiveAt: Date.now() - 4 * HOUR })
  await page.goto('/')
  await page.waitForTimeout(3_000)
  expect((await athlete(page)).workouts.length).toBe(before)
  expect((await read(page, ACTIVE))?.path).toBe(unitPath)
  expect((await read(page, REPORTS)).length).toBe(1)

  server.pools = { [TRAINER]: TRAINER }
  await syncRun(page)
  await syncRun(page)
  expect((await athlete(page)).createdAt).toBe('2026-02-02T08:00:00.000Z')
  await expect(page.getByTestId('report-ask').first()).toBeVisible()
  await expect.poll(() => read(page, ACTIVE)).toBeNull()
  expect((await read(page, REPORTS)).length).toBe(2)
  await blocked(page, true)
  await context.close()
})

test('P3: Eigener Bestand, zweites Gerät: ändert der Abgleich nur `createdAt` derselben Person, sperrt die Meldung weiter', async ({ browser }) => {
  test.setTimeout(90_000)
  const server = new FakeServer()
  const first = (await device(browser, server, person('2026-03-03T08:00:00.000Z'))).page
  await syncRun(first)
  const { context, page } = await device(browser, server, person('2026-02-02T08:00:00.000Z'), {
    [REPORTS]: JSON.stringify([report('r-mein', 'athlete-1', USER, { athleteCreatedAt: '2026-02-02T08:00:00.000Z' })]),
    'kydon.sensitive.consent.v1': CONSENT,
  })
  await syncRun(page)
  const a = await athlete(page)
  expect((await read(page, REPORTS))[0].athleteCreatedAt).toBe(a.createdAt)
  await blocked(page, true)
  await context.close()
})

test('P4: Ist die gezeigte Meldung inzwischen verdrängt, geht die Frage zur nächsten über, statt nichts zu tun', async ({ page }) => {
  await seed(page, [block(false)])
  const me = (await read(page, STORE)).activeAthleteId
  const list = Array.from({ length: 20 }, (_, i) => report(`r-${i + 1}`, me, '00000000-0000-4000-8000-000000000001', { title: `Einheit ${i + 1}` }))
  await put(page, REPORTS, list)
  await page.goto('/')
  const ask = page.getByTestId('report-ask')
  await expect(ask).toContainText('Einheit 1')
  // Ein zweiter Tab merkt die 21.: die älteste fällt weg.
  const other = await page.context().newPage()
  await other.goto('/profil')
  await put(other, REPORTS, [...list.slice(1), report('r-21', me, '00000000-0000-4000-8000-000000000001', { title: 'Einheit 21' })])
  await expect(ask).toContainText('Einheit 2')
  await page.getByTestId('report-rpe-6').click()
  await expect(ask).toContainText('Einheit 3')
  expect((await ids(page)).length).toBe(19)
})

test('P4: Auch ohne Meldung über die Änderung tut der Tipp nicht einfach nichts', async ({ page }) => {
  await seed(page, [block(false)])
  const me = (await read(page, STORE)).activeAthleteId
  const list = [1, 2].map((i) => report(`r-${i}`, me, '00000000-0000-4000-8000-000000000001', { title: `Einheit ${i}` }))
  await put(page, REPORTS, list)
  await page.goto('/')
  const ask = page.getByTestId('report-ask')
  await expect(ask).toContainText('Einheit 1')
  // Im selben Fenster ohne Ereignis, wie ein Schreiben vor dem Zuhören.
  await put(page, REPORTS, list.slice(1))
  await page.getByTestId('report-rpe-6').click()
  await expect(ask).toContainText('Einheit 2')
})

test('P5: Zwei Athleten mit gleichem createdAt, beide umbenannt: jede Meldung bleibt bei ihrer Person', async ({ browser }) => {
  test.setTimeout(90_000)
  const server = new FakeServer()
  for (const id of ['athlete-1', 'a-zwei']) server.documents.push({ owner_id: USER, athlete_id: id, schema_version: CURRENT_SCHEMA_VERSION, document: {}, device_id: 'fremd', deleted_at: AT })
  const store = filledStore()
  store.athletes.push({ ...structuredClone(store.athletes[0]), id: 'a-zwei', name: 'Zweite Person', isSelf: false })
  const { context, page } = await device(browser, server, store, { [REPORTS]: JSON.stringify([report('eins', 'athlete-1', USER), report('zwei', 'a-zwei', USER)]), 'kydon.sensitive.consent.v1': CONSENT })
  await syncRun(page)
  const athletes = (await read(page, STORE)).athletes
  const of = (second: boolean) => athletes.find((a: Any) => (a.name === 'Zweite Person') === second).id
  expect([of(false), of(true)]).not.toContain('athlete-1')
  expect((await read(page, REPORTS)).map((r: Any) => [r.id, r.athleteId])).toEqual([['eins', of(false)], ['zwei', of(true)]])
  await context.close()
})
