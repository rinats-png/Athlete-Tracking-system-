import { expect, test } from '@playwright/test'
import { cockpitOverview, metricSeries } from '../src/domain/cockpit'
import { documentedDays } from '../src/domain/diary'
import { loadSummary } from '../src/domain/load'
import { weekReview } from '../src/domain/weekReview'
import type { StoredDiaryEntry, StoredWorkout } from '../src/lib/store/localStore'

/** Wochensummen und Reihen: eine fehlende Angabe ist keine Null, eine belegte Null ist eine. */
const HEUTE = '2026-12-22'
const tag = (n: number) => new Date(Date.parse(`${HEUTE}T12:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10)
const eintrag = (n: number, patch: object = {}) => ({ id: tag(n), day: tag(n), sessions: [], sleepHours: null, energy: null, weightKg: null, stress: null, soreness: null, ...patch }) as unknown as StoredDiaryEntry
const einheit = (rpe: number | null = 5) => ({ id: 's', kind: 'strength', durationMin: 60, rpe, note: '' })
const nurSchlaf = [0, 1, 2, 3, 4, 5, 6].map((n) => eintrag(n, { sleepHours: 7 }))
const gemischt = [eintrag(0, { sessions: [einheit()] }), eintrag(1, { restDay: true }), eintrag(2, { sleepHours: 7 }), eintrag(3, { sessions: [einheit(null)] })]

test('Belastung: nur belegte Tage zählen als erfasst', () => {
  const s = loadSummary(nurSchlaf, HEUTE)
  expect(s.weeks[11].daysWithEntry).toBe(0)
  expect(s.load7.value).toBeNull()
  expect(s.load7.sampleSize).toBe(0)
  expect(loadSummary(gemischt, HEUTE).weeks[11].daysWithEntry).toBe(3)
})

test('Wochensumme: die Zahl der vollständig belegten Tage steht dabei', () => {
  expect(documentedDays(nurSchlaf, HEUTE)).toBe(0)
  // Einheit und Ruhetag zählen; der Check-in und die Einheit ohne RPE nicht.
  expect(documentedDays(gemischt, HEUTE)).toBe(2)
  expect(documentedDays(gemischt, HEUTE, 7, new Set([tag(1)]))).toBe(1)
  expect(cockpitOverview(gemischt, HEUTE).load).toMatchObject({ recent: 300, recentDays: 2 })
  expect(weekReview({ diary: gemischt, results: [], reminders: { enabled: false } as never }, new Date(`${HEUTE}T12:00:00`)).loadDays).toBe(2)
})

test('Wirkung: eine belegte Null gehört in die Reihe, eine unbekannte Last nicht', () => {
  const metric = { kind: 'diary', key: 'load' } as never
  const training = { day: tag(1) } as unknown as StoredWorkout
  expect(metricSeries(metric, gemischt, [], [])).toEqual([{ day: tag(1), value: 0 }, { day: tag(0), value: 300 }])
  expect(metricSeries(metric, gemischt, [training], [])).toEqual([{ day: tag(0), value: 300 }])
  expect(metricSeries(metric, gemischt, [], [], [{ day: tag(1) }])).toEqual([{ day: tag(0), value: 300 }])
})
