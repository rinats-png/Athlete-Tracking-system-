import { expect, test, type Page } from '@playwright/test'
import { PLAN_TEMPLATES } from '../src/data/planTemplates'
import { TRAINING_RULES } from '../src/data/trainingRules'
import { fitTemplate, type FitInput } from '../src/domain/planFit'
import { eligibleRules, needsSupervisionNote } from '../src/domain/trainingRules'
import { openDemo, PLAN_ON, PLAN_OFF_REASON, PLAN_LIVE, readDict, SKIP_ADVICE } from './helpers'

/**
 * Lebensalter und Trainingsregeln (docs/forschung/schwellen/vorschlaege.md, L13).
 * KYDON-Regel, nicht wissenschaftlich geprüft.
 */

const ids = (ageYears: number | null) =>
  eligibleRules({ family: 'combat_grappling', mode: 'preview', trainingAgeYears: 10, ageYears }, TRAINING_RULES).map((r) => r.id)

const fit = (ageYears: number | null) => {
  const input: FitInput = {
    template: PLAN_TEMPLATES.find((t) => t.id === 'grappling_gpp')!,
    disciplineId: 'judo', trainingAgeYears: 5, ageYears, availableDays: [1, 2, 3, 4, 6], fixedSessions: [],
    equipment: ['weights', 'cardio', 'sprint'], hrMaxPlausible: true, mode: 'preview', startDay: '2026-10-05', eventDay: null, today: '2026-10-04',
  }
  return fitTemplate(input)
}

test.describe('Regel', () => {
  test('rst_30m nur im Alter der Studien (14–35); unbekanntes Alter wie bisher', () => {
    expect(ids(13)).not.toContain('rst_30m')
    expect(ids(14)).toContain('rst_30m')
    expect(ids(35)).toContain('rst_30m')
    expect(ids(36)).not.toContain('rst_30m')
    expect(ids(null)).toContain('rst_30m')
    expect(ids(13)).toContain('max_strength_80')
  })

  test('die Vorlage streicht den Platz sichtbar mit Grund', () => {
    expect(fit(40).skipped).toContainEqual({ slotKey: 'rst', intent: 'REPEATED_SPRINT', reason: 'rule_unavailable' })
    expect(fit(20).sessions.map((s) => s.ruleId)).toContain('rst_30m')
  })

  test('Aufsichtshinweis bei Maximalkraft, solange Erwachsensein nicht belegt ist', () => {
    expect(needsSupervisionNote('max_strength_80', null, '2026-10-04')).toBe(true)
    expect(needsSupervisionNote('max_strength_80', '2010-01-01', '2026-10-04')).toBe(true)
    expect(needsSupervisionNote('max_strength_80', '1990-01-01', '2026-10-04')).toBe(false)
    expect(needsSupervisionNote('vo2_4x4', null, '2026-10-04')).toBe(false)
    expect(needsSupervisionNote(null, null, '2026-10-04')).toBe(false)
  })

  for (const lang of ['de', 'en', 'fr', 'es', 'nl', 'sv', 'nb', 'da']) {
    test(`${lang}: der Hinweistext steht im Wörterbuch`, () => {
      expect(readDict(lang).plan.supervision).toBeTruthy()
    })
  }
})

test.describe('Bildschirm', () => {
  test.skip(!PLAN_ON || PLAN_LIVE, PLAN_OFF_REASON)
  const prepare = async (page: Page, birthDate: string | null) => {
    await openDemo(page)
    await page.evaluate((born) => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      Object.assign(data.athletes[0].profile, { disciplineId: 'judo', trainingAgeYears: 6, maxHr: 195, birthDate: born })
      data.athletes[0].trainingBlocks = []
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
    }, birthDate)
  }
  const year = new Date().getUTCFullYear()

  for (const [name, born, n] of [['16 Jahre', `${year - 16}-01-01`, 1], ['ohne Geburtsdatum', null, 1], ['Erwachsene', `${year - 25}-01-01`, 0]] as const) {
    test(`${name}: Hinweis an Vorlage, Anpassung und Block`, async ({ page }) => {
      await prepare(page, born)
      await page.goto('/plan/vorlagen/grappling_gpp', { waitUntil: 'domcontentloaded' })
      await expect(page.getByTestId('tpl-slot-strength')).toBeVisible()
      await expect(page.getByTestId('supervision-max_strength_80')).toHaveCount(n)
      await page.getByTestId('tpl-fit-link').click()
      await expect(page.getByTestId('fit-sessions')).toContainText('Maximalkraft')
      // Maximalkraft steht zweimal je Woche: jede Einheit trägt den Hinweis.
      const einheiten = await page.locator('[data-testid^="fit-session-"]').filter({ hasText: 'Maximalkraft' }).count()
      await expect(page.getByTestId('supervision-max_strength_80')).toHaveCount(n * einheiten)
      await page.getByTestId('fit-adopt').click()
      await expect(page.locator('[data-testid^="why-open-"]').first()).toBeVisible()
      // Ohne Regel trägt der Block keine Last vor, also auch keinen Hinweis dazu.
      await expect(page.getByTestId('supervision-max_strength_80').first()).toBeVisible({ visible: n === 1 && !SKIP_ADVICE })
    })
  }
})
