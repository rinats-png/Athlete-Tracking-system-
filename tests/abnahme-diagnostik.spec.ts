import { readFileSync } from 'node:fs'
import { openDemo } from './helpers'
import { TRAINING_RULES } from '../src/data/trainingRules'
import { planBlock, type PlanInput } from '../src/domain/trainingPlan'
import { adoptBlock } from '../src/domain/trainingBlock'
import { exportPlan, importPlan } from '../src/domain/planFile'
import type { RequirementRow } from '../src/domain/requirementGap'
import { expect, test } from '@playwright/test'
import { REFERENCES } from '../src/data/references'
import { kindOfEntry } from '../src/domain/evaluation'
import { groupHeatmap, patternKnown } from '../src/domain/groupHeatmap'
import { requirementGap, requirementGapOf } from '../src/domain/requirementGap'
import { staerkenProfil } from '../src/domain/staerken'
import { radarProfile } from '../src/lib/scoring'
import type { StoredAthlete, StoredResult } from '../src/lib/store/localStore'
import { VO2_POPULATION, withReference } from './referenceFixture'

/**
 * Fremdprüfung der Offen-Regel (docs/design/FREMDPRUEFUNG-DIAGNOSTIK.md).
 * B2, B3, B4 und B6 sind behoben (`cloud/diagnostik`).
 */

const asOf = new Date('2026-06-01T12:00:00.000Z')
const cooper = (performedAt: string, vo2 = 41, abortReason = ''): StoredResult =>
  ({
    id: `c-${performedAt}-${vo2}`, testSlug: 'cooper_12min', performedAt, values: { distanceM: 2800 }, metrics: { vo2max_ml_kg_min: vo2 }, score: vo2,
    bodyWeightKg: 78, ageYears: 28, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null,
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason, invalidAttempts: [] },
    photo: null, context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, createdAt: performedAt,
  }) as StoredResult

const profile = { sex: 'male', birthDate: '1998-01-01', disciplineId: 'run_10k_discipline', additionalDisciplineIds: [] } as unknown as StoredAthlete['profile']

const NORM = { testSlug: 'cooper_12min', metricKey: 'vo2max_ml_kg_min', method: 'percentiles', values: [40, 44, 50, 60], percentileAnchors: [10, 25, 50, 90], disciplineIds: ['run_10k_discipline'], normative: true }
const NORM_EINTRAG = NORM as unknown as Parameters<typeof withReference>[0]

function gapAndProfile(results: StoredResult[]) {
  const axes = radarProfile(results, 'population', asOf, 'run_10k_discipline', { sex: 'male', birthDate: '1998-01-01', disciplineIds: ['run_10k_discipline'] })
  return {
    row: requirementGap(axes, 'run_10k_discipline').ranked.find((r) => r.axisId === 'endurance'),
    moeglich: staerkenProfil({ profile, results }, asOf).moeglichkeiten.filter((a) => a.grundlage === 'vergleich'),
  }
}

test('Bestand: ohne geprüfte Norm kann heute keine Achse offen sein', () => {
  // Fällt dieser Fall, gibt es erstmals eine Norm: Bericht B1 neu bewerten.
  expect(REFERENCES.filter((e) => kindOfEntry(e) === 'norm')).toEqual([])
})

test('Grenze: auf der Marke P25 ist wegen der Stichprobenbreite nichts offen', () => {
  withReference({ ...NORM_EINTRAG }, () => expect(gapAndProfile([cooper('2026-05-01T10:00:00.000Z', 44)]).row!.open).toBe(false))
})

test('frische Norm im unteren Viertel: Lücke und Stärkenprofil stimmen überein', () => {
  withReference({ ...NORM_EINTRAG }, () => {
    const { row, moeglich } = gapAndProfile([cooper('2026-05-01T10:00:00.000Z')])
    expect(row!.open).toBe(true)
    expect(moeglich).toHaveLength(1)
  })
})

test('B4: eine zu alte Messung ist nicht «offen» (staerken.ts lässt sie ruhen)', () => {
  withReference({ ...NORM_EINTRAG }, () => {
    const alt = [cooper('2025-02-01T10:00:00.000Z')]
    const context = { sex: 'male' as const, birthDate: '1998-01-01', disciplineIds: ['run_10k_discipline'] }
    const row = requirementGapOf(alt, 'run_10k_discipline', context, asOf).ranked.find((r) => r.axisId === 'endurance')!
    expect(gapAndProfile(alt).moeglich).toHaveLength(0)
    expect(row.open || row.orientation).toBe(false)
  })
})

test('ohne geprüfte Norm bleiben Lücke, Muster und Planachse als Orientierung erhalten', () => {
  const athletes = Array.from({ length: 4 }, (_, i) => ({ id: `a${i}`, name: `A${i}`, profile: { ...profile, firstName: `A${i}`, lastName: '' }, results: [cooper('2026-05-01T10:00:00.000Z', 30)], archivedAt: null }) as unknown as StoredAthlete)
  const [group] = withReference(VO2_POPULATION, () => groupHeatmap(athletes, asOf))
  expect(group.patterns[0]).toMatchObject({ axisId: 'endurance', openCount: 4, orientation: true })
  expect(group.cells.filter((c) => c.open).every((c) => c.orientation)).toBe(true)
})

test('Abbruch: aus einem Abbruch entsteht keine offene Achse', () => {
  withReference({ ...NORM_EINTRAG }, () => {
    const { row, moeglich } = gapAndProfile([cooper('2026-05-01T10:00:00.000Z', 41, 'Krampf')])
    expect(moeglich).toHaveLength(0)
    expect(row?.open ?? false).toBe(false)
  })
})

test('B3: ohne Norm meldet die Heatmap nicht «kein Muster»', () => {
  const athletes = Array.from({ length: 4 }, (_, i) => ({ id: `a${i}`, name: `A${i}`, profile: { ...profile, firstName: `A${i}`, lastName: '' }, results: [cooper('2026-05-01T10:00:00.000Z', 30)], archivedAt: null }) as unknown as StoredAthlete)
  const [group] = withReference(VO2_POPULATION, () => groupHeatmap(athletes, asOf))
  expect(group.columns.some((c) => c.covered === 4), 'alle vier eingeordnet, nur ohne Norm').toBe(true)
  expect(patternKnown(group)).toBe(false)
})

const text = (lang: string, key: string): string => {
  const get = (file: string) => key.split('.').reduce<any>((o, p) => o?.[p], JSON.parse(readFileSync(`src/i18n/${file}.json`, 'utf8')))
  return get(`${lang}.extra`) ?? get(lang)
}
const MITTE = /Referenzmitte|reference midpoint|mitad de la referencia|milieu de la référence|midden van de referentie|referensens mitt|referencens midte|referansens midtpunkt/
const GROESSTE = /Größt|Grösst|Largest|Biggest|Best |Mayor|Plus gr|Grootste|Störst|Størst/

for (const lang of ['de', 'en', 'es', 'fr', 'nl', 'sv', 'da', 'nb']) {
  test(`B2 ${lang}: «keine Achse offen» nennt nicht mehr die Referenzmitte`, () => {
    for (const key of ['performance.cards.gapNone', 'performance.dimensions.open']) expect(text(lang, key), key).not.toMatch(MITTE)
  })
}

test('B6: Wochenrückblick und Coach-Nachweis behaupten keine «grösste» Veränderung über Tests hinweg', () => {
  for (const key of ['week.win.title', 'week.drop.title', 'coachDash.proof.bestGain']) expect(text('de', key), key).not.toMatch(GROESSTE)
})

test('N1: aus blosser Orientierung wird keine «belegte Lücke» im Planweg', () => {
  const gap = withReference(VO2_POPULATION, () => requirementGapOf([cooper('2026-05-01T10:00:00.000Z', 30)], 'run_10k_discipline', { sex: 'male', birthDate: '1998-01-01', disciplineIds: ['run_10k_discipline'] }, asOf))
  expect(gap.openCount).toBe(0)
  // PlanGateScreen reicht diesen Schwerpunkt an `gate.alt.block.whyGap` («belegte Lücke») weiter.
  expect(gap.ranked.filter((r) => r.open)).toHaveLength(0)
  for (const l of ['de', 'en', 'fr', 'es', 'nl', 'sv', 'nb', 'da']) expect(text(l, 'gate.alt.block.whyOrientation'), l).not.toMatch(/beleg|evidenced|établi|demostrad|aangetoond|belagd|dokumentert|dokumenteret/i)
  expect(text('de', 'gate.alt.block.whyOrientation')).toContain('gemessener Wert, Orientierung aus Gruppenvergleich')
  expect(readFileSync('src/features/plan/PlanAlternatives.tsx', 'utf8')).toContain("proven ? 'gate.alt.block.whyGap' : 'gate.alt.block.whyOrientation'")
})

test('Heatmap mit geprüfter Norm: Befund, keine Orientierung, «kein Muster» ist eine Aussage', () => {
  const athletes = Array.from({ length: 4 }, (_, i) => ({ id: `a${i}`, name: `A${i}`, profile: { ...profile, firstName: `A${i}`, lastName: '' }, results: [cooper('2026-05-01T10:00:00.000Z')], archivedAt: null }) as unknown as StoredAthlete)
  const [group] = withReference({ ...NORM_EINTRAG }, () => groupHeatmap(athletes, asOf))
  expect(group.patterns[0]).toMatchObject({ axisId: 'endurance', openCount: 4, orientation: false })
  expect(group.cells.filter((c) => c.open).map((c) => c.orientation)).toEqual([false, false, false, false])
  expect(patternKnown(group)).toBe(true)
})

const orientierteZeile = { axisId: 'max_strength', dimension: 'max_strength', requirement: 0.9, score: 30, open: false, orientation: true, measurements: 3, measured: true, evidence: null } as unknown as RequirementRow
const planEingabe = (mode: PlanInput['mode']): PlanInput => ({ family: 'combat_grappling', disciplineId: 'wrestling', phase: 'BUILD', trainingAgeYears: 4, ageYears: 25, availableDays: [1, 3, 5], fixedSessions: [], maxSessionMinutes: null, gaps: [orientierteZeile], hrMaxPlausible: true, mode })

test('P1: ausserhalb der Vorschau entsteht auch mit geprüfter Regel nichts aus Orientierung', () => {
  test.fail()
  const vorher = TRAINING_RULES.map((r) => r.review)
  TRAINING_RULES.forEach((r) => { r.review = { state: 'reviewed', reviewedBy: 'erfunden', reviewedAt: '2026-01-01' } as typeof r.review })
  try {
    expect(planBlock(planEingabe('live')).sessions).toEqual([])
  } finally {
    TRAINING_RULES.forEach((r, i) => { r.review = vorher[i] })
  }
})

test('Orientierungsplan: Export und Import bringen keine Dosis zurück', () => {
  const plan = planBlock(planEingabe('preview'))
  const block = adoptBlock(plan, { id: 'b', family: 'combat_grappling', disciplineId: 'wrestling', phase: 'BUILD', startDay: '2026-06-01', now: asOf.toISOString() })
  const ctx = { newId: (() => { let n = 0; return () => `n${n++}` })(), id: 'c', startDay: '2026-06-01', now: asOf.toISOString(), family: 'combat_grappling' as const, disciplineId: 'wrestling', mode: 'preview' as const, trainingAgeYears: 4, ageYears: 25 }
  const back = importPlan(exportPlan(block), ctx)
  expect(back.ok && back.block.sessions.length).toBe(plan.sessions.length)
  expect(back.ok && back.block.sessions.flatMap((s) => s.blocks)).toEqual([])
})

test('P2: auch der übernommene Block nennt die Grundlage', async ({ page }) => {
  test.skip(process.env.VITE_PLAN_ADVICE !== 'preview', 'braucht den Vorschaubau')
  test.fail()
  const block = adoptBlock(planBlock(planEingabe('preview')), { id: 'b', family: 'combat_grappling', disciplineId: 'wrestling', phase: 'BUILD', startDay: '2026-12-21', now: '2026-12-21T10:00:00.000Z', orientationNote: 'Grundlage: Gruppenvergleich (Orientierung).' })
  await openDemo(page)
  await page.evaluate((b) => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    data.athletes[0].profile.disciplineId = 'wrestling'
    data.athletes[0].trainingBlocks = [b]
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  }, block)
  await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('main')).toContainText('Maximalkraft')
  await expect(page.getByRole('main')).toContainText('Gruppenvergleich', { timeout: 3000 })
})
