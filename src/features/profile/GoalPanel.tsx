import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { getTest } from '@/data/testCatalog'
import { nextTests, recommendFieldTests } from '@/domain/nextTest'
import { useLocale } from '@/features/shared/useLocale'
import { TestRecommendationEmpty, TestRecommendationNotes } from '@/features/tests/TestRecommendationNotes'
import { pick } from '@/i18n/pick'
import { useAppData } from '@/lib/store/AppDataProvider'
import { GOAL_KEYS, type GoalKey } from '@/lib/store/schema'
import { cn } from '@/lib/utils'
import { GoalFocusEditor } from './GoalFocusEditor'

/** Ziel (Konzept §3, Schritt 5) — änderbar, abwählbar, ohne Folgen für Messwerte. */
export function GoalPanel() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, activeAthleteId, saveProfile, trainingContext } = useAppData()
  const goal = data.profile.goalKey
  const [edit, setEdit] = useState<{ athleteId: string; before: GoalKey | null; next: GoalKey | null } | null>(null)
  const draft = edit && edit.athleteId === activeAthleteId && edit.before === goal ? edit.next : goal
  const changed = draft !== goal
  const recommendation = changed
    ? recommendFieldTests(nextTests({ ...data.profile, goalKey: draft, results: data.results }), trainingContext)
    : null
  const suggestion = recommendation?.options[0]
  const suggestedTest = suggestion ? getTest(suggestion.slug) : null
  return (
    <Panel>
      <PanelHeader title={t('profile.goalTitle')} note={t('profile.goalHint')} />
      <ul className="grid gap-1.5 px-4 py-3 sm:grid-cols-2">
        {GOAL_KEYS.map((key) => {
          const active = draft === key
          return (
            <li key={key}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => setEdit({ athleteId: activeAthleteId, before: goal, next: active ? null : key })}
                className={cn(
                  'flex min-h-11 w-full items-center justify-between gap-2 border px-3 py-2 text-left text-[13px]',
                  active ? 'border-accent bg-accent-quiet' : 'border-line hover:bg-accent-quiet',
                )}
              >
                {t(`onboarding.goal.options.${key}`)}
                {active && <Check size={14} className="shrink-0 text-accent-text" aria-hidden />}
              </button>
            </li>
          )
        })}
      </ul>
      {!changed && !goal && <p className="border-t border-line px-4 py-2 text-[12px] text-ink-muted">{t('profile.goalNone')}</p>}
      {recommendation && (
        <div className="space-y-3 border-t border-line px-4 py-3" data-testid="goal-preview">
          <h3 className="text-sm font-semibold">{t('atmosphere.context.goalPreview')}</h3>
          {suggestedTest && suggestion ? (
            <div className="space-y-2" aria-live="polite">
              <p className="font-medium">{pick(suggestedTest.name, locale)}</p>
              <TestRecommendationNotes test={suggestedTest} suggestion={suggestion} context={trainingContext} goalKey={draft} />
            </div>
          ) : <TestRecommendationEmpty constraints={recommendation.constraints} />}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => { saveProfile({ goalKey: draft }); setEdit(null) }}>{t('actions.save')}</Button>
            <Button variant="ghost" size="sm" onClick={() => setEdit(null)}>{t('actions.cancel')}</Button>
          </div>
        </div>
      )}
      <GoalFocusEditor key={activeAthleteId} />
    </Panel>
  )
}
