import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent, withdrawConsent } from '../src/domain/health'
import { deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import type { StoredAthlete, StoredLabEntry } from '../src/lib/store/localStore'
import { TRAINER, USER, workout } from './syncServer'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { aufServer, inhalt } from './zusageHilfen'

/**
 * Fremdprüfung TW-d/TW-e an `cloud/p0-kontowechsel` 4746ae01: Erkannt wird die eigene Person allein am
 * Anlagezeitpunkt. Bleibt er wirklich gleich? Beim Zusammenführen gilt der frühere von beiden (`mergeAthlete`).
 * Nachgestellter Server, erfundene Daten.
 *   KYDON_NO_SERVER=1 npx playwright test tests/fremdpruefung-anlagezeit.spec.ts --project=phone
 */
const now = () => new Date().toISOString()
const pause = () => new Promise((r) => setTimeout(r, 5))
const lab = (id: string, at = now()): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: inhalt(id), createdAt: at, updatedAt: at })
let key: HealthKeys
test.beforeAll(async () => { key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))! })
const tut = (g: Geraet, a: StoredAthlete, fn: (h: StoredAthlete['health']) => StoredAthlete['health']) => {
  g.edit(a.id, (x) => ({ health: changeHealth(x.health, fn, now()) }))
  g.k.nebenwege.noteHealthChange(a.id, a.health, g.athlete(a.id)!.health)
}
const FRUEH = '2026-10-05T09:00:00.000Z', SPAET = '2026-12-01T10:00:00.000Z'
const neu = async (server: KernServer, a: StoredAthlete | null, user = USER) => {
  const g = await Geraet.neu(server, a ? storeOf(a) : null, user)
  g.k.openTabFor(user); g.k.claimStore(user)
  return g
}
const lauf = async (g: Geraet, n = 3) => { for (let i = 0; i < n; i++) await g.sync(); await pause() }
const ruf = (g: Geraet) => g.syncHealth(key)
/** Den Hinweis gibt es erst seit 4746ae01. */
const unklar = (g: Geraet) => (g.k.nebenwege as { selfUnknown?: () => boolean }).selfUnknown?.() ?? false
const zeig = (was: string, g: Geraet) => console.log(was, JSON.stringify(g.data.athletes.map((a) => [a.id, a.name, a.createdAt, a.health.labs.map((l) => l.id), a.workouts.map((w) => w.id)])), g.speicher.getItem('kydon.sync.v1')?.match(/"(self|born)":("[^"]*"|null)/g)?.join(' '), 'unklar:', unklar(g))

/** Handy und Rechner desselben Kontos, beide vor der ersten Anmeldung schon benutzt: zwei Anlagezeitpunkte, ein Mensch. */
async function lage(rechnerErst: boolean, frueher: 'handy' | 'rechner') {
  const server = new KernServer()
  const t = await neu(server, person('athlete-1', 'Trainerin', { createdAt: '2026-11-03T08:15:00.123Z' }), TRAINER)
  await lauf(t)
  const handy = await neu(server, person('athlete-1', 'Ada', { createdAt: frueher === 'handy' ? FRUEH : SPAET, workouts: [workout('w-h', 'Lauf')] }))
  tut(handy, handy.athlete('athlete-1')!, (h) => grantConsent(h, 'lab', now()))
  tut(handy, handy.athlete('athlete-1')!, (h) => ({ ...h, labs: [lab('adas')] }))
  await lauf(handy); expect((await ruf(handy)).ok).toBe(true)
  const rechner = await neu(server, person('athlete-1', 'Ada', { createdAt: frueher === 'handy' ? SPAET : FRUEH, workouts: [workout('w-r', 'Rad')] }))
  if (rechnerErst) { await lauf(rechner); expect((await ruf(rechner)).ok).toBe(true); expect(rechner.athlete('athlete-1')!.health.labs.length).toBe(1) }
  handy.speicher.setItem('kydon.team.carry', 'carry'); server.pools[USER] = TRAINER
  await lauf(handy); expect((await ruf(handy)).ok).toBe(true)
  zeig('Handy', handy)
  await lauf(rechner); await ruf(rechner); await lauf(rechner); const r = await ruf(rechner)
  zeig('Rechner', rechner)
  return { server, t, handy, rechner, r }
}

for (const rechnerErst of [true, false]) for (const frueher of ['handy', 'rechner'] as const)
  test(`AZ1 zwei Geräte mit eigenem Anfang, ${frueher} früher angelegt, Rechner ${rechnerErst ? 'vor' : 'nach'} dem Beitritt zum ersten Mal im Konto: Widerruf auf dem Rechner gilt, oder der Abgleich ruht und sagt es`, async () => {
    const { server, rechner, handy, r } = await lage(rechnerErst, frueher)
    if (unklar(rechner)) { expect(r.reason).toBe('self_unknown'); return }
    const ada = rechner.data.athletes.filter((a) => a.name === 'Ada')
    expect.soft(ada.map((a) => a.health.labs.map((l) => l.id)), 'ihre Befunde stehen bei ihr').toEqual([['adas']])
    if (!ada.length) return
    const da = ada[0]
    if (!da.health.consents.some((c) => !c.withdrawnAt)) tut(rechner, da, (h) => grantConsent(h, 'lab', now()))
    await pause()
    tut(rechner, rechner.athlete(da.id)!, (h) => withdrawConsent(h, 'lab', now()))
    for (const x of [rechner, handy, rechner]) { await lauf(x); await ruf(x) }
    expect(await aufServer(server, key, 'adas'), 'nach dem Widerruf noch auf dem Server').toBe(false)
  })

test('AZ2 Heimkehr und zweiter Beitritt, der Anlagezeitpunkt wurde zu Hause früher: Sie steht im Team nur einmal', async () => {
  const { server, handy } = await lage(true, 'rechner')
  server.pools[USER] = USER; await lauf(handy); await ruf(handy); zeig('zu Hause', handy)
  handy.speicher.setItem('kydon.team.carry', 'carry'); server.pools[USER] = TRAINER
  await lauf(handy); zeig('wieder im Team', handy)
  expect(handy.data.athletes.filter((a) => a.name === 'Ada').length).toBe(1)
})

for (const uid of ['Mitglied', 'Inhaberin'] as const)
  test(`AZ3 die Trainerin meldet ein zweites, früher begonnenes Gerät an: Eine noch nicht gesendete Einheit (${uid}) für ihre erste Person kommt an`, async () => {
    const server = new KernServer()
    const t = await neu(server, person('athlete-1', 'Trainerin', { createdAt: SPAET }), TRAINER)
    await lauf(t)
    server.pools[USER] = TRAINER
    const g = await neu(server, null, uid === 'Mitglied' ? USER : TRAINER)
    await lauf(g); expect(g.athlete('athlete-1')?.name).toBe('Trainerin')
    g.edit('athlete-1', (a) => ({ workouts: [...a.workouts, workout('w-neu', 'Neu')] }))
    const t2 = await neu(server, person('athlete-1', 'Trainerin', { createdAt: FRUEH, workouts: [workout('w-alt', 'Alt')] }), TRAINER)
    await lauf(t2); await lauf(g); zeig('nachher', g)
    console.log('Sicherungen', [...g.ablage.keys()].join(' '), g.conflicts.length)
    await lauf(t2)
    expect(t2.athlete('athlete-1')!.workouts.map((w) => w.id).sort()).toEqual(['w-alt', 'w-neu'])
  })

test('AZ4 der Rechner war nur einmal geöffnet, ohne Einträge, lange vor der Anmeldung: Ihre Befunde stehen dort bei ihr', async () => {
  const server = new KernServer()
  const t = await neu(server, person('athlete-1', 'Trainerin', { createdAt: '2026-11-03T08:15:00.123Z' }), TRAINER)
  await lauf(t)
  const handy = await neu(server, person('athlete-1', 'Ada', { createdAt: SPAET, workouts: [workout('w-h', 'Lauf')] }))
  tut(handy, handy.athlete('athlete-1')!, (h) => ({ ...grantConsent(h, 'lab', now()), labs: [lab('adas')] }))
  await lauf(handy); await ruf(handy)
  const rechner = await neu(server, null)
  rechner.speicher.setItem('kydon.data.v1', JSON.stringify({ ...rechner.data, athletes: [{ ...rechner.data.athletes[0], createdAt: FRUEH }] }))
  await lauf(rechner); await ruf(rechner); zeig('Rechner vorher', rechner)
  handy.speicher.setItem('kydon.team.carry', 'carry'); server.pools[USER] = TRAINER
  await lauf(handy); await ruf(handy); await lauf(rechner); await ruf(rechner); zeig('Rechner', rechner)
  expect(rechner.data.athletes.filter((a) => a.name === 'Ada').map((a) => a.health.labs.map((l) => l.id))).toEqual([['adas']])
})

/**
 * `learnBirths` (ccabc333) schreibt den Zeitpunkt der ersten Person des eigenen Kontos an die eigene Person im Team, auch wenn
 * beide keinen gemeinsam haben. Zu Hause kann dort inzwischen jemand anderes stehen: Ada gelöscht, Bea meldet ein Gerät an, auf dem sie ebenfalls `athlete-1` heisst.
 */
for (const wiederImTeam of ['nein', 'Bea zuerst', 'Rechner zuerst'] as const)
  test(`AZ5 zu Hause Ada gelöscht, Bea dazu, der Rechner war so lange ohne Netz im Team, Bea wird mitgenommen: ${wiederImTeam}. Ada bleibt Ada, Beas Befund steht nur bei Bea`, async () => {
    const MITTE = '2026-12-10T12:00:00.000Z'
    const server = new KernServer()
    const t = await neu(server, person('athlete-1', 'Trainerin', { createdAt: '2026-11-03T08:15:00.123Z' }), TRAINER)
    await lauf(t)
    const handy = await neu(server, person('athlete-1', 'Ada', { createdAt: SPAET, workouts: [workout('w-h', 'Lauf')] }))
    tut(handy, handy.athlete('athlete-1')!, (h) => ({ ...grantConsent(h, 'lab', now()), labs: [lab('adas')] }))
    await lauf(handy); await ruf(handy)
    const rechner = await neu(server, null); await lauf(rechner); await ruf(rechner)
    handy.speicher.setItem('kydon.team.carry', 'carry'); server.pools[USER] = TRAINER
    await lauf(handy); await ruf(handy); await lauf(rechner); await ruf(rechner); zeig('Rechner im Team', rechner)
    const ada = rechner.data.athletes.find((a) => a.name === 'Ada')!
    // Der Rechner hat ab hier kein Netz. Zu Hause geht Ada, und Bea kommt.
    server.pools[USER] = USER; await lauf(handy); await ruf(handy)
    // Die letzte Person lässt sich in der App nicht löschen: Cem steht schon da.
    handy.act((x) => ({ ...x, athletes: [...x.athletes, person('c3', 'Cem')] })); handy.removeAthlete('athlete-1'); await lauf(handy); await ruf(handy)
    // Ein drittes Gerät, schon vor der Anmeldung von Bea benutzt.
    const tablet = await neu(server, person('athlete-1', 'Bea', { createdAt: MITTE, workouts: [workout('w-b', 'Rad')] }))
    tut(tablet, tablet.athlete('athlete-1')!, (h) => ({ ...grantConsent(h, 'lab', now()), labs: [lab('beas')] }))
    await lauf(tablet)
    // «Hier bearbeitet, dort gelöscht»: Natürlich behält Bea, was sie eingetragen hat.
    console.log('Fragen bei Bea', JSON.stringify(tablet.conflicts.map((c) => [c.area, c.athleteId])))
    for (const c of tablet.conflicts) await tablet.decide(c, 'mine')
    await lauf(tablet); await ruf(tablet); await lauf(handy); await ruf(handy); zeig('zu Hause', tablet)
    expect(server.documents.filter((d) => d.owner_id === USER && !d.deleted_at).map((d) => (d.document as { name: string }).name).sort()).toEqual(['Bea', 'Cem'])
    console.log('eigenes Konto', JSON.stringify(server.documents.filter((d) => d.owner_id === USER).map((d) => [d.athlete_id, (d.document as { name?: string }).name, d.deleted_at])))
    if (wiederImTeam !== 'nein') handy.speicher.setItem('kydon.team.carry', 'carry')
    server.pools[USER] = TRAINER
    const reihe = wiederImTeam === 'nein' ? [rechner, rechner] : wiederImTeam === 'Bea zuerst' ? [handy, rechner, handy, rechner] : [rechner, handy, rechner, handy]
    for (const g of reihe) { await lauf(g); await ruf(g) }
    await lauf(t)
    for (const [was, g] of [['Rechner', rechner], ['Handy', handy], ['Trainerin', t]] as const) zeig(was, g)
    console.log('im Team', JSON.stringify(server.documents.filter((d) => d.owner_id === TRAINER).map((d) => { const x = d.document as unknown as { name: string; createdAt: string; origins?: string[] }; return [d.athlete_id, x.name, x.createdAt, x.origins, d.deleted_at] })))
    const zeiten = (g: Geraet, id: string) => { const a = g.athlete(id) as (StoredAthlete & { origins?: string[] }) | undefined; return a && [a.name, a.createdAt, a.origins ?? []] }
    expect.soft(zeiten(rechner, ada.id), 'Ada trägt nur ihren eigenen Zeitpunkt').toEqual(['Ada', SPAET, []])
    for (const g of wiederImTeam !== 'nein' ? [rechner, handy] : [rechner]) for (const a of g.data.athletes) if (a.name !== 'Bea') expect.soft(a.health.labs.map((l) => l.id), `bei ${a.name}`).not.toContain('beas')
    if (wiederImTeam !== 'nein') expect.soft(rechner.athlete(ada.id)?.workouts.map((w) => w.id), 'Adas Einheiten').toEqual(['w-h'])
    if (wiederImTeam !== 'nein') expect.soft(rechner.data.athletes.map((a) => a.name).sort(), 'alle stehen da').toEqual(['Ada', 'Bea', 'Cem', 'Trainerin'])
  })
