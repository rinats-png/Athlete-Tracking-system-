import { expect, test } from '@playwright/test'
import { Geraet, KernServer, person, storeOf } from './syncKern'

/** Fremdprüfung: Nachbarlagen von L1d an `cloud/p0-a2-einbau` 7336d5547. Nachgebauter Server: keine Abnahme. */
async function lage(personen = 3) {
  const server = new KernServer()
  server.ohneB = true
  const a = await Geraet.neu(server, storeOf(...['Ich', 'Bea', 'Cem'].slice(0, personen).map((n, i) => person(i ? `p${i}` : 'athlete-1', n))))
  await a.sync()
  const b = await Geraet.neu(server)
  for (const g of [b, a, b]) await g.sync()
  return { server, a, b }
}
const leere = (s: KernServer) => { s.purgedThrough = Math.max(s.revision, s.purgedThrough); s.documents = []; s.series = []; s.health = [] }
const namen = (g: Geraet) => g.data.athletes.map((x) => x.name).filter(Boolean).sort()
const imKonto = (s: KernServer) => s.documents.filter((d) => !d.deleted_at).map((d) => String(d.athlete_id)).sort()

test('NM offene Fragen überstehen Neuladen, Stand bleibt; gemischte Antworten gelten je Person', async () => {
  const { server, b } = await lage()
  leere(server); b.lagAus(100)
  await b.sync()
  const g = await b.neuGeladen()
  for (let i = 0; i < 3; i++) await g.sync()
  expect(namen(g)).toEqual(['Bea', 'Cem', 'Ich'])
  expect(g.conflicts.map((c) => c.area)).toEqual(['person', 'person', 'person'])
  await g.decide(g.conflicts.find((c) => c.id === 'p1')!, 'theirs'); await g.sync()
  expect(namen(g)).toEqual(['Cem', 'Ich'])
  for (const id of ['athlete-1', 'p2']) { await g.decide(g.conflicts.find((c) => c.id === id)!, 'mine'); await g.sync() }
  for (let i = 0; i < 2; i++) await g.sync()
  expect([namen(g), imKonto(server), g.conflicts.length]).toEqual([['Cem', 'Ich'], ['athlete-1', 'p2'], 0])
})
test('NM während der Fragen gleicht das andere Gerät ab, auch nach 100 Tagen: niemand verliert etwas still', async () => {
  const { server, a, b } = await lage()
  leere(server); b.lagAus(100); a.lagAus(100)
  await b.sync(); await a.sync(); await b.sync(); await a.sync()
  expect([namen(a), namen(b)]).toEqual([['Bea', 'Cem', 'Ich'], ['Bea', 'Cem', 'Ich']])
  for (let i = 0; i < 12 && a.conflicts.length + b.conflicts.length; i++) for (const g of [a, b]) { if (g.conflicts[0]) await g.decide(g.conflicts[0], 'mine'); await g.sync() }
  for (const g of [a, b, a, b]) await g.sync()
  expect([namen(a), namen(b), imKonto(server).length, a.conflicts.length + b.conflicts.length]).toEqual([['Bea', 'Cem', 'Ich'], ['Bea', 'Cem', 'Ich'], 3, 0])
})
test('NM Gegenprobe: eine Person ordentlich gelöscht und geräumt, das Konto steht: nach 100 Tagen geht sie ohne Frage', async () => {
  const { server, a, b } = await lage()
  a.removeAthlete('p1'); await a.sync()
  server.documents = server.documents.filter((d) => !d.deleted_at); server.series = server.series.filter((r) => !r.deleted_at)
  server.purgedThrough = server.revision
  b.lagAus(100)
  await b.sync(); await b.sync()
  expect([namen(b), b.conflicts.length]).toEqual([['Cem', 'Ich'], 0])
})
test('NM nur eine Person, Konto leer, 100 Tage weg: gefragt, «dort» leert, «hier» stellt wieder her', async () => {
  for (const wahl of ['mine', 'theirs'] as const) {
    const { server, b } = await lage(1)
    leere(server); b.lagAus(100)
    await b.sync()
    expect([namen(b), b.conflicts.length]).toEqual([['Ich'], 1])
    await b.decide(b.conflicts[0], wahl); await b.sync(); await b.sync()
    expect([namen(b), b.conflicts.length]).toEqual([wahl === 'mine' ? ['Ich'] : [], 0])
  }
})
