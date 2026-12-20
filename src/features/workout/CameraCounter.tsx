import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Loader2, X } from 'lucide-react'
import { cameraVelocityLoss, counterSummary, criteriaForSession, estimateView, featureTally, finishCounter, missingPoints, startCounter, startReps, stepCounter, viewMatches, type CounterState, type Landmark, type RepState } from '@/domain/repCounter'
import { fromCounterSummary, POSE_MODEL_LIVE, type MotionSetSummaryV1 } from '@/domain/motionRecord'
import { newId } from '@/lib/store/localStore'
import { isDegreeMeasure, type BodyPoint, type CameraExercise } from '@/data/cameraExercises'
import { planMode } from '@/domain/planMode'
import { loadPoseDetector, type PoseDetector } from '@/lib/pose'
import { useWakeLock } from '@/lib/useWakeLock'
import { announce, cueCount, speak, unlockCues } from '@/lib/workoutCues'
import { cn } from '@/lib/utils'
import { formatNumber } from '@/lib/format'
import { useLocale } from '@/features/shared/useLocale'
import { Row } from '@/components/ui/Row'
import { CameraFeedback, SetFeedbackSummary, setSummaryFor, type FeedbackHandle } from './feedback'

/**
 * Kamera zählt mit (Mockups «Vorher: aufstellen und prüfen», «Die Kamera
 * zählt mit»).
 *
 * Ablauf: Kamera freigeben → Aufstellhilfe (ganzer Körper im Bild, richtige
 * Ansicht laut Regel, genug Licht, Telefon steht still) → zählen. Die Zahl
 * ist ein Vorschlag: −1/+1 korrigiert sie, «Satz fertig» übernimmt sie ins
 * Satz-Log. Der Mensch entscheidet. Wer die Haken nicht abwarten will,
 * zählt ohne sie.
 *
 * Was gezählt und mitgemessen wird, steht im Regelkatalog
 * (`data/cameraExercises.ts`); gezählt wird in `domain/repCounter.ts`.
 * Merkmale je Wiederholung sind Messwerte; ein Urteil nur, wo ein
 * Kriterium mit Quelle sichtbar ist (Vorschau oder geprüft). Mit der
 * Wiederholungszahl geht beim Übernehmen — direkt oder nach der
 * Zusammenfassung des Satzes (R12.8) — die verdichtete Zusammenfassung der
 * Bewegungsdaten ins Satz-Log (`domain/motionRecord.ts`, R12.9): Zeiten, Umfang,
 * relatives Tempo, Qualität je Wiederholung — keine Bilder, keine Punkte.
 *
 * Ansage: die Wiederholungszahl über die Sprachausgabe (`speak`), abschaltbar
 * wie alle Ansagen im Training.
 *
 * Kein Bild wird gespeichert oder verschickt (`lib/pose.ts`). Das Video wird
 * gespiegelt angezeigt; gerechnet wird auf dem Original.
 *
 * Tempo: je Wiederholung relativ (Grad/s im Hochweg), als Balken und als
 * Tempoverlust im Satz — nur gegen den Messfehler (`cameraVelocityLoss`,
 * Regel 7). Kein Vergleich zwischen Tagen, keine Last-Empfehlung.
 *
 * Zeitbasis: neue Kamerabilder über `requestVideoFrameCallback` (Aufnahme-
 * zeitpunkt, wo der Browser ihn nennt), sonst jedes Bild der Bildwieder-
 * holung. So wird jedes Kamerabild genau einmal erkannt (vorher lief die
 * Erkennung bei 60/120 Hz Bildschirm doppelt auf demselben Bild).
 *
 * Urteile (Kriterium mit Quelle, nur Vorschau) nur, wenn die Aufstellhilfe
 * erfüllt war; «Ohne Haken zählen» zählt, urteilt aber nicht.
 *
 * Bricht die Kamera ab (Berechtigung entzogen, anderes Programm, Gerät
 * gesperrt), sagt der Zähler das; bisher gezählte Wiederholungen lassen sich
 * noch übernehmen.
 */

type Stage = 'loading' | 'denied' | 'unsupported' | 'setup' | 'counting' | 'lost' | 'summary'

/** So lange müssen alle Haken grün sein, bevor die Zählung startet (ms). */
const READY_MS = 1500
/** Mittlere Helligkeit, unter der das Licht nicht reicht (0..255). */
const MIN_BRIGHTNESS = 45
/** Bewegung des Hüftmittelpunkts je Bild, über der das Telefon nicht still steht. */
const MAX_JITTER = 0.02

type Checks = { body: boolean; view: boolean; light: boolean; still: boolean; missing: BodyPoint[]; seen: 'side' | 'front' | 'unclear' }
const NO_CHECKS: Checks = { body: false, view: false, light: false, still: false, missing: [], seen: 'unclear' }
const sameChecks = (a: Checks, b: Checks) => a.body === b.body && a.view === b.view && a.light === b.light && a.still === b.still && a.seen === b.seen && a.missing.join() === b.missing.join()

export default function CameraCounter({ rule, name, target, onSet, onClose }: {
  rule: CameraExercise
  name: string
  target: number | null
  /** Wiederholungszahl und Bewegungsdaten des Satzes (null: nichts gezählt oder nicht berechenbar). */
  onSet: (reps: number, motion: MotionSetSummaryV1 | null) => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const video = useRef<HTMLVideoElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [stage, setStage] = useState<Stage>('loading')
  const [checks, setChecks] = useState<Checks>(NO_CHECKS)
  const [reps, setReps] = useState<RepState>(startReps)
  const [adjust, setAdjust] = useState(0)
  const stageRef = useRef<Stage>('loading')
  stageRef.current = stage
  const counter = useRef<CounterState>(startCounter(rule))
  // Technik-Rückmeldung (R12.8): Überlagerung im Bild, Zusammenfassung nach dem Satz.
  const feedback = useRef<FeedbackHandle>(null)
  const [summary, setSummary] = useState<{ s: NonNullable<ReturnType<typeof setSummaryFor>>; n: number; motion: MotionSetSummaryV1 | null } | null>(null)
  // Texte für die Ansage aus der Schleife heraus (ohne die Schleife neu zu starten).
  const sayRef = useRef<(n: number, missed: string | null) => void>(() => {})
  // Die Zahl kommt aus der eingebauten Stimme; «Ziel erreicht» und Tiefenhinweis spricht die Systemstimme (docs/stimmen.md).
  sayRef.current = (n, missed) => {
    if (missed) speak(t(`workout.camera.say.criterion.${missed}`, { count: n }), locale)
    else if (target != null && n === target) speak(t('workout.camera.say.target', { count: n }), locale)
    else announce({ number: n }, t('workout.camera.say.count', { count: n }), locale)
  }
  const readyRef = useRef<() => void>(() => {})
  readyRef.current = () => speak(t('workout.camera.say.ready'), locale)
  const mode = planMode(import.meta.env?.VITE_TRAINING_PLAN)
  // Aufstellhilfe erfüllt (alle Haken grün) — Voraussetzung für Urteile.
  const [setupPassed, setSetupPassed] = useState(false)
  const criteria = criteriaForSession(rule, mode, setupPassed)
  const criteriaRef = useRef(criteria)
  criteriaRef.current = criteria
  useWakeLock(stage === 'setup' || stage === 'counting')

  useEffect(() => {
    let stream: MediaStream | null = null
    let detector: PoseDetector | null = null
    let raf = 0
    let stopped = false
    let readySince: number | null = null
    let lastHip: { x: number; y: number } | null = null
    let lastTime = -Infinity
    let frameTime: 'capture' | 'callback' | null = null
    counter.current = startCounter(rule)
    const sampler = document.createElement('canvas')
    sampler.width = 32
    sampler.height = 24

    const brightness = (v: HTMLVideoElement) => {
      const ctx = sampler.getContext('2d', { willReadFrequently: true })
      if (!ctx) return 255
      ctx.drawImage(v, 0, 0, 32, 24)
      const d = ctx.getImageData(0, 0, 32, 24).data
      let sum = 0
      for (let i = 0; i < d.length; i += 4) sum += (d[i] + d[i + 1] + d[i + 2]) / 3
      return sum / (d.length / 4)
    }

    const draw = (lm: Landmark[] | null) => {
      const c = canvas.current
      const v = video.current
      if (!c || !v) return
      c.width = v.clientWidth
      c.height = v.clientHeight
      const ctx = c.getContext('2d')
      if (!ctx) return
      ctx.clearRect(0, 0, c.width, c.height)
      if (!lm) return
      // Gleiches Seitenverhältnis wie object-cover; gespiegelt wie das Video.
      const vw = v.videoWidth || 1
      const vh = v.videoHeight || 1
      const scale = Math.max(c.width / vw, c.height / vh)
      const ox = (c.width - vw * scale) / 2
      const oy = (c.height - vh * scale) / 2
      const px = (p: Landmark) => [c.width - (ox + p.x * vw * scale), oy + p.y * vh * scale] as const
      // Skelettfarbe aus der Rolle (Grün der dunklen Palette, scope-dark).
      const bone = getComputedStyle(c).getPropertyValue('--k-green').trim()
      ctx.strokeStyle = bone
      ctx.fillStyle = bone
      ctx.lineWidth = 4
      ctx.lineCap = 'round'
      for (const [a, b] of BONES) {
        const pa = lm[a]
        const pb = lm[b]
        if (!pa || !pb || (pa.visibility ?? 1) < 0.5 || (pb.visibility ?? 1) < 0.5) continue
        ctx.beginPath()
        ctx.moveTo(...px(pa))
        ctx.lineTo(...px(pb))
        ctx.stroke()
      }
    }

    // Ein Kamerabild genau einmal: mit Bild-Rückruf (Zeitpunkt der Aufnahme,
    // sonst des Rückrufs — je Sitzung eine Quelle), sonst je Bildwiederholung.
    const rvfc = (v: HTMLVideoElement | null) => (v as (HTMLVideoElement & { requestVideoFrameCallback?: (cb: (now: number, meta: { captureTime?: number }) => void) => number }) | null)?.requestVideoFrameCallback?.bind(v)
    const schedule = () => {
      if (stopped) return
      const req = rvfc(video.current)
      if (req)
        req((now, meta) => {
          frameTime ??= typeof meta?.captureTime === 'number' ? 'capture' : 'callback'
          loop(frameTime === 'capture' && typeof meta?.captureTime === 'number' ? meta.captureTime : now)
        })
      else raf = requestAnimationFrame(() => loop(performance.now()))
    }

    const loop = (stamp: number) => {
      if (stopped) return
      const v = video.current
      if (v && detector && v.readyState >= 2) {
        // Die Erkennung braucht streng steigende Zeitpunkte.
        const now = stamp > lastTime ? stamp : lastTime + 0.001
        lastTime = now
        let lm: Landmark[] | null = null
        try {
          lm = detector.detect(v, now)
        } catch {
          lm = null
        }
        draw(lm)
        if (stageRef.current === 'counting') feedback.current?.frame(lm, v, now / 1000)
        const aspect = (v.videoWidth || 4) / (v.videoHeight || 3)
        if (stageRef.current === 'setup') {
          const hip = lm?.[23] && lm?.[24] ? { x: (lm[23].x + lm[24].x) / 2, y: (lm[23].y + lm[24].y) / 2 } : null
          const still = hip != null && lastHip != null && Math.hypot(hip.x - lastHip.x, hip.y - lastHip.y) < MAX_JITTER
          lastHip = hip
          const missing = missingPoints(rule, lm)
          const seen = estimateView(lm, aspect)
          const next: Checks = { body: missing.length === 0, view: viewMatches(rule.view, seen), light: brightness(v) >= MIN_BRIGHTNESS, still, missing, seen }
          setChecks((c) => (sameChecks(c, next) ? c : next))
          if (next.body && next.view && next.light && next.still) {
            readySince ??= now
            if (now - readySince >= READY_MS) {
              cueCount()
              readyRef.current()
              setSetupPassed(true)
              setStage('counting')
            }
          } else readySince = null
        } else if (stageRef.current === 'counting') {
          const before = counter.current.reps.reps.length
          counter.current = stepCounter(counter.current, now / 1000, lm, aspect)
          const after = counter.current.reps.reps
          if (after.length !== before) {
            cueCount()
            const last = after[after.length - 1]
            sayRef.current(after.length, criteriaRef.current.find((c) => last.features[c.feature] === false)?.id ?? null)
          }
          // Merkmale «danach» ändern die letzte Wiederholung noch: Anzeige nachziehen (auch nicht gezählte Zyklen).
          setReps((r) => (r.reps === counter.current.reps.reps && r.skipped === counter.current.reps.skipped ? r : counter.current.reps))
        }
      }
      schedule()
    }

    // Kamera bricht ab (Berechtigung entzogen, anderes Programm, Gerät gesperrt).
    const onEnded = () => {
      if (!stopped) setStage((st) => (st === 'setup' || st === 'counting' ? 'lost' : st))
    }
    // Zurück aus dem Hintergrund: manche Browser halten das Video an.
    const onVisible = () => {
      if (document.visibilityState === 'visible' && video.current?.paused && video.current.srcObject) video.current.play().catch(() => {})
    }
    document.addEventListener('visibilitychange', onVisible)

    ;(async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStage('unsupported')
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false })
      } catch {
        if (!stopped) setStage('denied')
        return
      }
      if (stopped) {
        stream.getTracks().forEach((tr) => tr.stop())
        return
      }
      stream.getVideoTracks().forEach((tr) => tr.addEventListener('ended', onEnded))
      if (video.current) {
        video.current.srcObject = stream
        await video.current.play().catch(() => {})
      }
      try {
        detector = await loadPoseDetector()
      } catch {
        if (!stopped) setStage('unsupported')
        return
      }
      if (stopped) return
      setStage('setup')
      schedule()
    })()

    return () => {
      stopped = true
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', onVisible)
      stream?.getVideoTracks().forEach((tr) => tr.removeEventListener('ended', onEnded))
      stream?.getTracks().forEach((tr) => tr.stop())
    }
  }, [rule])

  const count = Math.max(0, reps.reps.length + adjust)
  const finish = () => {
    unlockCues(locale)
    // Was noch im Glättungsfenster steckt, zählt mit.
    const done = finishCounter(counter.current)
    const n = Math.max(0, done.reps.reps.length + adjust)
    // Bewegungsdaten des Satzes (R12.9) — auf beiden Wegen, mit und ohne
    // Zusammenfassung. Sie dürfen den Satz nie aufhalten: scheitern sie, geht
    // nur die Zahl ins Log. Zeitpunkt ist das Satzende, nicht das Bestätigen.
    let motion: MotionSetSummaryV1 | null = null
    try {
      if (done.reps.reps.length > 0) motion = fromCounterSummary(counterSummary(done), { id: newId(), at: new Date().toISOString(), model: POSE_MODEL_LIVE, loss: cameraVelocityLoss(done), adjust, setup: setupPassed })
    } catch {
      motion = null
    }
    const s = stage === 'counting' ? setSummaryFor(done, cameraVelocityLoss(done), mode, criteria) : null
    if (s) {
      setSummary({ s, n, motion })
      setStage('summary')
    } else onSet(n, motion)
  }
  const startAnyway = () => {
    unlockCues(locale)
    cueCount()
    readyRef.current()
    setSetupPassed(false)
    setStage('counting')
  }
  const last = reps.reps.at(-1)
  const fmt = (v: number) => formatNumber(v, locale, 1)
  const lastLine = last
    ? [
        // Umfang in Grad nur bei Winkeln; Höhe und Abstand der Hände (Prozent) zeigen keinen Umfang.
        isDegreeMeasure(rule.count) ? t('workout.camera.rom', { deg: last.romDeg }) : null,
        // Dauer nur mit belastbarer Zeit (keine Lücke in der Erkennung).
        !last.timed
          ? null
          : last.eccentricS != null && last.concentricS != null
          ? t('workout.camera.phases', { ecc: fmt(last.eccentricS), con: fmt(last.concentricS) })
          : t('workout.camera.phasesPlain', { a: fmt(last.phase1S), b: fmt(last.upS) }),
      ]
        .filter(Boolean)
        .join(' · ')
    : null
  // Nicht gezählte Zyklen (Bewegungsmodell, R12.2): passt nicht zur Übung oder nicht bewertbar, mit dem
  // letzten Grund. Das Abfangen nach einem Sprung gehört zum Sprung und wird nicht gemeldet.
  const skipped = reps.skipped.filter((k) => k.assessment.reason !== 'landing')
  const lastSkip = skipped.at(-1)?.assessment
  const skipReason = !lastSkip
    ? null
    : lastSkip.verdict === 'unassessable'
    ? t('motionModel.unassessable', { why: t(`motionModel.reason.${lastSkip.reason}`) })
    : t('motionModel.rejected', { feature: lastSkip.reason === 'sequence' ? t('motionModel.reason.sequence') : t(`motionModel.req.${lastSkip.reason}`) })
  const judged = new Set(criteria.map((c) => c.feature))
  const featureLines = rule.conditions
    .filter((c) => !judged.has(c.feature))
    .map((c) => ({ id: c.feature, tally: featureTally(reps.reps, c.feature) }))
    .filter((f) => f.tally.of > 0)
  const criterionLines = criteria.map((c) => ({ id: c.id, unreviewed: c.review.state !== 'reviewed', tally: featureTally(reps.reps, c.feature) })).filter((c) => c.tally.of > 0)
  const viewHint = rule.view === 'any' ? null : checks.seen === 'unclear' ? t('workout.camera.viewUnclear') : t(`workout.camera.viewWrong.${rule.view}`)
  const setupHint = rule.id.startsWith('pattern_') ? t(`workout.camera.hint.${rule.id.slice('pattern_'.length)}`, { name }) : t(`workout.camera.setupHint.${rule.view}`, { name })
  // Rechnet eine kleine künstliche Prüfung: nur, wenn sich die Wiederholungen ändern.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const loss = useMemo(() => cameraVelocityLoss(counter.current), [reps.reps.length, reps.reps.at(-1)?.timed])
  const lossText =
    reps.reps.length < 2
      ? t('workout.camera.lossNone')
      : !loss || loss.bandPct == null
        ? t('workout.camera.lossUnknown')
        : loss.withinNoise
          ? t('workout.camera.lossNoise', { band: formatNumber(loss.bandPct, locale, 0) })
          : t('workout.camera.loss', { percent: formatNumber(loss.percent, locale, 0), band: formatNumber(loss.bandPct, locale, 0) })
  const maxSpeed = Math.max(1, ...reps.reps.filter((r) => r.timed).map((r) => r.speed))
  const bars = Math.max(target ?? 0, reps.reps.length, 1)

  return (
    <div role="dialog" aria-modal="true" aria-label={t('workout.camera.title')} data-testid="camera-counter" className="scope-dark fixed inset-0 z-[60] flex flex-col text-ink">
      <video ref={video} playsInline muted className={cn('absolute inset-0 size-full -scale-x-100 object-cover', stage === 'counting' ? 'brightness-[.6]' : 'brightness-[.65] saturate-50')} />
      <canvas ref={canvas} className="pointer-events-none absolute inset-0 size-full" aria-hidden />

      <div className="relative flex items-center justify-between gap-2 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <button type="button" onClick={onClose} aria-label={t('workout.camera.close')} className="grid size-11 place-items-center rounded-full border border-glass-border bg-[var(--k-cover)] text-ink"><X size={20} aria-hidden /></button>
        <span className="rounded-pill bg-[var(--k-cover)] px-3 py-1.5 text-[12.5px] text-ink-secondary">{t('workout.camera.onDevice')}</span>
      </div>

      {stage === 'loading' && (
        <div className="relative m-auto flex flex-col items-center gap-3 px-6 text-center">
          <Loader2 size={28} className="animate-spin" aria-hidden />
          <p className="text-[15px]">{t('workout.camera.loading')}</p>
        </div>
      )}
      {(stage === 'denied' || stage === 'unsupported' || stage === 'lost') && (
        <div className="relative m-auto max-w-sm px-6 text-center" data-testid="camera-unavailable">
          <p className="text-[16px] font-semibold">{t(stage === 'denied' ? 'workout.camera.denied' : stage === 'lost' ? 'workout.camera.lost' : 'workout.camera.unsupported')}</p>
          <p className="mt-2 text-[14px] text-ink-secondary">{t('workout.camera.fallback')}</p>
          {stage === 'lost' && count > 0 && (
            <button type="button" onClick={finish} data-testid="camera-lost-done" className="k-action mt-4 min-h-12 px-6 font-semibold">{t('workout.focus.done')} · {count}</button>
          )}
          <button type="button" onClick={onClose} className={cn('mt-4 min-h-12 px-6 font-semibold', stage === 'lost' && count > 0 ? 'ml-2 rounded-pill border border-line' : 'k-action')}>{t('workout.camera.back')}</button>
        </div>
      )}

      {stage === 'setup' && (
        <div className="relative mt-auto px-3 pb-[max(1rem,env(safe-area-inset-bottom))]" data-testid="camera-setup">
          <div className="rounded-[var(--radius-card)] border border-glass-border bg-[var(--k-cover)] px-4 pt-4 pb-3 text-ink shadow-[inset_0_1px_0_var(--glass-edge)]">
            <p className="text-[20px] font-semibold">{t('workout.camera.setupTitle')}</p>
            <p className="mt-1 text-[14px] text-ink-secondary">{setupHint}</p>
            <div className="mt-2 divide-y divide-line">
              {(['body', 'view', 'light', 'still'] as const)
                .filter((k) => k !== 'view' || rule.view !== 'any')
                .map((k) => (
                  <Row
                    key={k}
                    testId={`camera-check-${k}`}
                    title={t(`workout.camera.check.${k}`)}
                    sub={checks[k] ? undefined : k === 'body' && checks.missing.length > 0 ? t('workout.camera.missing', { parts: checks.missing.map((p) => t(`workout.camera.part.${p}`)).join(', ') }) : k === 'view' ? viewHint : undefined}
                    value={checks[k] ? <Check size={18} className="text-accent-text" aria-label={t('workout.camera.ok')} /> : <span className="text-ink-muted" aria-label={t('workout.camera.waiting')}>…</span>}
                  />
                ))}
            </div>
            <div className="mt-2 flex items-center justify-between gap-3">
              <p className="text-[12px] text-ink-secondary">{t('workout.camera.privacy')}</p>
              <button type="button" onClick={startAnyway} data-testid="camera-start-anyway" className="min-h-11 shrink-0 rounded-pill border border-line px-4 text-[13px]">{t('workout.camera.startAnyway')}</button>
            </div>
          </div>
        </div>
      )}

      {stage === 'summary' && summary && <SetFeedbackSummary summary={summary.s} name={name} count={summary.n} onDone={() => onSet(summary.n, summary.motion)} />}
      {stage === 'counting' && (
        <>
          <CameraFeedback ref={feedback} rule={rule} reps={reps} counter={counter} loss={loss} mode={mode} criteria={criteria} />
          <div className="pointer-events-none absolute top-24 right-5 text-right">
            <p className="k-value text-[clamp(96px,32vw,150px)] text-[var(--k-image-ink)] [text-shadow:0_4px_24px_color-mix(in_oklab,var(--k-graphite)_70%,transparent)]" data-testid="camera-count" aria-live="polite">{count}</p>
            {target != null && <p className="text-[14px] font-medium text-[var(--k-image-ink)]">{t('workout.camera.ofTarget', { target })}</p>}
          </div>
          <div className="relative mt-auto px-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {/* Messwerte am Rand, eigene Fläche unter dem Bild — keine Mattierung vor der Bewegung. */}
            <div className="rounded-[var(--radius-card)] border border-glass-border bg-[var(--k-cover)] px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-ink-secondary">{t('workout.camera.tempo')}</span>
                <span className="text-[13px] font-medium text-[var(--warning)]">{t('workout.camera.estimate')}</span>
              </div>
              <div className="mt-2 flex h-16 items-end gap-1.5" aria-hidden>
                {Array.from({ length: bars }, (_, i) => reps.reps[i]).map((r, i) =>
                  // Ohne belastbare Zeit (Lücke in der Erkennung): kein Tempobalken, nur ein Platzhalter.
                  r && r.timed ? <span key={i} className="flex-1 rounded-t-md rounded-b-sm bg-[var(--k-green)]" style={{ height: `${Math.max(12, (r.speed / maxSpeed) * 100)}%` }} /> : r ? <span key={i} className="h-3 flex-1 self-end rounded-sm bg-line" /> : <span key={i} className="h-full flex-1 rounded-t-md rounded-b-sm border-2 border-dashed border-line" />,
                )}
              </div>
              <p className="mt-2 text-[13px] text-ink-secondary" data-testid="camera-loss">{lossText}</p>
              {lastLine && <p className="mt-1 text-[13px] text-ink-secondary" data-testid="camera-last">{t('workout.camera.lastRep', { text: lastLine })}</p>}
              {skipReason && <p className="mt-1 text-[13px] text-[var(--warning)]" data-testid="camera-skipped">{t('motionModel.skipped', { n: skipped.length, reason: skipReason })}</p>}
              {featureLines.map((f) => (
                <p key={f.id} className="mt-1 text-[13px] text-ink-secondary" data-testid={`camera-feature-${f.id}`}>{t('workout.camera.tally', { feature: t(`workout.camera.feature.${f.id}`), yes: f.tally.yes, of: f.tally.of })}</p>
              ))}
              {criterionLines.map((c) => (
                <p key={c.id} className="mt-1 text-[13px] text-ink" data-testid={`camera-criterion-${c.id}`}>
                  {t('workout.camera.criterionTally', { criterion: t(`workout.camera.criterion.${c.id}`), yes: c.tally.yes, of: c.tally.of })}
                  {c.unreviewed && <span className="ml-1.5 text-[var(--warning)]">{t('workout.camera.unreviewed')}</span>}
                </p>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-[1fr_1.4fr] gap-2.5">
              <div className="grid grid-cols-2 gap-1.5">
                <button type="button" onClick={() => setAdjust((a) => a - 1)} disabled={count === 0} className="min-h-16 rounded-pill border border-glass-border bg-[var(--k-cover)] text-[16px] font-semibold disabled:opacity-40">−1</button>
                <button type="button" onClick={() => setAdjust((a) => a + 1)} className="min-h-16 rounded-pill border border-glass-border bg-[var(--k-cover)] text-[16px] font-semibold">+1</button>
              </div>
              <button type="button" onClick={finish} disabled={count === 0} data-testid="camera-done" className="k-action flex min-h-16 items-center justify-center gap-2 text-[17px] font-semibold disabled:opacity-50">
                <Check size={20} aria-hidden />{t('workout.focus.done')}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

/** Verbindungen des Skeletts (MediaPipe-Indizes), nur zur Anzeige. */
const BONES: [number, number][] = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28],
]
