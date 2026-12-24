import { expect, test, type Page } from '@playwright/test'
import { isKnownAdult, showsFuelNote } from '../src/domain/minor'
import index from '../src/data/library/programIndex.json' with { type: 'json' }
import { bmrMifflin } from '../src/domain/nutrition'
import { contextNotes } from '../src/domain/fuelPlan'
import { runInsights, type InsightContext } from '../src/domain/insightEngine'
import type { StoredDiaryEntry } from '../src/lib/store/localStore'
import { openGuest, PLAN_ON, PLAN_LIVE } from './helpers'

/**
 * Schutz unter 18 Jahren (docs/forschung/schwellen/vorschlaege.md, L1–L4).
 * KYDON-Regel, nicht wissenschaftlich geprüft. Ohne Geburtsdatum gilt die
 * vorsichtige Fassung.
 */

const TODAY = '2026-09-26'
const day = (o: number) => new Date(Date.parse(`${TODAY}T00:00:00Z`) + o * 86_400_000).toISOString().slice(0, 10)
const weigh = (offset: number, weightKg: number) =>
  ({ id: `d${offset}`, day: day(offset), weightKg, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: `${day(offset)}T08:00:00.000Z`, updatedAt: `${day(offset)}T08:00:00.000Z` }) as StoredDiaryEntry

test.describe('Regel', () => {
  test('erwachsen ist nur, wer es belegt ist', () => {
    expect(isKnownAdult(null, TODAY)).toBe(false)
    expect(isKnownAdult('', TODAY)).toBe(false)
    expect(isKnownAdult('2008-13-01', TODAY)).toBe(false)
    expect(isKnownAdult('2008-09-27', TODAY)).toBe(false)
    expect(isKnownAdult('2008-09-26', TODAY)).toBe(true)
  })

  test('kein Grundumsatz unter 18', () => {
    const body = { weightKg: 60, heightCm: 170, sex: 'male' as const }
    expect(bmrMifflin({ ...body, ageYears: 17 })).toBeNull()
    expect(bmrMifflin({ ...body, ageYears: 18 })).not.toBeNull()
  })

  test('kein Koffein-Hinweis ohne belegtes Erwachsenenalter', () => {
    expect(contextNotes('hot', 'none').map((n) => n.id)).not.toContain('hot_caffeine')
    expect(contextNotes('hot', 'none', false).map((n) => n.id)).toContain('hot_fluid')
    expect(contextNotes('hot', 'none', true).map((n) => n.id)).toContain('hot_caffeine')
  })

  test('kein Gewichtsband-Hinweis für Minderjährige und bei unbekanntem Alter', () => {
    const diary = Array.from({ length: 21 }, (_, i) => weigh(-20 + i, i < 7 ? 80 : i < 14 ? 79.2 : 78.4))
    const run = (birthDate: string | null) => {
      const ctx: InsightContext = { today: TODAY, axes: [], results: [], assessments: [], profile: { sex: 'male', birthDate }, diary, workouts: [], decisions: [], observations: [], meals: [], nutrition: { pal: 1.55, weightRateBand: { minPctWeek: -0.7, maxPctWeek: -0.3 } }, can: () => true }
      return runInsights(ctx, []).active.filter((i) => i.ruleId === 'weight_rate_outside_target').length
    }
    expect(run('1995-01-01')).toBe(1)
    expect(run('2010-01-01')).toBe(0)
    expect(run(null)).toBe(0)
  })
})

async function asAthlete(page: Page, birthDate: string | null) {
  await openGuest(page)
  await page.evaluate((born) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const p = store.athletes[0].profile
    Object.assign(p, { heightCm: 170, sex: 'male', birthDate: born })
    const d = new Date().toISOString().slice(0, 10)
    // 28 Tage Gewicht und Essen, ein gespeichertes Band und ein Peak-Tag: auch Vorhandenes darf nichts freischalten.
    const back = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)
    store.athletes[0].diary = Array.from({ length: 28 }, (_, i) => ({ id: `e${i}`, day: back(i), weightKg: 60 + i * 0.1, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: `${back(i)}T08:00:00.000Z`, updatedAt: `${back(i)}T08:00:00.000Z` }))
    store.athletes[0].meals = Array.from({ length: 28 }, (_, i) => ({ id: `m${i}`, day: back(i), slot: 'lunch', items: [{ id: `p${i}`, foodKey: null, name: 'Essen', source: 'custom', grams: 1000, per100: { kcal: 240, protein: 12, fat: 7, carbs: 30, fiber: 2 }, barcode: null }], note: '', createdAt: `${back(i)}T12:00:00.000Z`, updatedAt: `${back(i)}T12:00:00.000Z` }))
    store.athletes[0].nutrition = { pal: 1.55, weightRateBand: { minPctWeek: -0.7, maxPctWeek: -0.3 } }
    store.athletes[0].peakWeeks = [{ id: 'w1', name: 'Alt', eventDate: d, days: [{ id: 'pd', day: d, stage: 'peak', weightKg: 60, lookIndex: null, giComfort: null, posingMin: null, note: 'Alter Tag', createdAt: `${d}T08:00:00.000Z`, updatedAt: `${d}T08:00:00.000Z` }], note: '', createdAt: `${d}T08:00:00.000Z`, updatedAt: `${d}T08:00:00.000Z` }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, birthDate)
}

const year = new Date().getUTCFullYear()

for (const [name, born] of [['16 Jahre', `${year - 16}-01-01`], ['ohne Geburtsdatum', null]] as const) {
  test.describe(`Bildschirm, ${name}`, () => {
    test('Ernährung: kein Umsatz, kein Gewichtsband', async ({ page }) => {
      await asAthlete(page, born)
      await page.goto('/ernaehrung', { waitUntil: 'domcontentloaded' })
      const ref = page.getByTestId('nutrition-reference')
      await expect(ref.getByTestId('nutrition-reference-minor')).toContainText('KYDON-Regel, nicht wissenschaftlich geprüft')
      await expect(ref).not.toContainText('Mifflin')
      await expect(ref.getByRole('radio')).toHaveCount(0)
      const band = page.getByTestId('weight-band')
      await expect(band).toContainText('kein Gewichtsband')
      await expect(band.getByRole('link', { name: 'Profil' })).toHaveCount(born ? 0 : 1)
      await expect(band.getByRole('textbox')).toHaveCount(0)
      await expect(band.getByRole('spinbutton')).toHaveCount(0)
    })

    test('Fuel: keine Stoffliste, Anti-Doping bleibt', async ({ page }) => {
      await asAthlete(page, born)
      await page.goto('/fuel', { waitUntil: 'domcontentloaded' })
      await expect(page.getByTestId('fuel-doping')).toBeVisible()
      await expect(page.getByTestId('fuel-supp-minor')).toContainText('leistungssteigernden Mitteln')
      await expect(page.getByTestId('fuel-supp-caffeine')).toHaveCount(0)
      await expect(page.getByTestId('fuel-supplements').getByRole('link', { name: 'Profil' })).toHaveCount(born ? 0 : 1)
    })

    test('Peak Week: nichts Neues, Vorhandenes bleibt', async ({ page }) => {
      await asAthlete(page, born)
      await page.goto('/peakweek', { waitUntil: 'domcontentloaded' })
      await expect(page.getByTestId('peak-age')).toContainText('erst ab 18')
      await expect(page.getByRole('button', { name: /Neue|Tag eintragen/ })).toHaveCount(0)
      await expect(page.getByTestId('peak-w1')).toContainText('Alt')
      await expect(page.getByTestId('peak-w1').getByRole('button', { name: 'Löschen' })).toBeVisible()
      // Der vorhandene Tag bleibt lesbar; Neues lässt sich auch in der (offen angezeigten) Woche nicht eintragen.
      await expect(page.locator('[data-testid^="peak-day-"]')).toContainText('Alter Tag')
      await expect(page.getByRole('button', { name: /Neue|Tag eintragen/ })).toHaveCount(0)
    })

    test('Programmseite: kein Verpflegungssatz mit Stoffnamen', async ({ page }) => {
      await asAthlete(page, born)
      await page.goto('/plan/programme/PLN_HYROX_PERF_12W', { waitUntil: 'domcontentloaded' })
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.locator('main')).not.toContainText('Koffein')
    })
  })
}

// Gegenprobe zum Fall unter 18: mit denselben Daten erscheint beim Erwachsenen der beobachtete Umsatz.
test('Ernährung, Erwachsene: beobachteter Umsatz aus denselben Daten', async ({ page }) => {
  await asAthlete(page, `${year - 30}-01-01`)
  await page.goto('/ernaehrung', { waitUntil: 'domcontentloaded' })
  const ref = page.getByTestId('nutrition-reference')
  await expect(ref).toContainText('Mifflin')
  await expect(ref).toContainText(/aus \d+ Tagen mit Mahlzeiten und/)
})

test('Programmseite, Erwachsene: der Verpflegungssatz bleibt', async ({ page }) => {
  test.skip(!PLAN_ON || PLAN_LIVE, 'ungeprüfte Bibliothekspläne sind im Betrieb gesperrt')
  await asAthlete(page, `${year - 30}-01-01`)
  // Der einzige Plan mit Stoffnamen ist zurückgehalten: die Regel gilt weiter, die Seite zeigt ein anderer Plan.
  expect(showsFuelNote('PLN_HYROX_PERF_12W', `${year - 30}-01-01`, TODAY)).toBe(true)
  await page.goto('/plan/programme/PLN_HYROX_BASE_8W', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('main')).toContainText(index.plans.find((p) => p.plan_id === 'PLN_HYROX_BASE_8W')!.fuel_note)
})

test('Programmseite Kampfsport: der schützende Satz zur Gewichtsklasse bleibt auch unter 18', async ({ page }) => {
  test.skip(!PLAN_ON || PLAN_LIVE, 'ungeprüfte Bibliothekspläne sind im Betrieb gesperrt')
  await asAthlete(page, `${year - 16}-01-01`)
  await page.goto('/plan/programme/PLN_COMBAT_GRAPPLING_BASE_8W', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('main')).toContainText('keine aktive Gewichtsmanipulation')
})

test('jeder Plan, dessen Verpflegungssatz einen Stoff nennt, ist markiert', () => {
  for (const p of index.plans) expect(showsFuelNote(p.plan_id, null, TODAY), p.plan_id).toBe(!/koffein|kreatin|bicarbonat|bikarbonat|alanin|nitrat/i.test(p.fuel_note))
})
