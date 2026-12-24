import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { goalProgress, goalVariantUnclear } from '../src/domain/testGoal'
import { retestFor, trainingFociOf } from '../src/domain/outlook'
import type { StoredResult } from '../src/lib/store/localStore'
import { openGuest, PLAN_ON } from './helpers'
import type { Page } from '@playwright/test'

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
// Der Tragetest braucht Last und Strecke, um vergleichbar zu sein.
const series = (slug: string, values: number[]) => values.map((v, i) => mk(slug, v, i, slug === 'farmers_carry' ? { loadKg: 24, distanceM: 40 } : {}))

test.describe('Zielerreichung: Randfälle', () => {
  test('100 % steht nur da, wenn das Ziel erreicht ist', () => {
    expect(goalProgress(series('grip_strength', [0, 49.9]), 'grip_strength', 50)).toMatchObject({ reached: false, percent: 99 })
  })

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
      mk('farmers_carry', 20, 0, { loadKg: 24, distanceM: 40 }),
      mk('farmers_carry', 30, 1, { loadKg: 24, distanceM: 40 }),
      mk('farmers_carry', 90, 2, { loadKg: 40, distanceM: 40 }),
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

  test('Abstand und Termin sind die der Erinnerung; ausgeschaltet ohne Datum', () => {
    const results = [mk('farmers_carry', 20, 0, { loadKg: 24, distanceM: 40 })]
    expect(retestFor(results, results[0], settings, new Date(START))).toEqual({ intervalDays: 42, own: false, dueDay: null, due: false })
    const on = { remindersEnabled: true, reminderIntervalDays: {} }
    expect(retestFor(results, results[0], on, new Date(START))).toEqual({ intervalDays: 42, own: false, dueDay: '2026-02-16', due: false })
    const own = { remindersEnabled: true, reminderIntervalDays: { farmers_carry: 7 } }
    expect(retestFor(results, results[0], own, new Date('2026-03-01T10:00:00Z'))).toEqual({ intervalDays: 7, own: true, dueDay: '2026-01-12', due: true })
  })

  test('der Termin ist der örtliche Kalendertag, nicht der der Weltzeit', () => {
    const vorher = process.env.TZ
    process.env.TZ = 'America/New_York'
    try {
      // 1. Juli, 21 Uhr in New York.
      const r = { ...mk('farmers_carry', 20, 0, { loadKg: 24 }), performedAt: '2026-07-02T01:00:00.000Z' }
      expect(retestFor([r], r, { remindersEnabled: true, reminderIntervalDays: {} })!.dueDay).toBe('2026-08-12')
    } finally {
      if (vorher === undefined) delete process.env.TZ
      else process.env.TZ = vorher
    }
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
    await expect(outlook.getByTestId('outlook-retest')).toContainText('KYDON-Vorgabe: alle 42 Tage – nicht wissenschaftlich belegt')
    await expect(outlook.getByTestId('outlook-retest')).toContainText('Die Erinnerung ist ausgeschaltet')
    // Auftrag 13: Die Aussage zur Genauigkeit steht unter «Wie genau ist das Ergebnis?».
    await expect(page.getByTestId('outlook-reliability')).toContainText('Momentaufnahme')
    if (PLAN_ON) {
      await expect(outlook.getByTestId('outlook-training')).toContainText('Keine Trainingsempfehlung')
      await outlook.locator('[data-testid^="outlook-focus-"]').first().click()
      await expect(page.getByTestId('search-screen')).toBeVisible()
      await page.goBack()
    } else {
      // Ohne Trainingsbereich führt kein Weg dorthin.
      await expect(outlook.getByTestId('outlook-training')).toHaveCount(0)
    }

    await page.getByRole('radio', { name: 'Ziele' }).click()
    await page.getByRole('button', { name: 'Ziel setzen' }).click()
    await page.getByPlaceholder('min').fill('2')
    await page.getByPlaceholder('sek').fill('0')
    await page.getByRole('button', { name: 'Speichern' }).click()
    await expect(page.getByTestId('goal-state')).toContainText('noch')
    await expect(page.getByTestId('goal-certainty')).toContainText('Ausgangswert')
  })
})

/** Drei Fehler der bisherigen Anzeige; jeder Fall war auf dem Stand davor rot. */
test.describe('Zielanzeige: behobene Fehler', () => {
  async function zeige(page: Page, results: StoredResult[], goals: Record<string, number>, id: string) {
    await openGuest(page)
    await page.evaluate(({ results, goals }) => {
      const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      store.athletes[0].results = results
      store.athletes[0].profile.testGoals = goals
      localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    }, { results, goals })
    await page.goto(`/ergebnis/${id}?ansicht=ziele`, { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('button', { name: 'Ziel ändern' })).toBeVisible()
  }

  test('ein Ziel hinter dem Ausgangswert steht nicht als «erreicht» da', async ({ page }) => {
    await zeige(page, series('grip_strength', [50]), { grip_strength: 40 }, 'grip_strength-0')
    await expect(page.getByText('Schon deine erste Messung hat dieses Ziel erfüllt.')).toBeVisible()
    await expect(page.getByText('erreicht', { exact: true })).toHaveCount(0)
  })

  test('der Stand gehört zur Variante des angezeigten Ergebnisses', async ({ page }) => {
    const results = [mk('farmers_carry', 30, 0, { loadKg: 24, distanceM: 20 }), mk('farmers_carry', 80, 1, { loadKg: 40, distanceM: 20 })]
    await zeige(page, results, { farmers_carry: 25 }, 'farmers_carry-0')
    await expect(page.getByText(/noch 5(,0)?\s?s/)).toBeVisible()
  })

  test('Ziel aus einer anderen Messvariante wird nicht als erreicht gemeldet', async ({ page }) => {
    // Schwere Last zuerst verfehlt das Ziel, dann erfüllt; dazu eine Messung mit leichter Last.
    const results = [mk('farmers_carry', 30, 0, { loadKg: 24, distanceM: 20 }), mk('farmers_carry', 80, 1, { loadKg: 40, distanceM: 20 }), mk('farmers_carry', 55, 2, { loadKg: 40, distanceM: 20 })]
    await zeige(page, results, { farmers_carry: 60 }, 'farmers_carry-2')
    await expect(page.getByTestId('goal-variant')).toBeVisible()
    await expect(page.getByTestId('goal-state')).toHaveCount(0)
    await expect(page.getByTestId('goal-certainty')).toHaveCount(0)
  })

  test('was gemessen wurde steht am Ergebnis; ohne passende Trainingsinhalte sagt der Abschnitt das', async ({ page }) => {
    await zeige(page, series('reaction_simple_tap', [250]), { reaction_simple_tap: 200 }, 'reaction_simple_tap-0')
    await page.getByRole('radio', { name: 'Entwicklung' }).click()
    await expect(page.getByTestId('result-measures')).not.toBeEmpty()
    await expect(page.getByTestId('outlook-training')).toContainText('keine Trainingsinhalte')
    await expect(page.getByTestId('outlook-training').getByRole('link')).toHaveCount(0)
  })

  test('ohne jede Vergleichsgruppe: Erklärung da, keine leere Stufenskala, Absage höchstens einmal', async ({ page }) => {
    await zeige(page, [40, 41].map((v, i) => mk('farmers_carry', v, i, { loadKg: 24, distanceM: 40 })), { farmers_carry: 60 }, 'farmers_carry-1')
    await page.getByRole('radio', { name: 'Entwicklung' }).click()
    await expect(page.getByTestId('result-measures')).toContainText('Was diese Kennzahl ist', { ignoreCase: true })
    await expect(page.getByTestId('development-retest')).toBeVisible()
    const text = await page.locator('main').innerText()
    expect(text).not.toMatch(/Schwach\s+Durchschnitt/)
    expect((text.match(/keine belastbare Referenz|keine publizierte Vergleichsgruppe|Keine belastbare Gesellschaftsreferenz/g) ?? []).length).toBeLessThanOrEqual(1)
  })

  test('lange Zeiten stehen als Minuten und Sekunden', async ({ page }) => {
    await zeige(page, series('plank_hold', [90]), { plank_hold: 120 }, 'plank_hold-0')
    await expect(page.getByText(/2:00/)).toBeVisible()
    await expect(page.getByText(/\b120\s?s\b/)).toHaveCount(0)
  })
})

/** Zum Testabstand gibt es keine übernehmbare Quelle: die Oberfläche nennt ihn als KYDON-Vorgabe. */
test('ein voreingestellter Abstand heisst in jeder Sprache KYDON-Vorgabe', () => {
  for (const sprache of ['de', 'en', 'fr', 'es', 'sv', 'da', 'nb', 'nl']) {
    const texte = JSON.parse(readFileSync(`src/i18n/${sprache}.extra.json`, 'utf8'))
    for (const text of [texte.assessments.nextSuggested, texte.reminders.intervalsHint]) expect(text, sprache).toContain('KYDON')
    expect(texte.dashboard?.retestHint, sprache).toBeUndefined()
  }
})

test('verschiedene Messvarianten: die Variante des Ziels ist offen', () => {
  const gleich = [mk('farmers_carry', 30, 0, { loadKg: 24, distanceM: 40 }), mk('farmers_carry', 28, 1, { loadKg: 24, distanceM: 40 })]
  expect(goalVariantUnclear(gleich, gleich[1])).toBe(false)
  const gemischt = [...gleich, mk('farmers_carry', 80, 2, { loadKg: 40, distanceM: 40 })]
  expect(goalVariantUnclear(gemischt, gemischt[1])).toBe(true)
})
