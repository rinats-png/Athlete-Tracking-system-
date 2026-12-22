import { expect, test } from '@playwright/test'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { USER, filledStore, workout } from './syncServer'

/**
 * Viele Athleten: Kennungen stehen in der Adresse, und die hat eine Grenze.
 *
 * Am lokalen Stack gemessen (Echtprüfung 20c und 20d): 200 Kennungen gehen, bei
 * 250 antwortet der Dienst mit 414. Dann brach jeder Abgleich ab — auch die
 * eigene neue Messung ging nicht hinaus, und nach einem Widerruf blieb alles im
 * Konto. Der nachgebildete Server lehnt lange Adressen deshalb ebenso ab.
 */

test.beforeEach(() => test.setTimeout(240_000))

const LIMIT = 4000
const uuid = (i: number) => `${String(i).padStart(8, '0')}-0000-4000-8000-000000000000`
const result = (id: string): StoredAthlete['results'][number] => ({ ...filledStore().athletes[0].results[0], id, createdAt: '2026-12-20T10:00:00.000Z' })
const pulse = (server: KernServer) => server.documents.filter((d) => (d.document as StoredAthlete).profile?.restingHr != null).length

/** Viele Personen mit Ruhepuls und je einem Tag mit Schlafangabe. */
const crowd = (n: number, id: (i: number) => string = uuid) =>
  Array.from({ length: n }, (_, i) => {
    const p = person(id(i), `P${i}`, { workouts: [workout(`w-${i}`, `E${i}`)] })
    return { ...p, profile: { ...p.profile, restingHr: 50 } }
  })

for (const n of [250, 1050]) {
  test(`${n} Athleten auf einmal kommen auf ein schon abgeglichenes Gerät, und die eigene Messung geht hinaus`, async () => {
    const server = new KernServer()
    const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich')))
    expect((await a.sync()).ok).toBe(true)
    const b = await Geraet.neu(server, storeOf(...crowd(n)))
    expect((await b.sync()).ok).toBe(true)
    a.edit('athlete-1', () => ({ results: [result('neu')] }))
    expect(await a.sync()).toMatchObject({ ok: true, reason: null, conflicts: [] })
    expect(a.data.athletes).toHaveLength(n + 1)
    expect(a.data.athletes.flatMap((x) => x.workouts)).toHaveLength(n)
    expect((server.documents.find((d) => d.athlete_id === 'athlete-1')!.document as StoredAthlete).results.map((r) => r.id)).toEqual(['neu'])
    expect(server.longestUrl).toBeLessThan(LIMIT)
  })

  test(`Widerruf bei ${n} Athleten: danach steht kein Ruhepuls mehr im Konto`, async () => {
    const server = new KernServer()
    server.consentOf(USER, true)
    const a = await Geraet.neu(server, storeOf(...crowd(n)))
    expect((await a.sync()).ok).toBe(true)
    expect(pulse(server)).toBe(n)
    server.consentOf(USER, false)
    expect(await a.sync()).toMatchObject({ ok: true, reason: null })
    expect(pulse(server)).toBe(0)
    // Das Gerät behält sie.
    expect(a.data.athletes.filter((x) => x.profile.restingHr === 50)).toHaveLength(n)
    expect(server.longestUrl).toBeLessThan(LIMIT)
  })
}

test('lange Kennungen mit Schriftzeichen zählen so viel, wie sie in der Adresse brauchen', async () => {
  const server = new KernServer()
  const name = (i: number) => `選手-${'測定'.repeat(12)}-${i}`
  const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich')))
  await a.sync()
  const people = crowd(60, name)
  // Auch die Einträge: ohne Einwilligung wird jede Zeile vor dem Schreiben gelesen.
  people[0].diary = Array.from({ length: 80 }, (_, i) => ({ id: `tag-${name(i)}`, day: `2026-${String(1 + (i % 12)).padStart(2, '0')}-${String(1 + Math.floor(i / 12)).padStart(2, '0')}`, weightKg: 60, sleepHours: 7, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: '2026-12-20T10:00:00.000Z', updatedAt: '2026-12-20T10:00:00.000Z' }))
  const b = await Geraet.neu(server, storeOf(...people))
  expect((await b.sync()).ok).toBe(true)
  expect(await a.sync()).toMatchObject({ ok: true, reason: null })
  expect(a.data.athletes).toHaveLength(61)
  expect(a.athlete(name(0))!.diary).toHaveLength(80)
  expect(server.longestUrl).toBeLessThan(LIMIT)
})

test('scheitert eine Gruppe, gilt der ganze Lauf als gescheitert und nichts als gelöscht', async () => {
  const server = new KernServer()
  const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich', { results: [result('r1')] })))
  await a.sync()
  await (await Geraet.neu(server, storeOf(...crowd(250)))).sync()
  for (const failure of ['fehler', 'ohne Liste'] as const) {
    let n = 0
    const request = server.request.bind(server)
    server.request = (user, input, init) => {
      const url = typeof input === 'string' ? input : input.url
      // Die dritte Gruppe der Zeilen, und die dritte der Dokumente.
      if (url.includes('athlete_id=in.') && ++n % 3 === 0) return Promise.resolve(failure === 'fehler' ? new Response('<html></html>', { status: 414 }) : new Response('', { status: 200 }))
      return request(user, input, init)
    }
    const before = JSON.stringify(a.data)
    expect(await a.sync()).toMatchObject({ ok: false, reason: 'unknown', pulled: 0 })
    expect(JSON.stringify(a.data)).toBe(before)
    server.request = request
  }
  expect((await a.sync()).ok).toBe(true)
  expect(a.data.athletes).toHaveLength(251)
})
