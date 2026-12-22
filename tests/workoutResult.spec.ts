import { expect, test } from '@playwright/test'
import { clampResult, EMPTY_RESULT, resultFields, totalReps } from '../src/domain/workoutResult'
import { clockRoundsDone } from '../src/domain/clockResult'
import { clockAt, CLOCK_PRESETS, normalizeClock } from '../src/domain/workoutClock'
import { CURRENT_SCHEMA_VERSION, emptyData, parseStoredData } from '../src/lib/store/schema'

/** Ergebnis nach dem Beenden (docs/vollbild-workout.md): Runden, Wdh, Strecke. */

test.describe('Ergebnis: Fachlogik', () => {
  test('Wdh gesamt aus Runden × je Runde + zusätzliche; leer bleibt leer', () => {
    expect(totalReps({ rounds: 12, repsPerRound: 10, extraReps: 5, distanceM: null })).toBe(125)
    expect(totalReps({ rounds: 12, repsPerRound: null, extraReps: 5, distanceM: null })).toBe(5)
    expect(totalReps({ rounds: 12, repsPerRound: null, extraReps: null, distanceM: null })).toBeNull()
    expect(totalReps(EMPTY_RESULT)).toBeNull()
  })

  test('Grenzen und Unbrauchbares', () => {
    expect(clampResult({ rounds: '7', repsPerRound: -3, extraReps: 'x', distanceM: 2e7 })).toEqual({ rounds: 7, repsPerRound: 0, extraReps: null, distanceM: 1_000_000 })
    expect(clampResult({ rounds: '' })).toEqual(EMPTY_RESULT)
    expect(resultFields({ rounds: 3, repsPerRound: null, extraReps: null, distanceM: 0 })).toEqual({ rounds: 3 })
    expect(resultFields({ rounds: 3, repsPerRound: 10, extraReps: 2, distanceM: 4200 })).toEqual({ rounds: 3, reps: 32, distanceM: 4200 })
  })

  test('Runden aus der Uhr: nur fertige Arbeitsphasen, AMRAP zählt Angetipptes', () => {
    const box = normalizeClock({ ...CLOCK_PRESETS.boxing, rounds: 3, workS: 60, restS: 30, prepS: 10 })
    expect(clockRoundsDone(box, clockAt(box, 5), 0)).toBe(0) // Vorlauf
    expect(clockRoundsDone(box, clockAt(box, 40), 0)).toBe(0) // Runde 1 läuft
    expect(clockRoundsDone(box, clockAt(box, 80), 0)).toBe(1) // Pause nach Runde 1
    expect(clockRoundsDone(box, clockAt(box, 9999), 0)).toBe(3)
    const amrap = normalizeClock(CLOCK_PRESETS.amrap)
    expect(clockRoundsDone(amrap, clockAt(amrap, 100), 7)).toBe(7)
  })

  test('Schema 46: Ergebnis an der Tagebuch-Einheit wird gehalten, alter Bestand angehoben', () => {
    expect(CURRENT_SCHEMA_VERSION).toBeGreaterThanOrEqual(46)
    const d = emptyData() as any
    const now = new Date().toISOString()
    d.athletes[0].diary = [{ id: 'e1', day: '2026-10-27', sessions: [{ id: 's1', kind: 'endurance', durationMin: 30, rpe: 7, note: 'frei:AMRAP', rounds: 12, reps: 125, distanceM: 4200 }], note: '', createdAt: now, updatedAt: now }]
    const { data } = parseStoredData(d)
    expect(data?.athletes[0].diary[0].sessions[0]).toMatchObject({ rounds: 12, reps: 125, distanceM: 4200 })
    const old = parseStoredData({ ...d, version: 45 })
    expect(old.report.migratedFrom).toBe(45)
    expect(old.data?.version).toBe(CURRENT_SCHEMA_VERSION)
  })
})
