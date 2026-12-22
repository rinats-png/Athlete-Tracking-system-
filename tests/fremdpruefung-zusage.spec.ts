import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent, hasConsent, withdrawConsent } from '../src/domain/health'
import { decryptJson, deriveKey, encryptJson, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import type { StoredAthlete, StoredData, StoredLabEntry } from '../src/lib/store/localStore'
import { TRAINER, USER, type FakeServer, type Row } from './syncServer'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { antworte, aufServer, inhalt, liegtAufGeraet } from './zusageHilfen'

/**
 * Gegenfälle, VORBEREITET für den Umbau «Kennung je Zusage»: Einträge,
 * Freigaben und Vermerke tragen die Zusage, unter der sie entstanden (Entwurf,
 * siehe docs/sprint/FREMDPRUEFUNG-P0.md). Geprüft wird nur das Verhalten,
 * nicht wie die Kennung heisst oder wo sie liegt.
 *
 * Gegen den nachgestellten Server; nur synthetische Daten.
 */

const AT = '2026-12-01T08:00:00.000Z'
type Health = StoredAthlete['health']
const lab = (id: string, at = AT): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: inhalt(id), createdAt: at, updatedAt: at })
const start = (): StoredData => {
  const a = person('athlete-1', 'Ada')
  return storeOf({ ...a, health: { ...grantConsent(a.health, 'lab', AT), labs: [lab('alt-1')] } })
}
const blank = () => storeOf(person('athlete-1', 'Ada'))
const now = () => new Date().toISOString()
const pause = () => new Promise((r) => setTimeout(r, 8))

let key: HealthKeys
let key2: HealthKeys
test.beforeAll(async () => {
  key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))!
  key2 = (await deriveKey('ZZZZ-EFGH-JKLM-NPQR-STUV-WXYZ', newSalt()))!
})
test.beforeEach(() => { test.setTimeout(120_000) })

const change = (g: Geraet, fn: (h: Health) => Health) => g.edit('athlete-1', (a) => ({ health: changeHealth(a.health, fn, now()) }))
const withdraw = (g: Geraet) => {
  change(g, (h) => withdrawConsent(h, 'lab', now()))
  g.k.nebenwege.noteRetraction('athlete-1', 'lab')
}
const grant = (g: Geraet) => change(g, (h) => grantConsent(h, 'lab', now()))
const add = (g: Geraet, id: string) => change(g, (h) => ({ ...h, labs: [...h.labs, lab(id, now())] }))
const ok = async (g: Geraet, k = key) => expect((await g.syncHealth(k)).ok).toBe(true)
const labsOf = (g: Geraet) => g.athlete('athlete-1')!.health.labs.map((l) => l.id).sort()
const allowed = (g: Geraet) => hasConsent(g.athlete('athlete-1')!.health, 'lab')
const give = (g: Geraet) => g.k.nebenwege.shareCategory('athlete-1', 'lab', g.athlete('athlete-1')!.health, TRAINER)
async function reopen(g: Geraet) {
  const next = await g.neuGeladen()
  next.k.openTabFor(USER)
  await next.k.nebenwege.retractShares(() => next.data)
  return next
}
async function geraet(server: KernServer, store: StoredData) {
  const g = await Geraet.neu(server, store)
  g.k.openTabFor(USER)
  g.k.claimStore(USER)
  return g
}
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
/** Eine ältere App schreibt die Einwilligungen neu: sie kennt nur diese Felder. */
async function alteAppSchreibt(server: FakeServer) {
  for (const row of server.health) {
    const inhalt = (await decryptJson(key, String(row.payload))) as { e: string; d: { consents?: Record<string, unknown>[] } | null } | null
    if (!inhalt?.d?.consents) continue
    const consents = inhalt.d.consents.map(({ category, grantedAt, withdrawnAt, version }) => ({ category, grantedAt, withdrawnAt, version }))
    row.payload = (await encryptJson(key, { e: inhalt.e, d: { consents, trainingKcalPerDay: 500 } }))!
    server.stamp(row)
    return
  }
  throw new Error('keine Zeile mit Einwilligungen')
}

for (const wann of ['vor', 'nach'] as const) {
  test(`G1 C kennt den Widerruf nicht und willigte ${wann} ihm ein: Cs Eintrag ist nicht verloren und nicht ungefragt gesendet`, async () => {
    const { server, a } = await pair()
    const c = await geraet(server, blank())
    const willigtEin = () => { grant(c); add(c, 'von-c') }
    if (wann === 'vor') willigtEin()
    await pause()
    withdraw(a)
    await ok(a)
    await pause()
    if (wann === 'nach') willigtEin()
    await pause()
    await ok(c)
    expect.soft(liegtAufGeraet(c, 'von-c'), 'liegt noch auf C').toBe(true)
    expect(await aufServer(server, key, 'von-c'), 'ohne Rückfrage gesendet').toBe(false)
  })
}

test('G2 eine ältere App schreibt die Einwilligungen neu: was unter der widerrufenen Zusage entstand, lebt nicht wieder auf', async () => {
  const { server, a, b } = await pair()
  add(b, 'alt-2')
  await pause()
  withdraw(a)
  await pause()
  grant(a)
  add(a, 'neu')
  await ok(a)
  await alteAppSchreibt(server)
  for (const g of [b, a, b]) await ok(g)
  for (const g of [a, b]) expect(labsOf(g)).toEqual(['neu'])
  expect(await aufServer(server, key, 'alt-2')).toBe(false)
})

test('G3 As Zusage kommt durch eine ältere App zu C, C widerruft: das trifft As Zusage und ihre Einträge', async () => {
  const { server, a } = await pair()
  withdraw(a)
  await pause()
  grant(a)
  add(a, 'neu')
  await ok(a)
  await alteAppSchreibt(server)
  const c = await geraet(server, blank())
  await ok(c)
  expect(labsOf(c), 'die Einträge kommen an').toEqual(['neu'])
  await pause()
  withdraw(c)
  for (const g of [c, a, c]) await ok(g)
  for (const g of [a, c]) {
    expect(allowed(g)).toBe(false)
    expect(labsOf(g)).toEqual([])
  }
})

test('G4 neue Phrase auf einem Gerät, das den Widerruf nicht kennt: Bs widerrufene Einträge kommen nicht ins Konto zurück', async () => {
  const { server, a, b } = await pair()
  withdraw(a)
  await ok(a)
  // Was `resetHealthKey` am Server tut: alle Zeilen weg. Danach gleicht ein leeres Gerät als erstes ab.
  server.health.splice(0)
  const neu = await geraet(server, blank())
  await ok(neu, key2)
  const spaet = await b.neuGeladen()
  spaet.k.openTabFor(USER)
  await ok(spaet, key2)
  expect(await aufServer(server, key2, 'alt-1')).toBe(false)
})

test('G5 nach Widerruf und neuer Zusage frischt eine ältere App die Freigabe mit altem Befund auf: sie geht', async () => {
  const { server, a, b } = await pair()
  withdraw(a)
  await a.k.nebenwege.retractShares(() => a.data)
  await pause()
  grant(a)
  add(a, 'neu')
  await ok(a)
  expect((await give(a)).ok).toBe(true)
  await ok(a)
  await pause()
  // `upsert` der älteren App: neuer Umschlag, neuer Inhalt, sonst nichts.
  server.stamp(Object.assign(server.shares[0], { envelope: 'umschlag-der-alten-app', payload: 'v1.alter-befund' }))
  await ok(b)
  await reopen(a)
  await reopen(b)
  expect(server.shares.map((s: Row) => s.envelope)).toEqual([])
})

test('G6 Widerruf auf einem Gerät ohne Phrase: die Freigabe von A geht trotzdem', async () => {
  const { server, a } = await pair()
  expect((await give(a)).ok).toBe(true)
  // D hat eine eigene, nie abgeglichene Zusage und kennt die von A nicht.
  const d = await geraet(server, start())
  withdraw(d)
  await d.k.nebenwege.retractShares(() => d.data)
  expect(server.shares.length).toBe(0)
})

for (const what of ['offline', 'lost'] as const) {
  test(`G7 die Freigabe wird vermerkt, das Schreiben scheitert (${what}): der zweite Versuch gilt auf jedem Gerät`, async () => {
    const { server, a, b } = await pair()
    withdraw(a)
    await a.k.nebenwege.retractShares(() => a.data)
    await pause()
    grant(a)
    add(a, 'neu')
    await ok(a)
    await pause()
    a.plan = (_n, method, url) => (method === 'POST' && url.includes('/health_shares') ? what : undefined)
    expect((await give(a)).ok).toBe(false)
    a.plan = null
    expect((await give(a)).ok).toBe(true)
    await ok(a)
    await ok(b)
    await reopen(b)
    await reopen(a)
    expect(server.shares.length).toBe(1)
  })
}

test('G8 B ändert ohne Netz einen Eintrag der widerrufenen Zusage: die Änderung holt ihn nicht zurück', async () => {
  const { server, a, b } = await pair()
  withdraw(a)
  await pause()
  grant(a)
  await ok(a)
  await pause()
  change(b, (h) => ({ ...h, labs: h.labs.map((l) => ({ ...l, value: 99, updatedAt: now() })) }))
  for (const g of [b, a, b]) await ok(g)
  for (const g of [a, b]) expect(labsOf(g)).toEqual([])
  expect(await aufServer(server, key, 'alt-1')).toBe(false)
})

test('G9 As Lauf bricht an irgendeiner Stelle ab, B gleicht dazwischen ab: der Eintrag unter der neuen Zusage geht nicht verloren', async () => {
  const verloren: number[] = []
  for (let n = 0; n < 12; n++) {
    const { a, b } = await pair()
    withdraw(a)
    await pause()
    grant(a)
    add(a, 'neu')
    a.n = 0
    a.plan = (i) => (i >= n ? 'offline' : undefined)
    await a.syncHealth(key).catch(() => null)
    a.plan = null
    await b.syncHealth(key).catch(() => null)
    for (const g of [a, b, a]) await ok(g)
    if (labsOf(a).join() !== 'neu' || labsOf(b).join() !== 'neu') verloren.push(n)
  }
  expect(verloren, 'Abbruchstellen mit Verlust').toEqual([])
})

/** C kannte den Widerruf nicht und hat unter seiner Zusage schon freigegeben: ob sie gilt, ist nicht feststellbar. */
async function unklar() {
  const { server, a } = await pair()
  withdraw(a)
  await ok(a)
  await pause()
  const c = await geraet(server, blank())
  grant(c)
  add(c, 'von-c')
  expect((await give(c)).ok).toBe(true)
  await ok(c)
  await c.k.nebenwege.retractShares(() => c.data)
  return { server, a, c }
}

test('G10 unklare Zusage mit laufender Freigabe: sie ist zurückgezogen, bis die Frage beantwortet ist', async () => {
  const { server, c } = await unklar()
  await reopen(c)
  expect(server.shares.length).toBe(0)
  expect((await give(c)).ok, 'keine neue Freigabe unter einer unklaren Zusage').toBe(false)
})

for (const gilt of [true, false]) {
  test(`G11 Antwort auf die Nachfrage: ${gilt ? 'ja, der Eintrag gilt und kommt auf jedes Gerät' : 'nein, der Eintrag geht und war nie auf dem Server'}`, async () => {
    const { server, a, c } = await unklar()
    const vorher = await aufServer(server, key, 'von-c')
    await antworte(c, 'athlete-1', 'lab', gilt)
    for (const g of [c, a, c]) await ok(g)
    expect(vorher, 'vor der Antwort gesendet').toBe(false)
    for (const g of [a, c]) {
      expect(allowed(g)).toBe(gilt)
      expect(labsOf(g)).toEqual(gilt ? ['von-c'] : [])
    }
    expect(await aufServer(server, key, 'von-c')).toBe(gilt)
    if (!gilt) expect(liegtAufGeraet(c, 'von-c'), 'auch nicht zurückgehalten').toBe(false)
  })
}
