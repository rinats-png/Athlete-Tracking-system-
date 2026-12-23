import { expect, test } from '@playwright/test'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { TRAINER, USER } from './syncServer'

/**
 * Im Team fehlt eine Gesundheitsangabe im Konto, und das Gerät der Trainerin hat seinen gemeinsamen Stand verloren.
 * Dann kann der Inhaber sie geräumt haben: Sie bleibt am Gerät und wird gefragt. Die Lagen, in denen sie still
 * zurückkam, stehen in `fremdpruefung-tagesregel-team` und `-alt`; hier, was nach der Antwort gilt.
 */
const DAY = '2026-12-05'
const AT = `${DAY}T08:00:00.000Z`
type Tag = StoredAthlete['diary'][number]
const tag = (x: Partial<Tag>) => ({ id: 'd1', day: DAY, weightKg: 80, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: AT, updatedAt: AT, ...x }) as Tag
const setz = (g: Geraet, x: Partial<Tag>) => g.edit('u-anna', (a) => ({ diary: a.diary.map((e) => ({ ...e, ...x, updatedAt: new Date().toISOString() })) }))
const schlaf = (g: Geraet) => g.athlete('u-anna')!.diary[0]?.sleepHours ?? null
const konto = (s: KernServer) => JSON.stringify(s.series)

async function lage() {
  const server = new KernServer()
  server.pools = { [USER]: USER, [TRAINER]: USER }
  server.consentOf(USER, true)
  server.consentOf(TRAINER, true)
  const inhaber = await Geraet.neu(server, storeOf(person('u-anna', 'Anna', { diary: [tag({ sleepHours: 7.25 })] })))
  await inhaber.sync()
  const t = await Geraet.neu(server, null, TRAINER)
  await t.sync()
  await t.sync()
  server.consentOf(USER, false)
  for (let i = 0; i < 2; i++) await inhaber.sync()
  t.speicher.removeItem('kydon.sync.base.v1')
  const trainerin = await t.neuGeladen()
  await trainerin.sync()
  return { server, inhaber, trainerin }
}

test('gefragt wird genau danach, der Wert bleibt am Gerät, und es bleibt ruhig', async () => {
  const { server, trainerin } = await lage()
  for (let i = 0; i < 3; i++) await trainerin.sync()
  expect(trainerin.conflicts.map((c) => [c.area, c.fields])).toEqual([['diary', ['sleepHours']]])
  expect(schlaf(trainerin)).toBe(7.25)
  const geschrieben = server.writes.length
  setz(trainerin, { weightKg: 82 })
  await trainerin.sync()
  await trainerin.sync()
  expect(konto(server)).toContain('82')
  expect(konto(server)).not.toContain('7.25')
  expect(server.writes.length).toBe(geschrieben + 1)
})

test('Antwort «dort»: der Wert geht auch hier, und niemand fragt mehr', async () => {
  const { server, trainerin } = await lage()
  await trainerin.decide(trainerin.conflicts[0], 'theirs')
  for (let i = 0; i < 2; i++) await trainerin.sync()
  expect([schlaf(trainerin), trainerin.conflicts.length]).toEqual([null, 0])
  expect(konto(server)).not.toContain('7.25')
})

test('Antwort «hier»: erst dann steht er wieder im Konto', async () => {
  const { server, trainerin } = await lage()
  await trainerin.decide(trainerin.conflicts[0], 'mine')
  for (let i = 0; i < 2; i++) await trainerin.sync()
  expect([schlaf(trainerin), trainerin.conflicts.length]).toEqual([7.25, 0])
  expect(konto(server)).toContain('7.25')
  expect(konto(server), 'der leere Platzhalter gilt dort nie').not.toContain('"id":"~?')
})

test('Gegenprobe: was die Trainerin selbst neu einträgt, geht ohne Frage hinauf', async () => {
  const { server, trainerin } = await lage()
  await trainerin.decide(trainerin.conflicts[0], 'theirs')
  await trainerin.sync()
  setz(trainerin, { sleepHours: 6.5 })
  await trainerin.sync()
  expect(trainerin.conflicts).toEqual([])
  expect(konto(server)).toContain('6.5')
})
