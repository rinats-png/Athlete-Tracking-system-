import { useEffect, useId, useRef, useState } from 'react'
import { CheckedNumberInput } from '@/components/ui/CheckedNumberInput'
import { lockedUnitPath } from '@/domain/selfMadePlan'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Pause, Play, Plus, Search, SkipForward, Square, User, X } from 'lucide-react'
import { BrandMark } from '@/components/kydon/BrandMark'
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
import { FinishSheet, type SheetDraft, type ResultField } from './FinishSheet'
import { HoldButton, LAND_HIDE, LockLayer, Segments, STAGE_SCENE, STAGE_COL, StageBackdrop, type StagePhase, StageChip, LockButton, STAGE_ICON, StagePortal, StageTotal } from './Stage'
import { ClockDial, type DialMode } from './ClockDial'
import { PunchCounter } from './PunchCounter'
import { ClockFormats, clockPresetIds, FightFields, selectableClockIds } from './ClockFormats'
import type { SummaryState } from './WorkoutSummaryScreen'
import { localDay } from '@/domain/diary'
import { painRecently } from '@/domain/adaptation'
import { clockStartBlock } from '@/domain/clockGuard'
import { painKnownHere } from '@/features/plan/PainUnknownNote'
import { useLockBlocks } from '@/features/plan/useLockBlocks'
import { ClockGuardPanel, NO_ANSWERS } from './ClockGuardPanel'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { PhotoTile } from '@/components/ui/PhotoHero'
import { motivFuer } from '@/data/motive'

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

/** Formatwahl: kompakt, in beiden Listen gleich. */
const presetChip = (on: boolean) => cn('min-h-11 rounded-pill border px-3.5 text-[13.5px] font-medium', on ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface-raised')

/** Ruhige Nebentaste unter der Haupttaste. */
const SOFT = 'flex min-h-13 items-center justify-center gap-2 rounded-pill bg-accent-quiet px-3 text-[0.9375rem] font-semibold text-accent-text disabled:opacity-45 [@media(max-height:680px)]:min-h-12'
const MAIN = 'k-action flex min-h-14 w-full items-center justify-center gap-2 text-[17px] font-semibold disabled:opacity-45 [@media(max-height:680px)]:min-h-12'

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

/** Gerätevorliebe wie die Stange im Satz-Log: kein Datum über den Athleten. */
const PUNCH_KEY = 'kydon.punch'
const readPunchOn = () => {
  try {
    return localStorage.getItem(PUNCH_KEY) === 'on'
  } catch {
    return false
  }
}
const writePunchOn = (on: boolean) => {
  try {
    localStorage.setItem(PUNCH_KEY, on ? 'on' : 'off')
  } catch {
    /* ohne Speicher gilt die Wahl bis zum Neuladen */
  }
}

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
  /** Schlagzählung (Vorschau) wird vor dem Start gewählt; die laufende Uhr zeigt sie nur dann. */
  const [punchOn, setPunchOn] = useState(readPunchOn)
  const [finishing, setFinishing] = useState(false)
  const sheetDraft = useRef<SheetDraft | null>(null)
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
  // Ein zweiter Tipp im selben Moment bucht nicht doppelt.
  const booked = useRef(false)
  /** Wohin das Ergebnis geht: zurück in den Player, wenn er es annimmt; sonst ins Trainingslog. */
  const home = back && !lockedUnitPath(back, trainingBlocks, planMode(import.meta.env?.VITE_TRAINING_PLAN)) ? back : null
  const save = (rpe: number, extra?: { result: WorkoutResult; note: string }) => {
    if (booked.current || !run.workout || !active) return
    booked.current = true
    const durationMin = Math.min(600, Math.max(1, Math.round(trainedS / 60)))
    const result = extra?.result ?? null
    const rounds = result?.rounds ?? clockRoundsDone(active, state, taps, log)
    const reps = result ? totalReps(result) : null
    const note = [autoNote, extra?.note.trim()].filter(Boolean).join(' · ')
    // Aus dem Player: die Einheit trägt dort die Last — hier kein zweiter Tagebucheintrag.
    if (!home && !logFreeSession({ day: localDay(), title: run.workout.title, durationMin, rpe, kind: 'endurance', result: result ? resultFields(result) : { rounds }, note })) {
      // Abgewiesen: nach «Weiter» muss derselbe Knopf noch speichern.
      booked.current = false
      return
    }
    run.clear()
    if (home) {
      navigate(home, { state: { fromWorkout: { durationMin, rpe, distanceM: result?.distanceM ?? null, rounds, reps, note } } })
      return
    }
    const s: SummaryState = { title: run.workout.title, kind: 'clock', durationMin, movingS: Math.round(trainedS), rpe, hr: null, summary: null, distanceM: result?.distanceM ?? null, rounds, reps, back: '/plan' }
    navigate('/plan/fertig', { state: s, replace: true })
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
      <label className="flex min-w-0 flex-col text-[13px]">
        <span className="label-tag">{label}</span>
        <CheckedNumberInput
          whole
          required
          min={k === 'workS' && spec.kind === 'intervals' ? 2 : CLOCK_LIMITS[k].min}
          max={CLOCK_LIMITS[k].max}
          value={typed.shown(k, spec[k] ?? CLOCK_LIMITS[k].min)}
          onValue={(v) => typed.type(k, v)}
          data-testid={`clock-${k}`}
          className="mt-1.5 block min-h-12 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[22px] font-semibold tabular-nums"
        />
        {seconds && Number.isInteger(typed.shown(k, 0)) && <span className="mt-1 block text-[12px] text-ink-muted tabular-nums">{formatClock(spec[k] ?? 0)}</span>}
      </label>
    )
    return (
      <div data-testid="clock-setup" className="mx-auto max-w-xl lg:grid lg:max-w-5xl lg:grid-cols-2 lg:items-start lg:gap-x-8">
        <div>
        <Link to={back ?? '/plan'} className="mb-2 inline-flex min-h-11 items-center gap-1 text-[13px] text-accent-text"><X size={16} aria-hidden />{t('workout.close')}</Link>
        <ScreenHeader eyebrow={t('tr17.timerEyebrow')} title={t('tr17.timerTitle')} intro={t('workout.clock.intro')} />
        {planText && <p className="mt-3 rounded-xl border border-accent px-3 py-2 text-[13px]" data-testid="clock-plan">{t('workout.fromPlan', { text: planText })}</p>}
        {run.conflict && <div className="mt-4"><WorkoutConflict other={run.conflict} onReplace={start} /></div>}
        <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label={t('workout.clock.presets')}>
          {clockPresetIds().map((p) => (
            <button key={p} type="button" aria-pressed={p === preset} onClick={() => pick(p)} data-testid={`clock-preset-${p}`} className={presetChip(p === preset)}>
              {t(`workout.clock.preset.${p}`)}
            </button>
          ))}
        </div>
        <ClockFormats preset={preset} planned={fromPlan && preset === 'intervals'} onPick={pick} />
        <div className="mt-3 grid grid-cols-2 gap-3">
          {(['boxing', 'mma'] as const).map((p) => (
            <PhotoTile key={p} onClick={() => pick(p)} testId={`clock-tile-${p}`} motiv={motivFuer({ sport: p === 'boxing' ? 'boxing' : 'mma', ansicht: 'kachel' })} title={t(`workout.clock.preset.${p}`)} />
          ))}
        </div>
        {guard && <ClockGuardPanel ref={guardBox} id={guardId} guard={guard} block={blocked} painKnown={painKnownHere()} value={answers} onChange={setAnswers} />}
        {/* Gesamtdauer und Start stehen über den Feldern: nichts klebt, nichts wird verdeckt. */}
        <div className="deep-card mt-4 p-5" style={{ background: 'var(--k-sport-hero)' }}>
          <p className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1" data-testid="clock-total">
            <span className="text-[14px] text-ink-secondary">{t(countsUp(spec) ? 'stage.totalMaxLabel' : 'stage.totalLabel')}</span>
            <span className="k-value text-[44px] leading-none whitespace-nowrap tabular-nums">{formatClock(total)}</span>
          </p>
          <button type="button" onClick={start} disabled={!!run.conflict || !ready || typed.open || blocked != null} aria-describedby={guard ? guardId : undefined} data-testid="clock-start" className="k-action mt-4 flex min-h-14 w-full items-center justify-center gap-2 text-[18px] font-semibold disabled:opacity-45">
            {t('tr17.startTimer')}<Play size={20} aria-hidden />
          </button>
          <p className="mt-2 text-center text-[12px] text-ink-secondary">{t('tr17.soundHint')}</p>
          {(!ready || typed.open) && <p className="mt-2 text-center text-[13px] text-ink-secondary">{t('stage.completeBelow')}</p>}
        </div>
        </div>
        <div className="lg:pt-11">
        <h2 className="section-title mt-4">{t('tr17.ownSettings')}</h2>
        <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-4 rounded-[var(--radius-card)] bg-surface-raised p-4 shadow-[var(--elev-1)]">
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
              <input value={stepsText} inputMode="text" maxLength={80} placeholder="5, 7, 8" onChange={(e) => setStepsText(e.target.value)} data-testid="clock-steps" className="mt-1.5 block min-h-12 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[18px]" />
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
        <label className="mt-3 flex min-h-11 items-center gap-3 text-[14px]">
          <input type="checkbox" checked={voice} onChange={(e) => { setVoice(e.target.checked); setVoiceEnabled(e.target.checked) }} className="size-5" data-testid="clock-voice" />
          {t('workout.voice')}
        </label>
        {planMode(import.meta.env?.VITE_TRAINING_PLAN) === 'preview' && !isTapped(spec.kind) && (
          <label className="flex min-h-11 items-center gap-3 text-[14px]">
            <input type="checkbox" checked={punchOn} onChange={(e) => { setPunchOn(e.target.checked); writePunchOn(e.target.checked) }} className="size-5" data-testid="punch-option" />
            {t('workout.punch.enable')}
          </label>
        )}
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
  const hint = [
    prefill && prefill.open.length > 0 ? t('workout.clock.openMinutes', { list: prefill.open.join(', ') }) : null,
    data?.unseen && !tapped ? t('workout.clock.checkRounds') : null,
    (data?.skipped?.length ?? 0) > 0 && !tapped ? t('workout.clock.cutShort', { list: [...new Set(data?.skipped)].join(', ') }) : null,
  ].filter((x) => x != null).join(' ')
  // «+10 s»: die laufende Phase verlängern, nie über ihren Anfang hinaus.
  const rewindMs = state?.phase ? Math.min(10_000, Math.max(0, (elapsed - state.phase.startS) * 1000)) : 0
  const method = clockMethod(data?.preset)
  const headline = `${run.workout.title}${state && !state.done ? ` · ${t('stage.totalLeft', { time: formatClock(Math.max(0, state.totalS - state.elapsedS)) })}` : ''}`
  const kind = state?.done ? 'done' : state?.phase?.kind ?? 'work'
  const mode: DialMode = state?.done ? 'done' : paused ? 'paused' : state?.warn ? 'warn' : kind === 'done' ? 'done' : kind
  // Runde n von m nur für die Formen mit festen Runden; sonst trägt das Phasenwort die Überschrift.
  const rounds = !!state && !state.done && !tapped && (state.phase?.kind === 'work' || state.phase?.kind === 'rest')
  const restPhase = rounds && state?.phase?.kind === 'rest'
  // Ein Sprint mit offenem Ende zählt hoch: dort steht keine «Noch»-Zeit.
  const nextRow = !state || state.done ? null : {
    label: t('stage.next', { phase: t(`stage.ph.${next ? next.kind : 'end'}`) }),
    value: !next ? t('stage.lastPhase') : next.kind === 'work' && active && countsUp(active) ? null : `${formatClock(next.durationS)}${next.durationS >= 60 ? ' min' : ''}`,
    testId: 'clock-then',
  }
  const kuerzel = [profileData.profile.firstName, profileData.profile.lastName].map((n) => [...(n?.trim() ?? '')][0] ?? '').join('').toLocaleUpperCase()
  const tapRow = tapped && active && progress && !state?.done && state?.phase?.kind !== 'prep'
  const confirmRow = !!active && (active.openWork || active.kind === 'emom') && working && !!state
  const finishOpen = () => { run.pause(); setFinishing(true) }
  return (
    <StagePortal label={run.workout.title}>
    <div data-testid="clock-run" data-phase={state?.done ? 'done' : state?.warn ? 'warn' : state?.phase?.kind} data-paused={paused ? 'true' : 'false'} onPointerDown={() => unlockCues()} className={STAGE_SCENE}>
      <StageBackdrop image={clockImage(data?.preset)} phase={paused ? null : phaseOf(state)} />
      {/* Kopf (A5/A6): ✕, Gesamtzeit oben mittig, Sperre. Ton und Stimme stellt man vor dem Start bzw. unter Mehr → Einstellungen. */}
      {/* Entwurf 102: oben die Kopfzeile der App (Marke, Suche, Training, Profil); ✕ und Sperre stehen beim Titel.
          Ton und Stimme stellt man vor dem Start bzw. unter Mehr → Einstellungen. */}
      <header className={cn('relative z-10 -mt-2 flex min-h-[58px] shrink-0 flex-wrap items-center justify-between gap-x-2', STAGE_COL, LAND_HIDE)}>
        <BrandMark size={30} />
        <div className="ml-auto flex gap-0.5">
          <Link to="/suche" aria-label={t('search.open')} className="header-orb grid size-[44px] place-items-center rounded-full"><Search size={20} aria-hidden /></Link>
          <Link to="/plan" aria-label={t('nav.athletePlan')} className="header-orb grid size-[44px] place-items-center rounded-full"><Plus size={20} aria-hidden /></Link>
          <Link to="/profil" aria-label={t('nav.short.dockProfile')} className="grid size-[44px] place-items-center rounded-full">
            <span aria-hidden className="grid size-[36px] place-items-center rounded-full bg-[#143D2F] text-[12px] font-bold text-white">{kuerzel || <User size={18} />}</span>
          </Link>
        </div>
      </header>
      <div className={cn('flex shrink-0 flex-col pt-5 [@media(max-height:680px)]:pt-1 [@media(orientation:landscape)_and_(max-height:540px)]:my-auto', STAGE_COL, clockFormat(data?.preset)?.guard && (resting || paused) && 'kt-guarded')}>
        {/* Abbruchzeichen bleiben die ganze Uhr über stehen: kein Sprung der Tasten zwischen Runde und Pause.
            Im niedrigen Querformat ist nur in Pause und Vorlauf Platz dafür. */}
        {clockFormat(data?.preset)?.guard && !state?.done && <p className={cn('mb-1 shrink-0 text-[12.5px] leading-snug text-ink-secondary', !(resting || paused) && LAND_HIDE)} data-testid="clock-run-stop">{t('prep.warningSigns')} {t('workout.clock.guard.alsoPain')}</p>}
        <div className="min-w-0">
        <p className="eyebrow">
          {t('stage.kicker')} / {restPhase ? <span data-testid="clock-phase">{phaseLabel}</span> : t(`stage.ph.${kind}`)}
        </p>
        <h2 className="k-h1 mt-1 text-[var(--title)] hyphens-auto [overflow-wrap:break-word]">
          {rounds && state ? <>
            {restPhase ? <span>{t('workout.clock.round', { n: state.round })}</span> : <span data-testid="clock-phase">{phaseLabel}</span>}
            {' '}<span>{t('stage.ofRounds', { total })}</span>
          </> : <span data-testid="clock-phase">{phaseLabel}</span>}
        </h2>
        <p className="hidden text-[13px] text-ink-secondary [@media(orientation:landscape)_and_(max-height:540px)]:block" data-testid="clock-elapsed-quer">{t('stage.passed')} <StageTotal seconds={elapsed} testId="clock-elapsed-zahl" compact /></p>
        </div>
        {/* Sperre und Schliessen sitzen leise in den Ecken der Karte (Entwurf 102): sie verschieben den Timer nicht. */}
        <div className="kt-corners relative mt-[18px] [@media(max-height:600px)]:mt-2">
          <div className="kt-corner left-1"><LockButton onLock={() => setLocked(true)} /></div>
          <div className="kt-corner right-1"><Link to="/plan" aria-label={t('workout.minimize')} data-testid="clock-close" className={STAGE_ICON}><X size={20} aria-hidden /></Link></div>
          {/* Ring: Anteil der verbleibenden Phase (Dauer bekannt); ohne Phase nur die Spur. */}
          <ClockDial
            mode={mode}
            fraction={state?.phase && !state.done && state.phase.durationS > 0 ? state.remainingS / state.phase.durationS : null}
            time={formatClock(state?.done ? 0 : up && state?.phase ? Math.floor(state.elapsedS - state.phase.startS) : (state?.remainingS ?? 0))}
            label={state?.done ? t('stage.ph.done') : paused ? <span data-testid="clock-paused">{t('workout.paused')}</span> : state?.warn ? t('workout.clock.lastSeconds', { count: active?.warnS ?? 10 }) : up ? t('stage.elapsed') : t('stage.remaining')}
            next={state?.done ? { label: t('stage.duration'), value: formatClock(trainedS) } : nextRow}
          >
            {side && <p className="mt-1 text-[14px] text-ink-secondary" data-testid="clock-side">{t(`workout.clock.fight.side.${side}`)}</p>}
          </ClockDial>
        </div>
        {(progress || punches > 0) && (
          <div className={cn('mt-2.5 flex gap-2', LAND_HIDE)}>
            {tapped && active && progress && <StageChip value={active.kind === 'amrap' ? String(progress.rounds) : `${progress.rounds}/${active.kind === 'ladder' ? (active.steps?.length ?? 0) : active.rounds}`} label={t(active.kind === 'ladder' ? 'workout.clock.stepsDone' : 'stage.rounds')} testId="clock-chip-round" />}
            {progress?.stepReps != null && <StageChip value={`${progress.stepReps}`} label={t(active?.sides === 'each' ? 'workout.clock.nowEach' : 'workout.clock.now')} testId="clock-now" />}
            {progress?.reps != null && <StageChip value={String(progress.repsPerSide ?? progress.reps)} label={t(progress.repsPerSide != null ? 'workout.clock.doneEach' : 'workout.clock.doneReps')} testId="clock-reps" />}
            {punches > 0 && <StageChip value={String(punches)} label={t('stage.punches')} />}
          </div>
        )}
        <div className="mt-2.5 flex flex-col gap-2.5 [@media(max-height:680px)]:gap-2 [@media(orientation:landscape)_and_(max-height:540px)]:mt-1.5 [@media(orientation:landscape)_and_(max-height:540px)]:flex-row [@media(orientation:landscape)_and_(max-height:540px)]:[&>*]:flex-1">
          {/* Was getippt wird, steht zuoberst und ist dann die Haupttaste. */}
          {tapRow && active && progress && (
            <div className={cn('flex gap-2.5', LAND_HIDE)}>
              {taps > 0 && <button type="button" onClick={untap} aria-label={t('workout.clock.untap')} data-testid="clock-untap" className={cn(SOFT, 'w-16 shrink-0 text-[20px]')}>−1</button>}
              <button type="button" disabled={progress.finished} onClick={tap} data-testid={active.kind === 'amrap' && !active.steps ? 'clock-amrap-round' : 'clock-tap'} className={cn(MAIN, 'min-h-16 flex-1')}>
                {active.legs ? t(progress.station === 0 ? 'workout.clock.tapRun' : 'workout.clock.tapStation') : active.steps ? t(active.kind === 'ladder' ? 'workout.clock.tapStep' : 'workout.clock.tapStation') : t('workout.clock.amrapTap', { n: progress.rounds })}
              </button>
            </div>
          )}
          {confirmRow && state && active && (
            <button type="button" disabled={log.confirmed?.[state.round] != null} onClick={confirm} data-testid="clock-confirm" className={cn(MAIN, 'min-h-16', LAND_HIDE)}>
              {t(active.openWork ? 'workout.clock.sprintDone' : log.confirmed?.[state.round] != null ? 'workout.clock.minuteTicked' : 'workout.clock.minuteDone')}
            </button>
          )}
          {counting && !state?.done && state != null && state.round > 0 && (
            <div className={cn('flex gap-2.5', LAND_HIDE)}>
              {(actions[state.round - 1] ?? 0) > 0 && <button type="button" onClick={() => patchData({ actions: countAction(actions, state.round, -1) })} aria-label={t('workout.clock.fight.less')} data-testid="clock-action-minus" className={cn(SOFT, 'w-14 shrink-0 text-[20px]')}>−1</button>}
              <button type="button" onClick={() => patchData({ actions: countAction(actions, state.round, 1) })} data-testid="clock-action" className={cn(SOFT, 'flex-1 text-[16px]')}>{t('workout.clock.fight.tap', { n: actions[state.round - 1] ?? 0 })}</button>
            </div>
          )}
          {!state?.done && (
            <button type="button" onClick={() => (paused ? run.resume() : run.pause())} data-testid="clock-pause" className={tapRow || confirmRow ? cn(SOFT, 'w-full') : MAIN}>
              {paused ? t('stage.resume') : t('stage.pause')}
              {paused ? <Play size={18} aria-hidden /> : <Pause size={18} aria-hidden />}
            </button>
          )}
          {/* Angetippte Formen haben eine Arbeitsphase — «Weiter» hiesse beenden (höchstens sechs Bedienelemente). */}
          {!state?.done && (!tapping || !(tapped && working)) && (
            <div className="flex gap-2.5">
              {!tapping && <button type="button" onClick={() => rewind(rewindMs)} disabled={rewindMs <= 0} data-testid="clock-rewind" className={cn(SOFT, 'flex-1', LAND_HIDE)}><span aria-hidden>{t('stage.plus10Short')}</span><span className="sr-only">{t('stage.plus10')}</span><Plus size={18} aria-hidden /></button>}
              {!(tapped && working) && <button type="button" onClick={skip} data-testid="clock-skip" className={cn(SOFT, 'flex-1')}>{t('workout.clock.skip')}<SkipForward size={18} aria-hidden /></button>}
            </div>
          )}
          {state?.done || paused ? (
            <button type="button" onClick={() => setFinishing(true)} data-testid="clock-finish" className={state?.done ? MAIN : cn(SOFT, 'w-full')}>{t('workout.finish')}</button>
          ) : (
            <>
              <HoldButton onDone={finishOpen} testId="clock-finish-hold" describedBy="clock-hold-hint" className={cn(SOFT, 'w-full')} fillClass="bg-[color-mix(in_oklab,var(--accent)_28%,transparent)]">
                <span className="inline-flex items-center gap-2">{t('stage.holdClock')}<Square size={16} aria-hidden /></span>
              </HoldButton>
              <span id="clock-hold-hint" className="sr-only">{t('stage.holdHint')}</span>
            </>
          )}
          {punchOn && planMode(import.meta.env?.VITE_TRAINING_PLAN) === 'preview' && data && !tapped && !counting && <PunchCounter running={!paused && !state?.done && state?.phase?.kind === 'work'} round={state?.round ?? 0} counts={data.punches} onCount={(round, n) => { const punches = [...data.punches]; punches[round] = n; run.setData({ ...data, punches }) }} />}
        </div>
        {/* Entwurf 102: unter dem Titel beginnt gleich die Karte; Stand, Einordnung und Balken folgen leise, mit Abstand zu den Tasten. */}
        <div className="mt-6 flex flex-wrap items-baseline gap-x-3 [@media(max-height:680px)]:mt-2 [&_p]:text-[0.75rem] [&_p]:text-ink-muted">
        <p className={cn('line-clamp-2 text-[13px] leading-snug text-ink-secondary hyphens-auto [overflow-wrap:break-word]', clockFormat(data?.preset)?.guard && 'shrink-0', paused && '[@media(max-height:600px)]:hidden', LAND_HIDE)} title={headline}>{headline}</p>
          <p className={cn('text-[13px] leading-snug text-ink-secondary', LAND_HIDE)}><span data-testid="stage-total-label">{t('stage.passed')}</span> <StageTotal seconds={elapsed} testId="clock-elapsed" compact /></p>
        {/* Einordnung der laufenden Methode: während der Uhr nur der Name (höchstens sechs Bedienelemente), in Pause und am Ende mit Quellen. */}
        {method && (paused || state?.done
          ? <MethodClassInfo name={t(`workout.clock.preset.${data?.preset}`)} method={method} planned={data?.preset === 'intervals' && (fromPlan || !!back)} testId="clock-run-class" className={cn('shrink-0', LAND_HIDE)} />
          : <p className={cn('shrink-0 text-[12.5px] text-ink-muted', LAND_HIDE)} data-testid="clock-run-class">{t(`method.class.${method.klass}`)}</p>)}
        </div>
        {active && !tapped && (
          <div className={cn('mt-2 flex items-center gap-3 [@media(max-height:600px)]:hidden', LAND_HIDE)}>
            <Segments className="min-w-0 flex-1" total={total} done={state?.done ? total : Math.max(0, (state?.round ?? 1) - 1)} current={state && state.phase?.kind !== 'prep' && !state.done ? state.round - 1 : null} />
            <p className={rounds && state ? 'sr-only' : 'ml-auto text-[13px] font-semibold tabular-nums text-ink-secondary'} data-testid="clock-chip-round">{Math.min(total, state?.round ?? 0)}/{total}<span className="sr-only"> {t('stage.round')}</span></p>
          </div>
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
          keep={sheetDraft}
          onCancel={() => setFinishing(false)}
        />
      )}
    </div>
    </StagePortal>
  )
}

export default ClockScreen
