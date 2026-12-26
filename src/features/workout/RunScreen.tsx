import { useEffect, useRef, useState } from 'react'
import { CheckedNumberInput } from '@/components/ui/CheckedNumberInput'
import { planMode } from '@/domain/planMode'
import { lockedUnitPath } from '@/domain/selfMadePlan'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Flag, Pause, Play, X } from 'lucide-react'
import { advanceRun, finishSegmentByHand, formatPace, lapRun, normalizeIntervals, paceSPerKm, RUN_LIMITS, startRun, tickRun, type RunIntervalSpec, type RunState } from '@/domain/runTrack'
import { PACE_MIN_M, paceHint, paceLimit, type PaceLimit, addSample, currentPace, type PaceSample } from '@/domain/paceGuide'
import { segmentTargetS } from '@/domain/targetPace'
import { measuredMinutes, workoutElapsedS } from '@/domain/activeWorkout'
import { safeBack } from '@/domain/sessionStart'
import { resultFields, totalReps, type WorkoutResult } from '@/domain/workoutResult'
import { RUN_IMAGE } from '@/data/visuals'
import { formatClock } from '@/domain/workoutClock'
import type { HrSummary } from '@/domain/liveHr'
import { mergeHr, parseHrSummary } from '@/domain/workoutResume'
import { useAppData } from '@/lib/store/AppDataProvider'
import { announce, cueDone, cueRest, cueWarn, cueWork, setVoiceEnabled, speak, unlockCues, voiceEnabled } from '@/lib/workoutCues'
import { readActiveWorkout } from '@/lib/activeWorkout'
import { formatNumber } from '@/lib/format'
import { LiveHr } from '@/features/plan/LiveHr'
import { useLocale } from '@/features/shared/useLocale'
import { cn } from '@/lib/utils'
import { useTypedNumbers } from './useTypedNumbers'
import { useWorkoutSession } from './useWorkoutSession'
import { WorkoutConflict } from './WorkoutConflict'
import { FinishSheet, type SheetDraft } from './FinishSheet'
import { HoldButton, LAND_BIG, LAND_HIDE, LockLayer, Segments, STAGE_BTN, STAGE_HOLD, STAGE_SCENE, STAGE_COL, StageBackdrop, StageHeader, StagePortal, StageRing } from './Stage'
import type { SummaryState } from './WorkoutSummaryScreen'
import { localDay } from '@/domain/diary'
import { MapPin } from 'lucide-react'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { PhotoHero } from '@/components/ui/PhotoHero'
import { IconTile, Row, RowGroup } from '@/components/ui/Row'
import { motivFuer } from '@/data/motive'

/**
 * Lauf (Mockup «Zeit, Strecke, Tempo, Puls»): frei oder als Intervalle nach
 * Strecke mit Trabpause nach Zeit (`domain/runTrack.ts`).
 *
 * STANDORT nur im Vordergrund und nur auf diesem Gerät: der Browser liefert
 * Punkte, solange die App offen ist (Bildschirm bleibt wach). Gespeichert
 * werden Strecke, Zeit, Runden und Puls — keine Spur, kein einziger Ort.
 * Ohne Standort läuft die Uhr trotzdem; dann fehlt nur die Strecke.
 *
 * Gespeichert als Einheit im Tagebuch (Last) und als Lauf unter «Läufe»
 * (Quelle: KYDON), damit Tempo und Umfang dort erscheinen.
 */
const PATH = '/plan/lauf'

interface RunData {
  intervals: RunIntervalSpec | null
  run: RunState
  /** Rückweg in den Player, wenn aus einer geplanten Einheit gestartet. Steht in der laufenden Einheit, damit er ein Neuladen übersteht. */
  back?: string | null
  /** Zielwerte aus dem Einstellungsblatt (docs/training-starten.md): nur für diese Einheit. */
  target?: RunTarget | null
  /** Puls bis hierher: übersteht ein Neuladen. */
  hr?: HrSummary | null
}

/** Zielpace (s/km) oder Zielzeit je Abschnitt; beim Dauerlauf Zieldauer oder Zielstrecke; Pausenart. */
export interface RunTarget {
  paceS: number | null
  segS: number | null
  durMin: number | null
  distM: number | null
  rest: 'jog' | 'walk' | 'stand' | null
  /** Was die Pace bedeutet; fehlt bei Richtwert und älterem Stand: keine Richtungsansage. */
  limit?: PaceLimit | null
}

const num = (v: string | null, lo: number, hi: number): number | null => {
  const n = Number(v)
  return v != null && v !== '' && Number.isFinite(n) && n >= lo && n <= hi ? Math.round(n) : null
}

/** Zielwerte aus der Adresse (vom Einstellungsblatt); Unbrauchbares bleibt leer. */
function targetOf(params: URLSearchParams): RunTarget | null {
  const rest = params.get('rest')
  const x: RunTarget = {
    paceS: num(params.get('pace'), 120, 1200),
    segS: num(params.get('segS'), 5, 7200),
    durMin: num(params.get('durMin'), 1, 600),
    distM: num(params.get('distM'), 100, 100000),
    rest: rest === 'jog' || rest === 'walk' || rest === 'stand' ? rest : null,
  }
  const limit = paceLimit(params.get('paceKind'), x.paceS, num(params.get('paceSlow'), 120, 1200))
  return Object.values(x).some((v) => v != null) ? { ...x, limit } : null
}

export function RunScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const navigate = useNavigate()
  const { data: app, logFreeSession, importActivities, trainingBlocks } = useAppData()
  // Aus dem Player gestartet: Vorgaben der geplanten Einheit, Rückweg, Plantext.
  const [params] = useSearchParams()
  const back = safeBack((readActiveWorkout()?.data as RunData | undefined)?.back ?? params.get('back'))
  const planText = params.get('plan')?.slice(0, 200) ?? null
  const preReps = Number(params.get('reps'))
  const [mode, setMode] = useState<'free' | 'intervals'>(preReps > 0 ? 'intervals' : 'free')
  const [spec, setSpec] = useState<RunIntervalSpec>(() => ({
    reps: preReps > 0 ? preReps : 6,
    workM: Number(params.get('workM')) > 0 ? Number(params.get('workM')) : 400,
    restS: Number(params.get('restS')) > 0 ? Number(params.get('restS')) : 90,
  }))
  const typed = useTypedNumbers((k: keyof RunIntervalSpec, v) => setSpec((s) => ({ ...s, [k]: v })))
  const title = mode === 'intervals' ? t('workout.run.intervalsTitle', { reps: spec.reps, m: spec.workM }) : t('workout.run.freeTitle')
  const run = useWorkoutSession({ kind: 'run', title, path: PATH, autoStart: false, parentPath: back })
  const data = (run.workout?.data as RunData | null) ?? null
  const elapsed = run.workout ? workoutElapsedS(run.workout, run.now) : 0
  const paused = run.workout?.pausedAt != null
  const [gps, setGps] = useState<'wait' | 'ok' | 'weak' | 'off'>('wait')
  const [priorHr] = useState(() => parseHrSummary(data?.hr))
  const [liveHr, setHr] = useState<HrSummary | null>(null)
  const hr = mergeHr(priorHr, liveHr)
  useEffect(() => {
    if (liveHr) run.mergeData({ hr: mergeHr(priorHr, liveHr) }, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveHr])
  const [voice, setVoice] = useState(voiceEnabled)
  const [finishing, setFinishing] = useState(false)
  const sheetDraft = useRef<SheetDraft | null>(null)
  const [locked, setLocked] = useState(false)
  const [sub, setSub] = useState<'pace' | 'distance'>('pace')
  const prev = useRef<RunState | null>(null)
  // Messpunkte für das jetzige Tempo; je Abschnitt und nach einer Pause von vorn.
  const samples = useRef<{ part: string; list: PaceSample[] }>({ part: '', list: [] })

  // Standort beobachten, solange die Einheit läuft.
  useEffect(() => {
    if (!run.workout || !('geolocation' in navigator)) {
      if (run.workout) setGps('off')
      return
    }
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const cur = readActiveWorkout()
        if (!cur || cur.path !== PATH || cur.pausedAt != null) return
        const d = cur.data as RunData
        const t = workoutElapsedS(cur, Date.now())
        const next = advanceRun(d.run, { t, lat: pos.coords.latitude, lon: pos.coords.longitude, accuracyM: pos.coords.accuracy }, d.intervals)
        setGps(pos.coords.accuracy <= 30 ? 'ok' : 'weak')
        if (pos.coords.accuracy <= 30) {
          const part = `${next.phase}:${next.rep}:${cur.pausedMs}`
          const list = samples.current.part === part ? samples.current.list : []
          samples.current = { part, list: addSample(list, { t, m: next.distanceM }) }
        }
        // Nur zurückgelegte Strecke zählt als Aktivität (3-h-Regel), nicht ein liegendes Telefon.
        if (next !== d.run) run.setData({ ...d, run: next }, { activity: next.distanceM - d.run.distanceM >= 5 })
      },
      () => setGps('off'),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
    )
    return () => navigator.geolocation.clearWatch(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.workout?.startedAt])

  // Trabpause endet nach Zeit, auch ohne neuen Standortpunkt.
  useEffect(() => {
    if (!data || paused || !data.intervals || data.run.phase !== 'rest') return
    const next = tickRun(data.run, elapsed, data.intervals)
    if (next.phase !== data.run.phase) run.setData({ ...data, run: next }, { activity: false })
  })

  // Richtungsansage zur eigenen Pace-Grenze: nur beim Laufen (nicht in der Pause), mit gutem Signal.
  const hint = (() => {
    const target = data?.target
    if (!data || !target?.limit || paused || data.run.phase === 'rest') return null
    const free = data.run.phase === 'free'
    const meters = free ? data.run.distanceM : data.run.distanceM - data.run.segStartM
    return paceHint(target.limit, currentPace(samples.current.list, elapsed), gps === 'ok' && meters >= PACE_MIN_M)
  })()
  const saidAt = useRef(0)
  useEffect(() => {
    if (!hint || Date.now() - saidAt.current < 60_000) return
    saidAt.current = Date.now()
    speak(t(`workout.run.paceHint.say_${hint}`), locale)
  }, [hint, locale, t])

  // Signale beim Wechsel von Arbeit, Pause und Ende; «noch 100 m».
  useEffect(() => {
    if (!data) return
    const before = prev.current
    prev.current = data.run
    if (!before || !data.intervals) return
    const spec = normalizeIntervals(data.intervals)
    if (before.phase !== data.run.phase) {
      if (data.run.phase === 'rest') {
        cueRest()
        announce({ phrase: 'jogRest' }, t('workout.run.say.rest', { n: data.run.rep }), locale)
      } else if (data.run.phase === 'work') {
        cueWork()
        announce({ interval: data.run.rep }, t('workout.run.say.work', { n: data.run.rep }), locale)
      } else if (data.run.phase === 'done') {
        cueDone()
        announce({ phrase: 'allIntervals' }, t('workout.run.say.done'), locale)
      }
    } else if (data.run.phase === 'work') {
      const leftBefore = spec.workM - (before.distanceM - before.segStartM)
      const left = spec.workM - (data.run.distanceM - data.run.segStartM)
      if (leftBefore > 100 && left <= 100 && spec.workM > 150) {
        cueWarn()
        announce({ phrase: 'last100' }, t('workout.run.say.last100'), locale)
      }
    }
  })

  const start = () => {
    unlockCues(locale)
    const intervals = mode === 'intervals' ? normalizeIntervals(spec) : null
    run.start({ intervals, run: startRun(intervals), back, target: targetOf(params) } satisfies RunData)
  }
  const resume = () => {
    // Nach der Pause neu ansetzen: die Strecke, die ohne Uhr zurückgelegt wurde, zählt nicht.
    if (data) run.setData({ ...data, run: { ...data.run, last: null } })
    run.resume()
  }
  // Ein zweiter Tipp im selben Moment bucht nicht doppelt.
  const booked = useRef(false)
  /** Wohin das Ergebnis geht: zurück in den Player, wenn er es annimmt; sonst ins Trainingslog. */
  const home = back && !lockedUnitPath(back, trainingBlocks, planMode(import.meta.env?.VITE_TRAINING_PLAN)) ? back : null
  const save = (rpe: number, extra?: { result: WorkoutResult; note: string }) => {
    if (booked.current || !run.workout || !data) return
    booked.current = true
    const now = Date.now()
    const durationMin = measuredMinutes(run.workout, now)
    const moving = Math.round(workoutElapsedS(run.workout, now))
    const day = localDay()
    const startedAt = new Date(run.workout.startedAt).toISOString()
    // Die Strecke im Abschluss gilt (korrigiert oder gemessen); unter 10 m ist keine.
    const measuredM = data.run.distanceM >= 10 ? Math.round(data.run.distanceM) : null
    const distanceM = extra?.result.distanceM != null ? (extra.result.distanceM >= 10 ? extra.result.distanceM : null) : measuredM
    const result = extra ? { ...extra.result, distanceM } : null
    // Aus dem Player: die Einheit trägt dort die Last — hier kein zweiter Tagebucheintrag.
    if (!home && !logFreeSession({ day, title: run.workout.title, durationMin, rpe, kind: 'endurance', result: result ? resultFields(result) : distanceM != null ? { distanceM } : undefined, note: extra?.note })) {
      // Abgewiesen: nach «Weiter» muss derselbe Knopf noch speichern.
      booked.current = false
      return
    }
    if (distanceM != null) {
      importActivities([{ id: `kydon-run-${run.workout.startedAt}`, source: 'other', startedAt, day, hour: new Date(run.workout.startedAt).getHours(), sport: 'run', name: run.workout.title, distanceM, movingS: moving, elapsedS: Math.round((now - run.workout.startedAt) / 1000), avgHr: hr?.avg ?? null, maxHr: hr?.max ?? null, elevM: null, gear: null, calories: null, cadence: null }])
    }
    run.clear()
    if (home) {
      navigate(home, { state: { fromWorkout: { durationMin, rpe, distanceM, rounds: result?.rounds ?? null, reps: result ? totalReps(result) : null, note: extra?.note.trim(), hr } } })
      return
    }
    const s: SummaryState = { title: run.workout.title, kind: 'run', durationMin, movingS: moving, rpe, hr: hr ? { avg: hr.avg, max: hr.max } : null, summary: null, distanceM, rounds: result?.rounds ?? null, reps: result ? totalReps(result) : null, splits: data.run.splits, back: '/plan' }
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
  if (!run.workout || !data) {
    const field = (k: keyof RunIntervalSpec, label: string) => (
      <label className="block text-[13px]">
        <span className="label-tag">{label}</span>
        <CheckedNumberInput whole required min={RUN_LIMITS[k].min} max={RUN_LIMITS[k].max} value={typed.shown(k, spec[k])} onValue={(v) => typed.type(k, v)} data-testid={`run-${k}`} className="mt-1.5 block min-h-12 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[18px]" />
      </label>
    )
    return (
      <div data-testid="run-setup">
        <Link to={back ?? '/plan'} className="mb-2 inline-flex min-h-11 items-center gap-1 text-[13px] text-accent-text"><X size={16} aria-hidden />{t('workout.close')}</Link>
        <ScreenHeader eyebrow={t('tr17.train')} title={t('tr17.recordRun')} intro={t('workout.run.intro')} />
        <PhotoHero short motiv={motivFuer({ sport: 'run_5k_discipline', ansicht: 'held' })} chip={t('tr17.outside')} title={t('tr17.yourRun')} />
        {planText && <p className="mt-3 rounded-xl border border-accent px-3 py-2 text-[13px]" data-testid="run-plan">{t('workout.fromPlan', { text: planText })}</p>}
        {run.conflict && <div className="mt-4"><WorkoutConflict other={run.conflict} onReplace={start} /></div>}
        <div className="mt-4 flex gap-2" role="group" aria-label={t('workout.run.mode')}>
          {(['free', 'intervals'] as const).map((m) => (
            <button key={m} type="button" aria-pressed={m === mode} onClick={() => setMode(m)} data-testid={`run-mode-${m}`} className={cn('min-h-11 flex-1 rounded-pill px-4 text-[14px]', m === mode ? 'bg-surface-raised font-bold shadow-[var(--elev-1)]' : 'bg-[var(--segment-track)] text-ink-secondary')}>
              {t(`workout.run.mode_${m}`)}
            </button>
          ))}
        </div>
        {mode === 'intervals' && (
          <div className="mt-4 grid grid-cols-3 gap-3 rounded-2xl bg-surface p-4">
            {field('reps', t('workout.run.reps'))}
            {field('workM', t('workout.run.workM'))}
            {field('restS', t('workout.run.restS'))}
          </div>
        )}
        <div className="deep-card mt-4 p-5" style={{ background: 'var(--k-sport-hero)' }}>
          <p className="text-[13px] text-ink-secondary">{t('tr17.duration')}</p>
          <p className="k-value text-[44px] leading-none tabular-nums">00:00 <span className="text-[14px]">min</span></p>
          <p className="mt-2 flex flex-wrap gap-x-5 text-[13px] text-ink-secondary"><span>{t('tr17.distance')} {formatNumber(0, locale, 2)} km</span><span>{t('tr17.pace')} – /km</span></p>
        </div>
        <RowGroup className="mt-3">
          <Row lead={<IconTile><MapPin aria-hidden /></IconTile>} title={t('tr17.location')} sub={t('tr17.checkFirst')} />
        </RowGroup>
        <p className="mt-3 text-[13px] text-ink-secondary">{t('workout.run.privacy')}</p>
        <label className="mt-3 flex min-h-11 items-center gap-3 text-[14px]">
          <input type="checkbox" checked={voice} onChange={(e) => { setVoice(e.target.checked); setVoiceEnabled(e.target.checked) }} className="size-5" />
          {t('workout.voice')}
        </label>
        <div className="sticky bottom-[calc(var(--bottom-nav-h,0px)+env(safe-area-inset-bottom)+0.75rem)] z-[55] mt-6">
          <button type="button" onClick={start} disabled={!!run.conflict || (mode === 'intervals' && typed.open)} data-testid="run-start" className="k-action flex min-h-16 w-full items-center justify-center gap-2 text-[19px] font-semibold disabled:opacity-45">
            <Play size={20} aria-hidden />{t('workout.start')}
          </button>
        </div>
      </div>
    )
  }

  // --- Läuft -----------------------------------------------------------------------
  const spec2 = data.intervals ? normalizeIntervals(data.intervals) : null
  const r = data.run
  const segM = r.distanceM - r.segStartM
  const segS = Math.max(0, elapsed - r.segStartT)
  const big = r.phase === 'rest' && spec2 ? Math.max(0, spec2.restS - segS) : r.phase === 'free' ? elapsed : segS
  const label = r.phase === 'free' ? t('workout.run.freeLabel') : r.phase === 'rest' ? t('workout.run.restLabel', { n: r.rep }) : r.phase === 'done' ? t('workout.run.doneLabel') : t('workout.run.workLabel', { n: r.rep, of: spec2?.reps ?? 1 })
  const progress = r.phase === 'work' && spec2 ? Math.min(1, segM / spec2.workM) : null
  const km = (m: number) => formatNumber(m / 1000, locale, 2)

  const repsDone = spec2 ? (r.phase === 'done' ? spec2.reps : Math.max(0, r.rep - (r.phase === 'work' ? 1 : 0))) : null
  // Ring nur mit bekanntem Ganzen: Strecke des Abschnitts bzw. verbleibende Pause; frei und fertig ohne Anteil.
  const ring = progress ?? (r.phase === 'rest' && spec2 && spec2.restS > 0 ? Math.min(1, big / spec2.restS) : null)

  const target = data.target ?? null
  // Zielzeit des Abschnitts: von Hand gesetzt oder aus Zielpace × Strecke.
  const segTarget = spec2 ? (target?.segS ?? segmentTargetS(target?.paceS ?? null, spec2.workM)) : null
  const targetLine = r.phase === 'work' && segTarget != null ? t('workout.run.targetSeg', { time: formatClock(segTarget) }) : target?.paceS != null ? t('workout.run.targetPace', { pace: formatPace(target.paceS) }) : null
  // Dauerlauf mit Zieldauer oder Zielstrecke: was noch fehlt.
  const toGo = r.phase === 'free' && target?.distM != null ? t('workout.run.toGoDist', { km: km(Math.max(0, target.distM - r.distanceM)) }) : r.phase === 'free' && target?.durMin != null ? t('stage.left', { time: formatClock(Math.max(0, target.durMin * 60 - elapsed)) }) : null
  const restWord = r.phase === 'rest' && target?.rest ? t(`workout.run.restKind.${target.rest}`) : null
  // Ohne Standort: Abschnitt von Hand beenden (Strecke bekannt → Pace, F4).
  const byHand = gps === 'off' && r.phase === 'work' && spec2 != null && !paused
  const pace = paceSPerKm(r.phase === 'free' ? r.distanceM : segM, r.phase === 'free' ? elapsed : segS)

  return (
    <StagePortal label={run.workout.title}>
    <div data-testid="run-active" data-phase={r.phase} onPointerDown={() => unlockCues()} className={STAGE_SCENE}>
      <StageBackdrop image={RUN_IMAGE} phase={paused ? null : r.phase === 'work' || r.phase === 'free' ? 'work' : r.phase === 'rest' ? 'rest' : 'done'} />
      <div data-testid="run-stage-main" className="flex min-h-[calc(100dvh-2.5rem)] shrink-0 flex-col">
        <StageHeader onClose="/plan" closeLabel={t('workout.minimize')} elapsedS={elapsed} totalTestId="run-total" onLock={() => setLocked(true)} />
        <p className={cn('mt-2 line-clamp-2 text-center text-[14px] leading-snug hyphens-auto [overflow-wrap:break-word]', LAND_HIDE)} title={run.workout.title}>
          <span className="text-ink-secondary">{run.workout.title}</span>
          <span className={cn('ml-2 font-medium', gps === 'ok' ? 'text-[var(--good)]' : gps === 'off' ? 'text-[var(--warning)]' : 'text-ink-muted')} data-testid="run-gps">{t(`workout.run.gps_${gps}`)}</span>
        </p>
        {spec2 && <Segments className={cn('mt-3', STAGE_COL, LAND_HIDE)} total={spec2.reps} done={repsDone ?? 0} current={r.phase === 'work' || r.phase === 'rest' ? r.rep - 1 : null} />}
        <div className="my-auto text-center">
          {/* Ring: Anteil nur mit bekanntem Ganzen (Strecke des Abschnitts, verbleibende Pause); frei und fertig nur die Glasscheibe.
              Bedienung im Ringfeld: Runde bzw. Abschnitt links unten, Pause am Fuß der Scheibe, Rundenzahl rechts unten. */}
          <StageRing
            fraction={ring}
            className={cn('mt-2', r.phase !== 'done' && 'kt-ring-lift')}
            controls={<>
              {byHand ? (
                <button type="button" onClick={() => spec2 && run.setData({ ...data, run: finishSegmentByHand(r, elapsed, spec2) })} aria-label={t('workout.run.segDone')} data-testid="run-seg-done" className={cn(STAGE_BTN, 'kt-at-start size-[56px]', LAND_HIDE)}><span className="flex flex-col items-center text-[12px] leading-none font-semibold"><Flag size={17} aria-hidden /><span className="mt-1">{t('workout.run.segDoneShort')}</span></span></button>
              ) : r.phase === 'free' && !paused ? (
                <button type="button" onClick={() => run.setData({ ...data, run: lapRun(r, elapsed) })} aria-label={t('workout.run.lap')} data-testid="run-lap" className={cn(STAGE_BTN, 'kt-at-start size-[56px]', LAND_HIDE)}><span className="flex flex-col items-center text-[12px] leading-none font-semibold"><Flag size={17} aria-hidden /><span className="mt-1">{t('workout.run.lap')}</span></span></button>
              ) : null}
              {r.phase !== 'done' && (
                <button type="button" onClick={() => (paused ? resume() : run.pause())} aria-label={paused ? t('workout.resume') : t('workout.pause')} data-testid="run-pause" className={cn(STAGE_BTN, 'kt-at-bottom size-[72px]', LAND_HIDE)}>
                  {paused ? <Play size={30} fill="currentColor" aria-hidden /> : <Pause size={30} fill="currentColor" aria-hidden />}
                </button>
              )}
              <span className={cn('kt-at-end kt-chip grid size-[56px] place-items-center rounded-full text-center text-[12px] leading-tight text-ink-secondary', LAND_HIDE)} data-testid="run-splits-n">{t('stage.splitsN', { n: r.splits.length })}</span>
            </>}
          >
            <p className="text-[18px] leading-tight font-semibold text-accent-text" data-testid="run-phase">{label}{restWord ? ` · ${restWord}` : ''}</p>
            <p className={cn('k-value mt-2 text-ink', LAND_BIG)} data-testid="run-time" aria-live="off">{formatClock(big)}</p>
            {progress != null && (
              <p className={cn('mt-1 text-[14px] text-ink-secondary tabular-nums', LAND_HIDE)}>{Math.round(segM)} m · {t('workout.run.left', { m: Math.max(0, Math.round((spec2?.workM ?? 0) - segM)) })}</p>
            )}
            {paused && <p className="mt-1 text-[14px] font-semibold text-ink-secondary">{t('workout.paused')}</p>}
          </StageRing>
          {/* Eine Nebenzahl (A6): Pace; ein Tipp wechselt auf die Strecke. */}
          <button type="button" onClick={() => setSub(sub === 'pace' ? 'distance' : 'pace')} data-testid="run-sub" aria-label={t('workout.run.subSwitch')} className={cn('kt-pill mx-auto mt-4 flex min-h-12 items-center justify-center gap-2 rounded-pill px-5', LAND_HIDE)}>
            {sub === 'pace' ? (
              <span className="readout text-[30px] leading-none font-semibold tabular-nums text-ink" data-testid="run-pace">{formatPace(pace)}<span className="ml-1 text-[14px] font-normal text-ink-secondary">/km</span></span>
            ) : (
              <span className="readout text-[30px] leading-none font-semibold tabular-nums text-ink" data-testid="run-distance">{gps === 'off' && r.distanceM === 0 ? '–' : km(r.distanceM)}<span className="ml-1 text-[14px] font-normal text-ink-secondary">km</span></span>
            )}
          </button>
          {hint && target?.limit && <p className="mt-2 text-[17px] font-semibold text-warning" data-testid="run-pace-hint">{t(`workout.run.paceHint.${hint}`, { pace: formatPace(hint === 'slower' || target.limit.kind === 'floor' ? target.limit.paceS : (target.limit.slowS ?? target.limit.paceS)) })}</p>}
          {(targetLine || toGo) && <p className={cn('mt-2 text-[14px] text-ink-secondary', LAND_HIDE)} data-testid="run-target">{[targetLine, toGo].filter(Boolean).join(' · ')}</p>}
          {r.splits.length > 0 && (() => {
            const x = r.splits[r.splits.length - 1]
            return <p className={cn('mt-2 text-[13px] text-ink-secondary', LAND_HIDE)} data-testid="run-splits">{t('stage.lastSplit', { n: x.index, m: Math.round(x.distanceM), time: formatClock(x.seconds), pace: formatPace(paceSPerKm(x.distanceM, x.seconds)) })}</p>
          })()}
        </div>
        <div className={cn('mt-3', STAGE_COL, LAND_HIDE)}>
          {paused || r.phase === 'done' ? (
            <button type="button" onClick={() => setFinishing(true)} data-testid="run-finish" className="k-action mt-2 min-h-14 w-full text-[17px] font-semibold">{t('workout.finish')}</button>
          ) : (
            <HoldButton onDone={() => { run.pause(); setFinishing(true) }} testId="run-finish-hold" className={STAGE_HOLD}>
              {t('stage.holdToFinish')}
            </HoldButton>
          )}
        </div>
      </div>
      {/* Puls unter dem Falz: Gurt verbinden oder von Hand eintragen, ohne die Bühne zu füllen. */}
      <div className={cn('mt-4', LAND_HIDE)}><LiveHr hrMax={app.profile.maxHr} target={null} running={!paused} onSummary={setHr} /></div>
      {locked && <LockLayer onUnlock={() => setLocked(false)} />}
      {finishing && (
        <FinishSheet
          title={run.workout.title}
          stats={[{ label: t('stage.duration'), value: formatClock(elapsed), testId: 'finish-stat-duration' }, { label: t('workout.run.distance'), value: `${km(r.distanceM)} km` }, ...(r.distanceM >= 10 ? [{ label: t('workout.run.pace'), value: `${formatPace(paceSPerKm(r.distanceM, elapsed))}` }] : [])]}
          fields={spec2 ? ['rounds', 'distanceM'] : ['distanceM']}
          initial={{ rounds: repsDone, distanceM: r.distanceM >= 10 ? Math.round(r.distanceM) : null }}
          measured={[...(spec2 ? (['rounds'] as const) : []), ...(r.distanceM >= 10 ? (['distanceM'] as const) : [])]}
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

export default RunScreen
