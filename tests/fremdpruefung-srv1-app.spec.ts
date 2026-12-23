import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent, withdrawConsent } from '../src/domain/health'
import { deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import type { StoredAthlete, StoredLabEntry } from '../src/lib/store/localStore'
import { TRAINER, USER, type Row } from './syncServer'
import { Geraet, KernServer, person, storeOf } from './syncKern'

/**
 * Fremdprüfung SRV-1, App-Teil (`cloud/srv-1-app` b1f53bfb): 409 «retry» und der Hinweis «Die App hat diese Freigabe zurückgezogen».
 * Nachgebauter Server, erfundene Daten: keine Abnahme.
 */
const AT = '2026-12-01T08:00:00.000Z'
const NEU = '2026-12-02T08:00:00.000Z'
type Health = StoredAthlete['health']
const lab = (id: string, value = 48): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: AT, updatedAt: AT })
const start = () => { const p = person('athlete-1', 'Ada'); return storeOf({ ...p, health: { ...grantConsent(p.health, 'lab', AT), labs: [lab('l1'), lab('l2')], updatedAt: AT } }) }
let key: HealthKeys
test.beforeAll(async () => { key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))! })
const jetzt = () => new Date().toISOString()
const offen = (g: Geraet) => { g.k.openTabFor(g.user); g.k.claimStore(g.user); return g }
const aendern = (g: Geraet, fn: (h: Health) => Health) => {
  const vor = g.athlete('athlete-1')!.health
  g.edit('athlete-1', (a) => ({ health: changeHealth(a.health, fn, jetzt()) }))
  g.k.nebenwege.noteHealthChange('athlete-1', vor, g.athlete('athlete-1')!.health)
}
const weg = (g: Geraet, id: string) => aendern(g, (h) => ({ ...h, labs: h.labs.filter((l) => l.id !== id) }))
const sehen = (g: Geraet) => g.k.nebenwege.retractShares(() => g.data)
const alt = (): Row => ({ owner_id: USER, coach_id: TRAINER, athlete_id: 'athlete-1', category: 'lab', envelope: 'alt', payload: 'v1.x', updated_at: NEU })
const loescht = (method: string, url: string) => method === 'DELETE' && url.includes('/health_shares')

test('SA1 Widerruf, während der Lauf auf «besetzt» wartet: am Ende lebt am Server kein Eintrag', async () => {
  const server = new KernServer()
  const g = offen(await Geraet.neu(server, start()))
  await g.sync(); expect(await g.syncHealth(key)).toMatchObject({ ok: true })
  aendern(g, (h) => ({ ...h, labs: h.labs.map((l) => (l.id === 'l1' ? { ...l, value: 52, updatedAt: jetzt() } : l)) }))
  const request = server.request.bind(server)
  let mal = 0
  server.request = async (user, input, init) => {
    const url = typeof input === 'string' ? input : input.url
    if (url.includes('/health_entries') && init?.method === 'PATCH' && mal++ === 0) {
      setTimeout(() => aendern(g, (h) => withdrawConsent(h, 'lab', jetzt())), 20)
      return new Response(JSON.stringify({ code: 'PT409', message: 'x', details: 'health', hint: 'retry' }), { status: 409, headers: { 'content-type': 'application/json' } })
    }
    return request(user, input, init)
  }
  const bericht = await g.syncHealth(key)
  const lebend = () => server.health.filter((r) => !r.deleted_at).length
  console.log('SA1', mal, JSON.stringify(bericht), 'lebend', lebend(), 'von', server.health.length)
  expect(mal).toBeGreaterThan(1)
  if (!bericht.ok) await g.syncHealth(key)
  // Übrig bleibt höchstens die Zeile mit dem Widerruf selbst.
  expect(lebend()).toBeLessThanOrEqual(1)
})

/** Das Gerät will die Freigabe beenden und kommt nicht durch. */
async function ohneNetz() {
  const server = new KernServer()
  server.shares = [alt()]
  const g = offen(await Geraet.neu(server, start()))
  weg(g, 'l1')
  g.plan = (_, method, url) => (loescht(method, url) ? 'offline' : undefined)
  expect(await sehen(g)).toBe(false)
  g.plan = null
  expect(server.shares.length, 'Ausgangslage: läuft noch').toBe(1)
  return { server, g }
}

test('SA2 nie angekommen, dann zieht der Mensch sie an einem anderen Gerät zurück: die App behauptet nicht, sie sei es gewesen', async () => {
  const { server, g } = await ohneNetz()
  const b = offen(await Geraet.neu(server, start()))
  expect(await b.k.nebenwege.revokeShare('athlete-1', 'lab', TRAINER)).toBe(true)
  await sehen(g)
  expect(g.k.nebenwege.endedShares()).toEqual([])
})

test('SA3 nie angekommen, dann zieht der Mensch sie hier zurück, und nur die Antwort geht verloren: kein falscher Hinweis', async () => {
  const { server, g } = await ohneNetz()
  g.plan = (_, method, url) => (loescht(method, url) ? 'lost' : undefined)
  expect(await g.k.nebenwege.revokeShare('athlete-1', 'lab', TRAINER)).toBe(false)
  g.plan = null
  expect(server.shares).toEqual([])
  await sehen(g)
  expect(g.k.nebenwege.endedShares()).toEqual([])
})

test('SA4 zwischen Lesen und Beenden hat ein anderes Gerät neu freigegeben: sie läuft, also kein Hinweis, sie sei beendet', async () => {
  const server = new KernServer()
  server.shares = [alt()]
  const g = offen(await Geraet.neu(server, start()))
  weg(g, 'l1')
  const request = server.request.bind(server)
  server.request = async (user, input, init) => {
    if (loescht(init?.method ?? 'GET', String(typeof input === 'string' ? input : input.url)) && server.shares[0]?.updated_at === NEU) Object.assign(server.shares[0], { envelope: 'neu', updated_at: new Date(Date.now() + 60_000).toISOString() })
    return request(user, input, init)
  }
  await sehen(g)
  expect(server.shares.length, 'Ausgangslage: die neue läuft').toBe(1)
  expect(g.k.nebenwege.endedShares()).toEqual([])
})

test('SA5 Widerruf der Einwilligung nach dem abgebrochenen Entzug: beendet, ohne Hinweis', async () => {
  const { server, g } = await ohneNetz()
  aendern(g, (h) => withdrawConsent(h, 'lab', jetzt()))
  expect(await sehen(g)).toBe(true)
  expect(server.shares).toEqual([])
  expect(g.k.nebenwege.endedShares()).toEqual([])
})

test('SA6 Widerruf nach dem abgebrochenen Entzug, und auch dabei fehlt die Antwort: kein Hinweis', async () => {
  const { server, g } = await ohneNetz()
  aendern(g, (h) => withdrawConsent(h, 'lab', jetzt()))
  g.plan = (_, method, url) => (loescht(method, url) ? 'lost' : undefined)
  await sehen(g)
  g.plan = null
  const n = await g.neuGeladen(); n.k.openTabFor(USER)
  await sehen(n)
  expect(server.shares).toEqual([])
  expect(n.k.nebenwege.endedShares()).toEqual([])
})
