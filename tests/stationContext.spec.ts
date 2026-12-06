import { expect, test } from '@playwright/test'
import { stationContext, stationLink } from '../src/features/coach/stationContext'
import type { ValidatedTestDay } from '../src/lib/store/schema'

const date = '2026-12-07'
const base: Omit<ValidatedTestDay, 'id' | 'athleteIds'> = {
  title: 'Stationsprüfung', plannedOn: date, batterySlug: null, testSlugs: ['standing_broad_jump'],
  stationMinutes: 20, startTime: null, breakMinutes: 0,
  conditions: { surface: 'Halle', temperatureC: null, equipment: '' },
  createdAt: `${date}T08:00:00Z`, completedAt: null,
}
const first = { ...base, id: 'morgens', athleteIds: ['eins'] }
const second = { ...base, id: 'abends', athleteIds: ['zwei'], conditions: { ...base.conditions, surface: 'Tartan' } }
const slug = base.testSlugs[0]

test('Stationslink behält ausgewählten Testtag trotz gleicher Station und Datum', () => {
  const query = new URL(stationLink('kiosk', slug, date, second.id), 'http://localhost').searchParams
  const result = stationContext([first, second], query.get('testtag'), slug, date)
  expect(result.plan?.athleteIds).toEqual(['zwei'])
  expect(result.plan?.conditions.surface).toBe('Tartan')
  expect(result.performedAt).toBe(`${date}T12:00:00.000Z`)
  expect(result.conflict).toBeFalsy()
})

test('Eindeutiger alter Stationslink bleibt verwendbar, mehrdeutiger sperrt die Eingabe', () => {
  expect(stationContext([first], null, slug, date).plan?.id).toBe('morgens')
  expect(stationContext([first, second], null, slug, date).conflict).toBeTruthy()
  expect(stationContext([first], second.id, slug, date).conflict).toBeTruthy()
  expect(stationContext([first], first.id, 'anderer-test', date).conflict).toBeTruthy()
  expect(stationContext([], null, slug, '2026-02-31').performedAt).toBeNull()
})
