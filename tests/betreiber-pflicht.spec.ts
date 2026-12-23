import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { openDemo } from './helpers'
import { getTest } from '../src/data/testCatalog'
import { comparableResults } from '../src/domain/change'
import { lastDistance } from '../src/domain/distancePrefill'
import { entryHints } from '../src/domain/entryHints'
import { goalProgress } from '../src/domain/testGoal'
import { isPersonalBest } from '../src/lib/scoring'
import { samozinoJumpProfile } from '../src/domain/fieldPhysiology'
import { atMeasurementAge } from '../src/domain/measurementAge'
import { missingConditions } from '../src/domain/protocolMatch'
import { validateTestInput } from '../src/domain/inputValidation'
import type { StoredResult } from '../src/lib/store/localStore'

/**
 * Entscheidungen des Betreibers vom 23.12. (`docs/masterauftraege/09-…-1300.md`),
 * Nummern 20, 21, 23, 28, 29 und 33.
 */

const LANGS = ['de', 'en', 'da', 'es', 'fr', 'nb', 'nl', 'sv']
const json = (name: string) => JSON.parse(readFileSync(new URL(`../src/i18n/${name}.json`, import.meta.url), 'utf8'))
const find = (node: unknown, key: string): string[] =>
  node && typeof node === 'object'
    ? Object.entries(node).flatMap(([k, v]) => (k === key && typeof v === 'string' ? [v] : find(v, key)))
    : []

const stored = (testSlug: string, values: Record<string, number>, metrics: Record<string, number>, score: number, id = testSlug, day = '2026-05-01') =>
  ({ id, testSlug, performedAt: `${day}T10:00:00.000Z`, values, metrics, score, bodyWeightKg: 80, ageYears: 30, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null,
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] }, photo: null, createdAt: `${day}T10:00:00.000Z` }) as unknown as StoredResult

async function seed(page: Page, results: StoredResult[]) {
  await openDemo(page)
  await page.evaluate((add) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const athlete = store.athletes.find((a: any) => a.id === store.activeAthleteId) ?? store.athletes[0]
    athlete.results.push(...add)
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, results)
}
const saved = (page: Page, id: string) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes.flatMap((a: any) => a.results).find((r: any) => r.id === key), id)

const DISTANCE_TESTS = ['farmers_carry', 'sled_push', 'sled_drag', 'stair_climb', 'loaded_march']

test('23: Strecke ist bei neuen Messungen Pflicht; die feste Vorschrift des Tragetests nennt sie schon', () => {
  for (const slug of DISTANCE_TESTS) {
    const issues = validateTestInput(getTest(slug)!, { durationSeconds: slug === 'loaded_march' ? 700 : 60, loadKg: 40 })
    expect(issues.filter((i) => i.severity === 'error').map((i) => i.field), slug).toEqual(['distanceM'])
  }
  expect(validateTestInput(getTest('farmers_carry')!, { durationSeconds: 28, loadKg: 36, carryForm: 1 }).filter((i) => i.severity === 'error')).toEqual([])
  // Wer die Strecke nie angegeben hat, darf anderes korrigieren, ohne eine zu erfinden.
  const old = { durationSeconds: 18, loadKg: 100 }
  expect(validateTestInput(getTest('sled_push')!, { ...old, durationSeconds: 19 }, { stored: old }).filter((i) => i.severity === 'error')).toEqual([])
  // Eine vorhandene Strecke lässt sich nicht löschen.
  expect(validateTestInput(getTest('sled_push')!, old, { stored: { ...old, distanceM: 20 } }).filter((i) => i.severity === 'error').map((i) => i.field)).toEqual(['distanceM'])
})

test('21: ohne Strecke wird nicht mehr verglichen, auch nicht untereinander', () => {
  const sled = (seconds: number, day: string) => stored('sled_push', { durationSeconds: seconds, loadKg: 100 }, { durationSeconds: seconds }, seconds, day, day)
  const [a, b] = [sled(20, '2026-01-10'), sled(18, '2026-02-10')]
  expect(missingConditions(a)).toEqual(['distanceM'])
  expect(comparableResults([a, b], 'sled_push')).toEqual([b])
})

test('21: die Strecke lässt sich an der alten Messung nachtragen', async ({ page }) => {
  await seed(page, [stored('sled_push', { durationSeconds: 18, loadKg: 100 }, { durationSeconds: 18 }, 18, 'alt-schlitten')])
  await page.goto('/ergebnis/alt-schlitten', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText(/Eine Vorgabe fehlt/).first()).toBeVisible()
  await page.getByRole('button', { name: 'Wert korrigieren' }).click()
  await page.getByLabel(/Distanz|Strecke/).first().fill('20')
  await page.locator('form').getByRole('button', { name: /speichern/i }).click()
  await expect(page.getByText(/Eine Vorgabe fehlt/)).toHaveCount(0)
  expect((await saved(page, 'alt-schlitten')).values.distanceM).toBe(20)
})

test('23: die letzte Strecke ist vorbelegt und lässt sich leeren', async ({ page }) => {
  await seed(page, [
    stored('sled_push', { durationSeconds: 18, loadKg: 100, distanceM: 25 }, { durationSeconds: 18 }, 18, 'mit-strecke', '2026-02-01'),
    stored('sled_push', { durationSeconds: 19, loadKg: 100 }, { durationSeconds: 19 }, 19, 'ohne-strecke', '2026-03-01'),
  ])
  await page.goto('/tests/sled_push', { waitUntil: 'domcontentloaded' })
  const field = page.getByLabel(/Distanz|Strecke/)
  await expect(field).toHaveValue('25')
  await field.fill('')
  await expect(field).toHaveValue('')
})

test('23: im Gruppentest steht die letzte Strecke, sobald die Zeile begonnen ist', async ({ page }) => {
  await openDemo(page)
  await page.evaluate((result) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    store.role = 'coach'
    store.athletes[0].results.push(result)
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, stored('sled_push', { durationSeconds: 18, loadKg: 100, distanceM: 25 }, { durationSeconds: 18 }, 18, 'gruppe-alt'))
  await page.goto('/trainer/gruppentest?test=sled_push', { waitUntil: 'domcontentloaded' })
  const row = page.locator('[data-testid^="group-row-"]').first()
  await expect(row.getByLabel(/Distanz|Strecke/)).toHaveValue('')
  await row.getByPlaceholder('sek').fill('17')
  await expect(row.getByLabel(/Distanz|Strecke/)).toHaveValue('25')
})

test('28: Sprungprofil wird nach der Versuchsanlage gesperrt, nicht nach dem Ergebnis', () => {
  const at = (bw: number, load: number, heavy: number, h0 = 35) => samozinoJumpProfile(bw, 0.35, [{ addedKg: 0, jumpHeightCm: h0 }, { addedKg: load, jumpHeightCm: heavy }])
  const keys = (bw: number, load: number, heavy: number, h0 = 35) => entryHints('fv_profile_jump', { pushOffCm: 35, sjHeight0Cm: h0, load1Kg: load, sjHeight1Cm: heavy }, bw).map((h) => h.messageKey)
  // Unter der halben Körpermasse minus 2,5 kg kein Wert, wie steil die Gerade auch ausfällt.
  for (const heavy of [33.5, 28, 22]) expect(at(80, 20, heavy), `20 kg, ${heavy} cm`).toBeNull()
  expect(at(80, 37, 24)).toBeNull()
  expect(at(80, 37.5, 24)).not.toBeNull()
  expect(at(81, 40, 24)).not.toBeNull()
  expect(keys(80, 20, 28)).toEqual(['quality.fvNarrow'])
  // Ab der Mindestlast gibt es den Wert auch dann, wenn die Ablesung ihn stark verschiebt.
  expect(at(75, 40, 30)).not.toBeNull()
  expect(keys(75, 40, 30)).toEqual([])
  // Fällt die Gerade nicht, ist das der eigene Grund.
  expect(at(80, 40, 15, 40)).toBeNull()
  expect(keys(80, 40, 15, 40)).toEqual(['quality.fvNoLine'])
  expect(at(75, 40, 24)!.pmaxWPerKg).toBeCloseTo(27.6, 1)
  // Fast gleiche Höhen trotz schwerer Last ergäben weit über 100 W/kg: das ist kein Wert.
  for (const heavy of [34, 33.5]) {
    expect(at(80, 40, heavy), `40 kg, ${heavy} cm`).toBeNull()
    expect(keys(80, 40, heavy)).toEqual(['quality.fvNoLine'])
  }
  const old = stored('fv_profile_jump', { pushOffCm: 35, sjHeight0Cm: 35, load1Kg: 40, sjHeight1Cm: 34 }, { pmax_w_per_kg_fv: 226.8, f0_n_per_kg: 30, v0_m_s: 30 }, 226.8)
  const view = atMeasurementAge(old, null)
  expect([view.score, view.metrics.pmax_w_per_kg_fv, view.metrics.v0_m_s]).toEqual([null, undefined, undefined])
  expect([old.score, old.metrics.pmax_w_per_kg_fv], 'Bestand unverändert').toEqual([226.8, 226.8])
})

test('28: Sprungprofil ohne Aufforderung zu einer Last, ohne Bestleistung und Ziel', () => {
  for (const lang of ['de', 'en', 'es', 'fr', 'nl', 'nb', 'sv', 'da']) {
    const read = (file: string) => JSON.parse(readFileSync(`src/i18n/${file}.json`, 'utf8'))
    const texts = [read(lang).quality.fvNarrow, read(lang).quality.fvUncertain, read(`${lang}.extra`).caveat.pmax] as string[]
    for (const text of texts) expect(text, `${lang}: keine Zahl, keine Last als Ziel`).not.toMatch(/\d|%|\bkg\b/)
  }
  expect(readFileSync('src/i18n/de.extra.json', 'utf8')).not.toContain('Wähle Lasten')
  const r = stored('fv_profile_jump', { pushOffCm: 35, sjHeight0Cm: 35, load1Kg: 40, sjHeight1Cm: 24 }, { pmax_w_per_kg_fv: 27.6 }, 27.6)
  expect(isPersonalBest([r], r)).toBe(false)
  expect(goalProgress([r], 'fv_profile_jump', 40)).toBeNull()
})

test('20: altes Lauftempo aus unmöglicher Gesamtzeit steht weder im Bericht noch in der CSV', async ({ page }) => {
  // 20 min Rad und 5 km Lauf in 21 min 40 s: als Lauftempo ergäbe das 20 s/km.
  const old = stored('brick_bike_run', { durationSeconds: 1300, bikeMinutes: 20, runDistanceM: 5000 }, { durationSeconds: 1300, avg_pace_s_per_km: 20 }, 1300, 'alt-koppel')
  await seed(page, [old])
  await page.goto('/bericht', { waitUntil: 'domcontentloaded' })
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /CSV/ }).click()
  const csv = readFileSync(await (await download).path(), 'utf8')
  const lines = csv.split('\n').filter((line) => line.includes('alt-koppel'))
  expect(lines.length).toBeGreaterThan(0)
  expect(lines.some((line) => line.includes('avg_pace_s_per_km'))).toBe(false)
  expect((await saved(page, 'alt-koppel')).metrics.avg_pace_s_per_km).toBe(20)
})

test('23: vorbelegt wird nur die Strecke derselben Variante', () => {
  const carry = (values: Record<string, number>, day: string) => stored('farmers_carry', values, {}, values.durationSeconds, day, day)
  const list = [carry({ carryForm: 2, loadKg: 60, distanceM: 40, durationSeconds: 30 }, '2026-01-10'), carry({ carryForm: 1, loadKg: 36, distanceM: 91, durationSeconds: 28 }, '2026-02-10')]
  expect(lastDistance(list, 'farmers_carry', { carryForm: 2 })).toBe(40)
  expect(lastDistance(list, 'farmers_carry', {})).toBeNull()
})

test('23: die vorbelegte Strecke ist als solche gekennzeichnet; die eigene Eingabe nicht', async ({ page }) => {
  await seed(page, [stored('sled_push', { durationSeconds: 18, loadKg: 100, distanceM: 25 }, { durationSeconds: 18 }, 18, 'mit-strecke', '2026-02-01')])
  await page.goto('/tests/sled_push', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('distance-prefilled')).toBeVisible()
  await page.getByLabel(/Distanz|Strecke/).fill('30')
  await expect(page.getByTestId('distance-prefilled')).toHaveCount(0)
})

test('P-7: bei der festen Vorschrift trägt die Distanz keinen Pflichtstern', async ({ page }) => {
  await openDemo(page)
  await page.goto('/tests/farmers_carry', { waitUntil: 'domcontentloaded' })
  await expect(page.getByLabel(/Distanz \*/)).toBeVisible()
  await page.getByTestId('variant-fields').locator('select').first().selectOption('1')
  await expect(page.getByLabel(/Distanz \*/)).toHaveCount(0)
})

test('29: Preistext nennt Stärken und Entwicklungsmöglichkeiten, in allen Sprachen', () => {
  expect(find(json('de'), 'requirementGap')).toContain('Erkenne deine Stärken und Entwicklungsmöglichkeiten.')
  for (const lang of LANGS) expect(find(json(lang), 'requirementGap').join(' '), lang).not.toMatch(/Achse|axis|akse|axel|\beje\b|\baxe\b|\bas\b/i)
})

test('33: der Haftungssatz spricht nicht mehr von Platzhaltern', () => {
  for (const lang of LANGS) {
    const text = json(`${lang}.extra`).assessments.disclaimer as string
    expect(text, lang).not.toMatch(/Platzhalter|placeholder|pladsholder|plassholder|platshållar|marcador|provisional|provisoire|voorlopig|foreløbig|foreløpig|preliminär/i)
  }
  expect(json('de.extra').assessments.disclaimer).toContain('veröffentlichten Quellen')
  expect(json('de.extra').assessments.disclaimer).toContain('keine physiologische Grenze')
})
