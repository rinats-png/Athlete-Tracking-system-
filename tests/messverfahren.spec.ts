import { expect, test, type Page } from '@playwright/test'
import { MEASUREMENT_METHODS } from '../src/data/protocolV1'
import { METHOD_CHOICES, methodChoicesFor, PROTOCOL_V1 } from '../src/data/protocolTexts'
import { getTest } from '../src/data/testCatalog'
import { changeReport, comparableResults } from '../src/domain/change'
import { metricSeries } from '../src/domain/cockpit'
import { compareOnTest } from '../src/domain/groupCompare'
import { groupStats } from '../src/domain/groupStats'
import { personalBests } from '../src/domain/historyQuery'
import { journey } from '../src/domain/journey'
import { isPresetMethod, sameProtocol, statedMethod } from '../src/domain/protocolMatch'
import { moduleReadout } from '../src/domain/sportModule'
import { isPersonalBest } from '../src/lib/scoring'
import type { StoredAthlete, StoredResult } from '../src/lib/store/localStore'
import { CURRENT_SCHEMA_VERSION, emptyData, parseStoredData } from '../src/lib/store/schema'
import de from '../src/i18n/de.json' with { type: 'json' }
import extra from '../src/i18n/de.extra.json' with { type: 'json' }
import { openGuest } from './helpers'

/** Messverfahren je Ergebnis: Sprung, Zeitnahme, VO₂max-Modus. Fiktive Werte. */

const result = (id: string, testSlug: string, date: string, score: number, method: string | null, over: Partial<StoredResult> = {}): StoredResult =>
  ({
    id, testSlug, performedAt: `${date}T09:00:00.000Z`, values: {}, metrics: {}, score,
    protocol: { version: null, method, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', equipment: '', timeOfDay: null },
    bodyWeightKg: 75, ageYears: 25, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null,
    createdAt: `${date}T09:00:00.000Z`, ...over,
  }) as unknown as StoredResult
const person = (id: string, results: StoredResult[]) => ({ ...emptyData().athletes[0], id, name: id, results }) as StoredAthlete

test.describe('Fachlogik', () => {
  test('jeder Eintrag ist ein Katalogtest, jedes Verfahren hat einen Namen', () => {
    for (const [slug, methods] of Object.entries(METHOD_CHOICES)) {
      expect(getTest(slug), slug).toBeDefined()
      expect(new Set(methods).size).toBe(methods.length)
      const spec = PROTOCOL_V1[slug]
      if (spec) expect(spec.methods, slug).toEqual(methods)
    }
    for (const m of MEASUREMENT_METHODS) expect(Object.keys(extra.protocol.methods)).toContain(m)
    expect(methodChoicesFor('vo2max_ergospirometry')).toEqual(['treadmill', 'cycle_ergometer'])
    expect(methodChoicesFor('grip_strength')).toEqual([])
  })

  for (const [slug, a, b, first, second] of [
    ['countermovement_jump', 'contact_mat', 'force_plate', 38, 42],
    ['sprint_30m', 'light_gate', 'hand_stopwatch', 4.5, 4.2],
    ['t_test_agility', 'light_gate', 'timing_app', 10.5, 10.1],
    ['vo2max_ergospirometry', 'cycle_ergometer', 'treadmill', 50, 55],
  ] as const) {
    test(`${slug}: Wechsel von ${a} zu ${b} ist weder Veränderung noch Bestwert`, () => {
      const old = result('a', slug, '2026-01-01', first, a)
      const next = result('b', slug, '2026-02-01', second, b)
      const all = [old, next]
      expect(sameProtocol(old, next)).toBe(false)
      expect(changeReport(all, next)).toMatchObject({ verdict: 'first', otherProtocol: 1, previous: null })
      expect(isPersonalBest(all, next)).toBe(false)
      expect(comparableResults(all, slug).map((r) => r.id)).toEqual(['b'])
      expect(personalBests(all).find((p) => p.result.testSlug === slug)).toMatchObject({ attempts: 1 })
      expect(journey(all, []).filter((n) => n.kind === 'personal_best')).toEqual([])
      expect(metricSeries({ kind: 'test', key: slug } as never, [], [], all).map((p) => p.value)).toEqual([second])

      // Gegenprobe: gleiches Verfahren wird verglichen und kann ein Bestwert sein.
      const same = [old, result('c', slug, '2026-02-01', second, a)]
      expect(changeReport(same, same[1]).previous?.id).toBe('a')
      expect(isPersonalBest(same, same[1])).toBe(true)
      expect(journey(same, []).filter((n) => n.kind === 'personal_best')).toHaveLength(1)
    })
  }

  test('ohne Angabe ist unbekannt: nur mit unbekannt vergleichbar, nie mit einem benannten Verfahren', () => {
    const legacy = result('a', 'sprint_30m', '2026-01-01', 4.6, null)
    const alsoLegacy = result('b', 'sprint_30m', '2026-01-10', 4.5, null)
    const gate = result('c', 'sprint_30m', '2026-02-01', 4.4, 'light_gate')
    expect(statedMethod(legacy)).toBeNull()
    expect(sameProtocol(legacy, alsoLegacy)).toBe(true)
    expect(sameProtocol(alsoLegacy, gate)).toBe(false)
  })

  test('Illinois: die alte stille Vorgabe «Lichtschranke» gilt als unbekannt, die Handzeit bleibt eine Angabe', () => {
    const v = (id: string, version: string, method: string | null) => {
      const r = result(id, 'illinois_agility', '2026-01-01', 16, method)
      return { ...r, protocol: { ...r.protocol, version } }
    }
    const preset = v('a', '1.0', 'light_gate')
    expect(isPresetMethod(preset)).toBe(true)
    expect(statedMethod(preset)).toBeNull()
    expect(sameProtocol(preset, v('b', '1.1', 'light_gate'))).toBe(false)
    expect(sameProtocol(preset, v('c', '1.1', null))).toBe(true)
    // Wer damals umgestellt hat, hat gewählt: das bleibt mit heutigen Handzeiten vergleichbar.
    expect(sameProtocol(v('d', '1.0', 'hand_stopwatch'), v('e', '1.1', 'hand_stopwatch'))).toBe(true)
  })

  test('Alter Bestand bleibt Wort für Wort: keine Migration, kein geratenes Verfahren', () => {
    const data = emptyData()
    const old = { ...result('a', 'sprint_30m', '2026-01-01', 4.6, null), notes: '', values: { durationSeconds: 4.6 }, metrics: {} }
    const { context: _context, ...stored } = old
    data.athletes[0].results = [stored as unknown as StoredResult]
    const parsed = parseStoredData(JSON.parse(JSON.stringify(data)))
    expect(parsed.report.migratedFrom ?? CURRENT_SCHEMA_VERSION).toBe(CURRENT_SCHEMA_VERSION)
    expect(parsed.data!.athletes[0].results[0].protocol).toMatchObject({ version: null, method: null })
  })

  test('VO₂max aus Cooper gegen VO₂max aus dem Beep-Test ist keine Veränderung', () => {
    const vo2 = (id: string, slug: string, date: string, value: number) => result(id, slug, date, value, null, { metrics: { vo2max_ml_kg_min: value } })
    const read = (rs: StoredResult[]) => moduleReadout(rs, 'running' as never)!.metrics.find((m) => m.key === 'vo2max_ml_kg_min')!
    const cooper = vo2('a', 'cooper_12min', '2026-01-01', 48)
    const beep = vo2('b', 'beep_test_20m', '2026-03-01', 52)
    expect(read([cooper, beep])).toMatchObject({ latest: 52, fromTest: 'beep_test_20m', previous: null, change: null })
    // Der ältere Beep-Test wird gefunden, auch wenn ein Cooper-Lauf dazwischen liegt.
    expect(read([vo2('c', 'beep_test_20m', '2025-12-01', 50), cooper, beep])).toMatchObject({ previous: 50, change: 2 })
  })

  test('Gruppe: der Median mischt keine Verfahren; der Vergleich nennt den Vorbehalt', () => {
    const at = (id: string, score: number, m: string | null) => person(id, [result(id, 'sprint_30m', '2026-03-01', score, m)])
    const mixed = [at('a', 4.5, 'light_gate'), at('b', 4.7, 'light_gate'), at('c', 4.1, 'hand_stopwatch'), at('d', 4.0, null)]
    expect(groupStats(mixed, 'sprint_30m', '2026-03-01')).toMatchObject({ measured: 2, otherMethod: 2, best: 4.5, worst: 4.7 })
    // Gleichstand: das angegebene Verfahren zählt, nicht das unbekannte.
    expect(groupStats([mixed[3], mixed[0]], 'sprint_30m', '2026-03-01')).toMatchObject({ measured: 1, otherMethod: 1, median: 4.5 })
    expect(compareOnTest('sprint_30m', mixed)!.gaps).toContain('method')
    expect(compareOnTest('sprint_30m', mixed)).toMatchObject({ covered: 2, otherMethod: 2 })
    expect(compareOnTest('sprint_30m', [mixed[0], mixed[3]])!.gaps).toContain('method')
    expect(compareOnTest('sprint_30m', mixed.slice(0, 2))!.gaps).not.toContain('method')
  })
})

const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes)
const seed = async (page: Page, results: StoredResult[]) => {
  await page.evaluate((rs) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    store.athletes[0].results = rs
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, results.map(({ context: _context, ...r }) => ({ ...r, notes: '' })) as never[])
  await page.reload({ waitUntil: 'domcontentloaded' })
}

test.describe('Oberfläche', () => {
  test('Sprint: keine Vorgabe, Wahl wird gespeichert und steht am Ergebnis; Wechsel wird vorher gesagt', async ({ page }) => {
    await openGuest(page)
    await seed(page, [result('alt', 'sprint_30m', '2026-01-01', 4.6, 'light_gate', { values: { durationSeconds: 4.6 } })])
    await page.goto('/tests/sprint_30m', { waitUntil: 'domcontentloaded' })
    const field = page.getByTestId('method-field')
    await expect(field.getByLabel('Messmethode')).toHaveValue('')
    await expect(field.getByTestId('method-changed')).toHaveCount(0)
    await field.getByLabel('Messmethode').selectOption('hand_stopwatch')
    await expect(field.getByTestId('method-changed')).toContainText('Lichtschranke')
    await page.getByRole('button', { name: 'Versuch', exact: true }).click()
    await page.getByLabel('Versuch 1', { exact: true }).fill('4.3')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await page.waitForURL('**/ergebnis/**')
    await expect(page.getByTestId('result-method')).toHaveText('Messmethode: Handstoppung')
    await expect(page.getByTestId('development')).toHaveAttribute('data-stage', 'first')
    await expect(page.getByTestId('development-count')).toContainText('Nicht mitgezählt, weil anders gemessen: 1.')
    const saved = (await stored(page))[0].results.find((r: StoredResult) => r.id !== 'alt')
    expect(saved.protocol).toMatchObject({ version: null, method: 'hand_stopwatch' })
  })

  test('Illinois: ohne Wahl bleibt die Methode offen statt «Lichtschranke»', async ({ page }) => {
    await openGuest(page)
    await page.goto('/tests/illinois_agility', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('protocol-fields').getByLabel('Messmethode')).toHaveValue('')
    await page.getByRole('spinbutton', { name: 'Zeit', exact: true }).fill('16.2')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await page.waitForURL('**/ergebnis/**')
    await expect(page.getByTestId('result-method')).toContainText('Messmethode nicht angegeben.')
    expect((await stored(page))[0].results[0].protocol).toMatchObject({ version: '1.1', method: null })
  })

  test('altes Illinois-Ergebnis: Vorgabe als unbestätigt gezeigt, Nachtrag schreibt die Angabe', async ({ page }) => {
    await openGuest(page)
    const old = result('alt', 'illinois_agility', '2026-01-01', 16, 'light_gate', { values: { durationSeconds: 16 } })
    old.protocol.version = '1.0'
    await seed(page, [old])
    await page.goto('/ergebnis/alt', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('result-method')).toContainText('Messmethode nicht bestätigt')
    expect((await stored(page))[0].results[0].protocol).toMatchObject({ version: '1.0', method: 'light_gate' })
    await page.getByRole('button', { name: de.editResult.open }).click()
    await expect(page.getByTestId('method-field').getByLabel('Messmethode')).toHaveValue('')
    await page.getByTestId('method-field').getByLabel('Messmethode').selectOption('light_gate')
    await page.getByRole('button', { name: de.editResult.save, exact: true }).click()
    await expect(page.getByTestId('result-method')).toHaveText('Messmethode: Lichtschranke')
    expect((await stored(page))[0].results[0].protocol).toMatchObject({ version: '1.1', method: 'light_gate' })
  })

  test('VO₂max-Messung fragt nach Laufband oder Rad, die Griffkraft nach nichts', async ({ page }) => {
    await openGuest(page)
    await page.goto('/tests/vo2max_ergospirometry', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('method-field').getByRole('option')).toHaveText(['Nicht angegeben', 'Laufband', 'Fahrradergometer'])
    await page.goto('/tests/grip_strength', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('button', { name: 'Ergebnis speichern' })).toBeVisible()
    await expect(page.getByTestId('method-field')).toHaveCount(0)
  })

  const asCoach = async (page: Page) => {
    await openGuest(page)
    await page.evaluate(() => {
      const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      const base = store.athletes[0]
      store.role = 'coach'
      store.athletes = ['Mara', 'Jonas'].map((name, i) => ({ ...base, id: `athlete-${i + 1}`, name, results: [], audit: [], insightState: [] }))
      store.activeAthleteId = 'athlete-1'
      localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    })
  }

  test('Gruppentest: eine Angabe für die Station landet an jedem Ergebnis', async ({ page }) => {
    await asCoach(page)
    await page.goto('/trainer/gruppentest', { waitUntil: 'domcontentloaded' })
    await page.getByLabel('Test', { exact: false }).first().selectOption('sprint_30m')
    await page.getByTestId('method-field').getByLabel('Messmethode').selectOption('light_gate')
    await page.getByLabel('Mara', { exact: true }).fill('4.5')
    await page.getByLabel('Jonas', { exact: true }).fill('4.7')
    await page.getByRole('button', { name: /Werte speichern/ }).click()
    await expect(page.getByText('2 Ergebnisse gespeichert.')).toBeVisible()
    expect((await stored(page)).map((a: StoredAthlete) => a.results[0].protocol.method)).toEqual(['light_gate', 'light_gate'])
  })

  test('Kiosk: Angabe je Station, sichtbar bei der Eingabe', async ({ page }) => {
    await asCoach(page)
    await page.goto('/trainer/kiosk?test=sprint_30m', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('method-field').getByLabel('Messmethode').selectOption('timing_app')
    await page.getByTestId('kiosk-next-open').click()
    await expect(page.getByTestId('kiosk-method')).toHaveText('Messmethode: App-Zeitnahme')
    await page.getByTestId('kiosk-input-1').fill('4.6')
    await page.getByTestId('kiosk-save').click()
    await expect(page.getByTestId('kiosk-flash')).toBeVisible()
    const methods = (await stored(page)).flatMap((a: StoredAthlete) => a.results.map((r) => r.protocol.method))
    expect(methods).toEqual(['timing_app'])
  })
})
