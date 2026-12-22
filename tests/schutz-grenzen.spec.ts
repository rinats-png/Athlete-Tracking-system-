import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { FAST_LOSS_PCT_WEEK, latestSessionGain, recentFueling } from '../src/domain/fueling'
import { heatSensitive } from '../src/features/tests/preparation'
import { getTest } from '../src/data/testCatalog'
import type { StoredDiaryEntry } from '../src/lib/store/localStore'
import { openGuest } from './helpers'

/**
 * Weitere Schutzregeln (docs/forschung/schwellen/vorschlaege.md, L5, L6,
 * L10–L12). KYDON-Regeln, nicht wissenschaftlich geprüft.
 */

const today = new Date().toISOString().slice(0, 10)
const day = (o: number) => new Date(Date.parse(`${today}T00:00:00Z`) + o * 86_400_000).toISOString().slice(0, 10)
const weighed = (offset: number, before: number, after: number) =>
  ({ id: `d${offset}`, day: day(offset), weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, note: '', createdAt: `${day(offset)}T08:00:00.000Z`, updatedAt: `${day(offset)}T08:00:00.000Z`, sessions: [{ id: `s${offset}`, kind: 'endurance', durationMin: 90, rpe: 6, note: '', massBeforeKg: before, massAfterKg: after, fluidMl: 2000 }] }) as StoredDiaryEntry

test.describe('Regel', () => {
  test('Warnschwelle beim Gewichtsband ist 1 % je Woche', () => {
    expect(FAST_LOSS_PCT_WEEK).toBe(1)
  })

  test('Zunahme zählt nur, wenn sie am jüngsten gewogenen Tag liegt', () => {
    expect(latestSessionGain(recentFueling([weighed(-3, 70, 70.6), weighed(0, 70, 69)], today))).toBeNull()
    expect(latestSessionGain(recentFueling([weighed(-3, 70, 69), weighed(0, 70, 70.4)], today))).toBe(day(0))
    expect(latestSessionGain([])).toBeNull()
  })

  test('Hitzezeile: Ausdauer und schwere Belastungen im Freien, nicht der Sprung', () => {
    for (const slug of ['cooper_12min', 'run_5k', 'loaded_march', 'murph']) expect(heatSensitive(getTest(slug)!), slug).toBe(true)
    // L10: alle Tests der Dimension Ausdauer, auch die submaximalen.
    for (const slug of ['hr_drift_test', 'vt1_talk_test', 'submax_efficiency_bike']) expect(heatSensitive(getTest(slug)!), slug).toBe(true)
    for (const slug of ['cindy_20min_amrap', 'assault_bike_10min_cal', 'combat_rounds', 'grappling_circuit_5min', 'sandbag_lunges_100m', 'burpee_broad_jump_80m', 'row_1000m', 'farmers_carry']) expect(heatSensitive(getTest(slug)!), slug).toBe(true)
    expect(heatSensitive(getTest('standing_broad_jump')!)).toBe(false)
  })

  test('WBGT nennt keine Grenze von 28 °C mehr, in keiner Sprache', () => {
    expect(readFileSync('src/data/testProcedureLibrary.ts', 'utf-8')).not.toContain('>28')
    for (const l of ['en', 'es', 'fr', 'nl', 'sv', 'da', 'nb']) expect(readFileSync(`src/i18n/content/${l}.json`, 'utf-8'), l).not.toContain('>28 °C')
  })

  test('die Notfallzeile nennt Brustschmerz, Atemnot und den Notruf', () => {
    const text = JSON.parse(readFileSync('src/i18n/de.extra.json', 'utf-8')).health.symptoms.safety as string
    for (const word of ['Brustschmerz', 'Atemnot', 'Ohnmacht', 'Notruf', 'nicht diese App']) expect(text).toContain(word)
  })
})

async function withDiary(page: Page, diary: unknown[], patch: Record<string, unknown> = {}) {
  await openGuest(page)
  await page.evaluate(([entries, extra]) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    store.athletes[0].profile.birthDate = '1995-01-01'
    store.athletes[0].diary = entries
    Object.assign(store.athletes[0], extra)
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, [diary, patch] as const)
  await page.goto('/ernaehrung', { waitUntil: 'domcontentloaded' })
}

test.describe('Bildschirm', () => {
  test('Gewichtsband unter −1 % je Woche warnt, sperrt nichts', async ({ page }) => {
    await withDiary(page, [], { nutrition: { pal: 1.55, weightRateBand: { minPctWeek: -1.5, maxPctWeek: -0.5 } } })
    const band = page.getByTestId('weight-band')
    await expect(band.getByTestId('weight-fast-loss')).toContainText('Mehr als 1 %')
    await expect(band.getByTestId('weight-fast-loss')).toContainText('KYDON-Regel')
  })

  test('Band bis −1 % ohne Warnung', async ({ page }) => {
    await withDiary(page, [], { nutrition: { pal: 1.55, weightRateBand: { minPctWeek: -1, maxPctWeek: -0.5 } } })
    await expect(page.getByTestId('weight-band')).toBeVisible()
    await expect(page.getByTestId('weight-fast-loss')).toHaveCount(0)
  })

  test('schwerer nach der Einheit: «Massezunahme» und eine Warnung', async ({ page }) => {
    await withDiary(page, [weighed(-2, 70, 70.6), weighed(0, 70, 70.4)])
    const panel = page.getByTestId('fuel-sessions')
    await expect(panel).toContainText('Massezunahme 0,6 %')
    await expect(panel).not.toContainText('Masseverlust -')
    await expect(panel.getByTestId('fuel-gain-warning')).toHaveCount(1)
    await expect(panel.getByTestId('fuel-gain-warning')).toContainText('Notruf')
    // Die Warnung nennt den Tag, auf den sie sich bezieht.
    await expect(panel.getByTestId('fuel-gain-warning')).toContainText(/Am \d{1,2}\. \S+ \d{4}/)
  })

  test('ohne Trinkmenge keine unmögliche Schweissrate', async ({ page }) => {
    const dry = weighed(0, 70, 70.4)
    dry.sessions[0].fluidMl = null
    await withDiary(page, [dry])
    const panel = page.getByTestId('fuel-sessions')
    await expect(panel).toContainText('Massezunahme 0,6 %')
    await expect(panel).not.toContainText('Schweissrate -')
  })

  test('Hitzehinweis vor dem Ausdauertest', async ({ page }) => {
    await openGuest(page)
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('[data-field="abort"]')).toContainText('grosser Hitze')
  })
})
