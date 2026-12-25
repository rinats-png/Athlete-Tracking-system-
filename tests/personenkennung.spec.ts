import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent, withdrawConsent } from '../src/domain/health'
import { deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import type { StoredAthlete, StoredLabEntry } from '../src/lib/store/localStore'
import { hatPostgres, startePostgres, type Postgres } from './lokalesPostgres'
import { TRAINER, USER, workout } from './syncServer'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { aufServer, inhalt } from './zusageHilfen'

/**
 * Die feste Personenkennung (`domain/birth.ts`, Migration `person_uid`): eindeutig, unveränderlich, geht mit ins Team.
 * Wo sie fehlt, ordnet nichts von selbst zu: Der Abgleich der Gesundheitsangaben ruht, bis jemand antwortet.
 * Nachgestellter Server, erfundene Daten; der Auslöser dazu in einem echten Postgres.
 */
const now = () => new Date().toISOString()
const pause = () => new Promise((r) => setTimeout(r, 5))
const lab = (id: string): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: inhalt(id), createdAt: now(), updatedAt: now() }) as StoredLabEntry
let key: HealthKeys
test.beforeAll(async () => { key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))! })
const tut = (g: Geraet, name: string, fn: (h: StoredAthlete['health']) => StoredAthlete['health']) => {
  const { id, health } = g.data.athletes.find((a) => a.name === name)!
  g.edit(id, (a) => ({ health: changeHealth(a.health, fn, now()) }))
  g.k.nebenwege.noteHealthChange(id, health, g.athlete(id)!.health)
}
const lauf = async (g: Geraet) => { for (let i = 0; i < 3; i++) await g.sync(); await pause() }
const neu = async (server: KernServer, user: string, ...leute: StoredAthlete[]) => {
  const g = await Geraet.neu(server, leute.length ? storeOf(...leute) : null, user)
  g.k.openTabFor(user); g.k.claimStore(user)
  return g
}
const zeile = (s: KernServer, owner: string, id: string) => s.documents.find((d) => d.owner_id === owner && d.athlete_id === id)
const GLEICH = '2026-10-05T09:00:00.000Z'
const ada = () => person('athlete-1', 'Ada', { createdAt: GLEICH, workouts: [workout('w-ada', 'Lauf')] })

test('Vergeben beim ersten Eintrag, auf jedem Gerät dieselbe, nie im Dokument', async () => {
  const server = new KernServer()
  const a = await neu(server, USER, ada(), person('b2', 'Bea'))
  await lauf(a)
  const b = await neu(server, USER)
  await lauf(b)
  const uids = ['athlete-1', 'b2'].map((id) => zeile(server, USER, id)!.person_uid)
  expect(new Set(uids).size).toBe(2)
  for (const g of [a, b]) expect(['athlete-1', 'b2'].map((id) => g.athlete(id)!.uid)).toEqual(uids)
  expect(JSON.stringify(server.documents.map((d) => d.document))).not.toContain(String(uids[0]))
})

test('Antwort verloren: Beim zweiten Versuch bleibt es dieselbe', async () => {
  const server = new KernServer()
  const g = await neu(server, USER, ada())
  g.plan = (_n, method, url) => (url.includes('athlete_documents') && method === 'POST' ? 'lost' : undefined) as never
  await g.sync()
  g.plan = null
  const uid = zeile(server, USER, 'athlete-1')?.person_uid
  await lauf(g)
  expect(uid).toBeTruthy()
  expect(zeile(server, USER, 'athlete-1')!.person_uid).toBe(uid)
  expect(g.athlete('athlete-1')!.uid).toBe(zeile(server, USER, 'athlete-1')!.person_uid)
})

test('Der Server kennt die Spalte nicht: Der Abgleich läuft trotzdem', async () => {
  const server = new KernServer()
  server.personUid = false
  const g = await neu(server, USER, ada())
  expect((await g.sync()).ok).toBe(true)
  expect(zeile(server, USER, 'athlete-1')).toBeTruthy()
  server.personUid = true
  await lauf(g)
  expect(g.conflicts).toEqual([])
})

/** Ada ist von früher im Team, ohne Kennung, neben Cem aus demselben Import: gleicher Anlagezeitpunkt. */
async function vonFrueher() {
  const server = new KernServer()
  const g = await neu(server, USER, ada())
  tut(g, 'Ada', (h) => ({ ...grantConsent(h, 'lab', now()), labs: [lab('adas')] }))
  await lauf(g)
  expect((await g.syncHealth(key)).ok).toBe(true)
  server.pools[TRAINER] = TRAINER
  const t = await neu(server, TRAINER, person('athlete-1', 'Trainerin'), person('x1', 'Ada', { createdAt: GLEICH }), person('x2', 'Cem', { createdAt: GLEICH }))
  await lauf(t)
  for (const d of server.documents) d.person_uid = null
  server.pools[USER] = TRAINER
  const b = await neu(server, USER)
  await lauf(b)
  return { server, b }
}

test('Von früher im Team: Nichts wird geraten, auch nicht aus Name und Zeitpunkt; nach der Antwort gilt der Widerruf', async () => {
  const { server, b } = await vonFrueher()
  const vorher = structuredClone(server.health)
  expect(await b.syncHealth(key)).toMatchObject({ ok: false, reason: 'self_unknown' })
  expect(server.health).toEqual(vorher)
  expect(b.data.athletes.flatMap((a) => a.health.labs)).toEqual([])
  expect(await b.binIch('x1')).toBe(true)
  // Eine Antwort schreibt keine Kennung: Sie liesse sich nicht zurücknehmen (Betreiberentscheidung 2 vom 24.12.).
  expect(zeile(server, TRAINER, 'x1')!.person_uid).toBeNull()
  expect(zeile(server, USER, 'athlete-1')!.person_uid).toBeNull()
  expect(zeile(server, TRAINER, 'x2')!.person_uid).toBeNull()
  await lauf(b)
  expect((await b.syncHealth(key)).ok).toBe(true)
  expect(b.athlete('x1')!.health.labs.map((l) => l.id)).toEqual(['adas'])
  expect(b.athlete('x2')!.health.labs).toEqual([])
  await pause()
  tut(b, 'Ada', (h) => withdrawConsent(h, 'lab', now()))
  for (let i = 0; i < 2; i++) expect((await b.syncHealth(key)).ok).toBe(true)
  expect(await aufServer(server, key, 'adas')).toBe(false)
  // Ein weiteres Gerät rät nicht: Es hält an und fragt selbst.
  const c = await neu(server, USER)
  await lauf(c)
  expect(await c.syncHealth(key)).toMatchObject({ ok: false, reason: 'self_unknown' })
  expect(await c.binIch('x1')).toBe(true)
  expect((await c.syncHealth(key)).ok).toBe(true)
  expect(c.k.nebenwege.selfUnknown()).toBe(false)
})

test('Eine Antwort, die der Kennung widerspricht oder nicht ankommt, ordnet nichts zu', async () => {
  const { server, b } = await vonFrueher()
  zeile(server, TRAINER, 'x2')!.person_uid = 'uid-von-cem'
  zeile(server, USER, 'athlete-1')!.person_uid = 'uid-von-ada'
  expect(await b.binIch('x2')).toBe(false)
  b.plan = (_n, _m, url) => (url.includes('athlete_documents') ? 500 : undefined)
  expect(await b.binIch('x1')).toBe(false)
  b.plan = null
  expect(zeile(server, TRAINER, 'x1')!.person_uid).toBeNull()
  expect(await b.syncHealth(key)).toMatchObject({ ok: false, reason: 'self_unknown' })
})

test('Zwei hier mit derselben Kennung: Beide kommen an, die zweite ohne', async () => {
  const server = new KernServer()
  const g = await neu(server, USER, ada())
  await lauf(g)
  g.act((d) => ({ ...d, athletes: [...d.athletes, { ...structuredClone(d.athletes[0]), id: 'p2', name: 'Bea' }] }))
  await lauf(g)
  expect(zeile(server, USER, 'p2')).toMatchObject({ person_uid: null, deleted_at: null })
  expect(g.athlete('p2')!.uid).toBeUndefined()
  expect(g.conflicts).toEqual([])
})

test('Zurückgeholt, aber dieselbe Person steht dort unter einer anderen Kennung: Es wird gefragt, die anderen gleichen weiter ab', async () => {
  const server = new KernServer()
  const g = await neu(server, USER, ada(), person('b2', 'Bea'), person('c3', 'Cem'))
  await lauf(g)
  const b = await neu(server, USER)
  await lauf(b)
  g.removeAthlete('b2')
  await lauf(g)
  zeile(server, USER, 'c3')!.person_uid = zeile(server, USER, 'b2')!.person_uid
  b.edit('b2', () => ({ workouts: [workout('w-neu', 'Rad')] }))
  await b.sync()
  for (const c of b.conflicts) await b.decide(c, 'mine')
  await b.sync()
  b.edit('athlete-1', () => ({ name: 'Ada M.' }))
  await b.sync()
  expect((zeile(server, USER, 'athlete-1')!.document as { name: string }).name).toBe('Ada M.')
  expect(b.athlete('b2')?.workouts.map((w) => w.id)).toEqual(['w-neu'])
  expect(b.conflicts.map((c) => [c.area, c.id])).toEqual([['person', 'b2']])
  expect(await b.decide(b.conflicts[0], 'mine')).not.toBe(false)
  await lauf(b)
  expect(b.conflicts).toEqual([])
  const bea = b.data.athletes.find((a) => a.name === 'Bea')!
  expect(zeile(server, USER, bea.id)).toMatchObject({ person_uid: null, deleted_at: null })
  expect(bea.workouts.map((w) => w.id)).toEqual(['w-neu'])
})

test('Ein Grabstein gehört einer anderen Person: Behalten legt die hiesige als eigene an', async () => {
  const server = new KernServer()
  const a = await neu(server, USER, ada(), person('b2', 'Bea'))
  await lauf(a)
  const uid = zeile(server, USER, 'athlete-1')!.person_uid
  a.removeAthlete('athlete-1')
  await lauf(a)
  const b = await neu(server, USER, person('athlete-1', 'Cem', { createdAt: GLEICH, workouts: [workout('w-cem', 'Rad')] }))
  await lauf(b)
  for (const c of b.conflicts) expect(await b.decide(c, 'mine')).not.toBe(false)
  await lauf(b)
  expect(zeile(server, USER, 'athlete-1')).toMatchObject({ person_uid: uid })
  expect(zeile(server, USER, 'athlete-1')!.deleted_at).not.toBeNull()
  const cem = b.data.athletes.find((x) => x.name === 'Cem')!
  expect(cem.id).not.toBe('athlete-1')
  expect(cem.uid).not.toBe(uid)
  expect(cem.workouts.map((w) => w.id)).toEqual(['w-cem'])
  expect(zeile(server, USER, cem.id)!.person_uid).toBe(cem.uid)
})

test.describe('Migration in echtem Postgres', () => {
  const U = '00000000-0000-4000-8000-00000000000a'
  let pg: Postgres
  test.skip(!hatPostgres, 'kein Postgres auf diesem Rechner')
  test.beforeAll(() => {
    if (!hatPostgres) return
    pg = startePostgres(['20260921120000_athlete_series.sql', '20261011100000_document_tombstones.sql', '20261013100000_sensitive_consents.sql', '20261222100000_sync_revisions.sql', '20261223240000_person_uid.sql', '20261223240000_person_uid.sql'])
    pg.sql(`insert into auth.users values ('${U}');`)
  })
  test.afterAll(() => pg?.ende())
  const als = (sql: string) => `select set_config('request.jwt.claim.sub', '${U}', false) \\g /dev/null\nset role authenticated;\n${sql}\nreset role;`
  const versuch = (sql: string) => { try { pg.sql(als(sql)); return '' } catch (e) { return String((e as { stderr?: unknown }).stderr ?? e) } }
  const steht = (id: string) => pg.sql(`select coalesce(person_uid, 'leer') from public.athlete_documents where owner_id = '${U}' and athlete_id = '${id}';`).trim().split('\n').at(-1)
  const dazu = (id: string, uid: string | null, version = 58) => versuch(`insert into public.athlete_documents (owner_id, athlete_id, document, schema_version, device_id${uid ? ', person_uid' : ''}) values ('${U}', '${id}', '{"id":"${id}"}', ${version}, 'g'${uid ? `, '${uid}'` : ''});`)
  const setz = (id: string, was: string) => versuch(`update public.athlete_documents set ${was} where owner_id = '${U}' and athlete_id = '${id}';`)

  test('eindeutig, unveränderlich, einmal nachtragbar; eine ältere App macht sie beim Neubelegen unbekannt', () => {
    expect(dazu('p1', 'uid-00001')).toBe('')
    expect(dazu('p2', 'uid-00001')).toContain('athlete_documents_person_uid_key')
    expect(dazu('p2', null, 42)).toBe('')
    expect(setz('p1', `person_uid = 'uid-00009'`)).toContain('unveränderlich')
    expect(setz('p1', `person_uid = null`)).toContain('unveränderlich')
    expect(setz('p2', `person_uid = 'uid-00002'`)).toBe('')
    expect(setz('p2', `person_uid = 'uid-00003'`)).toContain('unveränderlich')
    expect(setz('p1', `document = '{"id":"p1","name":"A"}', schema_version = 42`)).toBe('')
    expect(steht('p1')).toBe('uid-00001')
    expect(setz('p1', `deleted_at = now()`)).toBe('')
    expect(setz('p1', `deleted_at = null, schema_version = 58`)).toBe('')
    expect(steht('p1')).toBe('uid-00001')
    expect(setz('p1', `deleted_at = now()`)).toBe('')
    expect(setz('p1', `deleted_at = null, schema_version = 42`)).toBe('')
    expect(steht('p1')).toBe('leer')
  })
})

for (const ungesendet of [false, true])
  test(`Eine ältere App belegt den Grabstein im eigenen Konto neu, ein Gerät erfuhr nichts von der Löschung${ungesendet ? ' und hat noch Ungesendetes' : ''}: Die beiden werden nicht zusammengelegt`, async () => {
    const server = new KernServer()
    const a = await neu(server, USER, ada(), person('b2', 'Bea'))
    await lauf(a)
    const b = await neu(server, USER)
    await lauf(b)
    if (ungesendet) b.edit('athlete-1', (x) => ({ notes: 'nur hier', workouts: [...x.workouts, workout('w-offen', 'Nur auf B')] }))
    a.removeAthlete('athlete-1')
    await lauf(a)
    const row = zeile(server, USER, 'athlete-1')!
    // Was der Auslöser aus der Migration tut, wenn eine App unter Schema 58 den Grabstein überschreibt.
    server.stamp(Object.assign(row, { person_uid: null, schema_version: 57, document: JSON.parse(JSON.stringify(person('athlete-1', 'Cem', { createdAt: '2026-10-09T07:00:00.000Z' }))), deleted_at: null }))
    for (const g of [b, a, b]) await lauf(g)
    for (const g of [a, b]) {
      const cem = g.athlete('athlete-1')!
      expect([cem.name, cem.notes, cem.origins ?? [], cem.workouts.map((w) => w.id)]).toEqual(['Cem', '', [], []])
      expect(g.conflicts).toEqual([])
    }
    expect(JSON.stringify(zeile(server, USER, 'athlete-1')!.document)).not.toMatch(/Ada|nur hier/)
    expect(server.live('workout').map((r) => r.entry_id)).toEqual([])
    // Was nur auf B stand, liegt als Sicherung da und ist nicht verloren.
    const kopien = b.k.readUnsent(USER)
    expect(kopien.map((c) => c.deleted?.name)).toEqual(ungesendet ? ['Ada'] : [])
    // Ab hier ist es ein gewöhnlicher Eintrag.
    b.edit('athlete-1', () => ({ notes: 'von Cem' }))
    await lauf(b); await lauf(a)
    expect(a.athlete('athlete-1')!.notes).toBe('von Cem')
  })
