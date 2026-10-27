import { expect, test } from '@playwright/test'
import { openGuest } from './helpers'
import { MUSCLES } from '../src/data/exercises'
import { BODY_PATHS } from '../src/data/bodyMapPaths'
import { REGIONS_OF_MUSCLE } from '../src/data/bodyMapRegions'
import { muscleHeat } from '../src/domain/muscleMap'

/** Muskelkarte im Trainingslog: Arbeitssätze der Woche auf dem Körper. */

const zero = () => Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<(typeof MUSCLES)[number], number>

test.describe('Muskelkarte: Fachlogik', () => {
  test('Stufen relativ zur Woche, ohne Zielbereich', () => {
    const sets = { ...zero(), chest: 9, back: 6, biceps: 1 }
    const heat = muscleHeat(sets)
    expect(heat.chest).toBe(3)
    expect(heat.back).toBe(2)
    expect(heat.biceps).toBe(1)
    expect(heat.legs).toBe(0)
    expect(Object.values(muscleHeat(zero())).every((l) => l === 0)).toBe(true)
  })

  test('jede zugeordnete Fläche gibt es in den Umrissen, vorn oder hinten, bei beiden Körpern', () => {
    for (const sex of ['male', 'female'] as const) {
      const all = new Set([...Object.keys(BODY_PATHS[sex].front.parts), ...Object.keys(BODY_PATHS[sex].back.parts)])
      for (const [m, regions] of Object.entries(REGIONS_OF_MUSCLE)) for (const r of regions ?? []) expect(all.has(r), `${sex}: ${m} → ${r}`).toBe(true)
    }
  })
})

test.describe('Muskelkarte: Bildschirm', () => {
  test('Brust und Rücken diese Woche: Flächen gefärbt, Antippen nennt die Zahl', async ({ page }) => {
    await openGuest(page)
    const day = new Date().toISOString().slice(0, 10)
    await page.evaluate((d) => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      const set = (id: string, kg: number) => ({ id, weightKg: kg, reps: 8, rir: 2 })
      data.athletes[0].workouts = [
        {
          id: 'w-map',
          day: d,
          title: 'Oberkörper',
          exercises: [
            { id: 'e1', exerciseKey: 'bench_press', customName: '', sets: [set('a', 80), set('b', 80), set('c', 80), { ...set('w', 40), kind: 'warmup' }] },
            { id: 'e2', exerciseKey: 'barbell_row', customName: '', sets: [set('d', 70)] },
          ],
          durationMin: null,
          rpe: null,
          diarySessionId: null,
          note: '',
          createdAt: `${d}T10:00:00.000Z`,
          updatedAt: `${d}T10:00:00.000Z`,
        },
      ]
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
    }, day)
    await page.goto('/training', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('muscle-map')).toBeVisible()
    await expect(page.getByTestId('muscle-map-front-chest')).toHaveAttribute('data-level', '3')
    await expect(page.getByTestId('muscle-map-back-upperBack')).toHaveAttribute('data-level', '1')
    await expect(page.getByTestId('muscle-map-front-quadriceps')).toHaveAttribute('data-level', '0')
    // Die Mitte der Gruppe liegt zwischen den beiden Brustmuskeln; getippt wird auf die Fläche.
    await page.getByTestId('muscle-map-front-chest').locator('path').first().scrollIntoViewIfNeeded()
    await page.getByTestId('muscle-map-front-chest').locator('path').first().click()
    // Der Aufwärmsatz zählt nicht: drei Arbeitssätze.
    await expect(page.getByTestId('muscle-map-picked')).toContainText('Brust: 3 Arbeitssätze diese Woche')
    if (process.env.SHOTS) await page.getByTestId('muscle-map').screenshot({ path: `${process.env.SHOTS}/muskelkarte.png` })
  })
})
