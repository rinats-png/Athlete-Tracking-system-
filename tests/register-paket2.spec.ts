import { expect, test } from '@playwright/test'
import { dailyFuelNeed } from '../src/domain/fueling'
import { validBeats } from '../src/domain/hrv'
import { computeRunMetrics, thresholdHr } from '../src/domain/runMetrics'
import type { StoredActivity, StoredDiaryEntry } from '../src/lib/store/localStore'

const lauf = (day: string, distanceM: number, movingS: number, avgHr = 171) =>
  ({ id: day, day, sport: 'run', distanceM, movingS, elapsedS: movingS, avgHr }) as unknown as StoredActivity

test('E3: Alter und Gültigkeit zählen ab dem echten Heute', () => {
  const acts = [lauf('2026-03-01', 10000, 2400)]
  expect(computeRunMetrics(acts, { now: '2026-12-23' })!.predictions).toBeNull()
  const m = computeRunMetrics(acts, { now: '2026-03-20' })!
  expect(m.predictions).not.toBeNull()
  expect(m.now).toBe('2026-03-20')
  expect(m.today).toBe('2026-03-01') // Formkurve endet bei der letzten Einheit
})

test('E5: ein alter Lauf bestimmt keine Zonen mehr', () => {
  expect(thresholdHr([lauf('2022-01-01', 10000, 2400)], '2026-12-23')).toBeNull()
  expect(thresholdHr([lauf('2022-01-01', 10000, 2300), lauf('2026-10-01', 10000, 2600, 160)], '2026-12-23')!.day).toBe('2026-10-01')
})

test('E8: der angefangene Tag zählt nicht als Ruhetag', () => {
  const tag = (day: string, min: number | null) => ({ id: day, day, sessions: min == null ? [] : [{ durationMin: min, rpe: 5 }] }) as unknown as StoredDiaryEntry
  const bisGestern = ['17', '18', '19', '20', '21', '22'].map((d) => tag(`2026-12-${d}`, 100))
  const ohne = dailyFuelNeed(bisGestern, '2026-12-23', 70)!
  const mit = dailyFuelNeed([...bisGestern, tag('2026-12-23', null)], '2026-12-23', 70)!
  expect(mit.carbsG).toEqual(ohne.carbsG)
})

test('E4: keine Form aus einer einzigen Einheit', () => {
  expect(computeRunMetrics([lauf('2026-12-20', 10000, 2400)])!.form).toBeNull()
  // Die Tage dazwischen sind als Ruhetage belegt; ungeklärt gäbe es keine Form.
  const restDays = new Set(Array.from({ length: 60 }, (_, i) => new Date(Date.parse('2026-12-20') - (i + 1) * 86_400_000).toISOString().slice(0, 10)))
  expect(computeRunMetrics([lauf('2026-11-01', 10000, 2400), lauf('2026-12-20', 10000, 2400)], { restDays })!.form).not.toBeNull()
})

test('E9: ein falscher erster Schlag verwirft nicht die ganze Messung', () => {
  const rr = [1500, ...Array.from({ length: 110 }, (_, i) => (i % 2 ? 1020 : 980))]
  expect(validBeats(rr).filter(Boolean)).toHaveLength(110)
})
