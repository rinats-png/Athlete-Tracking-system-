import { expect, test } from '@playwright/test'
import { isUnratedAxis } from '../src/lib/scoring'
import { outdatedMetric } from '../src/domain/metricContract'
import { currentVdot } from '../src/domain/runMetrics'

/** Nachprüfung zum Formelabgleich: alte Reichhöhe, unmögliche Läufe, Achse ohne Einordnung. */

test('D1: alte Reichhöhe mit Anlaufschritt gilt nicht mehr', () => {
  const alt = { testSlug: 'vertical_jump_reach', deriveVersion: '2026.12.3', values: { takeOff: 2 } }
  expect(outdatedMetric(alt, 'peak_power_w')).toBe(true)
  expect(outdatedMetric(alt, 'peak_power_w_per_kg')).toBe(true)
  expect(outdatedMetric({ ...alt, values: { takeOff: 1 } }, 'peak_power_w')).toBe(false)
})

test('D3: unmöglich schnelle Läufe zählen nicht, Weltspitze schon', () => {
  const lauf = (id: string, distanceM: number, movingS: number) => ({ id, day: '2026-12-20', sport: 'run', distanceM, movingS, elapsedS: movingS }) as never
  expect(currentVdot([lauf('gps', 5000, 540)], '2026-12-23')).toBeNull()
  expect(currentVdot([lauf('spitze', 3000, 437)], '2026-12-23')).not.toBeNull()
})

test('D5: die Achse ohne Einordnung ist als solche erkennbar', () => {
  expect(isUnratedAxis('swim_technique')).toBe(true)
  expect(isUnratedAxis('endurance')).toBe(false)
})
