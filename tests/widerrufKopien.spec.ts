import { expect, test, type Page } from '@playwright/test'
import { grantConsent, withdrawConsent } from '../src/domain/health'
import { CURRENT_SCHEMA_VERSION } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'
import { FakeServer, TRAINER, USER, device } from './syncServer'
import { person, storeOf } from './syncKern'

/**
 * Widerrufenes geht auch aus den Kopien auf dem Gerät (`withdrawnCopies.ts`):
 * was erteilt bleibt und was jemand anderem gehört, bleibt stehen.
 *
 * Gegen den nachgestellten Server; nur synthetische Daten.
 */

test.beforeEach(() => { test.setTimeout(90_000) })

const AT = '2026-12-01T08:00:00.000Z'
const base = (id: string) => ({ id, day: '2026-12-01', note: `N-${id}`, createdAt: AT, updatedAt: AT })
const lab = (id: string) => ({ ...base(id), marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false })
const symptom = (id: string) => ({ ...base(id), items: [{ key: 'headache', severity: 2 }] })
function withHealth(id: string, name: string): StoredAthlete {
  const a = person(id, name)
  return {
    ...a,
    profile: { ...a.profile, birthDate: '1998-04-02', onboardingCompletedAt: AT },
    health: { ...grantConsent(grantConsent(a.health, 'lab', AT), 'symptoms', AT), labs: [lab(`L-${id}`)], symptoms: [symptom(`S-${id}`)] },
  } as StoredAthlete
}
const ada = () => withHealth('athlete-1', 'Ada')
const store = () => storeOf(ada())
/** Dieselbe Person und eine zweite, die hier niemand mehr führt. */
const older = (): StoredData => ({ ...store(), athletes: [ada(), withHealth('b2', 'Bea')] })
const rejected = (kind: string, id: string, raw: unknown) => ({ kind, id, reason: 'invalid', raw, savedAt: AT, schemaVersion: 1 })

/** Je ein Stand vor der Wiederherstellung und eine Sicherung, eine davon für ein anderes Konto, dazu abgewiesene Rohwerte. */
async function putCopies(page: Page) {
  await page.evaluate(async ({ older, quarantine, copies, at }) => {
    const db = await new Promise<IDBDatabase>((done) => { const o = indexedDB.open('kydon'); o.onsuccess = () => done(o.result) })
    await new Promise<void>((done) => {
      const tx = db.transaction('snapshots', 'readwrite')
      tx.objectStore('snapshots').put({ at, before: older, applied: [] }, `restore:${at}`)
      // Zweitschriften früherer Fassungen bleiben liegen; auch sie sind Kopien.
      for (const key of ['current', 'current:52']) tx.objectStore('snapshots').put({ savedAt: at, data: older }, key)
      for (const c of copies) tx.objectStore('snapshots').put(older, `unsent:${c.at}`)
      tx.oncomplete = () => done()
    })
    db.close()
    localStorage.setItem('kydon.unsent.v1', JSON.stringify(copies))
    localStorage.setItem('kydon.quarantine.v1', JSON.stringify(quarantine))
  }, {
    older: older(),
    at: AT,
    copies: [USER, TRAINER].map((user, i) => ({ at: `2026-12-0${i + 2}T08:00:00.000Z`, count: 1, user, owner: 'x', kind: 'store' })),
    quarantine: [
      rejected('health.labs', 'athlete-1/q1', { ...lab('L-q1'), day: 'kaputt' }),
      rejected('health.symptoms', 'athlete-1/q2', { ...symptom('S-q2'), day: 'kaputt' }),
      rejected('health.labs', 'b2/q3', { ...lab('L-q3'), day: 'kaputt' }),
      rejected('athlete', 'athlete-1', { id: 'athlete-1', name: 7, health: { labs: [lab('L-q4')], symptoms: [symptom('S-q4')] } }),
    ],
  })
}
/** Wo welche Einträge noch liegen, je Ablage. */
const where = (page: Page) =>
  page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((done) => { const o = indexedDB.open('kydon'); o.onsuccess = () => done(o.result) })
    const s = db.transaction('snapshots').objectStore('snapshots')
    const keys = await new Promise<IDBValidKey[]>((done) => { const r = s.getAllKeys(); r.onsuccess = () => done(r.result) })
    const all = await new Promise<unknown[]>((done) => { const r = s.getAll(); r.onsuccess = () => done(r.result) })
    db.close()
    const found = (v: unknown) => [...new Set((typeof v === 'string' ? v : JSON.stringify(v)).match(/N-[LS]-[\w-]+/g) ?? [])].sort()
    return Object.fromEntries([...keys.map((k, i) => [String(k), found(all[i])] as const), ['quarantine', found(localStorage.getItem('kydon.quarantine.v1') ?? '')]])
  })
const EVERYTHING = ['N-L-athlete-1', 'N-L-b2', 'N-S-athlete-1', 'N-S-b2']
const LEFT = ['N-L-b2', 'N-S-athlete-1', 'N-S-b2']
const cleared = {
  current: LEFT,
  'current:52': LEFT,
  [`restore:${AT}`]: LEFT,
  'unsent:2026-12-02T08:00:00.000Z': LEFT,
  'unsent:2026-12-03T08:00:00.000Z': LEFT,
  quarantine: ['N-L-q3', 'N-S-q2', 'N-S-q4'],
}

test('Laborwerte widerrufen: sie fehlen danach in jeder Kopie, Symptome und eine andere Person bleiben', async ({ browser }) => {
  const { page } = await device(browser, new FakeServer(), store())
  await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  await putCopies(page)
  expect((await where(page))[`restore:${AT}`], 'vorher').toEqual(EVERYTHING)
  await page.getByRole('button', { name: 'Widerrufen', exact: true }).first().click()
  await page.getByRole('button', { name: 'Widerrufen und löschen' }).click()
  await expect.poll(() => where(page), { timeout: 15_000 }).toMatchObject({ ...cleared, [`current:${CURRENT_SCHEMA_VERSION}`]: ['N-S-athlete-1'] })
  // Die Liste der Sicherungen bleibt: weg ist nur, was widerrufen wurde.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.unsent.v1')!).length)).toBe(2)
})

test('in einer älteren Fassung widerrufen: beim nächsten Start gehen die liegengebliebenen Kopien', async ({ browser }) => {
  const before = store()
  before.athletes[0].health = withdrawConsent(before.athletes[0].health, 'lab', '2026-12-05T08:00:00.000Z')
  const { page } = await device(browser, new FakeServer(), before)
  await page.goto('/hinweise', { waitUntil: 'domcontentloaded' })
  // Hinlegen, während die App nicht läuft: ihr erster Start räumt sonst schon mit. Ihre Datenbank muss er angelegt haben.
  await expect.poll(() => page.evaluate(async () => (await indexedDB.databases()).some((d) => d.name === 'kydon')), { timeout: 15_000 }).toBe(true)
  await page.goto('/third-party-notices.txt')
  await putCopies(page)
  expect((await where(page))[`restore:${AT}`], 'vorher').toEqual(EVERYTHING)
  await page.goto('/hinweise', { waitUntil: 'domcontentloaded' })
  await expect.poll(() => where(page), { timeout: 15_000 }).toMatchObject(cleared)
})

test('ohne Widerruf bleibt jede Kopie, wie sie ist', async ({ browser }) => {
  const { page } = await device(browser, new FakeServer(), store())
  await page.goto('/hinweise', { waitUntil: 'domcontentloaded' })
  await putCopies(page)
  const before = await where(page)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3_000)
  expect(await where(page)).toMatchObject(before)
})
