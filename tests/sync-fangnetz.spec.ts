import { expect, test } from '@playwright/test'
import { unpackAthletes } from '../src/domain/dayPack'
import { decide, sharedOf, takeTheirs, type Conflict } from '../src/domain/syncMerge'
import type { Entry } from '../src/domain/syncRecords'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { emptyAthlete, parseAthlete } from '../src/lib/store/schema'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { PROFIL_LEER, PROFIL_WERTE } from './profilFelder'
import { USER, changeElsewhere, doc, filledStore, workout } from './syncServer'

/**
 * Das Fangnetz des Abgleichs: Aus zwei lesbaren Ständen darf nie ein unlesbarer
 * werden, und wenn doch, wird er weder gespeichert noch gesendet und nicht als
 * «abgeglichen» gemeldet. Ein einziges ungültiges Feld hielt sonst den ganzen
 * Abgleich dieses Athleten auf Dauer an.
 *
 * Gegen eine NACHBILDUNG des Servers.
 */

const AT = '2026-12-05T10:00:00.000Z'
const DAY = '2026-12-05'
type Session = StoredAthlete['diary'][number]['sessions'][number]
const session = (id: string): Session => ({ id, kind: 'other', durationMin: 30, rpe: 5, note: '' }) as Session
const day = (sessions: Session[], note = ''): StoredAthlete['diary'][number] => ({ id: 'd1', day: DAY, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions, note, createdAt: AT, updatedAt: AT })
const many = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => session(`${prefix}${i}`))
const exercises = (prefix: string, n: number): StoredAthlete['customExercises'] => Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, name: `Übung ${prefix}${i}`, muscle: null }))
const result = (id: string): StoredAthlete['results'][number] => ({ ...filledStore().athletes[0].results[0], id, createdAt: `2026-12-06T10:00:00.${id.slice(1).padStart(3, '0')}Z` })

/** Was auf dem Gerät und im Konto liegt, ist jedes für sich lesbar. */
function readable(server: KernServer, ...devices: Geraet[]) {
  for (const d of devices) for (const a of (unpackAthletes((JSON.parse(d.speicher.getItem('kydon.data.v1')!) as { athletes: unknown[] }).athletes) as unknown[])) expect(parseAthlete(a), 'auf dem Gerät').not.toBeNull()
  for (const row of server.documents) expect(parseAthlete(row.document), 'im Konto').not.toBeNull()
  for (const row of server.series.filter((r) => r.kind === 'diary' && !r.deleted_at)) expect(parseAthlete({ ...emptyAthlete(), diary: [row.payload] }), 'die Tagebuchzeile').not.toBeNull()
}

async function pair(extra: Partial<StoredAthlete>) {
  const server = new KernServer()
  server.consentOf(USER, true)
  const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich', extra)))
  expect(await a.sync()).toMatchObject({ ok: true })
  const b = await Geraet.neu(server)
  expect(await b.sync()).toMatchObject({ ok: true })
  return { server, a, b }
}

for (const choice of ['mine', 'theirs'] as const) test(`ein Tag, der zusammen nicht mehr lesbar wäre: jede Seite behält ihre Fassung, das Übrige geht durch, und es wird gefragt (${choice === 'mine' ? 'hier' : 'dort'})`, async () => {
  const { server, a, b } = await pair({ diary: [day([session('s0')])] })
  const add = (d: Geraet, prefix: string, n: number, extra: Partial<StoredAthlete['diary'][number]>) => d.edit('athlete-1', (x) => ({ diary: x.diary.map((e) => ({ ...e, ...extra, sessions: [...e.sessions, ...many(prefix, n)] })) }))
  // Je Tag nimmt der Bestand höchstens 18 Einheiten: 1 + 9 und 1 + 10 sind einzeln lesbar, zusammen nicht.
  add(a, 'a', 9, { weightKg: 80 })
  expect(await a.sync()).toMatchObject({ ok: true })
  add(b, 'b', 10, { note: 'von B' })
  b.edit('athlete-1', (x) => ({ results: [...x.results, result('r2')] }))
  expect(await b.sync(), 'nicht «abgeglichen»').toMatchObject({ ok: false, conflicts: ['athlete-1'] })
  readable(server, a, b)
  const here = b.athlete('athlete-1')!.diary[0]
  expect(here.sessions.map((s) => s.id), 'was hier stand, steht noch da').toEqual(expect.arrayContaining(['s0', ...many('b', 10).map((s) => s.id)]))
  expect(here, 'die übrigen Angaben des Tages sind zusammengeführt').toMatchObject({ weightKg: 80, note: 'von B' })
  const there = server.series.find((r) => r.kind === 'diary')!.payload as { sessions: Session[]; note: string }
  expect(there.sessions.map((s) => s.id), 'und was dort stand, dort').toEqual(expect.arrayContaining(['s0', ...many('a', 9).map((s) => s.id)]))
  expect(there.note).toBe('von B')
  expect(doc(server).results.map((r) => r.id), 'eine neue Messung wartet nicht darauf').toContain('r2')
  expect(b.conflicts).toMatchObject([{ area: 'diary', id: 'd1', mineGone: false }])
  expect(await b.sync(), 'solange niemand antwortet, bleibt es dabei').toMatchObject({ ok: false, conflicts: ['athlete-1'] })

  expect(await b.decide(b.conflicts[0], choice)).toBe(true)
  for (const d of [b, a, b]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
  readable(server, a, b)
  expect(a.athlete('athlete-1')!.diary[0].sessions.map((s) => s.id).sort()).toEqual(b.athlete('athlete-1')!.diary[0].sessions.map((s) => s.id).sort())
})

test('eine Liste, die zusammen nicht mehr lesbar wäre: nichts davon gespeichert oder gesendet, als Fehler gemeldet; das Training gleicht weiter ab', async () => {
  const { server, a, b } = await pair({ workouts: [workout('w1', 'A')] })
  // Höchstens 150 eigene Übungen: je 76 sind lesbar, zusammen nicht.
  a.edit('athlete-1', () => ({ customExercises: exercises('a', 76) }))
  expect(await a.sync()).toMatchObject({ ok: true })
  const there = JSON.stringify(doc(server))
  a.edit('athlete-1', (x) => ({ workouts: [...x.workouts, workout('w2', 'von A')] }))
  expect(await a.sync()).toMatchObject({ ok: true })
  b.edit('athlete-1', (x) => ({ customExercises: exercises('b', 76), workouts: [...x.workouts, workout('w3', 'von B')] }))
  for (let i = 0; i < 2; i++) {
    expect(await b.sync(), `Lauf ${i + 1}: nicht «abgeglichen»`).toMatchObject({ ok: false, reason: 'unreadable' })
    readable(server, a, b)
    expect(JSON.stringify(doc(server)), 'das Konto bleibt, wie es ist').toBe(there)
    expect(b.athlete('athlete-1')!.customExercises.map((e) => e.id), 'und das Gerät auch').toEqual(exercises('b', 76).map((e) => e.id))
  }
  expect(b.athlete('athlete-1')!.workouts.map((w) => w.id).sort()).toEqual(['w1', 'w2', 'w3'])
  expect(server.series.map((r) => r.entry_id).sort()).toEqual(['w1', 'w2', 'w3'])
  // Wird die Liste kürzer, geht es von selbst weiter.
  b.edit('athlete-1', () => ({ customExercises: exercises('b', 50) }))
  for (const d of [b, a, b]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
  expect(a.athlete('athlete-1')!.customExercises).toHaveLength(126)
})

test('eine Antwort, nach der der Athlet nicht mehr lesbar wäre, ändert nichts: die Frage bleibt stehen', async () => {
  // Höchstens 60 Vorlagen: die Liste ist voll, «beide behalten» wäre eine zu viel.
  const template = (i: number, name = `Vorlage ${i}`): StoredAthlete['planTemplates'][number] => ({ id: `t${i}`, name, weeks: 4, versions: [{ version: 1, savedAt: AT, content: '{}' }] })
  const { server, a, b } = await pair({ planTemplates: Array.from({ length: 60 }, (_, i) => template(i)) })
  const rename = (d: Geraet, name: string) => d.edit('athlete-1', (x) => ({ planTemplates: x.planTemplates.map((t) => (t.id === 't0' ? template(0, name) : t)) }))
  rename(a, 'von A')
  expect(await a.sync()).toMatchObject({ ok: true })
  rename(b, 'von B')
  expect(await b.sync()).toMatchObject({ ok: false, conflicts: ['athlete-1'] })
  const before = b.speicher.getItem('kydon.data.v1')
  expect(await b.decide(b.conflicts[0], 'both')).toBe(false)
  expect(b.speicher.getItem('kydon.data.v1')).toBe(before)
  expect(b.conflicts).toHaveLength(1)
  expect(await b.decide(b.conflicts[0], 'mine')).toBe(true)
  for (const d of [b, a, b]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
  readable(server, a, b)
})

test('ein unlesbares Dokument im Konto hält das Training nicht auf, und danach fehlt nichts', async () => {
  const { server, a, b } = await pair({ workouts: [workout('w1', 'A')] })
  a.edit('athlete-1', (x) => ({ workouts: [...x.workouts, workout('w2', 'von A')] }))
  expect(await a.sync()).toMatchObject({ ok: true })
  changeElsewhere(server, (d) => ({ profile: { ...d.profile, performanceLevel: '' as never } }))
  b.edit('athlete-1', (x) => ({ workouts: [...x.workouts, workout('w3', 'von B')] }))
  expect(await b.sync()).toMatchObject({ ok: false, reason: 'unreadable' })
  expect(b.athlete('athlete-1')!.workouts.map((w) => w.id).sort()).toEqual(['w1', 'w2', 'w3'])
  expect(server.series.map((r) => r.entry_id).sort()).toEqual(['w1', 'w2', 'w3'])
  expect(await b.sync(), 'es bleibt ein Fehler').toMatchObject({ ok: false, reason: 'unreadable' })
  changeElsewhere(server, (d) => ({ profile: { ...d.profile, performanceLevel: null } }))
  expect(await b.sync()).toMatchObject({ ok: true, conflicts: [] })
  expect(b.athlete('athlete-1')!.workouts.map((w) => w.id).sort()).toEqual(['w1', 'w2', 'w3'])
})

test('jede Angabe des Profils: von beiden Seiten geleert, geändert und entschieden bleibt das Ergebnis lesbar', () => {
  const fits = (profile: Entry | undefined) => parseAthlete({ ...emptyAthlete(), profile }) !== null
  const full: Entry = { ...PROFIL_LEER, ...Object.fromEntries(Object.entries(PROFIL_WERTE).map(([k, [one]]) => [k, one])) }
  for (const [key, [, other]] of Object.entries(PROFIL_WERTE)) {
    const cleared = { ...full, [key]: PROFIL_LEER[key] }
    for (const [mine, theirs] of [[full, cleared], [cleared, full]]) {
      for (const base of [sharedOf('profile', full), sharedOf('profile', cleared), sharedOf('profile', { ...full, [key]: other })]) {
        const v = decide('profile', mine, theirs, base)
        expect(fits(v.local), `${key}: hier`).toBe(true)
        expect(fits(v.server), `${key}: dort`).toBe(true)
        if (v.conflict) expect(fits(takeTheirs({ athleteId: 'x', area: 'profile', id: '', markN: 0, revision: 1, ...v.conflict } as Conflict, mine)), `${key}: «dort» gewählt`).toBe(true)
      }
    }
  }
})
