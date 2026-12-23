import { expect, test } from '@playwright/test'
import { assessQuality } from '../src/domain/dataQuality'
import { flagsFor } from '../src/domain/flags'
import { readinessParts } from '../src/domain/readiness'
import { lowEffortIsFine, startsWithoutConfirmation, SUBMAXIMAL_RPE } from '../src/domain/testEffort'
import type { StoredResult } from '../src/lib/store/localStore'
import type { ValidatedReadiness } from '../src/lib/store/schema'
import { openDemo, readDict } from './helpers'

/**
 * Erholung, Ausbelastung und Aufwärmen (docs/forschung/schwellen/vorschlaege.md,
 * Abschnitt 4). KI-Lesung, keine Fachfreigabe.
 */

const LANGS = ['de', 'en', 'es', 'fr', 'nl', 'sv', 'da', 'nb']
const result = (testSlug: string, rpe: number) =>
  ({ id: 'r', testSlug, score: 100, values: { rpe }, performedAt: '2026-03-01T10:00:00.000Z', bodyWeightKg: 80, sex: 'male', ageYears: 30 }) as unknown as StoredResult
const night = (sleepMinutes: number, age: number | null) =>
  readinessParts({ sleepMinutes, sleepQuality: null, fatigue: null, stress: null, soreness: null, motivation: null, recordedAt: '2026-04-01T06:30:00.000Z' } as ValidatedReadiness, age)[0].lean

test.describe('Regel', () => {
  test('Nr. 59: unter 18 ist eine kurze Nacht früher ungünstig, ohne Alter gilt die Erwachsenenregel', () => {
    expect(night(539, 12)).toBe('unfavourable')
    expect(night(540, 12)).toBe('favourable')
    expect(night(479, 13)).toBe('unfavourable')
    expect(night(480, 17)).toBe('favourable')
    expect(night(420, 17)).toBe('unfavourable')
    expect(night(420, 18)).toBe('favourable')
    expect(night(359, null)).toBe('unfavourable')
    expect(night(360, null)).toBe('middle')
  })

  test('Nr. 5: eine Liste schonender Tests, die Startbestätigung bleibt wie sie war', () => {
    for (const slug of ['submax_efficiency_bike', 'hr_drift_test', 'vt1_talk_test', 'opener_simulation', 'downhill_run_test', 'lactate_step_test']) {
      expect(lowEffortIsFine(slug), slug).toBe(true)
      expect(assessQuality(result(slug, 5)).reasons, slug).not.toContain('quality.submaximal')
    }
    for (const slug of ['swim_incremental', 'back_squat_1rm']) expect(assessQuality(result(slug, 5)).reasons, slug).toContain('quality.submaximal')
    for (const slug of ['opener_simulation', 'downhill_run_test', 'lactate_step_test']) expect(startsWithoutConfirmation(slug), slug).toBe(false)
    expect(startsWithoutConfirmation('hr_drift_test')).toBe(true)
  })

  test('Nr. 45: tiefe RPE wird nur bei den schonenden Tests nicht markiert', () => {
    const marked = (slug: string) => flagsFor(result(slug, 5), []).some((f) => f.kind === 'submaximal_effort')
    expect(SUBMAXIMAL_RPE).toBe(8)
    expect(marked('hr_drift_test')).toBe(false)
    expect(marked('wingate_30s')).toBe(true)
  })

  for (const lang of LANGS) {
    test(`${lang}: Nr. 20, 45, 59, 138, 140, 225 als KYDON-Regel benannt`, () => {
      const d = readDict(lang)
      for (const s of [d.procedure.houseRule, d.flags.submaximal_effort, d.quality.submaximal, d.readiness.sleepRule, d.readiness.sleepRuleMinor, d.cockpit.thresholds.why, d.hints.rule.data_incomplete.body, d.competition.houseRule])
        expect(s).toMatch(/KYDON/)
    })
  }
})

test('Testvorschrift und Wettkampfplan zeigen die Hausregel', async ({ page }) => {
  await openDemo(page)
  await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    for (const a of store.athletes) a.profile.competition = { on: new Date(Date.now() + 100 * 86_400_000).toISOString().slice(0, 10), name: 'Meisterschaft' }
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
  await page.goto('/uebersicht', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('competition-panel')).toContainText('12, 6 und 2 Wochen')
  await page.goto('/tests/back_squat_1rm', { waitUntil: 'domcontentloaded' })
  await page.locator('summary').first().waitFor()
  await expect(page.getByTestId('procedure-house-rule').first()).toContainText('KYDON-Regel, nicht wissenschaftlich geprüft')
})
