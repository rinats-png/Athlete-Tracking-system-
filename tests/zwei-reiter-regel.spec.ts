import { expect, test } from '@playwright/test'
import { joinOlder } from '../src/lib/store/foreignStore'
import { emptyData } from '../src/lib/store/schema'
import type { StoredData } from '../src/lib/store/localStore'

/** Die Regel zu `zwei-reiter.spec.ts`, ohne Browser: hiesiger Stand und der eines Reiters mit älterer Fassung. */
type Lose = any
const T = (h: number) => `2026-05-01T${String(h).padStart(2, '0')}:00:00.000Z`
const JETZT = T(20)
const tag = (id: string, day: string, um: number, felder: Lose = {}): Lose => ({ id, day, createdAt: T(um), updatedAt: T(um), sessions: [], ...felder })
const paar = (): [Lose, Lose] => {
  const a = emptyData() as Lose
  a.athletes[0].name = 'Test'
  a.athletes[0].createdAt = T(1)
  return [structuredClone(a), structuredClone(a)]
}
const fuege = (mine: Lose, theirs: Lose) => joinOlder(mine as StoredData, theirs as StoredData, JETZT) as { data: Lose; other: Lose }
const marke = (area: string, id: string, um: number, n = 1, gone = true) => ({ area, id, at: T(um), n, gone })

test('gleicher Stand auf beiden Seiten: nichts ändert sich, keine Sicherung', () => {
  const [a, b] = paar()
  a.athletes[0].diary = [tag('d1', '2026-05-01', 2, { note: 'x' })]
  b.athletes[0].diary = structuredClone(a.athletes[0].diary)
  const { data, other } = fuege(a, b)
  expect(data).toEqual(a)
  expect(other).toBeNull()
})

test('Einträge beider Seiten bleiben; seiner älteren Fassung wird keine Sicherung angelegt', () => {
  const [a, b] = paar()
  a.athletes[0].diary = [tag('d1', '2026-05-01', 5, { note: 'neu' }), tag('d2', '2026-05-02', 5)]
  b.athletes[0].diary = [tag('d1', '2026-05-01', 2, { note: 'alt' }), tag('d3', '2026-05-03', 6)]
  const { data, other } = fuege(a, b)
  expect(data.athletes[0].diary.map((d: Lose) => d.id).sort()).toEqual(['d1', 'd2', 'd3'])
  expect(data.athletes[0].diary.find((d: Lose) => d.id === 'd1').note).toBe('neu')
  expect(other).toBeNull()
})

test('dort später geändert: hier bleibt die hiesige, die andere liegt in der Sicherung', () => {
  const [a, b] = paar()
  a.athletes[0].diary = [tag('d1', '2026-05-01', 3, { note: 'hier' })]
  b.athletes[0].diary = [tag('d1', '2026-05-01', 6, { note: 'dort' })]
  const { data, other } = fuege(a, b)
  expect(data.athletes[0].diary[0].note).toBe('hier')
  expect(other.athletes[0].diary[0].note).toBe('dort')
})

test('derselbe Tag mit verschiedenen Angaben: beide stehen im Tag, keine Sicherung', () => {
  const [a, b] = paar()
  a.athletes[0].diary = [tag('d1', '2026-05-01', 3, { sessions: [{ id: 's1', rpe: 5 }] })]
  b.athletes[0].diary = [tag('d9', '2026-05-01', 6, { sessions: [{ id: 's2', rpe: 7 }] })]
  const { data, other } = fuege(a, b)
  expect(data.athletes[0].diary).toHaveLength(1)
  expect(data.athletes[0].diary[0].sessions.map((s: Lose) => s.id).sort()).toEqual(['s1', 's2'])
  expect(other).toBeNull()
})

test('Löschungen gelten in beide Richtungen, ausser hier wurde danach noch geändert', () => {
  const [a, b] = paar()
  a.athletes[0].diary = [tag('weg-dort', '2026-05-01', 3), tag('danach', '2026-05-02', 9)]
  a.athletes[0].deletions = [marke('diary', 'weg-hier', 5)]
  b.athletes[0].diary = [tag('weg-hier', '2026-05-03', 2)]
  b.athletes[0].deletions = [marke('diary', 'weg-dort', 6), marke('diary', 'danach', 6)]
  const { data } = fuege(a, b)
  expect(data.athletes[0].diary.map((d: Lose) => d.id)).toEqual(['danach'])
  const marken = Object.fromEntries(data.athletes[0].deletions.map((m: Lose) => [m.id, m.gone]))
  expect(marken).toEqual({ 'weg-hier': true, 'weg-dort': true, danach: false })
})

test('eine Person nur hier bleibt, eine nur dort kommt dazu, eine dort gelöschte geht', () => {
  const [a, b] = paar()
  const person = (id: string, name: string) => ({ ...structuredClone(a.athletes[0]), id, name, isSelf: false, diary: [tag(`t-${id}`, '2026-05-01', 2)] })
  a.athletes.push(person('nur-hier', 'A'), person('dort-weg', 'B'))
  b.athletes.push(person('nur-dort', 'C'))
  b.deletions = [marke('person', 'dort-weg', 6)]
  const { data } = fuege(a, b)
  expect(data.athletes.map((x: Lose) => x.id).slice(1).sort()).toEqual(['nur-dort', 'nur-hier'])
  expect(data.activeAthleteId).toBe(a.activeAthleteId)
})

test('das Profil: eine Angabe nur dort kommt dazu, bei zwei verschiedenen bleibt die hiesige und die andere ist gesichert', () => {
  const [a, b] = paar()
  a.athletes[0].profile.firstName = 'Hier'
  b.athletes[0].profile.firstName = 'Dort'
  b.athletes[0].profile.constraints = 'nur dort'
  const { data, other } = fuege(a, b)
  expect(data.athletes[0].profile.firstName).toBe('Hier')
  expect(data.athletes[0].profile.constraints).toBe('nur dort')
  expect(other.athletes[0].profile.firstName).toBe('Dort')
})

for (const wo of ['hier', 'dort'] as const) {
  test(`${wo} widerrufen: der andere Stand bringt nichts zurück, auch nicht in die Sicherung`, () => {
    const [a, b] = paar()
    const mit = (x: Lose, widerrufen: boolean) => {
      x.athletes[0].health.consents = [{ category: 'symptoms', grantedAt: T(1), withdrawnAt: widerrufen ? T(7) : null, version: '1' }]
      x.athletes[0].health.symptoms = widerrufen ? [] : [{ id: 'g1', day: '2026-05-01', note: 'geheim', grant: T(1), createdAt: T(2), updatedAt: T(2) }]
    }
    mit(a, wo === 'hier')
    mit(b, wo === 'dort')
    const { data, other } = fuege(a, b)
    expect(JSON.stringify([data, other])).not.toContain('geheim')
  })
}
