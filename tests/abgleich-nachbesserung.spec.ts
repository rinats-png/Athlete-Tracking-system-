import { expect, test } from '@playwright/test'
import { byPerson, defaultSelection, planRestore } from '../src/domain/restore'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { TRAINER, USER, workout } from './syncServer'

/** Nachbesserungen zu docs/sprint/FREMDPRUEFUNG-ABGLEICH-ABSCHLUSS.md, was die Fälle dort nicht festhalten. Nachgestellter Server, erfundene Daten. */
const now = () => new Date().toISOString()
const pause = () => new Promise((r) => setTimeout(r, 4))
const lauf = async (g: Geraet, n = 3) => { let r; for (let i = 0; i < n; i++) r = await g.sync(); await pause(); return r! }
const neu = async (server: KernServer, user: string, ...leute: StoredAthlete[]) => {
  const g = await Geraet.neu(server, leute.length ? storeOf(...leute) : null, user)
  g.k.openTabFor(user); g.k.claimStore(user)
  return g
}
const titel = (g: Geraet, id = 'athlete-1') => (g.athlete(id)?.workouts ?? []).map((w) => w.title).sort()
async function alt(server: KernServer, kind: string, id: string, payload: object, day = '2026-12-01') {
  await pause()
  const r = await server.request(USER, 'https://x.supabase.co/rest/v1/athlete_series?on_conflict=owner_id,athlete_id,kind,entry_id', { method: 'POST', body: JSON.stringify([{ owner_id: USER, athlete_id: 'athlete-1', kind, entry_id: id, day, payload: { ...payload, updatedAt: now() }, device_id: 'alt', deleted_at: null }]) })
  expect(r.status).toBe(200)
}
const entscheidung = (x: object) => ({ id: 'e1', decidedOn: '2026-12-01', trigger: 'other', area: 'other', observation: '', decision: 'Umfang senken', rationale: '', expected: '', reviewOn: null, actual: '', status: 'open', metric: null, createdAt: now(), updatedAt: now(), reviewedAt: null, ...x })

for (const [eins, zwei] of [['theirs', 'mine'], ['mine', 'theirs'], ['both', 'theirs'], ['theirs', 'both']] as const)
  test(`Verschieden beantwortet («${eins}», «${zwei}»): Beide Fassungen bleiben, je einmal, auf jedem Gerät und im Konto`, async () => {
    const server = new KernServer()
    server.holdsStale = true
    const a = await neu(server, USER, person('athlete-1', 'Ada', { workouts: [workout('w1', 'Neu')] }))
    await lauf(a)
    const b = await neu(server, USER)
    await lauf(b)
    await alt(server, 'workout', 'w1', workout('w1', 'Alt'))
    for (const g of [a, b]) await g.sync()
    await a.decide(a.conflicts[0], eins); await b.decide(b.conflicts[0], zwei)
    for (const g of [a, b, a, b]) await lauf(g)
    for (const g of [a, b]) expect([titel(g), g.conflicts.length]).toEqual([['Alt', 'Neu'], 0])
    expect(server.held).toHaveLength(0)
    expect(server.series.filter((r) => r.kind === 'workout' && !r.deleted_at).map((r) => (r.payload as { title: string }).title).sort()).toEqual(['Alt', 'Neu'])
  })

test('Ein Eintrag, seither anders geändert, ist kein Widerspruch zweier Antworten: Danach wird gefragt', async () => {
  const server = new KernServer()
  server.holdsStale = true
  const a = await neu(server, USER, person('athlete-1', 'Ada', { workouts: [workout('w1', 'Neu')] }))
  await lauf(a)
  const b = await neu(server, USER)
  await lauf(b)
  await alt(server, 'workout', 'w1', workout('w1', 'Alt'))
  await b.sync()
  a.edit('athlete-1', (x) => ({ workouts: x.workouts.map((w) => ({ ...w, title: 'Neuer' })) }))
  await a.sync()
  await b.decide(b.conflicts[0], 'theirs')
  await lauf(b)
  expect(b.conflicts.map((c) => (c.theirs as { title: string }).title)).toEqual(['Neuer'])
  expect(titel(b)).toEqual(['Alt'])
})

test('Ohne Einwilligung: Die Frage sagt, dass etwas fehlt, zeigt es nicht, und nichts davon geht ins Konto', async () => {
  const server = new KernServer()
  server.holdsStale = true
  const g = await neu(server, USER, person('athlete-1', 'Ada', { decisions: [entscheidung({}) as never] }))
  await lauf(g)
  // Nur der Anlass unterscheidet sich: Auch dann wird gefragt, nicht still erledigt.
  const vorher = g.athlete('athlete-1')!.decisions[0]
  await alt(server, 'decision', 'e1', { ...vorher, trigger: 'sleep_below_baseline' })
  await lauf(g)
  expect(server.held).toHaveLength(1)
  expect(g.conflicts.map((c) => c.partly)).toEqual([true])
  expect(JSON.stringify(['kydon.data.v1', 'kydon.sync.base.v1'].map((k) => g.speicher.getItem(k)))).not.toContain('sleep_below_baseline')
  await g.decide(g.conflicts[0], 'theirs')
  const r = await lauf(g)
  expect([r.reason, g.conflicts.length, server.held.length]).toEqual([null, 0, 0])
  expect(JSON.stringify(server.series)).not.toContain('sleep_below_baseline')
})

test('Sicherung: Wer hier unter einer anderen Kennung steht, wird mit sich selbst verglichen; Testtage folgen; zweimal ändert nichts', () => {
  const mit = (id: string, name: string, uid: string) => ({ ...person(id, name, { workouts: [workout(`w-${name}`, name)] }), uid }) as StoredAthlete
  const jetzt = storeOf(mit('athlete-1', 'Bea', 'uid-b'), mit('z9', 'Ada', 'uid-a'))
  const datei = storeOf(mit('athlete-1', 'Ada', 'uid-a'))
  datei.testDays = [{ id: 't1', athleteIds: ['athlete-1'], absentIds: [], skipped: [] }] as never
  const plan = planRestore(jetzt, datei, { createdAt: null })
  expect(new Set(plan.items.filter((i) => i.area !== 'testDays').map((i) => i.athleteId))).toEqual(new Set(['z9']))
  expect([...defaultSelection(plan)].filter((k) => !k.includes('testDays'))).toEqual([])
  const einmal = byPerson(jetzt, datei)
  expect(einmal.testDays[0].athleteIds).toEqual(['z9'])
  expect(byPerson(jetzt, einmal)).toBe(einmal)
})

test('Ohne gemeinsamen Stand, und im eigenen Konto steht unter der Kennung jemand ohne Personenkennung: getrennt nur, wenn kein Anlagezeitpunkt gemeinsam ist', async () => {
  for (const [createdAt, wer] of [['2026-12-10T09:00:00.000Z', 'jemand anderes'], [null, 'dieselbe']] as const) {
    const server = new KernServer()
    const a = await neu(server, USER, person('athlete-1', 'Ada', { workouts: [workout('w-a', 'Lauf')] }))
    await lauf(a)
    server.documents = []; server.series = []; server.deletedAt = now()
    const b = await neu(server, USER, person('athlete-1', wer === 'dieselbe' ? 'Ada' : 'Bea', { createdAt: createdAt ?? a.athlete('athlete-1')!.createdAt, workouts: [workout('w-b', 'Rad')] }))
    await lauf(b)
    for (const d of server.documents) d.person_uid = null
    await lauf(a)
    expect([wer, a.data.athletes.length], wer).toEqual([wer, wer === 'dieselbe' ? 1 : 2])
  }
})

test('Im Team ohne Mitnehmen: Legt eine ältere App jemanden mit einem Anlagezeitpunkt der eigenen Person an, ruht der Gesundheitsabgleich weiter', async () => {
  const server = new KernServer()
  const t = await neu(server, TRAINER, person('athlete-1', 'Trainerin'))
  await lauf(t)
  const vorher = await neu(server, USER, person('athlete-1', 'Ada'))
  await lauf(vorher)
  const geboren = vorher.athlete('athlete-1')!.createdAt
  server.pools[USER] = TRAINER
  const b = await neu(server, USER)
  await lauf(b)
  const key = await (async () => { const { deriveKey, newSalt } = await import('../src/lib/health/crypto'); return (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))! })()
  await b.syncHealth(key)
  t.act((d) => ({ ...d, athletes: [...d.athletes, person('x9', 'Ada', { createdAt: geboren })] }))
  await lauf(t)
  server.documents.find((d) => d.owner_id === TRAINER && d.athlete_id === 'x9')!.person_uid = null
  await lauf(b)
  expect((await b.syncHealth(key)).reason).toBe('self_unknown')
})
