import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { grantConsent } from '../src/domain/health'
import { CURRENT_SCHEMA_VERSION } from '../src/lib/store/schema'
import { stubSession } from './helpers'
import { AT, FakeServer, TRAINER, USER, device, filledStore, versperren, blankStore } from './syncServer'

/**
 * Ein Konto löschen auf einem Gerät, an dem mehrere arbeiten
 * (`lib/store/wipeDevice.ts`, `wipeAccount`): was dem gelöschten Konto gehört,
 * geht; was einem anderen gehört, bleibt, auch nie Abgeglichenes. Dazu das
 * Ausgeben eines fremden Athleten.
 *
 * Gegen den nachgestellten Server; nur synthetische Daten.
 */

test.beforeEach(() => { test.setTimeout(120_000) })

const copy = (user: string, at: string) => ({ at, count: 1, user, owner: '', kind: 'entered' })
/** Je Konto, was diese App unter seiner Kennung ablegt. */
const accountKeys = (id: string) => ({
  [`kydon.sensitive.consent.v1:${id}`]: JSON.stringify({ state: 'withdrawn', at: AT, version: 'x', pending: true }),
  [`kydon.health.retract.v1:${id}`]: JSON.stringify([{ athleteId: 'x', category: 'lab' }]),
})

/** `imWeg`: Der Bestand des anderen Kontos liess sich nicht beiseitelegen (`lib/store/place.ts`) und liegt offen da. */
async function open(browser: Parameters<Parameters<typeof test>[2]>[0]['browser'], storeOwner: string, copies: ReturnType<typeof copy>[], imWeg = true) {
  const server = new FakeServer()
  server.pools = { [USER]: USER, [TRAINER]: TRAINER }
  const store = filledStore()
  store.athletes[0].notes = 'QBESTAND'
  store.athletes[0].health = {
    ...grantConsent(store.athletes[0].health, 'lab', AT),
    labs: [{ id: 'l1', day: '2026-12-01', marker: 'ferritin', value: 4817, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: AT, updatedAt: AT }],
  }
  store.role = 'coach'
  // Angemeldet ist TRAINER; der Bestand gehört `storeOwner`. Der Abgleich ruht, damit nichts nebenher geschieht.
  const { page, context } = await device(browser, server, store, {
    'kydon.sync.user': storeOwner,
    'kydon.sync.enabled': 'false',
    ...(imWeg ? { versperrt: '1' } : {}),
    'kydon.unsent.v1': JSON.stringify(copies),
    'kydon.calendarFeed.v1': JSON.stringify({ titles: 'neutral', active: { userId: TRAINER, token: 'geheim', fingerprint: null, uploadedAt: 0 } }),
    ...accountKeys(USER),
    ...accountKeys(TRAINER),
  }, TRAINER)
  await versperren(page)
  // Das Räumen leert auch die Marke des Prüfgeräts (`device`): ohne sie legte der Prüfaufbau den Bestand neu an.
  await context.addInitScript(() => {
    const clear = Storage.prototype.clear
    Storage.prototype.clear = function () {
      const session = this === sessionStorage
      clear.call(this)
      if (session) sessionStorage.setItem('geraet', '1')
    }
  })
  await context.route('**/functions/v1/delete-account', (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: '{"ok":true}' }),
  )
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  if (!imWeg) {
    // Das angemeldete Konto steht nach dem Wechsel im Einstieg: es wählt seinen eigenen Bestand.
    await expect(page.getByRole('button', { name: 'Eigenen Bestand anlegen' })).toBeVisible({ timeout: 20_000 })
    await page.evaluate((own) => { localStorage.setItem('kydon.data.v1', own); localStorage.setItem('kydon.mode', 'own') }, JSON.stringify(blankStore()))
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  }
  await expect(page.getByTestId('delete-account')).toBeVisible({ timeout: 20_000 })
  await idb(page, 'write', [
    // Den Bestand eines anderen liest die App nicht, also schreibt sie auch keine Zweitschrift von ihm: hier liegt schon eine.
    ...(imWeg && storeOwner !== TRAINER ? [['snapshots', `current:${CURRENT_SCHEMA_VERSION}`, { savedAt: AT, data: store, ownership: { user: storeOwner, pool: storeOwner, lastSyncedAt: null } }] as const] : []),
    ...copies.map((c) => ['snapshots', `unsent:${c.at}`, { text: `Sicherung ${c.at}` }] as const),
    // Zweitschriften früherer Fassungen: eine nennt das Konto, eine niemanden.
    ['snapshots', 'current:52', { savedAt: AT, data: { notes: 'QALT' }, ownership: { user: TRAINER, pool: TRAINER, lastSyncedAt: null } }],
    ['snapshots', 'current', { savedAt: AT, data: { notes: 'QALT' } }],
    ['snapshots', 'restore:2026-12-01', { text: 'vor einer Wiederherstellung' }],
    ['healthKeys', USER, 'schluessel'],
    ['healthKeys', TRAINER, 'schluessel'],
  ])
  return { server, page, context }
}

type Row = readonly [string, string, unknown]
/** Schreiben und nennen, was in IndexedDB liegt. */
const idb = (page: Page, what: 'write' | 'read', rows: Row[] = []) =>
  page.evaluate(async ({ what, rows }) => {
    const db = await new Promise<IDBDatabase>((done, fail) => { const r = indexedDB.open('kydon'); r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error) })
    const out: string[] = []
    for (const name of ['snapshots', 'healthKeys']) {
      const tx = db.transaction(name, what === 'write' ? 'readwrite' : 'readonly')
      for (const [store, key, value] of rows) if (store === name) tx.objectStore(name).put(value, key)
      const keys = await new Promise<IDBValidKey[]>((done) => { const r = tx.objectStore(name).getAllKeys(); r.onsuccess = () => done(r.result) })
      out.push(...keys.map((k) => `${name}/${String(k)}`))
    }
    db.close()
    return out.sort()
  }, { what, rows: rows as [string, string, unknown][] })

/** Der Inhalt aller Ablagen als Text. */
const inhalt = (page: Page) =>
  page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((done) => { const r = indexedDB.open('kydon'); r.onsuccess = () => done(r.result) })
    const all = await new Promise<unknown[]>((done) => { const r = db.transaction('snapshots').objectStore('snapshots').getAll(); r.onsuccess = () => done(r.result) })
    db.close()
    return JSON.stringify(all)
  })

async function remove(page: Page) {
  await page.getByTestId('delete-account').click()
  const asked = await page.getByRole('alertdialog').innerText()
  await page.getByTestId('delete-account-confirm').click()
  await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 20_000 })
  return asked
}
const keysOf = (page: Page) => page.evaluate(() => Object.fromEntries(Object.entries({ ...localStorage })) as Record<string, string>)

test('vor dem Bestand eines anderen Kontos: es geht nur, was dem gelöschten gehört', async ({ browser }) => {
  const { page } = await open(browser, USER, [copy(TRAINER, '2026-12-02T08:00:00.000Z'), copy(USER, '2026-12-03T08:00:00.000Z')])
  expect(await remove(page)).toContain('anderen Kontos')
  const left = await keysOf(page)
  expect(left['kydon.data.v1']).toContain('QBESTAND')
  expect(left['kydon.data.v1']).toContain('4817')
  expect(left['kydon.sync.user']).toBe(USER)
  expect((JSON.parse(left['kydon.unsent.v1']) as { user: string }[]).map((c) => c.user)).toEqual([USER])
  for (const key of Object.keys(accountKeys(USER))) expect(left[key], key).toBeTruthy()
  // Vom gelöschten Konto bleibt nichts: keine Anmeldung, keine Kennung, keine Adresse seines Kalenders.
  for (const key of ['kydon.auth', 'kydon.account.v1']) expect(left[key], key).toBeUndefined()
  expect(Object.entries(left).filter(([k, v]) => `${k}${v}`.includes(TRAINER)).map(([k]) => k)).toEqual([])
  const db = await idb(page, 'read')
  expect(db).toContain(`snapshots/current:${CURRENT_SCHEMA_VERSION}`)
  expect(db).not.toContain('snapshots/current:52')
  expect(await inhalt(page)).not.toContain('QALT')
  expect(db).toContain('snapshots/unsent:2026-12-03T08:00:00.000Z')
  expect(db).toContain(`healthKeys/${USER}`)
  expect(db).not.toContain('snapshots/unsent:2026-12-02T08:00:00.000Z')
  expect(db).not.toContain(`healthKeys/${TRAINER}`)
})

test('der Bestand des anderen Kontos wartet auf seinem Platz: er bleibt dort vollständig, vom gelöschten nichts', async ({ browser }) => {
  const { page } = await open(browser, USER, [copy(TRAINER, '2026-12-02T08:00:00.000Z'), copy(USER, '2026-12-03T08:00:00.000Z')], false)
  await expect(page.getByTestId('foreign-store')).toHaveCount(0)
  expect(await remove(page)).toContain('anderen Kontos')
  const left = await keysOf(page)
  expect(JSON.stringify(left)).not.toContain('QBESTAND')
  expect((JSON.parse(left['kydon.unsent.v1']) as { user: string }[]).map((c) => c.user)).toEqual([USER])
  for (const key of Object.keys(accountKeys(USER))) expect(left[key], key).toBeTruthy()
  expect(Object.entries(left).filter(([k, v]) => `${k}${v}`.includes(TRAINER)).map(([k]) => k)).toEqual([])
  const db = await idb(page, 'read')
  expect(db.filter((k) => k.includes(TRAINER) || k.includes('2026-12-02'))).toEqual([])
  expect(db).toEqual(expect.arrayContaining([`healthKeys/${USER}`, 'snapshots/unsent:2026-12-03T08:00:00.000Z', `snapshots/parked:${USER}`]))
  const place = await page.evaluate(async (key) => {
    const db = await new Promise<IDBDatabase>((done) => { const r = indexedDB.open('kydon'); r.onsuccess = () => done(r.result) })
    const got = await new Promise<{ keys: Record<string, string> }>((done) => { const r = db.transaction('snapshots').objectStore('snapshots').get(key); r.onsuccess = () => done(r.result) })
    db.close()
    return got.keys
  }, `parked:${USER}`)
  expect(place['kydon.data.v1']).toContain('QBESTAND')
  expect(place['kydon.data.v1']).toContain('4817')
  expect(place['kydon.sync.user']).toBe(USER)
})

test('der Bestand ist der eigene: er geht mit allem; die Sicherung eines anderen Kontos bleibt', async ({ browser }) => {
  const { page } = await open(browser, TRAINER, [copy(TRAINER, '2026-12-02T08:00:00.000Z'), copy(USER, '2026-12-03T08:00:00.000Z')])
  expect(await remove(page)).toContain('anderen Kontos')
  const left = await keysOf(page)
  expect(JSON.stringify(left)).not.toContain('QBESTAND')
  expect(Object.entries(left).filter(([k, v]) => `${k}${v}`.includes(TRAINER)).map(([k]) => k)).toEqual([])
  expect((JSON.parse(left['kydon.unsent.v1']) as { user: string }[]).map((c) => c.user)).toEqual([USER])
  for (const key of Object.keys(accountKeys(USER))) expect(left[key], key).toBeTruthy()
  const db = (await idb(page, 'read')).filter((k) => !k.startsWith('snapshots/current'))
  expect(await inhalt(page)).not.toContain('QALT')
  expect(db).toEqual([`healthKeys/${USER}`, 'snapshots/unsent:2026-12-03T08:00:00.000Z'])
})

test('allein am Gerät: die Rückfrage nennt niemand anderen, und nichts bleibt', async ({ browser }) => {
  const { page } = await open(browser, TRAINER, [copy(TRAINER, '2026-12-02T08:00:00.000Z')])
  await page.evaluate((id) => { for (const key of Object.keys(localStorage)) if (key.endsWith(`:${id}`)) localStorage.removeItem(key) }, USER)
  expect(await remove(page)).not.toContain('anderen Kontos')
  const left = await keysOf(page)
  expect(JSON.stringify(left)).not.toContain('QBESTAND')
  expect(Object.entries(left).filter(([k, v]) => `${k}${v}`.includes(TRAINER)).map(([k]) => k)).toEqual([])
  expect(JSON.parse(left['kydon.unsent.v1'] ?? '[]')).toEqual([])
})

test('«Abmelden und Gerät leeren» vor fremdem Bestand sagt vorher, dass er mitgeht', async ({ browser }) => {
  const { page } = await open(browser, USER, [])
  await page.getByTestId('sign-out-wipe').click()
  await expect(page.getByRole('alertdialog')).toContainText('anderen Kontos')
})

test('zweites Fenster des früheren Kontos: Export und Athletendatei tragen nichts aus seinem Bestand hinaus', async ({ browser }) => {
  const { page, context } = await open(browser, TRAINER, [])
  // In einem anderen Fenster meldet sich jemand anderes an.
  const other = await context.newPage()
  await other.goto('/impressum', { waitUntil: 'domcontentloaded' })
  await other.evaluate((s) => localStorage.setItem('kydon.auth', s), JSON.stringify(stubSession(undefined, USER)))
  await expect(page.getByTestId('foreign-store')).toBeVisible({ timeout: 20_000 })
  for (const name of [/export/i, 'Athlet ausgeben']) {
    // Das Fenster ist verdeckt; was dahinter noch ausgelöst wird, hält dieselbe Grenze ein.
    const button = page.getByRole('button', { name, includeHidden: true }).first()
    await expect(button).toBeHidden()
    const file = page.waitForEvent('download', { timeout: 5_000 }).catch(() => null)
    await button.dispatchEvent('click')
    const got = await file
    const text = got ? readFileSync(await got.path(), 'utf-8') : ''
    expect(text, String(name)).not.toMatch(/QBESTAND|4817/)
  }
})
