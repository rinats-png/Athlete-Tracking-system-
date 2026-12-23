import { expect, test, type Page } from '@playwright/test'
import { FUEL_RULES } from '../src/data/fuelRules'
import { fuelRuleFor, weakerSpecificity, sportDailyNeed } from '../src/domain/fuel'
import { dailyFuelNeed } from '../src/domain/fueling'
import { planFuel } from '../src/domain/fuelPlan'
import type { StoredDiaryEntry } from '../src/lib/store/localStore'
import de from '../src/i18n/de.extra.json' with { type: 'json' }
import { openGuest } from './helpers'

/**
 * Essen, Trinken und Gewicht (docs/forschung/schwellen/vorschlaege.md,
 * Abschnitt 3). KI-Lesung, keine Fachfreigabe.
 */

const HOUSE = 'KYDON-Regel, nicht wissenschaftlich geprüft'
const entry = (d: string) =>
  ({ id: d, day: d, weightKg: 60, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], restDay: true, note: '', createdAt: `${d}T08:00:00.000Z`, updatedAt: `${d}T08:00:00.000Z` }) as StoredDiaryEntry

test.describe('Regel', () => {
  test('Nr. 16: Spannen für Kampf- und Teamsport sind als schwach und übertragen geführt', () => {
    for (const id of ['combat_weight', 'football', 'team_court', 'rugby', 'volleyball']) {
      const e = FUEL_RULES.find((r) => r.id === id)!.evidence
      expect([e.strength, e.type, e.ruleVersion], id).toEqual(['low', 'extrapolation', '1.0.1'])
    }
  })

  test('Nr. 16: das Abzeichen ist nie näher als die Regel selbst', () => {
    const shown = (id: string) => { const m = fuelRuleFor(id)!; return weakerSpecificity(m.specificity, m.rule.evidence.specificity) }
    expect(shown('marathon')).toBe('general_athlete')
    expect(shown('trail_running')).toBe('general_athlete')
    expect(shown('judo')).toBe('related_sport')
  })

  test('Nr. 160: im Rennen bis 150 Minuten 30–60 g/h, auch auf der Langdistanz', () => {
    const rule = fuelRuleFor('triathlon_ironman')!.rule
    const during = (durationMin: number) => planFuel({ rule, weightKg: 70, durationMin, kind: 'race', hoursToNext: null, gutTroubleGPerH: null, lossKg: null }).during.band
    expect(during(130)).toEqual({ kind: 'range', lo: 30, hi: 60 })
    // Über 150 min «bis etwa 90», ohne untere Grenze von 60 (nicht belegt, Rechenbefunde).
    expect(during(180)).toEqual({ kind: 'range', lo: 30, hi: 90 })
  })

  test('Nr. 162: keine Proteinspanne ohne belegtes Erwachsenenalter', () => {
    const rule = fuelRuleFor('judo')!.rule
    expect(dailyFuelNeed([entry('2026-09-26')], '2026-09-26', 60, true)!.proteinG).toBeNull()
    expect(dailyFuelNeed([entry('2026-09-26')], '2026-09-26', 60, false)!.proteinG).toEqual([96, 132])
    expect(sportDailyNeed(rule, 60, true)!.proteinG).toBeNull()
    const plan = (minor: boolean) => planFuel({ rule, weightKg: 60, durationMin: 90, kind: 'training', hoursToNext: null, gutTroubleGPerH: null, lossKg: null, minor })
    expect(plan(true).after.proteinPerMealG).toBeNull()
    expect(plan(false).after.proteinPerMealG).toBe(18)
  })

  test('Nr. 164 und 176: Hinweise und Altersgrenze sind als Hausregel benannt', () => {
    for (const body of [de.hints.rule.fueling_below_plan.body, de.hints.rule.gi_issue_pattern.body, de.hints.rule.weight_rate_outside_target.body, de.fueling.tournament.evidence, de.fueling.profile.gutN, de.health.age.tooYoung])
      expect(body).toContain(HOUSE)
    expect(de.fueling.profile.feelWithin).toContain('oder darüber')
  })
})

async function asAthlete(page: Page, birthDate: string) {
  await openGuest(page)
  await page.evaluate((born) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    Object.assign(store.athletes[0].profile, { birthDate: born, disciplineId: 'judo' })
    // Gestern: ein Tag von heute ohne Einheit ist noch offen und zählt nicht.
    const d = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)
    store.athletes[0].diary = [{ id: 'e', day: d, weightKg: 60, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], restDay: true, note: '', createdAt: `${d}T08:00:00.000Z`, updatedAt: `${d}T08:00:00.000Z` }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, birthDate)
}

const year = new Date().getUTCFullYear()

test('unter 18: keine Proteinspanne in Ernährung und Fuel', async ({ page }) => {
  await asAthlete(page, `${year - 16}-01-01`)
  await page.goto('/ernaehrung', { waitUntil: 'domcontentloaded' })
  const need = page.getByTestId('fuel-need')
  await expect(need).toContainText('Unter 18 Jahren')
  for (const range of ['1,6–2,2', '1,4–2,0', '96–132']) await expect(need).not.toContainText(range)
  await page.goto('/fuel', { waitUntil: 'domcontentloaded' })
  const rule = page.getByTestId('fuel-rule')
  await expect(rule).toContainText('Unter 18 Jahren')
  await expect(rule).not.toContainText('1,6–2,2')
})

test('Erwachsene: Spanne mit Hausregel-Hinweis, Kampfsport mit Zusatz und ehrlichem Abzeichen', async ({ page }) => {
  await asAthlete(page, '1995-01-01')
  await page.goto('/fuel', { waitUntil: 'domcontentloaded' })
  const rule = page.getByTestId('fuel-rule')
  await expect(rule).toContainText('1,6–2,2')
  await expect(rule).toContainText('gilt hier für alle Sportarten gleich')
  await expect(rule).toContainText('Diese Spanne hat KYDON für deine Sportart gesetzt')
  await expect(page.getByTestId('fuel-rule-evidence')).not.toContainText('Gleiche Sportart')
})
