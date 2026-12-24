import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent } from '../src/domain/health'
import { deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import type { StoredAthlete, StoredLabEntry } from '../src/lib/store/localStore'
import { AltGeraet, AUSGELIEFERT, vorhanden } from './altKern'
import { TRAINER, USER } from './syncServer'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { aufServer, inhalt, liegtAufGeraet } from './zusageHilfen'

/**
 * Fremdprüfung: Wechsel ins Team und zurück mit offenen Fragen zu Befunden (`parkHealthRun`).
 * Kopf und Hilfen aus alteAppAktualisiert.spec.ts. Synthetische Daten, nachgestellter Server.
 */
test.skip(!vorhanden(AUSGELIEFERT), 'die ältere Fassung fehlt in dieser Kopie der Versionsgeschichte')

type Health = StoredAthlete['health']
const now = (skew = 0) => new Date(Date.now() + skew).toISOString()
const pause = () => new Promise((r) => setTimeout(r, 5))
const lab = (id: string, at = now()): StoredLabEntry => ({ id, day: id === 'tags darauf' ? '2026-12-02' : '2026-12-01', marker: id === 'weg2' ? 'tsh' : 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: inhalt(id), createdAt: at, updatedAt: at })

const PHRASE = 'K7M2-9XQR-ABCD-EFGH-JKMN-NPQR'
const SALT = newSalt()
let key: HealthKeys
test.beforeAll(async () => { key = (await deriveKey(PHRASE, SALT))! })
test.beforeEach(() => { test.setTimeout(170_000) })

// --- Die alte App ---
const altOk = async (g: AltGeraet) => expect(await g.sync(key)).toMatchObject({ ok: true, reason: null })
const altGrant = (g: AltGeraet, skew = 0) => g.change((h) => g.k.grantConsent(h, 'lab', now(skew)), now(skew))
const altAdd = (g: AltGeraet, id: string, skew = 0) => g.change((h) => ({ ...h, labs: [...h.labs, lab(id, now(skew))] }), now(skew))
const altDrop = (g: AltGeraet, id: string, skew = 0) => g.change((h) => ({ ...h, labs: h.labs.filter((l) => l.id !== id) }), now(skew))
const altLabs = (g: AltGeraet) => g.health.labs.map((l) => l.id).sort()

// --- Diese hier ---
const ok = async (g: Geraet) => expect((await g.syncHealth(key)).ok).toBe(true)
const health = (g: Geraet, id = 'athlete-1') => g.athlete(id)!.health
const labs = (g: Geraet, id = 'athlete-1') => health(g, id).labs.map((l) => l.id).sort()
const change = (g: Geraet, fn: (h: Health) => Health, skew = 0) => g.edit('athlete-1', (a) => ({ health: changeHealth(a.health, fn, now(skew)) }))
const fehlt = (g: Geraet, id = 'athlete-1') => g.k.fehlende(id)
const neu = async (server: KernServer) => {
  const g = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada')))
  g.k.openTabFor(USER)
  g.k.claimStore(USER)
  return g
}

/** Ein altes Gerät mit zwei Befunden auf dem Server, von denen es den einen danach löscht und abgleicht. */
async function geloescht(skew = 0, auch: string[] = []) {
  const server = new KernServer()
  const alt = await AltGeraet.neu(server)
  altGrant(alt, skew)
  for (const id of ['weg', ...auch]) altAdd(alt, id, skew)
  altAdd(alt, 'bleibt', skew)
  await altOk(alt)
  await pause()
  for (const id of ['weg', ...auch]) altDrop(alt, id, skew)
  await altOk(alt)
  alt.changeAthlete((a) => ({ ...a, name: 'Ada' }))
  expect(altLabs(alt)).toEqual(['bleibt'])
  expect(await aufServer(server, key, 'weg'), 'Ausgangslage: der Server hat es noch').toBe(true)
  return { server, alt }
}
/** Zurückgehalten: nicht hier, nicht gelöscht, und danach gefragt. */
async function gehalten(server: KernServer, g: Geraet, ids: string[], da: string[]) {
  expect(labs(g)).toEqual(da)
  for (const id of ids) {
    expect(liegtAufGeraet(g, id), `${id} liegt nicht auf dem Gerät`).toBe(false)
    expect(await aufServer(server, key, id), `${id} ist nicht gelöscht`).toBe(true)
  }
  expect(fehlt(g)).toEqual(ids.map((id) => `lab:${id}`))
}


async function team(g: Geraet, server: KernServer, dort?: () => Promise<void>, eng = false) {
  // Der Weg, wie ihn die App geht: Ada liegt im Konto und kommt mit dem Abgleich wieder.
  expect((await g.sync()).ok).toBe(true)
  if (eng) g.speicher.max = [...Array(g.speicher.length).keys()].reduce((n, i) => { const k = g.speicher.key(i)!; return n + k.length + g.speicher.getItem(k)!.length }, 20)
  server.pools[USER] = TRAINER
  let weg = await g.sync()
  // Reicht der Platz nicht, darf der Wechsel scheitern, aber nichts vergessen.
  if (eng) { g.speicher.max = Infinity; if (!weg.poolSwitched) weg = await g.sync() }
  expect(weg.poolSwitched).toBe(true)
  g.speicher.max = Infinity
  await dort?.()
  server.pools[USER] = USER
  expect((await g.sync()).poolSwitched).toBe(true)
  for (let i = 0; i < 2 && !g.data.athletes.some((a) => a.name === 'Ada'); i++) await g.sync()
  expect(g.data.athletes.map((a) => a.name)).toEqual(['Ada'])
}
const zeig = (n: string, g: Geraet) => console.log(n, JSON.stringify({ labs: labs(g), fehlt: fehlt(g), stand: g.speicher.getItem('kydon.health.sync.v1')?.slice(0, 400), platz: g.speicher.getItem(`kydon.health.sync.v1:${USER}`)?.slice(0, 200) }))

for (const vorher of [false, true]) for (const dort of [false, true]) test(`TW1 dreimal hin und zurück, vorher ${vorher ? '' : 'nicht '}abgeglichen, im Team ${dort ? '' : 'kein '}Gesundheitsabgleich`, async () => {
  const { server, alt } = await geloescht()
  const g = await alt.aktualisiert()
  if (vorher) await ok(g)
  for (let i = 0; i < 3; i++) await team(g, server, dort ? () => ok(g) : undefined)
  await ok(g); zeig('TW1', g)
  await gehalten(server, g, ['weg'], ['bleibt'])
})

test('TW2 in der neuen App gelöscht, noch nicht gesendet, dann ins Team: kommt nicht still zurück', async () => {
  const server = new KernServer(), g = await neu(server)
  change(g, (h) => grantConsent(h, 'lab', now())); change(g, (h) => ({ ...h, labs: [lab('a'), lab('b')] }))
  await ok(g); await pause()
  change(g, (h) => ({ ...h, labs: h.labs.filter((l) => l.id !== 'a') }))
  await team(g, server); await ok(g); zeig('TW2', g)
  expect(labs(g)).toEqual(['b'])
})

for (const holen of [false, true]) test(`TW3 beantwortet (${holen ? 'wiederhaben' : 'endgültig löschen'}), ungesendet ins Team: die Antwort gilt oder es wird gefragt`, async () => {
  const { server, alt } = await geloescht(), g = await alt.aktualisiert()
  await ok(g); g.k.beantworteFehlende('athlete-1', holen)
  await team(g, server); await ok(g); zeig('TW3', g)
  if (holen) expect(labs(g)).toEqual(['bleibt', 'weg'])
  else expect(labs(g)).toEqual(['bleibt'])
  expect(liegtAufGeraet(g, 'weg')).toBe(holen)
})

test('TW4 während der Teamzeit löscht ein anderes Gerät den Befund: danach keine Frage ohne Gegenstand', async () => {
  const { server, alt } = await geloescht(), c = await neu(server); await ok(c)
  const g = await alt.aktualisiert(); await ok(g)
  await team(g, server, async () => { change(c, (h) => ({ ...h, labs: h.labs.filter((l) => l.id !== 'weg') })); await ok(c); expect(await aufServer(server, key, 'weg')).toBe(false) })
  await ok(g); zeig('TW4', g); expect([labs(g), fehlt(g)]).toEqual([['bleibt'], []])
})

test('TW5 Zeile fehlt auf dem Server (nach 90 Tagen geräumt), gefragt, dann Team: keine Frage ohne Gegenstand', async () => {
  const server = new KernServer(), g = await neu(server)
  change(g, (h) => grantConsent(h, 'lab', now())); change(g, (h) => ({ ...h, labs: [lab('a'), lab('b')] })); await ok(g)
  for (const r of [...server.health]) { const eine = { health: [r] } as unknown as KernServer; if (await aufServer(eine, key, 'a')) server.health.splice(server.health.indexOf(r), 1) }
  await ok(g); zeig('TW5 vor', g); expect(fehlt(g)).toEqual(['lab:a'])
  await team(g, server); await ok(g); await ok(g); zeig('TW5', g)
  expect([labs(g), fehlt(g)]).toEqual([['b'], []])
})

test('TW6 im Team heisst die Trainerin selbst athlete-1: Adas Befunde und Fragen erscheinen nicht bei ihr', async () => {
  const { server, alt } = await geloescht(), g = await alt.aktualisiert()
  server.pools[TRAINER] = TRAINER
  const t = await Geraet.neu(server, storeOf(person('athlete-1', 'Trainerin')), TRAINER)
  expect((await t.sync()).ok).toBe(true)
  await team(g, server, async () => {
    for (let i = 0; i < 2; i++) await g.sync()
    expect(g.data.athletes.map((a) => a.name)).toEqual(['Trainerin'])
    await ok(g); zeig('TW6 im Team', g)
    expect.soft(labs(g), 'Adas Befund bei der Trainerin').toEqual([]); expect.soft(fehlt(g), 'Frage bei der Trainerin').toEqual([])
    // Und umgekehrt: ein Befund, den Adas Konto bei der Trainerin einträgt.
    change(g, (h) => grantConsent(h, 'lab', now())); change(g, (h) => ({ ...h, labs: [...h.labs, lab('trainerin')] })); await ok(g)
    await g.sync(); expect(JSON.stringify([server.documents, server.series]), 'Adas Befund in den Bestand der Trainerin gesendet').not.toContain(inhalt('bleibt'))
  })
  await ok(g); zeig('TW6', g); expect.soft(labs(g), 'Befund der Trainerin bei Ada').toEqual(['bleibt'])
})

test('TW7 anderes Gerät erfasst während der Teamzeit neu: kommt ohne Frage', async () => {
  const { server, alt } = await geloescht(), c = await neu(server); await ok(c)
  const g = await alt.aktualisiert()
  await team(g, server, async () => { await pause(); change(c, (h) => ({ ...h, labs: [...h.labs, lab('neu')] })); await ok(c) })
  await ok(g); zeig('TW7', g); expect(labs(g)).toEqual(['bleibt', 'neu']); expect(fehlt(g)).toEqual(['lab:weg'])
})

test('TW8 Speicher voll beim Wechsel: vergessen wird nichts', async () => {
  const { server, alt } = await geloescht(), g = await alt.aktualisiert(); await ok(g)
  await team(g, server, undefined, true)
  await ok(g); zeig('TW8', g); await gehalten(server, g, ['weg'], ['bleibt'])
})
