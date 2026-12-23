import { expect, test } from '@playwright/test'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { hashOf } from '../src/domain/syncRecords'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { USER, filledStore, workout } from './syncServer'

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
  await b.sync()
  b.removeAthlete('b2')
  await b.sync()
  // Steht die Frage auch dort, wird dort nachgefragt; sonst hat die löschende Seite alles gesehen.
  for (const c of b.conflicts) await b.decide(c, 'mine')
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
 * Der Spiegelfall: Hier steht die Frage, und hier wird gelöscht (Startwert 8000717). Die dortige Fassung hat niemand
 * angenommen, und vielleicht trägt dort inzwischen jemand an derselben Stelle etwas Neues ein: Das Löschen fragt einmal nach.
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
    test(`${art}: Frage offen, Person hier gelöscht, dort ${neu ? 'an derselben Stelle neu eingetragen' : 'nichts Neues'}: es wird einmal gefragt, dann gilt die Antwort`, async () => {
      const { server, a, b } = await lage(hier, dort, vorher)
      if (neu) {
        b.edit('b2', NEUER[art])
        await b.sync()
      }
      a.removeAthlete('b2')
      for (let i = 0; i < 2; i++) {
        await a.sync()
        expect(a.conflicts, `Lauf ${i + 1}`).toMatchObject([{ area: 'person', id: 'b2', mineGone: true }])
        expect(server.documents.find((r) => r.athlete_id === 'b2')!.deleted_at).toBeNull()
      }
      await a.decide(a.conflicts[0], 'mine')
      for (const d of [a, b, a]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
      for (const d of [a, b]) expect(d.athlete('b2')).toBeUndefined()
    })
  }
}

/** Startwert 920960: Hier den ganzen Körperwert gelöscht, dort inzwischen ergänzt, hier neu eingetragen. */
for (const antwort of ['mine', 'theirs'] as const) {
  test(`Körperwert hier gelöscht, dort ergänzt, hier neu eingetragen: das Gelöschte kommt nicht ohne Frage zurück («${antwort === 'mine' ? 'hier' : 'dort'}»)`, async () => {
    const server = new KernServer()
    server.consentOf(USER, true)
    const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada', koerper('m1', 71.2, 4.13))))
    await a.sync()
    const b = await Geraet.neu(server)
    await b.sync()
    b.edit('athlete-1', (x) => ({ biometrics: x.biometrics.map((e) => ({ ...e, restingHr: 30 })) }))
    await b.sync()
    a.edit('athlete-1', () => ({ biometrics: [] }))
    await a.sync()
    expect(a.conflicts).toMatchObject([{ area: 'biometrics', mineGone: true }])
    a.edit('athlete-1', () => koerper('m3', 74.3))
    await a.sync()
    expect(a.athlete('athlete-1')!.biometrics).toMatchObject([{ bodyWeightKg: 74.3, bodyFatPercent: null, restingHr: null }])
    expect(a.conflicts).toMatchObject([{ area: 'biometrics', mineGone: false }])
    expect([...a.conflicts[0].fields].sort()).toEqual(['bodyFatPercent', 'bodyWeightKg', 'restingHr'])
    await a.decide(a.conflicts[0], antwort)
    for (const d of [a, b, a]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
    for (const d of [a, b]) expect(d.athlete('athlete-1')!.biometrics).toMatchObject([antwort === 'mine' ? { bodyWeightKg: 74.3, bodyFatPercent: null, restingHr: null } : { bodyWeightKg: 71.2, bodyFatPercent: 4.13, restingHr: 30 }])
  })
}

/** Startwerte 910626 und 911499: Während hier die Frage zur gelöschten Person steht, holt ein anderes Gerät sie zurück. */
test('Einheit dort gelöscht, dann die Person, dann von einem dritten Gerät zurückgeholt: hier steht danach, was im Konto steht', async () => {
  const server = new KernServer()
  const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada'), person('b2', 'Bea', { workouts: [workout('w1', 'Eins'), workout('w2', 'Zwei')] })))
  await a.sync()
  const b = await Geraet.neu(server)
  const c = await Geraet.neu(server)
  for (const d of [b, c]) await d.sync()
  c.edit('b2', (x) => ({ workouts: x.workouts.filter((w) => w.id !== 'w1') }))
  for (const d of [c, b]) await d.sync()
  a.edit('b2', () => ({ workouts: [workout('w1', 'Eins'), workout('w2', 'Zwei'), workout('w3', 'Von hier')] }))
  b.edit('b2', () => ({ notes: 'dort noch dazu' }))
  c.removeAthlete('b2')
  for (const d of [c, a, b]) await d.sync()
  for (const d of [a, b]) expect(d.conflicts).toMatchObject([{ area: 'person', id: 'b2', mineGone: false }])
  await b.decide(b.conflicts[0], 'mine')
  for (const d of [b, a, b, c]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
  for (const d of [a, b, c]) expect(d.athlete('b2')!.workouts.map((w) => w.id).sort()).toEqual(['w2', 'w3'])
  expect(server.series.filter((r) => r.athlete_id === 'b2' && !r.deleted_at).map((r) => r.entry_id).sort()).toEqual(['w2', 'w3'])
})
