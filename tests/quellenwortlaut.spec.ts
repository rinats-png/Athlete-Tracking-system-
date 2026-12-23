import { expect, test } from '@playwright/test'
import { existsSync, readFileSync } from 'node:fs'
import { fuelRuleFor } from '../src/domain/fuel'
import { coachRecommendation } from '../src/domain/coachRecommend'
import { heldRules, libraryPlanUsable, materializePlan } from '../src/domain/library'
import type { ExerciseText, LibraryExercise, MethodRule, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { exportPlan, importPlan } from '../src/domain/planFile'
import { specificityFor } from '../src/domain/trainingRules'
import { TRAINING_RULES } from '../src/data/trainingRules'
import { PLAN_OFF_REASON, PLAN_ON, openDemo } from './helpers'

/**
 * Quellenprobe (docs/forschung/quellenprobe/WORTLAUT.md): Texte und Schilder
 * sagen nicht mehr als die Quelle; eine Regel mit fachlichem Einwand wird bis
 * zur Fachprüfung zurückgehalten. Dosen bleiben, wie sie waren.
 */
const dir = new URL('../src/data/library/', import.meta.url)
const read = <T,>(f: string) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as T
const index = read<ProgramIndex>('programIndex.json')
const exercises = read<LibraryExercise[]>('exerciseRegistry.json')
const rule = (id: string) => index.methodRules.find((r) => r.rule_id === id) as MethodRule
const HELD_PLAN = 'PLN_PL_PEAK_8W'
const plan = index.plans.find((p) => p.plan_id === HELD_PLAN)!
const NOW = '2026-12-23T10:00:00.000Z'

test.describe('Zurückgehaltene Regel (MR_TS2, Einwand Issurin 2016)', () => {
  test('nur MR_TS2 ist zurückgehalten, mit Datum und Grund; der Prüfstatus bleibt «ungeprüft»', () => {
    expect(index.methodRules.filter((r) => r.review_hold).map((r) => r.rule_id)).toEqual(['MR_TS2'])
    expect(rule('MR_TS2').review_hold).toMatchObject({ since: '2026-12-23' })
    expect(rule('MR_TS2').review_hold!.reason).toContain('Issurin 2016')
    expect(rule('MR_TS2').review_status).toBe('DRAFT_UNREVIEWED')
    expect(heldRules(plan, index.methodRules)).toEqual(['MR_TS2'])
  })

  test('jeder Plan mit der Regel fehlt in jedem Bau, alle anderen bleiben in der Vorschau', () => {
    for (const p of index.plans) {
      const uses = p.method_rule_ids.includes('MR_TS2')
      expect(libraryPlanUsable(p, index.methodRules, 'preview'), p.plan_id).toBe(!uses)
      if (uses) expect(libraryPlanUsable(p, index.methodRules.map((r) => ({ ...r, review_status: 'REVIEWED' as const })), 'live'), p.plan_id).toBe(false)
    }
  })

  test('auch über Datei, Vorlage oder Zuweisung lässt er sich nicht neu übernehmen', () => {
    const weeks = read<PlanWeek[]>(`plans/${HELD_PLAN}.json`)
    const block = materializePlan(plan, weeks, index, exercises, { id: 'b', startDay: '2026-12-21', now: NOW, disciplineId: null })
    expect(importPlan(exportPlan(block), { newId: () => 'x', now: NOW, startDay: '2026-12-21', disciplineId: null, family: null, trainingAgeYears: null, mode: 'preview', library: { plan, weeks, index, exercises } })).toEqual({ ok: false, error: 'unreviewed' })
  })

  test('die Empfehlung im Prüfbau schlägt ihn nicht vor', () => {
    const src = readFileSync(new URL('../src/domain/coachRecommend.ts', import.meta.url), 'utf8')
    expect(typeof coachRecommendation).toBe('function')
    expect(src).toContain('heldRules(plan, input.rules).length')
  })

  test('Bildschirm: nicht in der Liste, direkter Link gesperrt, ein laufender Plan bleibt', async ({ page }) => {
    test.skip(!PLAN_ON, PLAN_OFF_REASON)
    await openDemo(page)
    await page.goto('/plan/programme', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('prog-PLN_PL_OFFSEASON_10W').or(page.getByTestId('prog-hidden')).first()).toBeVisible()
    await expect(page.getByTestId(`prog-${HELD_PLAN}`)).toHaveCount(0)
    await expect(page.getByTestId('prog-hidden')).toBeVisible()
    await page.goto(`/plan/programme/${HELD_PLAN}`, { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('Dieses Programm ist in dieser Fassung nicht eingeschaltet.')).toBeVisible()
    await expect(page.getByTestId('prog-adopt-button')).toHaveCount(0)

    const block = materializePlan(plan, read<PlanWeek[]>(`plans/${HELD_PLAN}.json`), index, exercises, { id: 'b-held', startDay: '2026-12-21', now: NOW, disciplineId: null })
    await page.evaluate((b) => {
      const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      const a = d.athletes.find((x: { id: string }) => x.id === d.activeAthleteId) ?? d.athletes[0]
      a.trainingBlocks = [b]
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    }, block)
    await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('plan-export')).toBeVisible()
    await expect(page.getByText(`Aus dem Bibliotheksplan «${plan.title}`).first()).toBeAttached()
  })
})

test.describe('Wortlaut nicht über der Quelle', () => {
  test('Hinweis sichtbar und KYDON-Festlegung benannt', () => {
    for (const id of ['MR_TS1', 'MR_TS21', 'MR_TS23', 'MR_K5', 'MR_K8']) {
      expect(rule(id).evidence_note ?? '', id).toContain('KYDON')
      expect(rule(id).evidence_note, id).not.toMatch(/v4\.1|RELATED|DIRECT/)
    }
    expect(rule('MR_TS21').evidence_default).toBe('RELATED')
    expect(rule('MR_TS21').quality_cutoff).toContain('KYDON')
    expect(rule('MR_TS23').quality_cutoff).toContain('KYDON')
  })

  test('keine Dosis geändert', () => {
    expect(rule('MR_TS1')).toMatchObject({ dose_bounds: { intensity_pct_1rm: [55, 85], reps: [3, 10], sets: [2, 6], rest_s: [90, 300], rpe: [5, 9] }, duration_weeks: [8, 16] })
    expect(rule('MR_TS21').dose_bounds).toEqual({ scale: [1, 10], default_cap: [7, 8] })
    expect(rule('MR_TS23')).toMatchObject({ dose_bounds: { intervals: [4, 4], work_min: [4, 4], intensity_pct_hfmax: [90, 95], rest_min: [3, 3] }, frequency_per_week: [1, 2], duration_weeks: [4, 8] })
    expect(rule('MR_K5')).toMatchObject({ dose_bounds: { intensity_pct_hfmax: [60, 75], duration_min: [20, 60], rpe: [3, 5] }, frequency_per_week: [2, 3], duration_weeks: [6, 16] })
    expect(rule('MR_K8')).toMatchObject({ dose_bounds: { separation_hours: [6, 24] }, duration_weeks: [6, 16] })
    const plyo = TRAINING_RULES.find((r) => r.id === 'plyo_combat')!
    expect(plyo.prescription).toEqual({ frequencyPerWeek: [2, 3], blockDurationWeeks: [4, 12] })
    expect(fuelRuleFor('fencing')!.rule.carbsPerKg).toEqual([3, 6])
    expect(fuelRuleFor('cricket')!.rule.carbsPerKg).toEqual([3, 7])
  })

  test('Plyometrie im Kampfsport: für keine Disziplin «direkt», Grenzen in jeder Sprache', () => {
    const plyo = TRAINING_RULES.find((r) => r.id === 'plyo_combat')!
    for (const d of ['judo', 'wrestling', 'bjj']) expect(specificityFor(plyo, 'combat_grappling', d), d).toBe('RELATED')
    expect(plyo.evidence.limitations).toHaveLength(5)
    for (const l of ['de', 'en', 'fr', 'es', 'nl', 'da', 'sv', 'nb']) {
      const r = JSON.parse(readFileSync(new URL(`../src/i18n/${l}.json`, import.meta.url), 'utf8')).plan.rules.plyo_combat
      for (let i = 0; i < 5; i++) expect(r[`limit${i}`], `${l} limit${i}`).toBeTruthy()
      expect(r.limit4, l).toContain('KYDON')
    }
  })

  test('Fechten und Cricket: allgemeine Stellungnahme, keine «verwandte Sportart»', () => {
    for (const d of ['fencing', 'cricket']) expect(fuelRuleFor(d)!.rule.evidence.specificity, d).toBe('general_athlete')
  })

  test('Übungstexte nennen und verlinken die Arbeit selbst, in jeder Sprache', () => {
    const cases = [
      ['SPD', 'EX_SPD_091_REAKTIVE_AGILITAT', 'Zhao et al. 2026, J Sports Sci Med', 'https://doi.org/10.52082/jssm.2026.84', 'Multi-Level-Meta'],
      ['BW', 'EX_BW_035_KLIMMZUG', 'Robinson et al. 2018, Int J Exerc Sci', 'https://doi.org/10.70252/iwxe4027', 'MTI'],
    ]
    for (const [cat, id, label, url, old] of cases) {
      const x = read<Record<string, ExerciseText>>(`exerciseTexts/${cat}.json`)[id]
      expect(x.sources).toContainEqual({ label, url })
      expect(x.transfer).toContain(label)
      expect(JSON.stringify(x)).not.toContain(old)
      for (const l of ['en', 'fr', 'es', 'nl', 'da', 'sv', 'nb']) {
        const t = new URL(`i18n/${l}/texts_${cat}.json`, dir)
        if (existsSync(t)) expect(readFileSync(t, 'utf8'), l).toContain(label)
        if (existsSync(t)) expect(readFileSync(t, 'utf8'), l).not.toContain(old)
      }
    }
  })
})
