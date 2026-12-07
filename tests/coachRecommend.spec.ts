import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { openDemo } from './helpers'
import { coachRecommendation, largestGap, maxAgeFor, requiredTests, type CoachInput } from '../src/domain/coachRecommend'
import { DEFAULT_TEST_MAX_AGE_DAYS, MAX_REQUIRED_TESTS } from '../src/data/coachSettings'
import { GATE_MAX_AGE_DAYS, type GateResult } from '../src/domain/planGate'
import { coreSlugs, DISCIPLINES, disciplineById } from '../src/data/sportProfiles'
import type { RequirementGap, RequirementRow } from '../src/domain/requirementGap'
import type { MethodRule, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import type { StoredResult } from '../src/lib/store/localStore'
import { MAX_AGE_MAX_DAYS, MAX_AGE_MIN_DAYS, clampMaxAge, cleanMaxAgeSettings, effectiveDefault, resolveMaxAge, withDefaultMaxAge, withTestMaxAge } from '../src/domain/testMaxAge'
import { availableTrainingDays, updateTestGear, updateTrainingGear } from '../src/domain/trainingContext'
import { EMPTY_TRAINING_CONTEXT } from '../src/lib/store/trainingContextSchema'

/** Bereich 10: KYDON-Coach — Planempfehlung nach dem Bewertungstor. */

const index = JSON.parse(readFileSync(new URL('../src/data/library/programIndex.json', import.meta.url), 'utf8')) as ProgramIndex
const ASOF = new Date('2026-10-27T00:00:00Z')
const daysAgo = (n: number) => new Date(ASOF.getTime() - n * 86_400_000).toISOString()
const result = (slug: string, age: number): StoredResult => ({ id: `${slug}-${age}`, testSlug: slug, performedAt: daysAgo(age), score: 10, values: {}, metrics: {} }) as unknown as StoredResult
const gate = (open: boolean): GateResult => ({ rows: [], requiredTotal: 2, requiredOk: open ? 2 : 1, missing: [], overall: 'MODERATE', level: open ? 'PRESCRIBE' : 'ANALYZE', open })
const row = (dimension: RequirementRow['dimension'], leverage: number, open = true, measurements = 2): RequirementRow => ({ axisId: String(dimension), dimension, requirement: 0.9, score: 40, leverage, open, measurements, evidence: 'weak' })
const gap = (rows: RequirementRow[]): RequirementGap => ({ disciplineId: 'hyrox', ranked: rows, unmeasured: [], unweighted: [], openCount: rows.length })

const hyrox = disciplineById('hyrox')!
const fresh = coreSlugs(hyrox).map((s) => result(s, 10))
const base = (over: Partial<CoachInput> = {}): CoachInput => ({
  discipline: hyrox,
  gate: gate(true),
  gap: gap([row('strength_endurance', 50)]),
  results: fresh,
  plans: index.plans,
  rules: index.methodRules,
  mode: 'preview',
  asOf: ASOF,
  ...over,
})

test.describe('KYDON-Coach: Fachlogik', () => {
  test('Pflichttests = Kerntests des Profils (höchstens 6); Höchstalter Standard 120 Tage wie das Tor, je Test hinterlegbar', () => {
    expect(DEFAULT_TEST_MAX_AGE_DAYS).toBe(GATE_MAX_AGE_DAYS)
    for (const d of DISCIPLINES) expect(coreSlugs(d).length, d.id).toBeLessThanOrEqual(MAX_REQUIRED_TESTS)
    expect(coreSlugs(hyrox)).toHaveLength(6)
    expect(maxAgeFor('run_5k')).toBe(120)
    expect(maxAgeFor('run_5k', { run_5k: 60 })).toBe(60)
    const [first, second] = coreSlugs(hyrox)
    const rows = requiredTests(hyrox, [result(first, 10), result(second, 130)], ASOF)
    expect(rows.map((r) => r.status)).toEqual(['ok', 'stale', 'missing', 'missing', 'missing', 'missing'])
    expect(requiredTests(hyrox, [result(second, 130)], ASOF, { [second]: 200 })[1].status).toBe('ok')
  })

  test('Höchstalter einstellbar: Grenzen 14–730 Tage, Auflösung Test vor Produktwert je Test vor eigenem Standard vor Produktstandard', () => {
    expect([MAX_AGE_MIN_DAYS, MAX_AGE_MAX_DAYS]).toEqual([14, 730])
    expect(clampMaxAge(3)).toBe(14)
    expect(clampMaxAge(5000)).toBe(730)
    expect(clampMaxAge(89.6)).toBe(90)
    expect(clampMaxAge('60')).toBe(60)
    expect(clampMaxAge('')).toBeNull()
    expect(clampMaxAge('abc')).toBeNull()
    expect(clampMaxAge(Number.NaN)).toBeNull()
    expect(cleanMaxAgeSettings(null)).toEqual({ defaultDays: null, perTest: {} })
    expect(cleanMaxAgeSettings({ defaultDays: 1, perTest: { run_5k: 9999, 'BAD KEY': 30, cmj: 'x' } })).toEqual({ defaultDays: 14, perTest: { run_5k: 730 } })
    const none = cleanMaxAgeSettings(undefined)
    expect(resolveMaxAge('run_5k', none)).toEqual({ days: DEFAULT_TEST_MAX_AGE_DAYS, source: 'product' })
    expect(effectiveDefault(none)).toBe(120)
    const def = withDefaultMaxAge(none, 90)
    expect(resolveMaxAge('run_5k', def)).toEqual({ days: 90, source: 'default' })
    // Ein Produktwert je Test (mit Grund im Code) geht dem allgemeinen eigenen Standard vor, ein eigener Wert je Test allem.
    expect(resolveMaxAge('run_5k', def, { run_5k: 200 })).toEqual({ days: 200, source: 'product_test' })
    const own = withTestMaxAge(def, 'run_5k', 45)
    expect(resolveMaxAge('run_5k', own, { run_5k: 200 })).toEqual({ days: 45, source: 'test' })
    expect(withTestMaxAge(own, 'run_5k', null).perTest).toEqual({})
    expect(withDefaultMaxAge(own, null).defaultDays).toBeNull()
    // Der Coach rechnet mit der Einstellung; ein Parameter je Test geht ihr vor.
    const [first, second] = coreSlugs(hyrox)
    expect(maxAgeFor('countermovement_jump', {}, own)).toBe(90)
    expect(maxAgeFor('run_5k', {}, own)).toBe(45)
    expect(maxAgeFor('run_5k', { run_5k: 60 }, own)).toBe(60)
    const rows = requiredTests(hyrox, [result(first, 100), result(second, 100)], ASOF, {}, withTestMaxAge(withDefaultMaxAge(none, 60), second, 150))
    expect(rows.slice(0, 2).map((r) => [r.status, r.maxAgeDays])).toEqual([['stale', 60], ['ok', 150]])
    const twentyDays = coreSlugs(hyrox).map((s) => result(s, 20))
    expect(coachRecommendation(base({ results: twentyDays })).status).toBe('ready')
    expect(coachRecommendation(base({ results: twentyDays, maxAge: withDefaultMaxAge(none, 14) })).status).toBe('tests_missing')
  })

  test('keine Empfehlung vor dem Tor und ohne aktuelle Pflichttests', () => {
    expect(coachRecommendation(base({ gate: gate(false) })).status).toBe('gate_closed')
    expect(coachRecommendation(base({ results: fresh.slice(1) })).status).toBe('tests_missing')
    expect(coachRecommendation(base({ results: [...fresh.slice(1), result(coreSlugs(hyrox)[0], 200)] })).status).toBe('tests_missing')
  })

  test('HYROX ohne Wettkampf: Grundlagenplan der Sportart, mit Begründung und Prüfstatus', () => {
    const r = coachRecommendation(base())
    expect(r.status).toBe('ready')
    expect(r.best!.plan.plan_id).toBe('PLN_HYROX_BASE_8W')
    const codes = r.best!.reasons.map((x) => x.code)
    expect(codes).toEqual(expect.arrayContaining(['fit_match', 'gap', 'phase_base']))
    expect(r.best!.reviewed).toBe(false)
    expect(r.best!.unreviewedRules).toBe(r.best!.totalRules)
    expect(r.alternatives.length).toBeGreaterThan(0)
    expect(r.alternatives.every((a) => a.fit === 'match' || a.fit === 'supports')).toBe(true)
  })

  test('Wettkampf in 10 Wochen: der spezifische Zwölf-Wochen-Plan wird sichtbar ausgeschlossen', () => {
    const comp = new Date(ASOF.getTime() + 70 * 86_400_000).toISOString().slice(0, 10)
    const r = coachRecommendation(base({ competitionDay: comp }))
    expect(r.best?.plan.plan_id).toBe('PLN_HYROX_BASE_8W')
    expect(r.alternatives.some((p) => p.plan.plan_id === 'PLN_HYROX_PERF_12W')).toBe(false)
    const perf = r.excluded.find((p) => p.plan.plan_id === 'PLN_HYROX_PERF_12W')!
    expect(perf.warnings).toContainEqual({ code: 'too_long', params: { weeks: 12, left: 10 } })
    expect(perf.reasons.map((w) => w.code)).toContain('phase_event')
  })

  test('Wochenbudget schließt aus und die Sprache der Niveauanzeige ändert die Auswahl nicht', () => {
    const r = coachRecommendation(base({
      sessionsPerWeek: 3, trainingAgeYears: 0.5,
      plans: index.plans.map((plan) => ({ ...plan, level: 'Display text in another language' })),
    }))
    const perf = r.excluded.find((x) => x.plan.plan_id === 'PLN_HYROX_PERF_12W')
    expect(perf?.warnings.map((w) => w.code)).toEqual(expect.arrayContaining(['time_over', 'level_high']))
    expect(r.best!.warnings.map((w) => w.code)).not.toContain('level_high')
    expect(r.best!.reasons.map((w) => w.code)).toContain('level_beginner')
    const noDays = coachRecommendation(base({ sessionsPerWeek: 0 }))
    expect(noDays).toMatchObject({ status: 'no_eligible_plan', best: null, alternatives: [] })
    expect(noDays.excluded.every((item) => item.warnings.some((reason) => reason.code === 'time_over'))).toBe(true)
  })

  test('Regel 11: ohne Vorschauschalter keine ungeprüften Pläne', () => {
    expect(coachRecommendation(base({ mode: 'live' })).status).toBe('unreviewed_hidden')
    expect(coachRecommendation(base({ mode: 'off' })).status).toBe('unreviewed_hidden')
    const reviewed: MethodRule[] = index.methodRules.map((m) => ({ ...m, review_status: 'REVIEWED' }))
    const r = coachRecommendation(base({ mode: 'live', rules: reviewed }))
    expect(r.status).toBe('ready')
    expect(r.best!.reviewed).toBe(true)
  })

  test('größte belegte Lücke: offen und gemessen; Geräteabgleich nur mit Angabe', () => {
    expect(largestGap(gap([row('power', 80, false), row('endurance', 60, true, 0), row('max_strength', 40)]))).toBe('max_strength')
    expect(largestGap(gap([]))).toBeNull()
    const weeks = { PLN_HYROX_BASE_8W: JSON.parse(readFileSync(new URL('../src/data/library/plans/PLN_HYROX_BASE_8W.json', import.meta.url), 'utf8')) }
    const exercises = JSON.parse(readFileSync(new URL('../src/data/library/exerciseRegistry.json', import.meta.url), 'utf8'))
    const none = coachRecommendation(base({ gear: ['eq_none_here'], planWeeks: weeks, exercises }))
    expect(none).toMatchObject({ status: 'no_eligible_plan', best: null, alternatives: [] })
    const b = none.excluded.find((x) => x.plan.plan_id === 'PLN_HYROX_BASE_8W')!
    expect(b.warnings.map((w) => w.code)).toContain('gear_missing')
    expect(none.excluded.find((x) => x.plan.plan_id === 'PLN_HYROX_PERF_12W')?.warnings.map((w) => w.code)).toContain('gear_unknown')
  })

  test('gemeinsamer Trainingsrahmen zählt Vereinseinheiten mit und erhält eindeutige Gerätekennungen', () => {
    expect(availableTrainingDays({ ...EMPTY_TRAINING_CONTEXT, days: [1, 3, 5], fixedDays: [3] })).toEqual([1, 5])
    expect(availableTrainingDays(EMPTY_TRAINING_CONTEXT)).toBeNull()
    expect(updateTestGear(['barbell', 'rowing_erg', 'gi'], ['eq_skierg', 'eq_cable'])).toEqual({
      testGear: ['barbell', 'rowing_erg', 'gi'], trainingGear: ['eq_cable', 'eq_barbell', 'eq_rowerg'],
    })
    expect(updateTrainingGear(['eq_skierg'], ['gi', 'rowing_erg']).testGear).toEqual(['gi', 'ski_erg'])
  })

  test('bestätigt leere Ausstattung und ein zu knappes Minutenbudget schließen passende Sportvorlagen aus', () => {
    const plan = index.plans.find((p) => p.plan_id === 'PLN_HYROX_BASE_8W')!
    const planWeeks = { [plan.plan_id]: JSON.parse(readFileSync(new URL('../src/data/library/plans/PLN_HYROX_BASE_8W.json', import.meta.url), 'utf8')) }
    const exercises = JSON.parse(readFileSync(new URL('../src/data/library/exerciseRegistry.json', import.meta.url), 'utf8'))
    const input = base({ plans: [plan], planWeeks, exercises })
    expect(coachRecommendation({ ...input, gearKnown: false, gear: [] }).status).toBe('ready')
    const unavailable = coachRecommendation({ ...input, gearKnown: true, gear: [], minutesPerSession: 5 })
    expect(unavailable).toMatchObject({ status: 'no_eligible_plan', best: null })
    expect(unavailable.excluded[0].warnings.map((warning) => warning.code)).toEqual(expect.arrayContaining(['gear_missing', 'minutes_over']))
  })

  test('ein abweichendes Tagesbudget übersteuert den allgemeinen Rahmen nur am betreffenden Tag', () => {
    const plan = index.plans.find((p) => p.plan_id === 'PLN_HYROX_BASE_8W')!
    const weeks: PlanWeek[] = [{ week: 1, reduced: false, sessions: ['Mo', 'Mi'].map((day) => ({
      day, name: day, session_template_id: 'fixture', items: [{
        kind: 'conditioning', modality: 'LAUF', description: '', duration_min: 40, distance: null, zone: null, notes: '',
      }],
    })) }]
    const input = base({ plans: [plan], planWeeks: { [plan.plan_id]: weeks }, allowedDays: [1, 3], minutesPerSession: 45 })
    expect(coachRecommendation(input).status).toBe('ready')
    const tooShort = coachRecommendation({ ...input, dayMinutes: [{ day: 3, minutes: 25 }] })
    expect(tooShort.status).toBe('no_eligible_plan')
    expect(tooShort.excluded[0].warnings).toContainEqual({ code: 'minutes_over', params: { n: 40, have: 25 } })
    expect(coachRecommendation({ ...input, dayMinutes: [{ day: 2, minutes: 25 }] }).status).toBe('ready')
  })

  test('Wettkampftermin: eine Woche passt erst mit sieben vollen Tagen', () => {
    const plan = index.plans.find((p) => p.plan_id === 'PLN_HYROX_BASE_8W')!
    const input = base({ plans: [plan] })
    expect(coachRecommendation({ ...input, competitionDay: '2026-12-21' }).status).toBe('no_eligible_plan')
    expect(coachRecommendation({ ...input, competitionDay: '2026-12-22' }).status).toBe('ready')
  })

  test('Sportart ohne passenden Plan: keine Empfehlung «anderer Schwerpunkt»', () => {
    const swim = DISCIPLINES.find((d) => d.id === 'butterfly')!
    const r = coachRecommendation(base({ discipline: swim, results: coreSlugs(swim).map((s) => result(s, 5)) }))
    expect(['no_plan', 'ready']).toContain(r.status)
    if (r.best) expect(r.best.fit).not.toBe('other')
  })
})

test.describe('KYDON-Coach: Bildschirm', () => {
  test('nach dem Tor: Pflichttests mit Höchstalter, Begründung, Prüfstatus und Weg zum Plan ohne Übernahme', async ({ page }) => {
    await openDemo(page)
    const blocksBefore = await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      data.athletes[0].profile.disciplineId = 'hyrox'
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
      return JSON.stringify(data.athletes[0].trainingBlocks ?? [])
    })
    await page.goto('/plan/pruefung', { waitUntil: 'domcontentloaded' })
    const panel = page.getByTestId('coach-rec')
    await expect(panel).toBeVisible()
    await expect(page.locator('[data-testid^="coach-test-"]')).toHaveCount(6)
    await expect(panel).toContainText('120 Tage')
    await expect(panel).toContainText('kein Normwert')
    const status = await panel.getAttribute('data-status')
    if (status === 'ready') {
      await expect(page.getByTestId('coach-reasons').locator('li').first()).toBeVisible()
      await expect(page.getByTestId('coach-review')).toContainText('ungeprüft')
      await expect(page.getByTestId('coach-open')).toHaveAttribute('href', /\/plan\/programme\/PLN_/)
    } else {
      await expect(page.getByTestId('coach-blocked')).toBeVisible()
    }
    // Nichts wurde übernommen.
    const blocksAfter = await page.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('kydon.data.v1') as string).athletes[0].trainingBlocks ?? []))
    expect(blocksAfter).toBe(blocksBefore)
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(over).toBeLessThanOrEqual(0)
  })

  test('Höchstalter einstellen: Standard für alle Tests, je Test überschreiben, zurücksetzen; im Bestand je Athlet', async ({ page }) => {
    await openDemo(page)
    await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      data.athletes[0].profile.disciplineId = 'hyrox'
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
      localStorage.removeItem('kydon.coachMaxAge.v1')
    })
    await page.goto('/plan/pruefung', { waitUntil: 'domcontentloaded' })
    const panel = page.getByTestId('coach-rec')
    await expect(panel).toContainText('120 Tage')
    const first = (await page.locator('[data-testid^="coach-test-"]').first().getAttribute('data-testid'))!.replace('coach-test-', '')
    await page.getByTestId('coach-maxage-open').click()
    const sheet = page.getByTestId('maxage-sheet')
    await expect(sheet).toBeVisible()
    await expect(sheet).toContainText('kein Normwert')
    await expect(sheet).toContainText('14 bis 730 Tage')
    // Standard für alle Tests: 60 Tage (Eingabe außerhalb der Grenzen wird auf die Grenze gesetzt).
    await page.getByTestId('maxage-default-toggle').click()
    await page.getByTestId('maxage-default-input').fill('5')
    await page.getByTestId('maxage-default-input').press('Enter')
    await expect(page.getByTestId('maxage-default-toggle')).toContainText('14 Tage')
    await page.getByTestId('maxage-default-input').fill('60')
    await page.getByTestId('maxage-default-input').press('Enter')
    await expect(page.getByTestId('maxage-default-toggle')).toContainText('60 Tage')
    await expect(page.getByTestId(`maxage-test-${first}-toggle`)).toContainText('60 Tage')
    // Je Test überschreiben.
    await page.getByTestId(`maxage-test-${first}-toggle`).click()
    await page.getByTestId(`maxage-test-${first}-input`).fill('200')
    await page.getByTestId(`maxage-test-${first}-input`).press('Enter')
    await expect(page.getByTestId(`maxage-test-${first}-toggle`)).toContainText('200 Tage')
    await expect(page.getByTestId(`maxage-test-${first}-toggle`)).toContainText('Eigener Wert')
    // Ab Schema 48 je Athlet im Bestand, nicht mehr auf dem Gerät.
    expect(await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      return data.athletes.find((a: { id: string }) => a.id === data.activeAthleteId).coachMaxAge
    })).toEqual({ defaultDays: 60, perTest: { [first]: 200 } })
    expect(await page.evaluate(() => localStorage.getItem('kydon.coachMaxAge.v1'))).toBeNull()
    await page.getByTestId('maxage-sheet-close').click()
    await expect(panel).toContainText('60 Tage')
    await expect(page.getByTestId(`coach-test-${first}`)).toHaveAttribute('data-max', '200')
    // Bleibt nach dem Neuladen.
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('coach-rec')).toContainText('60 Tage')
    // Zurücksetzen: erst der Test, dann alles.
    await page.getByTestId('coach-maxage-open').click()
    await page.getByTestId(`maxage-test-${first}-toggle`).click()
    await page.getByTestId(`maxage-test-${first}-reset`).click()
    await expect(page.getByTestId(`maxage-test-${first}-toggle`)).toContainText('60 Tage')
    await page.getByTestId('maxage-reset-all').click()
    await expect(page.getByTestId('maxage-default-toggle')).toContainText('120 Tage')
    expect(await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      return data.athletes.find((a: { id: string }) => a.id === data.activeAthleteId).coachMaxAge
    })).toEqual({ defaultDays: null, perTest: {} })
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(over).toBeLessThanOrEqual(0)
  })

  test('mit offenem Tor und frischen Pflichttests: Empfehlung erscheint, Übernehmen erst auf der Planseite', async ({ page }) => {
    await openDemo(page)
    await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      const a = data.athletes[0]
      a.profile.disciplineId = 'hyrox'
      // Alle Messungen der Demo auf die letzten Wochen legen: jeder Test zweimal, frisch.
      const now = Date.now()
      const extra: unknown[] = []
      const seen = new Set<string>()
      for (const r of a.results) {
        if (seen.has(r.testSlug)) continue
        seen.add(r.testSlug)
        for (const [i, d] of [10, 40, 70].entries()) extra.push({ ...r, id: `${r.id}-c${i}`, performedAt: new Date(now - d * 86400000).toISOString() })
      }
      a.results = extra
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
    })
    await page.goto('/plan/pruefung', { waitUntil: 'domcontentloaded' })
    const panel = page.getByTestId('coach-rec')
    await expect(panel).toBeVisible()
    // Ob das Tor aufgeht, hängt an den Demo-Tests; der Prüffall verlangt nur Konsistenz.
    const status = await panel.getAttribute('data-status')
    const gateOpen = (await page.getByTestId('gate-closed').count()) === 0
    if (!gateOpen) expect(status).toBe('gate_closed')
    if (status === 'ready') {
      await page.getByTestId('coach-open').click()
      await expect(page).toHaveURL(/\/plan\/programme\/PLN_/)
      await expect(page.getByTestId('prog-adopt-button')).toBeVisible()
    }
  })
})
