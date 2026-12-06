import { useTranslation } from 'react-i18next'
import type { IntervalResult } from '@/domain/timedBlockResult'

export function IntervalResults({ intervals }: { intervals: IntervalResult[] }) {
  const { t } = useTranslation()
  if (!intervals.length) return null
  return (
    <details className="mt-2 text-sm" data-testid="interval-results">
      <summary className="min-h-11 cursor-pointer py-2 text-accent-text">{t('atmosphereWorkout.intervalTasks')}</summary>
      <ol className="divide-y divide-line">
        {intervals.map((interval) => (
          <li key={interval.round} className="flex flex-wrap justify-between gap-2 py-2" data-status={interval.status}>
            <span className="min-w-0 break-words">{interval.round}. {interval.task}</span>
            <span className="text-ink-secondary">{t(`atmosphereWorkout.intervalStatus.${interval.status}`)}</span>
          </li>
        ))}
      </ol>
    </details>
  )
}
