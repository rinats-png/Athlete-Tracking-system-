import { z } from 'zod'
import { getTest } from '@/data/testCatalog'
import { disciplineById } from '@/data/sportProfiles'
import { goalFocusEntrySchema, type GoalFocusEntry } from '@/domain/goalFocusModel'
import type { ValidatedProfile } from '@/lib/store/schema'

export const GOAL_DRAFT_VERSION = 'kydon-goal-draft/1'
export const MAX_GOAL_TEXT = 300

const draftSchema = z.strictObject({
  version: z.literal(GOAL_DRAFT_VERSION),
  testSlug: goalFocusEntrySchema.shape.testSlug.nullable(),
  intent: goalFocusEntrySchema.shape.intent.nullable(),
})

export type GoalDraft = z.infer<typeof draftSchema>
type GoalScope = Pick<ValidatedProfile, 'disciplineId' | 'additionalDisciplineIds' | 'testGoals'>
type DraftCandidate = { testSlug: string; labels: readonly string[] }
type IntentLabels = Record<GoalFocusEntry['intent'], readonly string[]>

export function goalScope(profile: GoalScope, existing: readonly GoalFocusEntry[]): string[] {
  const sports = [profile.disciplineId, ...profile.additionalDisciplineIds]
  const bySport = sports.flatMap((id) => disciplineById(id)?.tests ?? [])
  return [...new Set([
    ...bySport.filter(({ role }) => role === 'core').map(({ slug }) => slug),
    ...bySport.map(({ slug }) => slug),
    ...Object.keys(profile.testGoals),
    ...existing.map(({ testSlug }) => testSlug),
  ])].filter((slug) => getTest(slug) != null)
}

const normalize = (value: string) => value.toLowerCase().normalize('NFD')
  .replace(/\p{Mark}+/gu, '').replace(/ß/g, 'ss').replace(/[^\p{Letter}\p{Number}]+/gu, ' ').trim()

/** Recognize explicit catalog labels locally. Ambiguous or absent fields stay open. */
export function draftGoal(
  input: string,
  candidates: readonly DraftCandidate[],
  intentLabels: IntentLabels,
): GoalDraft {
  const normalized = input.length <= MAX_GOAL_TEXT ? normalize(input) : ''
  const contains = (label: string) => {
    const phrase = normalize(label)
    return phrase.length > 1 && ` ${normalized} `.includes(` ${phrase} `)
  }
  const tests = new Set(candidates.filter(({ labels }) => labels.some(contains)).map(({ testSlug }) => testSlug))
  const intents = (['improve', 'maintain'] as const).filter((intent) => intentLabels[intent].some(contains))
  return {
    version: GOAL_DRAFT_VERSION,
    testSlug: tests.size === 1 ? [...tests][0] : null,
    intent: intents.length === 1 ? intents[0] : null,
  }
}

/** Validate against the same athlete's allowed catalog IDs before showing or confirming a draft. */
export function validateGoalDraft(raw: unknown, allowedSlugs: readonly string[]): GoalDraft | null {
  const parsed = draftSchema.safeParse(raw)
  if (!parsed.success) return null
  const { testSlug } = parsed.data
  return testSlug == null || allowedSlugs.includes(testSlug) && getTest(testSlug)
    ? parsed.data
    : null
}
