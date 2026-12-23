import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent, hasConsent, withdrawConsent } from '../src/domain/health'
import { decryptJson, deriveKey, encryptJson, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import type { StoredAthlete, StoredData, StoredLabEntry } from '../src/lib/store/localStore'
import { TRAINER, FakeServer, USER, device, type Row } from './syncServer'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { aufServer, inhalt, liegtAufGeraet } from './zusageHilfen'

/**
 * Gegenfälle zum Entzug laufender Freigaben und zum Eintreffen von Einwilligung
 * und Widerruf (Bericht: docs/sprint/FREMDPRUEFUNG-P0.md, Stand 15001be0).
 * Rot heisst: nachgestellt und offen.
 *
 * Gegen den nachgestellten Server; nur synthetische Daten.
 */

const AT = '2026-12-01T08:00:00.000Z'
const STUNDE = 3_600_000
const ZWEITER = 'zweiter-trainer'
type Health = StoredAthlete['health']
const lab = (id: string, at = AT): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: inhalt(id), createdAt: at, updatedAt: at })
const start = (): StoredData => {
  const a = person('athlete-1', 'Ada')
  a.profile = { ...a.profile, birthDate: '1998-04-02', onboardingCompletedAt: AT }
  return storeOf({ ...a, health: { ...grantConsent(a.health, 'lab', AT), labs: [lab('l1')] } })
}
const blank = () => storeOf(person('athlete-1', 'Ada'))
const uhr = () => new Date().toISOString()
/** Alles darin geschieht nach einer Uhr, die um `off` Millisekunden falsch geht (wie in `sync-gesundheit.spec.ts`); die des Dienstes bleibt richtig. */
async function atClock<T>(off: number, fn: () => Promise<T> | T): Promise<T> {
  const Real = Date
  const shifted = () => Real.now() + off
  globalThis.Date = class extends Real {
    constructor(...args: [] | [string | number | Date]) {
      if (args.length === 0) super(shifted())
      else super(args[0])
    }
    static override now() { return shifted() }
  } as DateConstructor
  try { return await fn() } finally { globalThis.Date = Real }
}
const pause = () => new Promise((r) => setTimeout(r, 8))

const salt = newSalt()
let key: HealthKeys
test.beforeAll(async () => { key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', salt))! })
test.beforeEach(() => { test.setTimeout(120_000) })

const change = (g: Geraet, fn: (h: Health) => Health) => g.edit('athlete-1', (a) => ({ health: changeHealth(a.health, fn, uhr()) }))
/** Wie der Knopf im Gesundheitsprofil: Bestand räumen und den Entzug vormerken. */
const withdraw = (g: Geraet) => {
  change(g, (h) => withdrawConsent(h, 'lab', uhr()))
  g.k.nebenwege.noteRetraction('athlete-1', 'lab')
}
const grant = (g: Geraet) => change(g, (h) => grantConsent(h, 'lab', uhr()))
const add = (g: Geraet, id: string) => change(g, (h) => ({ ...h, labs: [...h.labs, lab(id, uhr())] }))
const ok = async (g: Geraet) => expect((await g.syncHealth(key)).ok).toBe(true)
const retract = (g: Geraet) => g.k.nebenwege.retractShares(() => g.data)
const give = (g: Geraet, coach = TRAINER) => g.k.nebenwege.shareCategory('athlete-1', 'lab', g.athlete('athlete-1')!.health, coach)
/** Die App neu geöffnet: der Vergleich läuft beim Start. */
async function reopen(g: Geraet) {
  const next = await g.neuGeladen()
  next.k.openTabFor(USER)
  await retract(next)
  return next
}
async function geraet(server: KernServer, store: StoredData) {
  const g = await Geraet.neu(server, store)
  g.k.openTabFor(USER)
  g.k.claimStore(USER)
  return g
}
/** Zwei Geräte desselben Kontos; der Server nennt jedem Trainer einen gültigen Schlüssel. */
async function pair() {
  const server = new KernServer()
  const a = await geraet(server, start())
  const keys = (await a.k.nebenwege.generateEnvelopeKeys())!
  const request = server.request.bind(server)
  server.request = (user, input, init) => (String(typeof input === 'string' ? input : input.url).includes('envelope_public_of') ? Promise.resolve(new Response(JSON.stringify(keys.publicKeyB64), { headers: { 'content-type': 'application/json' } })) : request(user, input, init))
  await ok(a)
  const b = await geraet(server, blank())
  await ok(b)
  await ok(a)
  await ok(b)
  return { server, a, b }
}
const coaches = (server: FakeServer) => server.shares.map((s) => `${s.athlete_id}/${s.coach_id}`).sort()
const NUR_EINER = [`athlete-1/${TRAINER}`]

for (const [name, off] of [['geht richtig', 0], ['geht eine Stunde vor', STUNDE], ['geht eine Stunde nach', -STUNDE]] as const) {
  test(`E1 die Uhr ${name}: widerrufen, neu eingewilligt, neu freigegeben — die alte Freigabe geht, die neue bleibt`, async () => {
    const { server, a } = await pair()
    expect((await give(a)).ok).toBe(true)
    await atClock(off, async () => {
      withdraw(a)
      expect(await retract(a)).toBe(true)
      expect(server.shares.length, 'die alte ist weg').toBe(0)
      await pause()
      grant(a)
      add(a, 'neu')
      expect((await give(a)).ok).toBe(true)
      await reopen(a)
    })
    expect(coaches(server)).toEqual(NUR_EINER)
  })
}

for (const again of [false, true]) {
  test(`E2 richtige Uhren: B weiss noch nichts vom Widerruf und gibt den alten Befund frei${again ? ', dann willigt A neu ein' : ''} — die Abschrift geht`, async () => {
    const { server, a, b } = await pair()
    withdraw(a)
    expect(await retract(a)).toBe(true)
    await ok(a)
    await pause()
    // B darf auch ablehnen, wenn der Server den Widerruf schon kennt: es zählt, was der Trainer am Ende liest.
    await give(b)
    await pause()
    if (again) {
      grant(a)
      await ok(a)
    }
    await ok(b)
    expect(b.athlete('athlete-1')!.health.labs, 'der Abgleich räumt den alten Befund auf B').toEqual([])
    await reopen(a)
    await reopen(b)
    expect(coaches(server), 'Abschrift mit dem widerrufenen Befund').toEqual([])
  })
}

test('E3 der Entzug hängt auf A, B willigt neu ein und gibt neu frei: As später Entzug trifft die neue Freigabe nicht', async () => {
  const { server, a, b } = await pair()
  expect((await give(a)).ok).toBe(true)
  withdraw(a)
  await ok(a)
  a.plan = (_n, method) => (method === 'DELETE' ? 'offline' : undefined)
  expect(await retract(a), 'bleibt vorgemerkt').toBe(false)
  a.plan = null
  await ok(b)
  await retract(b)
  expect(server.shares.length, 'B hat schon zurückgezogen').toBe(0)
  await pause()
  grant(b)
  add(b, 'neu')
  await ok(b)
  expect((await give(b)).ok).toBe(true)
  await ok(a)
  await reopen(a)
  expect(coaches(server)).toEqual(NUR_EINER)
})

test('E4 an zwei Trainer freigegeben, nur einem entzogen: der andere behält sie, der Widerruf nimmt danach auch diese', async () => {
  const { server, a, b } = await pair()
  await give(a)
  await give(a, ZWEITER)
  expect(await a.k.nebenwege.revokeShare('athlete-1', 'lab', ZWEITER)).toBe(true)
  await reopen(a)
  await reopen(b)
  expect(coaches(server)).toEqual(NUR_EINER)
  withdraw(a)
  await retract(a)
  expect(server.shares.length).toBe(0)
})

for (const wo of ['zweites Gerät', 'neu eingerichtetes Gerät'] as const) {
  test(`E5 Person ohne Netz gelöscht, der Entzug kam nie an: ein ${wo} zieht ihre Freigabe zurück`, async () => {
    const server = new KernServer()
    const beide = start()
    beide.athletes.push(person('b2', 'Bea'))
    const a = await geraet(server, beide)
    server.consentOf(USER, true)
    await a.sync()
    const c = wo === 'zweites Gerät' ? await geraet(server, blank()) : null
    await c?.sync()
    if (c) expect(c.athlete('b2'), 'C kennt Bea').toBeTruthy()
    server.shares.push({ owner_id: USER, coach_id: TRAINER, athlete_id: 'b2', category: 'lab', envelope: 'x', payload: 'v1.x', updated_at: uhr() } as Row)
    a.removeAthlete('b2')
    await a.sync()
    // A wird nicht mehr geöffnet: verloren oder neu aufgesetzt, bevor der Entzug durchkam.
    const d = c ?? (await geraet(server, blank()))
    await d.sync()
    expect(d.athlete('b2'), 'gelöscht').toBeFalsy()
    await reopen(d)
    expect(coaches(server)).toEqual([])
  })
}

test('E6 während die Freigabe unterwegs ist, wird widerrufen: danach liegt keine Abschrift beim Trainer', async () => {
  const { server, a } = await pair()
  const request = server.request.bind(server)
  let weiter = () => {}
  const warten = new Promise<void>((r) => { weiter = r })
  server.request = async (user, input, init) => {
    if (init?.method === 'POST' && String(typeof input === 'string' ? input : input.url).includes('/health_shares')) await warten
    return request(user, input, init)
  }
  const unterwegs = give(a)
  await new Promise((r) => setTimeout(r, 200))
  withdraw(a)
  expect(await retract(a), 'die App meldet: nichts mehr offen').toBe(true)
  weiter()
  await unterwegs
  expect.soft(server.shares.length, 'solange die App offen bleibt').toBe(0)
  await reopen(a)
  expect(server.shares.length, 'nach dem nächsten Öffnen').toBe(0)
})

/** Zurückgehalten: noch auf dem Gerät, nicht auf dem Server. */
const gehalten = async (server: KernServer, g: Geraet, id = 'neu') => {
  expect.soft(liegtAufGeraet(g, id), 'der Eintrag ist nicht verloren').toBe(true)
  expect(await aufServer(server, key, id), 'ohne Rückfrage gesendet').toBe(false)
}

for (const kennt of [true, false]) {
  test(`E7 eine ältere App schreibt die Zeile ohne die Eintreffzeit neu, C hat nach dem Widerruf neu eingewilligt: ${kennt ? 'C kannte ihn, Zusage und Eintrag bleiben' : 'C kannte ihn nicht, der Eintrag wird gehalten'}`, async () => {
  // Ohne `kennt` UNKLAR, weil C ein neues Gerät ohne jeden Abgleich ist: es kannte den Widerruf nicht, und ob er vor oder nach
  // seiner Zusage geschah, sagen nur zwei verschiedene Uhren. Vorsichtige Fassung, bis der Betreiber entschieden hat.
    const { server, a } = await pair()
    withdraw(a)
    await ok(a)
    await pause()
    const c = await geraet(server, blank())
    if (kennt) await ok(c)
    await pause()
    grant(c)
    add(c, 'neu')
    await pause()
    // Was die Fassung davor schreibt: `{ consents, trainingKcalPerDay }`, sonst nichts.
    let neu = 0
    for (const row of server.health) {
      const klar = (await decryptJson(key, String(row.payload))) as { e: string; d: { consents?: unknown; arrived?: unknown } | null } | null
      if (!klar?.d?.consents) continue
      const { arrived: _, ...alt } = klar.d
      row.payload = (await encryptJson(key, { e: klar.e, d: { ...alt, trainingKcalPerDay: 500 } }))!
      server.stamp(row)
      neu += 1
    }
    expect(neu).toBe(1)
    await pause()
    await ok(c)
    if (!kennt) return gehalten(server, c)
    expect.soft(hasConsent(c.athlete('athlete-1')!.health, 'lab'), 'neue Zusage').toBe(true)
    expect(c.athlete('athlete-1')!.health.labs.map((l) => l.id)).toEqual(['neu'])
  })

  // `kennt`: die Abstammung ist eindeutig. NACH dem Widerruf: C hatte ihn abgeglichen. VOR ihm: A hatte Cs Zusage abgeglichen.
  for (const [name, offA, offC, danach] of [
    ['C geht eine Stunde vor, willigt NACH dem Widerruf ein', 0, STUNDE, true],
    ['C geht eine Stunde vor, hat VOR dem Widerruf eingewilligt', 0, STUNDE, false],
    ['A geht eine Stunde nach, C hat VOR dem Widerruf eingewilligt', -STUNDE, 0, false],
    ['A geht eine Stunde vor, C willigt NACH dem Widerruf ein', STUNDE, 0, true],
  ] as const) {
    test(`E8 falsche Uhr: ${name}, ${kennt ? `Abstammung eindeutig: der Eintrag ${danach ? 'bleibt' : 'geht'}` : 'keiner kannte den Stand des anderen: der Eintrag wird gehalten'}`, async () => {
  // Ohne `kennt` UNKLAR, weil C ein neues Gerät ohne jeden Abgleich ist: es kannte den Widerruf nicht, und ob er vor oder nach
  // seiner Zusage geschah, sagen nur zwei verschiedene Uhren. Vorsichtige Fassung, bis der Betreiber entschieden hat.
      const { server, a } = await pair()
      const c = await geraet(server, blank())
      const willigtEin = () => atClock(offC, () => {
        grant(c)
        add(c, 'neu')
      })
      if (!danach) {
        await willigtEin()
        if (kennt) {
          await atClock(offC, () => ok(c))
          await atClock(offA, () => ok(a))
          expect(a.athlete('athlete-1')!.health.labs.map((l) => l.id), 'A kennt Cs Eintrag').toContain('neu')
        }
      }
      await pause()
      await atClock(offA, async () => {
        withdraw(a)
        await ok(a)
      })
      await pause()
      if (danach) {
        if (kennt) await atClock(offC, () => ok(c))
        await willigtEin()
      }
      await pause()
      await atClock(offC, () => ok(c))
      if (!kennt) return gehalten(server, c)
      expect(c.athlete('athlete-1')!.health.labs.map((l) => l.id)).toEqual(danach ? ['neu'] : [])
      expect(await aufServer(server, key, 'neu')).toBe(danach)
    })
  }
}

// --- In der App -----------------------------------------------------------------

test('E9 neu eingerichtet, der frühere Bestand ist weg: die laufende Freigabe steht zum Zurückziehen da', async ({ browser }) => {
  const server = new FakeServer()
  // Freigegeben aus einem Bestand, der nie abgeglichen wurde; das Profil hier hat eine andere Kennung.
  server.shares = [{ owner_id: USER, coach_id: TRAINER, athlete_id: 'von-frueher', category: 'lab', envelope: 'x', payload: 'v1.x', updated_at: AT }]
  const { page } = await device(browser, server, start())
  await page.route(/\/rest\/v1\/rpc\/my_coaches/, (route) => route.fulfill({ json: [{ coach_id: TRAINER, display_name: 'Trainer', has_envelope: true }] }))
  await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('button', { name: 'Widerrufen', exact: true }).first()).toBeVisible({ timeout: 15_000 })
  await page.waitForTimeout(3_000)
  expect(server.shares.length === 0 || (await page.getByTestId('share-row-lab').count()) > 0, 'weg oder zurückziehbar').toBe(true)
})
