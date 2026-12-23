/**
 * Zweite Nachprüfung der Beschwerden (B10/B11) auf 9a782573, eigene Fälle.
 * Bericht: docs/training/NACHPRUEFUNG-B10-B14.md. `test.fail` = offener Befund.
 */
import { expect, test, type Page } from '@playwright/test'
import { emptyAthlete } from '../src/lib/store/schema'
import { addOwnSession, createOwnBlock } from '../src/domain/trainingBlock'
import { openGuest } from './helpers'
type Any = any // eslint-disable-line
const R = 'kydon.workout.reports.v1', ACT = 'kydon.workout.active.v1', ST = 'kydon.data.v1'
const ME = '00000000-0000-4000-8000-000000000001'
const OWN = '2026-02-02T08:00:00.000Z', AT = '2026-03-03T08:00:00.000Z'
const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10)
const put = (p: Page, k: string, v: unknown) => p.evaluate(([a, b]) => localStorage.setItem(a, b), [k, JSON.stringify(v)] as const)
const read = (p: Page, k: string): Promise<Any> => p.evaluate((a) => JSON.parse(localStorage.getItem(a) ?? 'null'), k)
function plan(): Any {
  const now = `${day(-20)}T08:00:00.000Z`, wd = new Date(`${day(0)}T12:00:00Z`).getUTCDay() || 7
  const b = createOwnBlock({ id: 'b-eigen', name: 'Eigenplan', family: null, disciplineId: null, phase: 'BUILD', weeks: 6, startDay: day(-14), now })
  const r = addOwnSession(b, { id: 's-rad', day: wd, intent: 'AEROBIC_BASE' as Any, title: 'Radtag', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, now)
  if (!r.ok) throw new Error(r.error)
  return r.block
}
const person = (id: string, name: string, createdAt = AT, isSelf = false): Any => { const b = emptyAthlete(id); return { ...b, createdAt, name, isSelf, profile: { ...b.profile, onboardingCompletedAt: OWN }, trainingBlocks: [plan()] } }
const rep = (id: string, a: string, at: string): Any => ({ id, athleteId: a, athleteCreatedAt: at, owner: ME, sessionId: '', blockId: null, slot: day(0), day: day(0), title: 'x', pain: true, feedback: null, minutes: 20, sets: [], swaps: [], workoutId: null, ask: false })
/** Bestand: leere eigene Person, dazu `others`. */
async function start(p: Page, others: Any[] = [], active = 'athlete-1') {
  await openGuest(p)
  const s = await read(p, ST)
  Object.assign(s.athletes[0], { id: 'athlete-1', createdAt: OWN, name: '', isSelf: true, trainingBlocks: [] })
  s.athletes = [s.athletes[0], ...others]; s.activeAthleteId = active
  await put(p, ST, s)
  await p.evaluate((m) => localStorage.setItem('kydon.sync.user', m), ME)
  await put(p, R, [rep('mein', 'athlete-1', OWN)])
  return s
}
async function restore(p: Page, s: Any, athletes: Any[]) {
  await p.goto('/profil')
  await p.getByLabel('Importieren').setInputFiles({ name: 's.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ format: 'KYDON_DATA_EXPORT', schemaVersion: s.version, appVersion: 'x', createdAt: `${day(-1)}T08:00:00.000Z`, data: { ...s, athletes, activeAthleteId: athletes[0].id, testDays: [] } })) })
  await expect(p.getByTestId('restore')).toBeVisible()
  await p.getByTestId('restore-apply').click()
  await expect(p.getByTestId('restore')).toHaveCount(0)
}
async function undo(p: Page) {
  await p.goto('/profil'); await p.getByTestId('restore-undo').click()
  const c = p.getByTestId('restore-undo-confirm'); if (await c.count()) await c.click()
  await expect(p.getByTestId('restore-undo')).toHaveCount(0); await p.waitForTimeout(300)
}
const holders = async (p: Page) => Object.fromEntries((await read(p, R)).map((r: Any) => [r.id, r.athleteId]))
const ids = async (p: Page) => (await read(p, ST)).athletes.map((a: Any) => a.id)
const blocked = async (p: Page, yes: boolean) => {
  await p.goto('/plan/block'); await p.getByTestId('own-adjust-10').click()
  await expect(p.getByTestId('own-adjust-preview')).toBeVisible()
  await expect(p.getByTestId('own-adjust-blocked')).toHaveCount(yes ? 1 : 0)
}

test('E1 Sicherung ohne eigenes Profil, zwei Athleten: Meldung zum gewählten, X meldet neu; zurück: nur die eigene kehrt heim', async ({ page }) => {
  const s = await start(page)
  await restore(page, s, [person('athlete-x', 'X'), person('athlete-y', 'Y')])
  expect(await ids(page)).toEqual(['athlete-x', 'athlete-y'])
  expect(await holders(page)).toEqual({ mein: 'athlete-x' })
  await blocked(page, true)
  await put(page, R, [...(await read(page, R)), rep('vonX', 'athlete-x', AT), rep('vonY', 'athlete-y', AT)])
  await undo(page)
  expect(await ids(page)).toEqual(['athlete-1'])
  expect(await holders(page)).toEqual({ mein: 'athlete-1', vonX: 'athlete-x', vonY: 'athlete-y' })
})
test('E2 Alter Wiederherstellungspunkt ohne Paar: kein Fehler, die Meldung bleibt, wo sie ist', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message))
  const s = await start(page)
  await restore(page, s, [person('athlete-9', 'Eigene', AT, true)])
  const names = await page.evaluate(async () => {
    const out: string[] = []
    for (const d of await indexedDB.databases()) {
      const db = await new Promise<IDBDatabase>((r) => { const q = indexedDB.open(d.name!); q.onsuccess = () => r(q.result) })
      for (const st of Array.from(db.objectStoreNames)) await new Promise<void>((r) => {
        const tx = db.transaction(st, 'readwrite'), o = tx.objectStore(st), k = o.getAllKeys()
        k.onsuccess = () => { for (const key of k.result.filter((x) => String(x).startsWith('restore:'))) { const g = o.get(key); g.onsuccess = () => { const v = g.result; out.push(String('replaced' in v)); delete v.replaced; o.put(v, key) } } }
        tx.oncomplete = () => r()
      }); db.close()
    }
    return out
  })
  expect(names).toEqual(['true'])
  await undo(page)
  expect(errors).toEqual([]); expect(await ids(page)).toEqual(['athlete-1'])
  expect(await holders(page)).toEqual({ mein: 'athlete-9' })
})
for (const active of ['athlete-1', 'athlete-x']) test(`E3 Trainer mit leerem eigenem Profil und Athlet X (gewählt: ${active}) spielt Y ein und zurück: die leere eigene Person kommt nicht wieder`, async ({ page }) => {
  const x = person('athlete-x', 'X')
  const s = await start(page, [x], active)
  await restore(page, s, [person('athlete-y', 'Y')])
  await undo(page)
  // Die leere eigene Person kommt beim Zurücknehmen nicht wieder: niemand ist still entsperrt.
  expect(await ids(page)).toEqual(['athlete-x'])
})
for (const pain of [false, true]) test(`E4 Vier Stunden geplant, nach 20 s ${pain ? 'Haken' : 'eine Berührung'}, dann vier Stunden gefahren ohne Antippen`, async ({ page }) => {
  await start(page, [], 'athlete-1')
  const s = await read(page, ST); s.athletes[0].trainingBlocks = [plan()]; s.athletes[0].name = 'Ich'; await put(page, ST, s); await put(page, R, [])
  const t0 = Date.now() - 9 * 3600e3
  await put(page, ACT, { v: 1, kind: 'plan', title: 'Radtag', path: `/plan/heute?s=s-rad&d=${day(0)}`, startedAt: t0, lastActiveAt: t0 + 20e3, pausedAt: null, pausedMs: 0, restEnd: null, athleteId: 'athlete-1', athleteCreatedAt: OWN, plannedMin: 240, data: { finish: { rpe: null, minutes: null, feedback: null, pain } } })
  await page.goto('/')
  await expect.poll(() => read(page, ACT)).toBeNull(); await page.waitForTimeout(300)
  const w = (await read(page, ST)).athletes[0].workouts.map((x: Any) => x.durationMin)
  await expect(page.getByTestId('forgotten-notice')).toBeVisible()
  expect(w).toEqual(pain ? [] : [240])
})
test('E5 Laufende Einheit der leeren eigenen Person mit Satz, Sicherung ohne eigenes Profil: nach dem Zurücknehmen wieder bei ihr', async ({ page }) => {
  const s = await start(page)
  const t = Date.now() - 6e4
  await put(page, ACT, { v: 1, kind: 'plan', title: 'Radtag', path: `/plan/heute?s=s-rad&d=${day(0)}`, startedAt: t - 6e5, lastActiveAt: t, pausedAt: null, pausedMs: 0, restEnd: null, athleteId: 'athlete-1', athleteCreatedAt: OWN, data: { sets: [{ part: 0, exerciseId: null, name: 'Kreuzheben', set: 1, reps: 5, weightKg: 100, rir: 2 }] } })
  await restore(page, s, [person('athlete-x', 'X')])
  expect((await read(page, ACT))?.athleteId).toBe('athlete-x')
  await undo(page)
  const end = (await read(page, ACT))?.athleteId
  expect(end).toBe('athlete-1')
})
const laufend = (id: string, at: string, vor: number, extra: Any = {}): Any => { const t = Date.now() - 6e4; return { v: 1, kind: 'plan', title: 'Radtag', path: `/plan/heute?s=s-rad&d=${day(0)}`, startedAt: t - vor, lastActiveAt: t, pausedAt: null, pausedMs: 0, restEnd: null, athleteId: id, athleteCreatedAt: at, data: { sets: [{ part: 0, exerciseId: null, name: 'Kreuzheben', set: 1, reps: 5, weightKg: 100, rir: 2 }] }, ...extra } }
test('E7 Einheit, die X erst nach dem Einspielen begonnen hat, bleibt beim Zurücknehmen bei X', async ({ page }) => {
  const s = await start(page)
  await put(page, ACT, laufend('athlete-1', OWN, 9e5))
  await restore(page, s, [person('athlete-x', 'X')])
  await put(page, ACT, laufend('athlete-x', AT, 3e5))
  await undo(page)
  expect((await read(page, ACT))?.athleteId).toBe('athlete-x')
})
test('E8 Ruht unter der laufenden Einheit eine zweite, kehren beide zurück', async ({ page }) => {
  const s = await start(page)
  await put(page, ACT, laufend('athlete-1', OWN, 3e5, { parent: laufend('athlete-1', OWN, 9e5) }))
  await restore(page, s, [person('athlete-x', 'X')])
  const who = async () => { const w = await read(page, ACT); return [w?.athleteId, w?.parent?.athleteId] }
  expect(await who()).toEqual(['athlete-x', 'athlete-x'])
  await undo(page)
  expect(await who()).toEqual(['athlete-1', 'athlete-1'])
})
