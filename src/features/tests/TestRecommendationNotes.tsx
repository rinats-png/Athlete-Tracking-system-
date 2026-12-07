import { useTranslation } from 'react-i18next'
import type { TestDefinition } from '@/data/testCatalog'
import { fixedTestDuration, type NextTestSuggestion, type TestConstraint, type TestRecommendationContext } from '@/domain/nextTest'
import { useLocale } from '@/features/shared/useLocale'
import { pick } from '@/i18n/pick'
import { formatDuration } from '@/lib/format'
import type { GoalKey } from '@/lib/store/schema'

export function TestRecommendationNotes({
  test,
  suggestion,
  context,
  goalKey,
}: {
  test: TestDefinition
  suggestion: NextTestSuggestion
  context?: TestRecommendationContext | null
  goalKey: GoalKey | null
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const seconds = fixedTestDuration(test)

  return (
    <div className="space-y-2 text-sm leading-relaxed text-ink-secondary">
      <p>{suggestion.reasons.map((reason) => t(`overview.reasons.${reason}`)).join(' ')}</p>
      <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[auto_1fr]">
        <dt className="font-medium text-ink">{t('profile.goalTitle')}</dt>
        <dd>{goalKey ? t(`onboarding.goal.options.${goalKey}`) : t('profile.goalNone')}</dd>
        <dt className="font-medium text-ink">{t('atmosphere.context.minutes')}</dt>
        <dd>
          {context?.minutes != null
            ? new Intl.NumberFormat(locale, { style: 'unit', unit: 'minute', unitDisplay: 'short' }).format(context.minutes)
            : t('atmosphere.context.unspecified')}
          <span className="block">
            {seconds != null
              ? t('atmosphere.context.testDuration', { time: formatDuration(seconds) })
              : t('atmosphere.context.testDurationUnknown')}
          </span>
        </dd>
        <dt className="font-medium text-ink">{t('testInfo.equipment')}</dt>
        <dd>
          {pick(test.equipment, locale)}
          {test.equipmentIds.length > 0 && context?.testGear == null && (
            <span className="block">{t('atmosphere.context.testGearUnknown')}</span>
          )}
        </dd>
      </dl>
    </div>
  )
}

export function TestRecommendationEmpty({ constraints }: { constraints: TestConstraint[] }) {
  const { t } = useTranslation()
  return (
    <div className="space-y-1 text-sm leading-relaxed text-ink-secondary">
      <p>{t(constraints.length > 0 ? 'atmosphere.context.testBlocked' : 'atmosphere.context.noTest')}</p>
      {constraints.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-5">
          {constraints.map((constraint) => (
            <li key={constraint}>{t(`atmosphere.context.testBlockedBy.${constraint}`)}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
