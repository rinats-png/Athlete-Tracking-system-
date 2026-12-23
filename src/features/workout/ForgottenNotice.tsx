import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import { reportCompletion, type PendingReport } from '@/domain/pendingReport'
import { syncAssignedCompletions } from '@/lib/assignSync'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'
import { onceAcrossWindows } from '@/lib/personShown'
import { mine } from '@/lib/supabase/syncState'
import { onPendingReportsChange, ownPendingReports, readPendingReports, writePendingReports } from '@/lib/pendingReports'
import { useAppData } from '@/lib/store/AppDataProvider'
import { onAutoSavedChange, readAutoSaved, writeAutoSaved, type AutoSaved } from '@/lib/workoutPrefs'

const box = 'mb-4 flex items-start gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-[13px]'

/**
 * Hinweis nach dem Sichern einer vergessenen oder von Hand beendeten Einheit
 * (A8/F3): was gesichert wurde, ob die Anstrengung fehlt und was mit
 * eingetragenen Beschwerden geschah. Bleibt, bis er geschlossen wird. Fehlt zu
 * Beschwerden oder Rückmeldung die Anstrengung, wird hier nach ihr gefragt
 * (`PendingAsk`); nichts davon sperrt die App.
 * Nachgeladen von der App-Hülle, nur wenn es etwas zu melden oder zu fragen gibt.
 */
export default function ForgottenNotice() {
  const [v, setV] = useState(readAutoSaved)
  useEffect(() => onAutoSavedChange(() => setV(readAutoSaved())), [])
  return (
    <>
      {v && mine(v.owner) && <Saved v={v} />}
      <PendingAsk />
    </>
  )
}

function Saved({ v }: { v: AutoSaved }) {
  const { t } = useTranslation()
  const body = v.body === 'none' ? null : v.body === 'noSets' ? 'workout.report.noSets' : v.manual ? `workout.unitSave.${v.rated ? 'bodyRated' : 'body'}` : v.planned ? 'workout.forgotten.bodyPlanned' : 'workout.forgotten.body'
  return (
    <div role="status" data-testid="forgotten-notice" className={box}>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{t(v.empty ? 'workout.forgotten.emptyTitle' : v.manual ? 'workout.unitSave.done' : 'workout.forgotten.title', { title: v.title })}</p>
        {v.empty && <p className="mt-0.5 text-ink-secondary">{`${v.empty === 'deleted' ? `${t('workout.forgotten.deleted')} ` : ''}${t('workout.forgotten.emptyBody')}`}</p>}
        {!v.empty && body && <p className="mt-0.5 text-ink-secondary">{t(body, { min: v.minutes })}</p>}
        {v.report && <p className="mt-0.5 text-ink-secondary" data-testid="forgotten-report">{t(`workout.report.${v.report}`)}</p>}
        {!v.empty && <Link to="/training" onClick={() => writeAutoSaved(null)} className="mt-1 inline-flex min-h-11 items-center text-accent-text underline underline-offset-2">{t('workout.forgotten.open')}</Link>}
      </div>
      <button type="button" onClick={() => writeAutoSaved(null)} aria-label={t('workout.forgotten.close')} data-testid="forgotten-close" className="grid size-11 shrink-0 place-items-center rounded-full"><X size={16} aria-hidden /></button>
    </div>
  )
}

/** Fragt je Meldung nach der Anstrengung; «Später» blendet bis zum nächsten Öffnen aus. */
function PendingAsk() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { athletes, activeAthleteId, saveWorkout, addPlanReport } = useAppData()
  const [list, setList] = useState(ownPendingReports)
  const [later, setLater] = useState<string[]>([])
  useEffect(() => onPendingReportsChange(() => setList(ownPendingReports())), [])
  const find = (r: PendingReport) => {
    const athlete = athletes.find((a) => a.id === r.athleteId)
    return { athlete, block: athlete?.trainingBlocks.find((b) => b.id === r.blockId && b.sessions.some((s) => s.id === r.sessionId)) }
  }
  // Ohne Planeinheit gibt es nichts zu fragen; die Meldung bleibt und sperrt weiter.
  const open = list.find((r) => r.ask && r.athleteId === activeAthleteId && !later.includes(r.id) && find(r).block)
  if (!open) return null
  const answer = (rpe: number) => {
    void onceAcrossWindows(`kydon-report:${open.id}`, async () => {
      const { athlete, block } = find(open)
      if (!athlete || !block || !readPendingReports().some((r) => r.id === open.id)) return true
      const workout = athlete.workouts.find((w) => w.id === open.workoutId)
      if (workout) void saveWorkout({ ...workout, rpe }, { athleteId: athlete.id })
      const completion = reportCompletion(block, open, rpe, workout?.diarySessionId ?? null)
      // Erst weg, wenn der Plan sie trägt: abgewiesen bleibt sie liegen und sperrt weiter.
      if (!addPlanReport(athlete.id, block.id, completion)) return false
      writePendingReports(readPendingReports().filter((r) => r.id !== open.id))
      if (block.assignmentId) void syncAssignedCompletions({ ...block, completions: [...block.completions, completion] })
      return true
    })
  }
  return (
    <div role="status" data-testid="report-ask" className={box}>
      <div className="min-w-0 flex-1">
        <p className="font-semibold break-words">{t('workout.report.askTitle', { title: open.title, day: formatDate(`${open.day}T12:00:00Z`, locale) })}</p>
        <p className="mt-0.5 text-ink-secondary">{t('workout.report.askBody')}</p>
        <div role="radiogroup" aria-label={t('player.rpe')} className="mt-2 flex flex-wrap gap-1.5">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button key={n} type="button" role="radio" aria-checked={false} data-testid={`report-rpe-${n}`} onClick={() => answer(n)} className="min-h-11 min-w-11 rounded-pill border border-line text-[14px]">
              {n}
            </button>
          ))}
        </div>
        <button type="button" data-testid="report-later" onClick={() => setLater([...later, open.id])} className="mt-1 inline-flex min-h-11 items-center text-accent-text underline underline-offset-2">{t('workout.report.later')}</button>
      </div>
    </div>
  )
}
