/**
 * Planen aus Gruppenvergleich (Betreiberentscheidung 24.12., 19:00, Punkt 1):
 * Orientierung ja — aber keine persönliche Belastung, keine automatische
 * Steigerung, und der Mensch wählt den Schwerpunkt.
 */
import { expect, test } from '@playwright/test'
import { focusDimension } from '../src/domain/coachRecommend'
import { planFactors } from '../src/domain/planFactors'
import type { RequirementGap, RequirementRow } from '../src/domain/requirementGap'
import { adoptBlock } from '../src/domain/trainingBlock'
import { planBlock, type PlanInput } from '../src/domain/trainingPlan'

const row = (over: Partial<RequirementRow>): RequirementRow => ({ axisId: 'max_strength', dimension: 'max_strength', requirement: 0.9, score: 30, open: false, orientation: true, measurements: 3, measured: true, evidence: null, ...over }) as RequirementRow
const input = (gaps: RequirementRow[]): PlanInput => ({ family: 'combat_grappling', disciplineId: 'wrestling', phase: 'BUILD', trainingAgeYears: 4, ageYears: 25, availableDays: [1, 2, 3, 4, 6], fixedSessions: [], maxSessionMinutes: null, gaps, hrMaxPlausible: true, mode: 'preview' })

test('aus blosser Orientierung entsteht eine Methode ohne Satz-, Last- und Pulsvorgabe', () => {
  const plan = planBlock(input([row({})]))
  expect(plan.sessions.length).toBeGreaterThan(0)
  for (const s of plan.sessions) {
    expect(s.orientation).toBe(true)
    expect(s.blocks).toEqual([])
    expect(s.plannedDurationMin).toBeNull()
  }
  const block = adoptBlock(plan, { id: 'b', family: 'combat_grappling', disciplineId: 'wrestling', phase: 'BUILD', startDay: '2026-12-28', now: '2026-12-24T19:00:00.000Z', orientationNote: 'Grundlage: Gruppenvergleich' })
  expect(block.sessions.every((s) => s.blocks.length === 0 && s.note === 'Grundlage: Gruppenvergleich')).toBe(true)
})

test('eine offene Achse aus geprüfter Norm behält die Vorgabe der Regel', () => {
  const plan = planBlock(input([row({ open: true, orientation: false })]))
  expect(plan.sessions[0].orientation).toBe(false)
  expect(plan.sessions[0].blocks.length).toBeGreaterThan(0)
})

test('eine einzelne Orientierung wird nicht vorgewählt', () => {
  const gap = { disciplineId: 'wrestling', ranked: [row({})], unmeasured: [], unweighted: [], openCount: 0 } as RequirementGap
  expect(focusDimension(gap)).toBeNull()
  expect(focusDimension(gap, 'max_strength', 'preview')).toBe('max_strength')
  // Ausserhalb der Vorschau ist auch die eigene Wahl keine Planungsgrundlage.
  expect(focusDimension(gap, 'max_strength', 'live')).toBeNull()
})

test('Faktoren: berücksichtigt, nur erfasst und fehlend sind getrennt', () => {
  const f = planFactors({ hasSport: true, age: 25, trainingAgeYears: null, days: 5, level: 'trained', goal: '', sessionsPerWeek: 4, workouts28: 0, gear: [], constraints: 'Knie', pain: false, competitionOn: null })
  expect(f.used).toEqual(['sport', 'age', 'days'])
  expect(f.noted).toEqual(['level', 'load', 'complaints'])
  expect(f.missing).toEqual(['trainingAge', 'time', 'goal', 'equipment', 'competition'])
})

test('bei Orientierung setzt der Mensch die Einheiten je Woche; die Regel schlägt nur vor', () => {
  const offen = planBlock({ ...input([row({})]), orientationFrequency: {} })
  expect(offen.sessions).toEqual([])
  expect(offen.skipped).toMatchObject([{ reason: 'frequency_open', ruleId: 'max_strength_80' }])
  expect(planBlock({ ...input([row({})]), orientationFrequency: { max_strength: 3 } }).sessions).toHaveLength(3)
})
