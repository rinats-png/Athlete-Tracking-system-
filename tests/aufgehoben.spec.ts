import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent } from '../src/domain/health'
import { deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import type { StoredAthlete, StoredLabEntry } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { TRAINER, USER, workout } from './syncServer'

/**
 * Serverschutz, App-Seite (`docs/sprint/SERVERSCHUTZ.md`): Was eine alte App an einer neueren Zeile ändert, hebt der
 * Server daneben auf. Die App fragt danach und schreibt die Entscheidung zurück. Dazu die Antworten auf eine Löschung und
 * auf Gesundheitszeilen, die eine Person betreffen und die übrigen nicht aufhalten dürfen.
 * Nachgestellter Server, erfundene Daten.
 */
const now = () => new Date().toISOString()
let key: HealthKeys
test.beforeAll(async () => { key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))! })
const pause = () => new Promise((r) => setTimeout(r, 5))
const lab = (id: string): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: now(), updatedAt: now() })
const befund = (id: string) => (x: StoredAthlete) => ({ health: changeHealth(x.health, (h) => ({ ...grantConsent(h, 'lab', now()), labs: [lab(id)] }), now()) })

async function paar(user = USER) {
  const server = new KernServer()
  server.holdsStale = true
  const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada', { workouts: [workout('w1', 'Erste Einheit')] }), person('b1', 'Bea', { workouts: [workout('w-b', 'Beas Einheit')] })), user)
  await a.sync()
  const b = await Geraet.neu(server, null, user)
  await b.sync()
  return { server, a, b }
}
/** Die alte App schreibt ihre Fassung unmittelbar in die Tabelle, ohne Kopf und ohne Revision. */
async function alt(server: KernServer, title: string, id = 'w1', athlete = 'athlete-1', user = USER) {
  await pause()
  const payload = { ...workout(id, title), updatedAt: now() }
  const r = await server.request(user, 'https://x.supabase.co/rest/v1/athlete_series?on_conflict=owner_id,athlete_id,kind,entry_id', { method: 'POST', body: JSON.stringify([{ owner_id: user, athlete_id: athlete, kind: 'workout', entry_id: id, day: payload.day, payload, device_id: 'alt', deleted_at: null }]) })
  expect(r.status).toBe(200)
}
const titel = (g: Geraet, id = 'w1', person = 'athlete-1') => g.athlete(person)?.workouts.find((w) => w.id === id)?.title
const imKonto = (server: KernServer, id = 'w1') => (server.series.find((r) => r.entry_id === id && !r.deleted_at)?.payload as { title?: string } | undefined)?.title

test('Ausgangslage: die Eingabe der alten App liegt daneben, die Zeile bleibt', async () => {
  const { server } = await paar()
  await alt(server, 'vom alten Gerät')
  expect(imKonto(server)).toBe('Erste Einheit')
  expect(server.held).toHaveLength(1)
})

test('jedes Gerät fragt, auch wenn sich sonst nichts geändert hat, und bei jedem Lauf wieder', async () => {
  const { server, a, b } = await paar()
  await alt(server, 'vom alten Gerät')
  for (const g of [a, b, a]) {
    await g.sync()
    expect(g.conflicts).toMatchObject([{ athleteId: 'athlete-1', area: 'workouts', id: 'w1', theirs: { title: 'vom alten Gerät' } }])
    expect(titel(g)).toBe('Erste Einheit')
  }
  expect(server.held).toHaveLength(1)
})

for (const wahl of ['mine', 'theirs', 'both'] as const)
  test(`Entscheidung «${wahl}»: Sie steht im Konto, der Vermerk ist weg, und niemand fragt noch einmal`, async () => {
    const { server, a, b } = await paar()
    await alt(server, 'vom alten Gerät')
    await a.sync()
    expect(await a.decide(a.conflicts[0], wahl)).toBe(true)
    expect(a.conflicts).toEqual([])
    await a.sync()
    expect(server.held).toEqual([])
    const erwartet = wahl === 'mine' ? ['Erste Einheit'] : wahl === 'theirs' ? ['vom alten Gerät'] : ['Erste Einheit', 'vom alten Gerät']
    for (const g of [b, a]) {
      const r = await g.sync()
      expect(r.ok).toBe(true)
      expect(g.conflicts).toEqual([])
      expect(g.athlete('athlete-1')!.workouts.map((w) => w.title).sort()).toEqual(erwartet)
    }
    // Die alte App schickt dieselbe Eingabe bei jedem Abgleich wieder; eine neue fragt erneut.
    await alt(server, 'noch etwas anderes')
    await b.sync()
    expect(b.conflicts).toHaveLength(1)
  })

test('zwei aufgehobene Eingaben zu einer Einheit: nacheinander gefragt, keine geht mit der anderen', async () => {
  const { server, a } = await paar()
  await alt(server, 'eins')
  await alt(server, 'zwei')
  await a.sync()
  expect(a.conflicts.map((c) => c.theirs?.title)).toEqual(['eins'])
  await a.decide(a.conflicts[0], 'mine')
  await a.sync()
  expect(a.conflicts.map((c) => c.theirs?.title)).toEqual(['zwei'])
  await a.decide(a.conflicts[0], 'theirs')
  await a.sync()
  expect(imKonto(server)).toBe('zwei')
  expect(server.held).toEqual([])
})

test('Übernehmen, und das Senden misslingt: der Vermerk bleibt, bis die Fassung im Konto steht', async () => {
  const { server, a } = await paar()
  await alt(server, 'vom alten Gerät')
  await a.sync()
  await a.decide(a.conflicts[0], 'theirs')
  a.plan = (_n, _m, url) => (url.includes('/rpc/push_series') ? 500 : undefined)
  await a.sync()
  expect(server.held).toHaveLength(1)
  expect(a.conflicts, 'entschieden ist entschieden').toEqual([])
  const neu = await a.neuGeladen()
  await neu.sync()
  expect(imKonto(server)).toBe('vom alten Gerät')
  expect(server.held).toEqual([])
  expect(neu.conflicts).toEqual([])
})

test('Behalten, und die Antwort geht verloren: beim nächsten Lauf nachgeholt, ohne neue Frage', async () => {
  const { server, a } = await paar()
  await alt(server, 'vom alten Gerät')
  await a.sync()
  await a.decide(a.conflicts[0], 'mine')
  a.plan = (_n, m, url) => (m === 'DELETE' && url.includes('held') ? 'offline' : undefined)
  await a.sync()
  expect(server.held).toHaveLength(1)
  a.plan = null
  await a.sync()
  expect(server.held).toEqual([])
  expect(a.conflicts).toEqual([])
})

test('Übernehmen, inzwischen ändert ein anderes neues Gerät die Einheit: es wird gefragt, nichts geht still verloren', async () => {
  const { server, a, b } = await paar()
  await alt(server, 'vom alten Gerät')
  await a.sync()
  await a.decide(a.conflicts[0], 'theirs')
  b.edit('athlete-1', (x) => ({ workouts: x.workouts.map((w) => ({ ...w, title: 'von B', updatedAt: now() })) }))
  await b.sync()
  await a.sync()
  expect(a.conflicts).toMatchObject([{ id: 'w1', theirs: { title: 'von B' } }])
  expect(titel(a)).toBe('vom alten Gerät')
  expect(server.held, 'noch nicht entschieden').toHaveLength(1)
  await a.decide(a.conflicts[0], 'mine')
  await a.sync()
  expect(imKonto(server)).toBe('vom alten Gerät')
  expect(server.held).toEqual([])
})

test('hier gelöscht, am alten Gerät geändert: gefragt; Übernehmen holt die Einheit zurück', async () => {
  const { server, a } = await paar()
  await alt(server, 'vom alten Gerät')
  a.edit('athlete-1', () => ({ workouts: [] }))
  await a.sync()
  expect(a.conflicts).toMatchObject([{ id: 'w1', mineGone: true, theirs: { title: 'vom alten Gerät' } }])
  await a.decide(a.conflicts[0], 'theirs')
  await a.sync()
  await a.sync()
  expect(titel(a)).toBe('vom alten Gerät')
  expect(imKonto(server)).toBe('vom alten Gerät')
  expect(server.held).toEqual([])
})

test('Person mit Aufgehobenem gelöscht: erst gefragt, die andere Person gleicht weiter ab; bestätigt geht sie', async () => {
  const { server, a, b } = await paar()
  await alt(server, 'vom alten Gerät', 'w-b', 'b1')
  a.removeAthlete('b1')
  a.edit('athlete-1', () => ({ notes: 'neu' }))
  await a.sync()
  expect(a.conflicts).toMatchObject([{ area: 'person', id: 'b1', mineGone: true }])
  expect(server.documents.find((d) => d.athlete_id === 'b1')!.deleted_at).toBeFalsy()
  expect((server.documents.find((d) => d.athlete_id === 'athlete-1')!.document as { notes: string }).notes).toBe('neu')
  await a.decide(a.conflicts[0], 'mine')
  await a.sync()
  expect(server.documents.find((d) => d.athlete_id === 'b1')!.deleted_at).toBeTruthy()
  expect(server.held).toEqual([])
  await b.sync()
  expect(b.athlete('b1')).toBeUndefined()
})

test('dieselbe Frage, die Person bleibt: danach wird nach der Eingabe selbst gefragt', async () => {
  const { server, a } = await paar()
  await alt(server, 'vom alten Gerät', 'w-b', 'b1')
  a.removeAthlete('b1')
  await a.sync()
  await a.decide(a.conflicts[0], 'theirs')
  await a.sync()
  await a.sync()
  expect(titel(a, 'w-b', 'b1')).toBe('Beas Einheit')
  expect(a.conflicts).toMatchObject([{ area: 'workouts', id: 'w-b', theirs: { title: 'vom alten Gerät' } }])
  expect(server.held).toHaveLength(1)
})

test('das Aufgehobene trifft erst zwischen Nachsehen und Löschen ein: gelöscht wird nicht, und es wird gefragt', async () => {
  const { server, a } = await paar()
  a.removeAthlete('b1')
  let einmal = false
  a.vor = async (_m, url) => {
    if (einmal || !url.includes('/rpc/delete_person')) return
    einmal = true
    await alt(server, 'im letzten Augenblick', 'w-b', 'b1')
  }
  await a.sync()
  expect(einmal).toBe(true)
  expect(server.documents.find((d) => d.athlete_id === 'b1')!.deleted_at).toBeFalsy()
  expect(a.conflicts).toMatchObject([{ area: 'person', id: 'b1', mineGone: true }])
})

test('im Team: Die Inhaberin hat Gesundheitsangaben zu der Person. Die Löschung bleibt offen, die App sagt es, alles andere läuft', async () => {
  const { server, a, b } = await paar(TRAINER)
  b.edit('b1', befund('l1'))
  expect((await b.syncHealth(key)).ok).toBe(true)
  server.pools[USER] = TRAINER
  const t = await Geraet.neu(server, null, USER)
  await t.sync()
  t.removeAthlete('b1')
  t.edit('athlete-1', () => ({ notes: 'vom Trainer' }))
  const r = await t.sync()
  expect(r, 'die übrigen Personen halten nicht an').toMatchObject({ ok: true, reason: null })
  expect((server.documents.find((d) => d.athlete_id === 'athlete-1')!.document as { notes: string }).notes).toBe('vom Trainer')
  expect(server.documents.find((d) => d.athlete_id === 'b1')!.deleted_at).toBeFalsy()
  expect(t.k.waitingForOwner()).toEqual([{ id: 'b1', name: 'Bea' }])
  await t.sync()
  expect(t.athlete('b1'), 'kommt nicht von selbst zurück').toBeUndefined()
  // Die Inhaberin löscht: damit ist es erledigt.
  await a.sync()
  await a.syncHealth(key)
  a.removeAthlete('b1')
  await a.sync()
  await t.sync()
  expect(t.k.waitingForOwner()).toEqual([])
  expect(server.documents.find((d) => d.athlete_id === 'b1')!.deleted_at).toBeTruthy()
})

test('im Team: offen gebliebene Löschung zurücknehmen, die Person ist wieder da', async () => {
  const { server, b } = await paar(TRAINER)
  b.edit('b1', befund('l1'))
  await b.syncHealth(key)
  server.pools[USER] = TRAINER
  const t = await Geraet.neu(server, null, USER)
  await t.sync()
  t.removeAthlete('b1')
  await t.sync()
  expect(await t.k.takeBackDeletion('b1')).toBe(true)
  await t.sync()
  expect(t.athlete('b1')?.workouts.map((w) => w.title)).toEqual(['Beas Einheit'])
  expect(t.k.waitingForOwner()).toEqual([])
  expect(t.conflicts).toEqual([])
})

test('Gesundheitszeilen einer Person ohne Dokument werden mit 409 abgewiesen: die folgenden Personen gleichen ab', async () => {
  const { server, a } = await paar()
  a.edit('athlete-1', befund('ada'))
  a.edit('b1', befund('bea'))
  // Adas Dokument fehlt im Konto (geräumt).
  server.healthNeedsDocument = true
  server.documents = server.documents.filter((d) => d.athlete_id !== 'athlete-1')
  const r = await a.syncHealth(key)
  expect(server.health.filter((h) => h.athlete_id === 'b1' && !h.deleted_at).length, 'Beas Zeilen').toBeGreaterThan(0)
  expect(server.health.filter((h) => h.athlete_id === 'athlete-1')).toEqual([])
  expect(r).toMatchObject({ ok: false, reason: 'person_waits' })
  expect(a.athlete('athlete-1')!.health.labs.map((l) => l.id), 'hier ist nichts verloren').toEqual(['ada'])
  server.healthNeedsDocument = false
  expect(await a.syncHealth(key)).toMatchObject({ ok: true })
  expect(server.health.filter((h) => h.athlete_id === 'athlete-1').length).toBeGreaterThan(0)
})

test('der Server nimmt eine Person nicht mehr an (409): es wird gefragt, und die übrigen gleichen ab', async () => {
  const { server, a } = await paar()
  server.purgedPeople.add('c1')
  a.act((d) => ({ ...d, athletes: [...d.athletes, person('c1', 'Cem', { workouts: [workout('w-c', 'Cems Einheit')] }), person('d1', 'Dora')] }))
  const r = await a.sync()
  expect(r.reason).toBeNull()
  expect(a.conflicts).toMatchObject([{ area: 'person', id: 'c1', theirs: null, mineGone: false }])
  expect(server.documents.some((d) => d.athlete_id === 'd1')).toBe(true)
  expect(titel(a, 'w-c', 'c1')).toBe('Cems Einheit')
  // «Meine Version»: der Server bleibt dabei, also bleibt die Frage; hier geht nichts verloren.
  await a.decide(a.conflicts[0], 'mine')
  await a.sync()
  expect(a.conflicts).toMatchObject([{ area: 'person', id: 'c1' }])
  expect(titel(a, 'w-c', 'c1')).toBe('Cems Einheit')
})

test('die Tabelle fehlt am Server: der Abgleich läuft wie bisher', async () => {
  const { server, a } = await paar()
  server.holdsStale = false
  expect(await a.sync()).toMatchObject({ ok: true, reason: null })
})

test('der Export enthält, was noch auf eine Entscheidung wartet', async () => {
  const { server, a } = await paar()
  await alt(server, 'vom alten Gerät')
  await a.sync()
  expect(a.k.olderEntries()).toMatchObject([{ athleteId: 'athlete-1', area: 'workouts', id: 'w1', entry: { title: 'vom alten Gerät' } }])
})

// --- Ohne Zeile im Konto (Stufe C): Der Eintrag kann jemandem gehören, der früher «athlete-1» hiess ---------------

/** Der Server hat es aufgehoben, ohne dass es dazu eine Zeile gibt. */
function ohneZeile(server: KernServer, kind: string, entry: { id: string; day: string }) {
  server.held.push({ id: `00000000-0000-4000-9000-${String(900 + server.held.length).padStart(12, '0')}`, owner_id: USER, athlete_id: 'athlete-1', kind, entry_id: entry.id, day: entry.day, payload: JSON.parse(JSON.stringify(entry)), device_id: 'alt', held_at: now(), print: entry.id })
}
const tag = (id: string, felder: object) => ({ id, day: '2026-11-20', weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: '2026-11-20T06:00:00.000Z', updatedAt: '2026-11-20T06:00:00.000Z', ...felder })
const amTag = (g: Geraet) => g.athlete('athlete-1')!.diary.filter((e) => e.day === '2026-11-20').map((e) => [e.weightKg, e.steps, e.note])

for (const wahl of ['mine', 'theirs'] as const)
  test(`Einheit ohne Zeile im Konto, Entscheidung «${wahl}»`, async () => {
    const { server, a, b } = await paar()
    ohneZeile(server, 'workout', workout('w-alt', 'Von früher'))
    await a.sync()
    expect(a.conflicts).toMatchObject([{ area: 'workouts', id: 'w-alt', theirs: { title: 'Von früher' } }])
    expect(titel(a, 'w-alt')).toBeUndefined()
    await a.decide(a.conflicts[0], wahl)
    for (const g of [a, b, a]) await g.sync()
    expect([server.held.length, imKonto(server, 'w-alt'), titel(b, 'w-alt')]).toEqual(wahl === 'mine' ? [0, undefined, undefined] : [0, 'Von früher', 'Von früher'])
    for (const g of [a, b]) expect(g.conflicts).toEqual([])
  })

for (const hier of [false, true])
  for (const wahl of ['mine', 'theirs'] as const)
    test(`Tag im Tagebuch ohne Zeile im Konto, ${hier ? 'hier steht an dem Tag anderes' : 'hier leer'}, Entscheidung «${wahl}»`, async () => {
      const { server, a, b } = await paar()
      if (hier) {
        a.edit('athlete-1', (x) => ({ diary: [...x.diary, tag('hier', { weightKg: 71, note: 'hier' })] as StoredAthlete['diary'] }))
        for (const g of [a, b]) await g.sync()
      }
      const vorher = amTag(a)
      ohneZeile(server, 'diary', tag('alt-tag', { weightKg: 82, steps: 9000 }))
      await a.sync()
      expect(a.conflicts).toMatchObject([{ area: 'diary', day: '2026-11-20', fields: ['steps', 'weightKg'], theirs: { weightKg: 82, steps: 9000 } }])
      expect(amTag(a), 'vor der Antwort gilt nichts davon').toEqual(vorher)
      expect(await a.decide(a.conflicts[0], wahl)).not.toBe(false)
      for (const g of [a, b, a]) await g.sync()
      for (const g of [a, b]) {
        expect(g.conflicts).toEqual([])
        expect(amTag(g)).toEqual(wahl === 'mine' ? vorher : [[82, 9000, hier ? 'hier' : '']])
      }
      expect(server.held).toEqual([])
    })

test('Aufgehobener Tag, übernommen, und das Senden misslingt: Der Vermerk bleibt, bis der Tag im Konto steht', async () => {
  const { server, a, b } = await paar()
  ohneZeile(server, 'diary', tag('alt-tag', { weightKg: 82 }))
  await a.sync()
  await a.decide(a.conflicts[0], 'theirs')
  a.plan = (_n, _m, url) => (url.includes('push_series') ? 500 : undefined)
  await a.sync()
  expect(server.held).toHaveLength(1)
  a.plan = null
  await a.sync()
  await b.sync()
  expect(server.held).toEqual([])
  expect(amTag(b)).toEqual([[82, null, '']])
})
