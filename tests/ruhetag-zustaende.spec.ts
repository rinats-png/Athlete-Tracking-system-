import { expect, test } from '@playwright/test'
import { cockpitOverview } from '../src/domain/cockpit'
import { isRpeMissing, knownDayLoad, sessionLoad, trainingDayState, loadDiary } from '../src/domain/diary'
import { loadSummary } from '../src/domain/load'
import { mondayBrief } from '../src/domain/mondayBrief'
import { computeRunMetrics } from '../src/domain/runMetrics'
import { weekReview } from '../src/domain/weekReview'
import { weeksAgainstTarget } from '../src/domain/weeklyPlan'
import { emptyAthlete, emptyData, parseStoredData } from '../src/lib/store/schema'
import type { StoredActivity, StoredDiaryEntry } from '../src/lib/store/localStore'

/** Vier Zustände eines Tages (Betreiberentscheidung 23.12., Nr. 30): fehlend ist nie null. */
const HEUTE = '2026-12-22'
const tag = (n: number) => new Date(Date.parse(`${HEUTE}T12:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10)
const at = '2026-12-01T08:00:00.000Z'
const eintrag = (n: number, patch: object = {}) => ({ id: `d${n}`, day: tag(n), weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: at, updatedAt: at, ...patch }) as unknown as StoredDiaryEntry
const einheit = (patch: object = {}) => ({ id: 's', kind: 'strength' as const, durationMin: 60, rpe: 5 as number | null, note: '', ...patch })
const ohneRpe = einheit({ rpe: null, rpeNotRecorded: true })
const nullLast = einheit({ rpe: null, loadZero: true })
const woche = (s: object) => Array.from({ length: 7 }, (_, i) => eintrag(i, { sessions: [s] }))
const am = new Date(`${HEUTE}T12:00:00`)
const rueckblick = (diary: StoredDiaryEntry[]) => weekReview({ diary, results: [], reminders: { enabled: false } as never }, am)

test('Belastung null ist eine Angabe, RPE nicht erfasst ist keine', () => {
  expect(sessionLoad(nullLast)).toBe(0)
  expect(isRpeMissing(nullLast)).toBe(false)
  expect(knownDayLoad(eintrag(0, { sessions: [nullLast] }))).toBe(0)
  expect(knownDayLoad(eintrag(0, { sessions: [ohneRpe] }))).toBeNull()
  // Durchgeführt bleibt durchgeführt, kein Ruhetag.
  expect(trainingDayState([eintrag(0, { sessions: [nullLast] })], tag(0))).toBe('trained')
  expect(loadDiary([eintrag(0, { sessions: [nullLast] })])).toHaveLength(1)
})

test('Belastung null übersteht Speichern und Laden', () => {
  const athlete = { ...emptyAthlete('a'), diary: [eintrag(0, { sessions: [nullLast] })] }
  const gelesen = parseStoredData({ ...emptyData(), athletes: [athlete], activeAthleteId: 'a' } as never)
  const geladen = (gelesen as unknown as { data?: { athletes: { diary: StoredDiaryEntry[] }[] } }).data ?? (gelesen as unknown as { athletes: { diary: StoredDiaryEntry[] }[] })
  expect(geladen.athletes[0].diary[0].sessions[0]).toMatchObject({ rpe: null, loadZero: true })
})

test('alle Einheiten ohne RPE: keine Summe, keine Datenmenge, aber die Zahl der Einheiten', () => {
  const s = loadSummary(woche(ohneRpe), HEUTE)
  expect([s.load7.value, s.load7.sampleSize, s.load7.quality === 'high']).toEqual([null, 0, false])
  expect([s.load28.value, s.load90.value]).toEqual([null, null])
  expect(s.unrated).toEqual({ d7: 7, d28: 7, d90: 7 })
  expect(s.weeks[11]).toMatchObject({ load: 0, unrated: 7, known: 0 })
  expect(rueckblick(woche(ohneRpe)).load).toMatchObject({ week: null, unrated: 7 })
  expect(cockpitOverview(woche(ohneRpe), HEUTE).load).toMatchObject({ recent: null, unrated: 7 })
})

test('Ruhetage neben Einheiten ohne RPE ergeben keine 0', () => {
  const d = [eintrag(0, { restDay: true }), eintrag(1, { restDay: true }), eintrag(2, { restDay: true }), eintrag(3, { sessions: [ohneRpe] })]
  expect(loadSummary(d, HEUTE).load7.value).toBeNull()
  expect(rueckblick(d).load.week).toBeNull()
  expect(cockpitOverview(d, HEUTE).load.recent).toBeNull()
})

test('belegte Nullen allein ergeben 0, mit Bewertetem eine Teilsumme', () => {
  expect(loadSummary(woche(nullLast), HEUTE).load7.value).toBe(0)
  const d = [eintrag(0, { sessions: [einheit()] }), eintrag(1, { sessions: [ohneRpe] }), eintrag(2, { restDay: true }), eintrag(3, { sessions: [nullLast] })]
  const s = loadSummary(d, HEUTE)
  expect([s.load7.value, s.load7.sampleSize, s.unrated.d7]).toEqual([300, 3, 1])
})

test('Wochenziel und Montagsbrief: ohne bewertete Angabe keine 0 AU', () => {
  const ziel = { sessions: 3, loadAU: 900 }
  expect(weeksAgainstTarget(woche(ohneRpe), ziel, am, 1)[0]).toMatchObject({ sessions: 7, loadAU: null, loadDelta: null })
  expect(weeksAgainstTarget([], ziel, am, 1)[0]).toMatchObject({ loadAU: null, loadDelta: null })
  // Eine Teilwoche wird nicht gegen das Ziel verrechnet.
  expect(weeksAgainstTarget([eintrag(0, { sessions: [einheit()] })], ziel, am, 1)[0]).toMatchObject({ loadAU: 300, loadDelta: null })
  const athlete = { ...emptyAthlete('a'), diary: woche(ohneRpe) }
  athlete.profile = { ...athlete.profile, weeklyTarget: ziel }
  const facts = mondayBrief({ athlete: athlete as never, reminders: { enabled: false } as never }, am).facts
  expect(facts.find((f) => f.key === 'loadNoBaseline')?.params).toEqual({ days: expect.any(Number), unrated: 7 })
  expect(facts.find((f) => f.key === 'plan')?.params).not.toHaveProperty('load')
})

/** Wer nur importiert: Läufe jeden zweiten Tag, im Tagebuch nichts als bestätigte Ruhetage. */
const laeufe = Array.from({ length: 30 }, (_, i) => ({ id: `r${i}`, day: tag(i * 2), sport: 'run', distanceM: 10000, movingS: 3000, elapsedS: 3000 }) as unknown as StoredActivity)
const dazwischen = Array.from({ length: 30 }, (_, i) => tag(i * 2 + 1))

test('bestätigte Ruhetage zählen auch ohne jede frühere Einheit im Tagebuch', () => {
  const diary = dazwischen.map((day, i) => eintrag(i * 2 + 1, { day, restDay: true }))
  const restDays = new Set(loadDiary(diary).map((e) => e.day))
  const m = computeRunMetrics(laeufe, { now: HEUTE, restDays })!
  expect([m.loadGap, m.form != null, m.acuteChronic != null]).toEqual([0, true, true])
})

test('nicht bestätigte Tage zählen nie als Ruhetag', () => {
  const diary = dazwischen.map((_, i) => eintrag(i * 2 + 1, { sleepHours: 7 }))
  expect(loadDiary(diary)).toEqual([])
  const m = computeRunMetrics(laeufe, { now: HEUTE, restDays: new Set() })!
  expect([m.form, m.acuteChronic]).toEqual([null, null])
  expect(m.loadGap).toBeGreaterThan(0)
})
