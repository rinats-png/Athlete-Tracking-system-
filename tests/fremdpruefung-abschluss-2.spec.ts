import { expect, test } from '@playwright/test'
import { applyRestore, defaultSelection, planRestore } from '../src/domain/restore'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { USER, workout } from './syncServer'

/**
 * Fremdprüfung, zweite Runde: eigene Gegenfälle zu den Behebungen von FA1 bis FA7. «FB» sind Funde und bleiben rot, bis sie
 * behoben sind; «Halt» hält. Bericht: docs/sprint/FREMDPRUEFUNG-ABGLEICH-ABSCHLUSS.md. Nachgestellter Server, erfundene Daten.
 */
const now = () => new Date().toISOString()
const pause = () => new Promise((r) => setTimeout(r, 4))
test.beforeEach(() => test.setTimeout(170_000))
const lauf = async (g: Geraet, n = 3) => { for (let i = 0; i < n; i++) await g.sync(); await pause() }
const neu = async (server: KernServer, ...leute: StoredAthlete[]) => {
  const g = await Geraet.neu(server, leute.length ? storeOf(...leute) : null, USER)
  g.k.openTabFor(USER); g.k.claimStore(USER)
  return g
}
const titel = (g: Geraet) => (g.athlete('athlete-1')?.workouts ?? []).map((w) => w.title).sort().join()
async function geraete(n: number) {
  const server = new KernServer()
  server.holdsStale = true
  const g = [await neu(server, person('athlete-1', 'Ada', { workouts: [workout('w1', 'Neu')] }))]
  await lauf(g[0], 2)
  while (g.length < n) { g.push(await neu(server)); await lauf(g.at(-1)!, 2) }
  await server.request(USER, 'https://x.supabase.co/rest/v1/athlete_series?on_conflict=owner_id,athlete_id,kind,entry_id', { method: 'POST', body: JSON.stringify([{ owner_id: USER, athlete_id: 'athlete-1', kind: 'workout', entry_id: 'w1', day: '2026-12-01', payload: { ...workout('w1', 'Alt'), updatedAt: now() }, device_id: 'alt', deleted_at: null }]) })
  for (const x of g) { await x.sync(); expect(x.conflicts).toHaveLength(1) }
  return { server, g }
}

test('Halt: drei Geräte, alle Antworten und drei Reihenfolgen: überall dasselbe, keine gewollte Fassung fehlt', async () => {
  const wahl = ['mine', 'theirs', 'both'] as const
  const schlecht: unknown[] = []
  for (const x of wahl) for (const y of wahl) for (const z of wahl) for (const folge of [[0, 1, 2], [2, 0, 1], [1, 2, 0]]) {
    const { server, g } = await geraete(3)
    for (const [i, w] of [x, y, z].entries()) await g[i].decide(g[i].conflicts[0], w)
    for (const i of [...folge, ...folge, ...folge]) await lauf(g[i], 1)
    const alle = [x, y, z]
    const soll = alle.every((w) => w === 'mine') ? 'Neu' : alle.every((w) => w === 'theirs') ? 'Alt' : 'Alt,Neu'
    if (g.some((h) => titel(h) !== soll || h.conflicts.length > 0) || server.held.length > 0) schlecht.push([x, y, z, folge, g.map(titel)])
  }
  expect(schlecht).toEqual([])
})

test('Halt: Tagebuchtag, zwei Geräte antworten verschieden: Danach wird gefragt', async () => {
  const tag = (id: string, felder: object) => ({ id, day: '2026-11-20', weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: '2026-11-20T06:00:00.000Z', updatedAt: '2026-11-20T06:00:00.000Z', ...felder })
  for (const [x, y] of [['mine', 'theirs'], ['theirs', 'mine']] as const) for (const andersherum of [false, true]) {
    const server = new KernServer()
    server.holdsStale = true
    const a = await neu(server, person('athlete-1', 'Ada', { diary: [tag('hier', { weightKg: 77, steps: 5000 })] as never }))
    await lauf(a)
    const b = await neu(server)
    await lauf(b)
    const alt = tag('alt-tag', { weightKg: 80, steps: 9000 })
    server.held.push({ id: '00000000-0000-4000-9000-000000000900', owner_id: USER, athlete_id: 'athlete-1', kind: 'diary', entry_id: alt.id, day: alt.day, payload: alt, device_id: 'alt', held_at: now(), print: alt.id })
    await a.sync(); await b.sync()
    await a.decide(a.conflicts[0], x); await b.decide(b.conflicts[0], y)
    for (const g of andersherum ? [b, a, b, a] : [a, b, a, b]) await lauf(g)
    for (const g of [a, b]) expect([g.athlete('athlete-1')!.diary[0].weightKg, (g.conflicts[0]?.theirs as { weightKg?: number })?.weightKg].sort()).toEqual([77, 80])
  }
})

test('FB1 «Beide behalten» und danach geändert, das andere Gerät antwortet «Übernehmen»: Die alte Fassung steht nicht doppelt da', async () => {
  const { g: [a, b] } = await geraete(2)
  await a.decide(a.conflicts[0], 'both')
  a.edit('athlete-1', (p) => ({ workouts: p.workouts.map((w) => (w.id === 'w1' ? { ...w, title: 'Danach' } : w)) }))
  await b.decide(b.conflicts[0], 'theirs')
  for (const g of [b, a, b, a]) await lauf(g)
  expect(JSON.stringify([titel(a), a.conflicts.map((c) => (c.theirs as { title?: string })?.title)]), 'die Änderung ist da oder erfragt').toContain('Danach')
  expect(titel(b)).not.toBe('Alt,Alt')
})

test('FB2 Sicherung, in der zwei Personen ihre Plätze getauscht haben: Jede bekommt nur ihre eigenen Einheiten', () => {
  const p = (id: string, uid: string, name: string) => ({ ...person(id, name, { workouts: [workout(`w-${name}`, name)] }), uid }) as StoredAthlete
  const jetzt = storeOf(p('athlete-1', 'uid-bea-1', 'Bea'), p('x1', 'uid-ada-1', 'Ada'))
  const datei = storeOf(p('athlete-1', 'uid-ada-1', 'Ada'), p('x1', 'uid-bea-1', 'Bea'))
  const { data } = applyRestore(jetzt, datei, planRestore(jetzt, datei, { createdAt: now() }), defaultSelection(planRestore(jetzt, datei, { createdAt: now() })), now())
  for (const a of data.athletes) expect(a.workouts.map((w) => w.title)).toEqual([a.name])
})

test('FB3 Sicherung ohne Personenkennungen, alle im selben Augenblick angelegt, Plätze getauscht: Niemand bekommt still Einheiten eines anderen', () => {
  const p = (id: string, name: string) => ({ ...person(id, name, { workouts: [workout(`w-${name}`, name)] }), createdAt: '2026-10-01T08:00:00.000Z' }) as StoredAthlete
  const jetzt = storeOf(p('x1', 'Ada'), p('x2', 'Bea'))
  const datei = storeOf(p('x2', 'Ada'), p('x1', 'Bea'))
  const plan = planRestore(jetzt, datei, { createdAt: now() })
  for (const a of applyRestore(jetzt, datei, plan, defaultSelection(plan), now()).data.athletes) expect(new Set(a.workouts.map((w) => w.title)).size).toBe(1)
})
