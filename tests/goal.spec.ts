import { projectableTests, projectForm } from '../src/domain/formProjection'
import { expect, test } from '@playwright/test'
import { evaluateResult } from '../src/domain/evaluation'
import { ratingContextOf } from '../src/domain/referenceSelection'
import { goalLooksReversed, goalProgress, goalOtherCount } from '../src/domain/testGoal'
import type { StoredResult } from '../src/lib/store/localStore'
import { openGuest } from './helpers'

/**
 * Der selbst gesetzte Zielwert.
 *
 * Die entscheidende Festlegung: der Fortschritt zählt ab der ERSTEN Messung,
 * nicht ab null. Ab null gerechnet stünde bei einer Sprintzeit von 3,4 s mit
 * Ziel 3,2 s immer über 90 %, und der Balken wäre bedeutungslos.
 */

const START = Date.UTC(2026, 0, 5, 10)

function series(slug: string, values: number[]): StoredResult[] {
  return values.map(
    (score, i) =>
      ({
        id: `${slug}-${i}`,
        testSlug: slug,
        performedAt: new Date(START + i * 30 * 86_400_000).toISOString(),
        values: {},
        metrics: {},
        score,
        bodyWeightKg: null,
        ageYears: null,
        sex: null,
        assessmentId: null,
        attempts: [],
        attemptSelection: null,
        protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
        context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
        photo: null,
        createdAt: '2026-01-01T10:00:00.000Z',
      }) as StoredResult,
  )
}

test.describe('Zielwerte', () => {
  test('ohne Ziel oder ohne Messung gibt es keinen Fortschritt', () => {
    expect(goalProgress(series('grip_strength', [40]), 'grip_strength', undefined)).toBeNull()
    expect(goalProgress([], 'grip_strength', 50)).toBeNull()
  })

  test('der Fortschritt zählt ab der ersten Messung, nicht ab null', () => {
    // 40 → 45, Ziel 50: die halbe Strecke.
    const progress = goalProgress(series('grip_strength', [40, 45]), 'grip_strength', 50)!
    expect(progress.percent, 'ab null gerechnet stünden hier 90 %').toBe(50)
    expect(progress.remaining).toBeCloseTo(5, 2)
  })

  test('bei einem Test, wo weniger besser ist, zählt die Richtung', () => {
    // 3,6 s → 3,4 s, Ziel 3,2 s: ebenfalls die halbe Strecke.
    const progress = goalProgress(series('sprint_10m', [3.6, 3.4]), 'sprint_10m', 3.2)!
    expect(progress.percent).toBe(50)
    expect(progress.reached).toBe(false)
  })

  test('ein erreichtes Ziel steht auf 100, auch wenn es übertroffen wurde', () => {
    const progress = goalProgress(series('grip_strength', [40, 55]), 'grip_strength', 50)!
    expect(progress.reached).toBe(true)
    expect(progress.percent).toBe(100)
    expect(progress.remaining).toBe(0)
  })

  test('ein Rückschritt gegenüber dem Start ergibt keinen negativen Balken', () => {
    const progress = goalProgress(series('grip_strength', [40, 35]), 'grip_strength', 50)!
    expect(progress.percent).toBe(0)
  })

  test('ein Ziel hinter dem letzten Wert wird als vermutlicher Vertipper erkannt', () => {
    const grip = series('grip_strength', [50])
    expect(goalLooksReversed(grip, 'grip_strength', 40), 'mehr ist besser').toBe(true)
    expect(goalLooksReversed(grip, 'grip_strength', 60)).toBe(false)

    const sprint = series('sprint_10m', [3.4])
    expect(goalLooksReversed(sprint, 'sprint_10m', 3.6), 'weniger ist besser').toBe(true)
    expect(goalLooksReversed(sprint, 'sprint_10m', 3.2)).toBe(false)
  })

  test('ein Ziel lässt sich am Ergebnis setzen und wieder entfernen', async ({ page }) => {
    await openGuest(page)
    await page.evaluate(() => {
      const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      store.athletes[0].results = [
        {
          id: 'r1',
          testSlug: 'plank_hold',
          performedAt: '2026-02-01T10:00:00.000Z',
          values: { durationSeconds: 90 },
          metrics: {},
          score: 90,
          bodyWeightKg: null,
          ageYears: null,
          sex: null,
          assessmentId: null,
          attempts: [],
          attemptSelection: null,
          protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
          context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
          photo: null,
          createdAt: '2026-02-01T10:00:00.000Z',
        },
      ]
      localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    })
    await page.goto('/ergebnis/r1?ansicht=ziele', { waitUntil: 'domcontentloaded' })

    await page.getByRole('button', { name: 'Ziel setzen' }).click()
    // Ein Zeittest: Eingabe in Minuten und Sekunden.
    await page.getByPlaceholder('min').fill('2')
    await page.getByPlaceholder('sek').fill('0')
    await page.getByRole('button', { name: 'Speichern' }).click()

    await expect(page.getByText(/noch 30/)).toBeVisible()
    await page.getByRole('button', { name: 'Ziel entfernen' }).click()
    await expect(page.getByRole('button', { name: 'Ziel setzen' })).toBeVisible()
  })
})

test('die Testseite zeigt das Ziel neben der Entwicklung und lässt es setzen', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const at = new Date().toISOString()
    data.athletes[0].results = [{ id: 'z1', testSlug: 'plank_hold', performedAt: at, createdAt: at, values: { durationSeconds: 90 }, metrics: {}, score: 90 }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  })
  await page.setViewportSize({ width: 320, height: 693 })
  await page.goto('/tests/plank_hold/details')
  await expect(page.getByRole('button', { name: 'Ziel setzen' })).toBeVisible()
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    data.athletes[0].profile.testGoals = { plank_hold: 120 }
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  })
  await page.reload()
  await expect(page.getByTestId('goal-state')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
})

test('eine abgebrochene Messung erfüllt kein Ziel und ist kein Startwert', () => {
  const [gueltig, abgebrochen] = series('grip_strength', [40, 60])
  const abbruch = { ...abgebrochen, protocol: { ...abgebrochen.protocol!, abortReason: 'Schmerz' } }
  const progress = goalProgress([gueltig, abbruch], 'grip_strength', 50)!
  expect([progress.current, progress.reached, progress.metAtStart]).toEqual([40, false, false])
  expect(goalProgress([abbruch], 'grip_strength', 50)).toBeNull()
  expect(evaluateResult([gueltig, abbruch], abbruch, { context: ratingContextOf({ sex: 'male', birthDate: '1996-01-01' } as never), goal: 50 }).goal.available).toBe(false)
})

test('eine abgebrochene letzte Messung ersetzt den Stand nicht', () => {
  const [a, b, c, d] = series('grip_strength', [40, 42, 44, 90])
  const abbruch = { ...d, protocol: { ...d.protocol!, abortReason: 'Schmerz' } }
  const alle = [a, b, c, abbruch]
  expect(goalLooksReversed(alle, 'grip_strength', 50)).toBe(false)
  expect(goalOtherCount([c, abbruch], c)).toBe(0)
  const target = new Date(new Date(d.performedAt).getTime() + 7 * 86_400_000).toISOString().slice(0, 10)
  const form = projectForm(alle, 'grip_strength', target, 50, new Date(d.performedAt))
  expect([form.latest, form.points]).toEqual([44, 3])
})

test('ein Abbruch in anderer Ausführung nimmt dem Ausblick das Ziel nicht', () => {
  const messungen = series('grip_strength', [40, 41, 42, 43, 44, 45]).map((r) => ({ ...r, values: { posture: 1 } }))
  const last = messungen.at(-1)!
  const abbruch = { ...last, id: 'abbruch', performedAt: new Date(new Date(last.performedAt).getTime() + 86_400_000).toISOString(), values: { posture: 3 }, protocol: { ...last.protocol!, abortReason: 'Schmerz' } }
  const target = new Date(new Date(last.performedAt).getTime() + 14 * 86_400_000).toISOString().slice(0, 10)
  const asOf = new Date(abbruch.performedAt)
  const ziel = (rs: StoredResult[]) => projectableTests(rs, target, { grip_strength: 55 }, asOf).map((p) => p.goal)
  expect(ziel(messungen)).toEqual([55])
  expect(ziel([...messungen, abbruch])).toEqual([55])
})

test('die Testseite hält den gültigen Stand, wenn die letzte Messung abgebrochen ist', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const m = (id: string, ago: number, score: number, abortReason: string) => {
      const at = new Date(Date.now() - ago * 86_400_000).toISOString()
      return { id, testSlug: 'plank_hold', performedAt: at, createdAt: at, values: { durationSeconds: score }, metrics: {}, score, protocol: { abortReason } }
    }
    data.athletes[0].results = [m('z1', 30, 90, ''), m('z2', 1, 20, 'Schmerz')]
    data.athletes[0].profile.testGoals = { plank_hold: 120 }
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  })
  await page.goto('/tests/plank_hold/details')
  await expect(page.getByTestId('goal-state')).toContainText('30')
  await expect(page.getByTestId('goal-state')).not.toContainText('1:40')
  await expect(page.getByText(/anders erfasst/)).toHaveCount(0)
})
