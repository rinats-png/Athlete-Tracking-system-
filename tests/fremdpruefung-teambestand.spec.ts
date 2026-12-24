import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent, withdrawConsent } from '../src/domain/health'
import { deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import { generateEnvelopeKeys } from '../src/lib/health/envelope'
import type { StoredAthlete, StoredLabEntry } from '../src/lib/store/localStore'
import { TRAINER, USER } from './syncServer'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { aufServer, inhalt } from './zusageHilfen'
import { AltGeraet, AUSGELIEFERT, vorhanden } from './altKern'

/**
 * Fremdprüfung TW-a an `cloud/p0-kontowechsel` 8b12445a: Nachbarlagen, vor allem
 * «den eigenen Bestand ins Team mitnehmen» (`kydon.team.carry`). Dort ist die erste
 * Person des Teams dieselbe wie im eigenen Bestand. Nachgestellter Server, erfundene Daten.
 */
const now = () => new Date().toISOString()
const pause = () => new Promise((r) => setTimeout(r, 5))
const lab = (id: string, at = now()): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: inhalt(id), createdAt: at, updatedAt: at })
let key: HealthKeys
test.beforeAll(async () => { key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))! })
const ok = async (g: Geraet) => expect((await g.syncHealth(key)).ok).toBe(true)
/** Wie die App: Was davon den Trainer betrifft, wird gleich vorgemerkt. */
const change = (g: Geraet, fn: (h: StoredAthlete['health']) => StoredAthlete['health']) => {
  const before = g.athlete('athlete-1')!.health
  g.edit('athlete-1', (a) => ({ health: changeHealth(a.health, fn, now()) }))
  g.k.nebenwege.noteHealthChange('athlete-1', before, g.athlete('athlete-1')!.health)
}
const labs = (g: Geraet) => g.athlete('athlete-1')!.health.labs.map((l) => l.id).sort()

/** Ada mit einem Befund auf dem Server; im Team heisst die Trainerin selbst athlete-1. */
async function imTeam(leute = [person('athlete-1', 'Trainerin')], vorher?: (server: KernServer, g: Geraet) => Promise<void>) {
  const server = new KernServer()
  const g = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada')))
  g.k.openTabFor(USER)
  g.k.claimStore(USER)
  change(g, (h) => grantConsent(h, 'lab', now()))
  change(g, (h) => ({ ...h, labs: [lab('adas')] }))
  await ok(g)
  expect((await g.sync()).ok).toBe(true)
  server.pools[TRAINER] = TRAINER
  const t = await Geraet.neu(server, storeOf(...leute), TRAINER)
  expect((await t.sync()).ok).toBe(true)
  const insTeam = async () => {
    server.pools[USER] = TRAINER
    for (let i = 0; i < 3; i++) await g.sync()
    expect(g.data.athletes.map((a) => a.name).sort()).toEqual(leute.map((a) => a.name).sort())
    await pause()
  }
  await vorher?.(server, g)
  await insTeam()
  const zurueck = async () => {
    server.pools[USER] = USER
    for (let i = 0; i < 3; i++) await g.sync()
    expect(g.data.athletes.map((a) => a.name)).toEqual(['Ada'])
    await ok(g)
  }
  return { server, g, t, insTeam, zurueck }
}


const zeilen = (server: KernServer) => server.health.filter((r) => !r.deleted_at).map((r) => String(r.athlete_id)).sort()

/** Der Befund ist an eine Trainerin freigegeben, bevor das Gerät ins Team geht. */
async function freigeben(server: KernServer, g: Geraet) {
  const { publicKeyB64 } = (await generateEnvelopeKeys())!
  const ask = server.request.bind(server)
  server.request = async (user, input, init) =>
    String(typeof input === 'string' ? input : input.url).includes('envelope_public_of') ? new Response(JSON.stringify(publicKeyB64), { headers: { 'content-type': 'application/json' } }) : ask(user, input, init)
  expect(await g.k.nebenwege.shareCategory('athlete-1', 'lab', g.athlete('athlete-1')!.health, TRAINER)).toEqual({ ok: true })
}

/** Ada nimmt ihren Bestand ins Team mit. `dort`: wer schon im Team ist. */
async function mitgenommen(dort = [person('b2', 'Bea')], vorher?: (server: KernServer, g: Geraet) => Promise<void>) {
  const server = new KernServer()
  const g = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada')))
  g.k.openTabFor(USER)
  g.k.claimStore(USER)
  change(g, (h) => grantConsent(h, 'lab', now()))
  change(g, (h) => ({ ...h, labs: [lab('adas'), lab('zwei')] }))
  await ok(g)
  expect((await g.sync()).ok).toBe(true)
  server.pools[TRAINER] = TRAINER
  const t = await Geraet.neu(server, storeOf(...dort), TRAINER)
  expect((await t.sync()).ok).toBe(true)
  await vorher?.(server, g)
  g.speicher.setItem('kydon.team.carry', 'carry')
  server.pools[USER] = TRAINER
  for (let i = 0; i < 3; i++) await g.sync()
  await pause()
  const ada = () => g.data.athletes.find((a) => a.name === 'Ada')!
  const tut = (fn: (h: StoredAthlete['health']) => StoredAthlete['health']) => {
    const id = ada().id, before = ada().health
    g.edit(id, (a) => ({ health: changeHealth(a.health, fn, now()) }))
    g.k.nebenwege.noteHealthChange(id, before, ada().health)
  }
  const zurueck = async () => {
    server.pools[USER] = USER
    for (let i = 0; i < 3; i++) await g.sync()
    for (let i = 0; i < 2; i++) await ok(g)
  }
  return { server, g, t, ada, tut, zurueck }
}
const zeig = (was: string, g: Geraet, server: KernServer) => console.log(was, JSON.stringify(g.data.athletes.map((a) => [a.id, a.name, a.health.labs.map((l) => l.id), a.health.consents.map((c) => [c.category, !!c.withdrawnAt])])), zeilen(server).join(' '))

for (const erste of [false, true]) {
  const dort = () => [...(erste ? [person('athlete-1', 'Trainerin')] : []), person('b2', 'Bea')]
  const wie = erste ? 'das Team hat selbst eine erste Person' : 'das Team hat keine'
  test(`NW1 mitgenommen, ${wie}: Adas Befunde sind im Team und nach der Rückkehr noch da`, async () => {
    const { server, g, ada, zurueck } = await mitgenommen(dort())
    await ok(g); await ok(g)
    zeig('NW1 im Team', g, server)
    expect.soft(ada().health.labs.map((l) => l.id).sort()).toEqual(['adas', 'zwei'])
    await zurueck(); zeig('NW1 zurück', g, server)
    expect(labs(g)).toEqual(['adas', 'zwei'])
  })
  test(`NW2 mitgenommen, ${wie}: im Team für sich selbst widerrufen, der Server hat danach nichts mehr davon`, async () => {
    const { server, g, tut, zurueck } = await mitgenommen(dort())
    await ok(g)
    tut((h) => withdrawConsent(h, 'lab', now()))
    await ok(g); await ok(g); zeig('NW2 im Team', g, server)
    expect.soft(await aufServer(server, key, 'adas'), 'nach dem Widerruf im Team').toBe(false)
    await zurueck(); zeig('NW2 zurück', g, server)
    expect.soft(await aufServer(server, key, 'adas'), 'nach der Rückkehr').toBe(false)
    expect(labs(g)).toEqual([])
  })
  test(`NW3 mitgenommen, ${wie}: im Team einen eigenen Befund gelöscht, er kommt nicht zurück`, async () => {
    const { server, g, tut, zurueck } = await mitgenommen(dort())
    await ok(g)
    tut((h) => ({ ...h, labs: h.labs.filter((l) => l.id !== 'adas') }))
    await ok(g); await ok(g); zeig('NW3 im Team', g, server)
    await zurueck(); zeig('NW3 zurück', g, server)
    expect(labs(g)).toEqual(['zwei'])
  })
}
test('NW4 vor dem Wechsel widerrufen, noch nicht gesendet: gilt nach der Rückkehr', async () => {
  const { server, g, zurueck } = await imTeam(undefined, async (_s, g) => { await pause(); change(g, (h) => withdrawConsent(h, 'lab', now())) })
  await ok(g); zeig('NW4 im Team', g, server)
  await zurueck(); await ok(g); zeig('NW4 zurück', g, server)
  expect(labs(g)).toEqual([])
  expect(await aufServer(server, key, 'adas')).toBe(false)
})
test('NW5 im Team für die dortige erste Person erfasst, danach im eigenen Bestand widerrufen: Ihres bleibt', async () => {
  const { server, g, insTeam, zurueck } = await imTeam()
  change(g, (h) => grantConsent(h, 'lab', now())); change(g, (h) => ({ ...h, labs: [lab('ihrer')] })); await ok(g)
  await zurueck()
  change(g, (h) => withdrawConsent(h, 'lab', now())); await ok(g)
  expect(await aufServer(server, key, 'adas')).toBe(false)
  await insTeam(); await ok(g); zeig('NW5', g, server)
  expect(labs(g)).toEqual(['ihrer'])
})
for (const tat of ['abgeglichen', 'eingewilligt und widerrufen'] as const)
  test(`NW6 ein Gerät mit der ausgelieferten Fassung hat im Team ${tat}: Adas Befunde überstehen den Umstieg`, async () => {
    test.skip(!vorhanden(AUSGELIEFERT), 'die ausgelieferte Fassung fehlt in dieser Kopie der Versionsgeschichte')
    const server = new KernServer()
    const alt = await AltGeraet.neu(server)
    alt.change((h) => alt.k.grantConsent(h, 'lab', now()), now())
    alt.change((h) => ({ ...h, labs: [lab('adas')] }), now())
    alt.changeAthlete((a) => ({ ...a, name: 'Ada' }))
    expect(await alt.sync(key)).toMatchObject({ ok: true })
    await pause()
    // Dasselbe Konto auf einem Gerät im Team: dort steht die Trainerin unter derselben Kennung, ohne Angaben.
    const imTeamAlt = await AltGeraet.neu(server)
    imTeamAlt.changeAthlete((a) => ({ ...a, name: 'Trainerin' }))
    imTeamAlt.speicher.setItem('kydon.health.sync.v1', alt.speicher.getItem('kydon.health.sync.v1')!)
    if (tat !== 'abgeglichen') { imTeamAlt.change((h) => alt.k.grantConsent(h, 'lab', now()), now()); await pause(); imTeamAlt.change((h) => alt.k.withdrawConsent(h, 'lab', now()), now()) }
    expect(await imTeamAlt.sync(key)).toMatchObject({ ok: true })
    await pause()
    const g = await alt.aktualisiert()
    for (let i = 0; i < 3; i++) await g.syncHealth(key)
    zeig(`NW6 ${tat}, umgestiegen`, g, server)
    expect.soft(labs(g), 'auf dem Gerät').toEqual(['adas'])
    expect.soft(await aufServer(server, key, 'adas'), 'auf dem Server').toBe(true)
    const n = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada')))
    n.k.openTabFor(USER); n.k.claimStore(USER)
    for (let i = 0; i < 2; i++) await n.syncHealth(key)
    zeig(`NW6 ${tat}, neues Gerät`, n, server)
  })

test('NW7 mitgenommen, eine Freigabe läuft: der Widerruf im Team beendet sie', async () => {
  const { server, g, tut, zurueck } = await mitgenommen(undefined, freigeben)
  expect(server.shares).toHaveLength(1)
  await ok(g)
  tut((h) => withdrawConsent(h, 'lab', now()))
  await g.k.nebenwege.retractShares(() => g.data)
  await ok(g)
  await g.k.nebenwege.retractShares(() => g.data)
  expect.soft(server.shares, 'im Team').toEqual([])
  await zurueck()
  await g.k.nebenwege.retractShares(() => g.data)
  expect(server.shares, 'nach der Rückkehr').toEqual([])
})
