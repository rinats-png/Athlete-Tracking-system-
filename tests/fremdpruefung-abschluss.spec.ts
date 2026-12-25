import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent, withdrawConsent } from '../src/domain/health'
import { applyRestore, defaultSelection, planRestore } from '../src/domain/restore'
import { deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import type { StoredAthlete, StoredLabEntry } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf, type Fehler } from './syncKern'
import { TRAINER, USER, workout } from './syncServer'
import { aufServer, inhalt } from './zusageHilfen'

/**
 * Fremdprüfung des abgeschlossenen Abgleichs (Schema 58), Bericht: docs/sprint/FREMDPRUEFUNG-ABGLEICH-ABSCHLUSS.md.
 * Fälle, deren Name mit «FA» und einer Zahl beginnt, sind Funde und bleiben rot, bis sie behoben sind; «Halt» sind Gegenproben, die halten.
 * Nachgestellter Server, erfundene Daten. FA1 bis FA3 dazu am echten Stapel: tests/real/abgleich-abschluss.mjs.
 */
const now = () => new Date().toISOString()
const pause = () => new Promise((r) => setTimeout(r, 4))
let key: HealthKeys
test.beforeAll(async () => { key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))! })
test.beforeEach(() => test.setTimeout(170_000))
const lab = (id: string) => ({ id, day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: inhalt(id), createdAt: now(), updatedAt: now() }) as StoredLabEntry
const lauf = async (g: Geraet, n = 3) => { let r; for (let i = 0; i < n; i++) r = await g.sync(); await pause(); return r! }
const neu = async (server: KernServer, user: string, ...leute: StoredAthlete[]) => {
  const g = await Geraet.neu(server, leute.length ? storeOf(...leute) : null, user)
  g.k.openTabFor(user); g.k.claimStore(user)
  return g
}
const tut = (g: Geraet, id: string, fn: (h: StoredAthlete['health']) => StoredAthlete['health']) => {
  const vorher = g.athlete(id)!.health
  g.edit(id, (a) => ({ health: changeHealth(a.health, fn, now()) }))
  g.k.nebenwege.noteHealthChange(id, vorher, g.athlete(id)!.health)
}
const zeile = (s: KernServer, owner: string, id: string) => s.documents.find((d) => d.owner_id === owner && d.athlete_id === id)
const namen = (s: KernServer, owner: string) => s.documents.filter((d) => d.owner_id === owner && !d.deleted_at).map((d) => (d.document as { name: string }).name).sort().join()
const titel = (g: Geraet, id = 'athlete-1') => (g.athlete(id)?.workouts ?? []).map((w) => w.title).sort()
/** Die alte App schreibt unmittelbar in die Tabelle, ohne Kopf und Revision. */
async function alt(server: KernServer, kind: string, id: string, payload: object) {
  await pause()
  const r = await server.request(USER, 'https://x.supabase.co/rest/v1/athlete_series?on_conflict=owner_id,athlete_id,kind,entry_id', { method: 'POST', body: JSON.stringify([{ owner_id: USER, athlete_id: 'athlete-1', kind, entry_id: id, day: '2026-12-01', payload: { ...payload, updatedAt: now() }, device_id: 'alt', deleted_at: null }]) })
  expect(r.status).toBe(200)
}
const LANGE_HER = '2026-08-01T09:00:00.000Z', NEULICH = '2026-12-10T09:00:00.000Z'

for (const wie of ['nach 90 Tagen geräumt', '«Alle Daten löschen»'] as const)
  test(`FA1 eigenes Konto, Ada gelöscht (${wie}), Bea neu unter athlete-1; Adas Gerät kommt mit Ungesendetem zurück: Es fliesst nicht in Bea`, async () => {
    const server = new KernServer()
    const adas = await neu(server, USER, person('athlete-1', 'Ada', { createdAt: LANGE_HER, workouts: [workout('w-ada', 'Adas Lauf')] }))
    await lauf(adas)
    server.documents = []
    server.series = []
    if (wie === '«Alle Daten löschen»') server.deletedAt = now()
    else { server.purgedThrough = server.revision; adas.lagAus(100) }
    const beas = await neu(server, USER, person('athlete-1', 'Bea', { createdAt: NEULICH, workouts: [workout('w-bea', 'Beas Rad')] }))
    await lauf(beas)
    expect(beas.athlete('athlete-1')!.uid, 'beide Kennungen sind bekannt und verschieden').not.toBe(adas.athlete('athlete-1')!.uid)
    adas.edit('athlete-1', (a) => ({ workouts: [...a.workouts, workout('w-neu', 'Adas neue Einheit')] }))
    await lauf(adas); await lauf(beas)
    expect.soft(titel(beas), 'bei Bea').toEqual(['Beas Rad'])
    for (const a of adas.data.athletes) expect.soft(a.workouts.some((w) => w.id === 'w-bea') && a.workouts.length > 1, `${a.name} trägt Einheiten beider`).toBe(false)
  })

test('FA1b Sicherung aus demselben Konto, unter athlete-1 steht jetzt jemand mit anderer Kennung: nichts von Ada geht zu Bea', () => {
  const mit = (name: string, uid: string, createdAt: string) => storeOf({ ...person('athlete-1', name, { createdAt, workouts: [workout(`w-${name}`, name)] }), uid } as StoredAthlete)
  const [jetzt, datei] = [mit('Bea', 'uid-von-bea', NEULICH), mit('Ada', 'uid-von-ada', LANGE_HER)]
  const plan = planRestore(jetzt, datei, { createdAt: LANGE_HER })
  const { data } = applyRestore(jetzt, datei, plan, defaultSelection(plan), now())
  expect(data.athletes.find((a) => a.name === 'Bea')!.workouts.map((w) => w.title)).toEqual(['Bea'])
})

async function dreiGeraete() {
  const server = new KernServer()
  server.holdsStale = true
  const a = await neu(server, USER, person('athlete-1', 'Ada', { workouts: [workout('w1', 'Neu')] }))
  await lauf(a)
  const [b, c] = [await neu(server, USER), await neu(server, USER)]
  await lauf(b); await lauf(c)
  await alt(server, 'workout', 'w1', workout('w1', 'Alt'))
  for (const g of [a, b, c]) { await g.sync(); expect(g.conflicts).toHaveLength(1) }
  return { server, a, b, c }
}
for (const [eins, zwei] of [['theirs', 'mine'], ['mine', 'theirs'], ['both', 'theirs'], ['theirs', 'both'], ['both', 'mine'], ['both', 'both']] as const)
  test(`${eins === 'both' && zwei !== 'theirs' ? 'Halt' : 'FA2'} dieselbe Frage auf zwei Geräten verschieden beantwortet, erst «${eins}», dann das andere «${zwei}»: «Neu» ist noch da oder erfragt`, async () => {
    const { a, b, c } = await dreiGeraete()
    await a.decide(a.conflicts[0], eins)
    await b.decide(b.conflicts[0], zwei)
    for (const g of [a, b, c, a]) await lauf(g)
    const da = [a, b, c].flatMap((g) => [...titel(g), ...g.conflicts.map((x) => (x.theirs as { title?: string })?.title)])
    expect(da).toContain('Neu')
    for (const g of [b, c]) expect(titel(g)).toEqual(titel(a))
  })

test('FA3 nie eingewilligt, aufgehobene Entscheidung mit gesundheitsnahem Anlass: Die App fragt oder nennt den Grund, statt dauerhaft «nicht lesbar» zu melden', async () => {
  const server = new KernServer()
  server.holdsStale = true
  const entscheidung = (x: object) => ({ id: 'e1', decidedOn: '2026-12-01', trigger: 'other', area: 'other', observation: '', decision: 'Umfang senken', rationale: '', expected: '', reviewOn: null, actual: '', status: 'open', metric: null, createdAt: now(), updatedAt: now(), reviewedAt: null, ...x })
  const g = await neu(server, USER, person('athlete-1', 'Ada', { decisions: [entscheidung({}) as never] }))
  expect((await lauf(g)).ok).toBe(true)
  await alt(server, 'decision', 'e1', entscheidung({ trigger: 'sleep_below_baseline', decision: 'Früher schlafen' }))
  const r = await lauf(g)
  expect(server.held).toHaveLength(1)
  expect([r.reason, g.conflicts.length]).not.toEqual(['unreadable', 0])
})

test('FA4 im Team ohne Mitnehmen: Legt eine ältere App dort jemanden an, wirkt ein Widerruf weiter', async () => {
  const server = new KernServer()
  const t = await neu(server, TRAINER, person('athlete-1', 'Trainerin'), person('x1', 'Dora'))
  await lauf(t)
  const vorher = await neu(server, USER, person('athlete-1', 'Ada'))
  await lauf(vorher)
  server.pools[USER] = TRAINER
  const b = await neu(server, USER)
  await lauf(b)
  tut(b, 'x1', (h) => ({ ...grantConsent(h, 'lab', now()), labs: [lab('doras')] }))
  expect((await b.syncHealth(key)).ok).toBe(true)
  expect(await aufServer(server, key, 'doras')).toBe(true)
  t.act((d) => ({ ...d, athletes: [...d.athletes, person('x9', 'Cem')] }))
  await lauf(t)
  zeile(server, TRAINER, 'x9')!.person_uid = null
  await lauf(b)
  await pause()
  tut(b, 'x1', (h) => withdrawConsent(h, 'lab', now()))
  const r = await b.syncHealth(key)
  expect.soft(r.reason).toBeNull()
  expect(await aufServer(server, key, 'doras'), 'der widerrufene Befund liegt noch im Konto').toBe(false)
})

for (const wo of ['Team', 'eigenes Konto'] as const)
  test(`FA5 die App lief, bevor es die Spalte gab (${wo}): Danach bleibt Ungesendetes an seiner Person`, async () => {
    const server = new KernServer()
    server.personUid = false
    if (wo === 'Team') {
      server.pools[USER] = TRAINER
      await lauf(await neu(server, TRAINER, person('athlete-1', 'Trainerin')))
    }
    const g = await neu(server, USER, ...(wo === 'Team' ? [] : [person('athlete-1', 'Ada')]))
    await lauf(g)
    g.act((d) => ({ ...d, athletes: [...d.athletes, person('b2', 'Bea', { workouts: [workout('w-b', 'Rad')] })] }))
    await lauf(g)
    server.personUid = true
    for (const d of server.documents) d.person_uid ??= null
    g.edit('b2', (a) => ({ workouts: [...a.workouts, workout('w-neu', 'Ungesendet')] }))
    await lauf(g)
    expect(titel(g, 'b2')).toEqual(['Rad', 'Ungesendet'])
  })

test('FA6 zwei aufgehobene Eingaben zu einem Eintrag: Der Export enthält beide', async () => {
  const server = new KernServer()
  server.holdsStale = true
  const g = await neu(server, USER, person('athlete-1', 'Ada', { workouts: [workout('w1', 'Neu')] }))
  await lauf(g)
  for (const x of ['eins', 'zwei']) await alt(server, 'workout', 'w1', workout('w1', x))
  await g.sync()
  expect(server.held).toHaveLength(2)
  expect(g.k.olderEntries()).toHaveLength(2)
})

const ARTEN: Fehler[] = ['offline', 'lost', 'stop', 'stopAfter', 500]
const gestoert = async (g: Geraet, k: number, art: Fehler) => {
  g.n = 0
  g.plan = (i) => (i === k ? art : undefined)
  const run = g.sync()
  if (art === 'stop' || art === 'stopAfter') await Promise.race([run, new Promise((r) => setTimeout(r, 60))])
  else await run
  g.plan = null
  g.seite.zu = true
  return g.neuGeladen()
}

test('Halt: Mitnehmen, an jeder Anfrage gestört, mit und ohne Kennung im eigenen Konto', async () => {
  const schlecht: unknown[] = []
  for (const art of ARTEN) for (let k = 0; k < 34; k++) {
    const server = new KernServer()
    let g = await neu(server, USER, person('athlete-1', 'Ada', { workouts: [workout('w-a', 'Lauf')] }), person('b2', 'Bea'))
    tut(g, 'athlete-1', (h) => ({ ...grantConsent(h, 'lab', now()), labs: [lab('adas')] }))
    if (k % 2) { await lauf(g, 1); await g.syncHealth(key); for (const d of server.documents) d.person_uid = null; await g.sync() }
    await lauf(await neu(server, TRAINER, person('athlete-1', 'Trainerin')), 1)
    g.speicher.setItem('kydon.team.carry', 'carry')
    server.pools[USER] = TRAINER
    g = await gestoert(g, k, art)
    await lauf(g); await g.syncHealth(key); await lauf(g)
    const { ok } = await g.syncHealth(key)
    const [ada, trainerin] = ['Ada', 'Trainerin'].map((n) => g.data.athletes.find((a) => a.name === n)!)
    const [dort, eigen] = [zeile(server, TRAINER, ada?.id), zeile(server, USER, 'athlete-1')]
    if (!ok || namen(server, TRAINER) !== 'Ada,Bea,Trainerin' || ada.health.labs.length !== 1 || trainerin.health.labs.length !== 0 || !dort?.person_uid || (eigen && eigen.person_uid !== dort.person_uid)) schlecht.push([art, k, namen(server, TRAINER)])
  }
  expect(schlecht).toEqual([])
})

test('Halt: Antwort auf Aufgehobenes, an jeder Anfrage gestört', async () => {
  const schlecht: unknown[] = []
  for (const wahl of ['mine', 'theirs', 'both'] as const) for (const art of ARTEN) for (let k = 0; k < 16; k++) {
    const server = new KernServer()
    server.holdsStale = true
    let a = await neu(server, USER, person('athlete-1', 'Ada', { workouts: [workout('w1', 'Neu')] }))
    await lauf(a, 2)
    const b = await neu(server, USER)
    await lauf(b, 1)
    await alt(server, 'workout', 'w1', workout('w1', 'Alt'))
    await a.sync()
    await a.decide(a.conflicts[0], wahl)
    a = await gestoert(a, k, art)
    const r = await lauf(a)
    await lauf(b)
    const soll = { mine: 'Neu', theirs: 'Alt', both: 'Alt,Neu' }[wahl]
    if ([a, b].some((g) => titel(g).join() !== soll) || server.held.length || a.conflicts.length || !r.ok) schlecht.push([wahl, art, k, titel(a), titel(b)])
  }
  expect(schlecht).toEqual([])
})

test('Halt: voller Speicher beim Mitnehmen und beim Antworten', async () => {
  const schlecht: unknown[] = []
  for (const was of ['mitnehmen', 'mine', 'theirs', 'both'] as const) for (let platz = 0; platz < 6000; platz += was === 'mitnehmen' ? 90 : 150) {
    const server = new KernServer()
    server.holdsStale = true
    let g = await neu(server, USER, person('athlete-1', 'Ada', { workouts: [workout('w1', 'Neu')] }), person('b2', 'Bea'))
    await lauf(g, 2)
    await lauf(await neu(server, TRAINER, person('athlete-1', 'Trainerin')), 1)
    if (was === 'mitnehmen') {
      g.speicher.setItem('kydon.team.carry', 'carry')
      server.pools[USER] = TRAINER
      g.speicher.max = g.speicher.used + platz
    } else {
      await alt(server, 'workout', 'w1', workout('w1', 'Alt'))
      await g.sync()
      g.speicher.max = g.speicher.used + platz - 1500
      await g.decide(g.conflicts[0], was)
    }
    await g.sync(); await g.sync()
    g.speicher.max = Infinity
    g = await g.neuGeladen()
    await lauf(g)
    if (was !== 'mitnehmen' && g.conflicts.length) { await g.decide(g.conflicts[0], was); await lauf(g) }
    const da = g.data.athletes.find((a) => a.name === 'Ada')?.workouts.map((x) => x.title).sort().join()
    const soll = { mitnehmen: 'Neu', mine: 'Neu', theirs: 'Alt', both: 'Alt,Neu' }[was]
    if (da !== soll || (was === 'mitnehmen' ? namen(server, TRAINER) !== 'Ada,Bea,Trainerin' : server.held.length > 0)) schlecht.push([was, platz, da])
  }
  expect(schlecht).toEqual([])
})

test('FA7 zwei Geräte nehmen gleichzeitig ins Team mit: Ada steht dort einmal', async () => {
  const doppelt: number[] = []
  for (let k = 0; k < 20; k++) {
    const server = new KernServer()
    const a = await neu(server, USER, person('athlete-1', 'Ada', { workouts: [workout('w1', 'A')] }))
    await lauf(a, 2)
    const b = await neu(server, USER)
    await lauf(b, 2)
    await lauf(await neu(server, TRAINER, person('athlete-1', 'Trainerin')), 1)
    for (const g of [a, b]) g.speicher.setItem('kydon.team.carry', 'carry')
    server.pools[USER] = TRAINER
    let i = 0
    a.vor = async () => { if (i++ === k) await b.sync() }
    await a.sync()
    a.vor = null
    for (const g of [a, b, a]) await lauf(g)
    if (namen(server, TRAINER) !== 'Ada,Trainerin') doppelt.push(k)
  }
  expect(doppelt).toEqual([])
})
