import { expect, test } from '@playwright/test'
import { Geraet, KernServer, person, storeOf, type Fehler } from './syncKern'

/**
 * Der Server weist diese Fassung ab (426): Lesen und Schreiben sind zu, nur Löschen bleibt frei (SRV-1, Abschnitt 2 und
 * 5, Nr. 10). Eine hier gelöschte Person muss dort trotzdem gehen, solange feststeht, dass dabei nichts verschwindet,
 * was hier niemand kennt.
 */
const zu = (health: boolean) => (_n: number, method: string, url: string): Fehler | undefined =>
  method !== 'PATCH' && method !== 'DELETE' && (/\/(athlete_documents|athlete_series|push_series)\b/.test(url) || (health && url.includes('/health_entries'))) ? 426 : undefined
const tag = (kg: number) => ({ id: `t-${kg}`, day: '2026-12-01', weightKg: kg, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: '2026-12-01T08:00:00.000Z', updatedAt: '2026-12-01T08:00:00.000Z' })

async function paar() {
  const server = new KernServer()
  const a = await Geraet.neu(server, storeOf(person('p1', 'Anna', { diary: [tag(60)] as never }), person('p2', 'Bert'), person('p3', 'Cleo')))
  await a.sync()
  const b = await Geraet.neu(server)
  for (const g of [b, a, b]) expect((await g.sync()).ok).toBe(true)
  return { server, a, b }
}
const steht = (server: KernServer, id: string) => !server.documents.find((d) => d.athlete_id === id)!.deleted_at

test('hier gelöschte Personen gehen auch dort, und die App sagt weiter, dass sie zu alt ist', async () => {
  const { server, a, b } = await paar()
  a.removeAthlete('p1')
  a.removeAthlete('p2')
  a.plan = zu(false)
  expect((await a.sync()).reason).toBe('update_required')
  expect([steht(server, 'p1'), steht(server, 'p2'), steht(server, 'p3')]).toEqual([false, false, true])
  expect(server.series.filter((r) => r.athlete_id === 'p1' && !r.deleted_at)).toEqual([])
  a.plan = null
  for (const g of [a, b, a]) expect((await g.sync()).ok).toBe(true)
  for (const g of [a, b]) expect(g.data.athletes.map((x) => x.id)).toEqual(['p3'])
})

test('auch gleich nach eigenen Einträgen, die erst dieser Lauf hinaufbrachte', async () => {
  const { server, a } = await paar()
  a.edit('p1', () => ({ diary: [tag(60), { ...tag(61), day: '2026-12-02' }] as never }))
  a.edit('p3', () => ({ name: 'Cleo B' }))
  expect((await a.sync()).ok).toBe(true)
  a.removeAthlete('p1')
  a.plan = zu(false)
  expect((await a.sync()).reason).toBe('update_required')
  expect(steht(server, 'p1')).toBe(false)
})

for (const was of ['Tag', 'Name'] as const)
  test(`ein anderes Gerät hat inzwischen etwas eingetragen (${was}): nichts geht ungefragt, nach dem Aktualisieren wird gefragt`, async () => {
    const { server, a, b } = await paar()
    if (was === 'Tag') b.edit('p1', (x) => ({ diary: [...x.diary, { ...tag(62), day: '2026-12-03' }] as never }))
    else b.edit('p1', () => ({ name: 'Anna Maria' }))
    expect((await b.sync()).ok).toBe(true)
    a.removeAthlete('p1')
    a.plan = zu(false)
    expect((await a.sync()).reason).toBe('update_required')
    expect(steht(server, 'p1')).toBe(true)
    a.plan = null
    await a.sync()
    expect(steht(server, 'p1')).toBe(true)
    expect(a.conflicts.map((c) => c.area)).toEqual(['person'])
  })

test('lässt sich die Gesundheitsschicht nicht lesen, bleibt die Löschung vorgemerkt', async () => {
  const { server, a } = await paar()
  a.removeAthlete('p1')
  a.plan = zu(true)
  expect((await a.sync()).reason).toBe('update_required')
  expect(steht(server, 'p1')).toBe(true)
  a.plan = null
  expect((await a.sync()).ok).toBe(true)
  expect(steht(server, 'p1')).toBe(false)
})
