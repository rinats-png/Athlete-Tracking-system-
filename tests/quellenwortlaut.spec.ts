import { expect, test } from '@playwright/test'
import { existsSync, readFileSync } from 'node:fs'
import { fuelRuleFor } from '../src/domain/fuel'
import { heldRules, libraryPlanUsable, materializePlan, planSpecificity } from '../src/domain/library'
import type { ExerciseText, LibraryExercise, MethodRule, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { exportPlan, importPlan } from '../src/domain/planFile'
import { specificityFor } from '../src/domain/trainingRules'
import { TRAINING_RULES } from '../src/data/trainingRules'
import { PLAN_LIVE, PLAN_OFF_REASON, PLAN_ON, openDemo } from './helpers'

/**
 * Quellenprobe (docs/training-engine-pruefung.md): Texte und Schilder
 * sagen nicht mehr als die Quelle. Dazu die Sperrtechnik für Regeln mit
 * fachlichem Einwand. Dosen bleiben, wie sie waren.
 */
const dir = new URL('../src/data/library/', import.meta.url)
const read = <T,>(f: string) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as T
const index = read<ProgramIndex>('programIndex.json')
const exercises = read<LibraryExercise[]>('exerciseRegistry.json')
const rule = (id: string) => index.methodRules.find((r) => r.rule_id === id) as MethodRule
const PEAK = 'PLN_PL_PEAK_8W'
const plan = index.plans.find((p) => p.plan_id === PEAK)!
const NOW = '2026-12-23T10:00:00.000Z'

/** Sperrtechnik an einem gesetzten Eintrag; ausgeliefert ist die Liste leer. */
const held: ProgramIndex = {
  ...index,
  methodRules: index.methodRules.map((r) => (r.rule_id === 'MR_TS2' ? { ...r, review_hold: { since: '2026-12-23', reason: 'Prüffall' } } : r)),
}

test.describe('Zurückgehaltene Regeln', () => {
  test('ausgeliefert ist keine Regel zurückgehalten; der Peaking-Plan steht in der Vorschau, ungeprüft', () => {
    expect(index.methodRules.filter((r) => r.review_hold)).toEqual([])
    expect(libraryPlanUsable(plan, index.methodRules, 'preview')).toBe(true)
    expect(libraryPlanUsable(plan, index.methodRules, 'live')).toBe(false)
    expect(rule('MR_TS2').review_status).toBe('DRAFT_UNREVIEWED')
  })

  test('mit Eintrag fehlt jeder Plan mit der Regel in jedem Bau, alle anderen bleiben', () => {
    expect(heldRules(plan, held.methodRules)).toEqual(['MR_TS2'])
    for (const p of index.plans) {
      const uses = p.method_rule_ids.includes('MR_TS2')
      expect(libraryPlanUsable(p, held.methodRules, 'preview'), p.plan_id).toBe(!uses)
      if (uses) expect(libraryPlanUsable(p, held.methodRules.map((r) => ({ ...r, review_status: 'REVIEWED' as const })), 'live'), p.plan_id).toBe(false)
    }
  })

  test('mit Eintrag auch über Datei, Vorlage oder Zuweisung nicht neu zu übernehmen, ohne schon', () => {
    const weeks = read<PlanWeek[]>(`plans/${PEAK}.json`)
    const file = exportPlan(materializePlan(plan, weeks, index, exercises, { id: 'b', startDay: '2026-12-21', now: NOW, disciplineId: null }))
    const take = (ix: ProgramIndex) => importPlan(file, { newId: () => 'x', now: NOW, startDay: '2026-12-21', disciplineId: null, family: null, trainingAgeYears: null, mode: 'preview', library: { plan, weeks, index: ix, exercises } })
    expect(take(held)).toEqual({ ok: false, error: 'unreviewed' })
    expect(take(index).ok).toBe(true)
  })

  test('mit Eintrag lässt die Empfehlung den Plan aus', () => {
    const src = readFileSync(new URL('../src/domain/coachRecommend.ts', import.meta.url), 'utf8')
    expect(src).toContain('heldRules(plan, input.rules).length')
  })

  test('Bildschirm: der Peaking-Plan nennt «verwandt», Reichweite der Quelle und KYDON-Festlegung', async ({ page }) => {
    test.skip(!PLAN_ON, PLAN_OFF_REASON)
    test.skip(PLAN_LIVE, 'Ungeprüfte Programme stehen nur in der Vorschau')
    await openDemo(page)
    await page.goto(`/plan/programme/${PEAK}`, { waitUntil: 'domcontentloaded' })
    const box = page.getByTestId('prog-rule-MR_TS2')
    await expect(box).toBeAttached()
    await expect(box).toContainText('vor allem für Blockfolgen mit mehreren Zielen')
    await expect(box).toContainText('Volltext nicht geprüft')
    await expect(box).toContainText('hat KYDON festgelegt')
    await expect(box).toContainText('verwandt', { ignoreCase: true })
    await expect(page.getByTestId('prog-adopt-button')).toHaveCount(1)
  })
})

test.describe('Wortlaut nicht über der Quelle', () => {
  test('Hinweis sichtbar und KYDON-Festlegung benannt', () => {
    for (const id of ['MR_TS1', 'MR_TS2', 'MR_TS21', 'MR_TS23', 'MR_K5', 'MR_K8']) {
      expect(rule(id).evidence_note ?? '', id).toContain('KYDON')
      expect(rule(id).evidence_note, id).not.toMatch(/v4\.1|RELATED|DIRECT/)
    }
    for (const id of ['MR_TS2', 'MR_TS21', 'MR_TS23']) {
      expect(rule(id).evidence_default, id).toBe('RELATED')
      expect(rule(id).quality_cutoff, id).toContain('KYDON')
    }
  })

  test('«Volltext gelesen» steht nur, wo die Quellenprüfung es belegt', () => {
    const audit = JSON.parse(readFileSync(new URL('../docs/training-engine-pruefung.json', import.meta.url), 'utf8')) as { regeln: { id: string; quellen: { doi: string; fulltext_geprueft: boolean }[] }[] }
    const proven = new Map(audit.regeln.flatMap((r) => r.quellen.map((q) => [`${r.id} ${q.doi}`, q.fulltext_geprueft] as const)))
    for (const r of index.methodRules) for (const e of r.evidence_refs ?? []) expect(e.fulltext_checked, `${r.rule_id} ${e.doi}`).toBe(proven.get(`${r.rule_id} ${e.doi}`))
    expect([...proven].filter(([, read]) => read).map(([k]) => k).sort()).toEqual([
      'MR_H2 10.1007/s40279-017-0784-1',
      'MR_K2 10.1007/s40279-017-0762-7',
      'MR_K3 10.3390/sports11020033',
      'MR_K6 10.1371/journal.pone.0282838',
      'MR_K8 10.1007/s40279-017-0784-1',
      'MR_TS19 10.1007/s40279-018-0872-x',
      'MR_TS21 10.1007/s40279-015-0454-0',
      'MR_TS21 10.3389/fphys.2018.00247',
      'MR_TS22 10.1007/s40279-024-02034-z',
      'MR_TS8 10.1007/s40279-017-0762-7',
    ])
  })

  test('Abstand und Lastwahl nur so weit, wie die Studien tragen', () => {
    expect(rule('MR_K8').evidence_note).toContain('Sauerstoffaufnahme stieg in allen drei Gruppen, mit 24 h am stärksten')
    expect(rule('MR_K8').evidence_note).toContain('Tendenz für Kraft zuerst')
    expect(rule('MR_K8').evidence_note).not.toContain('erst mit 24 h')
    expect(rule('MR_K8').evidence_note).toContain('Held 2026')
    expect(rule('MR_K8').evidence_note).not.toContain('sonst keinen Unterschied')
    expect(rule('MR_TS21').evidence_note).toContain('Die Last nach Anstrengungsgefühl')
    expect(rule('MR_TS1').evidence_note).toContain('bei gleichem Gesamtumfang')
    for (const r of index.methodRules) expect(r.evidence_note ?? '', r.rule_id).not.toContain('Urheber')
  })

  test('Pläne nennen je Methode die schwächere Stufe aus Rohquelle und Regel', () => {
    const order = ['DIRECT', 'RELATED', 'GENERAL', 'EXTRAPOLATED']
    const level = new Map(index.methodRules.map((r) => [r.method_id, r.evidence_default]))
    const seed = JSON.parse(readFileSync(new URL('../content/library/kydon_program_seed_v4_1.json', import.meta.url), 'utf8')) as { plans: { plan_id: string; evidence: Record<string, string> }[] }
    for (const p of index.plans) {
      const raw = seed.plans.find((x) => x.plan_id === p.plan_id)!.evidence
      for (const [m, e] of Object.entries(p.evidence)) {
        expect(order.indexOf(e), `${p.plan_id} ${m}: nicht stärker als die Regel`).toBeGreaterThanOrEqual(order.indexOf(level.get(m)!))
        expect(order.indexOf(e), `${p.plan_id} ${m}: nicht stärker als die Rohquelle`).toBeGreaterThanOrEqual(order.indexOf(raw[m]))
      }
    }
    // HYROX: die Laufquellen sind Ausdauerstudien, nicht an HYROX untersucht.
    expect(index.plans.find((p) => p.plan_id === 'PLN_HYROX_PERF_12W')!.evidence).toMatchObject({ L1: 'RELATED', L2: 'RELATED', L3: 'RELATED' })
    expect(index.plans.find((p) => p.plan_id === 'PLN_PL_OFFSEASON_10W')!.evidence.TS19).toBe('RELATED')
  })

  test('Volltextlesung: Kennzeichen und Hinweis passen zu Gruppe und Zielgrösse der Quelle', () => {
    // Wang 2023 untersucht nur Ausdauersportler; die Regel steht nur im Kraftdreikampf-Plan.
    expect(index.plans.filter((p) => p.method_rule_ids.includes('MR_K6')).map((p) => p.plan_id)).toEqual([PEAK])
    expect(rule('MR_K6').evidence_default).toBe('EXTRAPOLATED')
    // Ralston 2017: keine Kampfsportler, Lasten im Mittel 78 % 1RM.
    expect(rule('MR_K2').evidence_default).toBe('EXTRAPOLATED')
    expect(rule('MR_TS8').evidence_default).toBe('RELATED')
    for (const id of ['MR_K2', 'MR_TS8']) expect(rule(id).evidence_note, id).toContain('im Mittel bei 78 %')
    expect(rule('MR_K6').evidence_note).toContain('Ausdauersportlern')
    expect(rule('MR_K6').quality_cutoff).toContain('KYDON')
    // Grgic 2018 misst Maximalkraft, nicht Muskelmasse.
    expect(rule('MR_TS19').evidence_default).toBe('RELATED')
    expect(rule('MR_TS19').evidence_note).toContain('Maximalkraft, nicht Muskelmasse')
    // Silva Oliveira 2024: Vorteil nur bei der Sauerstoffaufnahme.
    expect(rule('MR_TS22').evidence_default).toBe('RELATED')
    expect(rule('MR_TS22').evidence_note).toContain('unter 12 Wochen')
    expect(rule('MR_TS22').notes).not.toContain('gut belegt')
    for (const id of ['MR_K6', 'MR_K2', 'MR_TS8', 'MR_TS19', 'MR_TS22']) {
      expect(rule(id).evidence_note, id).toContain('KYDON')
      expect(rule(id).evidence_note, id).not.toMatch(/v4\.1|RELATED|DIRECT/)
    }
  })

  /** Jede Stelle, an der ein Plan «direkt» zeigt, ohne dass Regel und Planziel das hergeben. */
  const blanketDirect = (ix: ProgramIndex) =>
    ix.plans.flatMap((p) =>
      p.method_rule_ids.flatMap((id) => {
        const r = ix.methodRules.find((x) => x.rule_id === id)!
        const ok = r.target_goals?.includes(p.goal) && p.methods.includes(r.method_id)
        return planSpecificity(r, p) === 'DIRECT' && !ok ? [`${p.plan_id} ${id}`] : []
      }),
    )

  test('«direkt» kommt aus Regel und Planziel, nie pauschal', () => {
    expect(blanketDirect(index)).toEqual([])
    // Jede Regel mit «direkt» nennt die Planziele, an denen ihre Quelle gemessen hat.
    const goals = new Set(index.plans.map((p) => p.goal))
    for (const r of index.methodRules) {
      if (r.evidence_default === 'DIRECT') expect(r.target_goals?.length, r.rule_id).toBeGreaterThan(0)
      for (const g of r.target_goals ?? []) expect(goals.has(g), `${r.rule_id} ${g}`).toBe(true)
    }
    // Gegenprobe: selbst wenn eine Regel auf «direkt» stünde, zeigt es kein fremder Plan.
    const direct = (more: Partial<MethodRule>) => ({ ...index, methodRules: index.methodRules.map((r) => (r.rule_id === 'MR_TS19' ? { ...r, evidence_default: 'DIRECT' as const, ...more } : r)) })
    const shown = (ix: ProgramIndex) => ix.plans.filter((p) => p.method_rule_ids.includes('MR_TS19') && planSpecificity(ix.methodRules.find((r) => r.rule_id === 'MR_TS19')!, p) === 'DIRECT').map((p) => p.goal)
    expect(shown(direct({})).every((g) => g === 'HYPERTROPHY')).toBe(true)
    expect(shown(direct({ target_goals: undefined }))).toEqual([])
    // Der Prüfer selbst schlägt an, wenn ein Planziel zu Unrecht eingetragen wäre.
    const foreign = index.plans.filter((p) => p.method_rule_ids.includes('MR_TS19') && !p.methods.includes('TS19')).map((p) => `${p.plan_id} MR_TS19`)
    expect(foreign).toHaveLength(12)
    expect(blanketDirect(direct({ target_goals: [...goals] }))).toEqual(foreign)
  })

  test('Hypertrophie und Laufgrundlage in Plänen mit anderem Ziel nur «übertragen»; Polarisiert je Plan', () => {
    const at = (planId: string, id: string) => planSpecificity(rule(id), index.plans.find((p) => p.plan_id === planId)!)
    for (const p of index.plans.filter((x) => x.method_rule_ids.includes('MR_TS19'))) {
      expect(at(p.plan_id, 'MR_TS19'), p.plan_id).toBe(p.methods.includes('TS19') ? 'RELATED' : 'EXTRAPOLATED')
    }
    for (const id of ['PLN_HYROX_BASE_8W', 'PLN_GENFIT_ALLROUND_12W', PEAK]) expect(at(id, 'MR_L1'), id).toBe('EXTRAPOLATED')
    expect(at('PLN_RUN5K_BASE_8W', 'MR_L1')).toBe('DIRECT')
    for (const id of ['PLN_RUN5K_BASE_8W', 'PLN_RUN10K_BASE_10W', 'PLN_GENFIT_ALLROUND_12W']) expect(at(id, 'MR_TS22'), id).toBe('EXTRAPOLATED')
    for (const id of ['PLN_RUN5K_PERF_8W', 'PLN_RUN10K_THRESHOLD_10W', 'PLN_HYROX_PERF_12W']) expect(at(id, 'MR_TS22'), id).toBe('RELATED')
  })

  test('übernommene Einheiten tragen dieselbe Stufe wie die Planseite', () => {
    for (const p of index.plans) {
      const weeks = read<PlanWeek[]>(`plans/${p.plan_id}.json`)
      const block = materializePlan(p, weeks, index, exercises, { id: 'b', startDay: '2026-12-21', now: NOW, disciplineId: null })
      for (const s of block.sessions) if (s.ruleId) expect(s.evidenceSpecificity, `${p.plan_id} ${s.ruleId}`).toBe(planSpecificity(rule(s.ruleId), p))
    }
  })

  test('Bildschirm: der 5-km-Plan zeigt Hypertrophie als «übertragen»', async ({ page }) => {
    test.skip(!PLAN_ON, PLAN_OFF_REASON)
    test.skip(PLAN_LIVE, 'Ungeprüfte Programme stehen nur in der Vorschau')
    await openDemo(page)
    await page.goto('/plan/programme/PLN_RUN5K_BASE_8W', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('prog-rule-MR_TS19')).toContainText('übertragen', { ignoreCase: true })
    await expect(page.getByTestId('prog-rule-MR_L1')).toContainText('direkt', { ignoreCase: true })
  })

  test('keine Dosis geändert', () => {
    expect(rule('MR_TS1')).toMatchObject({ dose_bounds: { intensity_pct_1rm: [55, 85], reps: [3, 10], sets: [2, 6], rest_s: [90, 300], rpe: [5, 9] }, duration_weeks: [8, 16] })
    expect(rule('MR_TS2')).toMatchObject({ dose_bounds: { block_weeks: [2, 6], foci_per_block: [1, 1] }, duration_weeks: [6, 16] })
    expect(rule('MR_TS21').dose_bounds).toEqual({ scale: [1, 10], default_cap: [7, 8] })
    expect(rule('MR_TS23')).toMatchObject({ dose_bounds: { intervals: [4, 4], work_min: [4, 4], intensity_pct_hfmax: [90, 95], rest_min: [3, 3] }, frequency_per_week: [1, 2], duration_weeks: [4, 8] })
    expect(rule('MR_K5')).toMatchObject({ dose_bounds: { intensity_pct_hfmax: [60, 75], duration_min: [20, 60], rpe: [3, 5] }, frequency_per_week: [2, 3], duration_weeks: [6, 16] })
    expect(rule('MR_K6')).toMatchObject({ dose_bounds: { volume_reduction_pct: [41, 60], intensity: 'halten', frequency: 'halten', duration_days: [7, 21], rpe: [3, 6] }, duration_weeks: [1, 3] })
    expect(rule('MR_TS8')).toMatchObject({ dose_bounds: { intensity_pct_1rm: [85, 95], reps: [1, 5], sets: [1, 6], rest_s: [180, 420], rpe: [7, 9] } })
    expect(rule('MR_K2')).toMatchObject({ dose_bounds: { intensity_pct_1rm: [85, 92], reps: [1, 5], sets: [3, 5], rest_s: [180, 300], rpe: [7, 9] } })
    expect(rule('MR_TS19')).toMatchObject({ dose_bounds: { reps: [6, 30], sets: [1, 6], rpe: [6, 9], hard_sets_per_muscle_week: [10, 20], holds_s: [10, 60] }, frequency_per_week: [2, 6], duration_weeks: [6, 16] })
    expect(rule('MR_TS22')).toMatchObject({ dose_bounds: { low_intensity_share_pct: [80, 90], high_intensity_share_pct: [10, 20] }, duration_weeks: [6, 16] })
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
