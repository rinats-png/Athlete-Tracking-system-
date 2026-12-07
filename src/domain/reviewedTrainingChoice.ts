import { getTest } from '@/data/testCatalog'
import { disciplineById } from '@/data/sportProfiles'
import { hasGear, planFit, planReviewed } from '@/domain/library'
import type { LibraryExercise, MethodRule, PlanHead } from '@/domain/libraryTypes'

/** A proposed authored catalog binding. Review of a method alone does not approve any binding. */
export interface TrainingChoiceBinding {
  id: string
  disciplineId: string
  goalTestSlug: string
  ruleId: string
  status: 'draft' | 'reviewed'
  choice: { kind: 'exercise' | 'routine'; id: string } | { kind: 'substitute'; id: string; replaces: string }
}

export type ChoiceExclusion = 'unreviewed_binding' | 'wrong_scope' | 'unreviewed_rule' | 'unsupported_dose'
  | 'unknown_catalog_entry' | 'unsuitable_routine' | 'requires_coach' | 'unavailable_equipment' | 'unsuitable_alternative'

interface ChoiceContext {
  disciplineId: string
  goalTestSlug: string
  gear: readonly string[] | null
  /** Routines already checked for the athlete's timing, calendar and equipment by coachRecommendation. */
  feasibleRoutines: ReadonlySet<string>
}

interface Sources {
  rules: MethodRule[]
  exercises: LibraryExercise[]
  plans: PlanHead[]
}

const complexity = { LOW: 0, MODERATE: 1, HIGH: 2 } as const

/** Never supplies a dosage. It exposes the reviewed rule and unchanged numeric limits. */
export function reviewTrainingChoice(binding: TrainingChoiceBinding, context: ChoiceContext, sources: Sources) {
  const reject = (reason: ChoiceExclusion) => ({ accepted: false, choiceId: binding.id, reason } as const)
  if (binding.status !== 'reviewed') return reject('unreviewed_binding')
  const discipline = disciplineById(context.disciplineId)
  if (!discipline || binding.disciplineId !== discipline.id || binding.goalTestSlug !== context.goalTestSlug
    || !getTest(binding.goalTestSlug) || !discipline.tests.some(({ slug }) => slug === binding.goalTestSlug)) return reject('wrong_scope')

  const rule = sources.rules.find(({ rule_id }) => rule_id === binding.ruleId)
  const evidence = rule?.evidence_refs?.filter((item) => item.fulltext_checked && item.doi.trim())
  if (!rule || rule.review_status !== 'REVIEWED' || !rule.source.trim() || !evidence?.length) return reject('unreviewed_rule')
  if (rule.autonomy_ceiling !== 'AUTO_WITH_RULES') return reject('requires_coach')
  const limits = Object.fromEntries(Object.entries(rule.dose_bounds).flatMap(([field, value]) => {
    if (!Array.isArray(value) || value.length !== 2 || !value.every(Number.isFinite) || value[0] > value[1]) return []
    return [[field, value]]
  }))
  if (Object.keys(limits).length === 0) return reject('unsupported_dose')

  const { choice } = binding
  const available = ['eq_bodyweight', ...(context.gear ?? [])]
  if (choice.kind === 'routine') {
    const plan = sources.plans.find(({ plan_id }) => plan_id === choice.id)
    if (!plan) return reject('unknown_catalog_entry')
    if (plan.coach_gate !== 'SELF_GUIDED_WITH_CUES' || plan.autonomy !== 'AUTO_WITH_RULES') return reject('requires_coach')
    const fit = planFit(plan.goal, discipline)
    if (!context.feasibleRoutines.has(plan.plan_id) || !plan.method_rule_ids.includes(rule.rule_id)
      || !planReviewed(plan, sources.rules) || fit == null || fit === 'other') return reject('unsuitable_routine')
    if (plan.equipment_required.some((id) => !available.includes(id))) return reject('unavailable_equipment')
  } else {
    const exercise = sources.exercises.find(({ id }) => id === choice.id)
    if (!exercise) return reject('unknown_catalog_entry')
    if (exercise.coachGate !== 'SELF_GUIDED_WITH_CUES') return reject('requires_coach')
    if (!hasGear(exercise, available)) return reject('unavailable_equipment')
    if (choice.kind === 'substitute') {
      const original = sources.exercises.find(({ id }) => id === choice.replaces)
      if (!original) return reject('unknown_catalog_entry')
      if (original.id === exercise.id || !exercise.patterns.some((pattern) => original.patterns.includes(pattern))
        || complexity[exercise.complexity] > complexity[original.complexity]
        || exercise.caution.some((item) => !original.caution.includes(item))) return reject('unsuitable_alternative')
    }
  }
  return {
    accepted: true,
    choiceId: binding.id,
    choice,
    ruleId: rule.rule_id,
    source: rule.source,
    evidence,
    specificity: rule.evidence_default,
    limits,
  } as const
}
