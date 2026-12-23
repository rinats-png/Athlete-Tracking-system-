import { expect, test } from '@playwright/test'
import { computeRunMetrics } from '../src/domain/runMetrics'
import type { StoredActivity } from '../src/lib/store/localStore'

// Registerprüfung Teil M (M1, M2): Vorwochen zählen nur, wenn sie bekannt sind.

const tag = (start: string, n: number) => new Date(Date.parse(`${start}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
const run = (day: string, km: number) => ({ id: day, source: 'strava', day, startedAt: `${day}T08:00:00Z`, hour: 8, sport: 'run', name: 'Lauf', distanceM: km * 1000, movingS: km * 360, elapsedS: km * 360, avgHr: 140, maxHr: 180, elevM: 0, gear: null, calories: null, cadence: null }) as StoredActivity
const MO = '2026-06-01'
/** Je Woche ab Montag: ein Lauf am ersten Tag; null = keine Einheit. */
const wochen = (kms: (number | null)[]) => kms.flatMap((km, w) => (km == null ? [] : [run(tag(MO, w * 7), km)]))
const stand = (acts: StoredActivity[], n: number, ruhe: string[] = []) => computeRunMetrics(acts, { now: tag(MO, n * 7), restDays: new Set(ruhe) })!
const ruhewoche = (w: number) => Array.from({ length: 7 }, (_, d) => tag(MO, w * 7 + d))

test('Beginn am Samstag: die angebrochene erste Woche ist kein Vergleich', () => {
  const m = stand([run('2026-06-06', 6), run('2026-06-09', 35)], 2)
  expect(m.jump).toBeNull()
})

test('Beginn am Montag: echte Steigerung schon in der zweiten Woche, mit Zahl der Vergleichswochen', () => {
  expect(stand(wochen([20, 40]), 2).jump).toMatchObject({ pct: 100, weeks: 1 })
})

test('nicht importierte Wochen sind weder Sprung noch Wochenziel', () => {
  const m = stand(wochen([40, null, null, null, 40]), 5)
  expect([m.jump, m.weeklyGoal]).toEqual([null, null])
})

test('belegte Ruhewochen zählen als 0: Warnung und Ziel bleiben', () => {
  const m = stand(wochen([40, null, null, null, 40]), 5, [...ruhewoche(1), ...ruhewoche(2), ...ruhewoche(3)])
  expect(m.jump).toMatchObject({ pct: 300, weeks: 4 })
  expect(m.weeklyGoal).toBeCloseTo(10, 6)
})

test('ohne eingetragene Ruhetage warnt eine Verdopplung weiter', () => {
  expect(stand(wochen([20, 20, 20, 20, 20, 40]), 6).jump).toMatchObject({ pct: 100, weeks: 4 })
})

test('M1: wirkt eine lange Lücke noch auf das Formwort, gibt es keines', () => {
  const block = (ab: number) => Array.from({ length: 35 }, (_, i) => run(tag(MO, ab + i), 10))
  const m = computeRunMetrics([...block(0), ...block(80)], { now: tag(MO, 114) })!
  expect([m.loadGap, m.form!.word, m.formOld]).toEqual([0, null, true])
})
