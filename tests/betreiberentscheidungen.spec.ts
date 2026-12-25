import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent, withdrawConsent } from '../src/domain/health'
import { decryptJson, deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import type { StoredAthlete, StoredLabEntry } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { TRAINER, USER, workout } from './syncServer'
import { aufServer, inhalt } from './zusageHilfen'

/**
 * Betreiberentscheidungen vom 24.12. (docs/entscheidungen.md): Die Antwort auf «wer bin ich im Team» lässt sich berichtigen,
 * und im Team löscht eine Person nur der Inhaber. Nachgestellter Server, erfundene Daten.
 */
const now = () => new Date().toISOString()
const pause = () => new Promise((r) => setTimeout(r, 5))
let key: HealthKeys
test.beforeAll(async () => { key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))! })
const lab = (id: string): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: inhalt(id), createdAt: now(), updatedAt: now() }) as StoredLabEntry
const tut = (g: Geraet, id: string, fn: (h: StoredAthlete['health']) => StoredAthlete['health']) => {
  const { health } = g.athlete(id)!
  g.edit(id, (a) => ({ health: changeHealth(a.health, fn, now()) }))
  g.k.nebenwege.noteHealthChange(id, health, g.athlete(id)!.health)
}
const lauf = async (g: Geraet) => { for (let i = 0; i < 3; i++) await g.sync(); await pause() }
const neu = async (server: KernServer, user: string, ...leute: StoredAthlete[]) => {
  const g = await Geraet.neu(server, leute.length ? storeOf(...leute) : null, user)
  g.k.openTabFor(user); g.k.claimStore(user)
  return g
}
const labs = (g: Geraet, id: string) => g.athlete(id)!.health.labs.map((l) => l.id)
const zeile = (s: KernServer, owner: string, id: string) => s.documents.find((d) => d.owner_id === owner && d.athlete_id === id)!
const GLEICH = '2026-10-05T09:00:00.000Z'

/** Eine ältere Fassung schrieb die Antwort als Kennung fest, und sie war falsch: Cem trägt im Team die von Ada. */
async function falsch() {
  const server = new KernServer()
  const g = await neu(server, USER, person('athlete-1', 'Ada', { createdAt: GLEICH, workouts: [workout('w-ada', 'Lauf')] }))
  tut(g, 'athlete-1', (h) => ({ ...grantConsent(h, 'lab', now()), labs: [lab('adas')] }))
  await lauf(g)
  expect((await g.syncHealth(key)).ok).toBe(true)
  server.pools[TRAINER] = TRAINER
  const t = await neu(server, TRAINER, person('athlete-1', 'Trainerin'), person('x1', 'Ada', { createdAt: GLEICH }), person('x2', 'Cem', { createdAt: GLEICH, workouts: [workout('w-cem', 'Sprint')] }))
  await lauf(t)
  zeile(server, TRAINER, 'x1').person_uid = null
  zeile(server, TRAINER, 'x2').person_uid = zeile(server, USER, 'athlete-1').person_uid
  server.pools[USER] = TRAINER
  const b = await neu(server, USER)
  await lauf(b)
  expect((await b.syncHealth(key)).ok).toBe(true)
  expect(labs(b, 'x2'), 'so falsch war es').toEqual(['adas'])
  return { server, b }
}

test('Zuordnung bestritten: der Gesundheitsabgleich ruht, auch nach einem Neustart, und nichts geht hinaus', async () => {
  const { server, b } = await falsch()
  const vorher = structuredClone(server.health)
  expect(await b.k.disputeSelf()).toBe(true)
  tut(b, 'x2', (h) => ({ ...h, labs: [...h.labs, lab('spaeter')] }))
  await lauf(b)
  expect(await b.syncHealth(key)).toMatchObject({ ok: false, reason: 'self_unknown' })
  const c = await b.neuGeladen()
  expect(c.k.nebenwege.selfUnknown()).toBe(true)
  expect(await c.syncHealth(key)).toMatchObject({ ok: false, reason: 'self_unknown' })
  expect(server.health).toEqual(vorher)
})

/** Die geprüfte Antwort des Betreibers. Wie sie auf das Gerät kommt, ist am Server noch offen; geprüft wird, was sie dort bewirkt. */
const geprueft = async (g: Geraet, id: string | null) => g.k.answerSelf((await g.k.getSupabase())!, USER, g.target, id)

test('Bestritten: selbst umhängen geht nicht, auch nicht mit «niemand davon»', async () => {
  const { server, b } = await falsch()
  const vorher = [structuredClone(server.health), JSON.stringify(b.data)]
  await b.k.disputeSelf()
  for (const id of ['x1', 'athlete-1', null]) expect(await b.binIch(id)).toBe(false)
  expect(b.k.nebenwege.selfUnknown()).toBe(true)
  expect([server.health, JSON.stringify(b.data)]).toEqual(vorher)
})

test('Berichtigt: die Angaben gehen zum richtigen Eintrag, beim anderen bleibt nichts, und keine Kennung ändert sich', async () => {
  const { server, b } = await falsch()
  const kennungen = server.documents.map((d) => d.person_uid)
  await b.k.disputeSelf()
  expect(await geprueft(b, 'x1')).toBe(true)
  expect(labs(b, 'x1')).toEqual(['adas'])
  expect(b.athlete('x2')!.health).toMatchObject({ consents: [], labs: [] })
  for (let i = 0; i < 2; i++) { await lauf(b); expect((await b.syncHealth(key)).ok).toBe(true) }
  expect(labs(b, 'x1')).toEqual(['adas'])
  expect(b.athlete('x2')!.health).toMatchObject({ consents: [], labs: [] })
  const beiCem = await Promise.all(server.health.filter((h) => h.athlete_id === 'x2').map((h) => decryptJson(key, h.payload as string)))
  // Seit der Zusammenführung nennt der Umschlag, wessen Angaben es sind (Schutz vor Verwechslung): Cems, nicht Adas.
  for (const d of beiCem) expect(d, 'von Ada steht dort nichts').toEqual({ e: 'meta', d: { consents: [], trainingKcalPerDay: null, who: { name: 'Cem', createdAt: expect.any(String), origins: expect.any(Array) } } })
  expect(JSON.stringify(beiCem)).not.toContain('Ada')
  expect(server.documents.map((d) => d.person_uid)).toEqual(kennungen)
  expect(b.athlete('x2')!.workouts.map((w) => w.title)).toEqual(['Sprint'])
  await pause()
  tut(b, 'x1', (h) => withdrawConsent(h, 'lab', now()))
  for (let i = 0; i < 2; i++) expect((await b.syncHealth(key)).ok).toBe(true)
  expect(await aufServer(server, key, 'adas'), 'der Widerruf trifft die eigenen Befunde').toBe(false)
})

test('Berichtigt mit «niemand davon»: auf dem Gerät liegt es als Sicherung, im Konto bleibt es, und die Kennung ordnet nicht wieder zu', async () => {
  const { server, b } = await falsch()
  await b.k.disputeSelf()
  expect(await geprueft(b, null)).toBe(true)
  for (let i = 0; i < 2; i++) { await lauf(b); expect((await b.syncHealth(key)).ok).toBe(true) }
  expect(b.data.athletes.flatMap((a) => a.health.labs)).toEqual([])
  expect(b.k.readUnsent()).toHaveLength(1)
  expect(await aufServer(server, key, 'adas')).toBe(true)
})

test('Doch richtig: dieselbe Antwort noch einmal, und alles läuft weiter wie vorher', async () => {
  const { b } = await falsch()
  await b.k.disputeSelf()
  expect(await b.binIch('x2')).toBe(true)
  expect((await b.syncHealth(key)).ok).toBe(true)
  expect(labs(b, 'x2')).toEqual(['adas'])
  expect(b.k.readUnsent()).toEqual([])
})

test('Antwort ohne Netz: nichts ist verschoben, die Frage bleibt offen', async () => {
  const { b } = await falsch()
  await b.k.disputeSelf()
  b.plan = (_n, _m, url) => (url.includes('athlete_documents') ? 500 : undefined)
  expect(await geprueft(b, 'x1')).toBe(false)
  b.plan = null
  expect(b.k.nebenwege.selfUnknown()).toBe(true)
  expect(labs(b, 'x2')).toEqual(['adas'])
})

test('Nach der Berichtigung hinaus und wieder mit: Ada und Cem werden nicht zusammengelegt', async () => {
  const { server, b } = await falsch()
  await b.k.disputeSelf()
  await geprueft(b, 'x1')
  await lauf(b)
  server.pools[USER] = USER
  await lauf(b)
  expect(b.athlete('athlete-1')?.name).toBe('Ada')
  server.pools[USER] = TRAINER
  b.speicher.setItem('kydon.team.carry', 'carry')
  await lauf(b)
  const cem = b.data.athletes.filter((a) => a.name === 'Cem')
  expect(cem).toHaveLength(1)
  expect(cem[0].workouts.map((w) => w.title)).toEqual(['Sprint'])
  expect(b.data.athletes.some((a) => a.name === 'Ada' && a.workouts.some((w) => w.title === 'Lauf'))).toBe(true)
})

test('Beantwortet ohne Kennung, dann steht dort jemand anderes: die Antwort gilt nicht weiter', async () => {
  const { server, b } = await falsch()
  await b.k.disputeSelf()
  await geprueft(b, 'x1')
  await lauf(b)
  b.act((d) => ({ ...d, athletes: d.athletes.map((a) => (a.id === 'x1' ? { ...person('x1', 'Dora', { createdAt: '2026-11-11T08:00:00.000Z' }) } : a)) }))
  const vorher = structuredClone(server.health)
  expect(await b.syncHealth(key)).toMatchObject({ ok: false })
  expect(server.health).toEqual(vorher)
})

test('Im Team löscht ein Mitglied niemanden, auch ohne Gesundheitsangaben: keine Anfrage, die Person bleibt und lässt sich zurückholen', async () => {
  const server = new KernServer()
  const a = await neu(server, TRAINER, person('athlete-1', 'Ada'), person('b1', 'Bea', { workouts: [workout('w-b', 'Beas Einheit')] }))
  await lauf(a)
  server.pools[USER] = TRAINER
  const t = await neu(server, USER)
  await lauf(t)
  const anfragen: string[] = []
  t.vor = async (method, url) => { if (method !== 'GET') anfragen.push(`${method} ${url}`) }
  t.removeAthlete('b1')
  expect(await t.sync()).toMatchObject({ ok: true, reason: null })
  expect(anfragen.filter((x) => x.includes('delete_person') || x.includes('athlete_documents'))).toEqual([])
  expect(zeile(server, TRAINER, 'b1').deleted_at).toBeFalsy()
  expect(t.k.waitingForOwner()).toEqual([{ id: 'b1', name: 'Bea' }])
  await t.k.takeBackDeletion('b1')
  await lauf(t)
  expect(t.athlete('b1')?.workouts).toHaveLength(1)
  // Der Inhaber löscht: damit ist sie auf allen Geräten weg.
  a.removeAthlete('b1')
  await lauf(a)
  await lauf(t)
  expect(zeile(server, TRAINER, 'b1').deleted_at).toBeTruthy()
  expect(t.athlete('b1')).toBeUndefined()
})
