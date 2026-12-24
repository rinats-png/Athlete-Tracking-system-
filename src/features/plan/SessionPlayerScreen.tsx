import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CheckedNumberInput } from '@/components/ui/CheckedNumberInput'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { InfoNote } from '@/components/ui/InfoNote'
import { sessionImage } from '@/data/visuals'
import { Maximize2, Pause as PauseIcon, Play, SkipForward, Timer, X } from 'lucide-react'
import { HoldButton, LAND_BIG, LAND_HIDE, LockLayer, Segments, STAGE_BTN, STAGE_HOLD, STAGE_SCENE, StageBackdrop, StageHeader, StagePortal } from '@/features/workout/Stage'
import { KydonArc } from '@/components/kydon/KydonFormen'
import { useAppData } from '@/lib/store/AppDataProvider'
import { findOpenOccurrence, openOccurrencesOn, planDayFor, shownBlock, type Occurrence } from '@/domain/trainingBlock'
import { WithheldPlanNote } from '@/features/plan/WithheldPlanNote'
import { lockedPlan, openPlan } from '@/domain/selfMadePlan'
import { PlanLockedPage } from '@/features/plan/PlanLockedPage'
import { NoPlanOff } from '@/features/plan/NoPlanOff'
import { syncAssignedCompletions } from '@/lib/assignSync'
import { LiveHr } from '@/features/plan/LiveHr'
import type { HrSummary } from '@/domain/liveHr'
import { SessionWhy } from '@/features/plan/SessionWhy'
import { plannedDose } from '@/domain/library'
import { ReviewMark, useReviewState } from '@/features/plan/ReviewMark'
import { blockText, diaryKindOf, sessionName, sessionSource } from '@/features/plan/planText'
import { trainingPlanMode } from '@/features/plan/PlanPreviewScreen'
import { focusUnreadable, UNREAD_SET } from '@/lib/focusUnreadable'
import { cn } from '@/lib/utils'
import type { StoredPlannedSession, StoredTrainingBlock } from '@/lib/store/localStore'
import { SetLogger, type SetLoggerState, type Swap } from '@/features/plan/SetLogger'
import { useWorkoutSession } from '@/features/workout/useWorkoutSession'
import { WorkoutConflict } from '@/features/workout/WorkoutConflict'
import { SaveUnitButton } from '@/features/workout/SaveUnitButton'
import { useOtherAthlete } from '@/features/workout/useOtherAthlete'
import { continuedBy, measuredMinutes, validMinutes, type ActiveWorkout } from '@/domain/activeWorkout'
import { useActiveWorkout } from '@/lib/activeWorkout'
import { formatClock } from '@/domain/workoutClock'
import { mergeHr, parseHrSummary, parseIntervalTimer } from '@/domain/workoutResume'
import { summarizeSession } from '@/domain/workoutSummary'
import { catalogKeyOf } from '@/domain/catalogKey'
import { announce, cueDone, cueRest, cueWork, unlockCues } from '@/lib/workoutCues'
import type { SummaryState } from '@/features/workout/WorkoutSummaryScreen'
import { useLibrary } from '@/features/library/useLibrary'
import type { SetLogEntry } from '@/domain/setLog'
import { startSuggestions } from '@/domain/sessionStart'
import { startPlanOf } from '@/domain/trainingStart'
import { formatTarget } from '@/domain/targetPace'
import { StartSheet, type SheetResult } from '@/features/workout/StartSheet'
import { TimeStage } from '@/features/workout/TimeStage'
import type { SetOverrides } from '@/features/plan/SetLogger'
import { startWithCard, writeTargets } from '@/lib/workoutPrefs'
import { EmptyScreen } from '@/features/shared/EmptyScreen'
import { useLocale } from '@/features/shared/useLocale'
import { CoverImage } from '@/components/ui/CoverImage'
import { cyclicDefaults, paceOffers, runDefaults, sessionHasLoad, sheetParts, sheetProgression, startHref, targetKey } from '@/features/plan/startFlow'
import { localDay } from '@/domain/diary'
import { isMinor } from '@/domain/minor'
import { useLockBlocks } from '@/features/plan/useLockBlocks'
import { ViewedPainNote } from '@/features/plan/ViewedPainNote'
import { looseReport, realDraft, viewedPain } from '@/domain/pendingReport'
import { keepLeftPain } from '@/features/workout/keepLeftPain'
import { newId } from '@/lib/store/localStore'
import { deviceAccount } from '@/lib/deviceAccount'
import { onPendingReportsChange, ownPendingReports, readPendingReports, writePendingReports } from '@/lib/pendingReports'
import { draftHasPain, hasPainTick, setPainTick, untickPain } from '@/features/plan/painTick'
import type { TickUnit } from '@/domain/pendingReport'
import { RecentWorkouts } from '@/features/plan/RecentWorkouts'

/**
 * Session Player: führt durch die Einheit des Tages. Läuft ohne Netz. Für
 * Intervalle zählt eine Uhr Arbeit und Pause; alles andere steht als Karte.
 * Beim Abschluss kommt die Einheit mit Dauer und Anstrengung ins Tagebuch.
 *
 * Übungen haben ein Satz-Log (was je Satz war) und lassen sich ersetzen
 * (`SetLogger`). Der Player zeigt die Termine des Tages — auch verschobene.
 * Jede Einheit hat ihr eigenes Satz-Log; mit abgehakten Sätzen ist der Wechsel
 * gesperrt, damit keiner verloren geht oder unter der falschen Einheit landet.
 *
 * Öffnen startet die Einheit (`useWorkoutSession`): die Laufzeit steht oben,
 * der Bildschirm bleibt wach, und der Stand übersteht Neuladen. Die Dauer
 * beim Abschluss ist die gemessene, nicht die geplante. Nach dem Speichern
 * kommt die Zusammenfassung (`/plan/fertig`).
 *
 * TRAINING STARTEN (docs/training-starten.md): ein Hauptknopf je Einheit
 * («Training starten», mit `auto=1` von Heute und Training sofort). Wo es
 * nützt, kommt erst das Einstellungsblatt (`StartSheet`), dann das Vollbild
 * der Art: Satz-Vollbild (Kraft, gemischt), Lauf, Rundenuhr, Schrittuhr
 * (Intervallblöcke der Regel) oder Zeit-Vollbild (Mobilität, Rad, Rudern,
 * Schwimmen). Die Karte ist der Weg zum Bearbeiten (✕). Mit «mit Karte
 * starten» (Mehr → Einstellungen) bleibt der Player in der Karte.
 */

interface Step {
  kind: 'work' | 'rest'
  seconds: number
  index: number
  of: number
}

function stepsOf(session: StoredPlannedSession): Step[] {
  const out: Step[] = []
  for (const b of session.blocks) {
    if (b.type !== 'interval') continue
    for (let i = 1; i <= b.repetitions; i++) {
      out.push({ kind: 'work', seconds: b.workSeconds, index: i, of: b.repetitions })
      if (i < b.repetitions && b.recoverySeconds > 0) out.push({ kind: 'rest', seconds: b.recoverySeconds, index: i, of: b.repetitions })
    }
  }
  return out
}

/** Pulsziel der Einheit in Prozent der HFmax, wo die Regel eines nennt. */
function targetOf(session: StoredPlannedSession): { min: number; max: number } | null {
  for (const b of session.blocks) if (b.type === 'interval' && b.intensity.type === 'hr_percent_max') return { min: b.intensity.min, max: b.intensity.max }
  return null
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.ceil(s % 60)) % 60).padStart(2, '0')}`

function heldBlock(blocks: StoredTrainingBlock[], active: StoredTrainingBlock | null, unit: ActiveWorkout | null, s: string | null, d: string | null) {
  if (!unit || !s || !d || unit.path !== `/plan/heute?s=${encodeURIComponent(s)}&d=${d}`) return null
  if (active && findOpenOccurrence(active, s, d)) return null
  for (const b of [...blocks].reverse()) {
    // Auch ein abgeschlossener: beim Start eines Bibliotheksplans wird der alte beendet.
    if (b.status === 'active') continue
    const held = { ...b, status: 'active' as const }
    if (findOpenOccurrence(held, s, d)) return held
  }
  return null
}

/**
 * Über Mitternacht: ohne `s`/`d` in der Adresse bleibt die an einem früheren Tag
 * begonnene, noch laufende Einheit dieses Athleten die gezeigte. Sonst nähme der
 * neue Tag ihr Satz-Log vom Bildschirm, mitten im Training oder nach dem Neuladen.
 */
function overnightUnit(unit: ActiveWorkout | null | undefined, today: string, mine: (w: ActiveWorkout) => boolean) {
  if (!unit || unit.kind !== 'plan' || !mine(unit) || localDay(new Date(unit.startedAt)) >= today) return null
  const q = new URLSearchParams(unit.path.split('?')[1])
  return q.get('s') && q.get('d') ? q : null
}

function UnfinishedUnit({ unit }: { unit: ActiveWorkout }) {
  const { t } = useTranslation()
  const owner = useOtherAthlete(unit)
  return (
    <Panel className="mb-4" data-testid="unit-unfinished">
      <div className="space-y-2 px-4 py-4">
        <p className="text-[14px] font-semibold break-words">{t('workout.conflict.title', { title: owner.title })}</p>
        <SaveUnitButton unit={unit} why={t('workout.unitSave.why')} />
      </div>
    </Panel>
  )
}

/** Je Athlet neu aufgebaut: abgehakte Sätze im Bildschirm gehen nie zum nächsten mit. */
export function SessionPlayerScreen() {
  const { activeAthleteId } = useAppData()
  return <SessionPlayer key={activeAthleteId} />
}

function SessionPlayer() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { data, trainingBlocks, completePlannedSession, workouts, athletes, activeAthleteId } = useAppData()
  // Für die Sperren: samt noch nicht gespeicherter Beschwerden.
  const lockBlocks = useLockBlocks()
  const locale = useLocale()
  const activeBlock = trainingBlocks.find((b) => b.status === 'active') ?? null
  const today = localDay()
  const minor = isMinor(data.profile.birthDate, today)
  // Gewählt über die Startauswahl oder den Kalender: auch eine Einheit eines anderen Tages.
  const [params, setParams] = useSearchParams()
  // Läuft die verlangte Einheit noch, während ihr Plan schon abgelöst ist (neuer Block übernommen), wird sie dort beendet.
  const heldUnit = useActiveWorkout()
  const asked = params.get('s') || params.get('d') ? params : (overnightUnit(heldUnit?.parent ?? heldUnit, today, (w) => continuedBy(w, activeAthleteId, athletes)) ?? params)
  const chosen = heldBlock(trainingBlocks, activeBlock, heldUnit?.parent ?? heldUnit, asked.get('s'), asked.get('d')) ?? activeBlock
  // Gesperrter Plan (`off`): er zählt hier nicht, damit keine Einheit von selbst startet.
  const block = openPlan(chosen, trainingPlanMode())
  const wanted = block && asked.get('s') && asked.get('d') ? findOpenOccurrence(block, asked.get('s') as string, asked.get('d') as string) : null
  const keyOf = (o: { session: StoredPlannedSession; planned: string }) => `${o.session.id}|${o.planned}`
  // Kennung des Satz-Logs: in der Rotation wandert das Datum, die Einheit bleibt dieselbe.
  const unitKey = (o: Occurrence) => (block?.rotation ? o.session.id : keyOf(o))
  const todays = block ? openOccurrencesOn(block, today) : []
  // Die Einheit, mit der geöffnet wurde, bleibt wählbar, auch wenn die Adresse beim Wechsel mitgeht.
  const [opened] = useState(() => (wanted ? { id: wanted.session.id, planned: wanted.planned } : null))
  const open = [opened && block ? findOpenOccurrence(block, opened.id, opened.planned) : null, wanted]
    .reduceRight((list, o) => (o && !list.some((x) => keyOf(x) === keyOf(o)) ? [o, ...list] : list), todays)
  const [pickedKey, setPickedKey] = useState<string | null>(wanted ? keyOf(wanted) : null)
  const occurrence = open.find((o) => keyOf(o) === pickedKey) ?? open[0] ?? null
  const session = occurrence?.session ?? null
  const review = useReviewState(block, session)
  // Auch Freitexte reiner Ausdauerblöcke nennen Übungskennungen (domain/readableIds).
  const hasLibrary = session?.blocks.some((b) => b.type === 'library_exercise' || ('description' in b && !!b.description?.includes('EX_'))) ?? false
  const { exercises, index } = useLibrary(hasLibrary)
  const planSubs = index?.plans.find((p) => p.plan_id === block?.libraryPlanId)?.substitutions ?? {}
  const [log, setLog] = useState<{ sets: SetLogEntry[]; swaps: Swap[] }>({ sets: [], swaps: [] })
  // Stand je Einheit für den Wechsel hin und zurück.
  const units = useRef(new Map<string, { logger: SetLoggerState | null; finish: FinishDraft; sheet?: SetOverrides | null }>())
  const loggerNow = useRef<SetLoggerState | null>(null)
  const [painKept, setPainKept] = useState(false)
  const path = session && occurrence ? `/plan/heute?s=${encodeURIComponent(session.id)}&d=${occurrence.planned}` : null
  // «Training starten» (Heute, Training) mit `auto=1`: Art der Einheit, Blatt, Vollbild (domain/trainingStart).
  const auto = params.get('auto') === '1'
  const [card] = useState(startWithCard)
  const byId = useMemo(() => (exercises ? new Map(exercises.map((e) => [e.id, e])) : null), [exercises])
  const hasLoad = session ? sessionHasLoad(session, byId) : null
  const plan = session ? startPlanOf(session, hasLoad ?? true) : null
  // Lauf und Rundenuhr führen ihre eigene Einheit: der Player startet dann nicht selbst.
  const elsewhere = auto && (plan?.target === 'run' || plan?.target === 'clock')
  // Geplante Dauer: über drei Stunden verschiebt sie das automatische Sichern (domain/activeWorkout.ts).
  const run = useWorkoutSession({ kind: 'plan', title: session ? sessionName(session, t) : '', path, autoStart: !elsewhere, plannedMin: session?.plannedDurationMin ?? null })
  const saved = (run.workout ?? run.parked)?.data as { logger?: SetLoggerState; sets?: SetLogEntry[]; finish?: unknown; timer?: unknown; hr?: unknown; sheet?: SetOverrides | null; units?: Record<string, { logger: SetLoggerState | null; finish: FinishDraft; sheet?: SetOverrides | null }> } | null
  // Stand der anderen Einheiten aus dem Zwischenstand (Neuladen); die gezeigte Einheit steht in `saved.logger`.
  const unitsRestored = useRef(false)
  if (!unitsRestored.current && occurrence && saved) {
    unitsRestored.current = true
    for (const [k, v] of Object.entries(saved.units ?? {})) if (k !== unitKey(occurrence)) units.current.set(k, { logger: v.logger, finish: finishDraftOf(v.finish) ?? EMPTY_FINISH, sheet: v.sheet ?? null })
  }
  const kept = occurrence ? units.current.get(unitKey(occurrence)) : undefined
  const initial = kept ? kept.logger : (saved?.logger ?? null)
  /**
   * Abschlussangaben im Zwischenstand (R11.6): Anstrengung, Dauer, Rückmeldung
   * und Beschwerden gingen beim Neuladen verloren, die Sätze nicht. Wer nach
   * dem letzten Satz die RPE gewählt hat und dann das Handy sperrt, soll sie
   * nicht noch einmal suchen müssen.
   */
  const restoreFinish = useRef<FinishDraft | null>(finishDraftOf(saved?.finish))
  const lastFinish = useRef<FinishDraft>(restoreFinish.current ?? EMPTY_FINISH)
  // Sätze vor Lauf oder Uhr (gemischte Einheit): dann gilt die eigene Laufzeit, nicht die des Laufs.
  const [hadSets] = useState(() => (saved?.sets?.length ?? 0) > 0)
  // Intervalluhr und Puls aus dem Zwischenstand, je einmal für die Einheit, mit der geöffnet wurde.
  const restored = useRef({ session: session?.id, timer: saved?.timer, hr: parseHrSummary(saved?.hr) })

  const steps = useMemo(() => (session ? stepsOf(session) : []), [session])
  const [step, setStep] = useState(0)
  const [running, setRunning] = useState(false)
  const [remaining, setRemaining] = useState(0)
  const endAt = useRef(0)
  // Uhr in diesem Durchgang benutzt: erst dann gehört ihr Stand in den Zwischenstand.
  const timerUsed = useRef(false)
    const [rpe, setRpe] = useState<number | null>(() => restoreFinish.current?.rpe ?? null)
  const [minutes, setMinutes] = useState<number | null>(() => restoreFinish.current?.minutes ?? null)
  const [liveHr, setHr] = useState<HrSummary | null>(null)
  const priorHr = session?.id === restored.current.session ? restored.current.hr : null
  const hr = mergeHr(priorHr, liveHr)
  const [feedback, setFeedback] = useState<number | null>(() => restoreFinish.current?.feedback ?? null)
  // Der Haken «Beschwerden» kommt aus dem Gerät, nicht aus diesem Bildschirm (`painTick.ts`).
  const [reports, setReports] = useState(ownPendingReports)
  useEffect(() => onPendingReportsChange(() => setReports(ownPendingReports())), [])
  const tickAthlete = athletes.find((a) => a.id === activeAthleteId)
  const active = useActiveWorkout()
  const tickOf = (key: string): TickUnit | null => {
    const [sessionId, planned] = key.split('|')
    const weekday = block?.sessions.find((s) => s.id === sessionId)?.day
    return block && weekday != null ? { blockId: block.id, sessionId, weekday, rotation: block.rotation === true, planned: planned ?? null } : null
  }
  const shownTick = occurrence ? tickOf(unitKey(occurrence)) : null
  const pain = tickAthlete != null && shownTick != null && (hasPainTick(reports, tickAthlete, shownTick) || draftHasPain(active, tickAthlete, shownTick))
  const tick = (key: string, on: boolean) => {
    const unit = tickOf(key)
    if (unit && tickAthlete) (on ? setPainTick : untickPain)(tickAthlete, unit)
  }
  // Ein Zwischenstand von vorher trägt den Haken nur in sich: einmal ablegen, vor dem ersten Schreiben unten.
  useEffect(() => {
    if (!occurrence) return
    if (finishDraftOf(saved?.finish)?.pain) tick(unitKey(occurrence), true)
    for (const [key, u] of units.current) if (u.finish.pain) tick(key, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // Vollbild der Intervalle (Ansatz A): öffnet beim Start, ✕ führt zurück in die Einheit.
  const [stage, setStage] = useState(false)
  const [locked, setLocked] = useState(false)
  // Training starten: Blatt, Werte des Blatts, Satz-Vollbild, Zeit-Vollbild.
  const [sheet, setSheet] = useState(false)
  // Das Startblatt ist beantwortet: nach dem Neuladen steht es nicht noch einmal da und überschreibt die Werte.
  const [overrides, setOverrides] = useState<SetOverrides | null>(() => (kept ? (kept.sheet ?? null) : (saved?.sheet ?? null)))
  const [stageRequest, setStageRequest] = useState(0)
  const [timeStage, setTimeStage] = useState(false)
  const [timeSub, setTimeSub] = useState<string | null>(null)
  const [openSets, setOpenSets] = useState<number | null>(null)
  const begun = useRef(false)
  const booked = useRef(false)

  // Zurück aus Lauf oder Rundenuhr: gemessene Dauer und Anstrengung übernehmen; gespeichert wird hier.
  const location = useLocation()
  const fromWorkout = (location.state as { fromWorkout?: { durationMin: number; rpe: number; distanceM: number | null; rounds?: number | null; reps?: number | null; note?: string; hr?: HrSummary | null } } | null)?.fromWorkout ?? null
  // Mit `auto=1` einmal je Öffnen starten — bei Kraft erst, wenn die Übungsdatenbank weiß, welche Übung eine Last trägt.
  useEffect(() => {
    if (!auto || begun.current || !session || !plan || fromWorkout) return
    if ((plan.target === 'sets' || plan.kind === 'mixed') && hasLoad == null) return
    begun.current = true
    begin()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, session?.id, hasLoad])

  useEffect(() => {
    if (!fromWorkout) return
    if (!hadSets) setMinutes(fromWorkout.durationMin)
    setRpe(fromWorkout.rpe)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key])

  useEffect(() => {
    const timer = session?.id === restored.current.session ? parseIntervalTimer(restored.current.timer, steps.length) : null
    // Lief die Uhr, holt der Takt die verstrichene Zeit nach (feste Zeitpunkte).
    if (timer?.endAt != null) endAt.current = timer.endAt
    timerUsed.current = timer != null
    setStep(timer?.step ?? 0)
    setRunning(timer?.endAt != null)
    setRemaining(timer ? (timer.endAt != null ? Math.max(0, (timer.endAt - Date.now()) / 1000) : timer.remaining) : (steps[0]?.seconds ?? 0))
    // Leer = die gemessene Dauer (steht als Platzhalter im Feld). Beim
    // Fortsetzen nach dem Neuladen die gesicherte Angabe — einmal.
    setMinutes(restoreFinish.current?.minutes ?? (!hadSets ? (fromWorkout?.durationMin ?? null) : null))
    restoreFinish.current = null
    setHr(null)
  }, [session?.id, steps])

  // Abschlussangaben in den Zwischenstand, nur bei echter Änderung: das
  // Wiederherstellen selbst ist keine Aktivität und darf die 3-h-Regel
  // nicht aufschieben.
  useEffect(() => {
    const finish: FinishDraft = { rpe, minutes, feedback, pain }
    if (JSON.stringify(finish) === JSON.stringify(lastFinish.current)) return
    lastFinish.current = finish
    run.mergeData({ finish })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rpe, minutes, feedback, pain])

  useEffect(() => {
    if (!running) return
    const id = setInterval(() => {
      // Die Schritte hängen an festen Zeitpunkten: was im Hintergrund verstrichen
      // ist, wird in einem Zug nachgeholt, nicht Schritt für Schritt neu begonnen.
      let next = step
      while (endAt.current <= Date.now() && next + 1 < steps.length) {
        next += 1
        endAt.current += steps[next].seconds * 1000
      }
      const left = (endAt.current - Date.now()) / 1000
      if (left <= 0) {
        setStep(next)
        setRunning(false)
        setRemaining(0)
        cueDone()
        announce({ phrase: 'done' }, t('workout.clock.say.done'), locale)
        return
      }
      setRemaining(left)
      if (next === step) return
      // Nächster Schritt: Ton und Vibration (iOS kennt nur den Ton).
      setStep(next)
      if (steps[next].kind === 'work') {
        cueWork()
        announce({ phrase: 'go' }, t('workout.clock.say.go'), locale)
      } else {
        cueRest()
        announce({ phrase: 'rest' }, t('workout.clock.say.rest'), locale)
      }
    }, 250)
    return () => clearInterval(id)
  }, [running, steps, step])

  // Intervalluhr in den Zwischenstand: bei Start, Halt und Schrittwechsel. Unberührt wird nichts geschrieben.
  useEffect(() => {
    // Auch das Ende einer Ein-Schritt-Uhr zählt: sonst liefe sie nach dem Neuladen erneut ab.
    if (running || step > 0) timerUsed.current = true
    if (steps.length === 0 || !timerUsed.current) return
    run.mergeData({ timer: { step, remaining, endAt: running ? endAt.current : null } }, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, step, running ? 0 : remaining])

  useEffect(() => {
    if (liveHr) run.mergeData({ hr: mergeHr(priorHr, liveHr) }, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveHr])

  const lockedStored = lockedPlan(chosen ?? shownBlock(trainingBlocks), trainingPlanMode())
  // Begonnene Einheit, die hier niemand mehr öffnen kann: sichern und beenden.
  const unfinished = heldUnit?.kind === 'plan' && trainingPlanMode() === 'off' ? <UnfinishedUnit unit={heldUnit} /> : null
  if (lockedStored) return <PlanLockedPage title={t('player.title')} block={lockedStored}>{unfinished}</PlanLockedPage>
  if (trainingPlanMode() === 'off' && !block) return <>{<NoPlanOff title={t('player.title')} stored={trainingBlocks.length > 0} />}{unfinished}</>
  if (!block) return <EmptyScreen eyebrow={t('planHub.eyebrow')} title={t('player.title')} body={t('player.noBlock')} to="/plan/block" go={t('player.toBlock')}>
    {/* Ohne Block muss niemand leer weiter: die eigene Einheit ist einen Tipp entfernt. */}
    <Link to="/plan/frei/neu" className="mt-2 flex min-h-12 w-full items-center justify-center rounded-pill bg-accent-quiet px-6 py-2 text-center text-[15px] font-semibold text-accent-text">{t('start.build')}</Link>
    <RecentWorkouts testId="player-recent" />
  </EmptyScreen>
  if (!session || !occurrence) return <EmptyScreen eyebrow={t('planHub.eyebrow')} title={t('player.title')} body={t('player.none')} to="/plan/block" go={t('player.toBlock')}><RecentWorkouts testId="player-recent" /></EmptyScreen>

  const toggle = (openStage = true) => {
    if (steps.length === 0) return
    if (!running) {
      unlockCues(locale)
      endAt.current = Date.now() + remaining * 1000
      if (openStage) setStage(true)
    }
    setRunning((r) => !r)
  }
  /** Nächster Schritt sofort (Rest des laufenden überspringen). */
  const skipStep = () => {
    const next = step + 1
    if (next >= steps.length) {
      setRunning(false)
      setRemaining(0)
      return
    }
    if (steps[next].kind === 'work') cueWork()
    else cueRest()
    setStep(next)
    setRemaining(steps[next].seconds)
    endAt.current = Date.now() + steps[next].seconds * 1000
  }
  // Abgehakte Sätze und eine gemessene Dauer gehören zu dieser Einheit: dann bleibt es bei ihr.
  const switchLocked = log.sets.length > 0 || fromWorkout != null
  const switchTo = (o: Occurrence) => {
    if (switchLocked || keyOf(o) === keyOf(occurrence)) return
    units.current.set(unitKey(occurrence), { logger: loggerNow.current, finish: { rpe, minutes, feedback, pain }, sheet: overrides })
    const next = units.current.get(unitKey(o))
    const finish = next?.finish ?? EMPTY_FINISH
    loggerNow.current = next?.logger ?? null
    run.retarget({ path: `/plan/heute?s=${encodeURIComponent(o.session.id)}&d=${o.planned}`, title: sessionName(o.session, t), plannedMin: o.session.plannedDurationMin, data: { ...(next ? { logger: next.logger, finish, sheet: next.sheet ?? null } : {}), units: Object.fromEntries(units.current) } })
    setPickedKey(keyOf(o))
    setParams({ s: o.session.id, d: o.planned }, { replace: true })
    // Alles, was nur für die bisherige Einheit galt.
    restoreFinish.current = finish
    lastFinish.current = finish
    setRpe(finish.rpe)
    setMinutes(finish.minutes)
    setFeedback(finish.feedback)
    setLog({ sets: [], swaps: [] })
    setOpenSets(null)
    setOverrides(next?.sheet ?? null)
    setStageRequest(0)
    setSheet(false)
    setStage(false)
    setTimeStage(false)
    setRunning(false)
    // Zwei Termine derselben Einheit: die Uhr beginnt trotzdem neu.
    timerUsed.current = false
    setStep(0)
    setRemaining(steps[0]?.seconds ?? 0)
    setHr(null)
  }
  // Beschwerden verlassener Einheiten: nie der gezeigten zugeordnet. Ohne Dauer auf Wunsch gleich ohne Einheit festgehalten.
  const viewed = viewedPain(units.current, unitKey(occurrence))
  const unbegun = viewed.filter((key) => !realDraft(units.current.get(key)!.finish))
  const keepViewedPain = () => {
    const athlete = athletes.find((a) => a.id === activeAthleteId)
    if (!athlete) return
    writePendingReports([...readPendingReports(), looseReport(newId(), athlete, heldUnit?.user ?? deviceAccount(), today)])
    for (const key of unbegun) {
      const u = units.current.get(key)
      if (u) units.current.set(key, { ...u, finish: { ...u.finish, pain: false } })
      tick(key, false)
    }
    run.mergeData({ units: Object.fromEntries(units.current) })
    setPainKept(true)
  }
  const back = `/plan/heute?s=${encodeURIComponent(session.id)}&d=${occurrence.planned}`
  const starts = startSuggestions(session)
  // Die Einheit im Player gibt den Platz frei, solange noch kein Satz erfasst ist — sonst fragt der Lauf, was gelten soll.
  const leave = () => {
    // Angaben zu Beschwerden verschwinden nicht mit dem Platz: dann ruht die Einheit unter Lauf oder Uhr.
    if (log.sets.length === 0 && !pain && feedback == null && viewed.length === 0) run.clear()
  }
  /**
   * Training starten (A1–A4): Blatt, wo es nützt, sonst gleich das Vollbild
   * der Art. Gemischt: nach dem Kraftblock führt derselbe Knopf zum nächsten Block.
   */
  function begin() {
    if (!session || !plan) return
    if ((plan.target === 'sets' || plan.kind === 'mixed') && openSets === 0 && log.sets.length > 0 && plan.suggestion) return launchNext()
    if (plan.target === 'sets' || plan.kind === 'mixed') {
      // Schon begonnen: zurück ins Vollbild, ohne Blatt.
      if (log.sets.length > 0 || (overrides && openSets !== 0)) return openSetStage()
      return plan.sheet ? setSheet(true) : openSetStage()
    }
    if (plan.target === 'clock' && plan.suggestion) {
      leave()
      navigate(startHref(plan.suggestion, `/plan/heute?s=${encodeURIComponent(session.id)}&d=${occurrence?.planned ?? ''}`, { go: '1' }), { replace: auto })
      return
    }
    if (plan.target === 'steps') return toggle(!card)
    if (plan.sheet) return setSheet(true)
    openTimeStage(null)
  }
  function openSetStage() {
    if (!card) setStageRequest((n) => n + 1)
  }
  function openTimeStage(sub: string | null) {
    setTimeSub(sub)
    if (!card) setTimeStage(true)
  }
  /** Gemischt, Kraftblock fertig: der nächste Block (Lauf oder Uhr mit den Zahlen des Plans). */
  function launchNext() {
    if (!plan?.suggestion || !session || !occurrence) return
    navigate(startHref(plan.suggestion, `/plan/heute?s=${encodeURIComponent(session.id)}&d=${occurrence.planned}`, { go: '1' }))
  }
  function onSheet(r: SheetResult) {
    setSheet(false)
    if (!session || !occurrence || !plan) return
    if (r.kind === 'sets') {
      const o: SetOverrides = {}
      for (const x of r.parts) o[x.part] = { weightKg: x.load ? x.weightKg : undefined, reps: x.reps, sets: x.sets }
      setOverrides(o)
      run.mergeData({ sheet: o })
      openSetStage()
      return
    }
    if (r.kind === 'cyclic') {
      const c = cyclicDefaults(session, plan)
      if (c) writeTargets(targetKey(r.unit, c.text), { value: r.value })
      openTimeStage(r.value != null ? t(`startSheet.sub.${r.unit}`, { value: formatTarget(r.unit, r.value) }) : null)
      return
    }
    const sug = plan.suggestion
    if (!sug || (sug.kind !== 'run_intervals' && sug.kind !== 'run_free')) return
    const v = r.values
    const modes = ['pace', 'seg', 'dur', 'dist'] as const
    writeTargets(targetKey('run', sug.planText), { mode: modes.indexOf(v.mode), value: v.value, restS: v.restS, rest: v.rest ? (['jog', 'walk', 'stand'] as const).indexOf(v.rest) : null })
    const extra: Record<string, string> = { go: '1' }
    if (v.rest) extra.rest = v.rest
    if (v.value != null) extra[v.mode === 'pace' ? 'pace' : v.mode === 'seg' ? 'segS' : v.mode === 'dur' ? 'durMin' : 'distM'] = String(v.value)
    const x = sug.kind === 'run_intervals' ? { ...sug, reps: v.reps ?? sug.reps, workM: v.workM ?? sug.workM, restS: v.restS ?? sug.restS } : sug
    leave()
    navigate(startHref(x, `/plan/heute?s=${encodeURIComponent(session.id)}&d=${occurrence.planned}`, extra), { replace: auto })
  }
  const current = steps[step]
  const finished = steps.length > 0 && step === steps.length - 1 && !running && remaining === 0

  // Eingetragen geht vor gemessen. Ohne beides wird keine Dauer erfunden.
  const durationMin = minutes ?? (run.workout ? measuredMinutes(run.workout, run.now) : null)
  const minutesProblem = durationMin == null ? 'player.minutesMissing' : validMinutes(durationMin) ? null : 'player.minutesInvalid'
  // Puls vom Gurt hier, sonst der aus dem Lauf, der für diese Einheit lief.
  // Beides (gemischte Einheit): nach Zahl der Werte zusammengeführt.
  const pulse = mergeHr(hr, fromWorkout?.hr ?? null)

  // Nach dem Speichern rückt die nächste Einheit nach: ein zweiter Tipp trüge sonst sie ein.
  const done = () => {
    if (booked.current || rpe == null || durationMin == null || minutesProblem || focusUnreadable(UNREAD_SET)) return
    booked.current = true
    const summary = summarizeSession(log.sets, workouts, catalogKeyOf)
    const planDay = planDayFor(block, occurrence.planned, today)
    const swaps = log.swaps.map(({ part, from, to, toName }) => ({ part, from, to, toName }))
    completePlannedSession({
      blockId: block.id,
      sessionId: session.id,
      day: today,
      durationMin,
      rpe,
      kind: diaryKindOf(session.primaryIntent),
      hr: pulse ? { avg: pulse.avg, max: pulse.max } : null,
      feedback,
      pain,
      planDay,
      sets: log.sets,
      swaps,
      title: sessionName(session, t),
      substitutions: log.swaps.filter((x) => x.keep).map(({ from, fromName, to, toName }) => ({ from, fromName, to, toName })),
      // Ergebnis aus Rundenuhr oder Lauf (Schema 47): Runden, Wdh, Strecke an der Erledigung.
      result: fromWorkout ? { rounds: fromWorkout.rounds ?? null, reps: fromWorkout.reps ?? null, distanceM: fromWorkout.distanceM } : null,
      note: fromWorkout?.note,
    })
    // Zugewiesener Block: Fortschritt nachmelden (best effort, ohne Netz geht es später).
    if (block.assignmentId) void syncAssignedCompletions({ ...block, completions: [...block.completions, { sessionId: session.id, day: today, durationMin, rpe, diarySessionId: null, avgHr: pulse?.avg ?? null, maxHr: pulse?.max ?? null, feedback, pain, planDay, sets: log.sets, swaps }] })
    const athlete = athletes.find((a) => a.id === activeAthleteId)
    if (athlete && path) keepLeftPain({ units: Object.fromEntries(units.current) }, path, athlete, heldUnit?.user ?? deviceAccount(), today, t)
    run.clear()
    // Die Angabe steht jetzt an der Erledigung oder als eigene Meldung.
    tick(unitKey(occurrence), false)
    for (const [key, u] of units.current) if (u.finish.pain) tick(key, false)
    const state: SummaryState = { title: sessionName(session, t), kind: 'strength', durationMin, rpe, hr: pulse ? { avg: pulse.avg, max: pulse.max } : null, summary, distanceM: null, rounds: null, back: '/plan/block' }
    navigate('/plan/fertig', { state, replace: true })
  }

  return (
    <div data-testid="session-player" className="pb-8">
      {/* Bildkarte der Einheit: erste bebilderte Übung, Titel hell auf dunklem Grund. */}
      <header className="photo-card mt-1 mb-2 min-h-[196px] p-5 pt-16">
        <CoverImage src={sessionImage(session)} lazy={false} className="photo-card__img" />
        <Link to="/plan" aria-label={t('look.player.close')} className="absolute top-3 right-3 inline-flex size-11 items-center justify-center rounded-pill bg-white/90 text-[#0F172A]">
          <X size={20} aria-hidden />
        </Link>
        {run.workout && <p className="mb-1 text-[14px] font-semibold text-[var(--k-deep-accent)] tabular-nums" data-testid="player-elapsed">{t('workout.running', { time: formatClock(run.elapsedS) })}</p>}
        <span className="text-[13px] text-white/85">{t('player.eyebrow')} · {sessionSource(session, t)}</span>
        <h1 className="mt-1 max-w-[80%] font-display text-[28px] leading-[1.12] font-bold text-white hyphens-auto [overflow-wrap:anywhere]">{sessionName(session, t)}</h1>
      </header>
      <div className="mb-3 flex min-h-11 items-center gap-4">
        <ReviewMark state={review} testId="player-unreviewed" />
        <InfoNote text={t('player.intro')} />
      </div>
      <WithheldPlanNote planId={block.libraryPlanId} className="mb-4" />
      {run.conflict && <WorkoutConflict other={run.conflict} onReplace={() => run.replace()} onSaved={() => run.replace()} />}
      {open.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={t('player.pick')}>
          {open.map((o) => (
            <button key={keyOf(o)} type="button" aria-pressed={keyOf(o) === keyOf(occurrence)} disabled={switchLocked && keyOf(o) !== keyOf(occurrence)} onClick={() => switchTo(o)} className={cn('min-h-11 rounded-pill border px-4 text-[13px] disabled:opacity-45', keyOf(o) === keyOf(occurrence) ? 'border-accent bg-accent-quiet text-accent-text' : 'border-line')}>
              {sessionName(o.session, t)}
            </button>
          ))}
          {switchLocked && <p className="w-full text-[12px] text-ink-secondary" data-testid="player-switch-locked">{t('player.switchLocked')}</p>}
        </div>
      )}
      <ViewedPainNote
        titles={viewed.map((key) => {
          const s = block.sessions.find((x) => x.id === key.split('|')[0])
          return s ? sessionName(s, t) : ''
        })}
        kept={painKept}
        onKeep={unbegun.length ? keepViewedPain : undefined}
      />
      <Panel className="mb-4" data-testid="player-start">
        <div className="space-y-2 px-4 py-4">
          {/* A1: genau ein Hauptknopf. Die übrigen Wege stehen klein darunter. */}
          <button type="button" onClick={begin} disabled={plan != null && (plan.target === 'sets' || plan.kind === 'mixed') && hasLoad == null} data-testid="player-go" className="k-action flex min-h-14 w-full items-center justify-center gap-2 px-5 text-[17px] font-semibold disabled:opacity-60">
            <Play size={18} aria-hidden fill="currentColor" />
            {plan?.kind === 'mixed' && openSets === 0 && log.sets.length > 0 && plan.suggestion ? t('player.goNext') : log.sets.length > 0 ? t('player.goOn') : t('player.startTitle')}
          </button>
          {starts.map((x, i) => (
            <Link key={i} to={startHref(x, back)} onClick={leave} data-testid={`player-start-${x.kind}`} className="flex min-h-11 items-center gap-3 rounded-pill border border-line px-5 text-[14px]">
              <Play size={18} aria-hidden />
              <span className="flex-1">
                {x.kind === 'run_intervals' ? t('player.startRunIntervals', { reps: x.reps, m: x.workM }) : x.kind === 'clock_intervals' ? t('player.startClockIntervals', { rounds: x.rounds, s: x.workS }) : t('player.startRun')}
              </span>
            </Link>
          ))}
          <div className="flex flex-wrap gap-2">
            <Link to={`/plan/uhr?${new URLSearchParams({ back })}`} onClick={leave} data-testid="player-start-clock" className="inline-flex min-h-11 items-center gap-2 rounded-pill border border-line px-4 text-[13px]"><Timer size={15} aria-hidden />{t('player.startClock')}</Link>
            {/* Nennt die Einheit selbst schon «Lauf starten», steht es nicht ein zweites Mal darunter. */}
            {!starts.some((x) => x.kind === 'run_free') && <Link to={`/plan/lauf?${new URLSearchParams({ back })}`} onClick={leave} data-testid="player-start-run" className="inline-flex min-h-11 items-center gap-2 rounded-pill border border-line px-4 text-[13px]"><Play size={15} aria-hidden />{t('player.startRun')}</Link>}
          </div>
          {fromWorkout && <p className="text-[13px] text-accent-text" data-testid="player-from-workout">{fromWorkout.distanceM ? t('player.fromWorkoutDist', { min: fromWorkout.durationMin, km: (fromWorkout.distanceM / 1000).toFixed(2).replace('.', ',') }) : t('player.fromWorkout', { min: fromWorkout.durationMin })}{fromWorkout.rounds != null ? ` · ${t('stage.result.rounds')} ${fromWorkout.rounds}` : ''}{fromWorkout.reps != null ? ` · ${t('workout.summary.reps')} ${fromWorkout.reps}` : ''}</p>}
          {fromWorkout?.note && <p className="text-[13px] text-ink-secondary" data-testid="player-workout-note">{fromWorkout.note}</p>}
          <p className="text-[12px] text-ink-muted">{t('player.startNote')}</p>
        </div>
      </Panel>

      <Panel className="mb-4">
        <div className="px-4 py-4">
          {occurrence.date !== today && <p className="mb-2 text-[12px] text-ink-secondary" data-testid="player-other-day">{t('start.countsFor', { date: `${occurrence.date.slice(8, 10)}.${occurrence.date.slice(5, 7)}.` })}</p>}
          {occurrence.moved && <p className="mb-2 text-[12px] text-ink-secondary" data-testid="player-moved">{t('cal.movedFrom', { date: `${occurrence.planned.slice(8, 10)}.${occurrence.planned.slice(5, 7)}.` })}</p>}
          {session.blocks.map((b, i) => (b.type === 'library_exercise' || b.type === 'strength' || b.type === 'exercise' ? null : <p key={i} className="text-[14px]">{blockText(b, t, exercises)}</p>))}
          <SetLogger
            key={unitKey(occurrence)}
            elapsedS={run.workout ? run.elapsedS : null}
            session={session}
            exercises={exercises}
            planSubs={planSubs}
            minor={minor}
            blocks={lockBlocks}
            workouts={workouts}
            initial={initial}
            overrides={overrides}
            stageRequest={stageRequest}
            onChange={(next) => {
              setLog(next)
              loggerNow.current = next.logger
              setOpenSets(Object.values(next.logger.rows).flat().filter((r) => !r.done).length)
              // Die erfassten Sätze stehen mit im Zwischenstand: gesichert, falls die Einheit vergessen wird (A8).
              run.mergeData({ logger: next.logger, sets: next.sets })
            }}
          />
          <SessionWhy session={session} block={block} />
          {steps.length > 0 && !stage && (
            <div className="mt-4 text-center" data-testid="player-timer">
              <p className="label-tag">{current ? t(current.kind === 'work' ? 'player.work' : 'player.rest', { index: current.index, of: current.of }) : ''}</p>
              <p className="readout text-[56px] leading-none" aria-live="off" data-testid="player-clock">{mmss(remaining)}</p>
              <div className="mt-3 flex justify-center gap-2">
                <button type="button" onClick={() => toggle()} data-testid="player-toggle" className="k-action min-h-11 px-6 text-[13px] font-semibold">
                  {running ? t('player.pause') : t('player.start')}
                </button>
                <button type="button" onClick={() => setStage(true)} data-testid="player-stage-open" className="inline-flex min-h-11 items-center gap-1.5 rounded-pill border border-line px-4 text-[13px]">
                  <Maximize2 size={15} aria-hidden />{t('stage.fullscreen')}
                </button>
              </div>
              <p className="mt-2 text-[12px] text-ink-secondary">{t('player.stepOf', { step: step + 1, of: steps.length })}</p>
            </div>
          )}
          {steps.length > 0 && stage && (
            <StagePortal label={sessionName(session, t)} onEscape={locked ? undefined : () => setStage(false)}>
            <div data-testid="player-stage" data-phase={current?.kind ?? 'done'} className={STAGE_SCENE}>
              <StageBackdrop image={sessionImage(session)} phase={finished ? 'done' : !running ? null : current?.kind === 'work' ? (remaining <= 5 ? 'warn' : 'work') : 'rest'} />
              <StageHeader onClose={() => setStage(false)} closeLabel={t('stage.toCard')} closeTestId="player-stage-close" elapsedS={run.workout ? run.elapsedS : null} totalTestId="player-stage-total" onLock={() => setLocked(true)} />
              <p className={`mt-2 truncate text-center text-[14px] text-ink-secondary ${LAND_HIDE}`}>{sessionName(session, t)} · {t('player.stepOf', { step: step + 1, of: steps.length })}</p>
              {current && <Segments className={`mt-3 ${LAND_HIDE}`} total={current.of} done={current.kind === 'rest' ? current.index : current.index - 1} current={current.kind === 'work' ? current.index - 1 : null} />}
              {/* Freier Ring der Vorlage: Anteil der verbleibenden Stufe (Dauer bekannt). */}
              <div className="k-stage-ring kt-ring my-auto" data-open={finished || !current ? '' : undefined}>
                <KydonArc fraction={!finished && current && current.seconds > 0 ? Math.min(1, remaining / current.seconds) : null} variant="timer" dot />
                <div className="flex flex-col items-center px-6 text-center">
                  <p className="text-[20px] leading-tight font-semibold text-accent-text">{finished ? t('player.allDone') : current ? t(current.kind === 'work' ? 'player.work' : 'player.rest', { index: current.index, of: current.of }) : ''}</p>
                  <p className={`k-value mt-2 text-ink ${LAND_BIG}`} aria-live="off" data-testid="player-clock">{mmss(remaining)}</p>
                  {!running && !finished && <p className="mt-1 text-[15px] font-semibold text-ink-secondary">{t('workout.paused')}</p>}
                  {steps[step + 1] && <p className={`mt-1 text-[15px] text-ink-secondary ${LAND_HIDE}`}>{steps[step + 1].kind === 'rest' ? t('stage.thenRest', { time: mmss(steps[step + 1].seconds) }) : t('stage.thenWork', { time: mmss(steps[step + 1].seconds) })}</p>}
                </div>
              </div>
              <div className={LAND_HIDE}>
                <div className="flex items-center justify-between px-4">
                  <span className="size-16" />
                  <button type="button" onClick={() => toggle()} disabled={finished} aria-label={running ? t('player.pause') : t('player.start')} data-testid="player-toggle" className={cn(STAGE_BTN, 'size-24')}>
                    {running ? <PauseIcon size={34} aria-hidden /> : <Play size={34} aria-hidden />}
                  </button>
                  <button type="button" onClick={skipStep} disabled={finished} aria-label={t('workout.clock.skip')} data-testid="player-skip" className={cn(STAGE_BTN, 'size-16')}><SkipForward size={22} aria-hidden /></button>
                </div>
                {running ? (
                  <HoldButton onDone={() => { setRunning(false); setStage(false); setTimeout(() => document.querySelector('[data-testid="player-finish"]')?.scrollIntoView({ block: 'start' }), 50) }} testId="player-stage-finish-hold" className={STAGE_HOLD}>
                    {t('stage.holdToFinish')}
                  </HoldButton>
                ) : (
                  <button type="button" onClick={() => { setStage(false); setTimeout(() => document.querySelector('[data-testid="player-finish"]')?.scrollIntoView({ block: 'start' }), 50) }} data-testid="player-stage-finish" className="k-action mt-4 min-h-14 w-full text-[17px] font-semibold">{t('workout.finish')}</button>
                )}
              </div>
              {locked && <LockLayer onUnlock={() => setLocked(false)} />}
            </div>
            </StagePortal>
          )}
        </div>
      </Panel>

      <p className="mb-4">
        <Link to="/fuel" data-testid="player-to-fuel" className="inline-flex min-h-11 items-center text-[13px] text-accent-text underline underline-offset-2">{t('fuelPlan.toFuel')}</Link>
      </p>
      <LiveHr hrMax={data.profile.maxHr} target={targetOf(session)} running={running} onSummary={setHr} />
      {sheet && plan && (() => {
        const sug = plan.suggestion
        const isRun = sug != null && (sug.kind === 'run_intervals' || sug.kind === 'run_free') && plan.target === 'run'
        const sets = plan.target === 'sets' || plan.kind === 'mixed'
        const parts = sets ? sheetParts(session, plan, { byId, blocks: trainingBlocks, workouts, t }) : undefined
        return (
          <StartSheet
            title={sessionName(session, t)}
            kind={plan.kind}
            review={review}
            distanceParts={session.blocks.flatMap((p, i) => (p.type === 'library_exercise' && plannedDose(p.reps).distanceM != null ? [i] : []))}
            timeParts={session.blocks.flatMap((p, i) => (p.type === 'library_exercise' && plannedDose(p.reps).durationS != null ? [i] : []))}
            parts={parts}
            progression={parts ? sheetProgression(session, parts, { byId, blocks: lockBlocks, workouts, today, minor }) : undefined}
            run={isRun ? runDefaults(sug) : undefined}
            paceOffers={isRun ? paceOffers(sug, data.results, locale, today, data.profile) : undefined}
            cyclic={plan.kind === 'cyclic' ? (cyclicDefaults(session, plan) ?? undefined) : undefined}
            onStart={onSheet}
            onClose={() => setSheet(false)}
          />
        )
      })()}
      {timeStage && (
        <TimeStage
          title={sessionName(session, t)}
          image={sessionImage(session)}
          elapsedS={run.elapsedS}
          paused={run.workout?.pausedAt != null}
          sub={timeSub}
          onPause={() => run.pause()}
          onResume={() => run.resume()}
          onFinish={() => { run.pause(); setTimeStage(false); setTimeout(() => document.querySelector('[data-testid="player-finish"]')?.scrollIntoView({ block: 'start' }), 50) }}
          onClose={() => setTimeStage(false)}
        />
      )}

      <Panel data-testid="player-finish">
        <PanelHeader title={t('player.finish')} subtitle={finished ? t('player.allDone') : undefined} />
        <div className="space-y-3 px-4 pb-4">
          <label className="block text-[13px]">
            <span className="label-tag">{t('player.minutes')}</span>
            <CheckedNumberInput whole report={false} min={1} max={600} value={minutes} placeholder={run.workout ? String(measuredMinutes(run.workout, run.now)) : undefined} onValue={setMinutes} data-testid="player-minutes" aria-invalid={minutesProblem === 'player.minutesInvalid' || undefined} className="mt-1.5 min-h-11 w-28 rounded-md border border-line bg-surface px-3 text-[16px]" />
          </label>
          {minutesProblem && <p role="alert" className="text-[13px] text-warning" data-testid="player-minutes-problem">{t(minutesProblem)}</p>}
          <div role="radiogroup" aria-label={t('player.rpe')}>
            <span className="label-tag">{t('player.rpe')}</span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={rpe === n} data-testid={`player-rpe-${n}`} onClick={() => setRpe(n)} className={cn('min-h-11 min-w-11 rounded-pill border text-[14px]', rpe === n ? 'border-accent bg-accent text-accent-ink' : 'border-line')}>
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div role="radiogroup" aria-label={t('adapt.feedbackQ')} data-testid="player-feedback">
            <span className="label-tag">{t('adapt.feedbackQ')}</span>
            <div className="mt-1.5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,2.7em),1fr))] gap-[6px]">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={feedback === n} data-testid={`player-feedback-${n}`} onClick={() => setFeedback(feedback === n ? null : n)} className={cn('flex min-h-11 min-w-0 flex-col items-center justify-center rounded-md border px-[4px] text-[12px] leading-tight', feedback === n ? 'border-accent bg-accent text-accent-ink' : 'border-line')}>
                  <span className="text-[15px]">{n}</span>
                  <span>{t(`adapt.fb.${n}`)}</span>
                </button>
              ))}
            </div>
          </div>
          <label className="flex min-h-11 items-center gap-3 text-[14px]">
            <input type="checkbox" checked={pain} onChange={(e) => tick(unitKey(occurrence), e.target.checked)} data-testid="player-pain" className="size-5" />
            {t('adapt.pain')}
          </label>
          <button type="button" data-testid="player-done" disabled={rpe == null} onClick={done} className="k-action min-h-11 max-w-full px-6 text-[13px] font-semibold disabled:opacity-45">
            {t('player.save')}
          </button>
        </div>
      </Panel>
    </div>
  )
}

/** Abschlussangaben der laufenden Einheit, wie sie im Zwischenstand liegen. */
interface FinishDraft {
  rpe: number | null
  minutes: number | null
  feedback: number | null
  pain: boolean
}

const EMPTY_FINISH: FinishDraft = { rpe: null, minutes: null, feedback: null, pain: false }

/** Gelesen, nicht geglaubt: der Zwischenstand liegt im Gerätespeicher. */
function finishDraftOf(raw: unknown): FinishDraft | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const int = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : null)
  return { rpe: int(r.rpe, 1, 10), minutes: int(r.minutes, 1, 600), feedback: int(r.feedback, 1, 5), pain: r.pain === true }
}
