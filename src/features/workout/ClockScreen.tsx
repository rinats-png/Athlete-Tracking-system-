import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Pause, Play, RotateCcw, SkipForward, X } from 'lucide-react'
import { CLOCK_LIMITS, CLOCK_PRESETS, clockAt, clockCues, clockTotalS, isClockPreset, oneClockRound, formatClock, normalizeClock, type ClockSpec, type ClockState } from '@/domain/workoutClock'
import { workoutElapsedS } from '@/domain/activeWorkout'
import { planMode } from '@/domain/planMode'
import { safeBack } from '@/domain/sessionStart'
import { clockRoundsDone, resultFields, totalReps } from '@/domain/workoutResult'
import { clockImage } from '@/data/visuals'
import { useAppData } from '@/lib/store/AppDataProvider'
import { announce, cueCount, cueDone, cueRest, cueWarn, cueWork, setVoiceEnabled, unlockCues, voiceEnabled } from '@/lib/workoutCues'
import { useLocale } from '@/features/shared/useLocale'
import { cn } from '@/lib/utils'
import { readActiveWorkout } from '@/lib/activeWorkout'
import { useWorkoutSession } from './useWorkoutSession'
import { WorkoutConflict } from './WorkoutConflict'
import { FinishSheet, type FinishWorkoutResult, type ResultField } from './FinishSheet'
import { INTERVAL_MARKS, intervalResults, type IntervalMark } from '@/domain/timedBlockResult'
import { IntervalResults } from './IntervalResults'
import { HoldButton, LAND_HIDE, STAGE_CONTROL, STAGE_END, STAGE_FRAME, STAGE_PRIMARY, STAGE_READOUT, LockLayer, Segments, StageBackdrop, StageChip, StageHeader } from './Stage'
import { PunchCounter } from './PunchCounter'
import type { SummaryState } from './WorkoutSummaryScreen'

/**
 * Rundenuhr (Mockup «Rundenuhr im Querformat lesbar»): ein Motor für Runden,
 * Tabata, EMOM, AMRAP und Intervalle (`domain/workoutClock.ts`).
 *
 * Phase, Countdown und Folgeschritt stehen in der Anzeige. Dazu Ton, Vibration und Ansage
 * («Runde acht», «Letzte zehn Sekunden»). Die Uhr rechnet gegen die Wanduhr:
 * nach Neuladen oder im Hintergrund stimmt sie weiter. Bildschirm bleibt an.
 *
 * Schläge zählen per Mikrofon nur im Vorschaubau und als «Schätzung».
 */
type Preset = keyof typeof CLOCK_PRESETS
const PRESETS = Object.keys(CLOCK_PRESETS) as Preset[]
const clockNameKey = (preset: Preset) => ['e2mom', 'e3mom', 'fortime', 'stopwatch', 'countdown'].includes(preset) ? `atmosphereWorkout.preset.${preset}` : `workout.clock.preset.${preset}`
const PATH = '/plan/uhr'

interface ClockData {
  spec: ClockSpec
  preset: Preset
  amrapRounds: number
  punches: number[]
  /** Keeps wall-clock training time separate from the adjustable interval position. */
  actualStartedAt?: number
  intervalTasks?: string[]
  intervalMarks?: Partial<Record<number, IntervalMark>>
  /** Rückweg in den Player, wenn aus einer geplanten Einheit gestartet. */
  back?: string | null
}

/** Welche Ergebnisfelder der Abschluss je Uhrform abfragt. */
const RESULT_FIELDS: Record<ClockSpec['kind'], ResultField[]> = {
  rounds: ['rounds'],
  tabata: ['rounds', 'repsPerRound'],
  emom: ['rounds', 'repsPerRound'],
  amrap: ['rounds', 'repsPerRound', 'extraReps'],
  intervals: ['rounds', 'distanceM'],
  fortime: ['extraReps'],
  countdown: [],
}

export function ClockScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const navigate = useNavigate()
  const { logFreeSession } = useAppData()
  // Aus dem Player gestartet: Intervalle der geplanten Einheit, Rückweg, Plantext.
  const [params] = useSearchParams()
  const location = useLocation()
  const setupIntervalTasks = (location.state as { intervalTasks?: string[] } | null)?.intervalTasks
  const back = safeBack((readActiveWorkout()?.data as ClockData | undefined)?.back ?? params.get('back'))
  const planText = params.get('plan')?.slice(0, 200) ?? null
  const selectedPreset = params.get('preset')
  const fallbackPreset = Number(params.get('rounds')) > 0 && Number(params.get('workS')) > 0 ? 'intervals' : 'boxing'
  const [preset, setPreset] = useState<Preset>(isClockPreset(selectedPreset) ? selectedPreset : fallbackPreset)
  const [spec, setSpec] = useState<ClockSpec>(() => {
    const defaults = CLOCK_PRESETS[preset]
    const value = (key: keyof typeof CLOCK_LIMITS) => params.has(key) ? Number(params.get(key)) : defaults[key]
    return normalizeClock({ kind: defaults.kind, workS: value('workS'), restS: value('restS'), rounds: value('rounds'), warnS: value('warnS'), prepS: value('prepS') })
  })
  const title = params.get('label')?.trim().slice(0, 80) || t(clockNameKey(preset))
  const run = useWorkoutSession({ kind: 'clock', title, path: PATH, autoStart: false, parentPath: back })
  const data = (run.workout?.data as ClockData | null) ?? null
  const active = data ? normalizeClock(data.spec) : null
  const elapsed = run.workout ? workoutElapsedS(run.workout, run.now) : 0
  const state = active ? clockAt(active, elapsed) : null
  const actualElapsed = run.workout && data?.actualStartedAt != null
    ? workoutElapsedS({ ...run.workout, startedAt: data.actualStartedAt }, run.now)
    : elapsed
  const activeClock = active?.kind === 'fortime'
    ? Math.min(active.workS || Infinity, Math.max(0, elapsed - active.prepS))
    : actualElapsed
  const prev = useRef<ClockState | null>(null)
  const [voice, setVoice] = useState(voiceEnabled)
  const [finishing, setFinishing] = useState(false)
  const [locked, setLocked] = useState(false)
  const isWorkInterval = state?.phase?.kind === 'work' && !state.done && active?.kind === 'emom'
  const taskRound = state?.round ?? 0
  const task = isWorkInterval ? data?.intervalTasks?.[taskRound - 1] : null
  const timeCapReached = active?.kind === 'fortime' && state?.done === true
  const intervals = intervalResults(data?.intervalTasks ?? [], data?.intervalMarks ?? {}, taskRound)

  // Signale beim Übergang zwischen zwei Anzeigen.
  useEffect(() => {
    if (!state || !active) return
    const before = prev.current
    prev.current = state
    if (!before || run.workout?.pausedAt != null || document.hidden) return
    for (const cue of clockCues(before, state)) {
      if (cue.kind === 'count') cueCount()
      if (cue.kind === 'warn') {
        cueWarn()
        announce({ lastSeconds: active.warnS }, t('workout.clock.say.warn', { count: active.warnS }), locale)
      }
      if (cue.kind === 'phase' && cue.phase === 'work') {
        cueWork()
        if (active.kind === 'amrap' || cue.round === 1) announce({ phrase: 'go' }, t('workout.clock.say.go'), locale)
        else if (cue.round === active.rounds) announce({ phrase: 'lastRound' }, t('workout.clock.say.lastRound'), locale)
        else announce({ round: cue.round }, t('workout.clock.say.round', { n: cue.round }), locale)
      }
      if (cue.kind === 'phase' && cue.phase === 'rest') {
        cueRest()
        announce({ phrase: 'rest' }, t('workout.clock.say.rest'), locale)
      }
      if (cue.kind === 'done') {
        cueDone()
        announce({ phrase: 'done' }, t('workout.clock.say.done'), locale)
      }
    }
  })

  const start = () => {
    unlockCues(locale)
    run.start({ spec: normalizeClock(spec), preset, amrapRounds: 0, punches: [], actualStartedAt: Date.now(), back, intervalTasks: spec.kind === 'emom' ? setupIntervalTasks : undefined } satisfies ClockData)
  }
  const setField = (k: keyof typeof CLOCK_LIMITS, v: number) => setSpec((s) => ({ ...s, [k]: v }))
  const pick = (p: Preset) => {
    setPreset(p)
    setSpec(CLOCK_PRESETS[p])
  }
  const markInterval = (mark: IntervalMark) => {
    if (!data || !task) return
    run.updateData<ClockData>((current) => ({ ...(current ?? data), intervalMarks: { ...current?.intervalMarks, [taskRound]: mark } }))
  }
  const skip = () => {
    // Zum Ende der laufenden Phase springen: den Start um die Restzeit vorziehen.
    if (state?.phase) run.shiftStart(state.remainingS * 1000)
  }
  const save = (rpe: number, extra?: FinishWorkoutResult) => {
    if (!run.workout || !active) return
    const durationMin = Math.max(1, Math.min(600, Math.round(activeClock / 60)))
    const result = extra?.result ?? null
    const rounds = result?.rounds ?? (oneClockRound(active.kind) && active.kind !== 'amrap' || back === '/plan/frei' && active.kind !== 'amrap' ? null : clockRoundsDone(active, state, data?.amrapRounds ?? 0))
    const reps = result ? totalReps(result) : null
    // Aus dem Player: die Einheit trägt dort die Last — hier kein zweiter Tagebucheintrag.
    if (!back && !logFreeSession({ day: new Date().toISOString().slice(0, 10), title: run.workout.title, durationMin, rpe, kind: 'endurance', result: result ? resultFields(result) : rounds == null ? undefined : { rounds }, note: extra?.note })) return false
    if (back) {
      const fromWorkout = { durationMin, rpe, distanceM: result?.distanceM ?? null, rounds, reps, elapsedS: Math.floor(activeClock), timeCapReached, outcome: extra?.outcome, intervals: intervals.length ? intervals : undefined }
      run.returnToPlan(fromWorkout)
      navigate(back, { state: { fromWorkout } })
      return
    }
    run.clear()
    const s: SummaryState = { title: run.workout.title, kind: 'clock', durationMin, rpe, hr: null, summary: null, distanceM: result?.distanceM ?? null, rounds, reps, elapsedS: Math.floor(activeClock), timeCapReached, back: '/plan' }
    navigate('/plan/fertig', { state: s })
  }

  // Aus «Training starten» (`go=1`): gleich loslegen, die Uhr füllt den Schirm.
  // Ton und Sprache gibt das System erst nach dem ersten Tipp frei — jeder
  // Tipp auf die Bühne holt das nach (`unlockCues`).
  const autoGo = useRef(params.get('go') === '1')
  useEffect(() => {
    if (!autoGo.current || run.conflict) return
    autoGo.current = false
    if (!run.workout) start()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.workout, run.conflict])

  // --- Einstellen ---------------------------------------------------------------
  if (!run.workout) {
    const total = clockTotalS(spec)
    const num = (k: keyof typeof CLOCK_LIMITS, label: string, seconds: boolean) => (
      <label className="block text-[13px]">
        <span className="label-tag">{label}</span>
        <input
          type="number"
          inputMode="numeric"
          min={k === 'workS' && spec.kind === 'fortime' ? 0 : CLOCK_LIMITS[k].min}
          max={CLOCK_LIMITS[k].max}
          value={spec[k]}
          onChange={(e) => setField(k, Number(e.target.value))}
          data-testid={`clock-${k}`}
          className="mt-1.5 block min-h-12 w-full rounded-md border border-line bg-surface px-3 text-[18px]"
        />
        {seconds && <span className="mt-1 block text-[12px] text-ink-muted">{formatClock(spec[k])}</span>}
      </label>
    )
    return (
      <div data-testid="clock-setup">
        <Link to={back ?? '/plan'} className="mb-2 inline-flex min-h-11 items-center gap-1 text-[13px] text-accent-text"><X size={16} aria-hidden />{t('workout.close')}</Link>
        <h1 className="font-display text-[34px] leading-none font-bold">{t('workout.clock.title')}</h1>
        <p className="mt-1 text-[14px] text-ink-secondary">{t('workout.clock.intro')}</p>
        {planText && <p className="mt-3 rounded-xl border border-accent px-3 py-2 text-[13px]" data-testid="clock-plan">{t('workout.fromPlan', { text: planText })}</p>}
        {run.conflict && <div className="mt-4"><WorkoutConflict other={run.conflict} onReplace={start} /></div>}
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={t('workout.clock.presets')}>
          {PRESETS.map((p) => (
            <button key={p} type="button" aria-pressed={p === preset} onClick={() => pick(p)} data-testid={`clock-preset-${p}`} className={cn('min-h-11 rounded-pill border px-4 text-[14px]', p === preset ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface')}>
              {t(clockNameKey(p))}
            </button>
          ))}
        </div>
        <div className="mineral-surface mt-4 grid grid-cols-2 gap-3 rounded-2xl border border-line p-4">
          {num('workS', t(spec.kind === 'fortime' ? 'atmosphereWorkout.capInput' : oneClockRound(spec.kind) ? 'workout.clock.total' : 'workout.clock.work'), true)}
          {!oneClockRound(spec.kind) && spec.kind !== 'emom' && num('restS', t('workout.clock.rest'), true)}
          {!oneClockRound(spec.kind) && num('rounds', t('workout.clock.rounds'), false)}
          {num('warnS', t('workout.clock.warn'), false)}
          {num('prepS', t('workout.clock.prep'), true)}
        </div>
        <p className="mt-3 text-[13px] text-ink-secondary">{total == null ? t('atmosphereWorkout.noCap') : t('workout.clock.totalTime', { time: formatClock(total) })}</p>
        <label className="mt-3 flex min-h-11 items-center gap-3 text-[14px]">
          <input type="checkbox" checked={voice} onChange={(e) => { setVoice(e.target.checked); setVoiceEnabled(e.target.checked) }} className="size-5" data-testid="clock-voice" />
          {t('workout.voice')}
        </label>
        <div className="terra-workout-launch mt-6">
          <button type="button" onClick={start} disabled={!!run.conflict} data-testid="clock-start" className="flex min-h-16 w-full items-center justify-center gap-2 rounded-pill bg-accent text-[19px] font-semibold text-accent-ink disabled:opacity-45">
            <Play size={20} aria-hidden />{t('workout.start')}
          </button>
        </div>
      </div>
    )
  }

  // --- Läuft (Vollbild, Ansatz A) ---------------------------------------------------
  const paused = run.workout.pausedAt != null
  const roundDisplay = active && !oneClockRound(active.kind)
  const phaseLabel = state?.done && active?.kind === 'fortime' ? t('atmosphereWorkout.capReached')
    : !state || state.done ? t('workout.clock.done')
    : state.phase?.kind === 'prep' ? t('workout.clock.prep')
    : state.phase?.kind === 'rest' ? t('workout.clock.restPhase')
    : active?.kind === 'amrap' ? t('workout.clock.amrapLabel')
    : roundDisplay ? t('workout.clock.round', { n: state.round })
    : t(clockNameKey(data?.preset ?? preset))
  const roundsDone = active ? clockRoundsDone(active, state, data?.amrapRounds ?? 0) : 0
  const punches = (data?.punches ?? []).reduce((a, b) => a + (b ?? 0), 0)
  // Was nach dieser Phase kommt, klein unter der Zahl.
  const then = !state || state.done || !active ? null : state.phase?.kind === 'work' && active.restS > 0 && state.round < active.rounds ? t('stage.thenRest', { time: formatClock(active.restS) }) : state.phase?.kind === 'rest' || state.phase?.kind === 'prep' ? t('stage.thenWork', { time: formatClock(active.workS) }) : null
  // «+10 s»: die laufende Phase verlängern, nie über ihren Anfang hinaus.
  const rewindMs = state?.phase && active?.kind !== 'fortime' ? Math.min(10_000, Math.max(0, (elapsed - state.phase.startS) * 1000)) : 0
  return (
    <div data-testid="clock-run" data-interval-task={task ? true : undefined} data-phase={state?.done ? 'done' : state?.warn ? 'warn' : state?.phase?.kind} onPointerDown={() => unlockCues()} className={STAGE_FRAME}>
      <StageBackdrop image={clockImage(data?.preset)} />
      {/* Kopf (A5/A6): ✕, Gesamtzeit oben mittig, Sperre. Ton und Stimme stellt man vor dem Start bzw. unter Mehr → Einstellungen. */}
      <StageHeader onClose="/plan" closeLabel={t('workout.minimize')} elapsedS={actualElapsed} totalTestId="clock-elapsed" onLock={() => setLocked(true)} locked={locked || finishing} />
      <p className={cn('mt-2 truncate text-center text-[13px] text-ink-secondary', LAND_HIDE)}>{run.workout.title}{state && !state.done && active && clockTotalS(active) != null ? ` · ${t('stage.left', { time: formatClock(Math.max(0, state.totalS - state.elapsedS)) })}` : ''}</p>
      {roundDisplay && active && <Segments className={cn('mt-3', LAND_HIDE)} total={active.rounds} done={state?.done ? active.rounds : Math.max(0, (state?.round ?? 1) - 1)} current={state && state.phase?.kind !== 'prep' && !state.done ? state.round - 1 : null} />}
      <div className="terra-stage-center">
        <p className="terra-stage-phase" data-testid="clock-phase">{phaseLabel}</p>
        {(() => {
          const shown = formatClock(active?.kind === 'fortime' && state?.phase?.kind !== 'prep' ? Math.floor(activeClock) : state?.done ? 0 : (state?.remainingS ?? 0))
          // Saira Condensed, schmal genug für «12:00» auf dem Telefon; kurze Zeiten noch größer.
          return (
            <p className={cn(STAGE_READOUT, shown.length > 5 && 'terra-stage-readout--long')} data-testid="clock-time" aria-live="off">
              {shown}
            </p>
          )
        })()}
        {state?.warn && <p className="text-[20px] font-semibold text-energy">{t('workout.clock.lastSeconds', { count: active?.warnS ?? 10 })}</p>}
        {paused && <p className="mt-2 text-[16px] font-semibold" data-testid="clock-paused">{t('workout.paused')}</p>}
        {planText && <p className={cn('max-w-full break-words text-sm text-ink-secondary', LAND_HIDE)}>{planText}</p>}
        {then && !paused && active?.workS !== 0 && <p className="text-[15px] text-ink-secondary" data-testid="clock-then">{then}</p>}
      </div>
      <div className={cn('flex gap-2', LAND_HIDE)}>
        {roundDisplay && active && <StageChip value={`${Math.min(active.rounds, Math.max(state?.round ?? 0, roundsDone))}/${active.rounds}`} label={t('stage.round')} testId="clock-chip-round" />}
        {active?.kind === 'amrap' && <StageChip value={String(data?.amrapRounds ?? 0)} label={t('stage.rounds')} testId="clock-chip-round" />}
        {punches > 0 && <StageChip value={String(punches)} label={t('stage.punches')} />}
      </div>
      {task && <div className="my-2 rounded-xl border border-line px-3 py-2" inert={locked || finishing} data-testid="clock-interval-task">
        <p aria-live="polite" className="break-words text-sm font-semibold">{task}</p>
        <div className="mt-1 flex flex-wrap gap-1">
          {INTERVAL_MARKS.map((mark) => <button key={mark} type="button" aria-pressed={data?.intervalMarks?.[taskRound] === mark}
            onClick={() => markInterval(mark)}
            data-testid={`clock-interval-${mark}`} className={cn('min-h-11 rounded-pill border px-3 text-sm', data?.intervalMarks?.[taskRound] === mark ? 'border-accent bg-accent text-accent-ink' : 'border-line')}>
            {t(`atmosphereWorkout.intervalStatus.${mark}`)}
          </button>)}
        </div>
      </div>}
      <div className={cn('mt-2 grid grid-cols-2 gap-2.5', LAND_HIDE)} inert={locked || finishing}>
        {active?.kind === 'amrap' && !state?.done && (
          <button type="button" onClick={() => data && run.setData({ ...data, amrapRounds: data.amrapRounds + 1 })} data-testid="clock-amrap-round" className={cn(STAGE_CONTROL, 'col-span-2')}>
            {t('workout.clock.amrapTap', { n: data?.amrapRounds ?? 0 })}
          </button>
        )}
        {planMode(import.meta.env?.VITE_TRAINING_PLAN) === 'preview' && data && <PunchCounter running={!paused && !state?.done && state?.phase?.kind === 'work'} round={state?.round ?? 0} counts={data.punches} onCount={(round, n) => { const punches = [...data.punches]; punches[round] = n; run.setData({ ...data, punches }) }} />}
      </div>
      <div className="terra-stage-footer" inert={locked || finishing}>
        {state?.done ? (
          <button type="button" onClick={() => setFinishing(true)} data-testid="clock-finish" className={STAGE_PRIMARY}>{t('workout.finish')}</button>
        ) : (
          <>
            <div className="terra-stage-transport">
              <button type="button" onClick={() => run.rewind(rewindMs)} disabled={rewindMs <= 0} aria-label={t('stage.plus10')} data-testid="clock-rewind" className={STAGE_CONTROL}><span className="flex flex-col items-center leading-none"><RotateCcw size={16} aria-hidden /><span className="mt-1">+10 s</span></span></button>
              <button type="button" onClick={() => (paused ? run.resume() : run.pause())} aria-label={paused ? t('workout.resume') : t('workout.pause')} data-testid="clock-pause" className={STAGE_CONTROL} data-primary-control="true">
                {paused ? <Play size={23} aria-hidden /> : <Pause size={23} aria-hidden />}
              </button>
              {/* AMRAP hat eine Phase — «Weiter» hiesse beenden; der Platz bleibt frei (höchstens sechs Bedienelemente). */}
              {active && oneClockRound(active.kind) && state?.phase?.kind !== 'prep' ? <span className="size-16" /> : <button type="button" onClick={skip} aria-label={t('workout.clock.skip')} data-testid="clock-skip" className={STAGE_CONTROL}><SkipForward size={22} aria-hidden /></button>}
            </div>
            {paused ? (
              <button type="button" onClick={() => setFinishing(true)} data-testid="clock-finish" className={STAGE_PRIMARY}>{t('workout.finish')}</button>
            ) : (
              <HoldButton onDone={() => { run.pause(); setFinishing(true) }} testId="clock-finish-hold" className={STAGE_END}>
                {t('stage.holdToFinish')}
              </HoldButton>
            )}
          </>
        )}
      </div>
      {locked && <LockLayer onUnlock={() => setLocked(false)} />}
      {finishing && active && (
        <FinishSheet
          title={run.workout.title}
          stats={[{ label: t('stage.duration'), value: formatClock(activeClock), testId: 'finish-stat-duration' }, ...(punches > 0 ? [{ label: t('stage.punches'), value: String(punches) }] : [])]}
          fields={RESULT_FIELDS[active.kind]}
          initial={active.kind === 'amrap' || (roundDisplay && back !== '/plan/frei') ? { rounds: roundsDone } : undefined}
          measured={active.kind === 'amrap' || (roundDisplay && back !== '/plan/frei') ? ['rounds'] : []}
          scoring={back === '/plan/frei' ? { capReached: timeCapReached } : undefined}
          details={intervals.length > 0 ? <IntervalResults intervals={intervals} /> : undefined}
          onSave={save}
          onDiscard={() => { if (back) run.returnToPlan(); else run.clear(); navigate(back ?? '/plan') }}
          onCancel={() => setFinishing(false)}
        />
      )}
    </div>
  )
}

export default ClockScreen
