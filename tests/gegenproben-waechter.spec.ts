import { expect, test } from '@playwright/test'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { USER, workout } from './syncServer'

/**
 * Feste Fälle zu den Gegenproben, die der Zufallslauf nicht bemerkte (A, D, I, J, K):
 * jeder wird rot, sobald genau dieser Fehler eingebaut ist. Welche Stelle gemeint ist
 * und wie es gemessen wurde: `docs/sync/GESUNDHEIT-FASSUNGEN.md`.
 */
const ID = 'athlete-1'
const DAY = '2026-12-05'
const NOW = `${DAY}T08:00:00.000Z`
const tag = (stress: number, note: string) => ({ id: 'd1', day: DAY, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress, soreness: null, steps: null, adherence: null, sessions: [], note, createdAt: NOW, updatedAt: NOW })
const trage = (g: Geraet, stress: number, note: string) => g.edit(ID, () => ({ diary: [tag(stress, note)] }) as never)
const titel = (g: Geraet, title: string) => g.edit(ID, (a) => ({ workouts: a.workouts.map((w) => ({ ...w, title })) }))
const titelHier = (g: Geraet) => g.athlete(ID)!.workouts.map((w) => w.title).sort()
const titelDort = (s: KernServer) => s.live('workout').map((r) => (r.payload as { title: string }).title).sort()

async function paar(store = storeOf(person(ID, 'Ada', { workouts: [workout('w1', 'Alt'), workout('w2', 'Zwei')] }))) {
  const server = new KernServer()
  server.consentOf(USER, true)
  const a = await Geraet.neu(server, store)
  const b = await Geraet.neu(server)
  for (const g of [a, b, a]) expect((await g.sync()).ok).toBe(true)
  return { server, a, b }
}

test('A: fehlt ein Eintrag hier ohne Löschmarke, bleibt er im Konto', async () => {
  const { server, a, b } = await paar()
  // Ein älterer Stand am selben Ort: niemand hat etwas gelöscht.
  const data = structuredClone(a.data)
  data.athletes[0].workouts = data.athletes[0].workouts.filter((w) => w.id !== 'w1')
  a.speicher.setItem('kydon.data.v1', JSON.stringify(data))
  for (const g of [a, b, a]) expect((await g.sync()).ok).toBe(true)
  expect(titelDort(server)).toEqual(['Alt', 'Zwei'])
  expect(titelHier(b)).toEqual(['Alt', 'Zwei'])
})

test('D: hier und dort geändert: die fremde Zeile ersetzt die eigene nicht still', async () => {
  const { server, a, b } = await paar()
  titel(a, 'von A')
  titel(b, 'von B')
  expect((await a.sync()).ok).toBe(true)
  expect((await b.sync()).ok, 'offene Frage: nicht «abgeglichen»').toBe(false)
  expect(b.conflicts.map((c) => c.id).sort()).toEqual(['w1', 'w2'])
  expect(titelHier(b)).toEqual(['von B', 'von B'])
  expect(titelDort(server)).toEqual(['von A', 'von A'])
})

test('I: ein unlesbares Dokument im Konto hält die Zeilen nicht auf', async () => {
  const { server, a } = await paar()
  const row = server.documents[0]
  server.stamp(Object.assign(row, { document: { ...(row.document as object), profile: { ...((row.document as { profile?: object }).profile), performanceLevel: '' } }, device_id: 'fremd' }))
  a.edit(ID, (x) => ({ workouts: [...x.workouts, workout('neu', 'Gerade eben')] }))
  expect((await a.sync()).ok).toBe(false)
  expect(titelDort(server)).toContain('Gerade eben')
})

for (const [was, lage] of [
  ['die Zeile steht noch dort', () => {}],
  ['die Zeile ist dort schon geräumt', (s: KernServer) => void (s.series = s.series.filter((r) => r.kind !== 'diary'))],
  ['die Zeile ist dort nicht mehr lesbar', (s: KernServer) => void s.stamp(Object.assign(s.series.find((r) => r.kind === 'diary')!, { payload: { id: 'd1', day: 'kein Tag' }, device_id: 'fremd' }))],
] as [string, (s: KernServer) => void][]) {
  for (const antwort of ['mine', 'theirs'] as const) {
    test(`J: Widerruf, während eine Frage offen ist, ${was}, Antwort «${antwort}»: keine gesundheitsnahe Angabe kommt ins Konto zurück`, async () => {
      const { server, a, b } = await paar(storeOf(person(ID, 'Ada', { diary: [tag(1, 'Alt')] } as never)))
      trage(a, 4, 'von A')
      trage(b, 5, 'von B')
      expect((await a.sync()).ok).toBe(true)
      await b.sync()
      expect(b.conflicts.length, 'es ist gefragt').toBeGreaterThan(0)
      lage(server)
      server.consentOf(USER, false)
      for (let i = 0; i < 3; i++) {
        // B zuerst: seine Frage hält noch die Fassung fest, wie sie vor dem Widerruf im Konto stand.
        for (const g of [b, a]) {
          await g.sync()
          expect(JSON.stringify(server.series), 'im Konto').not.toMatch(/"stress":[1-5]/)
          // Der eigene Wert (5) steht auf beiden Seiten der Frage, damit sie ihn nicht als Unterschied zeigt; er verlässt das Gerät nicht.
          expect(JSON.stringify(b.conflicts), 'aus dem Konto, in der offenen Frage').not.toMatch(/"stress":[1-4]/)
          expect(b.conflicts.flatMap((c) => c.fields), 'gefragt').not.toContain('stress')
        }
        if (i === 0) for (const c of b.conflicts) await b.decide(c, antwort)
      }
      expect(b.athlete(ID)!.diary[0].stress, 'auf dem eigenen Gerät bleibt der eigene Wert').toBe(5)
    })
  }
}

test('K: Person gelöscht, und im Konto steht ein Eintrag, den dieses Gerät nicht kennt: es wird gefragt', async () => {
  const { server, a, b } = await paar(storeOf(person(ID, 'Ada'), person('p2', 'Bea')))
  b.edit('p2', () => ({ workouts: [workout('neu', 'Gerade eben')] }))
  expect((await b.sync()).ok).toBe(true)
  a.removeAthlete('p2')
  await a.sync()
  expect(a.conflicts).toMatchObject([{ area: 'person', id: 'p2' }])
  expect(server.documents.find((d) => d.athlete_id === 'p2')!.deleted_at ?? null).toBeNull()
  expect(titelDort(server)).toEqual(['Gerade eben'])
})
