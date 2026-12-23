import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { ActiveWorkout } from '@/domain/activeWorkout'
import { useAppData } from '@/lib/store/AppDataProvider'
import { saveForgotten } from './saveForgotten'

/**
 * Die laufende Einheit sichern und beenden, ohne sie öffnen zu müssen: derselbe
 * Weg wie bei der vergessenen Einheit (`saveForgotten.ts`). Nötig, wo nur noch
 * «Verwerfen» bliebe, etwa bei einem Plan, den dieser Bau nicht öffnet.
 */
export function SaveUnitButton({ unit, onSaved }: { unit: ActiveWorkout; onSaved?: () => void }) {
  const { t } = useTranslation()
  const { saveWorkout } = useAppData()
  const busy = useRef(false)
  const save = () => {
    if (busy.current) return
    busy.current = true
    void saveForgotten(unit, saveWorkout, { manual: true })
      .then(onSaved)
      .finally(() => {
        busy.current = false
      })
  }
  return (
    <button type="button" data-testid="unit-save" onClick={save} className="k-action inline-flex min-h-11 items-center px-4 text-[13px] font-semibold">
      {t('workout.unitSave.button')}
    </button>
  )
}
