import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ActiveWorkout } from '@/domain/activeWorkout'
import { reportedFinish } from '@/domain/forgottenWorkout'
import { useAppData } from '@/lib/store/AppDataProvider'
import { bookUnit } from './bookUnit'
import { saveForgotten } from './saveForgotten'

/**
 * Die laufende Einheit sichern und beenden, ohne sie öffnen zu müssen: derselbe
 * Weg wie bei der vergessenen Einheit (`saveForgotten.ts`). Nötig, wo nur noch
 * «Verwerfen» bliebe, etwa bei einem Plan, den dieser Bau nicht öffnet.
 *
 * Sind Beschwerden oder eine Rückmeldung eingetragen, braucht es wie beim
 * Abschluss eine Anstrengung: fehlt sie, wird zuerst gefragt.
 */
export function SaveUnitButton({ unit, onSaved }: { unit: ActiveWorkout; onSaved?: () => void }) {
  const { t } = useTranslation()
  const app = useAppData()
  const busy = useRef(false)
  const [ask, setAsk] = useState(false)
  const report = unit.kind === 'plan' && reportedFinish(unit.data) != null
  const rated = typeof (unit.data as { finish?: { rpe?: unknown } } | null)?.finish?.rpe === 'number'
  const save = (rpe?: number) => {
    if (busy.current) return
    if (report && !rated && rpe == null) return setAsk(true)
    busy.current = true
    void saveForgotten(unit, app.saveWorkout, { manual: true, rpe, book: (u, entry) => bookUnit(app, u, entry, t('workout.unitSave.note')) })
      .then(onSaved)
      .finally(() => {
        busy.current = false
      })
  }
  return (
    <div className="space-y-2">
      {report && <p data-testid="unit-save-report" className="text-[13px] text-ink-secondary">{t('workout.unitSave.report')}</p>}
      {ask && (
        <div role="radiogroup" aria-label={t('player.rpe')}>
          <span className="label-tag">{t('player.rpe')}</span>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <button key={n} type="button" role="radio" aria-checked={false} data-testid={`unit-save-rpe-${n}`} onClick={() => save(n)} className="min-h-11 min-w-11 rounded-pill border border-line text-[14px]">
                {n}
              </button>
            ))}
          </div>
        </div>
      )}
      <button type="button" data-testid="unit-save" onClick={() => save()} className="k-action inline-flex min-h-11 items-center px-4 text-[13px] font-semibold">
        {t('workout.unitSave.button')}
      </button>
    </div>
  )
}
