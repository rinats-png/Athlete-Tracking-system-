import { useTranslation } from 'react-i18next'
import { formatClock } from '@/domain/workoutClock'
import { useLocale } from '@/features/shared/useLocale'
import { formatNumber } from '@/lib/format'
import { IntervalResults } from './IntervalResults'
import type { RoutineResult } from '@/lib/store/routineTemplateSchema'

export function TimedBlockResults({ blocks }: { blocks: RoutineResult['timedBlocks'] }) {
  const { t } = useTranslation()
  const locale = useLocale()
  return (
    <ul className="divide-y divide-line px-4 pb-3 text-sm">
      {blocks.map((block, index) => (
        <li key={index} className="py-2">
          <div className="flex flex-wrap justify-between gap-2">
            <span className="font-semibold">{block.title}</span>
            <span className="readout text-ink-secondary">{[
              formatClock(block.seconds),
              block.timeCapReached && block.outcome !== 'capped' ? t('atmosphereWorkout.capReached') : null,
              block.outcome ? t(`atmosphereWorkout.outcome.${block.outcome}`) : null,
              block.distanceM != null ? `${formatNumber(block.distanceM, locale, 0)} m` : null,
              block.rounds != null ? `${block.rounds} ${t('workout.summary.rounds')}` : null,
              block.reps != null ? `${block.reps} ${t('workout.summary.reps')}` : null,
            ].filter(Boolean).join(' · ')}</span>
          </div>
          {block.intervals && <IntervalResults intervals={block.intervals} />}
        </li>
      ))}
    </ul>
  )
}
