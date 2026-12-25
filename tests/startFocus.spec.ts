import { expect, test } from '@playwright/test'
import { COMEBACK_AFTER_DAYS, COMPETITION_NEAR_DAYS, empfohlenerTest, openGoal, startFocus, type StartInput } from '../src/domain/startFocus'
import { dueTests } from '../src/domain/reminders'
import type { StoredAssessment, StoredResult } from '../src/lib/store/localStore'

/** Auftrag 13, Startseite: die Lage der Hauptkarte, ein Fall je Lage, in der Rangfolge. */

const asOf = new Date('2026-12-23T09:30:00')
const ago = (days: number) => new Date(asOf.getTime() - days * 86_400_000).toISOString()
const result = (id: string, testSlug: string, days: number, score = 50): StoredResult =>
  ({ id, testSlug, score, performedAt: ago(days), values: {}, metrics: {} }) as unknown as StoredResult

const two = [result('a', 'grip_strength', 10, 50), result('b', 'grip_strength', 3, 52)]
function focus(over: Partial<StartInput> = {}, interval: Record<string, number> = {}) {
  const results = over.results ?? two
  return startFocus(
    {
      assessments: [],
      results,
      due: dueTests(results, { remindersEnabled: true, reminderIntervalDays: interval }, asOf),
      event: null,
      plannedToday: false,
      workoutDays: [],
      goals: {},
      ...over,
    },
    asOf,
  )
}
const near = { name: 'Meisterschaft', on: '2027-01-06', daysLeft: COMPETITION_NEAR_DAYS }
const open = { id: 'x', status: 'in_progress', performedOn: '2026-12-20' } as unknown as StoredAssessment

test('offene Messung steht vor allem anderen, auch ohne Ergebnis', () => {
  expect(focus({ assessments: [open], event: near, plannedToday: true }).kind).toBe('resume')
  expect(focus({ assessments: [open], results: [] }).kind).toBe('resume')
})

test('erster Besuch: kein Ergebnis mit Wert', () => {
  expect(focus({ results: [], event: near, plannedToday: true }).kind).toBe('first')
  expect(focus({ results: [{ ...two[0], score: null }] }).kind).toBe('first')
})

test('erste Messung: Ausgangswert, mit Fälligkeit nur wenn der Abstand um ist', () => {
  const fresh = focus({ results: [two[1]], event: near })
  expect(fresh).toMatchObject({ kind: 'baseline', due: null })
  expect(focus({ results: [result('a', 'grip_strength', 100)] })).toMatchObject({ kind: 'baseline', due: { slug: 'grip_strength' } })
})

test('Wettkampf in höchstens 14 Tagen steht vor der fälligen Wiederholung', () => {
  const old = [result('a', 'grip_strength', 200), result('b', 'grip_strength', 100)]
  expect(focus({ results: old, event: near }).kind).toBe('competition')
  expect(focus({ results: old, event: { ...near, daysLeft: COMPETITION_NEAR_DAYS + 1 } }).kind).toBe('retest')
})

test('fällige Wiederholung', () => {
  expect(focus({ results: [result('a', 'grip_strength', 120), result('b', 'grip_strength', 50)], plannedToday: true }).kind).toBe('retest')
})

test('Wiedereinstieg: nichts fällig, aber lange weder gemessen noch trainiert', () => {
  const old = [result('a', 'grip_strength', 200), result('b', 'grip_strength', COMEBACK_AFTER_DAYS)]
  const long = { grip_strength: 365 }
  expect(focus({ results: old, plannedToday: true }, long).kind).toBe('comeback')
  // Ein Training vor kurzem: keine lange Pause.
  expect(focus({ results: old, workoutDays: ['2026-12-20'] }, long).kind).toBe('state')
})

test('Training geplant steht vor dem Ziel', () => {
  expect(focus({ plannedToday: true, goals: { grip_strength: 70 } }).kind).toBe('training')
})

test('offenes Ziel; ein erreichtes zählt nicht', () => {
  expect(focus({ goals: { grip_strength: 70 } })).toMatchObject({ kind: 'goal', slug: 'grip_strength' })
  expect(focus({ goals: { grip_strength: 51 } }).kind).toBe('state')
  expect(openGoal({ results: two, goals: {} })).toBeNull()
})

test('sonst der aktuelle Stand: die jüngste Messung', () => {
  expect(focus()).toMatchObject({ kind: 'state', result: { id: 'b' } })
})

test('abgebrochen: nie Ausgangswert oder Stand; nur Abbrüche führen zur Wiederholung', () => {
  const ab = (r: StoredResult) => ({ ...r, protocol: { abortReason: 'Sturz' } }) as unknown as StoredResult
  expect(focus({ results: [ab(two[1])] })).toMatchObject({ kind: 'repeat', result: { id: 'b' } })
  expect(focus({ results: [two[0], ab(two[1])] })).toMatchObject({ kind: 'baseline', result: { id: 'a' } })
  expect(focus({ results: [...two, ab(result('c', 'grip_strength', 1, 9))] })).toMatchObject({ kind: 'state', result: { id: 'b' } })
})

/** Die gemeinsame Regel für Übersicht, Ergebnis und Leistungsprofil (`empfohlenerTest`, Eingaben aus `useStartFocus`). */
test('Empfehlung: eine heute geplante Einheit hebt das offene Ziel auch für Ergebnis und Profil auf', () => {
  const vorschlag = { slug: 'countermovement_jump', reasons: ['missing'] }
  const goals = { grip_strength: 70 }
  expect(empfohlenerTest(focus({ goals }), vorschlag)).toEqual({ slug: 'grip_strength', reasons: ['goal_fit'] })
  expect(empfohlenerTest(focus({ goals, plannedToday: true }), vorschlag)).toEqual(vorschlag)
})

test('Empfehlung: nach einer einzigen Messung zählt ein offenes Ziel nicht, nur eine fällige Wiederholung', () => {
  const vorschlag = { slug: 'countermovement_jump', reasons: ['missing'] }
  const goals = { grip_strength: 70 }
  expect(empfohlenerTest(focus({ results: [result('a', 'grip_strength', 3)], goals }), vorschlag)).toEqual(vorschlag)
  expect(empfohlenerTest(focus({ results: [result('a', 'grip_strength', 120)], goals }), vorschlag)).toEqual({ slug: 'grip_strength', reasons: ['overdue'] })
})
