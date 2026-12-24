import { useCallback, useMemo } from 'react'
import { trackEvent } from '@/lib/analytics'
import { useAppData } from '@/lib/store/AppDataProvider'
import { useBilling } from '@/features/billing/BillingProvider'
import { applyInsightAction, ruleById, runInsights, type Insight, type InsightAction } from '@/domain/insightEngine'
import { localDay } from '@/domain/diary'
import { radarProfile } from '@/lib/scoring'
import type { PlanFeature } from '@/data/pricing'
import { ratingContextOf } from '@/domain/referenceSelection'
import '@/features/insights/registerRules'

/**
 * Die Hinweise des aktiven Athleten — gerechnet aus dem Bestand, abgeglichen
 * mit dem, was der Mensch schon damit getan hat.
 *
 * Die Rechnung liegt vollständig in domain/insightEngine.ts; dieser Hook
 * sammelt nur die Eingaben ein und schreibt Handlungen zurück in den Store.
 */
export function useInsightRun() {
  const { coachMaxAge, data, diary, activities, workouts, decisions, observations, meals, nutrition, insightState, updateInsightState } = useAppData()
  const billing = useBilling()
  const today = localDay()

  const axes = useMemo(
    () => radarProfile(data.results, 'population', new Date(), data.profile.disciplineId, ratingContextOf(data.profile)),
    [data.results, data.profile],
  )

  const run = useMemo(
    () =>
      runInsights(
        {
          today,
          axes,
          results: data.results,
          assessments: data.assessments,
          profile: data.profile,
          maxAge: coachMaxAge,
          ratingContext: ratingContextOf(data.profile),
          diary,
          activities,
          workouts,
          decisions,
          observations,
          meals,
          nutrition,
          can: (feature) => billing.can(feature as PlanFeature),
        },
        insightState,
      ),
    [coachMaxAge, today, axes, data.results, data.assessments, data.profile, diary, activities, workouts, decisions, observations, meals, nutrition, billing, insightState],
  )

  const act = useCallback(
    (insight: Insight, action: InsightAction) => {
      const cooldown = ruleById(insight.ruleId)?.cooldownDays ?? 7
      updateInsightState((state) => applyInsightAction(state, insight, action, cooldown))
      // Welche Regeln Menschen für nützlich halten — nur Regel und Handlung, kein Inhalt.
      if (action !== 'seen') trackEvent('insight_action', { rule: insight.ruleId, action })
    },
    [updateInsightState],
  )

  return { run, act }
}
