import { expect, test } from '@playwright/test'
import { directionOf } from '../src/data/metricDirection'
import { compareToEntry, REFERENCES } from '../src/data/references'
import { lookupCandidate } from '../src/domain/benchmark'
import { rateResult } from '../src/domain/rating'
import {
  ageAt, percentileShort, ratingFromBand, referenceStampOf, ruleIdOf, selectForResult, selectReferences, subjectOf,
  type RatingContext, type SubjectContext,
} from '../src/domain/referenceSelection'
import { radarProfile } from '../src/lib/scoring'
import { mitSjftKlassen, VO2_POPULATION, withReference } from './referenceFixture'
import { resultsToCsv } from '../src/lib/export/csv'
import { CURRENT_SCHEMA_VERSION, emptyData, MIGRATIONS, parseStoredData } from '../src/lib/store/schema'
import type { StoredResult } from '../src/lib/store/localStore'
import { revisedVersionOf } from '../src/domain/protocolRevision'

/** Umbau Welle 1: Beispiele 1–8 des Datenvertrags, Auswahl, Alter, Migration. Reine Fachlogik, fiktive Daten. */

const result = (testSlug: string, metrics: Record<string, number>, over: Partial<StoredResult> = {}): StoredResult =>
  ({
    id: 'r1', testSlug, performedAt: '2026-05-01T09:00:00.000Z', values: {}, metrics, score: Object.values(metrics)[0],
    protocol: { version: revisedVersionOf(testSlug), invalidAttempts: [] },
    bodyWeightKg: 75, ageYears: 25, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null,
    createdAt: '2026-05-01T09:00:00.000Z', ...over,
  }) as StoredResult
const ctx = (disciplineIds: string[] = [], over: Partial<RatingContext> = {}): RatingContext => ({ sex: 'male', birthDate: null, disciplineIds, ...over })
const SJFT = 'special_judo_fitness_test'
const asOf = new Date('2026-06-01T00:00:00Z')
const axis = (results: StoredResult[], mode: 'population' | 'personal_best', id: string, sport: string | null, context?: RatingContext) =>
  radarProfile(results, mode, asOf, sport, context).find((a) => a.axisId === id)

test('1: Richtung je Kennzahl', () => {
  expect(directionOf(SJFT, 'totalThrows')).toBe('higher_is_better')
  expect(directionOf(SJFT, 'sjft_index')).toBe('lower_is_better')
  expect(directionOf('farmers_carry', 'load_relative')).toBe('higher_is_better')
  expect(directionOf('swim_incremental', 'strokeLengthM')).toBe('higher_is_better')
  expect(directionOf('wingate_30s', 'fatigue_index_percent')).toBe('lower_is_better')
  expect(directionOf('cooper_12min', 'vo2max_ml_kg_min')).toBe('higher_is_better')
  expect(directionOf('row_2000m', 'avg_power_w')).toBe('higher_is_better')
})

test('2: Eigenvergleich nimmt die grösste Wurfzahl als Bestleistung', () => {
  const list = [
    result(SJFT, { totalThrows: 26 }, { id: 'a', performedAt: '2026-03-01T09:00:00.000Z' }),
    result(SJFT, { totalThrows: 30 }, { id: 'b', performedAt: '2026-04-01T09:00:00.000Z' }),
  ]
  expect(axis(list, 'personal_best', 'power', null)?.score).toBe(100)
})

test('3 und 4: Bänder sind nicht invertiert', () => {
  const zurueck = mitSjftKlassen()
  // SJFT-Metaanalyse, Junioren 18–20: Würfe grösser besser, Index kleiner besser.
  const judo = (metrics: Record<string, number>) => rateResult(result(SJFT, metrics, { ageYears: 19 }), ctx(['judo'])).level
  expect(judo({ totalThrows: 20 })).toBe('weak')
  expect(judo({ totalThrows: 31 })).toBe('elite')
  expect(judo({ sjft_index: 11 })).toBe('elite')
  expect(judo({ sjft_index: 16 })).toBe('weak')
  zurueck()
  // SWFT: Fremdvergleich gesperrt (Quelle: Puppe, App: Partner) — keine Stufe, aber der Grund.
  const swft = rateResult(result('special_wrestling_fitness_test', { swft_index: 9 }), ctx(['wrestling']))
  expect(swft.level).toBeNull()
  expect(swft.gap).toBe('comparison_locked')
})

test('5: ohne Alter keine Altersgruppe und kein Ersatzwert', () => {
  const r = result('plank_hold', { durationSeconds: 60 }, { values: { stopRule: 2 }, ageYears: null })
  const selection = selectForResult(r, ctx())
  expect(selection.primary).toBeNull()
  expect(selection.gap).toBe('no_age')
  expect(selection.excluded.age_unknown).toBeGreaterThan(0)
})

test('6: ohne Geschlecht keine geschlechtsgetrennte Gruppe', () => {
  for (const sex of [null, 'other'] as const) {
    const selection = selectReferences('grip_strength', { gripKg: 18, posture: 1 }, { sex, ageYears: 10, disciplineIds: [] })
    expect(selection.all).toEqual([])
    expect(selection.excluded.sex_unknown).toBeGreaterThan(0)
    // Eine Gruppe über beide Geschlechter bleibt.
    const neutral = withReference(VO2_POPULATION, () =>
      selectReferences('cooper_12min', { vo2max_ml_kg_min: 45 }, { sex, ageYears: 25, disciplineIds: ['karate'] }))
    expect(neutral.all.map((c) => c.comparison.entry.sex)).toEqual(['all'])
  }
})

test('7: Ergebnis, Radar, Bericht und CSV nennen dieselbe Regel und dasselbe Perzentil', () => {
  const context = ctx(['fencing'])
  const r = result('grip_strength', { gripKg: 35 })
  // Modellgruppe zum Nachstellen; im Bestand steht keine mit Mittelwert und Streuung.
  withReference({ testSlug: 'grip_strength', metricKey: 'gripKg', method: 'mean_sd', mean: 33, sd: 9, disciplineIds: ['fencing'], cohortLabel: { de: 'Prüfgruppe Fechten', en: 'Test group fencing' } }, () => {
  const rating = rateResult(r, context)
  const candidate = lookupCandidate(r, context)!
  expect(ruleIdOf(rating.comparison!.entry)).toBe(candidate.ruleId)
  expect(axis([r], 'population', 'max_strength', null, context)?.score).toBe(Math.round(candidate.comparison.percentile! * 10) / 10)
  const data = emptyData().athletes[0]
  data.profile = { ...data.profile, sex: 'male', disciplineId: 'fencing' }
  data.results = [{ ...r, protocol: {} as StoredResult['protocol'], context: {} as StoredResult['context'] }]
  const csv = resultsToCsv({ ...data, branding: emptyData().branding } as Parameters<typeof resultsToCsv>[0], 'de')
  expect(csv).toContain(candidate.ruleId)
  expect(csv).toContain(String(candidate.comparison.percentile))
  expect(csv).toContain('Prüfgruppe Fechten')
  expect(csv).toContain(',model,')
  expect(percentileShort(candidate.comparison)).toMatch(/^≈P\d+$/)
  })
})

test('8: Alter zum Messdatum, nicht zum heutigen Tag', () => {
  const zurueck = mitSjftKlassen()
  // Gespeichert 22 (Senioren), am Messdatum 19 (Junioren 18–20).
  const r = result(SJFT, { sjft_index: 12 }, { performedAt: '2023-06-01T09:00:00.000Z', ageYears: 22 })
  const context = ctx(['judo'], { birthDate: '2004-01-15' })
  expect(subjectOf(r, context).ageYears).toBe(19)
  expect(rateResult(r, context).comparison?.entry.ageMax).toBe(21)
  zurueck()
  expect(r.ageYears).toBe(22)
})

test('Alter: Geburtstag, Schaltjahr, Zukunft, unvollständig, Bereichsende', () => {
  expect(ageAt('2008-05-02', '2026-05-01T12:00:00Z')).toBe(17)
  expect(ageAt('2008-05-01', '2026-05-01T12:00:00Z')).toBe(18)
  expect(ageAt('2008-02-29', '2026-02-28T12:00:00Z')).toBe(17)
  expect(ageAt('2008-02-29', '2026-03-01T12:00:00Z')).toBe(18)
  expect(ageAt('2030-01-01', '2026-05-01T12:00:00Z')).toBeNull()
  for (const bad of [null, '', '2008', '2008-13-01', '2007-02-29']) expect(ageAt(bad, '2026-05-01T12:00:00Z')).toBeNull()
})

test('SJFT: Junioren bis einschliesslich 21, Senioren ab 22, wie die Quelle', () => {
  const zurueck = mitSjftKlassen()
  const sjft = (ageYears: number | null, values: Record<string, number>, over: Partial<SubjectContext> = {}) =>
    selectReferences(SJFT, values, { sex: 'male', ageYears, disciplineIds: ['judo'], ...over })
  for (const [kennzahl, wert] of [['sjft_index', 11.5], ['totalThrows', 28]] as const) {
    const wen = (age: number | null, over: Partial<SubjectContext> = {}) => sjft(age, { [kennzahl]: wert }, over).all.map((c) => c.ruleId)
    const [junior, senior] = [[`sjft-meta-${kennzahl}-male-junior`], [`sjft-meta-${kennzahl}-male-senior`]]
    expect([20, 21, 22].map((age) => wen(age)), kennzahl).toEqual([junior, junior, senior])
    // Untere Grenze 18: Annahme der App, die Quelle nennt keine.
    expect([17, 18].map((age) => wen(age)), kennzahl).toEqual([[], junior])
    // Nur in der Gruppe der Quelle: männliche Judoka.
    expect([wen(21, { sex: 'female' }), wen(21, { disciplineIds: ['wrestling'] }), wen(null)], kennzahl).toEqual([[], [], []])
  }
  // Die Zuordnung ändert das Ergebnis: 28 Würfe sind bei den Junioren noch «good», bei den Senioren auch; 29 trennt sie.
  const stufe = (age: number, totalThrows: number) => sjft(age, { totalThrows }).primary?.comparison.band
  expect([20, 21, 22].map((age) => stufe(age, 29))).toEqual([stufe(18, 29), stufe(18, 29), stufe(40, 29)])
  expect(stufe(21, 29)).not.toEqual(stufe(22, 29))
  // Es zählt das vollendete Lebensjahr am Messtag: am 22. Geburtstag wechselt die Gruppe.
  expect([ageAt('2004-05-02', '2026-05-01T12:00:00Z'), ageAt('2004-05-01', '2026-05-01T12:00:00Z')]).toEqual([21, 22])
  // Der Name der Gruppe nennt keine Wettkampfklasse.
  for (const e of REFERENCES.filter((r) => r.testSlug === SJFT)) expect(`${e.cohortLabel.de} ${e.cohortLabel.en}`).not.toMatch(/U ?21/)
  zurueck()
})

test('Auswahl ist von der Dateireihenfolge unabhängig', () => {
  const subjects = ['mma', 'judo', 'wrestling', 'karate', 'bjj', 'fencing'].map((d) => ({ sex: 'male' as const, ageYears: 25, disciplineIds: [d] }))
  const cases: [string, Record<string, number>][] = [
    ['cooper_12min', { distanceM: 2600, vo2max_ml_kg_min: 50 }],
    [SJFT, { sjft_index: 12, totalThrows: 27 }],
    ['grip_strength', { gripKg: 50 }],
    ['countermovement_jump', { jumpHeightCm: 35 }],
  ]
  const snapshot = () => JSON.stringify(subjects.flatMap((s) => cases.map(([slug, v]) => {
    const sel = selectReferences(slug, v, s)
    return [sel.primary?.ruleId, sel.percentile?.ruleId, sel.all.map((c) => c.ruleId)]
  })))
  const before = snapshot()
  const original = [...REFERENCES]
  try {
    for (let seed = 1; seed <= 20; seed++) {
      let x = seed
      for (let i = REFERENCES.length - 1; i > 0; i--) {
        x = (x * 48271) % 2147483647
        const j = x % (i + 1)
        ;[REFERENCES[i], REFERENCES[j]] = [REFERENCES[j], REFERENCES[i]]
      }
      expect(snapshot()).toBe(before)
    }
  } finally {
    REFERENCES.splice(0, REFERENCES.length, ...original)
  }
})

test('Regelkennungen sind eindeutig', () => {
  expect(new Set(REFERENCES.map(ruleIdOf)).size).toBe(REFERENCES.length)
})

test('Perzentile nur im belegten Bereich, nie P0 oder P100', () => {
  for (const entry of REFERENCES.filter((e) => e.method === 'percentiles' || e.method === 'mean_sd')) {
    for (const value of [0.001, 1e6]) {
      const hit = compareToEntry(entry, value, 'higher_is_better')
      if (entry.method === 'percentiles') expect(hit.percentile).toBeNull()
      else {
        expect(hit.percentile!).toBeGreaterThanOrEqual(1)
        expect(hit.percentile!).toBeLessThanOrEqual(99)
      }
    }
  }
})

test('Stufe einer Bandtabelle folgt der Richtung der Kennzahl', () => {
  const zurueck = mitSjftKlassen()
  let geprueft = 0
  for (const entry of REFERENCES.filter((e) => e.method === 'bands')) {
    const levels = entry.bands!.map((band) => ['weak', 'average', 'good', 'very_good', 'elite'].indexOf(ratingFromBand({ entry, band, percentile: null, sdFromMean: null, percentOfAnchor: null, percentFromMedian: null, shown: null })!))
    const slug = entry.testSlug
    const sign = directionOf(slug, entry.metricKey) === 'higher_is_better' ? 1 : -1
    for (let i = 1; i < levels.length; i++) expect((levels[i] - levels[i - 1]) * sign, `${slug} ${entry.metricKey}`).toBeGreaterThanOrEqual(0)
    geprueft++
    // Mehr Bänder als Stufen dürfen sich eine Stufe teilen; die Enden nicht.
    expect((levels.at(-1)! - levels[0]) * sign).toBeGreaterThan(0)
  }
  zurueck()
  expect(geprueft).toBe(4)
})

test('Schema 50: Referenzstempel, Wiederholung und Rückweg', () => {
  expect(CURRENT_SCHEMA_VERSION).toBeGreaterThanOrEqual(50)
  const old = emptyData() as any
  old.version = 49
  const stored = result(SJFT, { sjft_index: 12 }, { ageYears: 25 })
  old.athletes[0].results = [stored]
  const original = JSON.parse(JSON.stringify(old))
  const up = parseStoredData(old).data!
  expect(up.version).toBe(CURRENT_SCHEMA_VERSION)
  expect(old).toEqual(original)
  expect(up.athletes[0].results[0].metrics).toEqual(stored.metrics)
  expect(up.athletes[0].results[0].reference ?? null).toBeNull()
  // Wiederholung: ein zweiter Durchlauf ändert nichts.
  expect(parseStoredData(JSON.parse(JSON.stringify(up))).data).toEqual(up)
  // Mit Stempel: bleibt beim Lesen erhalten.
  const zurueck = mitSjftKlassen()
  const stamp = referenceStampOf(up.athletes[0].results[0] as StoredResult, ctx(['judo']))!
  zurueck()
  expect(stamp.ruleId).toContain('sjft_index')
  up.athletes[0].results[0].reference = stamp
  const again = parseStoredData(JSON.parse(JSON.stringify(up))).data!
  expect(again.athletes[0].results[0].reference).toEqual(stamp)
  // Rückweg: ohne Stempel und mit alter Versionsnummer steht wieder der Ausgangsbestand da.
  const down = JSON.parse(JSON.stringify(again))
  down.version = 49
  delete down.athletes[0].results[0].reference
  expect(parseStoredData(down).data).toEqual(parseStoredData(original).data)
  // Ein neuerer Bestand wird nicht angefasst.
  expect(parseStoredData({ ...again, version: CURRENT_SCHEMA_VERSION + 1 }).report.fromNewerVersion).toBe(true)
})

test('Schema 50: 300 Wiederholungen und leeres Gewicht bleiben; Art nur bei eindeutiger Herkunft berichtigt', () => {
  const old = emptyData() as any
  old.version = 49
  const a = old.athletes[0]
  const set = { id: 's', weightKg: 0, reps: 8, rir: null }
  a.workouts = [{ id: 'w', day: '2026-01-01', title: 't', exercises: [{ id: 'e', exerciseKey: 'custom', customName: 'x', sets: [set] }], durationMin: null, rpe: null, diarySessionId: null, note: '', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }]
  const before = parseStoredData({ ...old, version: 50 }).data!
  const up = parseStoredData(old).data!
  // Eine alte 0 bleibt 0.
  expect(up.athletes[0].workouts[0].exercises[0].sets[0].weightKg).toBe(0)
  expect(up).toEqual(before)
  const next = JSON.parse(JSON.stringify(up))
  next.athletes[0].workouts[0].exercises[0].sets = [{ ...set, weightKg: null, reps: 300 }]
  const read = parseStoredData(next)
  expect(read.report.rejected).toEqual([])
  expect(read.data!.athletes[0].workouts[0].exercises[0].sets[0]).toMatchObject({ weightKg: null, reps: 300 })
})

test('Migration 49 → 50 berichtigt nur eindeutige Ausdauer-Einträge, auf einer Kopie', () => {
  const migrate = MIGRATIONS.find((m) => m.from === 49)!
  const old = {
    version: 49,
    athletes: [{
      trainingBlocks: [{ sessions: [{ id: 'a', primaryIntent: 'THRESHOLD' }], completions: [{ sessionId: 'a', diarySessionId: 'd1' }] }],
      diary: [{ sessions: [{ id: 'd1', kind: 'strength', note: 'plan:a' }, { id: 'd2', kind: 'strength', note: 'frei' }] }],
    }],
  }
  const original = JSON.parse(JSON.stringify(old))
  const up = migrate.run(old)
  expect(up.athletes[0].diary[0].sessions.map((s: { kind: string }) => s.kind)).toEqual(['endurance', 'strength'])
  expect(old).toEqual(original)
  expect(migrate.run(up)).toEqual(up)
})

test('Schema 50: 250 Teilnehmende je Testtag laden', () => {
  const store = emptyData() as any
  store.testDays = [{ id: 'd', plannedOn: '2026-05-01', athleteIds: Array.from({ length: 250 }, (_, i) => `a${i}`), createdAt: '2026-05-01T09:00:00.000Z' }]
  const read = parseStoredData(store)
  expect(read.report.rejected).toEqual([])
  expect(read.data!.testDays[0]?.athleteIds).toHaveLength(250)
})

test('Schema 50: Eigenprofil markiert, Abwesende und Ausgelassene, auf einer Kopie', () => {
  const migrate = MIGRATIONS.find((m) => m.from === 49)!
  const old = { version: 49, athletes: [{ id: 'athlete-1', name: ' ' }, { id: 'athlete-1', name: 'Alex' }, { id: 'xyz', name: '' }] }
  const original = JSON.parse(JSON.stringify(old))
  expect(migrate.run(old).athletes.map((a: { isSelf: boolean }) => a.isSelf)).toEqual([true, false, false])
  expect(old).toEqual(original)

  const store = emptyData() as any
  expect(store.athletes[0].isSelf).toBe(true)
  store.testDays = [{ id: 'd', plannedOn: '2026-05-01', absentIds: ['a'], skipped: [{ athleteId: 'b', testSlug: 'cooper_12min' }], createdAt: '2026-05-01T09:00:00.000Z' }]
  const read = parseStoredData(store)
  expect(read.report.rejected).toEqual([])
  expect(read.data!.testDays[0]).toMatchObject({ absentIds: ['a'], skipped: [{ athleteId: 'b', testSlug: 'cooper_12min' }] })
})
