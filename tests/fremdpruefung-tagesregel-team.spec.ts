import { expect, test } from '@playwright/test'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { TRAINER, USER } from './syncServer'

/**
 * Fremdprüfung Tagesregel (`cloud/p0-a2-einbau` 36aaefb6): Teambestand. Der Inhaber widerruft und räumt; danach darf SEIN Schlaf (7.25) nicht
 * von einem Gerät der Trainerin zurückkommen, wie auch immer dieses gerade dasteht. Nachgebauter Server mit Auslöser: keine Abnahme.
 */
const DAY = '2026-12-05'
const AT = `${DAY}T08:00:00.000Z`
type Tag = StoredAthlete['diary'][number]
const tag = (x: Partial<Tag>) => ({ id: 'd1', day: DAY, weightKg: 80, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: AT, updatedAt: AT, ...x }) as Tag
const BASIS = 'kydon.sync.base.v1'

async function team(zweites = false) {
  const server = new KernServer()
  server.pools = { [USER]: USER, [TRAINER]: USER }
  server.consentOf(USER, true); server.consentOf(TRAINER, true)
  const inhaber = await Geraet.neu(server, storeOf(person('u-anna', 'Anna', { diary: [tag({ sleepHours: 7.25 })] })))
  await inhaber.sync()
  const trainerin = await Geraet.neu(server, null, TRAINER)
  await trainerin.sync(); await trainerin.sync()
  const t2 = zweites ? await Geraet.neu(server, null, TRAINER) : null
  if (t2) { await t2.sync(); await t2.sync() }
  expect(trainerin.athlete('u-anna')!.diary[0].sleepHours).toBe(7.25)
  return { server, inhaber, trainerin, t2 }
}
const setz = (g: Geraet, x: Partial<Tag>) => g.edit('u-anna', (a) => ({ diary: a.diary.map((e) => ({ ...e, ...x, updatedAt: new Date().toISOString() })) }))
const konto = (s: KernServer) => JSON.stringify([s.series, s.documents])

const LAGEN: Record<string, (x: Awaited<ReturnType<typeof team>>) => Promise<Geraet | void>> = {
  'ruhig': async () => {},
  'hat das Gewicht ungesendet geändert': async ({ trainerin }) => setz(trainerin, { weightKg: 81 }),
  'hat das Gewicht gesendet, aber keine Antwort bekommen': async ({ trainerin }) => {
    setz(trainerin, { weightKg: 81 })
    trainerin.plan = (_n, _m, url) => (url.includes('push_series') ? 'lost' : undefined)
    await trainerin.sync(); trainerin.plan = null
  },
  'Seite beim Senden geschlossen': async ({ trainerin }) => {
    setz(trainerin, { weightKg: 81 })
    trainerin.plan = (_n, _m, url) => (url.includes('push_series') ? 'stopAfter' : undefined)
    void trainerin.sync(); await new Promise((r) => setTimeout(r, 60)); trainerin.seite.zu = true
    return trainerin.neuGeladen()
  },
  'gemeinsamer Stand verloren': async ({ trainerin }) => { trainerin.speicher.removeItem(BASIS); return trainerin.neuGeladen() },
  'jemand hat den Schlaf dazwischen am zweiten Gerät der Trainerin geändert und zurückgesetzt': async ({ t2 }) => {
    setz(t2!, { sleepHours: 6 }); await t2!.sync(); setz(t2!, { sleepHours: 7.25 }); await t2!.sync()
  },
  'ein anderes Gerät hatte den Tag inzwischen geändert, ungelesen': async ({ inhaber }) => { setz(inhaber, { stress: 3 }); await inhaber.sync() },
  'der Inhaber hatte den Schlaf inzwischen auf 7.25 bestätigt (neuer Eintrag), ungelesen': async ({ inhaber }) => { setz(inhaber, { sleepHours: 7 }); await inhaber.sync(); setz(inhaber, { sleepHours: 7.25 }); await inhaber.sync() },
  'hat den Tag ungesendet gelöscht': async ({ trainerin }) => trainerin.edit('u-anna', () => ({ diary: [] })),
  'Frage zum Schlaf offen': async ({ trainerin, inhaber }) => { setz(trainerin, { sleepHours: 6 }); setz(inhaber, { sleepHours: 7.26 }); await inhaber.sync(); await trainerin.sync() },
}
for (const [name, lage] of Object.entries(LAGEN)) for (const danach of ['nichts', 'ändert Gewicht'] as const)
  test(`Trainerin: ${name}; danach ${danach}`, async () => {
    const x = await team(name.includes('zweiten Gerät'))
    const t = (await lage(x)) ?? x.trainerin
    x.server.consentOf(USER, false)
    for (let i = 0; i < 2; i++) await x.inhaber.sync()
    expect(konto(x.server), 'Ausgangslage: geräumt').not.toMatch(/7\.2[56]\b/)
    await t.sync()
    if (danach === 'ändert Gewicht') { setz(t, { weightKg: 83 }); await t.sync() }
    for (let i = 0; i < 2; i++) { await t.sync(); if (x.t2) await x.t2.sync(); await x.inhaber.sync() }
    expect(konto(x.server)).not.toMatch(/7\.2[56]\b/)
  })
