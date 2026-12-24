import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { grantConsent, withdrawConsent } from '../src/domain/health'
import { CURRENT_SCHEMA_VERSION, emptyData } from '../src/lib/store/schema'
import { openGuest, stubSession } from './helpers'
import { TRAINER, USER } from './syncServer'

/**
 * Der neuere Reiter ist schon zu, wenn einer mit älterer Fassung seinen Arbeitsstand schreibt
 * (`backup.ts`, `ownStand`). Der nächste Start holt das Fehlende aus der eigenen Zweitschrift:
 * nur für dasselbe Konto und denselben Bestand, und nichts Widerrufenes oder Gelöschtes.
 */
const KEY = 'kydon.data.v1'
const EIGENE = `current:${CURRENT_SCHEMA_VERSION}`
type Lose = Record<string, any>
const stand = (page: Page): Promise<Lose> => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), KEY)
const zahlen = (d: Lose): number[] => d.athletes[0].results.map((r: Lose) => Object.values(r.values)[0]).sort()
const strecken = async (page: Page) => zahlen(await stand(page))

async function messen(page: Page, meter: number) {
  await page.goto('/tests/cooper_12min')
  await page.getByLabel(/^Distanz/).fill(String(meter))
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await expect.poll(() => strecken(page)).toContain(meter)
}
const fremde = (vorlage: Lose, meter: number): Lose => ({
  ...vorlage,
  id: '00000000-0000-4000-8000-00000000aaaa',
  createdAt: '2026-01-02T08:00:00.000Z',
  performedAt: '2026-01-02',
  values: Object.fromEntries(Object.keys(vorlage.values).map((k) => [k, meter])),
  metrics: Object.fromEntries(Object.keys(vorlage.values).map((k) => [k, meter])),
  score: meter,
})
/** Alle Ablagen in IndexedDB: Schlüssel und Inhalt als Text. */
const ablagen = (page: Page): Promise<Record<string, string>> =>
  page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ja) => { const r = indexedDB.open('kydon'); r.onsuccess = () => ja(r.result) })
    const s = db.transaction('snapshots').objectStore('snapshots')
    const [k, v] = await Promise.all([s.getAllKeys(), s.getAll()].map((r) => new Promise<unknown[]>((ja) => { r.onsuccess = () => ja(r.result) })))
    db.close()
    return Object.fromEntries(k.map((key, i) => [String(key), JSON.stringify(v[i])]))
  })

/** Der neuere Reiter geht zu, seine Zweitschrift trägt `text`. */
async function zu(page: Page, text: string) {
  await expect.poll(async () => (await ablagen(page))[EIGENE] ?? '').toContain(text)
  await page.goto('/manifest.webmanifest')
}
/** Ein Reiter mit älterer Fassung speichert: Bestand und Zweitschrift, beide unter den alten Schlüsseln. */
async function aelterSchreibt(context: BrowserContext, daten: Lose, vorher?: (page: Page) => Promise<void>) {
  const andere = await context.newPage()
  await andere.goto('/manifest.webmanifest')
  await vorher?.(andere)
  await andere.evaluate(async ([k, d]) => {
    const alt = { ...(d as object), version: (d as { version: number }).version - 1 }
    localStorage.setItem(k as string, JSON.stringify(alt))
    const db = await new Promise<IDBDatabase>((ja) => { const r = indexedDB.open('kydon'); r.onsuccess = () => ja(r.result) })
    const tx = db.transaction('snapshots', 'readwrite')
    tx.objectStore('snapshots').put({ savedAt: new Date().toISOString(), data: alt }, 'current')
    await new Promise<void>((ja) => { tx.oncomplete = () => ja() })
    db.close()
  }, [KEY, daten] as const)
  await andere.close()
}
async function start(page: Page) {
  await page.goto('/')
  await expect(page.locator('#root > *').first()).toBeVisible()
}
/** So lange braucht der Start höchstens, bis er zusammengeführt hätte. */
const ruhe = (page: Page) => page.waitForTimeout(2_500)

test('die Messung ist beim nächsten Start noch da, die aus dem älteren Reiter auch', async ({ page, context }) => {
  await openGuest(page)
  const alt = await stand(page)
  await messen(page, 3000)
  alt.athletes[0].results = [fremde((await stand(page)).athletes[0].results[0], 2500)]
  await zu(page, '3000')
  await aelterSchreibt(context, alt)
  await start(page)
  await expect.poll(() => strecken(page)).toEqual([2500, 3000])
  // Und die Zweitschrift folgt: Sie muss für den übernächsten Start stimmen.
  await expect.poll(async () => zahlen(JSON.parse((await ablagen(page))[EIGENE]).data)).toEqual([2500, 3000])
  await start(page)
  expect(await strecken(page)).toEqual([2500, 3000])
})

test('ein anderes Konto am Gerät: nichts wird gemischt, und die Zweitschrift des ersten geht', async ({ page, context }) => {
  await openGuest(page)
  const alt = await stand(page)
  await messen(page, 3000)
  alt.athletes[0].results = [fremde((await stand(page)).athletes[0].results[0], 2500)]
  await zu(page, '3000')
  await aelterSchreibt(context, alt, (p) => p.evaluate(([user, sitzung]) => {
    localStorage.setItem('kydon.sync.user', user)
    localStorage.setItem('kydon.auth', sitzung)
  }, [TRAINER, JSON.stringify(stubSession(undefined, TRAINER))] as const))
  await start(page)
  await ruhe(page)
  expect(await strecken(page)).toEqual([2500])
  await expect.poll(async () => JSON.stringify(await ablagen(page))).not.toContain('3000')
})

test('vor dem Bestand eines anderen Kontos schreibt der Start nichts', async ({ page, context }) => {
  await openGuest(page)
  const alt = await stand(page)
  await messen(page, 3000)
  await zu(page, '3000')
  await aelterSchreibt(context, alt, (p) => p.evaluate((s) => localStorage.setItem('kydon.auth', s), JSON.stringify(stubSession(undefined, TRAINER))))
  await start(page)
  await ruhe(page)
  // Der Bestand des ersten liegt auf seinem Platz, mit der Messung, die der ältere Reiter nicht kannte (`parkedStore.ts`).
  expect(await stand(page)).toBeNull()
  const platz = JSON.parse((await ablagen(page))[`parked:${USER}`])
  expect(platz.keys['kydon.sync.user']).toBe(USER)
  expect(zahlen(JSON.parse(platz.keys[KEY]))).toEqual([])
  expect(JSON.stringify(platz.slots)).toContain('3000')
})

const AM = '2026-12-01T08:00:00.000Z'
const LABOR = { id: 'l1', day: '2026-12-01', marker: 'ferritin', value: 4817, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: 'QLABOR', createdAt: AM, updatedAt: AM }
/** Ein Bestand mit Laborwert; der neuere Reiter kennt ihn, dann ist er zu. */
async function mitLabor(page: Page): Promise<Lose> {
  await openGuest(page)
  const d = await stand(page)
  d.athletes[0].health = { ...grantConsent(d.athletes[0].health, 'lab', AM), labs: [LABOR] }
  await page.evaluate(([k, x]) => localStorage.setItem(k, x), [KEY, JSON.stringify(d)] as const)
  await messen(page, 3000)
  return stand(page)
}
const widerrufen = (d: Lose) => { d.athletes[0].health = withdrawConsent(d.athletes[0].health, 'lab', '2026-12-05T08:00:00.000Z') }

test('im älteren Reiter widerrufen: der Start bringt den Laborwert nicht zurück, auch nicht in eine Ablage', async ({ page, context }) => {
  const alt = await mitLabor(page)
  alt.athletes[0].results = []
  widerrufen(alt)
  await zu(page, 'QLABOR')
  await aelterSchreibt(context, alt)
  await start(page)
  // Zusammengeführt wurde: die Messung ist da.
  await expect.poll(() => strecken(page)).toEqual([3000])
  expect(JSON.stringify(await stand(page))).not.toContain('QLABOR')
  await expect.poll(async () => JSON.stringify(await ablagen(page)), { timeout: 15_000 }).not.toContain('QLABOR')
})

test('hier widerrufen, der ältere Reiter schreibt den Laborwert wieder: er bleibt weg, auch aus dessen Zweitschrift', async ({ page, context }) => {
  const alt = await mitLabor(page)
  const neu = structuredClone(alt)
  widerrufen(neu)
  await page.goto('/manifest.webmanifest')
  await page.evaluate(([k, x]) => localStorage.setItem(k, x), [KEY, JSON.stringify(neu)] as const)
  await messen(page, 3100)
  await zu(page, '3100')
  await aelterSchreibt(context, alt)
  await start(page)
  await expect.poll(() => strecken(page)).toEqual([3000, 3100])
  expect(JSON.stringify(await stand(page))).not.toContain('QLABOR')
  await expect.poll(async () => JSON.stringify(await ablagen(page)), { timeout: 15_000 }).not.toContain('QLABOR')
})

test('eine ältere Fassung leert das Gerät: Was sie nicht kennt, kommt nicht zurück und wird geräumt', async ({ page, context }) => {
  await openGuest(page)
  const alt = await stand(page)
  await messen(page, 3000)
  await zu(page, '3000')
  // Wie dort «Abmelden und Gerät leeren»: alle Schlüssel der App, in IndexedDB nur der alte. Danach dasselbe Konto von neuem.
  await aelterSchreibt(context, alt, (p) => p.evaluate(async (user) => {
    const bleibt = Object.entries({ ...localStorage }).filter(([k]) => !k.startsWith('kydon.sync.e') && k !== 'kydon.sync.user' && k !== 'kydon.data.v1')
    localStorage.clear()
    for (const [k, v] of bleibt) localStorage.setItem(k, v as string)
    localStorage.setItem('kydon.sync.enabled', 'off')
    localStorage.setItem('kydon.sync.user', user)
  }, USER))
  await start(page)
  await ruhe(page)
  expect(await strecken(page)).toEqual([])
  await messen(page, 3200)
  await expect.poll(async () => JSON.stringify(await ablagen(page))).not.toContain('3000')
})

test('im älteren Reiter alles gelöscht und neu begonnen: das Gelöschte bleibt weg', async ({ page, context }) => {
  await openGuest(page)
  await messen(page, 3000)
  const leer = emptyData() as Lose
  leer.athletes[0].profile = (await stand(page)).athletes[0].profile
  leer.athletes[0].createdAt = new Date(Date.now() + 1000).toISOString()
  await zu(page, '3000')
  await aelterSchreibt(context, leer)
  await start(page)
  await ruhe(page)
  expect(await strecken(page)).toEqual([])
})

test('nur die Zweitschrift unter dem alten Schlüssel liegt da: Sie wird weiter gelesen und bleibt stehen', async ({ page, context }) => {
  await openGuest(page)
  await messen(page, 3000)
  const daten = await stand(page)
  await zu(page, '3000')
  await aelterSchreibt(context, daten)
  await page.evaluate(async ([k, eigene]) => {
    localStorage.removeItem(k)
    const db = await new Promise<IDBDatabase>((ja) => { const r = indexedDB.open('kydon'); r.onsuccess = () => ja(r.result) })
    const tx = db.transaction('snapshots', 'readwrite')
    tx.objectStore('snapshots').delete(eigene)
    // Mit Besitzer, wie seit dem 22.12.2026: Ohne ihn wird nicht geraten, wem er gehört.
    const get = tx.objectStore('snapshots').get('current')
    get.onsuccess = () => tx.objectStore('snapshots').put({ ...get.result, ownership: { user: localStorage.getItem('kydon.sync.user'), pool: null, lastSyncedAt: null } }, 'current')
    await new Promise<void>((ja) => { tx.oncomplete = () => ja() })
    db.close()
  }, [KEY, EIGENE] as const)
  await start(page)
  await expect.poll(async () => (await page.evaluate((k) => localStorage.getItem(k), KEY)) !== null && zahlen(await stand(page))).toEqual([3000])
  expect((await ablagen(page)).current).toContain('3000')
})

test.describe('Grenzen', () => {
  test('Absturz, bevor die Zweitschrift geschrieben ist: die Messung fehlt', async ({ page, context }) => {
    test.fail()
    await openGuest(page)
    const alt = await stand(page)
    // IndexedDB antwortet diesem Fenster nicht mehr: so weit kommt, wer in den ersten 1,5 s abstürzt.
    await page.addInitScript(() => { IDBFactory.prototype.open = (() => ({})) as never })
    await messen(page, 3000)
    await page.close()
    await aelterSchreibt(context, alt)
    const neu = await context.newPage()
    await start(neu)
    await expect.poll(() => strecken(neu), { timeout: 3000 }).toEqual([3000])
  })

  test('im älteren Reiter gelöscht, ohne dass er Löschmarken kennt: der Eintrag kommt zurück', async ({ page, context }) => {
    test.fail()
    await openGuest(page)
    await messen(page, 3000)
    await messen(page, 3100)
    const alt = await stand(page)
    alt.athletes[0].results = alt.athletes[0].results.filter((r: Lose) => !Object.values(r.values).includes(3000))
    await zu(page, '3100')
    await aelterSchreibt(context, alt)
    await start(page)
    await ruhe(page)
    expect(await strecken(page)).toEqual([3100])
  })
})
