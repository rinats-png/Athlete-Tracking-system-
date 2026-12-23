import { expect, test } from '@playwright/test'
import { openGuest } from './helpers'
import { compareOnAxes, coverageOnTest } from '../src/domain/groupCompare'
import { groupStats } from '../src/domain/groupStats'
import type { StoredAthlete, StoredResult } from '../src/lib/store/localStore'

// R3-1/R3-2: jede Auswertung nennt, was nicht einfliesst und warum. Fiktive Daten.

const css = (id: string, day: string, values: Record<string, number>, score: number | null) =>
  ({
    id, testSlug: 'swim_css_test', performedAt: `${day}T11:00:00.000Z`, createdAt: `${day}T11:00:00.000Z`, values,
    metrics: score == null ? {} : { css_pace_s_100m: score }, score, ageYears: 30, sex: 'male', attempts: [],
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
  }) as unknown as StoredResult
const good = (id: string, day: string, score = 90) => css(id, day, { time400S: 340, time200S: 160 }, score)
const none = (id: string, day: string) => css(id, day, { time400S: 300, time200S: 160 }, null)
const person = (id: string, ...results: StoredResult[]) =>
  ({ id, name: id, profile: { fullName: id, birthDate: null }, results, biometrics: [], assessments: [] }) as unknown as StoredAthlete

test('Testtag: entfallene Ergebnisse zählen mit ihrem Grund, die Zahl entspricht den verwendeten', () => {
  const day = '2026-12-01'
  const team = [person('a', good('a', day)), person('b', good('b', day, 100)), person('c', none('c', day)), person('d', none('d', day)), person('e')]
  expect(groupStats(team, 'swim_css_test', day)).toMatchObject({ measured: 2, median: 95, otherMethod: 0, excluded: { noValue: 2, incomparable: 0 } })
})

test('Vergleich: wer fehlt oder mit älterer Messung steht, wird genannt', () => {
  const team = [person('a', good('a', '2026-10-01')), person('b', good('b', '2026-10-02', 100), none('b2', '2026-12-01')), person('c', none('c', '2026-12-01'))]
  expect(coverageOnTest('swim_css_test', team)).toMatchObject({ excluded: { noValue: 1 }, older: 1 })
  const achse = compareOnAxes([team[2], team[0]], 'freestyle').find((a) => a.scores[0].unused)
  expect(achse, 'entfallen ist nicht «nicht gemessen»').toBeTruthy()
})

test('Einseiter: nur entfallene Ergebnisse stehen mit Grund da, und eine ältere gültige bleibt', async ({ page }) => {
  await openGuest(page)
  const setze = async (results: StoredResult[]) => {
    await page.evaluate((list) => {
      const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      s.athletes[0].results = list
      localStorage.setItem('kydon.data.v1', JSON.stringify(s))
    }, results)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.goto('/einseiter', { waitUntil: 'domcontentloaded' })
  }
  await setze([none('x', '2026-12-01')])
  await expect(page.getByTestId('onepager-excluded')).toContainText('1 ohne gültigen Wert')
  await setze([good('o', '2026-10-01'), css('n', '2026-12-01', { time400S: 340 }, 70)])
  await expect(page.locator('article')).toContainText('90 s/100 m')
  await expect(page.getByTestId('onepager-excluded')).toContainText('nicht vergleichbar')
})
