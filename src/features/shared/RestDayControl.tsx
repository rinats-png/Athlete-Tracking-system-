import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Moon } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useAppData } from '@/lib/store/AppDataProvider'
import { busyDays, entryOn, localDay, trainingDayState } from '@/domain/diary'

/**
 * Was zum Training eines Tages dasteht, und der Ruhetag mit einem Tipp.
 *
 * Angeboten wird er nur, wo kein Training steht. Kommt Training dazu, bleibt die
 * Erklärung stehen, zählt aber nicht: das sagt die Zeile, und sie lässt sich
 * mit einem Tipp zurücknehmen. Nichts wird still geändert.
 */
export function RestDayControl({ day, className }: { day: string; className?: string }) {
  const { t } = useTranslation()
  const { diary, activities, workouts, saveDiaryEntry } = useAppData()
  const busy = useMemo(() => busyDays(activities, workouts), [activities, workouts])
  const state = trainingDayState(diary, day, localDay(), busy)
  const declared = entryOn(diary, day)?.restDay === true
  // Mit Einheit steht schon alles in der Liste; nur Training ohne Einheit braucht den Hinweis.
  const unlisted = state === 'trained' && !entryOn(diary, day)?.sessions.length
  if (state === 'trained' && !unlisted) return null
  return (
    <div className={className}>
      <p className="text-[13px] text-ink-secondary" data-testid="day-state">{t(`diary.restDay.state.${unlisted ? 'activity' : state}`)}</p>
      {(declared || state !== 'trained') && (
        <Button variant="outline" size="sm" className="mt-2 min-h-11" onClick={() => saveDiaryEntry(day, { restDay: !declared })}>
          <Moon size={14} aria-hidden />
          {declared ? t('diary.restDay.undo') : t('diary.restDay.label')}
        </Button>
      )}
    </div>
  )
}
