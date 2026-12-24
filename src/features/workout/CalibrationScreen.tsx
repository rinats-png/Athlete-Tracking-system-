import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Check, Loader2, X } from 'lucide-react'
import { BLOCKING_ISSUES, calibrate, CALIBRATION_WINDOW_S, calibrationIssues, collectNewReps, pushBiomechFrame, pushCalibrationFrame, startBiomech, startCalibration, summarizeCalibration, type BiomechState, type CalibrationIssue, type CalibrationRecordV1, type CalibrationSummary, type RepFeatures } from '@/domain/biomech'
import { estimateView, type CounterState, type Landmark } from '@/domain/repCounter'
import { finishSession, mainCounter, startSession, stepSession, type MotionSession } from '@/domain/motionSession'
import { evaluateReference, finishReferenceRecording, REFERENCE_LIMITS, type ReferenceAttempt, type ReferenceRepsV1, type ViewSample } from '@/domain/referenceReps'
import { poseModelId } from '@/domain/motionRecord'
import { startPipeline, stepPipeline, STANDARD_METHOD } from '@/domain/motionPipeline'
import { fallBackToCpu, GL_LOST, loadPoseDetector, type PoseDetector } from '@/lib/pose'
import { shouldFallBackToCpu } from '@/lib/camera/adaptive'
import { effectiveConfig, loadCameraSettings } from '@/lib/camera/settings'
import { useWakeLock } from '@/lib/useWakeLock'
import { formatNumber } from '@/lib/format'
import { useLocale } from '@/features/shared/useLocale'
import { Button } from '@/components/ui/Button'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useCalibrations } from './useCalibrations'
import { CameraExerciseList, useCountableExercises, type CountableExercise } from './CameraExerciseList'
import { attemptText, unitValue } from './feedback'

/**
 * Kalibrierung der Kamera (R12.7) — freiwillig, überspringbar, wiederholbar.
 *
 * Ablauf: Ansicht wählen (seitlich / von vorn) → Kamera → einige Sekunden
 * ruhig stehen, die Qualitätsprüfung läuft live und nennt das Problem →
 * Ergebnis mit Qualität → speichern oder verwerfen. Gerechnet wird in
 * `domain/biomech/calibration.ts`; hier nur Kamera, Anzeige und Ablage.
 *
 * Keine Idealwinkel: erfasst wird die EIGENE Ausgangsstellung und die eigenen
 * Proportionen im Bild (docs/r12/kalibrierung.md). Kein Bild und keine
 * Punktfolge wird gespeichert; der Puffer (8 s) lebt nur im Speicher dieses
 * Bildschirms. Abgelegt wird nur der Datensatz `CalibrationRecordV1`, dauerhaft
 * über die Ablage aus R12.9 (`useCalibrations`, Schema 49).
 *
 * Zeitbasis (R12.R): neue Kamerabilder über `requestVideoFrameCallback`
 * (Aufnahmezeitpunkt, wo der Browser ihn nennt, sonst Zeitpunkt des Rückrufs —
 * je Lauf eine Quelle), sonst jede Bildwiederholung (`requestAnimationFrame`),
 * wie beim Kamerazähler. So wird jedes Kamerabild genau einmal erkannt. Beim
 * Verlassen werden Rückruf und Bildwiederholung abgemeldet.
 *
 * Erkennung wie im Satz (R12.19f): Kamera, Modell, Rechenweg und Auflösung
 * aus dem Kameramodus dieses Geräts (`lib/camera/settings`, wie
 * `CameraCounter`). Vorher lud die Kalibrierung immer «lite» mit der
 * Vorderkamera in 640 × 480: Hatte der Leistungstest «full» übernommen,
 * passte keine Referenz zum Satz (Auswahl je Modell, `referenceFor`), und
 * Stand- und Satzwerte kamen aus verschiedenen Modellen.
 *
 * Referenzwiederholungen (R12.19c, `domain/referenceReps.ts`), freiwillig:
 * Nach dem Stehen zählt derselbe Zähler wie im Satz (`stepCounter`) 3–5
 * Wiederholungen der gewählten Übung. Unbrauchbare Versuche werden mit Grund
 * verworfen; das Ergebnis (eigener Umfang, Verlauf, Dauer) lässt sich
 * wiederholen, verwerfen oder speichern und in der Übersicht zurücksetzen.
 * Gespeichert getrennt nach Übung, Ansicht und Modell; dieselben
 * Wiederholungen füllen den Umfang der Kalibrierung (`calibrate(summary,
 * { rule, reps })`), damit die Merkmale `*.rel` im Satz belegt sind. Die
 * Referenz ist Vergleichsbasis, keine Idealausführung.
 */

type Stage = 'intro' | 'loading' | 'denied' | 'unsupported' | 'stand' | 'reps' | 'done'

/** Laufende Aufnahme der Referenzwiederholungen (lebt nur im Speicher dieses Bildschirms). */
interface Recording {
  /** Derselbe Sitzungsweg wie im Satz (R12.19a): Vorverarbeitung und Zähler aus `domain/motionSession`. */
  session: MotionSession
  counter: CounterState
  bio: BiomechState | null
  features: RepFeatures[]
  views: ViewSample[]
}
const startRecording = (ex: CountableExercise): Recording => {
  const session = startSession(ex.rule)
  return { session, counter: mainCounter(session), bio: null, features: [], views: [] }
}
/** Höchstens so viele Ansichten je Aufnahme (rund eine Minute bei 30 Bildern/s). */
const VIEW_KEEP = 2000
type View = 'side' | 'front'

/** Reihenfolge der Hinweise: das Wichtigste zuerst, immer nur einer. */
const ISSUE_ORDER: CalibrationIssue[] = ['lowVisibility', 'tooClose', 'tooFar', 'wrongView', 'notStill', 'fewFrames']

export function CalibrationScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const navigate = useNavigate()
  const { latest: saved, save: saveRecord, clear, references, saveReference, resetReference } = useCalibrations()
  const countable = useCountableExercises()
  const [view, setView] = useState<View>('side')
  // Kameramodus dieses Geräts, je Öffnen fest (wie im Kamerazähler).
  const [config] = useState(() => effectiveConfig(loadCameraSettings()))
  const [stage, setStage] = useState<Stage>('intro')
  const stageRef = useRef<Stage>(stage)
  stageRef.current = stage
  const [refEx, setRefEx] = useState<CountableExercise | null>(null)
  const refExRef = useRef(refEx)
  refExRef.current = refEx
  const [picking, setPicking] = useState(false)
  const standSum = useRef<CalibrationSummary | null>(null)
  const [standRecord, setStandRecord] = useState<CalibrationRecordV1 | null>(null)
  const rec = useRef<Recording | null>(null)
  const model = useRef<string | null>(null)
  const [attempts, setAttempts] = useState<ReferenceAttempt[]>([])
  const [refResult, setRefResult] = useState<{ attempts: ReferenceAttempt[]; usable: number; reference: ReferenceRepsV1 | null } | null>(null)
  const [issue, setIssue] = useState<CalibrationIssue | 'noBody' | null>('noBody')
  const [progress, setProgress] = useState(0)
  const [record, setRecord] = useState<CalibrationRecordV1 | null>(null)
  const video = useRef<HTMLVideoElement>(null)
  useWakeLock(stage === 'stand' || stage === 'reps')

  /** Aufnahme abschließen: bewerten, Referenz bauen, Umfang der Kalibrierung aus denselben Wiederholungen. */
  const finishReps = () => {
    const r = rec.current
    const ex = refExRef.current
    const sum = standSum.current
    if (!r || !ex || !sum || !standRecord) return
    rec.current = null
    const done = mainCounter(finishSession(r.session))
    let features = r.features
    try {
      if (r.bio) features = [...features, ...collectNewReps(r.bio, done.reps.reps).features]
    } catch {
      /* Merkmale sind Zugabe; die Referenz hängt nicht daran. */
    }
    const at = new Date().toISOString()
    const res = finishReferenceRecording({ done, views: r.views, view, model: model.current, id: `ref-${ex.rule.id}-${view}-${Date.now().toString(36)}`, createdAt: at })
    const used = new Set(res.evaluation.usable.map((x) => x.index))
    const cal = res.reference ? calibrate(sum, { rule: ex.rule.id, reps: features.filter((f) => used.has(f.rep)) }, { id: standRecord.id, createdAt: standRecord.createdAt, requireView: view }) : null
    setRecord(cal?.record ?? standRecord)
    setRefResult({ attempts: res.evaluation.attempts, usable: res.evaluation.usable.length, reference: res.reference })
    setStage('done')
  }
  const finishRepsRef = useRef(finishReps)
  finishRepsRef.current = finishReps

  useEffect(() => {
    if (stage !== 'loading' && stage !== 'stand') return
    let stream: MediaStream | null = null
    let detector: PoseDetector | null = null
    let raf = 0
    let vfc = 0
    // Beim Aufräumen hat React `video.current` schon gelöst: abgemeldet wird am Element, das den Rückruf angenommen hat.
    let vfcVideo: FrameVideo | null = null
    let stopped = false
    let frameTime: 'capture' | 'callback' | null = null
    let lastTime = -Infinity
    let goodSince: number | null = null
    let errorsInRow = 0
    let switchingToCpu = false
    let state = startCalibration()
    // R12.19a: dieselbe Vorverarbeitung wie Zähler und Prüfstand (Skelettmodul, `domain/motionPipeline`).
    let pipe = startPipeline()

    type FrameVideo = HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: (now: number, meta: { captureTime?: number }) => void) => number
      cancelVideoFrameCallback?: (handle: number) => void
    }
    // Ein Kamerabild genau einmal: mit Bild-Rückruf, sonst je Bildwiederholung.
    const schedule = () => {
      if (stopped) return
      const v = video.current as FrameVideo | null
      if (v?.requestVideoFrameCallback) {
        vfcVideo = v
        vfc = v.requestVideoFrameCallback((now, meta) => {
          vfc = 0
          frameTime ??= typeof meta?.captureTime === 'number' ? 'capture' : 'callback'
          loop(frameTime === 'capture' && typeof meta?.captureTime === 'number' ? meta.captureTime : now)
        })
      } else raf = requestAnimationFrame(() => loop(performance.now()))
    }

    const loop = (stamp: number) => {
      if (stopped) return
      const v = video.current
      if (v && detector && v.readyState >= 2 && stageRef.current === 'reps') {
        // Referenzwiederholungen: derselbe Zähler wie im Satz, dazu Merkmale und Ansicht je Bild.
        const now = stamp > lastTime ? stamp : lastTime + 0.001
        lastTime = now
        const aspect = (v.videoWidth || 4) / (v.videoHeight || 3)
        const ex = refExRef.current
        if (ex) rec.current ??= startRecording(ex)
        const r = rec.current
        if (r) {
          let lm: Landmark[] | null = null
          const before = r.counter.reps
          try {
            const res = detector.detectPose(v, now)
            const step = stepSession(r.session, { t: now / 1000, aspect, image: res?.image ?? null, world: res?.world ?? null }, { count: true })
            r.session = step.state
            lm = step.landmarks
          } catch {
            lm = null
          }
          r.counter = mainCounter(r.session)
          r.views.push({ t: now / 1000, view: lm ? estimateView(lm, aspect) : null })
          if (r.views.length > VIEW_KEEP) r.views.splice(0, r.views.length - VIEW_KEEP)
          try {
            r.bio ??= startBiomech(r.counter.rule, null)
            r.bio = pushBiomechFrame(r.bio, now / 1000, lm, null, aspect)
            const got = collectNewReps(r.bio, r.counter.reps.reps)
            r.bio = got.state
            r.features.push(...got.features)
          } catch {
            r.bio = null
          }
          const st = r.counter.reps
          if (st.reps !== before.reps || st.skipped !== before.skipped) {
            const ev = evaluateReference({ reps: st.reps, skipped: st.skipped, views: r.views, view })
            setAttempts(ev.attempts)
            // Genug brauchbare: von selbst abschließen.
            if (ev.usable.length >= REFERENCE_LIMITS.maxReps) {
              finishRepsRef.current()
              return
            }
          }
        }
      } else if (v && detector && v.readyState >= 2) {
        // Die Erkennung braucht streng steigende Zeitpunkte.
        const now = stamp > lastTime ? stamp : lastTime + 0.001
        lastTime = now
        let lm: Landmark[] | null = null
        const aspect = (v.videoWidth || 4) / (v.videoHeight || 3)
        const active = detector
        try {
          const res = active.detectPose(v, now)
          const step = stepPipeline(pipe, { t: now / 1000, aspect, image: res?.image ?? null, world: res?.world ?? null })
          pipe = step.state
          lm = step.frame.points[STANDARD_METHOD]
          errorsInRow = 0
        } catch (e) {
          lm = null
          errorsInRow++
          // Wie im Zähler (R12.19e): GPU ausgefallen → GPU-Erkennung schließen, mit der CPU weiter.
          if (!switchingToCpu && (shouldFallBackToCpu(errorsInRow, active.info.delegate) || (errorsInRow >= 3 && e instanceof Error && e.message === GL_LOST))) {
            switchingToCpu = true
            detector = null
            fallBackToCpu(active, e instanceof Error ? e.message : String(e))
              .then((cpu) => {
                if (!stopped) detector = cpu
              })
              .catch(() => {
                if (!stopped) setStage('unsupported')
              })
          }
        }
        const before = state
        state = pushCalibrationFrame(state, now / 1000, lm, aspect)
        // Kein Körper in diesem Bild: der Puffer bleibt gleich — nicht mit alten Bildern weiterzählen.
        const seen = state !== before
        const sum = summarizeCalibration(state)
        const issues = calibrationIssues(sum, view).filter((i) => BLOCKING_ISSUES.includes(i))
        const first = !seen ? 'noBody' : (ISSUE_ORDER.find((i) => issues.includes(i)) ?? null)
        // Ein Problem in der Zeitspanne setzt die Uhr zurück: ausgewertet werden die letzten 3 s, die müssen ganz gut sein.
        if (first && first !== 'fewFrames') goodSince = null
        else goodSince ??= now
        const held = goodSince == null ? 0 : Math.min(1, (now - goodSince) / (CALIBRATION_WINDOW_S * 1000))
        setIssue((x) => (x === first ? x : first))
        setProgress((p) => (Math.abs(p - held) < 0.05 && held < 1 ? p : held))
        if (held >= 1 && !first) {
          const result = calibrate(sum, null, { id: `cal-${view}-${Date.now().toString(36)}`, createdAt: new Date().toISOString(), requireView: view })
          if (result.record) {
            if (refExRef.current) {
              // Weiter mit den Referenzwiederholungen, Kamera bleibt offen.
              standSum.current = sum
              setStandRecord(result.record)
              rec.current = null
              setAttempts([])
              // Sofort umschalten, nicht erst beim nächsten Zeichnen: das nächste Bild gehört schon zur Aufnahme.
              stageRef.current = 'reps'
              setStage('reps')
              schedule()
              return
            }
            setRecord(result.record)
            setStage('done')
            return
          }
          goodSince = null
        }
      }
      schedule()
    }

    ;(async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStage('unsupported')
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: config.facing, width: { ideal: config.width }, height: { ideal: config.height } }, audio: false })
      } catch {
        if (!stopped) setStage('denied')
        return
      }
      if (stopped) {
        stream.getTracks().forEach((tr) => tr.stop())
        return
      }
      if (video.current) {
        video.current.srcObject = stream
        await video.current.play().catch(() => {})
      }
      try {
        detector = await loadPoseDetector({ model: config.model, delegate: config.delegate })
      } catch {
        if (!stopped) setStage('unsupported')
        return
      }
      if (stopped) return
      model.current = poseModelId(detector.info.model)
      // «Wiederholen» der Referenz öffnet die Kamera neu, ohne das Stehen zu wiederholen.
      if (stageRef.current !== 'reps') setStage('stand')
      schedule()
    })()

    return () => {
      stopped = true
      cancelAnimationFrame(raf)
      if (vfc) vfcVideo?.cancelVideoFrameCallback?.(vfc)
      stream?.getTracks().forEach((tr) => tr.stop())
    }
    // Nur beim Öffnen der Kamera neu aufsetzen (loading → stand ist derselbe Lauf).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage === 'loading' || stage === 'stand' || stage === 'reps', view])

  const pct = (q: number) => formatNumber(Math.round(q * 100), locale, 0)
  const viewName = (v: View) => t(`calib.viewName.${v}`)
  const toIntro = () => {
    rec.current = null
    setRefResult(null)
    setStandRecord(null)
    setRecord(null)
    setIssue('noBody')
    setProgress(0)
    setStage('intro')
  }
  const start = () => {
    rec.current = null
    setRefResult(null)
    setStandRecord(null)
    setRecord(null)
    setIssue('noBody')
    setProgress(0)
    setStage('loading')
  }
  const save = () => {
    if (record) saveRecord(record)
    if (refResult?.reference) saveReference(refResult.reference)
    navigate('/plan/kamera')
  }
  /** Referenz neu aufnehmen: Stehen bleibt gültig, die Kamera öffnet wieder. */
  const retryReps = () => {
    rec.current = null
    setRefResult(null)
    setAttempts([])
    setRecord(null)
    setStage('reps')
  }
  const pickRef = (e: CountableExercise) => {
    setRefEx(e)
    setPicking(false)
    // Ansicht der Übung: Seitenregeln seitlich, Frontregeln von vorn.
    if (e.rule.view === 'side' || e.rule.view === 'front') setView(e.rule.view)
  }
  const exName = (rule: string) => countable?.find((e) => e.rule.id === rule)?.name ?? rule
  const L = REFERENCE_LIMITS
  const okCount = attempts.filter((a) => a.ok).length

  if (stage === 'intro')
    return (
      <div data-testid="calib-screen">
        <Link to="/plan/kamera" className="mb-2 inline-flex min-h-11 items-center gap-1 text-[13px] text-accent-text"><X size={16} aria-hidden />{t('workout.close')}</Link>
        <h1 className="font-display text-[34px] leading-none font-semibold">{t('calib.title')}</h1>
        <p className="mt-2 text-[15px] text-ink-secondary">{t('calib.intro')}</p>
        <p className="mt-2 text-[14px] text-ink-secondary">{t('calib.optional')}</p>
        <p className="label-tag mt-5">{t('calib.viewLabel')}</p>
        <SegmentedControl
          className="mt-1.5"
          label={t('calib.viewLabel')}
          value={view}
          onChange={setView}
          options={[
            { value: 'side', label: t('calib.view.side') },
            { value: 'front', label: t('calib.view.front') },
          ]}
        />
        <div className="mt-5 rounded-2xl bg-surface px-4 py-3" data-testid="calib-saved">
          {saved.length === 0 ? (
            <p className="text-[14px] text-ink-secondary">{t('calib.none')}</p>
          ) : (
            saved.map((r) => (
              <div key={r.view} className="flex min-h-11 items-center justify-between gap-3">
                <span className="text-[14px]">{t('calib.saved', { view: viewName(r.view as View), quality: pct(r.quality) })}</span>
                <Button variant="ghost" size="sm" onClick={() => clear(r.view)} data-testid={`calib-clear-${r.view}`}>{t('calib.clear')}</Button>
              </div>
            ))
          )}
          {references.map((r) => (
            <div key={r.id} className="flex min-h-11 items-center justify-between gap-3" data-testid={`calib-ref-saved-${r.rule}-${r.view}`}>
              <span className="text-[14px]">{t('calib.ref.savedItem', { name: exName(r.rule), view: viewName(r.view), value: unitValue(r.rom.mean, r.unit, t, locale), u: unitValue(r.rom.u, r.unit, t, locale) })}</span>
              <Button variant="ghost" size="sm" onClick={() => resetReference(r.id)} data-testid={`calib-ref-reset-${r.rule}-${r.view}`}>{t('calib.ref.reset')}</Button>
            </div>
          ))}
          <p className="mt-1 text-[12px] text-ink-muted">{t('calib.storedNote')}</p>
        </div>
        <div className="mt-5 rounded-2xl bg-surface px-4 py-3" data-testid="calib-ref">
          <p className="text-[15px] font-semibold">{t('calib.ref.title')}</p>
          <p className="mt-1 text-[14px] text-ink-secondary">{t('calib.ref.intro', { min: L.minReps, max: L.maxReps })}</p>
          {refEx && <p className="mt-2 text-[14px]" data-testid="calib-ref-chosen">{t('calib.ref.chosen', { name: refEx.name, view: viewName(view) })}</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="ghost" size="sm" onClick={() => setPicking((p) => !p)} data-testid="calib-ref-pick">{t('calib.ref.pick')}</Button>
            {refEx && <Button variant="ghost" size="sm" onClick={() => setRefEx(null)} data-testid="calib-ref-none">{t('calib.ref.none')}</Button>}
          </div>
          {picking && <CameraExerciseList onPick={pickRef} />}
        </div>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <Button variant="primary" size="lg" onClick={start} data-testid="calib-start">{t('calib.start')}</Button>
          <Button variant="ghost" size="lg" onClick={() => navigate('/plan/kamera')} data-testid="calib-skip">{t('calib.skip')}</Button>
        </div>
        <p className="mt-4 text-[12px] text-ink-muted">{t('workout.camera.privacy')}</p>
      </div>
    )

  // Ergebnis- und Wiederholungsfeld rollen in sich: quer ist der Schirm flacher als sie, «Speichern» wäre sonst unerreichbar.
  return (
    <div role="dialog" aria-modal="true" aria-label={t('calib.title')} data-testid="calib-camera" className="scope-dark fixed inset-0 z-[60] flex flex-col text-ink">
      <video ref={video} playsInline muted className={`absolute inset-0 size-full object-cover brightness-[.65] saturate-50 ${config.facing === 'user' ? '-scale-x-100' : ''}`} />
      <div className="relative flex items-center justify-between gap-2 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <button type="button" onClick={toIntro} aria-label={t('calib.close')} data-testid="calib-close" className="grid size-11 place-items-center rounded-full border border-glass-border bg-[var(--k-cover)] text-ink"><X size={20} aria-hidden /></button>
        <span className="rounded-pill bg-[var(--k-cover)] px-3 py-1.5 text-[12.5px] text-ink-secondary">{t('workout.camera.onDevice')}</span>
      </div>

      {stage === 'loading' && (
        <div className="relative m-auto flex flex-col items-center gap-3 px-6 text-center">
          <Loader2 size={28} className="animate-spin" aria-hidden />
          <p className="text-[15px]">{t('workout.camera.loading')}</p>
        </div>
      )}
      {(stage === 'denied' || stage === 'unsupported') && (
        <div className="relative m-auto max-w-sm px-6 text-center" data-testid="calib-unavailable">
          <p className="text-[16px] font-semibold">{t(stage === 'denied' ? 'workout.camera.denied' : 'workout.camera.unsupported')}</p>
          <button type="button" onClick={toIntro} className="k-action mt-4 min-h-12 px-6 font-semibold">{t('workout.camera.back')}</button>
        </div>
      )}
      {stage === 'stand' && (
        <div className="relative mt-auto px-3 pb-[max(1rem,env(safe-area-inset-bottom))]" data-testid="calib-stand">
          <div className="rounded-[var(--radius-card)] border border-glass-border bg-[var(--k-cover)] px-4 pt-4 pb-3 shadow-[inset_0_1px_0_var(--glass-edge)]">
            <p className="text-[20px] font-semibold">{t('calib.standTitle')}</p>
            <p className="mt-1 text-[14px] text-ink-secondary">{t(`calib.standHint.${view}`)}</p>
            <p className="mt-3 min-h-6 text-[15px]" data-testid="calib-issue" aria-live="polite">
              {issue && issue !== 'fewFrames' ? (issue === 'wrongView' ? t(`calib.issue.wrongView.${view}`) : t(`calib.issue.${issue}`)) : t('calib.holding')}
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-pill bg-line" aria-hidden>
              <span className="block h-full rounded-pill bg-[var(--k-green)] transition-[width] duration-200" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
            <div className="mt-3 flex justify-end">
              <button type="button" onClick={() => navigate('/plan/kamera')} className="min-h-11 rounded-pill border border-line px-4 text-[13px]">{t('calib.skip')}</button>
            </div>
          </div>
        </div>
      )}
      {stage === 'reps' && refEx && (
        <div className="relative mt-auto min-h-0 overflow-y-auto px-3 pb-[max(1rem,env(safe-area-inset-bottom))]" data-testid="calib-reps">
          <div className="rounded-[var(--radius-card)] border border-glass-border bg-[var(--k-cover)] px-4 pt-4 pb-3 shadow-[inset_0_1px_0_var(--glass-edge)]">
            <p className="text-[20px] font-semibold">{t('calib.ref.repsTitle', { name: refEx.name, min: L.minReps, max: L.maxReps })}</p>
            <p className="mt-1 text-[14px] text-ink-secondary">{t('calib.ref.repsHint')}</p>
            <p className="mt-2 text-[15px]" data-testid="calib-reps-count" aria-live="polite">{t('calib.ref.count', { ok: okCount, min: L.minReps, max: L.maxReps })}</p>
            <ul className="mt-1 text-[13px] text-ink-secondary">
              {attempts.map((a) => (
                <li key={a.n} data-testid={`calib-attempt-${a.n}`} className={a.ok ? '' : 'text-[var(--warning)]'}>{attemptText(a, t, L.maxReps)}</li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <button type="button" onClick={retryReps} data-testid="calib-reps-retry" className="min-h-11 rounded-pill border border-line px-4 text-[13px]">{t('calib.ref.retry')}</button>
              <button type="button" onClick={() => finishRepsRef.current()} disabled={okCount < L.minReps} data-testid="calib-reps-finish" className="k-action min-h-11 px-5 text-[14px] font-semibold disabled:opacity-50">{t('calib.ref.finish')}</button>
            </div>
          </div>
        </div>
      )}
      {stage === 'done' && record && (
        <div className="relative mt-auto min-h-0 overflow-y-auto px-3 pb-[max(1rem,env(safe-area-inset-bottom))]" data-testid="calib-done">
          <div className="rounded-[var(--radius-card)] border border-glass-border bg-[var(--k-cover)] px-4 pt-4 pb-3 shadow-[inset_0_1px_0_var(--glass-edge)]">
            <p className="flex items-center gap-2 text-[20px] font-semibold"><Check size={20} className="text-accent-text" aria-hidden />{t('calib.doneTitle')}</p>
            <p className="mt-1 text-[15px]">{t('calib.quality', { quality: pct(record.quality) })}</p>
            <p className="mt-1 text-[14px] text-ink-secondary">{t('calib.doneText', { view: viewName(record.view as View) })}</p>
            {refResult && refEx && (
              <div className="mt-3 border-t border-line pt-2" data-testid="calib-ref-result">
                {refResult.reference ? (
                  <>
                    <p className="text-[15px] font-semibold">{t('calib.ref.doneTitle', { name: refEx.name })}</p>
                    <p className="text-[14px]" data-testid="calib-ref-rom">{t('calib.ref.rom', { value: unitValue(refResult.reference.rom.mean, refResult.reference.unit, t, locale), u: unitValue(refResult.reference.rom.u, refResult.reference.unit, t, locale) })}</p>
                    <p className="text-[14px]" data-testid="calib-ref-path">{t('calib.ref.path', { top: unitValue(refResult.reference.top.mean, refResult.reference.unit, t, locale), bottom: unitValue(refResult.reference.bottom.mean, refResult.reference.unit, t, locale) })}</p>
                    {refResult.reference.firstShare && <p className="text-[14px]">{t('calib.ref.share', { share: formatNumber(refResult.reference.firstShare.mean * 100, locale, 0), u: formatNumber(refResult.reference.firstShare.u * 100, locale, 0) })}</p>}
                    {refResult.reference.totalS && <p className="text-[14px]" data-testid="calib-ref-duration">{t('calib.ref.duration', { value: formatNumber(refResult.reference.totalS.mean, locale, 2), u: formatNumber(refResult.reference.totalS.u, locale, 2) })}</p>}
                    <p className="text-[13px] text-ink-secondary">{t('calib.ref.used', { n: refResult.reference.n, rejected: refResult.reference.rejected })}</p>
                    <p className="mt-1 text-[13px] text-ink-secondary" data-testid="calib-ref-basis">{t('calib.ref.basis')}</p>
                  </>
                ) : (
                  <p className="text-[14px] text-[var(--warning)]" data-testid="calib-ref-failed">{t('calib.ref.failed', { ok: refResult.usable, min: L.minReps })}</p>
                )}
                <ul className="mt-1 text-[13px] text-ink-secondary">
                  {refResult.attempts.map((a) => (
                    <li key={a.n} data-testid={`calib-attempt-${a.n}`}>{attemptText(a, t, L.maxReps)}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              {refResult && <button type="button" onClick={retryReps} data-testid="calib-ref-retry" className="min-h-12 rounded-pill border border-line px-5 text-[15px]">{t('calib.ref.retry')}</button>}
              <button type="button" onClick={toIntro} data-testid="calib-discard" className="min-h-12 rounded-pill border border-line px-5 text-[15px]">{t('calib.discard')}</button>
              <button type="button" onClick={save} data-testid="calib-save" className="k-action min-h-12 px-6 text-[15px] font-semibold">{t('calib.save')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default CalibrationScreen
