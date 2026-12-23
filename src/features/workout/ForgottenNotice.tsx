import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import { onAutoSavedChange, readAutoSaved, writeAutoSaved } from '@/lib/workoutPrefs'

/**
 * Hinweis nach dem Sichern einer vergessenen Einheit (A8/F3): was gesichert
 * wurde und dass die Anstrengung fehlt. Bleibt, bis er geschlossen wird.
 * Nachgeladen von der App-Hülle, nur wenn es etwas zu melden gibt.
 */
export default function ForgottenNotice() {
  const { t } = useTranslation()
  const [v, setV] = useState(readAutoSaved)
  useEffect(() => onAutoSavedChange(() => setV(readAutoSaved())), [])
  if (!v) return null
  return (
    <div role="status" data-testid="forgotten-notice" className="mb-4 flex items-start gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-[13px]">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{t(v.empty ? 'workout.forgotten.emptyTitle' : 'workout.forgotten.title', { title: v.title })}</p>
        <p className="mt-0.5 text-ink-secondary">{v.empty ? `${v.empty === 'deleted' ? `${t('workout.forgotten.deleted')} ` : ''}${t('workout.forgotten.emptyBody')}` : t(v.planned ? 'workout.forgotten.bodyPlanned' : 'workout.forgotten.body', { min: v.minutes })}</p>
        {!v.empty && <Link to="/training" onClick={() => writeAutoSaved(null)} className="mt-1 inline-flex min-h-11 items-center text-accent-text underline underline-offset-2">{t('workout.forgotten.open')}</Link>}
      </div>
      <button type="button" onClick={() => writeAutoSaved(null)} aria-label={t('workout.forgotten.close')} data-testid="forgotten-close" className="grid size-11 shrink-0 place-items-center rounded-full"><X size={16} aria-hidden /></button>
    </div>
  )
}
