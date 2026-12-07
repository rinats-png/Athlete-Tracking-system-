import { useTranslation } from 'react-i18next'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { formatNumber } from '@/lib/format'
import { routineBlockSeconds, type RoutineBlockDraft, type RoutineVersion } from '@/domain/freeRoutine'
import { formatClock } from '@/domain/workoutClock'
import type { RoutineResult } from '@/lib/store/routineTemplateSchema'
import { CorrectSessionRpe } from '@/features/workout/CorrectSessionRpe'
import { TimedBlockResults } from '@/features/workout/TimedBlockResults'
import { routineBlockTitle } from './planText'

export function RoutinePlanActual({ planned, timedBlocks, strengthBlocks }: Pick<RoutineResult, 'timedBlocks' | 'strengthBlocks'> & { planned: RoutineBlockDraft[] }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const distance = (metres: number) => `${formatNumber(metres, locale, 0)} m`
  const sets = (count: number) => t('atmosphereWorkout.routineSets', { count })
  return <ol className="divide-y divide-line px-4 pb-3 text-sm" data-testid="routine-plan-actual">
    {planned.map((block, index) => {
      const targetS = routineBlockSeconds(block)
      const timed = timedBlocks.find((entry) => entry.blockIndex === index)
      const strength = strengthBlocks?.find((entry) => entry.blockIndex === index)
      const target = block.kind === 'strength' ? sets(block.picks.reduce((total, pick) => total + pick.sets, 0))
        : [targetS == null ? null : formatClock(targetS), block.kind === 'run' && block.targetM != null ? distance(block.targetM) : null].filter(Boolean).join(' · ')
      const actual = block.kind === 'strength' ? strength && sets(strength.completedSets)
        : timed && [formatClock(timed.seconds), timed.distanceM == null ? null : distance(timed.distanceM)].filter(Boolean).join(' · ')
      return <li key={index} data-testid={`routine-actual-${index}`} className="py-2">
        <p className="font-semibold">{index + 1}. {routineBlockTitle(block, t)}</p>
        <dl className="mt-1 grid grid-cols-2 gap-3 text-ink-secondary">
          <div><dt>{t('atmosphereWorkout.routineTarget')}</dt><dd className="readout">{target || '–'}</dd></div>
          <div><dt>{t('atmosphereWorkout.routineActual')}</dt><dd className="readout">{actual || '–'}</dd></div>
        </dl>
      </li>
    })}
  </ol>
}

export function RoutineResultCard({ entry, version }: { entry: RoutineResult; version?: RoutineVersion }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { diary } = useAppData()
  const diarySession = diary.find((day) => day.day === entry.day)?.sessions.find((session) => session.id === entry.diarySessionId)
  const rpe = diarySession ? diarySession.rpe : entry.rpe
  return <details data-testid="routine-result">
    <summary className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-2 text-sm">
      <span className="font-semibold">{entry.title}</span>
      <span className="readout text-ink-secondary">
        {version && `${t('atmosphereWorkout.routineVersion', { version: version.ordinal })} · `}
        {new Date(`${entry.day}T12:00:00`).toLocaleDateString(locale)} · {entry.durationMin} min
      </span>
    </summary>
    <div className="mb-2 flex flex-wrap items-center gap-2 px-4 text-sm">
      <span className="text-ink-secondary" data-testid="routine-result-rpe">{t('player.rpe')} {rpe == null ? '–' : `${rpe}/10`}</span>
      {diarySession && <CorrectSessionRpe sessionId={entry.diarySessionId} rpe={rpe} />}
    </div>
    {version && <RoutinePlanActual planned={version.blocks} timedBlocks={entry.timedBlocks} strengthBlocks={entry.strengthBlocks} />}
    {entry.timedBlocks.length > 0 && <TimedBlockResults blocks={entry.timedBlocks} />}
  </details>
}
