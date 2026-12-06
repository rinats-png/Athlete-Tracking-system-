import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowDown, ArrowUp, ChevronRight, GripVertical, Minus, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { EmptyState } from '@/components/ui/EmptyState'
import { Thumb } from '@/components/ui/PhotoCard'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useAppData } from '@/lib/store/AppDataProvider'
import { readActiveWorkout } from '@/lib/activeWorkout'
import { planMode } from '@/domain/planMode'
import { librarySession } from '@/domain/library'
import { canStartCustom, customSession, MAX_FREE_EXERCISES, type FreePick } from '@/domain/freeSession'
import type { SetLogEntry } from '@/domain/setLog'
import type { StoredPlannedSession } from '@/lib/store/localStore'
import { goalImage, libraryExerciseImage } from '@/data/visuals'
import { useLibrary, usePlanWeeks } from '@/features/library/useLibrary'
import { UnreviewedBanner } from '@/features/library/bits'
import { SetLogger, type SetLoggerState, type Swap } from '@/features/plan/SetLogger'
import { useWorkoutSession } from '@/features/workout/useWorkoutSession'
import { WorkoutConflict } from '@/features/workout/WorkoutConflict'
import type { SummaryState } from '@/features/workout/WorkoutSummaryScreen'
import { measuredMinutes } from '@/domain/activeWorkout'
import { formatClock } from '@/domain/workoutClock'
import { summarizeSession } from '@/domain/workoutSummary'
import { REGISTRY_TO_LEGACY } from '@/data/library/legacyExerciseMap'
import { blockText, diaryKindOf, sessionName, sessionSource } from '@/features/plan/planText'
import { cn } from '@/lib/utils'
import { startWithCard } from '@/lib/workoutPrefs'
import './terra-planning.css'

/**
 * Freies Training: Einheiten ohne Termin im Plan (`domain/freeSession.ts`).
 *
 *   Katalog   eine Einheit aus einem fertigen Plan, ohne den Plan zu übernehmen
 *   Baukasten eine eigene Einheit aus der Übungsdatenbank
 *   Player    führt die Einheit mit Satz-Log; Speichern legt ein Training
 *             und eine Einheit im Tagebuch an — kein Termin wird abgehakt.
 *
 * Die Einheit reist im Zustand der Navigation zum Player und wird als
 * laufende Einheit gesichert (übersteht Neuladen und den Weg über die Leiste
 * «Training läuft»). Fehlt beides, sagt der Player das und führt zurück.
 *
 * Gespeichert wird in jeder Stufe, auch ohne Plus (Entscheidung 13.10.2026):
 * Tagebuch und Trainingslog bekommen die Einheit; nur die Auswertung im
 * Trainingslog bleibt eine Frage der Stufe. Danach die Zusammenfassung.
 */
const field = 'mt-1.5 block min-h-11 w-full rounded-md border border-line bg-surface px-3 text-[16px]'
const freeId = () => `free-${Date.now().toString(36)}`
const off = () => planMode(import.meta.env?.VITE_TRAINING_PLAN) === 'off'

export function FreeCatalogScreen() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { exercises, index, exerciseError, indexError } = useLibrary()
  const [planId, setPlanId] = useState<string | null>(null)
  const [week, setWeek] = useState(1)
  const weeks = usePlanWeeks(planId ?? undefined)
  const plan = index?.plans.find((p) => p.plan_id === planId) ?? null

  if (off()) return <EmptyState title={t('plan.title')} body={t('plan.off')} />
  if (!index || !exercises) return <p role="status" className="text-sm text-ink-secondary" data-testid="lib-loading">{t(indexError || exerciseError ? 'terraPlanning.plansUnavailable' : 'lib.loading')}</p>

  const start = (i: number) => {
    if (!plan || !weeks) return
    const session = librarySession(plan, weeks, week, i, index, exercises, freeId())
    if (session) navigate('/plan/frei', { state: { session } })
  }
  const sessions = weeks?.find((w) => w.week === week)?.sessions ?? []

  return (
    <div className="planning-layout" data-testid="free-catalog">
      <ScreenHeader eyebrow={t('start.title')} title={t('free.catalogTitle')} intro={t('free.catalogIntro')} />
      <UnreviewedBanner />
      {!plan ? (
        <ul className="panel divide-y divide-line px-4">
          {index.plans.map((p) => (
            <li key={p.plan_id}>
              <button type="button" onClick={() => { setPlanId(p.plan_id); setWeek(1) }} data-testid={`free-plan-${p.plan_id}`} className="flex min-h-16 w-full items-center gap-3 py-3 text-left">
                <Thumb src={goalImage(p.goal)} />
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[16px] leading-tight font-bold">{p.title}</span>
                  <span className="mt-0.5 block text-[12px] text-ink-secondary">{t('prog.metaShort', { weeks: p.weeks, days: p.sessions_per_week })}</span>
                </span>
                <ChevronRight size={18} aria-hidden className="text-ink-muted" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Panel data-testid="free-sessions">
          <PanelHeader title={plan.title} subtitle={t('free.pickSession')} />
          <div className="px-4 pb-4">
            <label className="block text-[13px]">
              <span className="label-tag">{t('free.week')}</span>
              <select value={week} onChange={(e) => setWeek(Number(e.target.value))} data-testid="free-week" className={cn(field, 'w-32')}>
                {Array.from({ length: plan.weeks }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
              </select>
            </label>
            {weeks === undefined && <p className="mt-3 text-[14px] text-ink-secondary">{t('lib.loading')}</p>}
            {weeks === null && <p role="status" className="mt-3 text-sm text-ink-secondary">{t('terraPlanning.plansUnavailable')}</p>}
            <ul className="mt-2 divide-y divide-line">
              {sessions.map((s, i) => (
                <li key={`${week}-${i}`} className="flex min-h-16 items-center gap-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px]">{s.name}</span>
                    <span className="block text-[12px] text-ink-secondary">{t('free.items', { n: s.items.length })}</span>
                  </span>
                  <button type="button" onClick={() => start(i)} data-testid={`free-session-${i}`} className="min-h-11 rounded-pill bg-accent px-4 text-[13px] font-semibold text-accent-ink">{t('player.start')}</button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => setPlanId(null)} data-testid="free-other-plan" className="mt-2 inline-flex min-h-11 items-center text-[13px] text-accent-text underline underline-offset-2">{t('free.otherPlan')}</button>
          </div>
        </Panel>
      )}
    </div>
  )
}

export function FreeBuildScreen() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { exercises, exerciseError } = useLibrary()
  // Vorbelegt, damit «Kraft frei» ohne Tippen startet: Übung wählen, los.
  const [title, setTitle] = useState(() => t('free.defaultTitle'))
  const [query, setQuery] = useState('')
  const [picks, setPicks] = useState<FreePick[]>([])
  const [removed, setRemoved] = useState<{ exercise: FreePick; index: number } | null>(null)
  const [dragging, setDragging] = useState<string | null>(null)

  const hits = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!exercises || q.length < 2) return []
    return exercises.filter((e) => e.name.toLowerCase().includes(q) && !picks.some((p) => p.exerciseId === e.id)).slice(0, 8)
  }, [exercises, query, picks])

  if (off()) return <EmptyState title={t('plan.title')} body={t('plan.off')} />

  const update = (i: number, patch: Partial<FreePick>) => setPicks((entries) => entries.map((p, j) => j === i ? { ...p, ...patch } : p))
  const move = (id: string, to: number) => setPicks((entries) => {
    const from = entries.findIndex((entry) => entry.exerciseId === id)
    if (from < 0 || from === to || to < 0 || to >= entries.length) return entries
    const next = [...entries]
    next.splice(to, 0, ...next.splice(from, 1))
    return next
  })
  const undo = () => {
    if (!removed || picks.length >= MAX_FREE_EXERCISES || picks.some((entry) => entry.exerciseId === removed.exercise.exerciseId)) return
    const next = [...picks]
    next.splice(removed.index, 0, removed.exercise)
    setPicks(next)
    setRemoved(null)
  }
  const start = () => {
    if (!canStartCustom(title, picks)) return
    navigate('/plan/frei', { state: { session: customSession(freeId(), title, picks) } })
  }

  return (
    <div className="planning-layout" data-testid="free-build">
      <ScreenHeader eyebrow={t('start.title')} title={t('free.buildTitle')} intro={t('free.buildIntro')} />
      <div className="planning-pair mb-4">
        <Panel>
          <div className="space-y-3 px-4 py-4">
            <label className="block text-[13px]">
              <span className="label-tag">{t('free.name')}</span>
              <input value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} data-testid="free-name" className={field} />
            </label>
            <label className="block text-[13px]">
              <span className="label-tag">{t('free.search')}</span>
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} disabled={picks.length >= MAX_FREE_EXERCISES} data-testid="free-search" className={field} />
            </label>
            {!exercises && <p role="status" className="text-sm text-ink-secondary">{t(exerciseError ? 'terraPlanning.plansUnavailable' : 'lib.loading')}</p>}
            {exercises && query.trim().length >= 2 && hits.length === 0 && <p role="status" className="text-sm text-ink-secondary">{t('exlib.none')}</p>}
            {hits.length > 0 && (
              <ul className="divide-y divide-line rounded-md border border-line" data-testid="free-hits">
                {hits.map((e) => (
                  <li key={e.id}>
                    <button type="button" onClick={() => { setPicks([...picks, { exerciseId: e.id, name: e.name, sets: 3, reps: null }]); setQuery('') }} data-testid={`free-add-${e.id}`} className="flex min-h-12 w-full items-center gap-3 px-3 py-1.5 text-left text-[14px]">
                      <Thumb src={libraryExerciseImage(e.id)} className="size-9" />
                      <span className="min-w-0 flex-1 truncate">{e.name}</span>
                      <Plus size={16} aria-hidden className="text-accent-text" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Panel>

        <Panel data-testid="free-picks">
          <PanelHeader title={t('free.exercises')} />
          <div className="px-4 pb-4">
            {picks.length === 0 && <p className="text-[14px] text-ink-secondary">{t('free.empty')}</p>}
            <ul className="divide-y divide-line">
              {picks.map((p, i) => (
                <li key={p.exerciseId} className="planning-routine-item" data-testid={`free-pick-${p.exerciseId}`}
                  onDragOver={(e) => { if (dragging) e.preventDefault() }}
                  onDrop={(e) => { e.preventDefault(); if (dragging) move(dragging, i); setDragging(null) }}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span draggable={picks.length > 1} aria-hidden="true" className="grid min-h-11 w-7 shrink-0 cursor-grab place-items-center text-ink-muted"
                        onDragStart={(e) => { e.dataTransfer.setData('text/plain', p.exerciseId); setDragging(p.exerciseId) }}
                        onDragEnd={() => setDragging(null)}>
                        <GripVertical size={17} />
                      </span>
                      <p className="text-base font-semibold">{p.name}</p>
                    </div>
                    <button type="button" aria-label={`${t('free.remove')}: ${p.name}`} onClick={() => { setRemoved({ exercise: p, index: i }); setPicks((entries) => entries.filter((entry) => entry.exerciseId !== p.exerciseId)) }} className="inline-flex size-11 shrink-0 items-center justify-center text-ink-muted"><X size={16} aria-hidden /></button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {picks.length > 1 && <div className="flex">
                      <Button type="button" variant="ghost" size="icon" aria-label={`${t('terraPlanning.moveUp')}: ${p.name}`} disabled={i === 0} onClick={() => move(p.exerciseId, i - 1)}><ArrowUp size={16} aria-hidden /></Button>
                      <Button type="button" variant="ghost" size="icon" aria-label={`${t('terraPlanning.moveDown')}: ${p.name}`} disabled={i === picks.length - 1} onClick={() => move(p.exerciseId, i + 1)}><ArrowDown size={16} aria-hidden /></Button>
                    </div>}
                  <span className="flex items-center gap-1" role="group" aria-label={t('free.sets')}>
                    <button type="button" aria-label={t('free.fewer')} onClick={() => update(i, { sets: Math.max(1, p.sets - 1) })} className="inline-flex size-11 items-center justify-center rounded-pill border border-line"><Minus size={14} aria-hidden /></button>
                    <span className="readout w-14 text-center text-[13px]" data-testid={`free-sets-${i}`}>{t('free.setsN', { n: p.sets })}</span>
                    <button type="button" aria-label={t('free.more')} onClick={() => update(i, { sets: Math.min(20, p.sets + 1) })} className="inline-flex size-11 items-center justify-center rounded-pill border border-line"><Plus size={14} aria-hidden /></button>
                  </span>
                  <input value={p.reps ?? ''} maxLength={20} placeholder={t('free.reps')} aria-label={t('free.reps')} onChange={(e) => update(i, { reps: e.target.value || null })} data-testid={`free-reps-${i}`} className="min-h-11 w-24 rounded-md border border-line bg-surface px-3 text-[16px]" />
                  </div>
                </li>
              ))}
            </ul>
            {removed && !picks.some((entry) => entry.exerciseId === removed.exercise.exerciseId) && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface-raised px-3 text-sm" role="status">
                <span>{t('terraPlanning.removed', { exercise: removed.exercise.name })}</span>
                <Button type="button" variant="ghost" disabled={picks.length >= MAX_FREE_EXERCISES} onClick={undo}>{t('terraPlanning.undo')}</Button>
              </div>
            )}
          </div>
        </Panel>
      </div>
      <div className="planning-builder-actions panel">
        <p className="text-sm text-ink-secondary" role="status">{t('free.exercises')} <span className="readout text-ink">{picks.length}/{MAX_FREE_EXERCISES}</span></p>
        <Button type="button" onClick={start} disabled={!canStartCustom(title, picks)} data-testid="free-build-start" variant="primary">{t('free.start')}</Button>
      </div>
    </div>
  )
}

export function FreePlayerScreen() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { trainingBlocks, logFreeSession, workouts } = useAppData()
  const navState = location.state as { session?: StoredPlannedSession; camera?: boolean } | null
  const fromNav = navState?.session ?? null
  const resumed = useMemo(() => {
    const raw = readActiveWorkout()
    const d = raw?.kind === 'free' ? (raw.data as { session?: StoredPlannedSession; logger?: SetLoggerState } | null) : null
    return d?.session && Array.isArray(d.session.blocks) && (!fromNav || fromNav.id === d.session.id) ? d : null
  }, [fromNav, location.key])
  const session = fromNav ?? resumed?.session ?? null
  const { exercises } = useLibrary(session != null)
  const [log, setLog] = useState<{ sets: SetLogEntry[]; swaps: Swap[] }>({ sets: [], swaps: [] })
  const [minutes, setMinutes] = useState<number | null>(null)
  const [rpe, setRpe] = useState<number | null>(null)
  const [card] = useState(startWithCard)
  const run = useWorkoutSession({ kind: 'free', title: session ? sessionName(session, t) : '', path: session ? '/plan/frei' : null, data: session ? { session } : undefined, instanceId: session?.id })

  if (off()) return <EmptyState title={t('plan.title')} body={t('plan.off')} />
  if (!session) return <EmptyState title={t('free.eyebrow')} body={t('free.lost')} action={<Link to="/plan/start" className="inline-flex min-h-11 items-center text-accent-text underline">{t('start.title')}</Link>} />

  const save = () => {
    if (rpe == null || run.conflict) return
    const today = new Date().toISOString().slice(0, 10)
    const durationMin = Math.min(600, Math.max(1, minutes ?? (run.workout ? measuredMinutes(run.workout, Date.now()) : 30)))
    const summary = summarizeSession(log.sets, workouts, (id) => REGISTRY_TO_LEGACY[id])
    logFreeSession({ day: today, title: sessionName(session, t), durationMin, rpe, kind: diaryKindOf(session.primaryIntent), sets: log.sets })
    run.clear()
    const state: SummaryState = { title: sessionName(session, t), kind: 'strength', durationMin, rpe, hr: null, summary, distanceM: null, rounds: null, back: '/plan' }
    navigate('/plan/fertig', { state })
  }

  return (
    <div data-testid="free-player" className="scope-dark terra-workout-card -mx-4 -mt-5 min-h-dvh px-4 pb-8 sm:mx-0 sm:mt-0 sm:min-h-0 sm:rounded-2xl sm:px-6">
      <div className="terra-workout-card-top">
        <Link to="/plan/start" aria-label={t('look.player.close')} className="terra-stage-control">
          <X size={20} aria-hidden />
        </Link>
        {run.workout && <p className="readout text-[14px] text-ink-secondary" data-testid="player-elapsed">{t('workout.running', { time: formatClock(run.elapsedS) })}</p>}
      </div>
      <header className="mb-5">
        <span className="label-tag">{t('free.eyebrow')} · {sessionSource(session, t)}</span>
        <h1 className="mt-1 text-[clamp(1.75rem,5vw,2.4rem)] leading-tight font-bold">{sessionName(session, t)}</h1>
        <p className="mt-2 text-[12px] text-ink-secondary">{t('free.noSlot')}</p>
      </header>
      {run.conflict && <WorkoutConflict other={run.conflict} onReplace={() => run.replace({ session })} />}
      <Panel className="mb-4">
        <div className="px-4 py-4">
          {session.blocks.map((b, i) => (b.type === 'library_exercise' || b.type === 'strength' || b.type === 'exercise' ? null : <p key={i} className="text-[14px]">{blockText(b, t)}</p>))}
          {!run.conflict && <SetLogger
            key={session.id}
            elapsedS={run.workout ? run.elapsedS : null}
            session={session}
            exercises={exercises}
            planSubs={{}}
            blocks={trainingBlocks}
            canKeep={false}
            workouts={workouts}
            initial={resumed?.logger ?? null}
            autoCamera={navState?.camera === true && !resumed}
            // Training starten (A4): gleich im Vollbild, ausser mit «mit Karte starten» oder Kamera.
            startStage={!card && navState?.camera !== true}
            onChange={(next) => {
              setLog(next)
              // Sätze mit im Zwischenstand: gesichert, falls die Einheit vergessen wird (A8).
              run.setData({ session, logger: next.logger, sets: next.sets })
            }}
          />}
        </div>
      </Panel>
      <Panel data-testid="free-finish">
        <PanelHeader title={t('player.finish')} />
        <div className="scope-stone space-y-3 px-4 pb-4">
          <label className="block text-[13px]">
            <span className="label-tag">{t('player.minutes')}</span>
            <input type="number" inputMode="numeric" min={1} max={600} value={minutes ?? ''} placeholder={run.workout ? String(measuredMinutes(run.workout, run.now)) : undefined} onChange={(e) => setMinutes(e.target.value === '' ? null : Number(e.target.value))} data-testid="free-minutes" className="mt-1.5 min-h-11 w-28 rounded-md border border-line bg-surface px-3 text-[16px]" />
          </label>
          <div role="radiogroup" aria-label={t('player.rpe')}>
            <span className="label-tag">{t('player.rpe')}</span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={rpe === n} data-testid={`free-rpe-${n}`} onClick={() => setRpe(n)} className={cn('min-h-11 min-w-11 rounded-pill border text-[14px]', rpe === n ? 'border-accent bg-accent text-accent-ink' : 'border-line')}>
                  {n}
                </button>
              ))}
            </div>
          </div>
          <button type="button" data-testid="free-save" disabled={rpe == null || !!run.conflict} onClick={save} className="terra-stage-primary">
            {t('free.save')}
          </button>
        </div>
      </Panel>
    </div>
  )
}
