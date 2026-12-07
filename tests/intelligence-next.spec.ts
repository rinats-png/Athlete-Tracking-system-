import { expect, test } from '@playwright/test'
import { draftGoal, GOAL_DRAFT_VERSION, goalScope, validateGoalDraft } from '../src/domain/goalDraft'
import { goalSignals } from '../src/domain/intelligence'
import { recommendFieldTests, type NextTestSuggestion } from '../src/domain/nextTest'
import { reviewTrainingChoice, type TrainingChoiceBinding } from '../src/domain/reviewedTrainingChoice'
import { addOwnSession, createOwnBlock, mondayOf } from '../src/domain/trainingBlock'
import type { LibraryExercise, MethodRule } from '../src/domain/libraryTypes'
import { emptyData, parseStoredData } from '../src/lib/store/schema'
import { EMPTY_TRAINING_CONTEXT, trainingContextSchema } from '../src/lib/store/trainingContextSchema'
import { openGuest } from './helpers'

const profile = {
  ...emptyData().athletes[0].profile,
  disciplineId: 'run_5k_discipline',
  additionalDisciplineIds: ['judo'],
}
const focus = [
  { testSlug: 'pull_up_max_reps', intent: 'maintain' as const },
  { testSlug: 'run_5k', intent: 'improve' as const },
]
const labels = { improve: ['verbessern'], maintain: ['erhalten'] }
const candidates = [
  { testSlug: 'run_5k', labels: ['5 km', '5 km Lauf'] },
  { testSlug: 'pull_up_max_reps', labels: ['Klimmzüge', 'Pull-ups'] },
]

test('Zielentwürfe verwenden bekannte IDs und lassen fehlende oder doppeldeutige Angaben offen', () => {
  const allowed = goalScope(profile, [])
  expect(allowed).toEqual(expect.arrayContaining(['pull_up_max_reps', 'run_5k']))
  const draft = draftGoal('Die KLIMMZÜGE möchte ich erhalten.', candidates, labels)
  expect(validateGoalDraft(draft, allowed)).toEqual({ version: GOAL_DRAFT_VERSION, ...focus[0] })
  expect(draftGoal('5-km-Lauf verbessern, Klimmzüge erhalten.', candidates, labels)).toEqual({
    version: GOAL_DRAFT_VERSION, testSlug: null, intent: null,
  })
  expect(draftGoal('10 km verbessern', candidates, labels)).toMatchObject({ testSlug: null, intent: 'improve' })
  expect(validateGoalDraft({ ...draft, potency: 5 }, allowed)).toBeNull()
  expect(validateGoalDraft({ ...draft, version: 'kydon-goal-draft/2' }, allowed)).toBeNull()
  expect(validateGoalDraft({ ...draft, testSlug: 'run_10k' }, allowed)).toBeNull()
  expect(validateGoalDraft({ ...draft, testSlug: 'new_exercise' }, ['new_exercise'])).toBeNull()
})

test('Trainingsziele ordnen bestehende Zielsignale, ältere Profile und numerische Ziele bleiben erhalten', () => {
  const data = emptyData()
  const profileWithTarget = { ...profile, testGoals: { cooper_12min: 2300 } }
  data.athletes[0].profile = profileWithTarget
  data.athletes[0].trainingContext = { ...EMPTY_TRAINING_CONTEXT, days: [1, 5], minutes: 45 }
  const migrated = parseStoredData({ ...data, version: 49 })
  expect(migrated.data?.athletes[0].trainingContext).toMatchObject({ days: [1, 5], minutes: 45 })
  expect(goalSignals(profileWithTarget, [], { goalFocus: focus }).signals.map(
    ({ slug, intent, state, target }) => [slug, intent, state, target],
  )).toEqual([
    ['pull_up_max_reps', 'maintain', 'unmeasured', null],
    ['run_5k', 'improve', 'unmeasured', null],
    ['cooper_12min', null, 'unmeasured', 2300],
  ])
  expect(trainingContextSchema.safeParse({ ...EMPTY_TRAINING_CONTEXT, goalFocus: [focus[0], focus[0]] }).success).toBe(false)
  expect(trainingContextSchema.safeParse({ ...EMPTY_TRAINING_CONTEXT, dayMinutes: [{ day: 2, minutes: 0 }] }).success).toBe(false)
})

test('priorisierte Tests bleiben hinter den bestehenden Zeit- und Ausstattungsschranken', () => {
  const suggestion = (slug: string): NextTestSuggestion => ({
    slug, score: 1, reasons: ['never_measured'], lastPerformedAt: null, daysSince: null, weakAxisId: null,
  })
  const options = [suggestion('run_5k'), suggestion('cooper_12min')]
  const context = { testGear: null, minutes: null, goalFocus: [{ testSlug: 'cooper_12min' }] }
  expect(recommendFieldTests(options, context).options.map(({ slug }) => slug)).toEqual(['cooper_12min', 'run_5k'])
  expect(recommendFieldTests(options, { ...context, minutes: 10 }).options.map(({ slug }) => slug)).toEqual(['run_5k'])
  expect(recommendFieldTests(options, { ...context, testGear: [] }).options).toEqual([])
})

test('ein Übungsersatz braucht passende Freigabe, Ausstattung und gleiches Bewegungsmuster', () => {
  const exercise: LibraryExercise = {
    id: 'fixture-exercise', name: 'Synthetische Übung', category: '', section: '', patterns: ['pull'],
    equipment: ['eq_bodyweight'], complexity: 'LOW', coachGate: 'SELF_GUIDED_WITH_CUES', loadTypes: [],
    parameters: [], caution: [], regressions: [], progressions: [], transferDefault: 'GENERAL',
  }
  const rule: MethodRule = {
    rule_id: 'fixture-rule', name: 'Synthetische Regel', method_id: 'fixture-method', type: 'fixture',
    autonomy_ceiling: 'AUTO_WITH_RULES', dose_bounds: { sets: [1, 3], text: 'blieb offen' },
    frequency_per_week: [1, 3], duration_weeks: [1, 3], quality_cutoff: '', evidence_default: 'DIRECT',
    source: 'Synthetische Prüfquelle', review_status: 'REVIEWED', notes: '',
    evidence_refs: [{ doi: 'fixture', cite: 'Synthetischer Quellenbeleg', fulltext_checked: true }],
  }
  const binding: TrainingChoiceBinding = {
    id: 'fixture-binding', disciplineId: 'judo', goalTestSlug: 'pull_up_max_reps',
    ruleId: rule.rule_id, status: 'reviewed', choice: { kind: 'substitute', id: exercise.id, replaces: 'fixture-original' },
  }
  const context = { disciplineId: 'judo', goalTestSlug: 'pull_up_max_reps', gear: [], feasibleRoutines: new Set<string>() }
  const original = { ...exercise, id: 'fixture-original' }
  const sources = { rules: [rule], exercises: [exercise, original], plans: [] }
  expect(reviewTrainingChoice(binding, context, sources)).toMatchObject({ accepted: true, ruleId: rule.rule_id, limits: { sets: [1, 3] } })
  expect(reviewTrainingChoice({ ...binding, status: 'draft' }, context, sources)).toMatchObject({ reason: 'unreviewed_binding' })
  expect(reviewTrainingChoice(binding, { ...context, disciplineId: 'hyrox' }, sources)).toMatchObject({ reason: 'wrong_scope' })
  expect(reviewTrainingChoice(binding, context, { ...sources, rules: [{ ...rule, evidence_refs: [] }] })).toMatchObject({ reason: 'unreviewed_rule' })
  expect(reviewTrainingChoice(binding, context, { ...sources, exercises: [{ ...exercise, equipment: ['eq_barbell'] }, original] })).toMatchObject({ reason: 'unavailable_equipment' })
  expect(reviewTrainingChoice(binding, context, { ...sources, exercises: [{ ...exercise, coachGate: 'COACH_REQUIRED' }, original] })).toMatchObject({ reason: 'requires_coach' })
  expect(reviewTrainingChoice(binding, context, { ...sources, exercises: [{ ...exercise, patterns: ['push'] }, original] })).toMatchObject({ reason: 'unsuitable_alternative' })
})

test('Zielvorschau verlangt Bestätigung, speichert offline und zeigt Prioritäten nach Neustart', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    data.athletes[0].profile.disciplineId = 'run_5k_discipline'
    data.athletes[0].profile.additionalDisciplineIds = ['judo']
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  })
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const goals = page.getByTestId('goal-focus')
  const entry = goals.getByRole('textbox')
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].trainingContext?.goalFocus)
  const modelCalls: string[] = []
  const remotePayloads: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/functions/v1/phrase')) modelCalls.push(request.url())
    if (request.url().includes('.supabase.co/')) remotePayloads.push(request.postData() ?? '')
  })
  await expect(entry).toBeVisible()
  await page.context().setOffline(true)
  await entry.fill('Klimmzüge erhalten')
  await goals.getByRole('button', { name: 'Angaben erkennen' }).click()
  await expect(goals.getByTestId('goal-focus-test')).toHaveValue('pull_up_max_reps')
  await expect(goals.getByTestId('goal-focus-intent')).toHaveValue('maintain')
  expect(await stored()).toBeUndefined()
  await goals.getByTestId('goal-focus-save').click()
  await expect(goals.getByTestId('goal-focus-pull_up_max_reps')).toBeVisible()
  await entry.fill('5 km verbessern')
  await goals.getByRole('button', { name: 'Angaben erkennen' }).click()
  await expect(goals.getByTestId('goal-focus-test')).toHaveValue('run_5k')
  await goals.getByTestId('goal-focus-save').click()
  expect(await stored()).toEqual(focus)
  await goals.getByTestId('goal-focus-run_5k').getByRole('button', { name: /höher priorisieren/ }).click()
  expect(await stored()).toEqual([...focus].reverse())
  expect(modelCalls).toEqual([])
  expect(remotePayloads.join('')).not.toMatch(/goalFocus|Klimmzüge erhalten/)
  await page.context().setOffline(false)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(goals.getByRole('listitem').first()).toHaveAttribute('data-testid', 'goal-focus-run_5k')
  expect(await page.evaluate(() => localStorage.getItem('kydon.data.v1'))).not.toContain('Klimmzüge erhalten')
  await page.goto('/performance')
  await expect(page.getByTestId('goal-signals').getByRole('listitem').first()).toHaveAttribute('data-testid', 'goal-signal-run_5k')
})

test('Tagesbudgets sind nur an freien Tagen bearbeitbar und bleiben beim erneuten Öffnen erhalten', async ({ page }) => {
  await openGuest(page)
  await page.evaluate((context) => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    data.athletes[0].trainingContext = { ...context, days: [1, 3, 5], fixedDays: [3], minutes: 45 }
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  }, EMPTY_TRAINING_CONTEXT)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByText('Zeit je Wochentag', { exact: true }).click()
  const slots = page.getByTestId('daily-training-slots')
  await expect(slots.getByRole('spinbutton')).toHaveCount(2)
  await expect(slots.getByRole('spinbutton', { name: 'Mittwoch' })).toHaveCount(0)
  await slots.getByRole('spinbutton', { name: 'Montag' }).fill('30')
  await slots.getByRole('spinbutton', { name: 'Freitag' }).fill('65')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByText('Zeit je Wochentag', { exact: true }).click()
  await expect(slots.getByRole('spinbutton', { name: 'Montag' })).toHaveValue('30')
  await expect(slots.getByRole('spinbutton', { name: 'Freitag' })).toHaveValue('65')
})

test('Coach-Karte nach der Planeinheit zeigt Dauer und Rückmeldung ohne den Plan zu verändern', async ({ page }) => {
  await openGuest(page)
  const day = new Date().toISOString().slice(0, 10)
  const now = `${day}T08:00:00.000Z`
  const block = createOwnBlock({
    id: 'block', name: 'Testplan', family: null, disciplineId: null, phase: 'BUILD', weeks: 8,
    startDay: mondayOf(day), now,
  })
  const result = addOwnSession(block, {
    id: 'session', day: new Date(now).getUTCDay() || 7, intent: 'ENDURANCE', title: 'Ausdauer',
    note: '', minutes: 40, weekFrom: 1, weekTo: 1, highIntensity: false,
  }, now)
  if (!result.ok) throw new Error(result.error)
  await page.evaluate(({ block, day }) => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    data.athletes[0].trainingBlocks = [{ ...block, completions: [{
      sessionId: 'session', day, durationMin: 37, rpe: 4, feedback: 3,
    }] }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  }, { block: result.block, day })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  const card = page.getByTestId('session-coach')
  await expect(card).toContainText('Ausdauer')
  await expect(card).toContainText('40 min')
  await expect(card).toContainText('37 min')
  await expect(card).toContainText('3 von 5')
  await expect(card.getByRole('link')).toHaveAttribute('href', '/training')
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].trainingBlocks[0].planVersion)).toBe(1)
})
