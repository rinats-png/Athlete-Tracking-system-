import { expect, test } from '@playwright/test'
import { goalProgress } from '../src/domain/testGoal'
import { retestFor, trainingFociOf } from '../src/domain/outlook'
import type { StoredResult } from '../src/lib/store/localStore'
import { openGuest } from './helpers'

/** Zielerreichung und «Wie es weitergeht»: die Randfälle. */

const START = Date.UTC(2026, 0, 5, 10)

function mk(slug: string, score: number | null, i: number, values: Record<string, number> = {}): StoredResult {
  const at = new Date(START + i * 30 * 86_400_000).toISOString()
  return {
    id: `${slug}-${i}`, testSlug: slug, performedAt: at, values, metrics: {}, score,
    bodyWeightKg: null, ageYears: null, sex: null, assessmentId: null, attempts: [], attemptSelection: null,
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
    photo: null, createdAt: at,
  } as StoredResult
}
const series = (slug: string, values: number[]) => values.map((v, i) => mk(slug, v, i))

test.describe('Zielerreichung: Randfälle', () => {
  test('eine einzige Messung: Stand ja, Fortschritt und Urteil nein', () => {
    const p = goalProgress(series('grip_strength', [40]), 'grip_strength', 50)!
    expect(p).toMatchObject({ count: 1, percent: null, sinceStart: null, remaining: 10, reached: false, metAtStart: false })
  })

  test('schon bei der ersten Messung erfüllt: keine Strecke, auch nach einem Rückfall', () => {
    expect(goalProgress(series('grip_strength', [55, 56]), 'grip_strength', 50)).toMatchObject({ metAtStart: true, percent: null, reached: true })
    expect(goalProgress(series('grip_strength', [55, 45]), 'grip_strength', 50)).toMatchObject({ metAtStart: true, percent: null, reached: false, remaining: 5 })
  })

  test('Zielbereich: Abstand zur näheren Grenze, Grenzen zählen als erreicht', () => {
    const goal = { min: 50, max: 60 }
    expect(goalProgress(series('grip_strength', [40, 45]), 'grip_strength', goal)).toMatchObject({ goal: 50, range: goal, remaining: 5, percent: 50, side: 'below', reached: false })
    expect(goalProgress(series('grip_strength', [40, 65]), 'grip_strength', goal)).toMatchObject({ goal: 60, remaining: 5, side: 'above' })
    expect(goalProgress(series('grip_strength', [40, 50]), 'grip_strength', goal)).toMatchObject({ reached: true, percent: 100, side: null })
  })

  test('kleiner ist besser, auch als Bereich', () => {
    expect(goalProgress(series('sprint_10m', [2.2, 2.0]), 'sprint_10m', 1.8)).toMatchObject({ remaining: 0.2, percent: 50 })
    expect(goalProgress(series('sprint_10m', [2.2, 2.0]), 'sprint_10m', { min: 1.6, max: 1.8 })).toMatchObject({ remaining: 0.2, side: 'above' })
  })

  test('ungültiges oder fehlendes Ziel, fehlende Werte, unbekannter Test', () => {
    const grip = series('grip_strength', [40])
    expect(goalProgress(grip, 'grip_strength', undefined)).toBeNull()
    expect(goalProgress(grip, 'grip_strength', NaN)).toBeNull()
    expect(goalProgress(grip, 'grip_strength', { min: 60, max: 50 })).toBeNull()
    expect(goalProgress([mk('grip_strength', null, 0)], 'grip_strength', 50)).toBeNull()
    expect(goalProgress(grip, 'gibt_es_nicht', 50)).toBeNull()
  })

  test('der Wert null ist ein Wert, kein fehlender', () => {
    expect(goalProgress(series('grip_strength', [0, 0]), 'grip_strength', 10)).toMatchObject({ current: 0, start: 0, remaining: 10, percent: 0 })
  })

  test('andere Messvariante zählt nicht mit: gerechnet wird in der der jüngsten Messung der Reihe', () => {
    const results = [
      mk('farmers_carry', 20, 0, { loadKg: 24 }),
      mk('farmers_carry', 30, 1, { loadKg: 24 }),
      mk('farmers_carry', 90, 2, { loadKg: 40 }),
    ]
    expect(goalProgress(results.slice(0, 2), 'farmers_carry', 100)).toMatchObject({ current: 30, start: 20, count: 2 })
    expect(goalProgress(results, 'farmers_carry', 100)).toMatchObject({ current: 90, count: 1, percent: null })
  })

  test('ob der Weg mehr ist als Schwankung, steht getrennt und kommt aus change.ts', () => {
    expect(goalProgress(series('grip_strength', [40, 45]), 'grip_strength', 50)!.sinceStart).toBe('unknown_error')
    expect(goalProgress(series('grip_strength', [40, 41, 40, 41, 41]), 'grip_strength', 50)!.sinceStart).toBe('within_noise')
    expect(goalProgress(series('grip_strength', [40, 41, 40, 41, 55]), 'grip_strength', 60)!.sinceStart).toBe('better')
  })
})

test.describe('Wie es weitergeht: Fachlogik', () => {
  const settings = { remindersEnabled: false, reminderIntervalDays: {} as Record<string, number> }

  test('Termin zählt ab der jüngsten Messung derselben Variante, mit eigenem oder Standardabstand', () => {
    const results = [mk('farmers_carry', 20, 0, { loadKg: 24 }), mk('farmers_carry', 90, 1, { loadKg: 40 })]
    expect(retestFor(results, results[0], settings, new Date(START))).toMatchObject({ dueDay: '2026-02-16', intervalDays: 42, own: false, due: false })
    expect(retestFor(results, results[0], { ...settings, reminderIntervalDays: { farmers_carry: 7 } }, new Date('2026-03-01T10:00:00Z'))).toMatchObject({ dueDay: '2026-01-12', own: true, due: true })
  })

  test('ohne Wert kein Termin; Themen nur aus den Fähigkeiten des Tests', () => {
    const none = mk('grip_strength', null, 0)
    expect(retestFor([none], none, settings)).toBeNull()
    expect(trainingFociOf('gibt_es_nicht')).toEqual([])
    expect(trainingFociOf('reaction_simple_tap')).toEqual([])
    const foci = trainingFociOf('back_squat')
    expect(new Set(foci).size).toBe(foci.length)
  })
})

test.describe('Wie es weitergeht: Bildschirm', () => {
  test('eine Messung: Termin, Ausgangswert und keine Aussage über Veränderung; Ziel als Zeit', async ({ page }) => {
    await openGuest(page)
    await page.evaluate((r) => {
      const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      store.athletes[0].results = [r]
      localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    }, mk('plank_hold', 90, 0, { durationSeconds: 90 }))
    await page.goto('/ergebnis/plank_hold-0', { waitUntil: 'domcontentloaded' })

    const outlook = page.getByTestId('outlook')
    await expect(outlook.getByTestId('outlook-retest')).toContainText('kein belegtes Intervall')
    await expect(outlook.getByTestId('outlook-reliability')).toContainText('Momentaufnahme')
    await expect(outlook.getByTestId('outlook-training')).toContainText('Keine Trainingsempfehlung')
    await outlook.locator('[data-testid^="outlook-focus-"]').first().click()
    await expect(page.getByTestId('search-screen')).toBeVisible()
    await page.goBack()

    await page.getByRole('button', { name: 'Ziel setzen' }).click()
    await page.getByPlaceholder('min').fill('2')
    await page.getByPlaceholder('sek').fill('0')
    await page.getByRole('button', { name: 'Speichern' }).click()
    await expect(page.getByTestId('goal-state')).toContainText('noch')
    await expect(page.getByTestId('goal-certainty')).toContainText('Ausgangswert')
  })
})
