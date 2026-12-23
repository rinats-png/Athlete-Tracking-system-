import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { coachRecommendation, type CoachInput } from '../src/domain/coachRecommend'
import { libraryPlanUsable, materializePlan } from '../src/domain/library'
import type { LibraryExercise, MethodRule, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { exportPlan, importPlan } from '../src/domain/planFile'
import { coreSlugs, DISCIPLINES } from '../src/data/sportProfiles'
import type { StoredResult, StoredTrainingBlock } from '../src/lib/store/localStore'
import { openDemo, PLAN_LIVE, PLAN_OFF_REASON, PLAN_ON } from './helpers'

/**
 * Powerlifting Peaking und HYROX Performance sind bis zur Fachprüfung
 * zurückgehalten (docs/training/VORSCHLAG-PLANWIDERSPRUECHE.md): kein neuer
 * Start auf keinem Weg, auch nicht in der Vorschau. Begonnenes bleibt.
 */
const dir = new URL('../src/data/library/', import.meta.url)
const read = <T,>(f: string) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as T
const index = read<ProgramIndex>('programIndex.json')
const exercises = read<LibraryExercise[]>('exerciseRegistry.json')
const weeksOf = (id: string) => read<PlanWeek[]>(`plans/${id}.json`)
const planOf = (id: string) => index.plans.find((p) => p.plan_id === id)!
const PEAK = 'PLN_PL_PEAK_8W'
const HYROX = 'PLN_HYROX_PERF_12W'
const HELD = [PEAK, HYROX]
const OPEN = 'PLN_HYROX_BASE_8W'
const monday = () => {
  const d = new Date()
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
const NOW = '2026-12-23T08:00:00.000Z'
const blockOf = (id: string) => materializePlan(planOf(id), weeksOf(id), index, exercises, { id: 'held-1', startDay: monday(), now: NOW, disciplineId: null })
const REVIEWED: MethodRule[] = index.methodRules.map((m) => ({ ...m, review_status: 'REVIEWED', evidence_refs: [{ cite: 'x', doi: '10.1000/x', fulltext_checked: true }] as MethodRule['evidence_refs'] }))

const setBlocks = async (page: Page, blocks: StoredTrainingBlock[]) => {
  await page.evaluate((b) => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    d.athletes.find((a: { id: string }) => a.id === d.activeAthleteId).trainingBlocks = b
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, blocks as unknown)
}
const stored = (page: Page) => page.evaluate(() => {
  const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
  return d.athletes.find((a: { id: string }) => a.id === d.activeAthleteId).trainingBlocks as StoredTrainingBlock[]
})
const go = (page: Page, path: string) => page.goto(path, { waitUntil: 'domcontentloaded' })

test.describe('Zurückgehaltene Pläne: Regel', () => {
  test('nirgends nutzbar, auch nicht in der Vorschau oder mit geprüften Regeln; genau diese zwei', () => {
    for (const p of index.plans) expect(libraryPlanUsable(p, REVIEWED, 'preview'), p.plan_id).toBe(!HELD.includes(p.plan_id))
    for (const id of HELD) expect(libraryPlanUsable(planOf(id), REVIEWED, 'live'), id).toBe(false)
  })

  test('der Coach empfiehlt sie nicht, auch nicht als Alternative', () => {
    for (const [sport, held] of [['hyrox', HYROX], ['powerlifting', PEAK]] as const) {
      const discipline = DISCIPLINES.find((d) => d.id === sport)!
      const input = (plans: ProgramIndex['plans']): CoachInput => ({
        discipline, plans, rules: index.methodRules, mode: 'preview', asOf: new Date('2026-10-27T00:00:00Z'), trainingAgeYears: 5, competitionDay: '2026-12-29',
        gate: { open: true } as CoachInput['gate'],
        gap: { disciplineId: sport, ranked: [], unmeasured: [], unweighted: [], openCount: 0 },
        results: coreSlugs(discipline).map((s) => ({ id: s, testSlug: s, performedAt: '2026-10-17T00:00:00.000Z', score: 10 }) as unknown as StoredResult),
      })
      const all = coachRecommendation(input(index.plans))
      expect([all.best, ...all.alternatives].map((x) => x?.plan.plan_id), sport).not.toContain(held)
      const only = coachRecommendation(input([planOf(held)]))
      expect(only.best, sport).toBeNull()
      expect(only.alternatives, sport).toEqual([])
    }
  })

  test('Datei, Vorlage und Zuweisung werden abgelehnt; ein anderer Plan kommt weiter an', () => {
    const ctx = (id: string) => ({
      newId: () => 'n', now: NOW, startDay: monday(), disciplineId: null, family: null, trainingAgeYears: 5, mode: 'preview' as const,
      library: { plan: planOf(id), weeks: weeksOf(id), index, exercises },
    })
    for (const id of HELD) {
      const file = exportPlan(blockOf(id))
      expect(importPlan(file, ctx(id)), id).toEqual({ ok: false, error: 'withheld' })
      expect(importPlan(file, { ...ctx(id), assignmentId: '11111111-1111-4111-8111-111111111111' }), id).toEqual({ ok: false, error: 'withheld' })
      // Auch ohne ladbare Bibliothek steht der wahre Grund da.
      expect(importPlan(file, { ...ctx(id), library: null }), id).toEqual({ ok: false, error: 'withheld' })
    }
    expect(importPlan(exportPlan(blockOf(OPEN)), ctx(OPEN)).ok).toBe(true)
  })
})

test.describe('Zurückgehaltene Pläne: Oberfläche', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)

  test('Bibliothek: nicht wählbar, aber mit Satz und Grund genannt', async ({ page }) => {
    await openDemo(page)
    await go(page, '/plan/programme')
    for (const id of HELD) {
      await expect(page.getByTestId(`prog-${id}`)).toHaveCount(0)
      await expect(page.getByTestId(`prog-withheld-${id}`)).toBeVisible()
    }
    await expect(page.getByTestId('prog-withheld')).toContainText('zurückgehalten, bis eine Fachperson ihn geprüft hat')
    await expect(page.getByTestId(`prog-withheld-${PEAK}`)).toContainText('14 Tage')
    await expect(page.getByTestId(`prog-withheld-${HYROX}`)).toContainText('Entlastungswochen')
    if (!PLAN_LIVE) await expect(page.getByTestId(`prog-${OPEN}`)).toBeVisible()
  })

  test('direkte Adresse: Grund statt Übernehmen', async ({ page }) => {
    await openDemo(page)
    for (const id of HELD) {
      await go(page, `/plan/programme/${id}`)
      await expect(page.locator('main')).toContainText('Dieser Plan ist zurückgehalten, bis eine Fachperson ihn geprüft hat.')
      await expect(page.getByTestId('prog-adopt-button')).toHaveCount(0)
    }
  })

  test('Suche und freies Training bieten sie nicht an', async ({ page }) => {
    await openDemo(page)
    await go(page, '/suche?q=hyrox')
    if (!PLAN_LIVE) await expect(page.getByTestId(`search-plan-${OPEN}`)).toBeVisible()
    await expect(page.getByTestId(`search-plan-${HYROX}`)).toHaveCount(0)
    await expect(page.locator(`[data-testid^="search-start-"][data-testid*="${HYROX}"]`)).toHaveCount(0)
    await go(page, '/plan/frei/katalog')
    await expect(page.getByTestId('free-catalog')).toBeVisible()
    for (const id of HELD) await expect(page.getByTestId(`free-plan-${id}`)).toHaveCount(0)
  })

  for (const [id, part] of [[PEAK, '14 Tage'], [HYROX, 'Entlastungswochen']] as const) {
    test(`Begonnener Plan bleibt samt Hinweis: ${id}`, async ({ page }) => {
      await openDemo(page)
      const block = blockOf(id)
      await setBlocks(page, [block])
      for (const path of ['/plan', '/plan/block', `/plan/heute?s=${encodeURIComponent(block.sessions[0].id)}&d=${addDays(block.startDay, block.sessions[0].day - 1)}`]) {
        await go(page, path)
        await expect(page.getByTestId('plan-withheld-note'), path).toContainText(part)
      }
      await expect(page.getByTestId('player-go')).toBeEnabled()
      // Pausieren und fortsetzen geht weiter: das ist kein neuer Start.
      await go(page, '/plan/block')
      await page.getByTestId('block-pause').click()
      await expect(page.getByTestId('plan-withheld-note')).toBeVisible()
      await page.getByTestId('block-continue').click()
      await expect(page.getByTestId('block-pause')).toBeVisible()
      const after = (await stored(page))[0]
      expect(after.status).toBe('active')
      expect(after.sessions.map((s) => s.blocks)).toEqual(block.sessions.map((s) => s.blocks))
    })
  }

  test('ein anderer Plan trägt den Hinweis nicht', async ({ page }) => {
    await openDemo(page)
    await setBlocks(page, [blockOf(OPEN)])
    await go(page, '/plan/block')
    await expect(page.getByTestId('plan-block')).toBeVisible()
    await expect(page.getByTestId('plan-withheld-note')).toHaveCount(0)
  })

  test('Import einer Datei: abgelehnt mit dem wahren Grund, nichts gespeichert', async ({ page }) => {
    await openDemo(page)
    await setBlocks(page, [])
    await go(page, '/plan/eigen')
    await page.getByTestId('plan-import-input').setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(exportPlan(blockOf(PEAK))) })
    await expect(page.getByTestId('plan-import-error')).toContainText('zurückgehalten')
    expect(await stored(page)).toEqual([])
  })
})
