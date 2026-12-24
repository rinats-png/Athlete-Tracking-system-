import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import { samePerson } from '@/domain/activeWorkout'
import { localDay } from '@/domain/diary'
import { askState, reportCompletion, type PendingReport } from '@/domain/pendingReport'
import { syncAssignedCompletions } from '@/lib/assignSync'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'
import { mine } from '@/lib/deviceAccount'
import { onPendingReportsChange, ownPendingReports, readPendingReports, writePendingReports } from '@/lib/pendingReports'
import { useAppData } from '@/lib/store/AppDataProvider'
import { onAutoSavedChange, readAutoSaved, writeAutoSaved, type AutoSaved } from '@/lib/workoutPrefs'

const box = 'mb-4 flex items-start gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-[13px]'

/**
 * Hinweis nach dem Sichern einer vergessenen oder von Hand beendeten Einheit
 * (A8/F3): was gesichert wurde, ob die Anstrengung fehlt und was mit
 * eingetragenen Beschwerden geschah. Bleibt, bis er geschlossen wird. Fehlt zu
 * Beschwerden oder Rückmeldung die Anstrengung, wird hier nach ihr gefragt
 * (`PendingAsk`), 14 Tage lang; danach steht da, dass sie nicht beantwortet ist
 * (`Unanswered`). Nichts davon sperrt die App.
 * Nachgeladen von der App-Hülle, nur wenn es etwas zu melden oder zu fragen gibt.
 */
export default function ForgottenNotice() {
  const [v, setV] = useState(readAutoSaved)
  useEffect(() => onAutoSavedChange(() => setV(readAutoSaved())), [])
  return (
    <>
      {v && mine(v.owner) && <Saved v={v} />}
      <PendingAsk />
      <Unanswered />
    </>
  )
}

function Saved({ v }: { v: AutoSaved }) {
  const { t } = useTranslation()
  const body = v.body === 'none' ? null : v.body === 'noSets' ? 'workout.report.noSets' : v.manual ? `workout.unitSave.${v.rated ? 'bodyRated' : 'body'}` : v.planned ? 'workout.forgotten.bodyPlanned' : 'workout.forgotten.body'
  return (
    <div role="status" data-testid="forgotten-notice" className={box}>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{t(v.empty ? 'workout.forgotten.emptyTitle' : v.report === 'loose' && v.body === 'none' ? 'workout.report.looseTitle' : v.manual ? 'workout.unitSave.done' : 'workout.forgotten.title', { title: v.title })}</p>
        {v.empty ? <p className="mt-0.5 text-ink-secondary">{`${v.empty === 'deleted' ? `${t('workout.forgotten.deleted')} ` : ''}${t('workout.forgotten.emptyBody')}`}</p> : body && <p className="mt-0.5 text-ink-secondary">{t(body, { min: v.minutes })}</p>}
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
    const athlete = athletes.find((a) => samePerson(r, a))
    return { athlete, block: athlete?.trainingBlocks.find((b) => b.id === r.blockId && b.sessions.some((s) => s.id === r.sessionId)) }
  }
  // Ohne Planeinheit gibt es nichts zu fragen; die Meldung bleibt und sperrt weiter.
  const open = list.find((r) => askState(r, localDay()) === 'open' && !later.includes(r.id) && find(r).athlete?.id === activeAthleteId && find(r).block)
  if (!open) return null
  const answer = (rpe: number) => {
    const { athlete, block } = find(open)
    const all = readPendingReports()
    // Inzwischen verdrängt oder anderswo beantwortet: die nächste zeigen.
    if (!all.some((r) => r.id === open.id) || askState(open, localDay()) !== 'open') return setList(ownPendingReports())
    if (!athlete || !block) return
    writePendingReports(all.filter((r) => r.id !== open.id))
    const workout = athlete.workouts.find((w) => w.id === open.workoutId)
    if (workout) saveWorkout({ ...workout, rpe }, { athleteId: athlete.id })
    const completion = reportCompletion(block, open, rpe, workout?.diarySessionId ?? null)
    addPlanReport(athlete.id, block.id, completion)
    if (block.assignmentId) void syncAssignedCompletions({ ...block, completions: [...block.completions, completion] })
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

/**
 * Nachfragen, die 14 Tage offen waren: es wird nicht mehr gefragt, aber sichtbar
 * gesagt, dass nichts beantwortet ist. Die Meldung bleibt liegen.
 */
function Unanswered() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { athletes, activeAthleteId } = useAppData()
  const [list, setList] = useState(ownPendingReports)
  useEffect(() => onPendingReportsChange(() => setList(ownPendingReports())), [])
  const athlete = athletes.find((a) => a.id === activeAthleteId)
  const closed = list.filter((r) => !r.noticed && athlete && samePerson(r, athlete) && askState(r, localDay()) === 'unanswered')
  if (closed.length === 0) return null
  const understood = () => writePendingReports(readPendingReports().map((r) => (closed.some((c) => c.id === r.id) ? { ...r, noticed: true } : r)))
  return (
    <div role="status" data-testid="report-unanswered" className={box}>
      <div className="min-w-0 flex-1">
        {closed.map((r) => (
          <div key={r.id} className="mb-2">
            <p className="font-semibold break-words">{t('workout.report.unansweredTitle', { title: r.title, day: formatDate(`${r.day}T12:00:00Z`, locale) })}</p>
            <p className="mt-0.5 text-ink-secondary">{t(r.pain ? 'workout.report.unansweredPain' : 'workout.report.unansweredNoPain')}</p>
          </div>
        ))}
        <p className="text-ink-secondary">{t('workout.report.unansweredBody')}</p>
        <button type="button" data-testid="report-unanswered-ok" onClick={understood} className="mt-1 inline-flex min-h-11 items-center text-accent-text underline underline-offset-2">{t('workout.report.understood')}</button>
      </div>
    </div>
  )
}
