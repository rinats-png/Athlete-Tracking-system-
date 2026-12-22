import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { REFERENCE_VERSION } from '../src/data/referenceModel'
import { REFERENCES, WITHHELD_REFERENCES } from '../src/data/references'
import { getTest } from '../src/data/testCatalog'
import { changeReport } from '../src/domain/change'
import { kioskResult } from '../src/domain/kiosk'
import { gapKey, meaningLines, reclassification } from '../src/domain/meaning'
import { nextTests, type NextTestInput } from '../src/domain/nextTest'
import { rateResult, type Rating } from '../src/domain/rating'
import { ruleIdOf } from '../src/domain/referenceSelection'
import { targetForNextLevel } from '../src/domain/targetValue'
import { referencesForTest } from '../src/domain/testModel'
import { isDay, validateTestInput, valueIssues } from '../src/domain/validation'
import { withheldGap } from '../src/features/tests/preparation'
import { formatDuration, formatMeasurement, formatNumber } from '../src/lib/format'
import { deriveMetrics, primaryValue } from '../src/lib/metrics/derive'
import type { StoredResult } from '../src/lib/store/localStore'
import { openGuest } from './helpers'

/** Mängel der unabhängigen Abnahme vom 22.12.2026, je Mangel ein Regressionsfall. Fiktive Daten. */

const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))

test.describe('M2: leeres Messdatum', () => {
  test('ein geleertes Datum ist ein Fehler, kein Datum', () => {
    expect(['', '2026', '0002-01-01', '2026-13-01', '2026-05-01'].map(isDay)).toEqual([false, false, false, false, true])
    const issues = validateTestInput(getTest('cooper_12min')!, { distanceM: 2800 }, { performedOn: '' })
    expect(issues).toContainEqual(expect.objectContaining({ field: 'performedOn', severity: 'error', messageKey: 'validation.date' }))
  })

  test('das Formular meldet das leere Datum und speichert nach der Korrektur', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await openGuest(page)
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/^Distanz/).fill('2800')
    await page.locator('#messdatum').fill('')
    const save = page.getByRole('button', { name: 'Ergebnis speichern' })
    await expect(page.locator('#messdatum-fehler')).toHaveText('Bitte ein gültiges Datum eintragen')
    await expect(save).toBeDisabled()
    await page.locator('#messdatum').fill('2026-05-01')
    await save.click()
    await page.waitForURL('**/ergebnis/**')
    expect((await stored(page)).athletes[0].results[0].performedAt).toContain('2026-05-01')
    expect(errors).toEqual([])
  })

  test('auch Beobachtung und Termin nehmen kein leeres Datum an', async ({ page }) => {
    await openGuest(page)
    for (const path of ['/beobachtung', '/diagnostik/neu']) {
      await page.goto(path, { waitUntil: 'domcontentloaded' })
      await page.locator('input[type="date"]').first().fill('')
      await expect(page.getByText('Bitte ein gültiges Datum eintragen'), path).toBeVisible()
    }
  })
})

/** Coachbestand: Eigenprofil plus eine Person. */
async function coach(page: Page) {
  await openGuest(page)
  await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const own = store.athletes[0]
    store.role = 'coach'
    store.athletes = [own, { ...own, id: 'p-1', name: 'Ida', results: [], audit: [] }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
}
const valuesOf = async (page: Page, index = 1) =>
  (await stored(page)).athletes[index].results.map((r: { values: Record<string, number> }) => Object.values(r.values)[0])

test.describe('M11: unmögliche Werte', () => {
  test('Kiosk: ein gewerteter Versuch ausserhalb der Katalogspanne ergibt kein Ergebnis', () => {
    expect(kioskResult('grip_strength', [{ value: 4000, valid: true }])).toBeNull()
    expect(kioskResult('grip_strength', [{ value: 40, valid: true }, { value: 4000, valid: true }])).toBeNull()
    // Als ungültig markiert bleibt der Rohwert stehen und zählt nicht.
    expect(kioskResult('grip_strength', [{ value: 40, valid: true }, { value: 4000, valid: false }])?.values).toEqual({ gripKg: 40 })
    expect(valueIssues(getTest('grip_strength')!, 'gripKg', 4000)[0].messageKey).toBe('validation.max')
  })

  test('Kiosk: 4000 kg werden gemeldet und nicht gespeichert', async ({ page }) => {
    await coach(page)
    await page.goto('/trainer/kiosk?test=grip_strength&tag=2026-05-01', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('kiosk-athlete-p-1').click()
    await page.getByTestId('kiosk-input-1').fill('4000')
    await expect(page.getByTestId('kiosk-attempt-1').getByRole('alert')).toHaveText('Höchstens 120 kg')
    await expect(page.getByTestId('kiosk-save')).toBeDisabled()
    await page.getByTestId('kiosk-input-1').fill('40')
    await page.getByTestId('kiosk-save').click()
    await expect(page.getByTestId('kiosk-all-done')).toBeVisible()
    expect(await valuesOf(page)).toEqual([40])
  })

  test('Gruppentest: 4000 kg und ein leeres Datum sperren das Speichern', async ({ page }) => {
    await coach(page)
    await page.goto('/trainer/gruppentest?test=grip_strength&tag=2026-05-01', { waitUntil: 'domcontentloaded' })
    const save = page.getByRole('button', { name: /Werte speichern/ })
    await page.getByLabel('Ida').fill('4000')
    await expect(page.getByRole('alert')).toHaveText('Höchstens 120 kg')
    await expect(save).toBeDisabled()
    await page.getByLabel('Ida').fill('40')
    await page.locator('input[type="date"]').fill('')
    await expect(page.getByRole('alert')).toHaveText('Bitte ein gültiges Datum eintragen')
    await expect(save).toBeDisabled()
    await page.locator('input[type="date"]').fill('2026-05-01')
    await save.click()
    await expect(page.getByText('1 von 1')).toBeVisible()
    expect(await valuesOf(page)).toEqual([40])
  })

  test('die nachträgliche Korrektur umgeht die Grenzen nicht', async ({ page }) => {
    const r = result('grip_strength', { gripKg: 40 })
    await seed(page, [r])
    await open(page, r)
    await page.getByRole('button', { name: 'Wert korrigieren' }).click()
    const form = page.locator('form').filter({ has: page.locator('input[type="date"]') })
    await form.locator('input[inputmode="decimal"]').first().fill('4000')
    await expect(form.getByRole('alert')).toHaveText('Höchstens 120 kg')
    await expect(form.locator('button[type="submit"]')).toBeDisabled()
    await form.locator('input[inputmode="decimal"]').first().fill('41')
    await form.locator('button[type="submit"]').click()
    await expect.poll(() => valuesOf(page, 0)).toEqual([41])
  })
})

const result = (slug: string, values: Record<string, number>, over: Partial<StoredResult> = {}): StoredResult => {
  const definition = getTest(slug)!
  const metrics = deriveMetrics(definition, values, { bodyWeightKg: 75, ageYears: 28, sex: 'male' })
  const at = over.performedAt ?? '2026-05-01T09:00:00.000Z'
  return {
    id: `${slug}-${at.slice(0, 10)}`, testSlug: slug, performedAt: at, values, metrics,
    score: primaryValue(definition, values, metrics), bodyWeightKg: 75, ageYears: 28, sex: 'male',
    assessmentId: null, attempts: [], attemptSelection: null,
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
    photo: null, createdAt: at, ...over,
  } as StoredResult
}
const nextInput = (over: Partial<NextTestInput> = {}): NextTestInput => ({
  disciplineId: null, additionalDisciplineIds: [], goalKey: null, sex: 'male', birthDate: '1998-01-01', reminderIntervalDays: {}, results: [], ...over,
})
/** Nachgestellte Gruppe: unabhängig davon, welche Referenzen gerade freigegeben sind. */
const ratingOn = (slug: string, metricKey: string, percentile: number, method: 'mean_sd' | 'percentiles'): Rating =>
  ({
    level: 'good', basis: 'percentile', alternatives: [], gap: null, metricKey,
    comparison: { entry: { testSlug: slug, metricKey, method, cohort: 'athlete', cohortLabel: { de: 'Gruppe', en: 'Group' } }, percentile },
  }) as unknown as Rating
const linesOf = (r: StoredResult, rating: Rating, results = [r], locale: 'de' | 'en' = 'de') =>
  meaningLines({ result: r, rating, results, locale, nextInput: nextInput({ results }) })

async function seed(page: Page, results: StoredResult[], locale = 'de', disciplineId: string | null = null) {
  await openGuest(page)
  await page.evaluate(({ list, lang, sport }) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    Object.assign(store.athletes[0].profile, { sex: 'male', birthDate: '1998-01-01', disciplineId: sport })
    store.athletes[0].results = list
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.locale', lang)
  }, { list: results, lang: locale, sport: disciplineId })
}
const open = async (page: Page, r: StoredResult) => {
  await page.goto(`/ergebnis/${r.id}`, { waitUntil: 'domcontentloaded' })
  await page.getByTestId('result-actions').waitFor()
}
const LOCALES = ['de', 'en', 'fr', 'es', 'nl', 'da', 'sv', 'nb']
const extra = (locale: string) => JSON.parse(readFileSync(`src/i18n/${locale}.extra.json`, 'utf8'))

test('M3: ohne Stufe steht der wahre Grund, «keine Vergleichsgruppe» nur, wenn keine hinterlegt ist', () => {
  const grip = result('grip_strength', { gripKg: 40 })
  const none: Rating = { level: null, basis: 'none', comparison: null, alternatives: [], gap: 'orientation_only', metricKey: 'gripKg' }
  expect(linesOf(grip, none)[0]).toMatchObject({ key: 'noLevel', fullKey: 'rating.gap.orientation_only' })
  expect(linesOf(grip, { ...none, gap: 'comparison_locked' })[0].fullKey).toBe('rating.gap.comparison_locked')
  // Für Griffkraft sind Gruppen hinterlegt: passt keine, heisst es nicht «es gibt keine».
  expect(gapKey('grip_strength', 'no_reference')).toBe('prep.selfNoMatch')
  expect(linesOf(result('rope_climb', { reps: 4, ropeHeightM: 5 }), { ...none, gap: 'no_reference' })[0]).toEqual({ key: 'noReference' })
})

test('M4: bei Zeiten liegen die Schwächeren über dem eigenen Wert, in 8 Sprachen', () => {
  const sprint = result('sprint_10m', { durationSeconds: 1.95 })
  expect(linesOf(sprint, ratingOn('sprint_10m', 'durationSeconds', 63, 'mean_sd'))[0]).toMatchObject({ key: 'percentileModelLower', params: { above: 63, below: 37 } })
  expect(linesOf(sprint, ratingOn('sprint_10m', 'durationSeconds', 63, 'percentiles'))[0].key).toBe('percentileLower')
  expect(linesOf(result('grip_strength', { gripKg: 40 }), ratingOn('grip_strength', 'gripKg', 63, 'percentiles'))[0]).toMatchObject({ key: 'percentile', params: { below: 63, above: 37 } })
  for (const locale of LOCALES) {
    for (const key of ['percentileLower', 'percentileModelLower']) {
      const text: string = extra(locale).meaning[key]
      expect(text.indexOf('{{above}}'), `${locale}.${key}`).toBeGreaterThan(0)
      expect(text.indexOf('{{below}}'), `${locale}.${key}`).toBeGreaterThan(text.indexOf('{{above}}'))
    }
  }
})

test('M5: Messstreuung ist die Schwankung, nicht die Nachweisgrenze; Zahlen im Format der Sprache', async ({ page }) => {
  const series = [50, 51, 50, 51].map((gripKg, i) => result('grip_strength', { gripKg }, { performedAt: `2026-0${i + 1}-05T09:00:00.000Z` }))
  const last = result('grip_strength', { gripKg: 51.5 })
  const all = [...series, last]
  const change = changeReport(all, last)
  const { params } = linesOf(last, ratingOn('grip_strength', 'gripKg', 50, 'percentiles'), all)[1]
  expect(params).toMatchObject({ error: formatNumber(change.typicalErrorPercent, 'de', 1), detectable: formatNumber(change.detectablePercent, 'de', 1) })
  expect(params!.error).not.toBe(params!.detectable)
  for (const locale of LOCALES) for (const key of ['changeNoise', 'changeBetter', 'changeWorse']) expect(extra(locale).meaning[key], locale).toMatch(/\{\{error\}\}.*\{\{detectable\}\}/)
  await seed(page, all)
  await open(page, last)
  await expect(page.getByText(`Deine Messstreuung liegt bei ${params!.error} %`)).toBeVisible()
})

test('M6: Sprintzeiten tragen Hundertstel, gerundet wird vor dem Zerlegen', async ({ page }) => {
  expect(formatMeasurement(1.95, 's', 'de')).toEqual({ value: '1,95', unit: 's' })
  expect(formatMeasurement(1.95, 's', 'en').value).toBe('1.95')
  expect(formatMeasurement(45, 's', 'de').value).toBe('45,0')
  expect(formatMeasurement(1.95 - 1.9, 's', 'de').value).toBe('0,05')
  expect(formatDuration(119.7)).toBe('2:00')
  expect(formatDuration(3599.8)).toBe('1:00:00')
  expect(formatMeasurement(430, 's', 'de')).toEqual({ value: '7:10', unit: '' })
  const before = result('sprint_10m', { durationSeconds: 1.98 }, { performedAt: '2026-04-01T09:00:00.000Z' })
  const now = result('sprint_10m', { durationSeconds: 1.95 })
  await seed(page, [before, now])
  await open(page, now)
  await expect(page.locator('p.readout').first()).toHaveText(/^1,95\ss$/)
  await expect(page.getByTestId('self-comparison')).toContainText(/1,98\ss/)
  await expect(page.getByTestId('self-comparison')).toContainText(/0,03\ss/)
})

test('M7: ein Abstand unter der Anzeigegenauigkeit steht nie als «0 schneller» da', () => {
  // 0,05 s sind sichtbar, 0,004 s nicht.
  expect(formatMeasurement(0.05, 's', 'de').value).toMatch(/[1-9]/)
  expect(formatMeasurement(0.004, 's', 'de').value).not.toMatch(/[1-9]/)
  for (const locale of LOCALES) {
    expect(extra(locale).result.targetLineClose, locale).toContain('{{value}}')
    expect(extra(locale).result.targetLineClose, locale).not.toContain('{{distance}}')
  }
})

test('M7: am Ergebnis steht der knappe Abstand in Worten', async ({ page }) => {
  const context = { sex: 'male' as const, birthDate: '1998-01-01', disciplineIds: ['mma'] }
  const at = (jumpHeightCm: number) => {
    const r = result('countermovement_jump', { jumpHeightCm })
    const rating = rateResult(r, context)
    return { r, target: targetForNextLevel(rating.comparison, rating.level, r.score, 'higher_is_better') }
  }
  // Sprunghöhen in Zehntelzentimetern: eine liegt unter 0,5 cm vor der nächsten Stufe.
  const near = Array.from({ length: 700 }, (_, i) => at(10 + i / 10)).find((x) => x.target && x.target.distance < 0.4)
  test.skip(!near, 'zurzeit keine freigegebene Sprungreferenz')
  await seed(page, [near!.r], 'de', 'mma')
  await open(page, near!.r)
  await expect(page.getByText('Der Abstand zu deinem Wert ist kleiner als die angezeigte Genauigkeit.')).toBeVisible()
  await expect(page.locator('main')).not.toContainText('— 0 cm')
})

test('M8: der Untertitel behauptet weder vier Sätze noch nur eigene Daten', () => {
  for (const locale of LOCALES) expect(extra(locale).meaning.hint, locale).not.toMatch(/^(Vier|Four|Quatre|Cuatro|Vier|Fire|Fyra)\b/)
})

test('M9: unbekannte Regel ist zurückgezogen, ein geändertes Profil ist neu berechnet', () => {
  const r = result('grip_strength', { gripKg: 40 })
  const known = REFERENCES[0]
  const context = { sex: null, birthDate: null, disciplineIds: [] }
  expect(reclassification({ ...r, reference: { ruleId: 'frueher', referenceVersion: '2025-01-01' } }, context)).toBe('withdrawn')
  expect(reclassification({ ...r, testSlug: 'rope_climb', reference: { ruleId: ruleIdOf(known), referenceVersion: REFERENCE_VERSION } }, context)).toBe('recalculated')
  expect(reclassification(r, context)).toBeNull()
})

test('M10: ohne Geburtsdatum gilt keine altersgebundene Referenz als passend', () => {
  const bounded = (slug: string) => referencesForTest(getTest(slug)!).every((e) => e.ageMin > 0 || e.ageMax < 120)
  const asOf = new Date('2026-05-01T12:00:00Z')
  const withAge = nextTests(nextInput(), asOf).filter((s) => s.reasons.includes('reference') && bounded(s.slug))
  expect(withAge.length).toBeGreaterThan(0)
  const without = nextTests(nextInput({ birthDate: null }), asOf).filter((s) => s.reasons.includes('reference') && bounded(s.slug))
  expect(without.map((s) => s.slug)).toEqual([])
})

test('M12: das Fotodatum folgt der App-Sprache', async ({ page }) => {
  const dataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
  const r = result('grip_strength', { gripKg: 40 }, { photo: { dataUrl, addedAt: '2026-05-01T09:00:00.000Z' } })
  await seed(page, [r], 'en')
  await open(page, r)
  await expect(page.getByText(/01 May 2026|May 01, 2026/).first()).toBeVisible()
  await expect(page.locator('main')).not.toContainText('Mai 2026')
})

test('N2: die Vorbereitung nennt den Grund, wenn eine belegte Norm gesperrt ist', () => {
  const person = { sex: 'male' as const, birthDate: '1998-01-01', disciplineIds: ['wrestling'] }
  const locked = WITHHELD_REFERENCES.find((w) => w.reason === 'protocol' && w.testSlug === 'special_wrestling_fitness_test')!
  expect(locked).toBeTruthy()
  expect(withheldGap(getTest('special_wrestling_fitness_test')!, person, '2026-05-01')).toBe('comparison_locked')
  expect(withheldGap(getTest('rope_climb')!, person, '2026-05-01')).toBeNull()
})
