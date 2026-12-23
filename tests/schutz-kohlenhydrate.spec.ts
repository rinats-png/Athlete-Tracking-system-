import AxeBuilder from '@axe-core/playwright'
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { intraSessionBand, sessionFueling } from '../src/domain/fueling'
import { planFuel } from '../src/domain/fuelPlan'
import { FUEL_RULES } from '../src/data/fuelRules'
import { FORMULA_REGISTRY } from '../src/domain/formulaRegistry'
import { openDemo } from './helpers'

/**
 * Kohlenhydrate in der Einheit: Quelle und Prüfstatus stehen am Wert.
 * Thomas, Erdman & Burke (2016): 1–2,5 h 30–60 g/h, darüber bis 90 g/h, keine
 * Untergrenze über 2,5 h. Die 30 dort ist eine KYDON-Setzung.
 */

const LANGS = ['de', 'en', 'es', 'fr', 'nl', 'sv', 'da', 'nb'] as const
const lies = (l: string) => JSON.parse(readFileSync(`src/i18n/${l}.extra.json`, 'utf-8'))
const rule = FUEL_RULES.find((r) => r.id === 'triathlon_long')!
const plan = (durationMin: number) => planFuel({ rule, weightKg: 70, durationMin, kind: 'training', hoursToNext: null, gutTroubleGPerH: null, lossKg: null })

test('Quelle und Prüfstatus am Wert; Untergrenze über 150 min als KYDON-Setzung', async () => {
  const { intraBasis } = await import('../src/domain/fueling')
  expect(intraBasis(120, intraSessionBand(120))).toEqual({ sourceId: 'thomas2016', check: 'ai_read_dc_version', kydonFloor: false })
  expect(intraBasis(180, intraSessionBand(180))?.kydonFloor).toBe(true)
  expect(intraBasis(60, intraSessionBand(60))).toBeNull()
  expect(plan(180).during.basis?.kydonFloor).toBe(true)
  const s = { id: 'a', durationMin: 180, carbsG: 60 } as never
  expect(sessionFueling(s, '2026-12-01').basis?.sourceId).toBe('thomas2016')
  const eintrag = FORMULA_REGISTRY.find((f) => f.metricKey === 'intra_carbs_g_per_h')!
  for (const wort of ['KYDON-Setzung', 'KI-Lesung', 'keine Fachfreigabe']) expect(`${eintrag.formula} ${eintrag.note}`).toContain(wort)
})

test('Mehrere Kohlenhydratarten nur, wenn die Spanne über 60 reicht', () => {
  expect(plan(120).during.needsMixAndPractice).toBe(false)
  expect(plan(180).during.needsMixAndPractice).toBe(true)
})

test('Texte: Dauer in der Regelkarte, Untergrenze nicht «publiziert», Grossschreibung', () => {
  const dauer = /2[,.]5/
  const publiziert = /publiziert|published|publicad|publié|gepubliceerd|publicerade|publicerede|publiserte/
  for (const l of LANGS) {
    const x = lies(l)
    expect(x.fueling.rule.intra.g60_90, l).toMatch(dauer)
    expect(x.hints.rule.fueling_below_plan.body, l).not.toMatch(publiziert)
    expect(x.fueling.plan.basis, l).toContain('Thomas')
    expect(x.fueling.plan.kydonFloor, l).toContain('KYDON')
  }
  expect(lies('de').runs.dash.week.ringsAlt).toContain('; Wochen')
})

test('Fuel-Plan zeigt Quelle und Prüfstatus an der Spanne', async ({ page }) => {
  await openDemo(page)
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    data.athletes[0].profile.disciplineId = 'marathon'
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  })
  await page.goto('/fuel', { waitUntil: 'domcontentloaded' })
  const waehrend = page.getByTestId('fuel-plan-during')
  await expect(waehrend.getByTestId('fuel-band-basis')).toContainText('Thomas')
  await expect(waehrend.getByTestId('fuel-band-basis')).toContainText('keine Fachfreigabe')
})

test('Fuel-Plan: Spanne mit Quelle ohne Barrierefreiheitsfehler', async ({ page }) => {
  await openDemo(page)
  await page.goto('/fuel', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('fuel-plan')).toBeVisible()
  const r = await new AxeBuilder({ page }).include('[data-testid="fuel-plan"]').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  expect(r.violations.map((v) => `${v.id} ${v.nodes[0]?.target.join(' ')}`)).toEqual([])
})
