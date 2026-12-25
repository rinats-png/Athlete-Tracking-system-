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
    expect(b.anfragen.length, 'ein Durchgang: je Person ihr Dokument und ihre Zeilen').toBeLessThanOrEqual(2 * n + 10)
    a.edit('athlete-1', () => ({ results: [result('neu')] }))
    expect(await a.sync()).toMatchObject({ ok: true, reason: null, conflicts: [] })
    expect(a.anfragen.length, 'gelesen wird in Gruppen, geschrieben nur die eigene Person').toBeLessThanOrEqual(n / 10 + 10)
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
    expect(a.k.removalOpen()).toBeNull()
    expect(server.consent[0].cleared_withdrawal).toBe(server.consent[0].withdrawn_at)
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

test('ein Widerruf gilt erst als umgesetzt, wenn der Server jede Löschung bestätigt hat', async () => {
  const server = new KernServer()
  server.consentOf(USER, true)
  const a = await Geraet.neu(server, storeOf(...crowd(30)))
  await a.sync()
  server.consentOf(USER, false)
  // Mitten im Räumen scheitert ein Schreibvorgang; beim nächsten Mal das Festhalten.
  let n = 0
  a.plan = (_n, method) => (method === 'PATCH' && ++n === 12 ? 500 : undefined)
  expect(await a.sync()).toMatchObject({ ok: false, reason: 'unknown' })
  expect(pulse(server)).toBeGreaterThan(0)
  expect(a.k.removalOpen()).toBe('own')
  a.plan = (_n, method, url) => (method === 'PATCH' && url.includes('sensitive_consents') ? 500 : undefined)
  expect(await a.sync()).toMatchObject({ ok: false, reason: 'unknown' })
  expect(a.k.removalOpen()).toBe('own')
  a.plan = null
  expect((await a.sync()).ok).toBe(true)
  expect(pulse(server)).toBe(0)
  expect(a.k.removalOpen()).toBeNull()
})

test('auch der zweite Widerruf bleibt auf einem Gerät offen, das den ersten schon umgesetzt hat', async () => {
  const server = new KernServer()
  server.consentOf(USER, true)
  const a = await Geraet.neu(server, storeOf(...crowd(2)))
  await a.sync()
  server.consentOf(USER, false)
  await a.sync()
  expect(a.k.removalOpen()).toBeNull()
  // Auf einem anderen Gerät wieder eingewilligt, eingetragen und erneut widerrufen.
  server.consentOf(USER, true)
  const b = await Geraet.neu(server)
  await b.sync()
  b.edit(uuid(0), (x) => ({ profile: { ...x.profile, restingHr: 61 } }))
  expect((await b.sync()).ok).toBe(true)
  expect(pulse(server)).toBe(1)
  await new Promise((done) => setTimeout(done, 5))
  server.consentOf(USER, false)
  a.plan = (_n, method, url) => (method === 'PATCH' && url.includes('athlete_documents') ? 500 : undefined)
  expect(await a.sync()).toMatchObject({ ok: false, reason: 'unknown' })
  expect(a.k.removalOpen()).toBe('own')
  a.plan = null
  expect((await a.sync()).ok).toBe(true)
  expect(pulse(server)).toBe(0)
  expect(a.k.removalOpen()).toBeNull()
})

test('auch was der Lauf nicht anfassen darf, weil jemand entscheiden muss, verliert nach dem Widerruf seine Gesundheitsangaben', async () => {
  const server = new KernServer()
  server.consentOf(USER, true)
  const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich'), ...crowd(2)))
  await a.sync()
  const b = await Geraet.neu(server)
  await b.sync()
  // Hier gelöscht, dort danach geändert: eine Rückfrage, und das Dokument bleibt im Konto stehen.
  a.removeAthlete(uuid(0))
  b.edit(uuid(0), () => ({ notes: 'später geändert' }))
  await b.sync()
  server.consentOf(USER, false)
  expect((await a.sync()).conflicts).toEqual([uuid(0)])
  expect(pulse(server)).toBe(0)
  expect(a.k.removalOpen()).toBeNull()
  expect((server.documents.find((d) => d.athlete_id === uuid(0))!.document as StoredAthlete).notes).toBe('später geändert')
})
