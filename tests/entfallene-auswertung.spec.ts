import { expect, test } from '@playwright/test'
import { openGuest } from './helpers'
import { compareOnAxes, compareOnTest, coverageOnTest } from '../src/domain/groupCompare'
import { groupStats } from '../src/domain/groupStats'
import { answer } from '../src/domain/askKydon'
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

test('/fragen nennt beim Sprungprofil und bei fehlender Angabe den richtigen Grund', () => {
  const athlet = (slug: string, values: Record<string, number>, n: number) =>
    person('a', ...Array.from({ length: n }, (_, i) => ({ ...css(`p${i}`, `2026-0${i + 1}-01`, values, 25), testSlug: slug })))
  for (const [slug, values, grund] of [['fv_profile_jump', { pushOffCm: 40, sjHeight0Cm: 40, load1Kg: 20, sjHeight1Cm: 30 }, 'quality.fvUncertain'], ['sled_push', { durationSeconds: 20 }, 'quality.missingCondition']] as const) {
    for (const n of [1, 3]) {
      for (const frage of ['development', 'whyUnchanged'] as const) {
        const facts = answer(frage, { athlete: athlet(slug, values, n), reminders: { remindersEnabled: false, reminderIntervalDays: {} }, testSlug: slug }).facts
        expect(facts.map((f) => f.key), `${slug} ${frage} ${n}`).not.toEqual(expect.arrayContaining(['single']))
        expect(facts.map((f) => f.key)).not.toContain('otherProtocol')
        expect(facts.find((f) => f.key === 'notComparable')?.params).toMatchObject({ reason: grund })
      }
    }
  }
})

// R4: je Grund sein Name, keine doppelte Zählung, «erste vergleichbare» und eine Regel für ältere Messungen.
const sled = (id: string, day: string, values: Record<string, number>, score = values.durationSeconds) =>
  ({ ...css(id, day, values, score), testSlug: 'sled_push', metrics: {} }) as StoredResult

test('R4-2: fehlende Vorgabe, Sprungprofil und Koppeltest nennen je ihren Grund', () => {
  const day = '2026-12-01'
  const profil = (id: string) => ({ ...css(id, day, { pushOffCm: 40, sjHeight0Cm: 40, load1Kg: 20, sjHeight1Cm: 30 }, 26), testSlug: 'fv_profile_jump' }) as StoredResult
  expect(groupStats([person('a', sled('a', day, { durationSeconds: 20 }))], 'sled_push', day).excluded.why).toEqual({ missingCondition: 1 })
  expect(groupStats([person('b', profil('b'))], 'fv_profile_jump', day).excluded.why).toEqual({ fvUncertain: 1 })
})

test('R4-5: fehlt der jüngsten Messung eine Angabe, zählt die gültige ältere mit Hinweis', () => {
  const team = [
    person('a', sled('a1', '2026-10-01', { durationSeconds: 20, loadKg: 100 }), sled('a2', '2026-12-01', { durationSeconds: 18 })),
    person('b', sled('b1', '2026-10-02', { durationSeconds: 21, loadKg: 100 })),
  ]
  expect(compareOnTest('sled_push', team)?.entries.map((e) => e.value)).toEqual([20, 21])
  expect(coverageOnTest('sled_push', team)).toMatchObject({ older: 1, excluded: { incomparable: 0 } })
})

test('R4-1/R4-3/R4-4: Vergleich nennt jede Person einmal, der Einseiter «erste vergleichbare» mit Datum', async ({ page }) => {
  await openGuest(page)
  await page.evaluate((list) => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    s.athletes[0].results = list
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  }, [sled('o', '2026-10-01', { durationSeconds: 20, loadKg: 100 }), sled('n', '2026-12-01', { durationSeconds: 18 })])
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.goto('/einseiter', { waitUntil: 'domcontentloaded' })
  const blatt = page.locator('article')
  await expect(blatt).toContainText('Erste vergleichbare Messung')
  await expect(page.getByTestId('onepager-older-sled_push')).toBeVisible()
  await expect(page.getByTestId('onepager-incomparable')).toContainText(/Vorgabe fehlt/)
  await expect(page.getByTestId('onepager-incomparable')).toContainText(/2026/)
})
