import { expect, test, type Page } from '@playwright/test'
import { changeHealth, grantConsent, hasConsent, withdrawConsent } from '../src/domain/health'
import { decryptJson, deriveKey, makeVerifier, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import { generateEnvelopeKeys, wrapPrivateKey } from '../src/lib/health/envelope'
import type { StoredAthlete, StoredData, StoredLabEntry } from '../src/lib/store/localStore'
import { TRAINER, FakeServer, USER, device, syncRun } from './syncServer'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { aufServer, inhalt, liegtAufGeraet } from './zusageHilfen'

/**
 * Fremdprüfung Paket B: Widerruf und Löschung der Gesundheitsangaben
 * (Bericht: docs/sprint/FREMDPRUEFUNG-P0.md). Rot heisst: nachgestellt und offen.
 *
 * Gegen den nachgestellten Server; nur synthetische Daten.
 */

const PHRASE = 'K7M2-9XQR-ABCD-EFGH-JKMN-NPQR'
const AT = '2026-12-01T08:00:00.000Z'
const lab = (id: string, at = AT): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: inhalt(id), createdAt: at, updatedAt: at })
type Health = StoredAthlete['health']
const start = (): StoredData => {
  const a = person('athlete-1', 'Ada')
  return storeOf({ ...a, health: { ...grantConsent(a.health, 'lab', AT), labs: [lab('l1'), lab('l2')] } })
}
const blank = () => storeOf(person('athlete-1', 'Ada'))
const now = () => new Date().toISOString()
const pause = () => new Promise((r) => setTimeout(r, 8))

const salt = newSalt()
let key: HealthKeys
test.beforeAll(async () => {
  key = (await deriveKey(PHRASE, salt))!
})
test.beforeEach(() => { test.setTimeout(120_000) })

const change = (g: Geraet, fn: (h: Health) => Health) => g.edit('athlete-1', (a) => ({ health: changeHealth(a.health, fn, now()) }))
const withdraw = (g: Geraet) => change(g, (h) => withdrawConsent(h, 'lab', now()))
const grant = (g: Geraet) => change(g, (h) => grantConsent(h, 'lab', now()))
const add = (g: Geraet, id: string, at = now()) => change(g, (h) => ({ ...h, labs: [...h.labs, lab(id, at)] }))
const labsOf = (g: Geraet) => g.athlete('athlete-1')!.health.labs.map((l) => l.id).sort()
const allowed = (g: Geraet) => hasConsent(g.athlete('athlete-1')!.health, 'lab')
const ok = async (g: Geraet) => expect((await g.syncHealth(key)).ok).toBe(true)
async function pair() {
  const server = new KernServer()
  const a = await Geraet.neu(server, start())
  await ok(a)
  const b = await Geraet.neu(server, blank())
  await ok(b)
  await ok(a)
  await ok(b)
  return { server, a, b }
}

/** Zurückgehalten: noch auf dem Gerät, nicht auf dem Server. */
const gehalten = async (server: KernServer, g: Geraet, id = 'neu') => {
  expect.soft(liegtAufGeraet(g, id), 'der Eintrag ist nicht verloren').toBe(true)
  expect(await aufServer(server, key, id), 'ohne Rückfrage gesendet').toBe(false)
}

/** C nach As Widerruf: neue Zusage und neuer Eintrag. `kennt`: C hat den Widerruf vorher schon abgeglichen. */
async function nachWiderruf(kennt: boolean) {
  const { server, a } = await pair()
  withdraw(a)
  await ok(a)
  await pause()
  const c = await Geraet.neu(server, blank())
  if (kennt) await ok(c)
  await pause()
  grant(c)
  add(c, 'neu')
  await pause()
  return { server, a, c }
}

for (const kennt of [true, false]) {
  test(`W1 richtige Uhren: C willigt nach dem Widerruf neu ein, dann ändert A nur den Trainingsverbrauch: ${kennt ? 'C kannte den Widerruf, seine Angaben gelten' : 'C kannte ihn nicht, seine Angaben werden gehalten'}`, async () => {
  // Ohne `kennt` UNKLAR, weil C ein neues Gerät ohne jeden Abgleich ist: es kannte den Widerruf nicht, und ob er vor oder nach
  // seiner Zusage geschah, sagen nur zwei verschiedene Uhren. Vorsichtige Fassung, bis der Betreiber entschieden hat.
    const { server, a, c } = await nachWiderruf(kennt)
    change(a, (h) => ({ ...h, trainingKcalPerDay: 500 }))
    await ok(a)
    await pause()
    await ok(c)
    if (!kennt) return gehalten(server, c)
    expect.soft(allowed(c), 'neue Zusage').toBe(true)
    expect(labsOf(c), 'nach der neuen Zusage erfasst').toEqual(['neu'])
    await ok(a)
    expect(labsOf(a), 'kommt bei A an').toEqual(['neu'])
  })

  for (const what of ['lost', 'stopAfter'] as const) {
    test(`W2 C willigt nach dem Widerruf neu ein, die Antwort auf eine Anfrage fehlt (${what}): ${kennt ? 'C kannte den Widerruf, seine Angaben gelten' : 'C kannte ihn nicht, seine Angaben werden gehalten'}`, async () => {
  // Ohne `kennt` UNKLAR, weil C ein neues Gerät ohne jeden Abgleich ist: es kannte den Widerruf nicht, und ob er vor oder nach
  // seiner Zusage geschah, sagen nur zwei verschiedene Uhren. Vorsichtige Fassung, bis der Betreiber entschieden hat.
      const falsch: number[] = []
      for (let n = 0; n < 9; n++) {
        const nach = await nachWiderruf(kennt)
        let c = nach.c
        c.n = 0
        c.plan = (i) => (i === n ? what : undefined)
        await Promise.race([c.syncHealth(key).catch(() => null), new Promise((r) => setTimeout(r, 1_000))])
        c.plan = null
        if (what === 'stopAfter') c = await c.neuGeladen()
        await ok(c)
        const gut = kennt ? allowed(c) && labsOf(c).join() === 'neu' && (await aufServer(nach.server, key, 'neu')) : liegtAufGeraet(c, 'neu') && !(await aufServer(nach.server, key, 'neu'))
        if (!gut) falsch.push(n)
      }
      expect(falsch, kennt ? 'Anfragen, nach deren Verlust die Angaben weg sind' : 'Anfragen, nach denen sie verloren oder ungefragt gesendet sind').toEqual([])
    })
  }
}

test('W3 Bs Uhr geht eine Stunde vor: was B vor dem Widerruf erfasste, kommt nach der neuen Zusage nicht zurück', async () => {
  const { server, a, b } = await pair()
  // Vor dem Widerruf erfasst, noch nicht abgeglichen.
  add(b, 'alt', new Date(Date.now() + 3_600_000).toISOString())
  await pause()
  withdraw(a)
  await pause()
  grant(a)
  await ok(a)
  await ok(b)
  await ok(a)
  expect(server.health.length).toBeGreaterThan(0)
  expect(labsOf(a), 'vor dem Widerruf erfasst').toEqual([])
})

test('W4 neue Phrase auf A, während B abgleicht: mit dem alten Schlüssel kommt nichts mehr ins Konto', async () => {
  const { server, b } = await pair()
  add(b, 'l3')
  const next = (await deriveKey('ZZZZ-EFGH-JKLM-NPQR-STUV-WXYZ', newSalt()))!
  const request = server.request.bind(server)
  let reset = false
  server.request = async (user, input, init) => {
    if (!reset && (init?.method ?? 'GET') !== 'GET') {
      // Was `resetHealthKey` am Server tut: alle Zeilen weg, neue Probe.
      reset = true
      server.health.splice(0)
    }
    const url = typeof input === 'string' ? input : input.url
    if (url.includes('/accounts')) {
      const probe = (await makeVerifier(reset ? next : key))!
      return new Response(JSON.stringify([{ health_verifier: probe }]), { status: 200, headers: { 'content-type': 'application/json' } })
    }
    return request(user, input, init)
  }
  await b.syncHealth(key)
  expect(reset).toBe(true)
  let old = 0
  for (const row of server.health) if (await decryptJson(key, String(row.payload))) old += 1
  expect(old, 'Zeilen mit dem alten Schlüssel').toBe(0)
})

for (const again of [false, true]) {
  test(`W5 alte Sicherung auf einem neuen Gerät eingelesen, nach Widerruf${again ? ' und neuer Zusage' : ''}: nichts Altes kommt zurück`, async () => {
    const { server, a, b } = await pair()
    const backup = structuredClone(a.data)
    withdraw(a)
    await pause()
    if (again) grant(a)
    await ok(a)
    const c = await Geraet.neu(server, backup)
    for (const g of [c, a, b, c]) await ok(g)
    for (const g of [a, b, c]) {
      expect(labsOf(g)).toEqual([])
      expect(allowed(g)).toBe(again)
    }
  })
}

test('W6 Kontowechsel an jeder Stelle des Laufs: danach wird nichts mehr geschrieben und nichts mehr eingearbeitet', async () => {
  let switched = 0
  for (let n = 0; n < 14; n++) {
    const { a, b } = await pair()
    add(a, 'von-a')
    await ok(a)
    add(b, 'von-b')
    const session = b.speicher.getItem('kydon.auth')!
    let late = 0
    let before = ''
    b.n = 0
    b.plan = (i, method) => {
      if (i === n) {
        switched += 1
        before = JSON.stringify(b.data)
        b.speicher.setItem('kydon.auth', session.replaceAll(USER, TRAINER))
      } else if (i > n && method !== 'GET') late += 1
      return undefined
    }
    await b.syncHealth(key).catch(() => null)
    if (!before) continue
    expect(late, `geschrieben nach Wechsel bei Anfrage ${n}`).toBe(0)
    expect(JSON.stringify(b.data), `Bestand nach Wechsel bei Anfrage ${n}`).toBe(before)
  }
  expect(switched).toBeGreaterThan(4)
})

// --- In der App -----------------------------------------------------------------

/** Ein Gerät mit entsperrter Phrase und einer Freigabe der Laborwerte an einen Trainer. */
async function withShare(page: Page) {
  const pairOfKeys = (await generateEnvelopeKeys())!
  const account = { health_salt: salt, health_verifier: await makeVerifier(key), envelope_public: pairOfKeys.publicKeyB64, envelope_private: await wrapPrivateKey(key, pairOfKeys.privateKey) }
  const shares = [{ owner_id: USER, coach_id: TRAINER, athlete_id: 'athlete-1', category: 'lab', envelope: 'x', payload: 'v1.x', updated_at: AT }]
  await page.route(/\/rest\/v1\/accounts/, (route) => (/health_salt|envelope_public/.test(route.request().url()) ? route.fulfill({ json: account }) : route.fallback()))
  await page.route(/\/rest\/v1\/rpc\/my_coaches/, (route) => route.fulfill({ json: [{ coach_id: TRAINER, display_name: 'Trainer', has_envelope: true }] }))
  await page.route(/\/rest\/v1\/health_shares/, (route) => {
    if (route.request().method() === 'DELETE') shares.splice(0)
    return route.fulfill({ json: route.request().method() === 'DELETE' ? [] : shares })
  })
  return shares
}

const adult = (): StoredData => {
  const store = start()
  store.athletes[0].profile = { ...store.athletes[0].profile, birthDate: '1998-04-02', onboardingCompletedAt: AT }
  return store
}
async function withdrawInApp(page: Page) {
  await page.getByRole('button', { name: 'Widerrufen', exact: true }).first().click()
  await page.getByRole('button', { name: 'Widerrufen und löschen' }).click()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].health.labs.length)).toBe(0)
}

test('W7 Laborwerte widerrufen: die Freigabe an den Trainer ist weg oder lässt sich noch zurückziehen', async ({ browser }) => {
  const { page } = await device(browser, new FakeServer(), adult())
  const shares = await withShare(page)
  await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  await page.getByLabel('Phrase', { exact: true }).fill(PHRASE)
  await page.getByRole('button', { name: 'Entsperren' }).click()
  await expect(page.getByRole('button', { name: 'Entsperren' })).toHaveCount(0, { timeout: 15_000 })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('share-row-lab'), 'vorher sichtbar').toBeVisible({ timeout: 15_000 })
  await withdrawInApp(page)
  await page.waitForTimeout(4_000)
  const revocable = await page.getByTestId('share-row-lab').count()
  expect(shares.length === 0 || revocable > 0, `Abschriften beim Trainer: ${shares.length}, Zeile zum Zurückziehen: ${revocable}`).toBe(true)
})

test('W8 Laborwerte widerrufen: auch die Sicherungen auf dem Gerät enthalten sie nicht mehr', async ({ browser }) => {
  const store = adult()
  const { page } = await device(browser, new FakeServer(), store)
  await syncRun(page)
  // Der Stand vor einer früheren Wiederherstellung, wie `writeRestorePoint` ihn ablegt.
  await page.evaluate(async (before) => {
    const db = await new Promise<IDBDatabase>((done) => { const o = indexedDB.open('kydon'); o.onsuccess = () => done(o.result) })
    await new Promise<void>((done) => { const tx = db.transaction('snapshots', 'readwrite'); tx.objectStore('snapshots').put({ at: before.at, before: before.store, applied: [] }, `restore:${before.at}`); tx.oncomplete = () => done() })
    db.close()
  }, { at: AT, store })
  await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  await withdrawInApp(page)
  await page.waitForTimeout(5_000)
  const left = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((done) => { const o = indexedDB.open('kydon'); o.onsuccess = () => done(o.result) })
    const s = db.transaction('snapshots').objectStore('snapshots')
    const keys = await new Promise<IDBValidKey[]>((done) => { const r = s.getAllKeys(); r.onsuccess = () => done(r.result) })
    const all = await new Promise<unknown[]>((done) => { const r = s.getAll(); r.onsuccess = () => done(r.result) })
    return keys.filter((_, i) => JSON.stringify(all[i]).includes('ferritin')).map((k) => String(k).split(':')[0])
  })
  expect(left, 'Ablagen mit Laborwerten').toEqual([])
})
