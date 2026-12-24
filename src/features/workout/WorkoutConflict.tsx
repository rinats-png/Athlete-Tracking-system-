import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { personAbsent, type ActiveWorkout } from '@/domain/activeWorkout'
import { reportedFinish, setsOf } from '@/domain/forgottenWorkout'
import { useAppData } from '@/lib/store/AppDataProvider'
import { useOtherAthlete } from './useOtherAthlete'
import { SaveUnitButton } from './SaveUnitButton'

/**
 * Es läuft schon eine andere Einheit: dort weitermachen, ihre Sätze sichern und
 * sie beenden, oder verwerfen und hier starten. `onSaved`: nach dem Sichern hier
 * gleich beginnen. Ruht unter `other` eine zweite Einheit, gibt es das Sichern
 * nicht: es nähme den Lauf oder die Uhr darüber ungespeichert mit.
 */
export function WorkoutConflict({ other, onReplace, onSaved }: { other: ActiveWorkout; onReplace: () => void; onSaved?: () => void }) {
  const { t } = useTranslation()
  const owner = useOtherAthlete(other)
  const { athletes } = useAppData()
  return (
    <div role="alert" data-testid="workout-conflict" className="mb-4 rounded-2xl border border-warning/60 bg-surface px-4 py-3">
      <p className="text-[14px] font-semibold">{t('workout.conflict.title', { title: owner.title })}</p>
      <p className="mt-1 text-[13px] text-ink-secondary">{t('workout.conflict.body')}</p>
      {personAbsent(other, athletes) && <p data-testid="workout-conflict-absent" className="mt-1 text-[13px] text-accent-text">{t('workout.conflict.absent')}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Link to={other.path} onClick={owner.open} className="k-action inline-flex min-h-11 items-center px-4 text-[13px] font-semibold">{t('workout.conflict.continue')}</Link>
        {!other.parent && (setsOf(other.data).length > 0 || (other.kind === 'plan' && reportedFinish(other.data) != null)) && <SaveUnitButton unit={other} onSaved={onSaved} />}
        <button type="button" onClick={onReplace} data-testid="workout-conflict-replace" className="min-h-11 rounded-pill border border-line px-4 text-[13px]">{t('workout.conflict.replace')}</button>
      </div>
    </div>
  )
}
