import { expect, test, type Page } from '@playwright/test'
import { getTest } from '../src/data/testCatalog'
import { checkEntry, enteredValues, resolveSplits } from '../src/domain/flyingSplits'
import { kioskSupported } from '../src/domain/kiosk'
import { sameProtocol } from '../src/domain/protocolMatch'
import { hasErrors } from '../src/domain/validation'
import { deriveMetrics } from '../src/lib/metrics/derive'
import type { StoredAthlete, StoredResult } from '../src/lib/store/localStore'
import { openGuest } from './helpers'

/** Fliegende 20 m aus zwei Zwischenzeiten eines 40-m-Sprints (K-015, K-016, K-019). Fiktive Werte. */

const sprint = getTest('flying_sprint_20m')!
const check = (values: Record<string, number>, stored?: Record<string, number>) => checkEntry(sprint, values, { performedOn: '2026-12-01', stored })
const meldungen = (values: Record<string, number>) => check(values).issues.filter((i) => i.severity === 'error').map((i) => `${i.field}:${i.messageKey}`)
const tempo = (values: Record<string, number>) => deriveMetrics(sprint, values, { bodyWeightKg: 75, ageYears: 25, sex: 'male' }).avg_velocity_m_s

test.describe('Fachlogik', () => {
  test('Differenz auf Hundertstel, Zwischenzeiten bleiben, Tempo passt dazu', () => {
    const { values, issues } = check({ split20S: 2.41, split40S: 4.75 })
    expect(hasErrors(issues)).toBe(false)
    expect(values).toEqual({ split20S: 2.41, split40S: 4.75, durationSeconds: 2.34, flyingRunUp: 1 })
    expect(tempo(values)).toBeCloseTo(20 / 2.34, 3)
  })

  test('die direkte Zeit geht weiter wie bisher, ohne Variante zu raten', () => {
    expect(check({ durationSeconds: 2.4 })).toEqual({ values: { durationSeconds: 2.4 }, issues: [] })
    expect(meldungen({})).toEqual(['durationSeconds:validation.required'])
  })

  test('nur eine Zwischenzeit: eine Meldung, keine Zeit', () => {
    expect(meldungen({ split20S: 2.41 })).toEqual(['split40S:validation.splitBoth'])
    expect(meldungen({ split40S: 4.75 })).toEqual(['split20S:validation.splitBoth'])
    expect(meldungen({ split40S: 4.75, durationSeconds: 2.34 })).toEqual(['split20S:validation.splitBoth'])
  })

  test('vertauscht oder gleich: Fehler, nichts wird getauscht', () => {
    for (const [a, b] of [[4.75, 2.41], [3, 3]]) {
      const values = { split20S: a, split40S: b }
      expect(meldungen(values)).toEqual(['split40S:validation.splitOrder'])
      expect(resolveSplits(sprint, values).values).toEqual(values)
    }
  })

  test('Differenz ausserhalb der Grenzen der Messstrecke', () => {
    expect(meldungen({ split20S: 3, split40S: 4 })).toEqual(['durationSeconds:validation.min'])
    expect(meldungen({ split20S: 3, split40S: 9.5 })).toEqual(['durationSeconds:validation.max'])
  })

  test('direkte Zeit und Zwischenzeiten: gleich ist gut, verschieden ein Fehler', () => {
    expect(meldungen({ split20S: 2.41, split40S: 4.75, durationSeconds: 2.34 })).toEqual([])
    expect(meldungen({ split20S: 2.41, split40S: 4.75, durationSeconds: 2.35 })).toEqual(['durationSeconds:validation.splitConflict'])
  })

  test('Anlauf: 20 m gehört zu den Zwischenzeiten, ein anderer widerspricht', () => {
    expect(meldungen({ split20S: 2.41, split40S: 4.75, flyingRunUp: 1 })).toEqual([])
    for (const flyingRunUp of [2, 3]) expect(meldungen({ split20S: 2.41, split40S: 4.75, flyingRunUp })).toEqual(['split20S:validation.splitRunUp'])
    expect(meldungen({ durationSeconds: 2.3, flyingRunUp: 2 })).toEqual([])
  })

  test('Korrektur: die gebildete Zeit steht nicht im Weg und entsteht neu', () => {
    const stored = check({ split20S: 2.41, split40S: 4.75 }).values
    const form = enteredValues(stored)
    expect(form).toEqual({ split20S: 2.41, split40S: 4.75, flyingRunUp: 1 })
    const neu = check({ ...form, split40S: 4.81 }, stored)
    expect(neu.issues).toEqual([])
    expect(neu.values.durationSeconds).toBe(2.4)
    expect(tempo(neu.values)).toBeCloseTo(20 / 2.4, 3)
    // Eine selbst eingetragene Zeit bleibt stehen.
    expect(enteredValues({ durationSeconds: 2.3 })).toEqual({ durationSeconds: 2.3 })
  })

  test('Anlauf trennt die Reihen; Pflichtfeld und Kiosk bleiben', () => {
    const r = (values: Record<string, number>) =>
      ({ testSlug: 'flying_sprint_20m', values, protocol: { version: null, method: null }, context: { equipment: '' }, attemptSelection: null }) as unknown as StoredResult
    expect(sameProtocol(r({ durationSeconds: 2.3 }), r({ durationSeconds: 2.34, flyingRunUp: 1 }))).toBe(false)
    expect(sameProtocol(r({ durationSeconds: 2.3, flyingRunUp: 1 }), r({ durationSeconds: 2.34, flyingRunUp: 1, split20S: 2.41, split40S: 4.75 }))).toBe(true)
    expect(sprint.fields.filter((f) => f.required).map((f) => f.key)).toEqual(['durationSeconds'])
    expect(kioskSupported('flying_sprint_20m')).toBe(true)
  })
})

const results = (page: Page): Promise<StoredResult[]> =>
  page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes as StoredAthlete[])[0].results)
const open = async (page: Page) => {
  await openGuest(page)
  await page.goto('/tests/flying_sprint_20m', { waitUntil: 'domcontentloaded' })
}

test('Erfassen über Zwischenzeiten bis zum Ergebnis, Korrektur bildet die Zeit neu', async ({ page }) => {
  await open(page)
  const form = page.locator('#ergebnis-erfassen')
  await form.getByLabel(/Zeit bei 20 m/).fill('2,41')
  await form.getByLabel(/Zeit bei 40 m/).fill('4,75')
  await expect(page.getByTestId('split-time')).toContainText('2,34')
  await expect(page.getByTestId('variant-flyingRunUp')).toHaveValue('1')
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await expect(page).toHaveURL(/ergebnis/)
  await expect(page.getByTestId('result-variant').first()).toHaveText('Anlauf: 20 m aus dem Stand')
  expect((await results(page))[0].values).toEqual({ split20S: 2.41, split40S: 4.75, durationSeconds: 2.34, flyingRunUp: 1 })

  await page.getByRole('button', { name: 'Wert korrigieren' }).click()
  const korrektur = page.getByTestId('variant-flyingRunUp').locator('xpath=ancestor::form')
  await korrektur.getByLabel(/Zeit bei 40 m/).fill('4,81')
  await korrektur.getByRole('button').first().click()
  await expect.poll(async () => (await results(page))[0].values.durationSeconds).toBe(2.4)
  const [r] = await results(page)
  expect(r.metrics.avg_velocity_m_s).toBeCloseTo(20 / 2.4, 3)
  expect(r.score).toBe(2.4)
})

test('vertauschte Zeiten lassen sich nicht speichern', async ({ page }) => {
  await open(page)
  const form = page.locator('#ergebnis-erfassen')
  await form.getByLabel(/Zeit bei 20 m/).fill('4,75')
  await form.getByLabel(/Zeit bei 40 m/).fill('2,41')
  await expect(form.getByRole('alert')).toHaveText('Die Zeit bei 40 m muss grösser sein als die Zeit bei 20 m')
  await expect(page.getByRole('button', { name: 'Ergebnis speichern' })).toBeDisabled()
  expect(await results(page)).toEqual([])
})
