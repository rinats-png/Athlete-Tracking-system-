import { expect, test } from '@playwright/test'
import { emptyData, parseAthlete, parseStoredData, CURRENT_SCHEMA_VERSION } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'
import { carriesSeries, stripSeries } from '../src/lib/supabase/series'
import { canKeepBoth, changedInDocument, copyOf, mergeDocuments, settleShared, sharedDocument, takeTheirs } from '../src/domain/syncMerge'
import { reconcileDays, type DayRow } from '../src/domain/syncDays'
import { LISTS, enter, listsOfRow, type DayLists } from '../src/domain/syncDay'
import { trackDays } from '../src/domain/trackDays'
import { reconcileSeries, type ReadRow, type SeriesBase } from '../src/domain/syncSeries'
import { DELETIONS_KEEP, entriesOf, hashOf, markDeletions, newerMark, packMarks, type DeletionMark, type Entry } from '../src/domain/syncRecords'
import { applyRestore, defaultSelection, planRestore, separatePersons, undoRestore } from '../src/domain/restore'
import { continueBlock } from '../src/domain/trainingBlock'
import { CALIBRATION_PER_VIEW, MOTION_ENTRIES_MAX, keepCalibrations, keepMotionEntries } from '../src/domain/motionRecord'
import { REFERENCE_MAX, keepReferences } from '../src/domain/referenceRecord'
import { unsentOnly } from '../src/domain/unsent'
import { adoptRemote, keepHidden } from '../src/domain/documentMerge'
import { athleteWithoutSensitive, sensitiveRule } from '../src/domain/sensitiveData'

/**
 * Zusammenführen, Löschen, Wiederherstellen — die Regeln ohne Netz.
 *
 * §89: nichts geht verloren, nichts wird still überschrieben, nichts
 * Gelöschtes kommt von selbst zurück.
 */

const AT = '2026-12-01T10:00:00.000Z'
const LATER = '2026-12-10T10:00:00.000Z'

const result = (id: string, score = 3000, extra: object = {}) =>
  ({ id, testSlug: 'cooper_12min', performedAt: AT, values: { distance_m: score }, metrics: {}, score, bodyWeightKg: 75, ageYears: 30, sex: 'male', assessmentId: null, createdAt: AT, ...extra }) as unknown as StoredAthlete['results'][number]
const diary = (id: string, day: string, patch: object = {}) =>
  ({ id, day, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: AT, updatedAt: AT, ...patch }) as unknown as StoredAthlete['diary'][number]
const session = (id: string) => ({ id, kind: 'strength', durationMin: 60, rpe: 7, note: '' })
const weight = (id: string, kg: number, day = '2026-12-20') => ({ id, measuredOn: day, bodyWeightKg: kg, bodyFatPercent: null, restingHr: null, createdAt: AT })
const block = (id: string, status: 'active' | 'paused' | 'closed', done: string[], patch: object = {}) =>
  ({ id, name: id, family: null, phase: 'GPP', startDay: '2026-11-30', createdAt: AT, updatedAt: AT, closedAt: null, weeks: 4, status, sessions: [], moves: [], completions: done.map((day) => ({ sessionId: 's', day, durationMin: 60, rpe: 5, planDay: null, pain: false })), ...patch }) as unknown as StoredAthlete['trainingBlocks'][number]
const gone = (area: DeletionMark['area'], id: string, n = 1): DeletionMark => ({ area, id, at: AT, n, gone: true })
const one = (patch: Partial<StoredAthlete> = {}): StoredAthlete => ({ ...emptyData().athletes[0], createdAt: AT, ...patch })
const ids = (list: { id: string }[]) => list.map((e) => e.id).sort()

test.describe('Dokument: drei Stände', () => {
  test('nur dort geändert kommt, nur hier geändert bleibt, beides ohne Rückfrage', () => {
    const base = one({ results: [result('r1'), result('r2')] })
    const mine = { ...base, results: [result('r1', 3100), result('r2')] }
    const theirs = { ...base, results: [result('r1'), result('r2', 3200)] }
    const m = mergeDocuments(mine, theirs, sharedDocument(base))
    expect(m.conflicts).toEqual([])
    for (const side of [m.local, m.server]) expect(side.results.map((r) => [r.id, r.score]).sort()).toEqual([['r1', 3100], ['r2', 3200]])
  })

  test('derselbe Eintrag auf beiden Seiten geändert: beide Fassungen bleiben, ein Mensch entscheidet', () => {
    const base = one({ results: [result('r1')] })
    const m = mergeDocuments({ ...base, results: [result('r1', 3100)] }, { ...base, results: [result('r1', 3200)] }, sharedDocument(base))
    expect(m.local.results[0].score).toBe(3100)
    expect(m.server.results[0].score, 'der Server wird nicht überschrieben').toBe(3200)
    expect(m.conflicts).toHaveLength(1)
    expect((m.conflicts[0].theirs as { score: number }).score).toBe(3200)
    expect(canKeepBoth(m.conflicts[0], m.local.results[0] as unknown as Entry)).toBe(true)
  })

  test('gelöscht gegen geändert ist ein Konflikt, gelöscht gegen unverändert nicht', () => {
    const base = one({ results: [result('r1')] })
    const deleted = { ...base, results: [], deletions: [gone('results', 'r1')] }
    const clean = mergeDocuments(deleted, base, sharedDocument(base))
    expect(clean.server.results).toEqual([])
    expect(clean.conflicts).toEqual([])
    const edited = { ...base, results: [result('r1', 3100)] }
    const here = mergeDocuments(deleted, edited, sharedDocument(base))
    expect(here.conflicts).toMatchObject([{ area: 'results', mineGone: true }])
    expect(here.server.results.map((r) => r.score)).toEqual([3100])
    const there = mergeDocuments(edited, deleted, sharedDocument(base))
    expect(there.local.results.map((r) => r.score)).toEqual([3100])
    expect(there.conflicts).toMatchObject([{ area: 'results', theirs: null, mineGone: false }])
  })

  test('gelöscht hier, Neues dort: beides gilt', () => {
    const base = one({ results: [result('r1')] })
    const m = mergeDocuments({ ...base, results: [], deletions: [gone('results', 'r1')] }, { ...base, results: [result('r1'), result('r3', 3300)] }, sharedDocument(base))
    expect(ids(m.local.results)).toEqual(['r3'])
    expect(ids(m.server.results)).toEqual(['r3'])
    expect(m.conflicts).toEqual([])
  })

  test('ein fehlender Eintrag ohne Löschmarke gilt nicht als gelöscht', () => {
    const base = one({ results: [result('r1')] })
    expect(ids(mergeDocuments({ ...base, results: [] }, base, sharedDocument(base)).local.results)).toEqual(['r1'])
  })

  test('zwei laufende Pläne: beide laufen weiter, keiner wird abgeschlossen; Erledigtes beider Geräte bleibt', () => {
    const base = one({ trainingBlocks: [block('p', 'active', [])] })
    const m = mergeDocuments({ ...base, trainingBlocks: [block('p', 'active', ['2026-12-01'])] }, { ...base, trainingBlocks: [block('p', 'active', ['2026-12-03']), block('q', 'active', [])] }, sharedDocument(base))
    expect(m.conflicts).toEqual([])
    for (const side of [m.local, m.server]) {
      expect(side.trainingBlocks.map((b) => b.status)).toEqual(['active', 'active'])
      expect(side.trainingBlocks[0].completions.map((c) => c.day).sort()).toEqual(['2026-12-01', '2026-12-03'])
    }
  })

  test('die Wahl des Menschen: einer läuft, der andere pausiert mit allen Einheiten', () => {
    const after = continueBlock([block('p', 'active', ['2026-12-01']), block('q', 'active', ['2026-12-02'])], 'q', LATER)
    expect(after.map((b) => [b.id, b.status])).toEqual([['p', 'paused'], ['q', 'active']])
    expect(after[0].completions).toHaveLength(1)
  })

  test('dieselbe Messung unter zwei Kennungen bleibt einmal, auf beiden Seiten dieselbe', () => {
    const a = mergeDocuments(one({ results: [result('x1')] }), one({ results: [result('x2')] }), {})
    const b = mergeDocuments(one({ results: [result('x2')] }), one({ results: [result('x1')] }), {})
    expect(ids(a.local.results)).toEqual(['x1'])
    expect(ids(b.local.results)).toEqual(['x1'])
    expect(ids(a.server.results)).toEqual(['x1'])
  })

  test('gleicher Wert zu verschiedenen Zeitpunkten: zwei Messungen, beide bleiben', () => {
    const later = { ...result('x2'), createdAt: '2026-12-01T10:05:00.000Z' }
    const m = mergeDocuments(one({ results: [result('x1')] }), one({ results: [later] }), {})
    expect(ids(m.local.results).sort()).toEqual(['x1', 'x2'])
    expect(ids(m.server.results).sort()).toEqual(['x1', 'x2'])
    expect(m.local.deletions).toEqual([])
  })

  test('zwei Gewichte am selben Tag sind ein Konflikt am Tag, kein stiller Verlust', () => {
    const m = mergeDocuments(one({ biometrics: [weight('a', 80)] }), one({ biometrics: [weight('b', 81)] }), {})
    expect(m.local.biometrics.map((b) => b.bodyWeightKg)).toEqual([80])
    expect(m.server.biometrics.map((b) => b.bodyWeightKg)).toEqual([81])
    expect(m.conflicts).toMatchObject([{ area: 'biometrics', fields: ['bodyWeightKg'] }])
  })

  test('eine Einwilligung, die nur dort steht, kommt an', () => {
    const base = one()
    const m = mergeDocuments(base, { ...base, consent: { grantedAt: AT, grantedBy: 'x', forMinor: false, withdrawnAt: null } }, sharedDocument(base))
    expect(m.local.consent.grantedAt).toBe(AT)
    expect(m.conflicts).toEqual([])
  })

  test('historische Bewertungen gehen unverändert durch — auch Referenzstempel und Alter am Messtag', () => {
    const stamped = result('r1', 3000, { ageYears: 17, metrics: { vo2max: 55.31 }, reference: { source: 'x', version: 3 } })
    const base = one({ results: [stamped] })
    const m = mergeDocuments({ ...base, notes: 'neu' }, { ...base, results: [stamped, result('r2')] }, sharedDocument(base))
    expect(m.local.results.find((r) => r.id === 'r1')).toEqual(stamped)
    expect(m.server.results.find((r) => r.id === 'r1')).toEqual(stamped)
  })

  test('zweimal dasselbe ändert nichts mehr', () => {
    const base = one({ results: [result('r1')] })
    const m = mergeDocuments({ ...base, name: 'Hier' }, { ...base, results: [result('r1'), result('r2', 3200)] }, sharedDocument(base))
    const again = mergeDocuments(m.local, m.server, sharedDocument(m.server))
    expect(hashOf(again.local)).toBe(hashOf(m.local))
    expect(hashOf(again.server)).toBe(hashOf(m.server))
    expect(changedInDocument(m.local, sharedDocument(m.server))).toEqual([])
  })
})

test.describe('Einen Konflikt entscheiden', () => {
  const base = one({ name: 'Ada', notes: 'alt', results: [result('r1')] })

  test('«Andere Version» übernimmt nur die strittigen Felder', () => {
    const m = mergeDocuments({ ...base, name: 'Hier', notes: 'eigene Notiz' }, { ...base, name: 'Dort' }, sharedDocument(base))
    expect(m.conflicts).toMatchObject([{ area: 'athlete', fields: ['name'] }])
    const taken = takeTheirs(m.conflicts[0], m.local as unknown as Entry)!
    expect(taken.name).toBe('Dort')
    expect(taken.notes).toBe('eigene Notiz')
  })

  test('nach «Meine Version» geht sie beim nächsten Vergleich ohne neue Frage hoch', () => {
    const theirs = { ...base, results: [result('r1', 3200)] }
    const m = mergeDocuments({ ...base, results: [result('r1', 3100)] }, theirs, sharedDocument(base))
    const settled = { ...m.base, 'results/r1': settleShared(m.conflicts[0], m.base['results/r1'])! }
    const next = mergeDocuments(m.local, theirs, settled)
    expect(next.conflicts).toEqual([])
    expect(next.server.results[0].score).toBe(3100)
  })

  test('«Beide behalten»: auf jedem Gerät dieselbe Kopie, ein Plan kommt pausiert dazu', () => {
    const c = { athleteId: 'a', area: 'trainingBlocks' as const, id: 'p', fields: ['core'], theirs: block('p', 'active', []) as unknown as Entry, mineGone: false, markN: 0, revision: null }
    expect(copyOf(c)).toEqual(copyOf(c))
    expect(copyOf(c).id).not.toBe('p')
    expect(copyOf(c).status).toBe('paused')
    expect(canKeepBoth({ ...c, area: 'biometrics' }, {}), 'zwei Gewichte am selben Tag ergeben keinen Sinn').toBe(false)
  })
})

test.describe('Zeitreihen', () => {
  const run = (own: StoredAthlete, rows: ReadRow[], base: SeriesBase = {}, full = false) => reconcileSeries(own, rows, base, [], { full, purgedThrough: 0 })

  test('Neues geht hoch, Unverändertes nicht, Gelöschtes als Löschung', () => {
    const meal = (patch: object = {}) => ({ id: 'm1', day: '2026-12-01', name: 'Reis', createdAt: AT, updatedAt: AT, ...patch }) as never
    const first = run(one({ meals: [meal()] }), [], {}, true)
    expect(first.pushes).toMatchObject([{ id: 'm1', expected: null }])
    const base: SeriesBase = { 'meals/m1': [7, first.pushes[0].shared!] }
    expect(run(one({ meals: [meal({ updatedAt: LATER })] }), [], base).pushes, 'nur der Zeitstempel ist keine Änderung').toEqual([])
    expect(run(one({ deletions: [gone('meals', 'm1')] }), [], base).pushes).toMatchObject([{ id: 'm1', value: null, expected: 7 }])
  })

  test('das Tagebuch gehört nicht hierher: Den Tag vergleicht `syncDays.ts`', () => {
    const own = one({ diary: [diary('d1', '2026-12-01', { weightKg: 80 })] })
    const plan = run(own, [], {}, true)
    expect(plan.pushes).toEqual([])
    expect(plan.local.diary).toBe(own.diary)
  })

  test('stripSeries und carriesSeries: das Dokument geht ohne Zeitreihen hoch', () => {
    const a = one({ diary: [diary('d1', '2026-12-01')], results: [result('r1')] })
    expect(stripSeries(a)).toMatchObject({ diary: [], workouts: [], decisions: [], meals: [] })
    expect(stripSeries(a).results).toBe(a.results)
    expect(a.diary).toHaveLength(1)
    expect(carriesSeries({ diary: [{ id: 'x' }] })).toBe(true)
    expect(carriesSeries({ diary: [], workouts: [], decisions: [], meals: [] })).toBe(false)
    expect(carriesSeries(null)).toBe(false)
  })
})

test.describe('Tagebuch: ein Tag ist der Datensatz', () => {
  const OWNER = 'konto-0001'
  const DAY = '2026-12-01'
  let n = 0
  type Row = { id: string; day: string }
  const row = (e: Row, revision: number, lists?: DayLists): DayRow => ({ id: e.id, revision, day: e.day, entry: e as unknown as Entry, lists: lists ?? listsOfRow(e as unknown as Entry, OWNER, revision), own: false })
  const grave = (id: string, revision: number): DayRow => ({ id, revision, day: DAY, entry: null, lists: {}, own: false })
  const run = (own: StoredAthlete, rows: DayRow[], base: SeriesBase = {}, full = false) =>
    reconcileDays(own, rows, base, { owner: OWNER, now: LATER, newId: () => `n${++n}`, full, purgedThrough: 0, visible: () => true })
  /** Ein Gerät mit diesem Tag, abgeglichen: sein Bestand, der gemeinsame Stand und die Zeile im Konto. */
  function synced(e: ReturnType<typeof diary>, revision: number) {
    const plan = run(one({ diary: [e], tage: null }), [], {}, true)
    const [push] = plan.pushes
    return { own: one({ diary: plan.diary, tage: plan.tage }), base: { [`diary/${push.id}`]: [revision, push.shared!] } as SeriesBase, there: row(push.value as never, revision, (push.value as Record<string, DayLists>)[LISTS]) }
  }
  /** Eine Eingabe, wie der Bestand sie einträgt. */
  const edit = (own: StoredAthlete, list: StoredAthlete['diary']): StoredAthlete => {
    const before: StoredData = { ...emptyData(), athletes: [own], activeAthleteId: own.id }
    return trackDays(before, markDeletions(before, { ...before, athletes: [{ ...own, diary: list }] }), () => `n${++n}`).athletes[0]
  }

  test('Neues geht hoch, Unverändertes nicht, ein gelöschter Tag als geleert', () => {
    const e = diary('d1', DAY, { weightKg: 80 })
    expect(run(one({ diary: [e], tage: null }), [], {}, true).pushes).toMatchObject([{ id: 'd1', expected: null }])
    const { own, base } = synced(e, 7)
    expect(run({ ...own, diary: [{ ...own.diary[0], updatedAt: LATER }] }, [], base).pushes, 'nur der Zeitstempel ist keine Änderung').toEqual([])
    expect(run(edit(own, []), [], base).pushes).toMatchObject([{ id: 'd1', value: { weightKg: null }, expected: 7 }])
  })

  test('derselbe Tag unter zwei Kennungen: hat das andere Gerät ihn schon zusammengeführt und entschieden, wird hier nicht noch einmal gefragt', () => {
    const { own, base, there } = synced(diary('x2', DAY, { weightKg: 80, note: 'gemeinsam' }), 7)
    const answered = enter(there.lists, 'weightKg', 81, there.lists.weightKg.live.map((x) => x.id), 'antwort')
    const rows = [row(diary('x1', DAY, { weightKg: 81, note: 'gemeinsam' }), 9, answered), grave('x2', 10)]
    const plan = run(own, rows, base)
    expect(plan.conflicts).toEqual([])
    expect(plan.diary.map((e) => [e.id, e.weightKg, e.note])).toEqual([['x1', 81, 'gemeinsam']])
    // Hat dieses Gerät seither selbst geändert, entscheidet weiter ein Mensch.
    expect(run(edit(own, [{ ...own.diary[0], weightKg: 82 }]), rows, base).conflicts).toMatchObject([{ id: 'x1', fields: ['weightKg'] }])
  })

  test('derselbe Tag unter zwei Kennungen, beide stehen noch da: was nur hier steht, gilt nicht als dort gelöscht', () => {
    const { own, base } = synced(diary('x2', DAY, { weightKg: 80 }), 7)
    const plan = run(own, [row(diary('x1', DAY, { steps: 9000 }), 9)], base)
    expect(plan.conflicts).toEqual([])
    expect(plan.diary.map((e) => [e.id, e.weightKg, e.steps])).toEqual([['x1', 80, 9000]])
  })

  test('die Uhr entscheidet nicht: die jüngere Änderung ohne Konflikt gilt, auch mit älterem Zeitstempel', () => {
    const { own, base, there } = synced(diary('d1', DAY, { weightKg: 80, updatedAt: LATER }), 7)
    const plan = run(own, [row(diary('d1', DAY, { weightKg: 81, updatedAt: '2020-01-01T00:00:00.000Z' }), 9, enter(there.lists, 'weightKg', 81, there.lists.weightKg.live.map((x) => x.id), 'dort'))], base)
    expect(plan.diary[0].weightKg).toBe(81)
    expect(plan.conflicts).toEqual([])
  })

  test('zwei Ergänzungen am selben Tag: beide bleiben', () => {
    const { own, base, there } = synced(diary('d1', DAY, { note: 'x' }), 1)
    const plan = run(edit(own, [{ ...own.diary[0], weightKg: 80 }]), [row(diary('d1', DAY, { note: 'x', sessions: [session('sB')] }), 2, enter(there.lists, 's:sB', session('sB'), [], 'dort'))], base)
    expect(plan.diary[0]).toMatchObject({ weightKg: 80, sessions: [{ id: 'sB' }], note: 'x' })
    expect(plan.pushes[0].value).toMatchObject({ weightKg: 80, sessions: [{ id: 'sB' }] })
    expect(plan.conflicts).toEqual([])
  })

  test('derselbe Tag auf zwei Geräten angelegt: ein Eintrag mit allem, auf beiden derselbe', () => {
    const plan = run(one({ diary: [diary('dB', DAY, { sessions: [session('sB')] })], tage: null }), [row(diary('dA', DAY, { weightKg: 80 }), 3)], {}, true)
    expect(plan.diary).toHaveLength(1)
    expect(plan.diary[0]).toMatchObject({ id: 'dA', weightKg: 80, sessions: [{ id: 'sB' }] })
  })

  test('dort von einer App ohne Listen gelöscht: unverändert geht mit, hier geändert wird gefragt', () => {
    const { own, base } = synced(diary('d1', DAY, { note: 'x' }), 1)
    expect(run(own, [grave('d1', 2)], base).diary).toEqual([])
    const kept = run(edit(own, [{ ...own.diary[0], note: 'y' }]), [grave('d1', 2)], base)
    expect(kept.diary.map((e) => e.note)).toEqual(['y'])
    expect(kept.conflicts).toMatchObject([{ area: 'diary', id: 'd1', theirs: null }])
  })
})

test.describe('Löschmarken', () => {
  const store = (a: StoredAthlete): StoredData => ({ ...emptyData(), athletes: [a], activeAthleteId: a.id })

  test('jede Löschung wird vorgemerkt, Zurückgeholtes hebt sie auf', () => {
    const full = store(one({ results: [result('r1')], diary: [diary('d1', '2026-12-01')] }))
    const less = markDeletions(full, store({ ...full.athletes[0], results: [], diary: [] }), AT)
    expect(less.athletes[0].deletions.map((m) => [m.area, m.id, m.gone])).toEqual([['results', 'r1', true], ['diary', 'd1', true]])
    const back = markDeletions(less, store({ ...less.athletes[0], results: [result('r1')] }), LATER)
    expect(back.athletes[0].deletions.find((m) => m.area === 'results')).toMatchObject({ n: 2, gone: false })
    expect(newerMark(back.athletes[0].deletions[0], less.athletes[0].deletions[0])).toBe(back.athletes[0].deletions[0])
  })

  test('ein gelöschter Athlet wird vorgemerkt; die Liste wächst nicht endlos', () => {
    const before = { ...emptyData(), athletes: [one({ id: 'a' }), one({ id: 'b' })] }
    expect(markDeletions(before, { ...before, athletes: [before.athletes[0]] }, AT).deletions).toMatchObject([{ area: 'person', id: 'b', gone: true }])
    expect(packMarks(Array.from({ length: DELETIONS_KEEP + 5 }, (_, i) => gone('results', `r${i}`)))).toHaveLength(DELETIONS_KEEP)
  })

  test('Schema 50 → 51: alles bleibt, Marken leer, «pausiert» ist gültig, nichts wird abgewiesen', () => {
    const old = JSON.parse(JSON.stringify(store(one({ results: [result('r1')] })))) as Record<string, unknown> & { athletes: Record<string, unknown>[] }
    old.version = 50
    delete old.deletions
    for (const a of old.athletes) delete a.deletions
    const up = parseStoredData(old)
    expect(CURRENT_SCHEMA_VERSION).toBeGreaterThanOrEqual(51)
    expect(up.report.rejected).toEqual([])
    expect(up.data!.deletions).toEqual([])
    expect(up.data!.athletes[0].deletions).toEqual([])
    expect(ids(up.data!.athletes[0].results)).toEqual(['r1'])
    expect(parseAthlete({ id: 42 })).toBeNull()
  })
})

test.describe('Eine Sicherung zurückspielen', () => {
  const data = (a: Partial<StoredAthlete>): StoredData => {
    const athlete = one({ name: 'Ada', ...a })
    return { ...emptyData(), athletes: [athlete], activeAthleteId: athlete.id }
  }
  const stateOf = (plan: ReturnType<typeof planRestore>, id: string) => plan.items.find((i) => i.id === id)?.state

  test('die Vorschau trennt neu, geändert, unverändert, gelöscht und mögliche Konflikte', () => {
    const now = data({
      results: [result('gleich'), result('anders', 3100), result('nurHier', 3400)],
      diary: [diary('d1', '2026-12-01', { note: 'danach', updatedAt: LATER })],
      deletions: [gone('results', 'weg')],
    })
    const backup = data({ results: [result('gleich'), result('anders', 3000), result('weg', 2900), result('neu', 3300)], diary: [diary('d1', '2026-12-01', { note: 'davor' })] })
    const plan = planRestore(now, backup, { createdAt: '2026-12-05T00:00:00.000Z' })
    expect(stateOf(plan, 'gleich')).toBe('same')
    expect(stateOf(plan, 'anders')).toBe('changed')
    expect(stateOf(plan, 'weg')).toBe('deleted')
    expect(stateOf(plan, 'neu')).toBe('new')
    expect(stateOf(plan, 'd1')).toBe('conflict')

    const chosen = defaultSelection(plan)
    const { data: next, applied } = applyRestore(now, backup, plan, chosen, LATER)
    expect(ids(next.athletes[0].results), 'Gelöschtes bleibt weg, Neueres bleibt').toEqual(['anders', 'gleich', 'neu', 'nurHier'])
    expect(next.athletes[0].results.find((r) => r.id === 'anders')!.score).toBe(3100)
    expect(next.athletes[0].diary[0].note).toBe('danach')
    expect(applied).toHaveLength(1)
  })

  test('Gelöschtes kommt nur mit ausdrücklicher Auswahl zurück', () => {
    const now = data({ results: [result('r1')], deletions: [gone('results', 'weg')] })
    const backup = data({ results: [result('r1'), result('weg', 2900)] })
    const plan = planRestore(now, backup, { createdAt: AT })
    expect(defaultSelection(plan).size).toBe(0)
    const all = new Set(plan.items.map((i) => i.key))
    expect(ids(applyRestore(now, backup, plan, all, LATER).data.athletes[0].results)).toEqual(['r1', 'weg'])
  })

  test('rückgängig: alles wie vorher, seither Geändertes bleibt', () => {
    const now = data({ results: [result('r1', 3100)] })
    const backup = data({ results: [result('r1', 3000), result('r2', 2900), result('r3', 2800)] })
    const plan = planRestore(now, backup, { createdAt: AT })
    const { data: next, applied } = applyRestore(now, backup, plan, new Set(plan.items.map((i) => i.key)), LATER)
    expect(hashOf(undoRestore(next, now, applied).data.athletes)).toBe(hashOf(now.athletes))
    const touched = { ...next, athletes: [{ ...next.athletes[0], results: next.athletes[0].results.map((r) => (r.id === 'r2' ? { ...r, score: 1 } : r)) }] }
    const undo = undoRestore(touched, now, applied)
    expect(undo).toMatchObject({ undone: 2, kept: 1 })
    expect(undo.data.athletes[0].results.map((r) => [r.id, r.score]).sort()).toEqual([['r1', 3100], ['r2', 1]])
  })

  test('ein zurückgespielter Plan schliesst den laufenden nicht ab: er kommt pausiert dazu', () => {
    const now = data({ trainingBlocks: [block('p', 'active', [])] })
    const backup = data({ trainingBlocks: [block('q', 'active', ['2026-12-01'])] })
    const plan = planRestore(now, backup, { createdAt: AT })
    const next = applyRestore(now, backup, plan, defaultSelection(plan), LATER).data
    expect(next.athletes[0].trainingBlocks.map((b) => [b.id, b.status])).toEqual([['p', 'active'], ['q', 'paused']])
  })

  test('aus einem anderen Konto: zwei Menschen unter einer Kennung bleiben zwei', () => {
    const now = data({ results: [result('r1')] })
    const backup = data({ name: 'Bea', createdAt: '2026-01-01T00:00:00.000Z', results: [result('r9', 2500)] })
    const split = separatePersons(now, backup, () => 'neu')
    const plan = planRestore(now, split, { createdAt: AT })
    const next = applyRestore(now, split, plan, defaultSelection(plan), LATER).data
    expect(next.athletes.map((a) => [a.id, a.name, ids(a.results)])).toEqual([[now.athletes[0].id, 'Ada', ['r1']], ['neu', 'Bea', ['r9']]])
    expect(entriesOf(next.athletes[0], 'results').size).toBe(1)
  })

  /** `athlete-1`, wie ihn jeder frische Bestand hat; mit `patch` ist das Profil ausgefüllt, mehr trägt er nicht. */
  const profileOnly = (patch: object = {}, createdAt = AT): StoredAthlete => one({ createdAt, profile: { ...emptyData().athletes[0].profile, ...patch } })
  const store = (...athletes: StoredAthlete[]): StoredData => ({ ...emptyData(), athletes, activeAthleteId: athletes[0].id })
  const ADA = { sex: 'female', birthDate: '1999-04-01' }

  test('ein Athlet mit nur einem Profil steht auf einem frischen Gerät als eigener in der Vorschau und kommt mit', () => {
    const now = emptyData()
    const backup = store(profileOnly(ADA), one({ id: 'b2', name: 'Bea', results: [result('r1')] }))
    const plan = planRestore(now, backup, { createdAt: AT })
    expect(plan.items.map((i) => [i.area, i.id, i.state])).toEqual([['person', 'athlete-1', 'new'], ['person', 'b2', 'new']])
    const { data: next, applied } = applyRestore(now, backup, plan, defaultSelection(plan), LATER)
    expect(next.athletes.map((a) => a.id)).toEqual(['athlete-1', 'b2'])
    expect(next.athletes[0].profile).toMatchObject(ADA)
    expect(hashOf(undoRestore(next, now, applied).data.athletes)).toBe(hashOf(now.athletes))
  })

  test('aus einem anderen Konto: auch ein reines Profil ist ein Mensch und wird nicht zur Änderung am eigenen', () => {
    const now = store(profileOnly({ sex: 'male', birthDate: '1985-02-03' }))
    const backup = store(profileOnly(ADA, '2026-01-01T00:00:00.000Z'), one({ id: 'b2', name: 'Bea', results: [result('r9')] }))
    const split = separatePersons(now, backup, () => 'neu')
    const plan = planRestore(now, split, { createdAt: AT })
    expect(plan.items.map((i) => [i.area, i.id, i.state])).toEqual([['person', 'neu', 'new'], ['person', 'b2', 'new']])
    const next = applyRestore(now, split, plan, new Set(plan.items.map((i) => i.key)), LATER).data
    expect(next.athletes.map((a) => [a.id, a.profile.birthDate])).toEqual([['athlete-1', '1985-02-03'], ['neu', '1999-04-01'], ['b2', null]])
  })
})

/** Der Abgleich hat mehrere Geräte zusammengeführt: die Liste ist länger, als ein Gerät allein sie führte. */
test.describe('Obergrenzen: Zusammengeführtes fällt nicht durch Kürzen heraus', () => {
  const at = (i: number) => new Date(Date.UTC(2026, 0, 1) + i * 60_000).toISOString()
  const many = <T,>(n: number, make: (i: number) => object): T[] => Array.from({ length: n }, (_, i) => make(i) as T).reverse()
  type Motion = Parameters<typeof keepMotionEntries>[1]
  type Calibration = Parameters<typeof keepCalibrations>[1]
  type Reference = Parameters<typeof keepReferences>[1]
  const motion = (i: number) => ({ id: `m${i}`, measuredAt: at(i) })
  const calibration = (view: string) => (i: number) => ({ id: `${view}${i}`, view, createdAt: at(i) })
  const reference = (i: number) => ({ id: `r${i}`, rule: `rule_${i}`, view: 'side', model: null, createdAt: at(i) })

  test('Bewegungsaufnahmen: nach 260 zusammengeführten löscht die nächste Aufnahme keine', () => {
    const list = many<Motion>(260, motion)
    const next = keepMotionEntries(list, motion(300) as Motion)
    expect(next).toHaveLength(261)
    expect(next[0].id).toBe('m300')
    // Auf einem einzelnen Gerät verdrängt die neue wie bisher die älteste.
    const full = keepMotionEntries(many<Motion>(MOTION_ENTRIES_MAX, motion), motion(300) as Motion)
    expect([full.length, full[0].id, full.at(-1)!.id]).toEqual([MOTION_ENTRIES_MAX, 'm300', 'm1'])
  })

  test('Kalibrierungen und Referenzen: dasselbe', () => {
    const side = many<Calibration>(CALIBRATION_PER_VIEW + 2, calibration('side'))
    expect(keepCalibrations(side, calibration('side')(9) as Calibration)).toHaveLength(CALIBRATION_PER_VIEW + 3)
    // Je Ansicht für sich: die zusammengeführte Seitenansicht hebt die Grenze der Frontansicht nicht auf.
    const front = many<Calibration>(CALIBRATION_PER_VIEW, calibration('front'))
    expect(keepCalibrations([...side, ...front], calibration('front')(9) as Calibration).map((c) => c.id).sort()).toEqual(['front1', 'front2', 'front9', 'side0', 'side1', 'side2', 'side3', 'side4'])
    expect(keepReferences(many<Reference>(REFERENCE_MAX + 6, reference), reference(99) as Reference)).toHaveLength(REFERENCE_MAX + 7)
    expect(keepReferences(many<Reference>(REFERENCE_MAX, reference), reference(99) as Reference)).toHaveLength(REFERENCE_MAX)
  })
})

test.describe('Ungesendetes beim Wechsel des Bestands', () => {
  const day = { id: 't1', title: 'Test', plannedOn: '2026-12-15' } as unknown as StoredData['testDays'][number]
  const team = (patch: Partial<StoredAthlete> = {}): StoredData => ({ ...emptyData(), athletes: [one({ name: 'Bea', results: [result('r1')], workouts: [], ...patch })] })

  test('fehlt der gemeinsame Stand, zählt nur, was nach dem letzten Abgleich entstand', () => {
    const store = team({ results: [result('r1'), result('r2', 3100, { createdAt: LATER })], diary: [diary('d1', '2026-12-01'), diary('d2', '2026-12-02', { weightKg: 80, updatedAt: LATER })] })
    const since = '2026-12-05T00:00:00.000Z'
    const kept = unsentOnly(store, null, { since })!
    expect([kept.count, ids(kept.data.athletes[0].results), ids(kept.data.athletes[0].diary)]).toEqual([2, ['r2'], ['d2']])
    expect(unsentOnly(team(), null, { since })).toBeNull()
    expect(unsentOnly(team({ createdAt: LATER }), null, { since })!.count, 'ein danach angelegter Athlet ganz').toBe(2)
    expect(unsentOnly(store, null, { since: null }), 'nie abgeglichen: nichts bestimmbar').toBeNull()
    // Der eigene Bestand ohne gemeinsamen Stand bleibt ganz.
    expect(unsentOnly(store, null)!.count).toBe(5)
  })

  test('Testtage stehen auf keinem Server: sie sind immer dabei, auch ohne Athleten', () => {
    const kept = unsentOnly({ ...team(), testDays: [day] }, null, { since: LATER })!
    expect([kept.count, kept.data.testDays.map((d) => d.id), kept.data.athletes.length]).toEqual([1, ['t1'], 1])
    expect(JSON.stringify(kept.data)).not.toContain('Bea')
  })
})

test.describe('Gesundheitsnahe Angaben zurückhalten', () => {
  const observation = (id: string, key: string) => ({ id, key, observedAt: AT, value: 50, device: '', note: '', createdAt: AT }) as unknown as StoredAthlete['observations'][number]
  const there = one({
    profile: { ...emptyData().athletes[0].profile, restingHr: 52 },
    biometrics: [{ ...weight('a', 80, '2026-12-20'), bodyFatPercent: 14 }, { ...weight('b', 0, '2026-12-19'), bodyWeightKg: null, restingHr: 50 }, weight('c', 79, '2026-12-18')],
    observations: [observation('o1', 'hrv_rmssd_ms'), observation('o2', 'y_balance_composite'), observation('o3', 'hrv_rmssd_ms')],
  })
  const seen = athleteWithoutSensitive(there)

  test('ohne eigene Änderung entsteht kein Unterschied: es wird nichts geschrieben', () => {
    expect(seen.biometrics.map((b) => b.measuredOn), 'ein Körperwert nur mit Ruhepuls ist hier keiner').toEqual(['2026-12-20', '2026-12-18'])
    expect(keepHidden(there, seen)).toEqual(there)
    expect(adoptRemote(there, seen, false)).toEqual(there)
  })

  test('Geändertes und Gelöschtes gilt, das Zurückgehaltene daran bleibt', () => {
    const next = keepHidden(there, {
      ...seen,
      biometrics: [weight('c', 78, '2026-12-18')],
      observations: [observation('neu', 'y_balance_composite')],
      deletions: [gone('biometrics', '2026-12-20'), gone('observations', 'o1'), gone('observations', 'o2')],
    })
    expect(next.biometrics.map((b) => [b.measuredOn, b.bodyWeightKg, b.bodyFatPercent, b.restingHr])).toEqual([['2026-12-20', null, 14, null], ['2026-12-19', null, null, 50], ['2026-12-18', 78, null, null]])
    expect(ids(next.observations)).toEqual(['neu', 'o1', 'o3'])
    expect(next.deletions.map((m) => m.id), 'was noch dasteht, ist nicht als gelöscht vermerkt').toEqual(['o2'])
  })

  test('nur der ausdrückliche Widerruf räumt, nur im eigenen Bestand, einmal', () => {
    expect(sensitiveRule('granted', false, false)).toBe('with')
    expect(sensitiveRule('withdrawn', true, false)).toBe('strip')
    expect(sensitiveRule('withdrawn', true, true)).toBe('hold')
    for (const own of [true, false]) for (const answer of ['none', null] as const) expect(sensitiveRule(answer, own, false)).toBe('hold')
    expect(sensitiveRule('withdrawn', false, false)).toBe('hold')
  })
})
