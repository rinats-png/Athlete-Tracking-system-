import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { REFERENCE_VERSION } from '../src/data/referenceModel'
import { compareToEntry, REFERENCES, WITHHELD_REFERENCES } from '../src/data/references'
import { getTest, TEST_CATALOG } from '../src/data/testCatalog'
import { testImageUrl } from '../src/data/testImages'
import { LIBRARY_PROCEDURES } from '../src/data/testProcedureLibrary'
import { confidenceScore } from '../src/domain/analytics'
import { changeReport } from '../src/domain/change'
import { assessQuality } from '../src/domain/dataQuality'
import { kioskResult } from '../src/domain/kiosk'
import { gapKey, meaningLines, reclassification } from '../src/domain/meaning'
import { nextTests, type NextTestInput } from '../src/domain/nextTest'
import { type Rating } from '../src/domain/rating'
import { ruleIdOf } from '../src/domain/referenceSelection'
import { targetForNextLevel } from '../src/domain/targetValue'
import { referencesForTest } from '../src/domain/testModel'
import { valueIssues } from '../src/domain/validation'
import { isDay, validateTestInput } from '../src/domain/inputValidation'
import { phaseAt } from '../src/domain/testPhases'
import { withheldGap } from '../src/features/tests/preparation'
import { formatDuration, formatMeasurement, formatNumber } from '../src/lib/format'
import { deriveMetrics, primaryValue } from '../src/lib/metrics/derive'
import type { StoredResult } from '../src/lib/store/localStore'
import { openGuest } from './helpers'
import { withReference } from './referenceFixture'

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
    const save = page.getByRole('button', { name: /Werte? speichern/ })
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

async function seed(page: Page, results: StoredResult[], locale = 'de', disciplineId: string | null = null, birthDate = '1998-01-01') {
  await openGuest(page)
  await page.evaluate(({ list, lang, sport, born }) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    Object.assign(store.athletes[0].profile, { sex: 'male', birthDate: born, disciplineId: sport })
    store.athletes[0].results = list
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.locale', lang)
  }, { list: results, lang: locale, sport: disciplineId, born: birthDate })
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
  expect(linesOf(result('rope_climb', { reps: 4, heightM: 5 }), { ...none, gap: 'no_reference' })[0]).toEqual({ key: 'noReference' })
})

test('M4: bei Zeiten zählt schneller als besser, der Platz steht als Bereich, in 8 Sprachen', () => {
  const placed = (slug: string, metricKey: string, value: number, marks: [number, number][]): Rating => {
    const rating = ratingOn(slug, metricKey, 63, 'percentiles')
    Object.assign(rating.comparison!.entry, { source: { study: 'Beispiel', n: 5000 } })
    Object.assign(rating.comparison!, { value, shown: { persons: 5000, percentiles: marks.map(([p, v]) => ({ p, value: v })) } })
    return rating
  }
  const sprint = result('sprint_10m', { durationSeconds: 1.85 })
  expect(linesOf(sprint, placed('sprint_10m', 'durationSeconds', 1.85, [[25, 2], [50, 1.9], [75, 1.8]]))[0]).toMatchObject({ key: 'rankBetween', params: { from: 50, to: 75 } })
  expect(linesOf(result('grip_strength', { gripKg: 45 }), placed('grip_strength', 'gripKg', 45, [[25, 30], [50, 40], [75, 50]]))[0]).toMatchObject({ key: 'rankBetween', params: { from: 50, to: 75 } })
  // Aus Mittelwert und Streuung gerechnet: kein Platz.
  expect(linesOf(sprint, ratingOn('sprint_10m', 'durationSeconds', 63, 'mean_sd'))[0].key).not.toMatch(/percentile|rank/i)
  for (const locale of LOCALES) {
    const text: string = extra(locale).meaning.rankBetween
    expect(text, locale).toMatch(/\{\{from\}\}[^]*\{\{to\}\}/)
  }
})

test('M5: der Text nennt die Nachweisgrenze mit Einheit, wie der Block darunter; Zahlen im Format der Sprache', async ({ page }) => {
  const series = [50, 51, 50, 51].map((gripKg, i) => result('grip_strength', { gripKg }, { performedAt: `2026-0${i + 1}-05T09:00:00.000Z` }))
  const last = result('grip_strength', { gripKg: 51.5 })
  const all = [...series, last]
  const change = changeReport(all, last)
  const { params } = linesOf(last, ratingOn('grip_strength', 'gripKg', 50, 'percentiles'), all)[1]
  // Mittel 50,5, Streuung 0,707: 51,5 liegt 2,0 % darüber, die Grenze bei 6,2 %.
  expect(params).toMatchObject({ change: '2,0\u00a0%', limit: `${formatNumber(change.detectablePercent, 'de', 1)}\u00a0%` })
  for (const locale of LOCALES) for (const key of ['changeNoise', 'changeBetter', 'changeWorse']) expect(extra(locale).meaning[key], locale).toMatch(/\{\{change\}\}[^]*\{\{limit\}\}/)
  await seed(page, all)
  await open(page, last)
  // Auftrag 13: «Was bedeutet das?» steht unter «Wie genau ist das Ergebnis?».
  await page.getByTestId('result-accuracy').locator('summary').first().click()
  await expect(page.getByText(/Unterschied zu deinen Messungen davor\. Erst mehr als/)).toBeVisible()
  await expect(page.getByTestId('development-comparison')).toContainText(String(params!.limit))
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

test('M7: der Rechenkern nennt den knappen Abstand, mit einer erfundenen Gruppe', () => {
  // Der Bestand trägt keine Stufe mehr (Regel der Gruppengrössen); die Rechnung bleibt für künftige Quellen geprüft.
  withReference({ testSlug: 'grip_strength', metricKey: 'gripKg', method: 'mean_sd', mean: 50, sd: 8, disciplineIds: undefined }, (entry) => {
    const ziel = (gripKg: number) => targetForNextLevel(compareToEntry(entry, gripKg, 'higher_is_better'), 'average', gripKg, 'higher_is_better')
    const weit = ziel(35)!
    expect(weit.distance).toBeGreaterThan(1)
    const knapp = ziel(weit.value - 0.004)!
    expect(knapp.value).toBeCloseTo(weit.value, 6)
    expect(formatMeasurement(knapp.distance, 'kg', 'de').value).not.toMatch(/[1-9]/)
    expect(ziel(weit.value + 0.004)).toBeNull()
  })
})

test('M7: ohne Stufe im Bestand behauptet kein Ergebnis ein nächstes Ziel', async ({ page }) => {
  // Kein Eintrag trägt eine Stufe, also gibt es für keinen Test ein nächstes Ziel.
  expect(REFERENCES.filter((e) => !e.orientationOnly && !['mean', 'median'].includes(e.method)).map((e) => e.id)).toEqual([])
  const zeile = extra('de').result
  const griff = result('grip_strength', { gripKg: 30, posture: 1 }, { performedAt: '2013-05-01T09:00:00.000Z', ageYears: 15 })
  const beuge = result('back_squat_1rm', { loadKg: 200, reps: 1, liftEvent: 1, liftGear: 1, dopingTested: 1 }, { bodyWeightKg: 83, protocol: { version: '1.0', method: 'direct_1rm', tester: '', deviation: '', abortReason: '', invalidAttempts: [] } })
  await seed(page, [griff, beuge], 'de', 'powerlifting')
  for (const [r, vergleich] of [[griff, 'Perzentil'], [beuge, 'innerhalb des Wettkampffelds']] as const) {
    await open(page, r)
    // Der Vergleich selbst steht da, nur kein Ziel.
    await expect(page.locator('main'), r.testSlug).toContainText(vergleich)
    await expect(page.locator('main'), r.testSlug).not.toContainText(zeile.target)
    await expect(page.locator('main'), r.testSlug).not.toContainText('verlangt diese Referenz')
    await expect(page.locator('main'), r.testSlug).not.toContainText('— 0 kg')
  }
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
  withReference({ testSlug: 'grip_strength', metricKey: 'gripKg', method: 'mean_sd', mean: 50, sd: 8, disciplineIds: undefined }, () => {
  const withAge = nextTests(nextInput(), asOf).filter((s) => s.reasons.includes('reference') && bounded(s.slug))
  expect(withAge.length).toBeGreaterThan(0)
  const without = nextTests(nextInput({ birthDate: null }), asOf).filter((s) => s.reasons.includes('reference') && bounded(s.slug))
  expect(without.map((s) => s.slug)).toEqual([])
  })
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

test.describe('P0: Uhr mit Pausen', () => {
  test('SWFT läuft 130 s, SJFT 95 s, und die Abschnitte ergeben die Dauer', () => {
    expect(getTest('special_wrestling_fitness_test')!.protocol.durationSeconds).toBe(130)
    expect(getTest('special_judo_fitness_test')!.protocol.durationSeconds).toBe(95)
    for (const { slug, protocol } of TEST_CATALOG) {
      if (protocol.phases) expect(protocol.phases.reduce((sum, p) => sum + p.seconds, 0), slug).toBe(protocol.durationSeconds)
    }
    const phases = getTest('special_judo_fitness_test')!.protocol.phases!
    expect([0, 14.9, 15, 24.9, 25, 55, 65, 94.9].map((s) => { const p = phaseAt(phases, s)!; return `${p.rest ? 'P' : 'S'}${p.set}` })).toEqual(['S1', 'S1', 'P2', 'P2', 'S2', 'P3', 'S3', 'S3'])
    expect(phaseAt(phases, 20)).toMatchObject({ left: 5, sets: 3 })
    expect(phaseAt(phases, 95)).toBeNull()
  })

  test('die Uhr nennt Serie und Pause', async ({ page }) => {
    await openGuest(page)
    await page.clock.install()
    await page.goto('/tests/special_wrestling_fitness_test', { waitUntil: 'domcontentloaded' })
    const phase = page.getByTestId('timer-phase')
    await expect(phase).toContainText('Serie 1 von 3')
    await page.getByRole('checkbox', { name: /Leistungsgrenze/ }).check()
    await page.getByRole('button', { name: 'Starten', exact: true }).or(page.getByRole('button', { name: 'Start', exact: true })).first().click()
    await page.clock.runFor(31_000)
    await expect(phase).toContainText('Pause')
    await page.clock.runFor(20_000)
    await expect(phase).toContainText('Serie 2 von 3')
    await page.clock.runFor(80_000)
    await expect(phase).toHaveCount(0)
  })
})

test('P0: der SWFT nennt überall einen Partner, in allen Sprachen', () => {
  const swft = getTest('special_wrestling_fitness_test')!
  const library = LIBRARY_PROCEDURES.special_wrestling_fitness_test
  const texts = [library.setup!, ...library.steps!, swft.instructions, swft.summary, swft.equipment!]
  expect(texts.map((x) => x.de).join(' ')).not.toMatch(/zwei|abwechselnd|Partnern/i)
  for (const locale of LOCALES.filter((l) => l !== 'de' && l !== 'en')) {
    const content = JSON.parse(readFileSync(`src/i18n/content/${locale}.json`, 'utf8'))
    for (const x of texts) expect(content[x.en], `${locale}: ${x.en}`).toBeTruthy()
  }
})

test('P0: das Bild zum Anzuggriff zeigt die Haltung der Anleitung', () => {
  // Vom Halten am Judogi: Ellenbogen gebeugt, Füsse frei. Das alte Bild hing gestreckt mit den Füssen am Boden.
  expect(testImageUrl('gi_grip_hang')).toBe(testImageUrl('judogi_chin_up_hold'))
})

test('P0: ein nachgetragenes Geburtsdatum schliesst die Alterslücke der Datenqualität', async ({ page }) => {
  const r = result('grip_strength', { gripKg: 40 }, { ageYears: null })
  const person = { sex: 'male' as const, birthDate: '1998-01-01' }
  expect(assessQuality(r).reasons).toContain('quality.noBenchmarkContext')
  expect(assessQuality(r, { ...person, birthDate: null }).reasons).toContain('quality.noBenchmarkContext')
  expect(assessQuality(r, person)).toEqual({ status: 'valid', reasons: [] })
  const asOf = new Date('2026-05-02T12:00:00Z')
  const share = (p?: typeof person) => confidenceScore([r], asOf, p).components.find((c) => c.key === 'quality')!.value
  expect([share(), share(person)]).toEqual([0, 1])
  await seed(page, [r])
  await open(page, r)
  await expect(page.locator('main')).not.toContainText('Alter fehlt')
})

test('P0: Werte nach früherer Anleitung sind auf jeder Seite gekennzeichnet', async ({ page }) => {
  const values = { throwsA: 5, throwsB: 9, throwsC: 9, hrEnd: 180, hrAfter1min: 150 }
  const old = [1, 2].map((d) => result('special_judo_fitness_test', values, { performedAt: `2026-05-0${d}T09:00:00.000Z`, assessmentId: 't1' }))
  await seed(page, old, 'de', 'judo')
  await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    store.athletes[0].assessments = [{ id: 't1', title: 'Mai', performedOn: '2026-05-01', status: 'completed', plannedTestSlugs: ['special_judo_fitness_test'], createdAt: '2026-05-01T09:00:00.000Z', completedAt: '2026-05-02T09:00:00.000Z' }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
  const paths = ['/', '/uebersicht', '/performance', '/verlauf', '/verlauf/werte', '/diagnostik/t1', '/diagnostik/t1/abschluss', '/sport/judo', '/tests/special_judo_fitness_test/details', '/analyse']
  for (const path of paths) {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await expect.soft(page.locator('main').getByText(/Frühere Anleitung/).filter({ visible: true }).first(), path).toBeVisible()
  }
  // Nach der berichtigten Anleitung gemessen: keine Kennzeichnung.
  await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    for (const r of store.athletes[0].results) r.protocol.version = '1.1'
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
  for (const path of ['/uebersicht', '/diagnostik/t1/abschluss']) {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main').getByText(/Special Judo/).first()).toBeVisible()
    await expect(page.getByText(/Frühere Anleitung/)).toHaveCount(0)
  }
})
