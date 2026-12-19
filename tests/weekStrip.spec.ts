import { expect, test } from '@playwright/test'
import { mondayOf, weekStrip } from '../src/domain/weekStrip'

/** Wochenleiste auf «Heute» (src/domain/weekStrip.ts): nur vorhandene Daten, kein erfundener Nenner. */
test.describe('Wochenleiste', () => {
  test('Montag der Woche', () => {
    expect(mondayOf('2026-12-19')).toBe('2026-12-14') // Samstag
    expect(mondayOf('2026-12-14')).toBe('2026-12-14')
    expect(mondayOf('2026-12-20')).toBe('2026-12-14') // Sonntag
  })

  test('mit Plan: geplant und erledigt je Tag, x / y für die Woche', () => {
    const s = weekStrip('2026-12-16', [
      { date: '2026-12-14', done: true },
      { date: '2026-12-15', done: true },
      { date: '2026-12-16', done: false },
      { date: '2026-12-18', done: false },
      { date: '2026-12-21', done: false }, // nächste Woche
    ], [])
    expect(s.days.map((d) => d.planned)).toEqual([1, 1, 1, 0, 1, 0, 0])
    expect(s.days.map((d) => d.done)).toEqual([1, 1, 0, 0, 0, 0, 0])
    expect(s.days[2].isToday).toBe(true)
    expect(s.done).toBe(2)
    expect(s.planned).toBe(4)
  })

  test('ohne Plan: nur das Log, kein Nenner', () => {
    const s = weekStrip('2026-12-16', null, ['2026-12-14', '2026-12-14', '2026-12-10'])
    expect(s.planned).toBeNull()
    expect(s.days[0].done).toBe(2)
    expect(s.done).toBe(2)
  })

  test('Log ergänzt den Plan, ohne doppelt zu zählen', () => {
    const s = weekStrip('2026-12-16', [{ date: '2026-12-14', done: true }], ['2026-12-14', '2026-12-15'])
    expect(s.days[0].done).toBe(1)
    expect(s.days[1].done).toBe(1)
    expect(s.done).toBe(2)
    expect(s.planned).toBe(1)
  })
})

test('Minuten der Woche nur aus erfasster Dauer', async () => {
  const { weekMinutes } = await import('../src/domain/weekStrip')
  expect(weekMinutes('2026-12-16', [{ day: '2026-12-14', durationMin: 40 }, { day: '2026-12-15', durationMin: null }, { day: '2026-12-13', durationMin: 30 }])).toBe(40)
  expect(weekMinutes('2026-12-16', [{ day: '2026-12-15', durationMin: null }])).toBeNull()
})
