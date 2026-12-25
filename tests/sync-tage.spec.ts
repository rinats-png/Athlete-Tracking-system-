import { expect, test } from '@playwright/test'
import { LISTS, isSensitiveKey, type DayLists } from '../src/domain/syncDay'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { USER } from './syncServer'

/**
 * Die Listen des Tagebuchs unterwegs: Sie reisen nur in ihrer Zeile, nie im Dokument, und Gesundheitsnahes darin nur mit
 * Einwilligung — auch abgelöste Einträge und das, was hier gerade umstritten ist.
 *
 * Ohne Browser, gegen eine NACHBILDUNG des Servers. Nur synthetische Daten.
 */
const AT = '2026-12-05T10:00:00.000Z'
type Tag = StoredAthlete['diary'][number]
const tag = (felder: Partial<Tag>): Tag => ({ id: 'd1', day: '2026-12-05', weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: AT, updatedAt: AT, ...felder })
const VOLL = tag({ weightKg: 80, sleepHours: 7.25, sleepQuality: 3, energy: 4, stress: 2, soreness: 1, sessions: [{ id: 's1', kind: 'other', durationMin: 30, rpe: 5, note: '', giScore: 3, energyFeel: 2 }] as never })
const NAH = ['sleepHours', 'sleepQuality', 'energy', 'stress', 'soreness', 'g:s1', 'f:s1']

/** Alles, was dieses Gerät je hinausgeschickt hat: die Körper der schreibenden Anfragen. */
function mitschreiben(g: Geraet, server: KernServer) {
  const raus: { url: string; body: string }[] = []
  const request = server.request.bind(server)
  server.request = async (user, input, init) => {
    if (init?.method && init.method !== 'GET' && g) raus.push({ url: String(input), body: String(init.body ?? '') })
    return request(user, input, init)
  }
  return raus
}
const listen = (server: KernServer) => server.series.filter((r) => r.kind === 'diary' && !r.deleted_at).map((r) => (r.payload as Record<string, DayLists>)[LISTS])

for (const einwilligung of [true, false])
  test(`${einwilligung ? 'mit' : 'ohne'} Einwilligung: die Listen stehen nie im Dokument${einwilligung ? ' und vollständig in der Zeile' : ', in der Zeile nichts Gesundheitsnahes, und hier bleibt alles'}`, async () => {
    const server = new KernServer()
    if (einwilligung) server.consentOf(USER, true)
    const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich', { diary: [VOLL] })))
    const raus = mitschreiben(a, server)
    expect(await a.sync()).toMatchObject({ ok: true })
    // Ändern und leeren: Danach stehen auch abgelöste Einträge in den Listen.
    a.edit('athlete-1', (x) => ({ diary: x.diary.map((e) => ({ ...e, weightKg: 81, sleepHours: 6.5, stress: null })), notes: 'neu' }))
    expect(await a.sync()).toMatchObject({ ok: true })
    for (const { url, body } of raus.filter((r) => r.url.includes('athlete_documents'))) expect(body, url).not.toMatch(/"tage"|"felder"|"live"/)
    expect(raus.some((r) => r.url.includes('athlete_documents'))).toBe(true)
    for (const row of server.documents) expect(row.document).not.toHaveProperty('tage')
    const [felder] = listen(server)
    expect(felder.weightKg.live.map((e) => e.v)).toEqual([81])
    expect(felder.weightKg.over).toHaveLength(1)
    expect(Object.keys(felder).filter(isSensitiveKey).sort()).toEqual(einwilligung ? [...NAH].sort() : [])
    if (!einwilligung) for (const { url, body } of raus) expect(body, url).not.toMatch(/7\.25|6\.5|sleepHours":\{|g:s1|f:s1/)
    expect(a.athlete('athlete-1')!.diary[0]).toMatchObject({ weightKg: 81, sleepHours: 6.5, stress: null, sessions: [{ giScore: 3, energyFeel: 2 }] })
    // Ohne Einwilligung kannte den Stress niemand: Geleert hinterlässt er hier keine Spur.
    expect(Object.keys(a.athlete('athlete-1')!.tage!['2026-12-05']).filter(isSensitiveKey).sort(), 'auf dem Gerät').toEqual(NAH.filter((key) => einwilligung || key !== 'stress').sort())
  })

test('erst ohne Einwilligung, dann mit: was hier wartete, kommt an; nach dem Widerruf geht es wieder, und hier bleibt es', async () => {
  const server = new KernServer()
  const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich', { diary: [VOLL] })))
  expect(await a.sync()).toMatchObject({ ok: true })
  server.consentOf(USER, true)
  for (let i = 0; i < 2; i++) expect(await a.sync()).toMatchObject({ ok: true, conflicts: [] })
  expect(Object.keys(listen(server)[0]).filter(isSensitiveKey).sort()).toEqual([...NAH].sort())
  server.consentOf(USER, false)
  for (let i = 0; i < 2; i++) expect(await a.sync()).toMatchObject({ ok: true, conflicts: [] })
  expect(listen(server).flatMap((l) => Object.keys(l).filter(isSensitiveKey))).toEqual([])
  expect(JSON.stringify([server.documents, server.series])).not.toMatch(/7\.25/)
  expect(a.athlete('athlete-1')!.diary[0]).toMatchObject({ sleepHours: 7.25, stress: 2, weightKg: 80, sessions: [{ giScore: 3, energyFeel: 2 }] })
})

test('ein Gerät ohne Einwilligung schreibt den Tag, in dessen Zeile Gesundheitsnahes steht: Es bleibt dort, und hier erscheint es nicht', async () => {
  const server = new KernServer()
  server.consentOf(USER, true)
  const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich', { diary: [VOLL] })))
  await a.sync()
  // Ein neuer Wortlaut: Die Einwilligung ruht, widerrufen ist nichts.
  const { version } = server.consent[0]
  server.consent[0].version = 'früherer Wortlaut'
  const b = await Geraet.neu(server)
  await b.sync()
  expect(b.athlete('athlete-1')!.diary[0]).toMatchObject({ weightKg: 80, sleepHours: null })
  b.edit('athlete-1', (x) => ({ diary: x.diary.map((e) => ({ ...e, weightKg: 82 })) }))
  await b.sync()
  expect(JSON.stringify(b.data)).not.toContain('7.25')
  const [felder] = listen(server)
  expect(felder.weightKg.live.map((e) => e.v)).toEqual([82])
  expect(felder.sleepHours.live.map((e) => e.v)).toEqual([7.25])
  server.consent[0].version = version
  for (const d of [a, b, a]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
  for (const d of [a, b]) expect(d.athlete('athlete-1')!.diary[0]).toMatchObject({ weightKg: 82, sleepHours: 7.25, sessions: [{ giScore: 3 }] })
})
