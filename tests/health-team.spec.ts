import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent, withdrawConsent } from '../src/domain/health'
import { deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import { generateEnvelopeKeys } from '../src/lib/health/envelope'
import type { StoredAthlete, StoredLabEntry } from '../src/lib/store/localStore'
import { TRAINER, USER } from './syncServer'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { aufServer, inhalt } from './zusageHilfen'

/**
 * Die erste Person heisst in jedem Bestand «athlete-1». Im Bestand eines Teams ist
 * das jemand anderes als im eigenen: Gesundheitsangaben und Einwilligungen gehen
 * weder hinüber noch zurück. Nachgestellter Server, erfundene Daten.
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

test('der eigene Befund erscheint im Team nicht, und ein dort erfasster geht nicht ins eigene Profil', async () => {
  const { g, insTeam, zurueck } = await imTeam()
  await ok(g)
  expect(labs(g)).toEqual([])
  expect(g.athlete('athlete-1')!.health.consents).toEqual([])
  change(g, (h) => grantConsent(h, 'lab', now()))
  change(g, (h) => ({ ...h, labs: [lab('ihrer')] }))
  await ok(g)
  await zurueck()
  expect(labs(g)).toEqual(['adas'])
  // Er geht nicht verloren: Wer wieder ins Team kommt, hat ihn bei ihr.
  await insTeam()
  await ok(g)
  expect(labs(g)).toEqual(['ihrer'])
  await zurueck()
  expect(labs(g)).toEqual(['adas'])
})

test('ein Widerruf für die Trainerin gilt nicht für die eigenen Angaben, und ihre Einwilligung auch nicht', async () => {
  const { server, g, zurueck } = await imTeam()
  change(g, (h) => grantConsent(h, 'lab', now()))
  await pause()
  change(g, (h) => withdrawConsent(h, 'lab', now()))
  change(g, (h) => grantConsent(h, 'symptoms', now()))
  await ok(g)
  await zurueck()
  expect(labs(g)).toEqual(['adas'])
  expect(g.athlete('athlete-1')!.health.consents.map((c) => [c.category, c.withdrawnAt])).toEqual([['lab', null]])
  expect(await aufServer(server, key, 'adas')).toBe(true)
})

test('im Team wird die dortige erste Person gelöscht: die eigenen Angaben bleiben auf dem Server', async () => {
  const { server, g, t, zurueck } = await imTeam([person('athlete-1', 'Trainerin'), person('b2', 'Bea')])
  t.act((d) => ({ ...d, athletes: d.athletes.filter((a) => a.id !== 'athlete-1'), activeAthleteId: 'b2' }))
  t.k.markAthleteDeleted('athlete-1')
  await t.sync()
  for (let i = 0; i < 2; i++) await g.sync()
  expect(g.data.athletes.map((a) => a.name)).toEqual(['Bea'])
  await ok(g)
  expect(await aufServer(server, key, 'adas')).toBe(true)
  await zurueck()
  expect(labs(g)).toEqual(['adas'])
})

/** Der Befund ist an eine Trainerin freigegeben, bevor das Gerät ins Team geht. */
async function freigeben(server: KernServer, g: Geraet) {
  const { publicKeyB64 } = (await generateEnvelopeKeys())!
  const ask = server.request.bind(server)
  server.request = async (user, input, init) =>
    String(typeof input === 'string' ? input : input.url).includes('envelope_public_of') ? new Response(JSON.stringify(publicKeyB64), { headers: { 'content-type': 'application/json' } }) : ask(user, input, init)
  expect(await g.k.nebenwege.shareCategory('athlete-1', 'lab', g.athlete('athlete-1')!.health, TRAINER)).toEqual({ ok: true })
}

test('die eigene Freigabe läuft weiter, wenn im Team jemand für die Trainerin einwilligt und widerruft', async () => {
  const { server, g, zurueck } = await imTeam(undefined, freigeben)
  const row = structuredClone(server.shares[0])
  change(g, (h) => grantConsent(h, 'lab', now()))
  await pause()
  change(g, (h) => withdrawConsent(h, 'lab', now()))
  await ok(g)
  expect(await g.k.nebenwege.retractShares(() => g.data)).toBe(true)
  expect(server.shares).toEqual([row])
  await zurueck()
  await g.k.nebenwege.retractShares(() => g.data)
  expect(server.shares).toEqual([row])
})

test('vor dem Wechsel gelöscht, noch nicht gesendet: die Freigabe endet im Team, und der Eintrag bleibt nach der Rückkehr gelöscht', async () => {
  const { server, g, zurueck } = await imTeam(undefined, async (server, g) => {
    await freigeben(server, g)
    await pause()
    change(g, (h) => ({ ...h, labs: [] }))
  })
  expect(server.shares).toHaveLength(1)
  expect(await g.k.nebenwege.retractShares(() => g.data)).toBe(true)
  expect(server.shares).toEqual([])
  await ok(g)
  await zurueck()
  expect(labs(g)).toEqual([])
  expect(await aufServer(server, key, 'adas')).toBe(false)
  // Und bei Ada steht, warum sie endete.
  expect(g.k.nebenwege.endedShares()).toEqual([{ athleteId: 'athlete-1', category: 'lab', coachId: TRAINER, why: 'entry' }])
})

test('mitten im Team aktualisiert: der Merkstand der älteren Fassung gilt für niemanden mehr', async () => {
  const { server, g, zurueck } = await imTeam()
  // So liess ihn die Fassung davor stehen: Adas Zeilen unter der ersten Person des Teams, ohne Angabe des Bestands.
  const zeile = server.health.find((r) => r.athlete_id === 'athlete-1')!
  g.speicher.setItem('kydon.health.sync.v1', JSON.stringify({ athletes: { 'athlete-1': { meta: { consents: [], trainingKcalPerDay: null, at: zeile.updated_at }, rows: { fremd: { at: zeile.updated_at, mine: '?', held: 'lab:adas', day: '' } } } } }))
  expect(g.k.fehlende('athlete-1')).toEqual([])
  await ok(g)
  expect(labs(g)).toEqual([])
  await zurueck()
  expect(labs(g)).toEqual(['adas'])
  expect(g.k.fehlende('athlete-1')).toEqual([])
})
