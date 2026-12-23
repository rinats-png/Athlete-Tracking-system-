import { expect, test } from '@playwright/test'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { USER, filledStore, workout } from './syncServer'

/**
 * Zwei Geräte gleichen GLEICHZEITIG ab: Zwischen zwei Anfragen des einen schreibt
 * das andere. Jeder Fall geht jede Lücke durch, vor der ersten bis nach der
 * letzten Anfrage. Der Fund dazu (Fremdprüfung Y2): Der Abgleich las die Köpfe der
 * Dokumente und danach ihren Inhalt. Schrieb das andere Gerät dazwischen, galt
 * dessen Fassung als die eigene und wurde ohne Rückfrage überschrieben.
 */

const NOW = '2026-12-20T10:00:00.000Z'
const DAY = '2026-12-05'
const dayOf = (id: string, weightKg: number): StoredAthlete['diary'][number] => ({ id, day: DAY, weightKg, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: NOW, updatedAt: NOW })
const decision = (text: string): StoredAthlete['decisions'][number] => ({ id: 'e1', decidedOn: DAY, area: 'other', trigger: 'plateau', observation: '', rationale: '', decision: text, expected: '', reviewOn: null, actual: '', status: 'open', metric: null, createdAt: NOW, updatedAt: NOW, reviewedAt: null })
const body = (bodyWeightKg: number): StoredAthlete['biometrics'][number] => ({ id: 'b1', measuredOn: DAY, bodyWeightKg, bodyFatPercent: null, restingHr: null, createdAt: NOW })
const result = (id: string, distance: number): StoredAthlete['results'][number] => ({ ...filledStore().athletes[0].results[0], id, values: { distance_m: distance }, score: distance })

type Patch = (a: StoredAthlete) => Partial<StoredAthlete>
/** Was drüben getippt wird, während dieses Gerät abgleicht, und woran man es danach erkennt. */
const TYPED: { what: string; type: Patch; other: Patch; read: (a: StoredAthlete) => unknown }[] = [
  { what: 'eine Notiz', type: () => ({ notes: 'drüben' }), other: () => ({ notes: 'hier' }), read: (a) => a.notes },
  { what: 'die Grösse im Profil', type: (a) => ({ profile: { ...a.profile, heightCm: 187 } }), other: (a) => ({ profile: { ...a.profile, heightCm: 178 } }), read: (a) => a.profile.heightCm },
  { what: 'ein Körpergewicht', type: () => ({ biometrics: [body(87)] }), other: () => ({ biometrics: [body(78)] }), read: (a) => a.biometrics.map((b) => b.bodyWeightKg) },
  { what: 'ein berichtigtes Messergebnis', type: () => ({ results: [result('r1', 3210)] }), other: () => ({ results: [result('r1', 2980)] }), read: (a) => a.results.filter((r) => r.id === 'r1').map((r) => r.score) },
  { what: 'ein gelöschtes Messergebnis', type: (a) => ({ results: a.results.filter((r) => r.id !== 'r1') }), other: () => ({ results: [result('r1', 2980)] }), read: (a) => a.results.filter((r) => r.id === 'r1').map((r) => r.score) },
  { what: 'eine geänderte Einheit', type: () => ({ workouts: [workout('w1', 'drüben')] }), other: () => ({ workouts: [workout('w1', 'hier')] }), read: (a) => a.workouts.filter((w) => w.id === 'w1').map((w) => w.title) },
  { what: 'eine gelöschte Einheit', type: (a) => ({ workouts: a.workouts.filter((w) => w.id !== 'w1') }), other: () => ({ workouts: [workout('w1', 'hier')] }), read: (a) => a.workouts.filter((w) => w.id === 'w1').map((w) => w.title) },
  { what: 'ein Gewicht im Tagebuch', type: () => ({ diary: [dayOf('d1', 87)] }), other: () => ({ diary: [dayOf('d1', 78)] }), read: (a) => a.diary.map((e) => e.weightKg) },
  { what: 'eine Entscheidung', type: () => ({ decisions: [decision('drüben')] }), other: () => ({ decisions: [decision('hier')] }), read: (a) => a.decisions.map((e) => e.decision) },
]

type Mode = 'mit Einwilligung' | 'ohne Einwilligung' | 'beim Räumen nach einem Widerruf'
/** Zwei Geräte auf gleichem Stand; zuletzt geschrieben hat das hiesige. */
async function pair(mode: Mode) {
  const server = new KernServer()
  if (mode !== 'ohne Einwilligung') server.consentOf(USER, true)
  const here = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich', { results: [result('r1', 3000)], workouts: [workout('w1', 'A')], biometrics: [body(80)], diary: [dayOf('d1', 80)], decisions: [decision('A')] }), person('u-anna', 'Anna')))
  await here.sync()
  const there = await Geraet.neu(server)
  await there.sync()
  here.edit('athlete-1', () => ({ notes: 'vorher' }))
  for (const d of [here, there]) expect(await d.sync()).toMatchObject({ ok: true })
  if (mode === 'beim Räumen nach einem Widerruf') server.consentOf(USER, false)
  return { server, here, there }
}

/** Ein Lauf von `d`, und unmittelbar vor seiner Anfrage Nummer `gap` geschieht `what`. Wie viele Anfragen er brauchte. */
async function withGap(d: Geraet, gap: number, what: (before: string) => Promise<unknown>): Promise<number> {
  let n = 0
  d.vor = async (method, url) => {
    if (n++ === gap) await what(`${method} ${new URL(url).pathname.split('/').pop()}`)
  }
  await d.sync()
  d.vor = null
  if (n <= gap) await what('')
  return n
}

for (const mode of ['mit Einwilligung', 'ohne Einwilligung', 'beim Räumen nach einem Widerruf'] as const) {
  for (const { what, type, other, read } of TYPED) {
    test(`${mode}: drüben getippt, während hier abgeglichen wird: ${what} geht in keiner Lücke verloren`, async () => {
      const lost: string[] = []
      for (let gap = 0, requests = 1; gap <= requests; gap++) {
        const { server, here, there } = await pair(mode)
        // Hier liegt etwas anderes, das noch nicht gesendet ist: der Lauf schreibt also selbst.
        here.edit('athlete-1', (a) => ({ results: [...a.results, result('r9', 2000)], workouts: [...a.workouts, workout('w9', 'Neu')], name: 'Umbenannt' }))
        const before = there.athlete('athlete-1')!
        requests = await withGap(here, gap, async () => {
          there.edit('athlete-1', type)
          await there.sync()
        })
        for (const d of [there, here, there, here]) await d.sync()
        const want = JSON.stringify(read({ ...before, ...type(before) }))
        for (const [name, d] of [['hier', here], ['dort', there]] as const) {
          const a = d.athlete('athlete-1')!
          if (JSON.stringify(read(a)) !== want) lost.push(`Lücke ${gap}, ${name}: ${JSON.stringify(read(a))} statt ${want}`)
          if (!a.results.some((r) => r.id === 'r9') || !a.workouts.some((w) => w.id === 'w9') || a.name !== 'Umbenannt') lost.push(`Lücke ${gap}, ${name}: das Eigene fehlt`)
          if (d.conflicts.length > 0) lost.push(`Lücke ${gap}, ${name}: unnötig gefragt ${JSON.stringify(d.conflicts)}`)
        }
        expect(server.documents.filter((r) => !r.deleted_at)).toHaveLength(2)
      }
      expect(lost).toEqual([])
    })

    test(`${mode}: hier und dort zugleich getippt: ${what} wird in jeder Lücke gefragt, nie still entschieden`, async () => {
      const silent: string[] = []
      for (let gap = 0, requests = 1; gap <= requests; gap++) {
        const { here, there } = await pair(mode)
        here.edit('athlete-1', other)
        requests = await withGap(here, gap, async () => {
          there.edit('athlete-1', type)
          await there.sync()
        })
        for (const d of [there, here]) await d.sync()
        if (here.conflicts.length + there.conflicts.length === 0) silent.push(`Lücke ${gap}: ${JSON.stringify([here, there].map((d) => read(d.athlete('athlete-1')!)))}`)
      }
      expect(silent).toEqual([])
    })
  }
}

/**
 * Ein Athlet wird hier gelöscht, während dort jemand etwas für ihn einträgt. Der
 * Grabstein leert im Konto auch die Zeilen, und seine Bedingung gilt nur dem
 * Dokument. Was dort inzwischen dazukam, gehört gefragt.
 */
const ADDED: { what: string; type: Patch; read: (a: StoredAthlete) => boolean }[] = [
  { what: 'eine Notiz', type: () => ({ notes: 'drüben' }), read: (a) => a.notes === 'drüben' },
  { what: 'eine Einheit', type: (a) => ({ workouts: [...a.workouts, workout('w5', 'drüben')] }), read: (a) => a.workouts.some((w) => w.id === 'w5') },
  { what: 'eine geänderte Einheit', type: () => ({ workouts: [workout('w1', 'drüben')] }), read: (a) => a.workouts.some((w) => w.title === 'drüben') },
]
/** Die Lücken, in denen das drüben Eingetragene ohne Frage verschwindet; `before`: die Anfrage gleich danach. */
async function silentGaps({ type, read }: (typeof ADDED)[number]): Promise<{ gap: number; before: string }[]> {
  const silent: { gap: number; before: string }[] = []
  for (let gap = 0, requests = 1; gap <= requests; gap++) {
    const { here, there } = await pair('mit Einwilligung')
    here.edit('u-anna', () => ({ workouts: [workout('w1', 'A')] }))
    for (const d of [here, there]) await d.sync()
    here.removeAthlete('u-anna')
    let at = ''
    requests = await withGap(here, gap, async (before) => {
      at = before
      if (!there.athlete('u-anna')) return
      there.edit('u-anna', type)
      await there.sync()
    })
    for (const d of [there, here, there]) await d.sync()
    const alive = there.athlete('u-anna')
    if (here.conflicts.length + there.conflicts.length === 0 && !(alive && read(alive))) silent.push({ gap, before: at })
  }
  return silent
}
for (const added of ADDED) {
  test(`hier wird ein Athlet gelöscht, dort in derselben Zeit ${added.what} eingetragen: es wird gefragt`, async () => {
    expect((await silentGaps(added)).filter((s) => s.before !== 'PATCH athlete_documents')).toEqual([])
  })
}
// Bekannt und offen: Zwischen dem Nachsehen und dem Grabstein liegt eine Anfrage. Schliessen kann das nur die Datenbank,
// die beim Löschen prüft, ob jemand Zeilen über dem Lesestand geschrieben hat (docs/offen.md).
test.fail('hier wird ein Athlet gelöscht, dort unmittelbar vor dem Grabstein eine Einheit eingetragen: es wird gefragt', async () => {
  expect(await silentGaps(ADDED[1])).toEqual([])
})

test('lange fort gewesen, und der Dienst räumt die Löschmarken genau während des Lesens: das Gelöschte geht hier trotzdem', async () => {
  const left: string[] = []
  for (let gap = 0, requests = 1; gap <= requests; gap++) {
    const { server, here, there } = await pair('mit Einwilligung')
    there.edit('athlete-1', () => ({ workouts: [] }))
    there.removeAthlete('u-anna')
    await there.sync()
    // Dieses Gerät hat davon nichts mitbekommen: es war 100 Tage aus.
    const state = JSON.parse(here.speicher.getItem('kydon.sync.v1')!) as { lastSyncedAt: string }
    here.speicher.setItem('kydon.sync.v1', JSON.stringify({ ...state, lastSyncedAt: new Date(Date.now() - 100 * 86_400_000).toISOString() }))
    requests = await withGap(here, gap, async () => {
      // `purge_expired`: endgültig weg, und der Zähler merkt sich, bis wohin.
      for (const table of [server.documents, server.series]) {
        for (const row of table.filter((r) => r.deleted_at)) {
          server.purgedThrough = Math.max(server.purgedThrough, Number(row.revision))
          table.splice(table.indexOf(row), 1)
        }
      }
    })
    await here.sync()
    if (here.athlete('athlete-1')!.workouts.length > 0) left.push(`Lücke ${gap}: die Einheit ist noch da`)
    if (here.athlete('u-anna')) left.push(`Lücke ${gap}: der Athlet ist noch da`)
  }
  expect(left).toEqual([])
})
