import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ActiveWorkout } from '@/domain/activeWorkout'
import { reportedFinish, setsOf } from '@/domain/forgottenWorkout'
import { onceAcrossWindows } from '@/lib/personShown'
import { useAppData } from '@/lib/store/AppDataProvider'
import { unitPlan } from './bookUnit'
import { saveForgotten } from './saveForgotten'

/**
 * Die laufende Einheit sichern und beenden, ohne sie öffnen zu müssen: derselbe
 * Weg wie bei der vergessenen Einheit (`saveForgotten.ts`). Nötig, wo nur noch
 * «Verwerfen» bliebe, etwa bei einem Plan, den dieser Bau nicht öffnet.
 *
 * Sind Beschwerden oder eine Rückmeldung eingetragen, braucht es wie beim
 * Abschluss eine Anstrengung: fehlt sie, wird zuerst gefragt. `why` steht nur
 * ohne solche Angaben: mit ihnen gilt ein anderer Satz.
 */
export function SaveUnitButton({ unit, onSaved, why }: { unit: ActiveWorkout; onSaved?: () => void; why?: string }) {
  const { t } = useTranslation()
  const app = useAppData()
  const latest = useRef(app)
  latest.current = app
  const busy = useRef(false)
  const [ask, setAsk] = useState(false)
  const report = unit.kind === 'plan' && reportedFinish(unit.data) != null
  const target = report ? unitPlan(app, unit) : null
  // Ohne Planeinheit braucht es keine Anstrengung: die Angaben bleiben auf dem Gerät.
  const needsRpe = target != null && target.block != null
  const reportKey = !target?.block ? 'reportGone' : target.recorded ? 'reportNoted' : 'report'
  const rated = typeof (unit.data as { finish?: { rpe?: unknown } } | null)?.finish?.rpe === 'number'
  const save = (rpe?: number) => {
    if (busy.current) return
    if (needsRpe && !rated && rpe == null) return setAsk(true)
    busy.current = true
    // Dieselbe Sperre wie beim Sichern von selbst: sonst speicherten beide.
    void onceAcrossWindows(`kydon-forgotten:${unit.startedAt}`, () => saveForgotten(unit, (x, opts) => latest.current.saveWorkout(x, opts), { manual: true, rpe, app: () => latest.current }))
      // Nicht angenommen: sie liegt noch da, und den Grund nennt der Hinweis zum Bestand.
      .then((ok) => {
        if (ok) onSaved?.()
      })
      .finally(() => {
        busy.current = false
      })
  }
  return (
    <div className="space-y-2">
      {!report && why && <p className="text-[13px] text-ink-secondary">{why}</p>}
      {report && <p data-testid="unit-save-report" className="text-[13px] text-ink-secondary">{t(`workout.unitSave.${reportKey}`)}</p>}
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
        {t(setsOf(unit.data).length ? 'workout.unitSave.button' : 'workout.unitSave.buttonReport')}
      </button>
    </div>
  )
}
