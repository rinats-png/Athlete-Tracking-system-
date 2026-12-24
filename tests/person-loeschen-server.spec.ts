import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent } from '../src/domain/health'
import { deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import type { StoredLabEntry } from '../src/lib/store/localStore'
import { USER, workout } from './syncServer'
import { Geraet, KernServer, person, storeOf } from './syncKern'

/**
 * Eine Person löschen, und im letzten Augenblick trägt ein anderes Gerät etwas für sie ein: nach dem Nachsehen, vor dem
 * Löschen. Der Server prüft beides in einem Zug (`delete_person`), und niemand löscht, was er nicht kannte.
 * Nachgestellter Server, erfundene Daten.
 */
const now = () => new Date().toISOString()
let key: HealthKeys
test.beforeAll(async () => { key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))! })

const loescht = (method: string, url: string) => url.includes('/rpc/delete_person') || (method === 'PATCH' && url.includes('/athlete_documents'))

async function paar(mitFunktion = true) {
  const server = new KernServer()
  server.personRpc = mitFunktion
  const start = storeOf(person('athlete-1', 'Ada'))
  start.athletes.push(person('b1', 'Bea', { workouts: [workout('w-1', 'Lauf')] }))
  const a = await Geraet.neu(server, start)
  await a.sync()
  const b = await Geraet.neu(server)
  await b.sync()
  return { server, a, b }
}
const lebt = (server: KernServer) => server.documents.some((d) => d.owner_id === USER && d.athlete_id === 'b1' && !d.deleted_at)

const eintraege = {
  Einheit: async (b: Geraet) => {
    b.edit('b1', (x) => ({ workouts: [...x.workouts, workout('w-neu', 'Rad')] }))
    await b.sync()
  },
  Name: async (b: Geraet) => {
    b.edit('b1', () => ({ name: 'Beatrix' }))
    await b.sync()
  },
  Befund: async (b: Geraet) => {
    const lab = { id: 'l-neu', day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: now(), updatedAt: now() } as StoredLabEntry
    b.edit('b1', (x) => ({ health: changeHealth(x.health, (h) => ({ ...grantConsent(h, 'lab', now()), labs: [lab] }), now()) }))
    expect((await b.syncHealth(key)).ok).toBe(true)
  },
}

for (const [was, eintragen] of Object.entries(eintraege))
  test(`${was} kommt im letzten Augenblick dazu: gelöscht wird nicht, und das löschende Gerät fragt`, async () => {
    const { server, a, b } = await paar()
    a.removeAthlete('b1')
    let einmal = false
    a.vor = async (method, url) => {
      if (einmal || !loescht(method, url)) return
      einmal = true
      await eintragen(b)
    }
    await a.sync()
    await a.sync()
    expect(einmal).toBe(true)
    expect(lebt(server), 'Bea steht noch im Konto').toBe(true)
    expect(a.conflicts.filter((c) => c.athleteId === 'b1').length, 'das Gerät fragt').toBe(1)
    // Wer jetzt trotzdem löscht, hat es gewusst.
    await a.decide(a.conflicts[0], 'mine')
    await a.sync()
    expect(lebt(server)).toBe(false)
  })

for (const mit of [true, false])
  test(`ohne Zwischenfall geht die Löschung in einem Lauf durch (${mit ? 'mit' : 'ohne'} Funktion am Server)`, async () => {
    const { server, a, b } = await paar(mit)
    a.removeAthlete('b1')
    await a.sync()
    expect(lebt(server)).toBe(false)
    expect(server.live('workout').filter((r) => r.athlete_id === 'b1')).toEqual([])
    await b.sync()
    expect(b.athlete('b1')).toBeUndefined()
    expect([...a.conflicts, ...b.conflicts]).toEqual([])
  })

test('die Antwort geht verloren: der nächste Lauf hält die Löschung für erledigt und fragt nichts', async () => {
  const { server, a } = await paar()
  a.removeAthlete('b1')
  server.faults.push({ match: (_m, url) => url.includes('/rpc/delete_person'), status: 'lost' })
  await a.sync()
  await a.sync()
  expect(lebt(server)).toBe(false)
  expect(a.conflicts).toEqual([])
  expect(a.athlete('b1')).toBeUndefined()
})
