import { expect, test } from '@playwright/test'
import { SENSITIVE_DIARY_FIELDS, athleteWithoutSensitive } from '../src/domain/sensitiveData'
import { applyRestore, planRestore } from '../src/domain/restore'
import type { Choice, Conflict } from '../src/domain/syncMerge'
import { entriesOf, fieldsOf, hashOf } from '../src/domain/syncRecords'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { emptyAthlete, parseAthlete } from '../src/lib/store/schema'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { TRAINER, USER } from './syncServer'

/**
 * Nach dem Widerruf: Kein Stand, den ein Gerät irgendwo festgehalten hat, bringt
 * gesundheitsnahe Angaben zurück ins Konto — weder eine offene Rückfrage noch
 * Ungesendetes, der Bestand eines gerade nicht angemeldeten Kontos oder eine Datei.
 *
 * Ohne Browser, gegen eine NACHBILDUNG des Servers. Der Wortlaut an der echten
 * Datenbank: `tests/real/widerruf-rueckfrage.real.ts`.
 */
test.beforeEach(() => test.setTimeout(120_000))

const AT = '2026-12-05T10:00:00.000Z'
const DAY = '2026-12-05'
type Entry = Record<string, unknown>
const day = (extra: Partial<StoredAthlete['diary'][number]>): StoredAthlete['diary'][number] => ({ id: 'd1', day: DAY, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: AT, updatedAt: AT, ...extra })
const body = (extra: Partial<StoredAthlete['biometrics'][number]>): StoredAthlete['biometrics'][number] => ({ id: 'b1', measuredOn: DAY, bodyWeightKg: null, bodyFatPercent: null, restingHr: null, createdAt: AT, ...extra })
const decision = (extra: object): StoredAthlete['decisions'][number] => ({ id: 'e1', decidedOn: DAY, area: 'other', trigger: 'other', observation: '', rationale: '', decision: 'Pause', expected: '', reviewOn: null, actual: '', status: 'open', metric: null, createdAt: AT, reviewedAt: null, updatedAt: AT, ...extra }) as StoredAthlete['decisions'][number]
const slept = (id: string, value: number): StoredAthlete['observations'][number] => ({ id, key: 'sleep_h', observedAt: AT, value, device: '', note: '', createdAt: AT })

/** Alles, was im Konto steht, wäre auch ohne Einwilligung so hinausgegangen. */
function clean(server: KernServer, when: string) {
  const without = (a: StoredAthlete) => hashOf(athleteWithoutSensitive(a))
  for (const row of server.documents.filter((r) => !r.deleted_at)) {
    const a = parseAthlete(row.document) as StoredAthlete
    expect(hashOf(a), `Dokument ${when}`).toBe(without(a))
  }
  for (const [kind, area] of [['diary', 'diary'], ['decision', 'decisions']] as const) {
    for (const row of server.series.filter((r) => r.kind === kind && !r.deleted_at)) {
      const a = parseAthlete({ ...emptyAthlete(), [area]: [row.payload] }) as StoredAthlete
      expect(hashOf(a), `Zeile ${kind} ${when}`).toBe(without(a))
    }
  }
}
const dirty = (server: KernServer) => { try { clean(server, ''); return false } catch { return true } }

async function pair(extra: Partial<StoredAthlete>) {
  const server = new KernServer()
  server.consentOf(USER, true)
  const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich', extra)))
  expect(await a.sync()).toMatchObject({ ok: true })
  const b = await Geraet.neu(server)
  expect(await b.sync()).toMatchObject({ ok: true })
  return { server, a, b }
}

/** Was an einer Rückfrage zu wählen ist: beide Fassungen, wie dieses Gerät sie zeigt, ohne das Zurückgehaltene. */
function choices(d: Geraet, c: Conflict): string[] {
  const seen = (e: Entry | null | undefined) => {
    if (!e) return 'fehlt'
    if (c.area === 'profile') return hashOf(athleteWithoutSensitive({ ...emptyAthlete(), profile: e as unknown as StoredAthlete['profile'] }).profile)
    return hashOf(athleteWithoutSensitive({ ...emptyAthlete(), [c.area]: [e] } as StoredAthlete)[c.area as 'diary'])
  }
  const mine = d.athlete(c.athleteId)!
  return [seen(c.area === 'profile' ? (mine.profile as unknown as Entry) : entriesOf(mine, c.area as 'diary').get(c.id)), seen(c.theirs)]
}

type Change = (x: StoredAthlete) => Partial<StoredAthlete>
const diaryOf = (patch: Partial<StoredAthlete['diary'][number]>): Change => (x) => ({ diary: x.diary.map((e) => ({ ...e, ...patch })) })
const bodyOf = (patch: Partial<StoredAthlete['biometrics'][number]>): Change => (x) => ({ biometrics: x.biometrics.map((e) => ({ ...e, ...patch })) })
const decisionOf = (patch: object): Change => (x) => ({ decisions: x.decisions.map((e) => ({ ...e, ...patch }) as typeof e) })

/** Zwei Geräte ändern dasselbe verschieden. `asks`: ob nach dem Widerruf noch etwas zu entscheiden bleibt. */
const QUESTIONS: { name: string; first: Partial<StoredAthlete>; a: Change; b: Change; asks: boolean }[] = [
  { name: 'Tagebuch, der Tag trägt nur Schlaf und Befinden', first: { diary: [day({ sleepHours: 7, stress: 2 })] }, a: diaryOf({ sleepHours: 8 }), b: diaryOf({ sleepHours: 9 }), asks: false },
  { name: 'Tagebuch, Gewicht und Schlaf strittig', first: { diary: [day({ weightKg: 80, sleepHours: 7, stress: 2 })] }, a: diaryOf({ weightKg: 81, sleepHours: 8 }), b: diaryOf({ weightKg: 82, sleepHours: 9 }), asks: true },
  { name: 'Tagebuch, Gewicht gleich, Schlaf strittig', first: { diary: [day({ weightKg: 80, sleepHours: 7, stress: 2 })] }, a: diaryOf({ sleepHours: 8 }), b: diaryOf({ sleepHours: 9 }), asks: false },
  { name: 'Tagebuch, hier gelöscht, dort nur Schlaf geändert', first: { diary: [day({ sleepHours: 7 })] }, a: diaryOf({ sleepHours: 8 }), b: () => ({ diary: [] }), asks: false },
  { name: 'Tagebuch, dort gelöscht, hier nur Schlaf geändert', first: { diary: [day({ sleepHours: 7 })] }, a: () => ({ diary: [] }), b: diaryOf({ sleepHours: 9 }), asks: false },
  { name: 'Tagebuch, hier gelöscht, dort das Gewicht geändert', first: { diary: [day({ weightKg: 80, sleepHours: 7 })] }, a: diaryOf({ weightKg: 81, sleepHours: 8 }), b: () => ({ diary: [] }), asks: true },
  { name: 'Tagebuch, Magen-Darm-Angabe an der Einheit', first: { diary: [day({ sessions: [{ id: 's1', kind: 'other', durationMin: 30, rpe: 5, note: '', giScore: 1 }] as never })] }, a: diaryOf({ sessions: [{ id: 's1', kind: 'other', durationMin: 30, rpe: 5, note: '', giScore: 2 }] as never }), b: diaryOf({ sessions: [{ id: 's1', kind: 'other', durationMin: 30, rpe: 5, note: '', giScore: 3 }] as never }), asks: false },
  { name: 'Entscheidung, Anlass strittig', first: { decisions: [decision({})] }, a: decisionOf({ trigger: 'sleep_below_baseline' }), b: decisionOf({ trigger: 'stress_above_baseline' }), asks: false },
  { name: 'Entscheidung, Wortlaut und Anlass strittig', first: { decisions: [decision({})] }, a: decisionOf({ trigger: 'sleep_below_baseline', decision: 'Früher schlafen' }), b: decisionOf({ decision: 'Weiter so' }), asks: true },
  { name: 'Körperwert, Körperfett und Ruhepuls strittig', first: { biometrics: [body({ bodyFatPercent: 17, restingHr: 52 })] }, a: bodyOf({ bodyFatPercent: 18, restingHr: 53 }), b: bodyOf({ bodyFatPercent: 19, restingHr: 54 }), asks: false },
  { name: 'Körperwert, Gewicht und Körperfett strittig', first: { biometrics: [body({ bodyWeightKg: 80, bodyFatPercent: 17 })] }, a: bodyOf({ bodyWeightKg: 81, bodyFatPercent: 18 }), b: bodyOf({ bodyWeightKg: 82, bodyFatPercent: 19 }), asks: true },
  { name: 'Körperwert, hier gelöscht, dort nur Körperfett geändert', first: { biometrics: [body({ bodyFatPercent: 17 })] }, a: bodyOf({ bodyFatPercent: 18 }), b: () => ({ biometrics: [] }), asks: false },
  { name: 'Körperwert, dort gelöscht, hier nur Körperfett geändert', first: { biometrics: [body({ bodyFatPercent: 17 })] }, a: () => ({ biometrics: [] }), b: bodyOf({ bodyFatPercent: 19 }), asks: false },
  { name: 'Ruhepuls im Profil', first: { profile: { ...emptyAthlete().profile, restingHr: 51 } }, a: (x) => ({ profile: { ...x.profile, restingHr: 52 } }), b: (x) => ({ profile: { ...x.profile, restingHr: 53 } }), asks: false },
]

for (const { name, first, a: byA, b: byB, asks } of QUESTIONS) {
  for (const choice of asks ? (['mine', 'theirs'] as Choice[]) : (['mine'] as Choice[])) {
    test(`offene Rückfrage (${name})${asks ? `, beantwortet mit «${choice === 'mine' ? 'hier' : 'dort'}»` : ': sie erledigt sich'}`, async () => {
      const { server, a, b } = await pair(first)
      a.edit('athlete-1', byA)
      expect(await a.sync()).toMatchObject({ ok: true })
      b.edit('athlete-1', byB)
      expect(await b.sync()).toMatchObject({ ok: false, conflicts: ['athlete-1'] })
      if (!name.includes('dort gelöscht')) expect(dirty(server), 'Ausgangslage: im Konto steht etwas Gesundheitsnahes').toBe(true)
      const own = structuredClone(b.athlete('athlete-1')!)
      server.consentOf(USER, false)
      // Im Tagebuch steht die Frage auf beiden Geräten; fehlgeschlagen ist nichts.
      expect(await a.sync()).toMatchObject(name.startsWith('Tagebuch') && asks ? { conflicts: ['athlete-1'], reason: null } : { ok: true })
      clean(server, 'geräumt')
      for (const [i, d] of [b, a, b].entries()) {
        await d.sync()
        clean(server, `nach Lauf ${i + 1}`)
      }
      expect(b.conflicts.length, 'Rückfragen danach').toBe(asks ? 1 : 0)
      for (const c of b.conflicts) {
        const [mine, theirs] = choices(b, c)
        expect(mine, 'die beiden Fassungen unterscheiden sich sichtbar').not.toBe(theirs)
        expect(await b.decide(c, choice)).toBe(true)
      }
      const quiet = () => server.writes.length
      for (const d of [b, a, b]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
      clean(server, 'nach der Antwort')
      const settled = quiet()
      for (const d of [b, a]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
      expect(quiet(), 'danach Ruhe').toBe(settled)
      // Der Widerruf betrifft das Konto. Was auf dem Gerät stand, steht dort noch.
      if (!asks) for (const key of SENSITIVE_DIARY_FIELDS) expect(b.athlete('athlete-1')!.diary.map((e) => e[key]), key).toEqual(own.diary.map((e) => e[key]))
    })
  }
}

/** Zwei Geräte ändern dasselbe verschieden, und auf B steht die Rückfrage. */
async function asked({ first, a: byA, b: byB }: (typeof QUESTIONS)[number]) {
  const { server, a, b } = await pair(first)
  a.edit('athlete-1', byA)
  expect(await a.sync()).toMatchObject({ ok: true })
  b.edit('athlete-1', byB)
  expect(await b.sync()).toMatchObject({ ok: false, conflicts: ['athlete-1'] })
  return { server, a, b }
}
const question = (d: Geraet) => d.conflicts.map((c) => {
  const mine = d.athlete(c.athleteId)!
  // Wann der andere Tag zuletzt geschrieben wurde, zeigt die Frage nicht; jedes Schreiben der Zeile ändert es.
  const theirs = c.area === 'diary' && c.theirs ? { ...c.theirs, updatedAt: null } : c.theirs
  return { area: c.area, id: c.id, fields: [...c.fields].sort(), theirs, mineGone: c.mineGone, mine: c.area === 'profile' ? mine.profile : (entriesOf(mine, c.area as 'diary').get(c.id) ?? null) }
})

for (const q of QUESTIONS) {
  test(`offene Rückfrage (${q.name}), dann ein neuer Wortlaut, noch nicht beantwortet: das Konto bleibt, und nach dem Ja steht dieselbe Frage wieder da`, async () => {
    const { server, b } = await asked(q)
    const before = question(b)
    const account = () => JSON.stringify([server.documents.map((r) => r.document), server.series.map((r) => [r.payload, r.deleted_at])])
    const there = account()
    const { version } = server.consent[0]
    server.consent[0].version = 'früherer Wortlaut'
    for (let i = 0; i < 2; i++) {
      await b.sync()
      expect(b.k.readSyncBase()!.documents['athlete-1'].sensitive, 'Ausgangslage: zurückgehalten').toBe(false)
      for (const [mine, theirs] of b.conflicts.map((c) => choices(b, c))) expect(mine).not.toBe(theirs)
      expect(b.conflicts.length, 'zurückgehalten').toBe(q.asks ? 1 : 0)
      expect(account(), 'das Konto bleibt, wie es ist').toBe(there)
    }
    server.consent[0].version = version
    await b.sync()
    expect(question(b)).toEqual(before)
    expect(account()).toBe(there)
  })

  test(`offene Rückfrage (${q.name}), dann anderswo widerrufen und neu eingewilligt: keine Frage bietet Leeres an`, async () => {
    const { server, a, b } = await asked(q)
    server.consentOf(USER, false)
    expect(await a.sync()).toMatchObject(q.name.startsWith('Tagebuch') && q.asks ? { conflicts: ['athlete-1'], reason: null } : { ok: true })
    server.consentOf(USER, true)
    for (const d of [b, a, b]) await d.sync()
    const filled = (area: 'diary', e: object | null) => e !== null && fieldsOf(area, e as Entry).size > 0
    for (const c of question(b)) expect([c.mine, c.theirs].filter((e) => filled(c.area as 'diary', e)).length, JSON.stringify(c)).toBeGreaterThan(0)
  })
}

const FULL: Partial<StoredAthlete> = { profile: { ...emptyAthlete().profile, restingHr: 51 }, biometrics: [body({ bodyWeightKg: 80, bodyFatPercent: 17 })], diary: [day({ weightKg: 80, sleepHours: 7, stress: 2 })], decisions: [decision({ trigger: 'sleep_below_baseline' })], observations: [slept('o1', 7)] }
/** Dieselben Bereiche, alles verändert und dazu ein neuer Tag. */
const more: Change = (x) => ({
  profile: { ...x.profile, restingHr: 55, heightCm: 181 },
  biometrics: [body({ id: 'b2', measuredOn: '2026-12-06', bodyWeightKg: 79, bodyFatPercent: 16 }), ...x.biometrics.map((e) => ({ ...e, bodyFatPercent: 15 }))],
  diary: [...x.diary.map((e) => ({ ...e, sleepHours: 5, stress: 4 })), day({ id: 'd2', day: '2026-12-06', weightKg: 79, sleepHours: 6 })],
  decisions: [...x.decisions, decision({ id: 'e2', trigger: 'stress_above_baseline', decision: 'Ruhiger' })],
  observations: [...x.observations, slept('o2', 6)],
})

test('noch nicht Gesendetes: der Lauf bricht an irgendeiner Anfrage ab, dann wird widerrufen', async () => {
  const asked: string[] = []
  const run = async (n: number, how: 'offline' | 'lost' | 'stopAfter') => {
    const { server, a, b } = await pair(FULL)
    b.edit('athlete-1', more)
    let count = 0
    let closed!: () => void
    const close = new Promise<void>((r) => (closed = r))
    b.plan = () => {
      if (count++ !== n) return undefined
      if (how === 'stopAfter') setTimeout(closed, 5)
      return how
    }
    await Promise.race([b.sync(), close])
    b.plan = null
    const next = how === 'stopAfter' ? await b.neuGeladen() : b
    server.consentOf(USER, false)
    await a.sync()
    for (const d of [next, a, next, a]) await d.sync()
    clean(server, `Anfrage ${n}, ${how}`)
    expect(next.athlete('athlete-1')!.diary.map((e) => e.sleepHours).sort(), 'auf dem Gerät bleibt es').toEqual([5, 6])
    // Das Dokument ging gar nicht hinaus, und A hat es seither geschrieben: Ob das Gesendete je ankam und drüben
    // zurückgestellt wurde, ist nicht zu unterscheiden (`sync-rueckkehr.spec.ts`). Dann wird gefragt, genau danach.
    const height = () => (server.documents[0].document as StoredAthlete).profile.heightCm
    if (height() !== 181) {
      asked.push(`${n} ${how}`)
      expect(next.conflicts.map((c) => [c.area, c.fields]), `Anfrage ${n}, ${how}`).toEqual([['profile', ['heightCm']]])
      await next.decide(next.conflicts[0], 'mine')
      for (const d of [next, a, next]) await d.sync()
      clean(server, `Anfrage ${n}, ${how}, beantwortet`)
    }
    expect(height(), 'das Übrige kommt an').toBe(181)
    return count
  }
  const all = await run(-1, 'offline')
  expect(all).toBeGreaterThan(4)
  for (let n = 0; n < all; n++) for (const how of ['offline', 'lost', 'stopAfter'] as const) await run(n, how)
  expect(asked, 'gefragt wird nur, wo das Schreiben des Dokuments selbst nicht hinausging').toHaveLength(1)
  expect(asked[0]).toContain('offline')
})

for (const beiseite of [false, true]) {
  test(`der Bestand eines Kontos, das gerade nicht angemeldet ist${beiseite ? ', beiseitegelegt und ohne Merkstand zurück' : ''}: meldet es sich nach dem Widerruf wieder an, geht nur das Übrige hinaus`, async () => {
    const { server, a, b } = await pair(FULL)
    b.edit('athlete-1', more)
    const kept = structuredClone(b.data)
    const other = await Geraet.neu(server, null, TRAINER, b)
    if (beiseite) other.beginOwn()
    await other.sync()
    server.consentOf(USER, false)
    await a.sync()
    clean(server, 'geräumt')
    const back = beiseite ? await Geraet.neu(server, kept) : await Geraet.neu(server, null, USER, other)
    for (const d of [back, a, back]) await d.sync()
    clean(server, 'nach der Rückkehr')
    expect(JSON.stringify(server.documents.filter((r) => r.owner_id === TRAINER))).not.toContain('Ich')
    // Fragt es nach etwas, das es nicht einordnen kann, bringt auch die Antwort nichts zurück.
    for (const c of back.conflicts) {
      const [mine, theirs] = choices(back, c)
      expect(mine).not.toBe(theirs)
      expect(await back.decide(c, 'mine')).toBe(true)
    }
    for (const d of [back, a, back]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
    clean(server, 'nach der Antwort')
    expect(back.athlete('athlete-1')!.diary.map((e) => e.sleepHours).sort()).toEqual([5, 6])
    expect((server.documents.find((r) => r.owner_id === USER)!.document as StoredAthlete).profile.heightCm).toBe(181)
  })
}

const EMPTIED: { name: string; first: Partial<StoredAthlete>; emptied: Change; removed: Change }[] = [
  { name: 'Tagebuch', first: { diary: [day({ weightKg: 80 })] }, emptied: diaryOf({ weightKg: null }), removed: () => ({ diary: [] }) },
  { name: 'Körperwert', first: { biometrics: [body({ bodyWeightKg: 80 })] }, emptied: bodyOf({ bodyWeightKg: null }), removed: () => ({ biometrics: [] }) },
]
for (const { name, first, emptied, removed } of EMPTIED) {
  for (const [who, onA, onB] of [['dort gelöscht, hier geleert', removed, emptied], ['hier gelöscht, dort geleert', emptied, removed]] as const) {
    test(`${name}, ${who}: gefragt wird nicht, es steht nirgends mehr etwas`, async () => {
      const { server, a, b } = await pair(first)
      a.edit('athlete-1', onA)
      expect(await a.sync()).toMatchObject({ ok: true })
      b.edit('athlete-1', onB)
      for (const d of [b, a, b]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
      for (const d of [a, b]) expect([d.athlete('athlete-1')!.diary, d.athlete('athlete-1')!.biometrics]).toEqual([[], []])
      const writes = server.writes.length
      await b.sync()
      expect(server.writes.length, 'danach Ruhe').toBe(writes)
    })
  }
}

test('Tagebuch, dort gelöscht, hier geändert: die Frage steht, dann wird der Tag hier geleert, und sie erledigt sich', async () => {
  const { server, a, b } = await pair({ diary: [day({ weightKg: 80 })] })
  a.edit('athlete-1', () => ({ diary: [] }))
  await a.sync()
  b.edit('athlete-1', diaryOf({ weightKg: 82 }))
  expect(await b.sync()).toMatchObject({ ok: false, conflicts: ['athlete-1'] })
  b.edit('athlete-1', diaryOf({ weightKg: null }))
  const writes = server.writes.length
  for (const d of [b, a, b]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
  // Dass der Tag hier leer ist, erfährt das Konto einmal: Auf dem anderen Gerät stand dieselbe Frage.
  expect(server.writes.length - writes).toBe(1)
  expect(b.athlete('athlete-1')!.diary).toEqual([])
})

for (const whole of [false, true]) {
  test(`aus einer Sicherung zurückgeholt, ${whole ? 'der ganze gelöschte Athlet' : 'einzelne Einträge'}: gesundheitsnah bleibt auf dem Gerät`, async () => {
    const { server, a, b } = await pair(FULL)
    b.edit('athlete-1', more)
    await b.sync()
    await a.sync()
    // Datei, Zweitschrift und Wiederherstellungspunkt sind derselbe Weg: `planRestore` und `applyRestore`.
    const backup = structuredClone(b.data)
    if (whole) {
      b.act((d) => ({ ...d, athletes: [...d.athletes, person('u-2', 'Zweite')] }))
      b.removeAthlete('athlete-1')
    } else b.edit('athlete-1', (x) => ({ diary: [], biometrics: [], decisions: [], observations: [], profile: { ...x.profile, restingHr: null } }))
    await b.sync()
    server.consentOf(USER, false)
    await b.sync()
    clean(server, 'geräumt')
    if (whole) b.k.unmarkAthleteDeleted('athlete-1')
    b.act((d) => {
      const plan = planRestore(d, backup, { createdAt: AT })
      return applyRestore(d, backup, plan, new Set(plan.items.map((i) => i.key)), new Date().toISOString()).data
    })
    expect(b.athlete('athlete-1')!.diary.map((e) => e.sleepHours).sort()).toEqual([5, 6])
    for (const d of [b, a, b]) {
      await d.sync()
      clean(server, 'nach dem Zurückholen')
    }
    expect(b.athlete('athlete-1')!.diary.map((e) => e.sleepHours).sort()).toEqual([5, 6])
  })
}
