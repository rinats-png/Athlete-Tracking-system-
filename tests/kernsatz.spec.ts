import { expect, test } from '@playwright/test'
import { coreStatement, previousVerdictOf, standingOf, type CoreInput } from '../src/domain/coreStatement'
import { assessPerformance } from '../src/domain/performanceAssessment'
import type { StoredResult } from '../src/lib/store/localStore'

/** Ein Kernsatz je Lage: er sagt nie mehr, als das Urteil hergibt. */

type A = CoreInput['assessment']
const base: A = { stage: 'established', otherProtocol: 0, confirmation: null, previousConfirmation: null, best: { isBest: false, value: 50, before: 50, performedAt: '' }, reliable: { verdict: 'within_noise', reason: null } }
const run = (assessment: Partial<A> = {}, rest: Partial<CoreInput> = {}) => coreStatement({ assessment: { ...base, ...assessment }, goalReached: false, previousVerdict: null, notComparable: false, ...rest })
const isBest = { isBest: true, value: 52, before: 50, performedAt: '' }

const CASES: [string, ReturnType<typeof run>, string, boolean][] = [
  ['erste Messung', run({ stage: 'first', best: null, reliable: { verdict: null, reason: 'first' } }), 'first', true],
  ['erste unter diesen Bedingungen', run({ stage: 'first', otherProtocol: 2 }), 'firstConditions', true],
  ['nicht vergleichbar', run({ stage: 'first' }, { notComparable: true }), 'notComparable', false],
  ['Schwankung unbekannt', run({ reliable: { verdict: null, reason: 'too_few' } }), 'unknown', false],
  ['anderes Gerät', run({ reliable: { verdict: null, reason: 'equipment' } }), 'conditions', false],
  ['andere Versuchszahl', run({ reliable: { verdict: null, reason: 'attempts' } }), 'conditions', false],
  ['zu klein zum Beurteilen', run(), 'noise', false],
  ['belegt besser', run({ reliable: { verdict: 'better', reason: null } }), 'better', false],
  ['belegt schlechter', run({ reliable: { verdict: 'worse', reason: null } }), 'worse', false],
  ['bestätigt besser', run({ confirmation: 'confirmed', reliable: { verdict: 'better', reason: null } }), 'confirmedBetter', true],
  ['bestätigt schlechter', run({ confirmation: 'confirmed', reliable: { verdict: 'worse', reason: null } }), 'confirmedWorse', false],
  ['bestätigt die davor', run({ previousConfirmation: 'confirmed' }, { previousVerdict: 'better' }), 'confirmedBetter', true],
  ['Bestätigung nie gegen das eigene Urteil', run({ previousConfirmation: 'confirmed', reliable: { verdict: 'worse', reason: null } }, { previousVerdict: 'better' }), 'worse', false],
  ['Bestwert', run({ best: isBest }), 'best', false],
  ['andere Versuchszahl geht vor Bestwert', run({ best: isBest, reliable: { verdict: null, reason: 'attempts' } }), 'conditions', false],
  ['Bestwert und belegt besser', run({ best: isBest, reliable: { verdict: 'better', reason: null } }), 'bestBetter', true],
  ['Bestwert eingestellt', run({ best: { ...isBest, before: 52 } }), 'bestTie', false],
  ['Ziel erreicht', run({ best: isBest }, { goalReached: true }), 'goal', true],
  ['Ziel nur knapp, innerhalb der Schwankung', run({}, { goalReached: true, goalClose: true }), 'goalClose', false],
  ['zwei schwächere Messungen gehen vor dem Ziel', run({ confirmation: 'confirmed', reliable: { verdict: 'worse', reason: null } }, { goalReached: true }), 'confirmedWorse', false],
]

for (const [name, got, key, celebrate] of CASES) {
  test(`Kernsatz: ${name}`, () => expect(got).toEqual({ key, celebrate }))
}

const series = (slug: string, values: number[]): StoredResult[] =>
  values.map((score, i) => ({
    id: `${slug}-${i}`, testSlug: slug, performedAt: new Date(Date.UTC(2026, i, 5, 10)).toISOString(), score,
    values: {}, metrics: {}, attempts: [], attemptSelection: null, context: {}, protocol: null, notes: '', photo: null,
  }) as unknown as StoredResult)

const sentence = (slug: string, values: number[], at = values.length - 1) => {
  const results = series(slug, values)
  const assessment = assessPerformance(results, results[at])
  return coreStatement({ assessment, goalReached: false, previousVerdict: previousVerdictOf(results, results[at], assessment, { sex: null, birthDate: null, disciplineIds: [] }), notComparable: false }).key
}

test('Kernsatz: bei «weniger ist besser» ist eine kürzere Sprintzeit besser', () => {
  expect(sentence('sprint_30m', [4.5, 4.52, 4.5, 4.52, 4.1])).toBe('bestBetter')
  expect(sentence('sprint_30m', [4.5, 4.52, 4.5, 4.52, 4.9])).toBe('worse')
})

test('Kernsatz: die zweite Messung behauptet kein Urteil', () => {
  expect(sentence('countermovement_jump', [40, 39])).toBe('unknown')
})

test('Stellung: wirklich erste, erste unter diesen Bedingungen, nie vergleichbar', () => {
  const sprint = series('sprint_10m', [1.85, 1.8, 1.7]).map((r, i) => ({ ...r, protocol: { method: i < 2 ? 'hand' : 'timing_gates' } }) as StoredResult)
  expect(standingOf(sprint, sprint[0])).toBe('first')
  expect(standingOf(sprint, sprint[1])).toBeNull()
  expect(standingOf(sprint, sprint[2])).toBe('firstConditions')
  const fv = series('fv_profile_jump', [29, 30])
  expect(standingOf(fv, fv[1])).toBe('notComparable')
})
