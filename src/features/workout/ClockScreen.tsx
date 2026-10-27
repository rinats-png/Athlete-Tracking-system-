import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Pause, Play, RotateCcw, SkipForward, Volume2, VolumeX, X } from 'lucide-react'
import { CLOCK_LIMITS, CLOCK_PRESETS, clockAt, clockCues, clockPhases, formatClock, normalizeClock, type ClockSpec, type ClockState } from '@/domain/workoutClock'
import { workoutElapsedS, measuredMinutes } from '@/domain/activeWorkout'
import { planMode } from '@/domain/planMode'
import { safeBack } from '@/domain/sessionStart'
import { clockRoundsDone, resultFields, totalReps, type WorkoutResult } from '@/domain/workoutResult'
import { clockImage } from '@/data/visuals'
import { useAppData } from '@/lib/store/AppDataProvider'
import { cueCount, cueDone, cueRest, cueWarn, cueWork, setVoiceEnabled, speak, unlockCues, voiceEnabled } from '@/lib/workoutCues'
import { useLocale } from '@/features/shared/useLocale'
import { cn } from '@/lib/utils'
import { readActiveWorkout } from '@/lib/activeWorkout'
import { useWorkoutSession } from './useWorkoutSession'
import { WorkoutConflict } from './WorkoutConflict'
import { FinishSheet, type ResultField } from './FinishSheet'
import { HoldButton, LAND_BIG, LAND_HIDE, LockButton, LockLayer, Segments, StageBackdrop, StageChip } from './Stage'
import { PunchCounter } from './PunchCounter'
import type { SummaryState } from './WorkoutSummaryScreen'

/**
 * Rundenuhr (Mockup «Rundenuhr im Querformat lesbar»): ein Motor für Runden,
 * Tabata, EMOM, AMRAP und Intervalle (`domain/workoutClock.ts`).
 *
 * Die Farbe sagt die Phase, ohne hinzusehen: grün Arbeit, dunkel Pause, gelb
 * die letzten Sekunden einer Runde. Dazu Ton, Vibration und Ansage
 * («Runde acht», «Letzte zehn Sekunden»). Die Uhr rechnet gegen die Wanduhr:
 * nach Neuladen oder im Hintergrund stimmt sie weiter. Bildschirm bleibt an.
 *
 * Schläge zählen per Mikrofon nur im Vorschaubau und als «Schätzung».
 */
type Preset = keyof typeof CLOCK_PRESETS
const PRESETS: Preset[] = ['boxing', 'mma', 'grappling', 'tabata', 'emom', 'amrap', 'intervals']
const PATH = '/plan/uhr'

interface ClockData {
  spec: ClockSpec
  preset: Preset
  amrapRounds: number
  punches: number[]
  /** Rückweg in den Player, wenn aus einer geplanten Einheit gestartet. */
  back?: string | null
}

/** Phasenfarbe über dem abgedunkelten Bild: grün Arbeit, dunkel Pause, bernstein letzte Sekunden. */
const phaseTint = (s: ClockState | null) =>
  !s || s.done ? 'rgba(11,16,14,.94)' : s.warn ? 'rgba(58,42,14,.93)' : s.phase?.kind === 'work' ? 'rgba(20,90,71,.9)' : s.phase?.kind === 'rest' ? 'rgba(11,16,14,.92)' : 'rgba(17,28,36,.92)'

/** Welche Ergebnisfelder der Abschluss je Uhrform abfragt. */
const RESULT_FIELDS: Record<ClockSpec['kind'], ResultField[]> = {
  rounds: ['rounds'],
  tabata: ['rounds', 'repsPerRound'],
  emom: ['rounds', 'repsPerRound'],
  amrap: ['rounds', 'repsPerRound', 'extraReps'],
  intervals: ['rounds', 'distanceM'],
}

export function ClockScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const navigate = useNavigate()
  const { logFreeSession } = useAppData()
  // Aus dem Player gestartet: Intervalle der geplanten Einheit, Rückweg, Plantext.
  const [params] = useSearchParams()
  const back = safeBack((readActiveWorkout()?.data as ClockData | undefined)?.back ?? params.get('back'))
  const planText = params.get('plan')?.slice(0, 200) ?? null
  const fromPlan = Number(params.get('rounds')) > 0 && Number(params.get('workS')) > 0
  const [preset, setPreset] = useState<Preset>(fromPlan ? 'intervals' : 'boxing')
  const [spec, setSpec] = useState<ClockSpec>(() =>
    fromPlan
      ? normalizeClock({ ...CLOCK_PRESETS.intervals, rounds: Number(params.get('rounds')), workS: Number(params.get('workS')), restS: Math.max(0, Number(params.get('restS')) || 0) })
      : CLOCK_PRESETS.boxing,
  )
  const title = t(`workout.clock.preset.${preset}`)
  const run = useWorkoutSession({ kind: 'clock', title, path: PATH, autoStart: false })
  const data = (run.workout?.data as ClockData | null) ?? null
  const active = data ? normalizeClock(data.spec) : null
  const elapsed = run.workout ? workoutElapsedS(run.workout, run.now) : 0
  const state = active ? clockAt(active, elapsed) : null
  const prev = useRef<ClockState | null>(null)
  const [voice, setVoice] = useState(voiceEnabled)
  const [finishing, setFinishing] = useState(false)
  const [locked, setLocked] = useState(false)

  // Signale beim Übergang zwischen zwei Anzeigen.
  useEffect(() => {
    if (!state || !active) return
    const before = prev.current
    prev.current = state
    if (!before || run.workout?.pausedAt != null) return
    for (const cue of clockCues(before, state)) {
      if (cue.kind === 'count') cueCount()
      if (cue.kind === 'warn') {
        cueWarn()
        speak(t('workout.clock.say.warn', { count: active.warnS }), locale)
      }
      if (cue.kind === 'phase' && cue.phase === 'work') {
        cueWork()
        speak(active.kind === 'amrap' ? t('workout.clock.say.go') : t('workout.clock.say.round', { n: cue.round }), locale)
      }
      if (cue.kind === 'phase' && cue.phase === 'rest') {
        cueRest()
        speak(t('workout.clock.say.rest'), locale)
      }
      if (cue.kind === 'done') {
        cueDone()
        speak(t('workout.clock.say.done'), locale)
      }
    }
  })

  const start = () => {
    unlockCues()
    run.start({ spec: normalizeClock(spec), preset, amrapRounds: 0, punches: [], back } satisfies ClockData)
  }
  const setField = (k: keyof typeof CLOCK_LIMITS, v: number) => setSpec((s) => ({ ...s, [k]: v }))
  const pick = (p: Preset) => {
    setPreset(p)
    setSpec(CLOCK_PRESETS[p])
  }
  const skip = () => {
    // Zum Ende der laufenden Phase springen: den Start um die Restzeit vorziehen.
    if (state?.phase) run.shiftStart(state.remainingS * 1000)
  }
  const save = (rpe: number, extra?: { result: WorkoutResult; note: string }) => {
    if (!run.workout || !active) return
    const durationMin = measuredMinutes(run.workout, Date.now())
    const result = extra?.result ?? null
    const rounds = result?.rounds ?? clockRoundsDone(active, state, data?.amrapRounds ?? 0)
    const reps = result ? totalReps(result) : null
    // Aus dem Player: die Einheit trägt dort die Last — hier kein zweiter Tagebucheintrag.
    if (!back) logFreeSession({ day: new Date().toISOString().slice(0, 10), title: run.workout.title, durationMin, rpe, kind: 'endurance', result: result ? resultFields(result) : { rounds }, note: extra?.note })
    run.clear()
    if (back) {
      navigate(back, { state: { fromWorkout: { durationMin, rpe, distanceM: result?.distanceM ?? null, rounds, reps } } })
      return
    }
    const s: SummaryState = { title: run.workout.title, kind: 'clock', durationMin, rpe, hr: null, summary: null, distanceM: result?.distanceM ?? null, rounds, reps, back: '/plan' }
    navigate('/plan/fertig', { state: s })
  }

  // Aus «Training starten» (`go=1`): gleich loslegen, die Uhr füllt den Schirm.
  // Ton und Sprache gibt das System erst nach dem ersten Tipp frei — jeder
  // Tipp auf die Bühne holt das nach (`unlockCues`).
  const autoGo = useRef(params.get('go') === '1')
  useEffect(() => {
    if (!autoGo.current || run.workout || run.conflict) return
    autoGo.current = false
    start()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.workout, run.conflict])

  // --- Einstellen ---------------------------------------------------------------
  if (!run.workout) {
    const total = clockPhases(spec).reduce((s, p) => s + p.durationS, 0)
    const num = (k: keyof typeof CLOCK_LIMITS, label: string, seconds: boolean) => (
      <label className="block text-[13px]">
        <span className="label-tag">{label}</span>
        <input
          type="number"
          inputMode="numeric"
          min={CLOCK_LIMITS[k].min}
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
              {t(`workout.clock.preset.${p}`)}
            </button>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-surface p-4">
          {num('workS', t(spec.kind === 'amrap' ? 'workout.clock.total' : 'workout.clock.work'), true)}
          {spec.kind !== 'amrap' && spec.kind !== 'emom' && num('restS', t('workout.clock.rest'), true)}
          {spec.kind !== 'amrap' && num('rounds', t('workout.clock.rounds'), false)}
          {num('warnS', t('workout.clock.warn'), false)}
        </div>
        <p className="mt-3 text-[13px] text-ink-secondary">{t('workout.clock.totalTime', { time: formatClock(total) })}</p>
        <label className="mt-3 flex min-h-11 items-center gap-3 text-[14px]">
          <input type="checkbox" checked={voice} onChange={(e) => { setVoice(e.target.checked); setVoiceEnabled(e.target.checked) }} className="size-5" data-testid="clock-voice" />
          {t('workout.voice')}
        </label>
        <div className="sticky bottom-[calc(var(--bottom-nav-h,0px)+env(safe-area-inset-bottom)+0.75rem)] z-[55] mt-6">
          <button type="button" onClick={start} disabled={!!run.conflict} data-testid="clock-start" className="flex min-h-16 w-full items-center justify-center gap-2 rounded-pill bg-accent text-[19px] font-semibold text-accent-ink disabled:opacity-45">
            <Play size={20} aria-hidden />{t('workout.start')}
          </button>
        </div>
      </div>
    )
  }

  // --- Läuft (Vollbild, Ansatz A) ---------------------------------------------------
  const paused = run.workout.pausedAt != null
  const phaseLabel = !state || state.done ? t('workout.clock.done') : state.phase?.kind === 'prep' ? t('workout.clock.prep') : state.phase?.kind === 'rest' ? t('workout.clock.restPhase') : active?.kind === 'amrap' ? t('workout.clock.amrapLabel') : t('workout.clock.round', { n: state.round })
  const roundsDone = active ? clockRoundsDone(active, state, data?.amrapRounds ?? 0) : 0
  const punches = (data?.punches ?? []).reduce((a, b) => a + (b ?? 0), 0)
  // Was nach dieser Phase kommt, klein unter der Zahl.
  const then = !state || state.done || !active ? null : state.phase?.kind === 'work' && active.restS > 0 && state.round < active.rounds ? t('stage.thenRest', { time: formatClock(active.restS) }) : state.phase?.kind === 'rest' || state.phase?.kind === 'prep' ? t('stage.thenWork', { time: formatClock(active.workS) }) : null
  // «+10 s»: die laufende Phase verlängern, nie über ihren Anfang hinaus.
  const rewindMs = state?.phase ? Math.min(10_000, Math.max(0, (elapsed - state.phase.startS) * 1000)) : 0
  return (
    <div data-testid="clock-run" data-phase={state?.done ? 'done' : state?.warn ? 'warn' : state?.phase?.kind} onPointerDown={() => unlockCues()} className="fixed inset-0 z-[60] isolate flex flex-col bg-[#0B100E] px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] text-[#E9EFEB]">
      <StageBackdrop image={clockImage(data?.preset)} tint={phaseTint(state)} />
      <div className="flex items-center justify-between gap-2">
        <Link to="/plan" aria-label={t('workout.minimize')} className="grid size-11 place-items-center rounded-full bg-black/25"><X size={20} aria-hidden /></Link>
        <div className="min-w-0 flex-1 px-1">
          <p className="label-tag truncate !text-[#C8F3DF]">{run.workout.title}</p>
          <p className="text-[12.5px] text-white/70" data-testid="clock-elapsed">{t('workout.clock.elapsed', { time: formatClock(elapsed) })}{state && !state.done ? ` · ${t('stage.left', { time: formatClock(Math.max(0, state.totalS - state.elapsedS)) })}` : ''}</p>
        </div>
        <button type="button" aria-label={t('workout.voice')} aria-pressed={voice} onClick={() => { setVoice(!voice); setVoiceEnabled(!voice) }} className="grid size-11 place-items-center rounded-full bg-black/25">{voice ? <Volume2 size={18} aria-hidden /> : <VolumeX size={18} aria-hidden />}</button>
        <LockButton onLock={() => setLocked(true)} />
      </div>
      {active && active.kind !== 'amrap' && <Segments className={cn('mt-3', LAND_HIDE)} total={active.rounds} done={state?.done ? active.rounds : Math.max(0, (state?.round ?? 1) - 1)} current={state && state.phase?.kind !== 'prep' && !state.done ? state.round - 1 : null} />}
      <div className="my-auto text-center">
        <p className="font-display text-[clamp(30px,9vw,44px)] leading-none font-bold text-[#F7D99A]" data-testid="clock-phase">{phaseLabel}</p>
        {(() => {
          const shown = formatClock(state?.done ? 0 : (state?.remainingS ?? 0))
          // Saira Condensed, schmal genug für «12:00» auf dem Telefon; kurze Zeiten noch größer.
          return (
            <p className={cn('font-display leading-[0.9] font-bold tracking-tight tabular-nums', shown.length <= 4 ? 'text-[clamp(120px,48vw,280px)]' : 'text-[clamp(100px,38vw,260px)]', LAND_BIG)} data-testid="clock-time" aria-live="off">
              {shown}
            </p>
          )
        })()}
        {state?.warn && <p className="text-[20px] font-semibold text-[#F2C46D]">{t('workout.clock.lastSeconds', { count: active?.warnS ?? 10 })}</p>}
        {paused && <p className="mt-2 text-[16px] font-semibold" data-testid="clock-paused">{t('workout.paused')}</p>}
        {then && !paused && <p className={cn('mt-2 text-[15px] text-[#C8F3DF]', LAND_HIDE)} data-testid="clock-then">{then}</p>}
      </div>
      <div className={cn('flex gap-2', LAND_HIDE)}>
        {active && active.kind !== 'amrap' && <StageChip value={`${Math.min(active.rounds, Math.max(state?.round ?? 0, roundsDone))}/${active.rounds}`} label={t('stage.round')} testId="clock-chip-round" />}
        {active?.kind === 'amrap' && <StageChip value={String(data?.amrapRounds ?? 0)} label={t('stage.rounds')} testId="clock-chip-round" />}
        {punches > 0 && <StageChip value={String(punches)} label={t('stage.punches')} />}
        <StageChip value={formatClock(elapsed)} label={t('stage.total')} />
      </div>
      <div className={cn('mt-2 grid grid-cols-2 gap-2.5', LAND_HIDE)}>
        {active?.kind === 'amrap' && !state?.done && (
          <button type="button" onClick={() => data && run.setData({ ...data, amrapRounds: data.amrapRounds + 1 })} data-testid="clock-amrap-round" className="col-span-2 min-h-16 rounded-2xl bg-white/10 text-[18px] font-semibold">
            {t('workout.clock.amrapTap', { n: data?.amrapRounds ?? 0 })}
          </button>
        )}
        {planMode(import.meta.env?.VITE_TRAINING_PLAN) === 'preview' && data && <PunchCounter running={!paused && !state?.done && state?.phase?.kind === 'work'} round={state?.round ?? 0} counts={data.punches} onCount={(round, n) => { const punches = [...data.punches]; punches[round] = n; run.setData({ ...data, punches }) }} />}
      </div>
      <div className={cn('mt-4', LAND_HIDE)}>
        {state?.done ? (
          <button type="button" onClick={() => setFinishing(true)} data-testid="clock-finish" className="min-h-16 w-full rounded-pill bg-[#7FE5B5] text-[18px] font-semibold text-[#08231A]">{t('workout.finish')}</button>
        ) : (
          <>
            <div className="flex items-center justify-between px-4">
              <button type="button" onClick={() => run.rewind(rewindMs)} disabled={rewindMs <= 0} aria-label={t('stage.plus10')} data-testid="clock-rewind" className="grid size-16 place-items-center rounded-full bg-white/12 text-[14px] font-semibold disabled:opacity-40"><span className="flex flex-col items-center leading-none"><RotateCcw size={16} aria-hidden /><span className="mt-1">+10 s</span></span></button>
              <button type="button" onClick={() => (paused ? run.resume() : run.pause())} aria-label={paused ? t('workout.resume') : t('workout.pause')} data-testid="clock-pause" className="grid size-24 place-items-center rounded-full bg-[#E9EFEB] text-[#0B100E]">
                {paused ? <Play size={34} aria-hidden /> : <Pause size={34} aria-hidden />}
              </button>
              <button type="button" onClick={skip} aria-label={t('workout.clock.skip')} data-testid="clock-skip" className="grid size-16 place-items-center rounded-full bg-white/12"><SkipForward size={22} aria-hidden /></button>
            </div>
            {paused ? (
              <button type="button" onClick={() => setFinishing(true)} data-testid="clock-finish" className="mt-4 min-h-14 w-full rounded-pill bg-[#7FE5B5] text-[17px] font-semibold text-[#08231A]">{t('workout.finish')}</button>
            ) : (
              <HoldButton onDone={() => { run.pause(); setFinishing(true) }} testId="clock-finish-hold" className="mt-4 min-h-12 w-full rounded-pill border border-white/25 text-[15px] text-[#C8F3DF]">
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
          stats={[{ label: t('stage.duration'), value: formatClock(elapsed), testId: 'finish-stat-duration' }, ...(punches > 0 ? [{ label: t('stage.punches'), value: String(punches) }] : [])]}
          fields={RESULT_FIELDS[active.kind]}
          initial={{ rounds: roundsDone }}
          measured={['rounds']}
          onSave={save}
          onDiscard={() => { run.clear(); navigate(back ?? '/plan') }}
          onCancel={() => setFinishing(false)}
        />
      )}
    </div>
  )
}

export default ClockScreen
