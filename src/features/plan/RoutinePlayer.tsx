import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { ArrowRight, Play, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { measuredMinutes } from '@/domain/activeWorkout'
import { routineBlockSeconds, routineStrengthSession, timedBlockLink, type RoutineBlockDraft, type RoutineSession } from '@/domain/freeRoutine'
import type { SetLogEntry } from '@/domain/setLog'
import { formatClock, type ClockPreset } from '@/domain/workoutClock'
import { completionResultFields } from '@/domain/workoutResult'
import { summarizeSession } from '@/domain/workoutSummary'
import { REGISTRY_TO_LEGACY } from '@/data/library/legacyExerciseMap'
import { useLibrary } from '@/features/library/useLibrary'
import { SetLogger, type SetLoggerState, type SetOverrides } from '@/features/plan/SetLogger'
import { FinishSheet } from '@/features/workout/FinishSheet'
import { useWorkoutSession, type WorkoutBlockResult } from '@/features/workout/useWorkoutSession'
import { WorkoutConflict } from '@/features/workout/WorkoutConflict'
import type { SummaryState } from '@/features/workout/WorkoutSummaryScreen'
import { readActiveWorkout } from '@/lib/activeWorkout'
import { useAppData } from '@/lib/store/AppDataProvider'
import { startWithCard } from '@/lib/workoutPrefs'

export const workoutPresetKey = (preset: ClockPreset) => ['e2mom', 'e3mom', 'fortime', 'stopwatch', 'countdown'].includes(preset)
  ? `atmosphereWorkout.preset.${preset}`
  : `workout.clock.preset.${preset}`

export function routineBlockTitle(block: RoutineBlockDraft, t: TFunction): string {
  return block.name.trim() || t(block.kind === 'clock' ? workoutPresetKey(block.preset) : block.kind === 'strength' && block.group ? 'atmosphereWorkout.group' : `atmosphereWorkout.${block.kind}`)
}

type StrengthLog = { logger: SetLoggerState; sets: SetLogEntry[] }
type Progress = {
  session: RoutineSession
  step: number
  logs: Record<number, StrengthLog>
  results: Record<number, WorkoutBlockResult>
  sets: SetLogEntry[]
  fromWorkout?: WorkoutBlockResult | null
}

const exerciseCount = (block: RoutineBlockDraft) => block.kind === 'strength' ? block.picks.length : 0

export function RoutinePlayer({ session }: { session: RoutineSession }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { trainingBlocks, logFreeSession, workouts } = useAppData()
  const { exercises } = useLibrary()
  const [finishing, setFinishing] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [card] = useState(startWithCard)
  const initial: Progress = { session, step: 0, logs: {}, results: {}, sets: [] }
  const run = useWorkoutSession({ kind: 'free', title: session.title, path: '/plan/frei', data: initial, instanceId: session.id })
  const saving = useRef(false)
  const progress = (run.workout?.data as Progress | null) ?? initial
  const { step, fromWorkout } = progress
  const block = session.routine[step]
  const next = session.routine[step + 1]
  const strength = useMemo(() => block?.kind === 'strength' ? routineStrengthSession(`${session.id}-${step}`, block) : null, [session.id, block, step])
  const overrides = useMemo<SetOverrides>(() => block?.kind === 'strength'
    ? Object.fromEntries(block.picks.flatMap((pick, index) => pick.weightKg != null ? [[index, { weightKg: pick.weightKg }]] : []))
    : {}, [block])

  const updateStrength = (nextLog: StrengthLog) => run.updateData<Progress>((current) => {
    const data = current ?? initial
    if (data.step !== step) return data
    const logs = { ...data.logs, [step]: nextLog }
    let offset = 0
    const sets = session.routine.flatMap((item, index) => {
      const entries = (logs[index]?.sets ?? []).map((set) => ({ ...set, part: set.part + offset }))
      offset += exerciseCount(item)
      return entries
    })
    return { ...data, logs, sets }
  })
  const advance = () => run.updateData<Progress>((current) => {
    const data = current ?? initial
    if (data.step !== step) return data
    const results = fromWorkout ? { ...data.results, [step]: fromWorkout } : data.results
    return { ...data, step: step + 1, results, fromWorkout: null }
  })
  const begin = () => {
    if (!block || block.kind === 'strength' || !run.workout) return
    navigate(timedBlockLink(block), { state: block.kind === 'clock' ? { intervalTasks: block.intervalTasks } : undefined })
  }
  const save = (rpe: number, extra?: { note: string }) => {
    const active = readActiveWorkout()
    const current = active?.kind === 'free' ? active.data as Progress | null : null
    if (!current || current.session.id !== session.id || saving.current || !active) return
    saving.current = true
    const durationMin = Math.min(600, Math.max(1, measuredMinutes(active, Date.now())))
    const byBlock = current.fromWorkout ? { ...current.results, [current.step]: current.fromWorkout } : current.results
    const results = Object.values(byBlock)
    const total = (key: 'distanceM' | 'reps' | 'rounds') => {
      const values = results.flatMap((result) => result[key] != null ? [result[key]] : [])
      return values.length ? values.reduce((sum, value) => sum + value, 0) : null
    }
    const result = completionResultFields({
      distanceM: total('distanceM'),
      reps: results.length === 1 ? total('reps') : null,
      rounds: results.length === 1 ? total('rounds') : null,
    })
    const timedBlocks = session.routine.flatMap((item, index) => {
      const measured = byBlock[index]
      if (!measured) return []
      return [{
        title: routineBlockTitle(item, t), seconds: Math.min(36_000, Math.max(0, Math.round(measured.elapsedS ?? measured.durationMin * 60))),
        timeCapReached: measured.timeCapReached, outcome: measured.outcome, intervals: measured.intervals, distanceM: measured.distanceM, rounds: measured.rounds, reps: measured.reps,
      }]
    })
    const summary = summarizeSession(current.sets, workouts, (id) => REGISTRY_TO_LEGACY[id])
    const hasStrength = session.routine.some((item) => item.kind === 'strength')
    if (!logFreeSession({
      day: new Date().toISOString().slice(0, 10), title: session.title, durationMin, rpe,
      kind: hasStrength ? 'strength' : 'endurance', sets: current.sets, result, note: extra?.note,
      routineResult: { id: session.id, timedBlocks },
    })) {
      setSaveError(true)
      saving.current = false
      return
    }
    run.clear()
    const state: SummaryState = { title: session.title, kind: hasStrength ? 'strength' : 'clock', durationMin, rpe, hr: null, summary, distanceM: result.distanceM ?? null, rounds: result.rounds ?? null, reps: result.reps, timedBlocks, back: '/plan' }
    navigate('/plan/fertig', { state })
  }

  return (
    <div data-testid="free-player" className="scope-dark terra-workout-card -mx-4 -mt-5 min-h-dvh px-4 pb-8 sm:mx-0 sm:mt-0 sm:min-h-0 sm:rounded-2xl sm:px-6">
      <div data-testid="routine-player">
        <div className="terra-workout-card-top">
          <Link to="/plan/start" aria-label={t('workout.minimize')} className="terra-stage-control"><X size={20} aria-hidden /></Link>
          {run.workout && <p className="readout text-sm text-ink-secondary" data-testid="player-elapsed">{t('workout.running', { time: formatClock(run.elapsedS) })}</p>}
        </div>
        <header className="mb-5">
          <span className="label-tag">{t('free.eyebrow')}</span>
          <h1 className="mt-1 text-[clamp(1.75rem,5vw,2.4rem)] font-bold leading-tight">{session.title}</h1>
          <ol className="mt-3 flex flex-wrap gap-2" aria-label={t('atmosphereWorkout.blocks')}>
            {session.routine.map((item, index) => <li key={index} aria-current={index === step ? 'step' : undefined} className={index === step ? 'rounded-pill bg-accent px-3 py-1 text-sm font-semibold text-accent-ink' : 'rounded-pill border border-line px-3 py-1 text-sm text-ink-secondary'}>{index + 1}. {routineBlockTitle(item, t)}</li>)}
          </ol>
        </header>
        {run.conflict && <WorkoutConflict other={run.conflict} onReplace={() => run.replace(initial)} />}
        {!run.conflict && run.workout && block && <Panel className="mb-4">
          <PanelHeader title={routineBlockTitle(block, t)} subtitle={t('atmosphereWorkout.step', { current: step + 1, total: session.routine.length })} />
          <div className="space-y-3 px-4 pb-4">
            {strength && <SetLogger key={strength.id} session={strength} exercises={exercises} planSubs={{}} blocks={trainingBlocks} canKeep={false}
              workouts={workouts} initial={progress.logs[step]?.logger ?? null} overrides={overrides}
              elapsedS={run.elapsedS} startStage={!card} onChange={updateStrength} />}
            {block.kind !== 'strength' && !fromWorkout && <>
              {block.kind === 'clock' && block.tasks && <p className="whitespace-pre-wrap break-words text-sm text-ink-secondary">{block.tasks}</p>}
              {routineBlockSeconds(block) != null && <p className="readout text-xl">{formatClock(routineBlockSeconds(block) ?? 0)}</p>}
              {block.kind === 'run' && block.targetM != null && <p className="readout text-xl">{block.targetM.toLocaleString()} m</p>}
              <Button type="button" onClick={begin} data-testid="routine-begin-block" variant="primary"><Play size={16} aria-hidden />{t('workout.start')}</Button>
            </>}
            {fromWorkout && <div role="status" className="rounded-md border border-line px-3 py-2 text-sm text-ink-secondary">
              <strong className="text-ink">{t(fromWorkout.timeCapReached ? 'atmosphereWorkout.capReached' : 'atmosphereWorkout.blockDone')}</strong>
              {fromWorkout.elapsedS != null && <span className="ml-2 readout">{formatClock(fromWorkout.elapsedS)}</span>}
              {fromWorkout.distanceM != null && <span className="ml-2 readout">{fromWorkout.distanceM.toLocaleString()} m</span>}
            </div>}
            {(strength || fromWorkout) && <Button type="button" variant="primary" data-testid="routine-next-block" onClick={advance}>
              {next ? t('atmosphereWorkout.next') : t('player.finish')} <ArrowRight size={16} aria-hidden />
            </Button>}
          </div>
        </Panel>}
        {!run.conflict && run.workout && !block && <Panel data-testid="free-finish">
          <PanelHeader title={t('player.finish')} />
          <div className="px-4 pb-4"><Button type="button" onClick={() => setFinishing(true)} variant="primary" data-testid="routine-finish-open">{t('player.finish')}</Button></div>
        </Panel>}
        {saveError && <p role="alert" className="mb-3 text-sm font-semibold text-warning">{t('atmosphereWorkout.saveError')}</p>}
        {finishing && <FinishSheet title={session.title} stats={[{ label: t('stage.duration'), value: formatClock(run.elapsedS) }]} onSave={save}
          onCancel={() => setFinishing(false)} onDiscard={() => { run.clear(); navigate('/plan') }} />}
      </div>
    </div>
  )
}
