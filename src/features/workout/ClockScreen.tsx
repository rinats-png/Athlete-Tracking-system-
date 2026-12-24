import { useEffect, useId, useRef, useState } from 'react'
import { CheckedNumberInput } from '@/components/ui/CheckedNumberInput'
import { lockedUnitPath } from '@/domain/selfMadePlan'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Pause, Play, RotateCcw, SkipForward, X } from 'lucide-react'
import { CLOCK_LIMITS, clockAt, clockCues, clockPhases, countsUp, formatClock, isTapped, legTimes, normalizeClock, parseSteps, tapProgress, totalRounds, type ClockSpec, type ClockState } from '@/domain/workoutClock'
import { workoutElapsedS } from '@/domain/activeWorkout'
import { planMode } from '@/domain/planMode'
import { safeBack } from '@/domain/sessionStart'
import { clockPrefill, clockRoundsDone, type ClockLog } from '@/domain/clockResult'
import { resultFields, totalReps, type WorkoutResult } from '@/domain/workoutResult'
import { countAction, EMPTY_FIGHT, fightNote, hasFight, parseFight, sideInRound, type FightSetup } from '@/domain/fightLog'
import { clockFormat, clockMethod, CLOCK_TIMERS } from '@/data/clockFormats'
import { MethodClassInfo } from '@/features/shared/MethodClassInfo'
import { clockImage } from '@/data/visuals'
import { useAppData } from '@/lib/store/AppDataProvider'
import { announce, cueCount, cueDone, cueRest, cueWarn, cueWork, setVoiceEnabled, unlockCues, voiceEnabled } from '@/lib/workoutCues'
import { useLocale } from '@/features/shared/useLocale'
import { cn } from '@/lib/utils'
import { readActiveWorkout } from '@/lib/activeWorkout'
import { useTypedNumbers } from './useTypedNumbers'
import { useWorkoutSession } from './useWorkoutSession'
import { WorkoutConflict } from './WorkoutConflict'
import { FinishSheet, type ResultField } from './FinishSheet'
import { HoldButton, LAND_BIG, LAND_HIDE, LockLayer, Segments, STAGE_BTN, STAGE_HOLD, STAGE_SCENE, STAGE_COL, StageBackdrop, type StagePhase, StageChip, StageHeader, StagePortal, StageRing } from './Stage'
import { PunchCounter } from './PunchCounter'
import { ClockFormats, clockPresetIds, FightFields, selectableClockIds } from './ClockFormats'
import type { SummaryState } from './WorkoutSummaryScreen'
import { localDay } from '@/domain/diary'
import { painRecently } from '@/domain/adaptation'
import { clockStartBlock } from '@/domain/clockGuard'
import { painKnownHere } from '@/features/plan/PainUnknownNote'
import { useLockBlocks } from '@/features/plan/useLockBlocks'
import { ClockGuardPanel, NO_ANSWERS } from './ClockGuardPanel'

/**
 * Rundenuhr (Mockup «Rundenuhr im Querformat lesbar»): ein Motor für Runden,
 * Tabata, EMOM, AMRAP und Intervalle (`domain/workoutClock.ts`).
 *
 * Die Farbe sagt die Phase, ohne hinzusehen: grün Arbeit, dunkel Pause, gelb
 * die letzten Sekunden einer Runde. Dazu Ton, Vibration und Ansage
 * («Runde acht», «Letzte zehn Sekunden»). Die Uhr rechnet gegen die Wanduhr:
 * nach Neuladen oder im Hintergrund stimmt sie weiter. Bildschirm bleibt an.
 *
 * ZEIT IST NICHT ARBEIT: «Weiter» mitten in der Arbeit beendet die Runde, ohne
 * sie als geschafft zu zählen und ohne die Dauer aufzublähen. Lief die Uhr
 * ungesehen über mehrere Phasen (Bildschirm gesperrt), bittet der Abschluss,
 * die Runden zu prüfen. Wiederholungen trägt nie die Uhr ein.
 *
 * Schläge zählen per Mikrofon nur im Vorschaubau und als «Schätzung».
 */
type Preset = string
const PATH = '/plan/uhr'

interface ClockData extends ClockLog {
  spec: ClockSpec
  preset: Preset
  /** Ältere Zwischenstände: angetippte AMRAP-Runden (heute `taps`). */
  amrapRounds?: number
  punches: number[]
  /** Laufzeit der Uhr bei jedem Tipp (Lauf und Station im Wechsel). */
  splits?: number[]
  /** Übersprungene Zeit in ms: gehört nicht zur Trainingsdauer. */
  skipMs?: number
  /** Zuletzt gesehene Phase, und ob dazwischen Phasen ungesehen abliefen. */
  seen?: number
  unseen?: boolean
  fight?: FightSetup
  actions?: number[]
  /** Rückweg in den Player, wenn aus einer geplanten Einheit gestartet. */
  back?: string | null
}

/** Phase für den Lichtschein der Bühne: grün Arbeit, bernstein letzte Sekunden, sonst ruhig. */
const phaseOf = (s: ClockState | null): StagePhase =>
  !s || s.done ? 'done' : s.warn ? 'warn' : s.phase?.kind === 'work' ? 'work' : s.phase?.kind === 'prep' ? 'prep' : 'rest'

/** Welche Ergebnisfelder der Abschluss je Uhrform abfragt. */
const RESULT_FIELDS: Record<ClockSpec['kind'], ResultField[]> = {
  rounds: ['rounds'],
  tabata: ['rounds', 'repsPerRound'],
  emom: ['rounds', 'repsPerRound'],
  amrap: ['rounds', 'repsPerRound', 'extraReps'],
  intervals: ['rounds', 'distanceM'],
  forTime: ['rounds', 'repsPerRound', 'extraReps'],
  ladder: ['rounds', 'extraReps'],
}

/** Platz in der Notiz der Einheit (`logFreeSession`: «frei:Titel · …», 200 Zeichen). */
const NOTE_ROOM = 200 - 'frei:'.length

export function ClockScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const navigate = useNavigate()
  const { logFreeSession, trainingBlocks, data: profileData } = useAppData()
  // Aus dem Player gestartet: Intervalle der geplanten Einheit, Rückweg, Plantext.
  const [params] = useSearchParams()
  const back = safeBack((readActiveWorkout()?.data as ClockData | undefined)?.back ?? params.get('back'))
  const planText = params.get('plan')?.slice(0, 200) ?? null
  const fromPlan = Number(params.get('rounds')) > 0 && Number(params.get('workS')) > 0
  // Aus der Suche: ein Format vorwählen, aber nur eines, das dieser Bau zur Wahl stellt.
  const wanted = params.get('format') ?? ''
  const first: Preset = fromPlan ? 'intervals' : selectableClockIds().includes(wanted) ? (wanted as Preset) : 'rounds'
  const [preset, setPreset] = useState<Preset>(first)
  const [spec, setSpec] = useState<ClockSpec>(() =>
    fromPlan
      ? normalizeClock({ ...CLOCK_TIMERS.intervals, rounds: Number(params.get('rounds')), workS: Number(params.get('workS')), restS: Math.max(0, Number(params.get('restS')) || 0) })
      : clockFormat(first)?.spec ?? CLOCK_TIMERS[first] ?? CLOCK_TIMERS.rounds,
  )
  const title = t(`workout.clock.preset.${preset}`)
  const [stepsText, setStepsText] = useState(() => spec.steps?.join(', ') ?? '')
  const [fight, setFight] = useState<FightSetup>(EMPTY_FIGHT)
  const run = useWorkoutSession({ kind: 'clock', title, path: PATH, autoStart: false, parentPath: back })
  const data = (run.workout?.data as ClockData | null) ?? null
  const active = data ? normalizeClock(data.spec) : null
  const elapsed = run.workout ? workoutElapsedS(run.workout, run.now) : 0
  const state = active ? clockAt(active, elapsed) : null
  const taps = data?.taps ?? data?.amrapRounds ?? 0
  const log: ClockLog = { taps, confirmed: data?.confirmed ?? {}, skipped: data?.skipped ?? [] }
  // Trainierte Zeit: ohne Übersprungenes, und nach dem Ende läuft sie nicht weiter.
  const trainedS = Math.max(0, (state ? Math.min(elapsed, state.totalS) : elapsed) - (data?.skipMs ?? 0) / 1000)
  const patchData = (part: Partial<ClockData>, activity = true) => run.mergeData(part, activity)
  const prev = useRef<ClockState | null>(null)
  const [voice, setVoice] = useState(voiceEnabled)
  const [finishing, setFinishing] = useState(false)
  const [locked, setLocked] = useState(false)

  // Phasen, die niemand gesehen hat (gesperrt, andere App): im Abschluss nachfragen statt behaupten.
  const phaseNow = state ? (state.done ? state.phaseIndex + 1 : state.phaseIndex) : null
  const seen = data?.seen ?? null
  useEffect(() => {
    if (phaseNow == null || phaseNow === seen) return
    run.mergeData({ seen: phaseNow, ...(phaseNow - (seen ?? 0) > 1 ? { unseen: true } : {}) }, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phaseNow, seen])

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
        announce({ lastSeconds: active.warnS }, t('workout.clock.say.warn', { count: active.warnS }), locale)
      }
      if (cue.kind === 'phase' && cue.phase === 'work') {
        cueWork()
        if (isTapped(active.kind) || cue.round === 1) announce({ phrase: 'go' }, t('workout.clock.say.go'), locale)
        else if (cue.round === totalRounds(active)) announce({ phrase: 'lastRound' }, t('workout.clock.say.lastRound'), locale)
        else announce({ round: cue.round }, t('workout.clock.say.round', { n: cue.round }), locale)
      }
      if (cue.kind === 'phase' && cue.phase === 'rest') {
        cueRest()
        announce({ phrase: 'rest' }, t('workout.clock.say.rest'), locale)
      }
      if (cue.kind === 'phase' && cue.phase === 'cooldown') cueRest()
      if (cue.kind === 'done') {
        cueDone()
        announce({ phrase: 'done' }, t('workout.clock.say.done'), locale)
      }
    }
  })

  const isFight = spec.kind === 'rounds' || clockFormat(preset)?.group === 'combat'
  // Startsperre einzelner Vorlagen: sitzt hier, weil auch `go=1` und «Einheit ersetzen» direkt starten.
  const guard = clockFormat(preset)?.guard ?? null
  const lockBlocks = useLockBlocks()
  const [answers, setAnswers] = useState(NO_ANSWERS)
  const guardBox = useRef<HTMLDivElement>(null)
  const guardId = useId()
  const startBlock = () => {
    const today = localDay()
    return clockStartBlock(guard, { birthDate: profileData.profile.birthDate, today, painRecent: painRecently(lockBlocks, today), painKnown: painKnownHere(), ...answers })
  }
  const start = () => {
    if (startBlock()) {
      guardBox.current?.scrollIntoView({ block: 'center' })
      guardBox.current?.focus({ preventScroll: true })
      return
    }
    // Vor jedem Start neu bestätigen.
    setAnswers(NO_ANSWERS)
    unlockCues(locale)
    const steps = isTapped(spec.kind) && stepsText.trim() ? parseSteps(stepsText) : spec.steps
    run.start({ spec: normalizeClock({ ...spec, steps }), preset, taps: 0, confirmed: {}, skipped: [], skipMs: 0, seen: 0, punches: [], ...(isFight && hasFight(fight) ? { fight } : {}), actions: [], back } satisfies ClockData)
  }
  const setField = (k: keyof typeof CLOCK_LIMITS, v: number) => setSpec((s) => ({ ...s, [k]: v }))
  const typed = useTypedNumbers(setField)
  const pick = (p: Preset) => {
    typed.reset()
    setPreset(p)
    setAnswers(NO_ANSWERS)
    const next = clockFormat(p)?.spec ?? CLOCK_TIMERS[p] ?? CLOCK_TIMERS.rounds
    setSpec(next)
    setStepsText(next.steps?.join(', ') ?? '')
  }
  // Zum Ende der laufenden Phase springen: den Start um die Restzeit vorziehen
  // und die Restzeit merken, damit sie nicht als trainiert gilt.
  const jump = (part: Partial<ClockData>) => {
    if (!state?.phase || state.done) return
    const ms = state.remainingS * 1000
    patchData({ ...part, skipMs: (data?.skipMs ?? 0) + ms, seen: state.phaseIndex + 1 })
    run.shiftStart(ms)
  }
  const skip = () => {
    const early = state?.phase?.kind === 'work' && !active?.openWork && log.confirmed?.[state.round] == null
    jump(early && state ? { skipped: [...(data?.skipped ?? []), state.round] } : {})
  }
  // Die Arbeit dieser Runde ist geschafft: Sprint endet damit, bei EMOM läuft die Minute weiter.
  const confirm = () => {
    if (!state?.phase || state.phase.kind !== 'work' || !active) return
    const used = Math.round((state.elapsedS - state.phase.startS) * 10) / 10
    const confirmed = { ...log.confirmed, [state.round]: used }
    if (active.openWork) jump({ confirmed })
    else patchData({ confirmed })
  }
  const rewind = (ms: number) => {
    patchData({ skipMs: (data?.skipMs ?? 0) - ms })
    run.rewind(ms)
  }
  const legNote = (() => {
    if (!active?.legs || !data?.splits?.length) return null
    const legs = legTimes(data.splits, active.prepS)
    // Viele Runden sprengen die Notiz: dann die Summe je Art.
    const show = (list: number[]) => (active.rounds > 6 ? `Σ ${formatClock(Math.round(list.reduce((a, b) => a + b, 0)))}` : list.map((x) => formatClock(Math.round(x))).join(', '))
    return [t('workout.clock.note.run', { times: show(legs.run) }), legs.station.length > 0 ? t('workout.clock.note.station', { times: show(legs.station) }) : null].filter(Boolean).join(' · ')
  })()
  const tap = () => {
    if (!active) return
    patchData({ taps: taps + 1, ...(active.legs ? { splits: [...(data?.splits ?? []), elapsed] } : {}) })
    if (tapProgress(active, taps + 1).finished) {
      run.pause()
      setFinishing(true)
    }
  }
  const untap = () => patchData({ taps: taps - 1, ...(data?.splits ? { splits: data.splits.slice(0, taps - 1) } : {}) })
  const autoNote = !active ? '' : [
    legNote,
    active.steps ? t(active.sides === 'each' ? 'workout.clock.note.stepsEach' : 'workout.clock.note.steps', { steps: active.steps.join('-') }) : null,
    // «Auf Zeit»: die Zeit ist nur dann das Ergebnis, wenn alles geschafft ist; das Tagebuch kennt nur ganze Minuten.
    active.kind === 'forTime' && tapProgress(active, taps).finished ? t('workout.clock.note.time', { time: formatClock(Math.floor(Math.max(0, Math.min(elapsed, state?.totalS ?? elapsed) - active.prepS))) }) : null,
    fightNote(parseFight(data?.fight), data?.actions ?? [], {
      side: (x) => t(`workout.clock.fight.side.${x}`),
      opponent: (o, kg) => `${t(`workout.clock.fight.opponent.${o}`)}${kg != null ? ` ${kg.toLocaleString(locale)} kg` : ''}`,
      actions: (n, per) => `${t('workout.clock.fight.total', { n })}${per ? ` (${per})` : ''}`,
    }) || null,
  ].filter((x) => x != null).join(' · ')
  /** Wohin das Ergebnis geht: zurück in den Player, wenn er es annimmt; sonst ins Trainingslog. */
  const home = back && !lockedUnitPath(back, trainingBlocks, planMode(import.meta.env?.VITE_TRAINING_PLAN)) ? back : null
  const save = (rpe: number, extra?: { result: WorkoutResult; note: string }) => {
    if (!run.workout || !active) return
    const durationMin = Math.min(600, Math.max(1, Math.round(trainedS / 60)))
    const result = extra?.result ?? null
    const rounds = result?.rounds ?? clockRoundsDone(active, state, taps, log)
    const reps = result ? totalReps(result) : null
    const note = [autoNote, extra?.note.trim()].filter(Boolean).join(' · ')
    // Aus dem Player: die Einheit trägt dort die Last — hier kein zweiter Tagebucheintrag.
    if (!home && !logFreeSession({ day: localDay(), title: run.workout.title, durationMin, rpe, kind: 'endurance', result: result ? resultFields(result) : { rounds }, note })) return
    run.clear()
    if (home) {
      navigate(home, { state: { fromWorkout: { durationMin, rpe, distanceM: result?.distanceM ?? null, rounds, reps, note } } })
      return
    }
    const s: SummaryState = { title: run.workout.title, kind: 'clock', durationMin, movingS: Math.round(trainedS), rpe, hr: null, summary: null, distanceM: result?.distanceM ?? null, rounds, reps, back: '/plan' }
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
    // Leiter: ohne Stufen und ohne Angabe zur Seite wäre die Summe zweideutig.
    const ready = spec.legs || spec.openWork ? Number.isInteger(spec.metres ?? 0) && (spec.metres ?? 0) <= 10_000 : spec.kind !== 'ladder' || (spec.sides != null && parseSteps(stepsText).length > 0)
    const blocked = startBlock()
    const total = clockPhases(spec).reduce((s, p) => s + p.durationS, 0)
    const num = (k: keyof typeof CLOCK_LIMITS, label: string, seconds: boolean) => (
      <label className="block text-[13px]">
        <span className="label-tag">{label}</span>
        <CheckedNumberInput
          whole
          required
          min={k === 'workS' && spec.kind === 'intervals' ? 2 : CLOCK_LIMITS[k].min}
          max={CLOCK_LIMITS[k].max}
          value={typed.shown(k, spec[k] ?? CLOCK_LIMITS[k].min)}
          onValue={(v) => typed.type(k, v)}
          data-testid={`clock-${k}`}
          className="mt-1.5 block min-h-12 w-full rounded-md border border-line bg-surface px-3 text-[18px]"
        />
        {seconds && Number.isInteger(typed.shown(k, 0)) && <span className="mt-1 block text-[12px] text-ink-muted">{formatClock(spec[k] ?? 0)}</span>}
      </label>
    )
    return (
      <div data-testid="clock-setup">
        <Link to={back ?? '/plan'} className="mb-2 inline-flex min-h-11 items-center gap-1 text-[13px] text-accent-text"><X size={16} aria-hidden />{t('workout.close')}</Link>
        <h1 className="font-display text-[34px] leading-none font-semibold">{t('workout.clock.title')}</h1>
        <p className="mt-1 text-[14px] text-ink-secondary">{t('workout.clock.intro')}</p>
        {planText && <p className="mt-3 rounded-xl border border-accent px-3 py-2 text-[13px]" data-testid="clock-plan">{t('workout.fromPlan', { text: planText })}</p>}
        {run.conflict && <div className="mt-4"><WorkoutConflict other={run.conflict} onReplace={start} /></div>}
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={t('workout.clock.presets')}>
          {clockPresetIds().map((p) => (
            <button key={p} type="button" aria-pressed={p === preset} onClick={() => pick(p)} data-testid={`clock-preset-${p}`} className={cn('min-h-11 rounded-pill border px-4 text-[14px]', p === preset ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface')}>
              {t(`workout.clock.preset.${p}`)}
            </button>
          ))}
        </div>
        <ClockFormats preset={preset} planned={fromPlan && preset === 'intervals'} onPick={pick} />
        <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-surface p-4">
          {num('workS', t(spec.kind === 'amrap' ? 'workout.clock.total' : isTapped(spec.kind) || spec.openWork ? 'workout.clock.cap' : 'workout.clock.work'), true)}
          {!isTapped(spec.kind) && spec.kind !== 'emom' && num('restS', t('workout.clock.rest'), true)}
          {spec.kind !== 'amrap' && spec.kind !== 'ladder' && num('rounds', t(spec.blocks ? 'workout.clock.roundsPerBlock' : 'workout.clock.rounds'), false)}
          {spec.kind === 'intervals' || spec.blocks != null ? <>
            {num('blocks', t('workout.clock.blocks'), false)}
            {num('blockRestS', t('workout.clock.blockRest'), true)}
          </> : null}
          {num('warnS', t('workout.clock.warn'), false)}
          {spec.kind === 'intervals' && num('cooldownS', t('workout.clock.cooldown'), true)}
          {spec.kind === 'intervals' && (
            <label className="col-span-2 flex min-h-11 items-center gap-3 text-[14px]">
              <input type="checkbox" checked={spec.openWork === true} onChange={(e) => setSpec((s) => ({ ...s, openWork: e.target.checked || undefined }))} data-testid="clock-openWork" className="size-5 shrink-0" />
              {t('workout.clock.openWork')}
            </label>
          )}
          {(spec.legs || (spec.kind === 'intervals' && spec.openWork)) && (
            <label className="block text-[13px]">
              <span className="label-tag">{t(spec.legs ? 'workout.clock.runMetres' : 'workout.clock.sprintMetres')}</span>
              <CheckedNumberInput whole value={spec.metres ?? null} onValue={(x) => setSpec((s) => ({ ...s, metres: x ?? undefined }))} min={0} max={10000} step={100} data-testid="clock-metres" className="mt-1.5 block min-h-12 w-full rounded-md border border-line bg-surface px-3 text-[18px]" />
            </label>
          )}
          {isTapped(spec.kind) && !spec.legs && (
            <label className="col-span-2 block text-[13px]">
              <span className="label-tag">{t(spec.kind === 'ladder' ? 'workout.clock.steps' : 'workout.clock.stations')}</span>
              <input value={stepsText} inputMode="text" maxLength={80} placeholder="5, 7, 8" onChange={(e) => setStepsText(e.target.value)} data-testid="clock-steps" className="mt-1.5 block min-h-12 w-full rounded-md border border-line bg-surface px-3 text-[18px]" />
            </label>
          )}
          {spec.kind === 'ladder' && (
            <div className="col-span-2" role="radiogroup" aria-label={t('workout.clock.sides.label')}>
              <span className="label-tag">{t('workout.clock.sides.label')}</span>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                {(['total', 'each'] as const).map((k) => (
                  <button key={k} type="button" role="radio" aria-checked={spec.sides === k} onClick={() => setSpec((x) => ({ ...x, sides: k }))} data-testid={`clock-sides-${k}`} className={cn('min-h-11 rounded-md border px-3 text-[14px]', spec.sides === k ? 'border-accent bg-accent text-accent-ink' : 'border-line')}>{t(`workout.clock.sides.${k}`)}</button>
                ))}
              </div>
            </div>
          )}
        </div>
        {isFight && <FightFields value={fight} onChange={setFight} />}
        <p className="mt-3 text-[13px] text-ink-secondary" data-testid="clock-total">{t(countsUp(spec) ? 'workout.clock.totalMax' : 'workout.clock.totalTime', { time: formatClock(total) })}</p>
        <label className="mt-3 flex min-h-11 items-center gap-3 text-[14px]">
          <input type="checkbox" checked={voice} onChange={(e) => { setVoice(e.target.checked); setVoiceEnabled(e.target.checked) }} className="size-5" data-testid="clock-voice" />
          {t('workout.voice')}
        </label>
        {guard && <ClockGuardPanel ref={guardBox} id={guardId} guard={guard} block={blocked} painKnown={painKnownHere()} value={answers} onChange={setAnswers} />}
        <div className="sticky bottom-[calc(var(--bottom-nav-h,0px)+env(safe-area-inset-bottom)+0.75rem)] z-[55] mt-6">
          <button type="button" onClick={start} disabled={!!run.conflict || !ready || typed.open || blocked != null} aria-describedby={guard ? guardId : undefined} data-testid="clock-start" className="k-action flex min-h-16 w-full items-center justify-center gap-2 text-[19px] font-semibold disabled:opacity-45">
            <Play size={20} aria-hidden />{t('workout.start')}
          </button>
        </div>
      </div>
    )
  }

  // --- Läuft (Vollbild, Ansatz A) ---------------------------------------------------
  const paused = run.workout.pausedAt != null
  const resting = state?.phase != null && !state.done && state.phase.kind !== 'work'
  const phaseLabel = !state || state.done ? t('workout.clock.done') : state.phase?.kind === 'prep' ? t('workout.clock.prep') : state.phase?.kind === 'rest' ? t('workout.clock.restPhase') : state.phase?.kind === 'cooldown' ? t('workout.clock.cooldownPhase') : active?.kind === 'amrap' ? t('workout.clock.amrapLabel') : active && isTapped(active.kind) ? run.workout.title : t('workout.clock.round', { n: state.round })
  const total = active ? totalRounds(active) : 0
  const roundsDone = active ? clockRoundsDone(active, state, taps, log) : 0
  const prefill = active ? clockPrefill(active, state, log) : null
  const tapped = active != null && isTapped(active.kind)
  const progress = tapped && active ? tapProgress(active, taps) : null
  const working = state?.phase?.kind === 'work' && !state.done
  const side = working && state ? sideInRound(parseFight(data?.fight).side, state.round) : null
  const actions = data?.actions ?? []
  const counting = parseFight(data?.fight).count
  // Höchstens sechs Bedienelemente: wo während der Arbeit getippt wird, weicht «+10 s».
  // Und eine gestoppte Zeit («auf Zeit») darf niemand zurückdrehen.
  const tapping = counting || (active != null && countsUp(active)) || active?.kind === 'emom'
  const up = active != null && countsUp(active) && working
  const punches = (data?.punches ?? []).reduce((a, b) => a + (b ?? 0), 0)
  // Was nach dieser Phase kommt, klein unter der Zahl.
  const next = active && state && !state.done ? clockPhases(active)[state.phaseIndex + 1] ?? null : null
  const then = !next ? null : next.kind === 'work' ? (active && countsUp(active) ? null : t('stage.thenWork', { time: formatClock(next.durationS) })) : next.kind === 'rest' ? t('stage.thenRest', { time: formatClock(next.durationS) }) : t('workout.clock.thenCooldown', { time: formatClock(next.durationS) })
  const hint = [
    prefill && prefill.open.length > 0 ? t('workout.clock.openMinutes', { list: prefill.open.join(', ') }) : null,
    data?.unseen && !tapped ? t('workout.clock.checkRounds') : null,
    (data?.skipped?.length ?? 0) > 0 && !tapped ? t('workout.clock.cutShort', { list: [...new Set(data?.skipped)].join(', ') }) : null,
  ].filter((x) => x != null).join(' ')
  // «+10 s»: die laufende Phase verlängern, nie über ihren Anfang hinaus.
  const rewindMs = state?.phase ? Math.min(10_000, Math.max(0, (elapsed - state.phase.startS) * 1000)) : 0
  const method = clockMethod(data?.preset)
  const headline = `${run.workout.title}${state && !state.done ? ` · ${t('stage.left', { time: formatClock(Math.max(0, state.totalS - state.elapsedS)) })}` : ''}`
  return (
    <StagePortal>
    <div data-testid="clock-run" data-phase={state?.done ? 'done' : state?.warn ? 'warn' : state?.phase?.kind} onPointerDown={() => unlockCues()} className={STAGE_SCENE}>
      <StageBackdrop image={clockImage(data?.preset)} phase={paused ? null : phaseOf(state)} />
      {/* Kopf (A5/A6): ✕, Gesamtzeit oben mittig, Sperre. Ton und Stimme stellt man vor dem Start bzw. unter Mehr → Einstellungen. */}
      <StageHeader onClose="/plan" closeLabel={t('workout.minimize')} elapsedS={elapsed} totalTestId="clock-elapsed" onLock={() => setLocked(true)} />
      <p className={cn('mt-2 line-clamp-2 text-center text-[14px] leading-snug text-ink-secondary hyphens-auto [overflow-wrap:break-word]', clockFormat(data?.preset)?.guard && 'shrink-0', LAND_HIDE)} title={headline}>{headline}</p>
      {/* Einordnung der laufenden Methode: während der Uhr nur der Name (höchstens sechs Bedienelemente), in Pause und am Ende mit Quellen. */}
      {method && (paused || state?.done
        ? <MethodClassInfo name={t(`workout.clock.preset.${data?.preset}`)} method={method} planned={data?.preset === 'intervals' && (fromPlan || !!back)} testId="clock-run-class" className={cn('mt-1 shrink-0 text-center', STAGE_COL, LAND_HIDE)} />
        : <p className={cn('mt-1 shrink-0 text-center text-[12.5px] text-ink-muted', LAND_HIDE)} data-testid="clock-run-class">{t(`method.class.${method.klass}`)}</p>)}
      {/* Abbruchzeichen bleiben die ganze Uhr über stehen: kein Sprung der Tasten zwischen Runde und Pause.
          Im niedrigen Querformat ist nur in Pause und Vorlauf Platz dafür. */}
      {clockFormat(data?.preset)?.guard && !state?.done && <p className={cn('mt-1 shrink-0 text-center text-[12.5px] text-ink-secondary', STAGE_COL, resting || paused ? '[@media(orientation:landscape)_and_(max-height:540px)]:max-w-none' : LAND_HIDE)} data-testid="clock-run-stop">{t('prep.warningSigns')} {t('workout.clock.guard.alsoPain')}</p>}
      {active && !tapped && <Segments className={cn('mt-3', STAGE_COL, LAND_HIDE)} total={total} done={state?.done ? total : Math.max(0, (state?.round ?? 1) - 1)} current={state && state.phase?.kind !== 'prep' && !state.done ? state.round - 1 : null} />}
      {/* Ring: Anteil der verbleibenden Phase (Dauer bekannt), Endpunkt folgt dem Wert; ohne Phase nur die Glasscheibe.
          Bedienung im Ringfeld: +10 s links unten, Pause am Fuß der Scheibe, Weiter rechts unten. */}
      <StageRing
        fraction={state?.phase && !state.done && state.phase.durationS > 0 ? Math.min(1, state.remainingS / state.phase.durationS) : null}
        className={cn('my-auto shrink-0', !state?.done && 'kt-ring-lift')}
        controls={state?.done ? null : <>
          {!tapping && <button type="button" onClick={() => rewind(rewindMs)} disabled={rewindMs <= 0} aria-label={t('stage.plus10')} data-testid="clock-rewind" className={cn(STAGE_BTN, 'kt-at-start size-14 text-[13px] font-semibold', LAND_HIDE)}><span className="flex flex-col items-center leading-none"><RotateCcw size={15} aria-hidden /><span className="mt-1">+10 s</span></span></button>}
          <button type="button" onClick={() => (paused ? run.resume() : run.pause())} aria-label={paused ? t('workout.resume') : t('workout.pause')} data-testid="clock-pause" className={cn(STAGE_BTN, 'kt-at-bottom size-[4.5rem]', LAND_HIDE)}>
            {paused ? <Play size={30} fill="currentColor" aria-hidden /> : <Pause size={30} fill="currentColor" aria-hidden />}
          </button>
          {/* Angetippte Formen haben eine Arbeitsphase — «Weiter» hiesse beenden; die Ecke bleibt frei (höchstens sechs Bedienelemente). */}
          {!(tapped && working) && <button type="button" onClick={skip} aria-label={t('workout.clock.skip')} data-testid="clock-skip" className={cn(STAGE_BTN, 'kt-at-end size-14', LAND_HIDE)}><SkipForward size={22} aria-hidden /></button>}
        </>}
      >
        <p className={cn('text-[19px] leading-tight font-semibold', state?.warn ? 'text-[var(--warning)]' : 'text-accent-text')} data-testid="clock-phase">{phaseLabel}</p>
        <p className={cn('k-value mt-2 text-ink', LAND_BIG)} data-testid="clock-time" aria-live="off">
          {formatClock(state?.done ? 0 : up && state?.phase ? Math.floor(state.elapsedS - state.phase.startS) : (state?.remainingS ?? 0))}
        </p>
        {state?.warn && <p className="mt-1 text-[14px] font-semibold text-[var(--warning)]">{t('workout.clock.lastSeconds', { count: active?.warnS ?? 10 })}</p>}
        {side && <p className="mt-1 text-[14px] text-ink-secondary" data-testid="clock-side">{t(`workout.clock.fight.side.${side}`)}</p>}
        {paused && <p className="mt-1 text-[14px] font-semibold text-ink-secondary" data-testid="clock-paused">{t('workout.paused')}</p>}
        {then && !paused && <p className={cn('mt-1 text-[14px] text-ink-secondary', LAND_HIDE)} data-testid="clock-then">{then}</p>}
      </StageRing>
      <div className={cn('mt-4 flex shrink-0 gap-2', STAGE_COL, LAND_HIDE)}>
        {active && !tapped && <StageChip value={`${Math.min(total, state?.round ?? 0)}/${total}`} label={t('stage.round')} testId="clock-chip-round" />}
        {tapped && active && progress && <StageChip value={active.kind === 'amrap' ? String(progress.rounds) : `${progress.rounds}/${active.kind === 'ladder' ? (active.steps?.length ?? 0) : active.rounds}`} label={t(active.kind === 'ladder' ? 'workout.clock.stepsDone' : 'stage.rounds')} testId="clock-chip-round" />}
        {progress?.stepReps != null && <StageChip value={`${progress.stepReps}`} label={t(active?.sides === 'each' ? 'workout.clock.nowEach' : 'workout.clock.now')} testId="clock-now" />}
        {progress?.reps != null && <StageChip value={String(progress.repsPerSide ?? progress.reps)} label={t(progress.repsPerSide != null ? 'workout.clock.doneEach' : 'workout.clock.doneReps')} testId="clock-reps" />}
        {punches > 0 && <StageChip value={String(punches)} label={t('stage.punches')} />}
      </div>
      <div className={cn('mt-2 grid shrink-0 grid-cols-2 gap-2.5', STAGE_COL, LAND_HIDE)}>
        {tapped && active && progress && !state?.done && state?.phase?.kind !== 'prep' && (
          <div className="col-span-2 flex gap-2.5">
            {taps > 0 && <button type="button" onClick={untap} aria-label={t('workout.clock.untap')} data-testid="clock-untap" className="kt-chip min-h-16 w-16 text-[22px] font-semibold text-ink">−1</button>}
            <button type="button" disabled={progress.finished} onClick={tap} data-testid={active.kind === 'amrap' && !active.steps ? 'clock-amrap-round' : 'clock-tap'} className="kt-chip min-h-16 flex-1 text-[18px] font-semibold text-ink disabled:opacity-45">
              {active.legs ? t(progress.station === 0 ? 'workout.clock.tapRun' : 'workout.clock.tapStation') : active.steps ? t(active.kind === 'ladder' ? 'workout.clock.tapStep' : 'workout.clock.tapStation') : t('workout.clock.amrapTap', { n: progress.rounds })}
            </button>
          </div>
        )}
        {active && (active.openWork || active.kind === 'emom') && working && state && (
          <button type="button" disabled={log.confirmed?.[state.round] != null} onClick={confirm} data-testid="clock-confirm" className="kt-chip col-span-2 min-h-16 text-[18px] font-semibold text-ink disabled:opacity-45">
            {t(active.openWork ? 'workout.clock.sprintDone' : log.confirmed?.[state.round] != null ? 'workout.clock.minuteTicked' : 'workout.clock.minuteDone')}
          </button>
        )}
        {counting && !state?.done && state != null && state.round > 0 && (
          <div className="col-span-2 flex gap-2.5">
            {(actions[state.round - 1] ?? 0) > 0 && <button type="button" onClick={() => patchData({ actions: countAction(actions, state.round, -1) })} aria-label={t('workout.clock.fight.less')} data-testid="clock-action-minus" className="kt-chip min-h-14 w-14 text-[20px] font-semibold text-ink">−1</button>}
            <button type="button" onClick={() => patchData({ actions: countAction(actions, state.round, 1) })} data-testid="clock-action" className="kt-chip min-h-14 flex-1 text-[16px] font-semibold text-ink">{t('workout.clock.fight.tap', { n: actions[state.round - 1] ?? 0 })}</button>
          </div>
        )}
        {planMode(import.meta.env?.VITE_TRAINING_PLAN) === 'preview' && data && !tapped && !counting && <PunchCounter running={!paused && !state?.done && state?.phase?.kind === 'work'} round={state?.round ?? 0} counts={data.punches} onCount={(round, n) => { const punches = [...data.punches]; punches[round] = n; run.setData({ ...data, punches }) }} />}
      </div>
      <div className={cn('mt-2 shrink-0', STAGE_COL, LAND_HIDE)}>
        {state?.done || paused ? (
          <button type="button" onClick={() => setFinishing(true)} data-testid="clock-finish" className="k-action mt-2 min-h-14 w-full text-[17px] font-semibold">{t('workout.finish')}</button>
        ) : (
          <HoldButton onDone={() => { run.pause(); setFinishing(true) }} testId="clock-finish-hold" className={STAGE_HOLD}>
            {t('stage.holdToFinish')}
          </HoldButton>
        )}
      </div>
      {locked && <LockLayer onUnlock={() => setLocked(false)} />}
      {finishing && active && (
        <FinishSheet
          title={run.workout.title}
          stats={[{ label: t('stage.duration'), value: formatClock(trainedS), testId: 'finish-stat-duration' }, ...(punches > 0 ? [{ label: t('stage.punches'), value: String(punches) }] : [])]}
          fields={active.legs ? ['rounds', 'distanceM'] : RESULT_FIELDS[active.kind]}
          initial={prefill ?? { rounds: roundsDone }}
          // «Gemessen» nur, was die Uhr oder ein Tipp wirklich belegt.
          measured={data?.unseen && !tapped ? [] : ['rounds']}
          hint={hint || null}
          noteMax={Math.max(20, Math.min(150, NOTE_ROOM - (back ? 80 : run.workout.title.length) - (autoNote ? autoNote.length + 3 : 0) - 3))}
          onSave={save}
          onDiscard={() => { run.clear(); navigate(back ?? '/plan') }}
          onCancel={() => setFinishing(false)}
        />
      )}
    </div>
    </StagePortal>
  )
}

export default ClockScreen
