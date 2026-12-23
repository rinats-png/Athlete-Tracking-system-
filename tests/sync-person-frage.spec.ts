import { expect, test } from '@playwright/test'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { hashOf } from '../src/domain/syncRecords'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { filledStore, workout } from './syncServer'

/**
 * Eine Person wird anderswo gelöscht, während hier zu ihr noch eine Frage offen ist
 * (Fund S1a der Fremdprüfung, Startwert 920377). Die hiesige Fassung stand nie im
 * Konto, die löschende Seite hat sie nie gesehen: Sie darf nicht still mitgehen.
 * Gegen eine Nachbildung des Servers, mit erfundenen Angaben.
 */
const AT = '2026-12-05T08:00:00.000Z'
const TAG = '2026-12-05'
const koerper = (id: string, kg: number, fat: number | null = null) => ({ biometrics: [{ id, measuredOn: TAG, bodyWeightKg: kg, bodyFatPercent: fat, restingHr: null, createdAt: AT }] })
const tag = (id: string, kg: number): Partial<StoredAthlete> => ({ diary: [{ id, day: TAG, weightKg: kg, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: AT, updatedAt: AT }] })
const ergebnis = (score: number): Partial<StoredAthlete> => ({ results: [{ ...filledStore().athletes[0].results[0], id: 'r1', score }] })

const FAELLE: [string, () => Partial<StoredAthlete>, () => Partial<StoredAthlete>, vorher?: () => Partial<StoredAthlete>][] = [
  ['Körperwert', () => koerper('m1', 74.4), () => koerper('m2', 73.9)],
  ['Ergebnis', () => ergebnis(1111), () => ergebnis(2222), () => ergebnis(1000)],
  ['Notiz', () => ({ notes: 'von hier' }), () => ({ notes: 'von dort' })],
  ['Profil', () => ({ profile: { ...person('b2', 'Bea').profile, heightCm: 181 } }), () => ({ profile: { ...person('b2', 'Bea').profile, heightCm: 179 } })],
  ['Einheit', () => ({ workouts: [workout('w1', 'Hier')] }), () => ({ workouts: [workout('w1', 'Dort')] }), () => ({ workouts: [workout('w1', 'Vorher')] })],
]
/** Im Tagebuch stehen beide Werte im Konto (docs/sync/TAGESREGEL.md): Wer dort löscht, hat sie gesehen. */
const TAGEBUCH: (typeof FAELLE)[number] = ['Tagebuch', () => tag('t1', 74.4), () => tag('t2', 73.9)]

async function lage(hier: () => Partial<StoredAthlete>, dort: () => Partial<StoredAthlete>, vorher?: () => Partial<StoredAthlete>) {
  const server = new KernServer()
  const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada'), person('b2', 'Bea', vorher?.())))
  await a.sync()
  const b = await Geraet.neu(server)
  await b.sync()
  b.edit('b2', dort)
  await b.sync()
  a.edit('b2', hier)
  await a.sync()
  expect(a.conflicts.map((c) => c.athleteId), 'die Frage steht').toEqual(['b2'])
  return { server, a, b }
}
const weg = async (b: Geraet) => {
  // Alles gesehen, dann gelöscht: Die löschende Seite fragt nicht.
  await b.sync()
  b.removeAthlete('b2')
  expect((await b.sync()).conflicts).toEqual([])
}
const nurWesen = (a: StoredAthlete | undefined, teil: Partial<StoredAthlete>) => Object.keys(teil).map((k) => hashOf(a?.[k as keyof StoredAthlete]))

for (const [art, hier, dort, vorher] of FAELLE) {
  for (const antwort of ['mine', 'theirs'] as const) {
    test(`${art}: Frage offen, Person dort gelöscht: es wird gefragt, und «${antwort === 'mine' ? 'behalten' : 'löschen'}» gilt überall`, async () => {
      const { server, a, b } = await lage(hier, dort, vorher)
      await weg(b)
      const meins = nurWesen(a.athlete('b2'), hier())
      for (let i = 0; i < 2; i++) {
        await a.sync()
        expect(a.conflicts, `Lauf ${i + 1}`).toMatchObject([{ area: 'person', id: 'b2', mineGone: false }])
        expect(nurWesen(a.athlete('b2'), hier())).toEqual(meins)
      }
      expect(await a.decide(a.conflicts[0], antwort)).toBe(true)
      for (const d of [a, b, a]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
      for (const d of [a, b]) expect(d.athlete('b2') !== undefined).toBe(antwort === 'mine')
      if (antwort === 'mine') expect(nurWesen(b.athlete('b2'), hier())).toEqual(meins)
      expect(server.documents.find((r) => r.athlete_id === 'b2')!.deleted_at === null).toBe(antwort === 'mine')
    })
  }
}

for (const [art, hier, dort, vorher] of [...FAELLE, TAGEBUCH]) {
  test(`${art}: Frage mit «dort» beantwortet, danach Person dort gelöscht: sie geht ohne weitere Frage`, async () => {
    const { a, b } = await lage(hier, dort, vorher)
    await a.decide(a.conflicts[0], 'theirs')
    await a.sync()
    await weg(b)
    expect(await a.sync()).toMatchObject({ ok: true, conflicts: [] })
    expect(a.athlete('b2')).toBeUndefined()
  })
}

test('Tagebuch: Frage offen, die löschende Seite kennt beide Werte: die Person geht ohne weitere Frage', async () => {
  const { a, b } = await lage(TAGEBUCH[1], TAGEBUCH[2])
  await b.sync()
  expect(b.conflicts, 'dieselbe Frage steht auch dort').toMatchObject([{ area: 'diary', fields: ['weightKg'] }])
  await weg(b)
  expect(await a.sync()).toMatchObject({ ok: true, conflicts: [] })
  expect(a.athlete('b2')).toBeUndefined()
})

test('Tagebuch: Frage offen, die löschende Seite hat den hiesigen Wert nicht gesehen: dort wird gefragt, hier bleibt alles', async () => {
  const { a, b } = await lage(TAGEBUCH[1], TAGEBUCH[2])
  b.removeAthlete('b2')
  await b.sync()
  expect(b.conflicts).toMatchObject([{ area: 'person', id: 'b2', mineGone: true }])
  await a.sync()
  expect(a.athlete('b2')!.diary.map((e) => e.weightKg)).toEqual([74.4])
})

test('Körperwert: Frage offen, hier seither gelöscht, Person dort gelöscht: nichts steht nur hier, sie geht ohne Frage', async () => {
  const { a, b } = await lage(() => koerper('m1', 74.4), () => koerper('m2', 73.9))
  a.edit('b2', () => ({ biometrics: [] }))
  await weg(b)
  expect(await a.sync()).toMatchObject({ ok: true, conflicts: [] })
  expect(a.athlete('b2')).toBeUndefined()
})

/**
 * Der Spiegelfall: Hier steht die Frage, und hier wird gelöscht. Dort trägt inzwischen jemand genau an der strittigen
 * Stelle etwas Neues ein. Das hat hier niemand gesehen, also fragt das Löschen nach.
 */
const NEUER: Record<string, () => Partial<StoredAthlete>> = {
  Körperwert: () => koerper('m2', 72.2),
  Ergebnis: () => ergebnis(3333),
  Notiz: () => ({ notes: 'dort noch einmal geändert' }),
  Profil: () => ({ profile: { ...person('b2', 'Bea').profile, heightCm: 177 } }),
  Einheit: () => ({ workouts: [workout('w1', 'Dort noch einmal')] }),
  Tagebuch: () => tag('t2', 72.2),
}
for (const [art, hier, dort, vorher] of [...FAELLE, TAGEBUCH]) {
  for (const neu of [true, false]) {
    test(`${art}: Frage offen, Person hier gelöscht, dort ${neu ? 'an derselben Stelle neu eingetragen: es wird gefragt' : 'nichts Neues: sie geht ohne Frage'}`, async () => {
      const { server, a, b } = await lage(hier, dort, vorher)
      if (neu) {
        b.edit('b2', NEUER[art])
        await b.sync()
      }
      a.removeAthlete('b2')
      await a.sync()
      expect(a.conflicts).toMatchObject(neu ? [{ area: 'person', id: 'b2', mineGone: true }] : [])
      expect(server.documents.find((r) => r.athlete_id === 'b2')!.deleted_at === null).toBe(neu)
    })
  }
}
