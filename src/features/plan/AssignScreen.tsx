import { PersonName } from '@/features/coach/PersonName'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Clock, HelpCircle, Hourglass } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { ReviewMark, useReviewState } from '@/features/plan/ReviewMark'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { EmptyState } from '@/components/ui/EmptyState'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useAppData } from '@/lib/store/AppDataProvider'
import { planAssignEnabled } from '@/lib/planAssign'
import { planMode } from '@/domain/planMode'
import { withheldReason } from '@/domain/withheldPlans'
import { exportPlan, planFileLosses } from '@/domain/planFile'
import { PlanLossNote } from '@/features/plan/PlanLossNote'
import { PlanSuspectNote } from '@/features/plan/PlanSuspectNote'
import { fetchCoachAssignments, fetchLinkedAthletes, fetchMoves, fetchProgress, offerAssignment, withdrawAssignment, type Assignment, type LinkedAthlete, type ProgressRow } from '@/lib/supabase/planAssign'
import { setsByExercise, type ReportedMove, type ReportedSet } from '@/domain/assignmentReport'
import { athleteNames } from '@/domain/athleteName'
import { matchesRoster } from '@/domain/rosterFilter'
import { SEARCH_FROM } from '@/features/coach/useRosterFilter'
import { ShowMore } from '@/features/coach/RosterFilter'
import type { StoredAthlete } from '@/lib/store/localStore'
import { cn } from '@/lib/utils'

/** So viele Empfänger stehen ohne Suche da; der Rest kommt auf Wunsch. */
const PAGE = 30
const NO_PROFILE = {} as StoredAthlete['profile']

/** Was der Trainer weiss (K10): wartet, meldet (ausstehend heisst nie ausgefallen) oder unbekannt. */
type Need = 'waiting' | 'reporting' | 'unknown'
const needOf = (a: Assignment): Need | null => (a.status === 'offered' ? 'waiting' : a.status !== 'accepted' ? null : a.shareDone ? 'reporting' : 'unknown')
const NEED_ICON = { waiting: Hourglass, reporting: Clock, unknown: HelpCircle }

/**
 * Plan zuweisen (Trainer, Trainingsbereich Etappe 10). Der Trainer schickt
 * seinen aktiven Plan an einen verbundenen Athleten mit Konto. Der Athlet
 * entscheidet; der Trainer sieht den Fortschritt nur so weit, wie der Athlet
 * ihn freigegeben hat, und die Freigaben stehen offen daneben.
 */
export function AssignScreen() {
  const { t } = useTranslation()
  const { trainingBlocks } = useAppData()
  const block = trainingBlocks.find((b) => b.status === 'active') ?? null
  const review = useReviewState(block)
  // Verlustbehaftet wird nicht zugewiesen: der Athlet bekäme leere oder andere Einheiten.
  const losses = useMemo(() => (block ? planFileLosses(block) : []), [block])
  // Zurückgehalten: der eigene Plan läuft weiter, neu zugewiesen wird er nicht.
  const withheld = withheldReason(block?.libraryPlanId)
  const outgoing = useMemo(() => (block && losses.length === 0 ? exportPlan(block) : null), [block, losses])
  const [athletes, setAthletes] = useState<LinkedAthlete[] | null>(null)
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [target, setTarget] = useState<string | null>(null)
  const [name, setName] = useState(block?.name ?? '')
  const [consent, setConsent] = useState(false)
  const [state, setState] = useState<'idle' | 'sent' | 'failed' | 'unavailable'>('idle')
  const [progress, setProgress] = useState<{ id: string; rows: ProgressRow[]; moves: ReportedMove[] } | null>(null)

  const [need, setNeed] = useState<Need | null>(null)
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(PAGE)
  const [busy, setBusy] = useState(false)
  // Sperrt sofort, nicht erst nach dem nächsten Rendern (Doppeltippen).
  const sending = useRef(false)
  const [actionFailed, setActionFailed] = useState(false)
  // Gleiche Namen bekommen eine Kennung — sonst geht der Plan an den Falschen.
  const names = useMemo(() => athleteNames((athletes ?? []).map((a) => ({ id: a.athleteId, name: a.name, profile: NO_PROFILE })), t('assign.athlete')), [athletes, t])
  const matching = (athletes ?? []).filter((a) => matchesRoster({ id: a.athleteId, profile: NO_PROFILE }, names.get(a.athleteId) ?? '', query, ''))
  // Die Wahl bleibt sichtbar, auch wenn die Suche sie nicht mehr trifft.
  const visible = matching.slice(0, shown)
  const chosen = athletes?.find((a) => a.athleteId === target)
  const chips = chosen && !visible.includes(chosen) ? [chosen, ...visible] : visible
  // Die Bestätigung (volljährig oder Einwilligung der Eltern) gilt für genau
  // eine Person; bei einem Wechsel wird neu gefragt.
  const choose = (id: string) => {
    if (id === target) return
    setTarget(id)
    setConsent(false)
    setState('idle')
  }

  // Widerrufene Freigaben verschwinden beim Neuladen sofort: die gezeigten Werte liegen nur
  // im Arbeitsspeicher und gehen mit, sobald die Zuweisung sie nicht mehr deckt (K10).
  const reload = () =>
    void fetchCoachAssignments().then((r) => {
      if (!r.ok) return
      setAssignments(r.value)
      setProgress((p) => {
        const a = p && r.value.find((x) => x.id === p.id)
        if (!a || a.status !== 'accepted' || !a.shareDone) return null
        return a.shareDetails ? p : { ...p, rows: p.rows.map((x) => ({ ...x, sets: [] })), moves: [] }
      })
    })
  useEffect(() => {
    if (!planAssignEnabled()) return
    void fetchLinkedAthletes().then((r) => (r.ok ? setAthletes(r.value) : setState('unavailable')))
    reload()
    const back = () => document.visibilityState === 'visible' && reload()
    window.addEventListener('focus', back)
    document.addEventListener('visibilitychange', back)
    return () => {
      window.removeEventListener('focus', back)
      document.removeEventListener('visibilitychange', back)
    }
  }, [])

  if (planMode(import.meta.env?.VITE_TRAINING_PLAN) === 'off' || !planAssignEnabled()) return <EmptyState title={t('assign.off')} body={t('planOff.assignLocked')} />
  const nameOf = (id: string) => names.get(id) || t('assign.athlete')
  const dm = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.`
  const sessionLabel = (key: string) => t('assign.sessionN', { n: Number(key.split('-').pop()) + 1 })
  const setText = (s: ReportedSet) => [s.reps != null ? (s.weightKg != null ? `${s.reps} × ${s.weightKg} kg` : `${s.reps}×`) : s.weightKg != null ? `${s.weightKg} kg` : '', s.durationS != null ? `${s.durationS} s` : '', s.distanceM != null ? `${s.distanceM} m` : ''].filter(Boolean).join(' ') || '–'
  const openProgress = async (a: Assignment) => {
    setActionFailed(false)
    const r = await fetchProgress(a.id)
    if (!r.ok) return setActionFailed(true)
    // Verschiebungen nur mit der Freigabe «Verschiebungen und Sätze»; ohne sie fragt die App nicht.
    const m = a.shareDetails ? await fetchMoves(a.id) : null
    setProgress({ id: a.id, rows: r.value, moves: m?.ok ? m.value : [] })
  }

  const send = async () => {
    if (!block || withheld || !target || losses.length > 0 || sending.current) return
    sending.current = true
    setBusy(true)
    const r = await offerAssignment(target, name, JSON.parse(exportPlan(block)), consent)
    sending.current = false
    setBusy(false)
    setState(r.ok ? 'sent' : 'failed')
    if (r.ok) reload()
  }

  const withdraw = async (id: string) => {
    setActionFailed(false)
    if ((await withdrawAssignment(id)).ok) reload()
    else setActionFailed(true)
  }

  return (
    <div data-testid="plan-assign">
      <ScreenHeader eyebrow={t('planHub.eyebrow')} title={t('assign.title')} intro={t('assign.intro')} />
      {state === 'unavailable' ? (
        <p className="text-[14px] text-ink-secondary" data-testid="assign-unavailable">{t('assign.unavailable')}</p>
      ) : (
        <>
          <Panel className="mb-4" data-testid="assign-form">
            <PanelHeader title={t('assign.send')} />
            <div className="space-y-3 px-4 pb-4">
              {!block ? (
                <p className="text-[14px]" data-testid="assign-noblock">{t('assign.noBlock')} <Link to="/plan/waehlen" className="text-accent-text underline">{t('planHub.empty.cta')}</Link></p>
              ) : (
                <>
                  <ReviewMark state={review} testId="assign-unreviewed" />
                  {withheld && <p role="note" className="text-[13px] text-accent-text" data-testid="assign-withheld">{t('prog.withheld.body')} {t(`prog.withheld.why.${withheld}`)}</p>}
                  {block.sessions.some((x) => x.kind === 'rule' && !x.removed) && <p className="text-[12px] text-ink-secondary" data-testid="assign-rule-note">{t('assign.ruleNote')}</p>}
                  {losses.length > 0 ? <PlanLossNote losses={losses} testId="assign-loss" /> : <PlanSuspectNote plan={outgoing} testId="assign-suspect" />}
                  <label className="block text-[13px]"><span className="label-tag">{t('own.name')}</span><input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} data-testid="assign-name" className="mt-1.5 block min-h-11 w-full rounded-md border border-line bg-surface px-3 text-[16px]" /></label>
                  <div role="radiogroup" aria-label={t('assign.athlete')} data-testid="assign-athletes">
                    <span className="label-tag">{t('assign.athlete')}</span>
                    {athletes && athletes.length === 0 && <p className="mt-1.5 text-[13px] text-ink-secondary" data-testid="assign-noathletes">{t('assign.noAthletes')}</p>}
                    {athletes && athletes.length > SEARCH_FROM && (
                      <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); setShown(PAGE) }} aria-label={t('coach.filter.search')} placeholder={t('coach.filter.search')} data-testid="assign-search" className="mt-1.5 block min-h-11 w-full rounded-md border border-line bg-surface px-3 text-[16px]" />
                    )}
                    {query && <p role="status" className="mt-1 text-[12px] text-ink-muted">{matching.length === 0 ? t('coach.filter.none') : t('coach.filter.shown', { shown: matching.length, total: athletes?.length ?? 0 })}</p>}
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {chips.map((a) => (
                        <button key={a.athleteId} type="button" role="radio" aria-checked={target === a.athleteId} data-testid={`assign-athlete-${a.athleteId}`} onClick={() => choose(a.athleteId)} className={cn('min-h-11 rounded-pill border px-4 text-[13px]', target === a.athleteId ? 'border-accent bg-accent-quiet text-accent-text' : 'border-line')}><PersonName name={nameOf(a.athleteId)} /></button>
                      ))}
                    </div>
                    <ShowMore rest={matching.length - visible.length} onMore={() => setShown((n) => n + PAGE)} />
                  </div>
                  <label className="flex min-h-11 items-start gap-3 text-[13px]">
                    <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} data-testid="assign-consent" className="mt-1 h-5 w-5" />
                    <span>{t('assign.consent')}</span>
                  </label>
                  <p className="text-[12px] text-ink-secondary">{t('assign.note')}</p>
                  <button type="button" data-testid="assign-send" disabled={!target || !consent || busy || withheld != null || losses.length > 0} onClick={() => void send()} className="k-action min-h-11 px-5 text-[13px] font-semibold disabled:opacity-45">{t('assign.sendButton')}</button>
                  {state === 'sent' && <p className="text-[13px]" data-testid="assign-sent">{t('assign.sent')}</p>}
                  {state === 'failed' && <p role="alert" className="text-[13px] text-accent-text" data-testid="assign-failed">{t('assign.failed')}</p>}
                </>
              )}
            </div>
          </Panel>

          <Panel data-testid="assign-list">
            <PanelHeader title={t('assign.list')} />
            {actionFailed && <p role="alert" className="px-4 pb-3 text-[13px] text-accent-text" data-testid="assign-action-failed">{t('assign.actionFailed')}</p>}
            {assignments.length === 0 ? (
              <p className="px-4 pb-4 text-[14px] text-ink-secondary">{t('assign.none')}</p>
            ) : (
              <>
              <div className="flex flex-wrap gap-2 px-4 pb-3" role="group" aria-label={t('assign.need.filter')}>
                {([null, 'waiting', 'reporting', 'unknown'] as const).map((n) => (
                  <button key={n ?? 'all'} type="button" aria-pressed={need === n} onClick={() => setNeed(n)} data-testid={`assign-need-${n ?? 'all'}`} className={cn('min-h-11 rounded-pill border px-3 text-[12px]', need === n ? 'border-accent bg-accent-quiet text-accent-text' : 'border-line')}>
                    {t(`assign.need.${n ?? 'all'}`)}
                  </button>
                ))}
              </div>
              <ul>
                {assignments.filter((a) => need == null || needOf(a) === need).map((a) => (
                  <li key={a.id} className="border-t border-line px-4 py-3 first:border-t-0" data-testid={`assignment-${a.id}`}>
                    <p className="font-display text-[15px] font-semibold">{a.name || t('offers.unnamed')} · <PersonName name={nameOf(a.athleteId)} /></p>
                    <p className="text-[12px] text-ink-secondary" data-testid={`assignment-status-${a.id}`}>{t(`assign.status.${a.status}`)}</p>
                    {(() => {
                      const n = needOf(a)
                      if (!n) return null
                      const Icon = NEED_ICON[n]
                      return <p className="mt-1 flex items-start gap-1.5 text-[12px] text-ink-secondary" data-testid={`assignment-need-${a.id}`}><Icon size={14} aria-hidden className="mt-0.5 shrink-0" />{t(`assign.needLine.${n}`)}</p>
                    })()}
                    {a.status === 'accepted' && (
                      <p className="mt-1 text-[12px] text-ink-secondary" data-testid={`assignment-shares-${a.id}`}>
                        {t('assign.shares', { done: t(a.shareDone ? 'assign.yes' : 'assign.no'), results: t(a.shareResults ? 'assign.yes' : 'assign.no'), hr: t(a.shareHr ? 'assign.yes' : 'assign.no') })}
                        {' '}{t('assign.sharesDetails', { details: t(a.shareDone && a.shareDetails ? 'assign.yes' : 'assign.no') })}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap gap-2">
                      {a.status === 'accepted' && a.shareDone && <button type="button" data-testid={`assignment-progress-${a.id}`} onClick={() => void openProgress(a)} className="min-h-11 rounded-pill border border-line px-4 text-[13px]">{t('assign.progress')}</button>}
                      {(a.status === 'offered' || a.status === 'accepted') && <button type="button" data-testid={`assignment-withdraw-${a.id}`} onClick={() => void withdraw(a.id)} className="min-h-11 px-3 text-[13px] text-accent-text underline underline-offset-2">{t('assign.withdraw')}</button>}
                    </div>
                    {progress?.id === a.id && (
                      <ul className="mt-2 text-[13px]" data-testid={`progress-${a.id}`}>
                        {progress.rows.length === 0 && <li className="text-ink-secondary">{t('assign.noProgress')}</li>}
                        {progress.rows.map((r) => (
                          <li key={`${r.key}-${r.day}`} className="border-t border-line py-1.5">
                            {r.day} · {sessionLabel(r.key)}
                            {r.plannedDay && <span data-testid={`progress-planned-${r.key}`}>{` · ${t('assign.plannedOn', { date: dm(r.plannedDay) })}`}</span>}
                            {r.durationMin != null && ` · ${t('cal.minutes', { n: r.durationMin })}`}
                            {r.rpe != null && ` · RPE ${r.rpe}`}
                            {r.avgHr != null && ` · Ø ${r.avgHr}`}
                            {r.maxHr != null && ` · max ${r.maxHr}`}
                            {r.sets.length > 0 && (
                              <ul className="mt-1 text-[12px] text-ink-secondary" data-testid={`progress-sets-${r.key}`}>
                                {setsByExercise(r.sets).map((g, i) => (
                                  <li key={i}>{t('assign.setsOf', { name: g.name, sets: g.sets.map(setText).join(' · ') })}</li>
                                ))}
                              </ul>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                    {progress?.id === a.id && a.shareDetails && (
                      <div className="mt-2 text-[13px]" data-testid={`moves-${a.id}`}>
                        <p className="label-tag">{t('assign.moves')}</p>
                        {progress.moves.length === 0 && <p className="text-ink-secondary">{t('assign.noMoves')}</p>}
                        <ul>
                          {progress.moves.map((m) => (
                            <li key={`${m.key}-${m.from}`} className="border-t border-line py-1.5">
                              {sessionLabel(m.key)}: {m.from === m.to ? dm(m.from) : t('assign.moveLine', { from: dm(m.from), to: dm(m.to) })}
                              {m.time && ` · ${t('cal.time.at', { time: m.time })}`}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              </>
            )}
          </Panel>
        </>
      )}
    </div>
  )
}

