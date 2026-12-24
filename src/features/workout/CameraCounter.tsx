import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Loader2, SwitchCamera, X } from 'lucide-react'
import { cameraVelocityLoss, counterQuality, counterSummary, countUnit, criteriaForSession, featureTally, missingPoints, startReps, type CounterState, type Landmark, type RepState } from '@/domain/repCounter'
import { finishSession, mainCounter, methodCounts, startSession, stepSession, type MotionSession } from '@/domain/motionSession'
import { isExperimentalMethod, type EvalMethod } from '@/domain/motionPipeline'
import { dominantStage, setupFix, startPerspective, stepPerspective, type PerspectiveStage, type PerspectiveState, type SetupFix } from '@/domain/perspective'
import type { FrameView } from '@/domain/motionModels/signals'
import { comparableView, fromCounterSummary, poseModelId, toPastSets, type MotionSetSummaryV1 } from '@/domain/motionRecord'
import { newId } from '@/lib/store/localStore'
import { IPF_SQUAT_DEPTH, isDegreeMeasure, type BodyPoint, type CameraExercise } from '@/data/cameraExercises'
import { planMode } from '@/domain/planMode'
import { setStrain } from '@/domain/feedback'
import { assessTempo, tempoBandsFor } from '@/domain/repTempo'
import { compareToReference, referenceFor } from '@/domain/referenceReps'
import { collectNewReps, FEATURE_FAMILIES, pushBiomechFrame, repFeaturesFor, setObservations, startBiomech, type BiomechState, type RepFeatures } from '@/domain/biomech'
import { useCalibrations } from './useCalibrations'
import { fallBackToCpu, GL_LOST, loadPoseDetector, type PoseDetector, type PoseModel, type WorldPoint } from '@/lib/pose'
import { readTrackInfo } from '@/lib/camera/device'
import type { CameraTelemetry, LiveStats, TelemetryStage } from '@/lib/camera/telemetry'
import { assessCapture, lumaStats, personBox, QUALITY_LIMITS, type LumaStats, type QualityWarning } from '@/lib/camera/quality'
import { createRateGate, shouldFallBackToCpu } from '@/lib/camera/adaptive'
import { effectiveConfig, loadCameraSettings, saveCameraSettings, type Facing } from '@/lib/camera/settings'
import { useWakeLock } from '@/lib/useWakeLock'
import { announce, cueCount, speak, unlockCues } from '@/lib/workoutCues'
import { cn } from '@/lib/utils'
import { formatNumber } from '@/lib/format'
import { useLocale } from '@/features/shared/useLocale'
import { Row } from '@/components/ui/Row'
import { CameraFeedback, cycleReasonText, referenceLineText, SetFeedbackSummary, setSummaryFor, tempoLineText, type FeedbackHandle } from './feedback'
import { useDialogFocus } from '@/components/ui/Sheet'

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
 * Tempo: je Wiederholung die Winkelgeschwindigkeit relativ (Grad/s im
 * Hochweg) als Balken; darunter die Aussage zur letzten Wiederholung gegen
 * den Satzbeginn mit getrenntem Umfang und getrennter Dauer (R12.19c,
 * `domain/repTempo.ts`) — nur gegen die Messunsicherheit (Regel 7). Der
 * Tempoverlust (`cameraVelocityLoss`) wird weiter gespeichert und speist das
 * Technikfeedback, angezeigt wird er nicht mehr. Kein Vergleich zwischen
 * Tagen, keine Last-Empfehlung.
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
 *
 * Telemetrie (R12.17, `lib/camera/telemetry.ts`): wer eine `telemetry`
 * übergibt (Echtgeräte-Prüfmodus), bekommt je Kamerabild Verarbeitungszeit,
 * Verzögerung, gezeigte Bilder und Körperpunkte gemeldet, dazu Bühnen,
 * Wiederholungen, Korrekturen und Fehler. Ohne `telemetry` ändert sich am
 * Ablauf nichts; gemerkt wird dann nichts.
 *
 * Ein Weg (R12.19a): jedes Bild geht durch `domain/motionSession` —
 * Skelettmodul (Filter, Plausibilität, Seitenzuordnung, Identität),
 * Tiefenverlässlichkeit, dann der Zähler. Zahl, Biomechanik, Technik-
 * Rückmeldung, Zeichnung und Bewegungsdaten nehmen die Punkte des
 * Hauptverfahrens (`method`, Standard `STANDARD_METHOD`); der Prüfstand
 * (`tests/motion/zaehler.ts`) ruft dieselben Funktionen auf. Im Prüfmodus
 * zählen alle drei Verfahren (2D, räumlich, adaptiv) parallel mit; die
 * Zahlen gehen in die Telemetrie.
 *
 * Perspektive (`domain/perspective`): Stufe der gesehenen Ansicht, Wechsel
 * im Satz, und in der Aufstellhilfe eine Richtung, wenn nötige Punkte
 * ausserhalb des Bildes liegen.
 *
 * Kameramodus (R12.5, docs/r12/kamera-architektur.md):
 * - Vorder- oder Rückkamera, wechselbar in der Aufstellhilfe (nur wenn das
 *   Gerät mehr als eine Kamera hat); die Wahl gilt für dieses Gerät
 *   (`lib/camera/settings`). Gespiegelt angezeigt wird nur die
 *   Vorderkamera — gerechnet wird immer auf dem ungespiegelten Bild, links
 *   und rechts der Körperpunkte bleiben also die des Menschen.
 * - Aufnahmequalität (`lib/camera/quality`): Gegenlicht, zu hell, zu nah /
 *   zu weit, Telefon schief, sehr tief / hoch — als Hinweis, nicht als Sperre.
 * - Adaptive Leistung (`lib/camera/adaptive`): höchstens 30 Erkennungen/s,
 *   bei überlastetem Hauptfaden jedes zweite Bild (nie unter 15/s); nach
 *   drei Erkennungsfehlern auf der GPU rechnet die CPU weiter. Modell und
 *   Auflösung aus dem Leistungstest des Prüfmodus, sonst lite und 640 × 480.
 * - Quer und flach (Höhe unter 540 px): die Tafel rückt nach rechts, die
 *   Zahl nach links, damit beide neben dem Bild Platz haben.
 */

type Stage = 'loading' | 'denied' | 'unsupported' | 'setup' | 'counting' | 'lost' | 'summary'

/** So lange müssen alle Haken grün sein, bevor die Zählung startet (ms). */
const READY_MS = 1500
/** Mittlere Helligkeit, unter der das Licht nicht reicht (0..255) — Arbeitswert, siehe `lib/camera/quality`. */
const MIN_BRIGHTNESS = QUALITY_LIMITS.minBrightness
/** Bewegung des Hüftmittelpunkts je Bild, über der das Telefon nicht still steht. */
const MAX_JITTER = 0.02

/** So oft wird die Helligkeit gemessen (ms) — ein Lesen aus der Grafik je Bild wäre unnötig teuer. */
const SAMPLE_MS = 250

type Checks = { body: boolean; view: boolean; light: boolean; still: boolean; missing: BodyPoint[]; seen: FrameView; stage: PerspectiveStage; fix: SetupFix | null }
type Quality = { known: boolean; warnings: QualityWarning[] }
const NO_QUALITY: Quality = { known: false, warnings: [] }
const NO_CHECKS: Checks = { body: false, view: false, light: false, still: false, missing: [], seen: 'unclear', stage: 'nichtBewertbar', fix: null }
const sameChecks = (a: Checks, b: Checks) => a.body === b.body && a.view === b.view && a.light === b.light && a.still === b.still && a.seen === b.seen && a.stage === b.stage && a.fix === b.fix && a.missing.join() === b.missing.join()

export default function CameraCounter({ rule, name, target, onSet, onClose, telemetry, weightKg = null, pastMotion, method }: {
  rule: CameraExercise
  /** Hauptverfahren (nur Prüfmodus wählbar; sonst `STANDARD_METHOD`). */
  method?: EvalMethod
  name: string
  target: number | null
  /** Zusatzlast des Satzes: macht eine Körpergewichtsübung zur schweren (Stille im Satz, R12.8 `setStrain`). */
  weightKg?: number | null
  /**
   * Bewegungsdaten früherer Sätze (Trainingslog und laufende Einheit, ohne Aufwärmsätze) für den
   * Verlauf in der Zusammenfassung. Ausgewählt wird erst am Satzende: gleiche Regel, Zählfassung
   * und das tatsächlich geladene Posenmodell (R12.9 `toPastSets`).
   */
  pastMotion?: readonly MotionSetSummaryV1[]
  /** Wiederholungszahl und Bewegungsdaten des Satzes (null: nichts gezählt oder nicht berechenbar). */
  onSet: (reps: number, motion: MotionSetSummaryV1 | null) => void
  onClose: () => void
  /** Nur im Prüfmodus: misst die Schleife mit (kein Speichern, keine Übertragung). */
  telemetry?: CameraTelemetry
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const video = useRef<HTMLVideoElement>(null)
  const dialog = useRef<HTMLDivElement>(null)
  useDialogFocus(dialog, onClose)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [stage, setStage] = useState<Stage>('loading')
  const [checks, setChecks] = useState<Checks>(NO_CHECKS)
  const [reps, setReps] = useState<RepState>(startReps)
  const [adjust, setAdjust] = useState(0)
  const stageRef = useRef<Stage>('loading')
  stageRef.current = stage
  // Vorverarbeitung + Zähler (ein Weg, `domain/motionSession`); `counter` ist der Zähler des Hauptverfahrens.
  const session = useRef<MotionSession>(startSession(rule, { method, parallel: telemetry != null }))
  const counter = useRef<CounterState>(mainCounter(session.current))
  const persp = useRef<PerspectiveState>(startPerspective())
  // Tatsächlich geladenes Posenmodell (Kameramodus wählt lite/full); steht an den Bewegungsdaten.
  const poseModel = useRef<PoseModel | null>(null)
  // Biomechanik (R12.6): Merkmale je gezählter Wiederholung, mit der Kalibrierung (R12.7), falls vorhanden.
  // Der Bildpuffer lebt nur im Speicher (≤ 20 s) und wird nach jeder Wiederholung geleert; behalten wird nur `RepFeatures`.
  const { latest: calibrations, references } = useCalibrations()
  const calibRef = useRef(calibrations)
  calibRef.current = calibrations
  const bio = useRef<BiomechState | null>(null)
  const repFeatures = useRef<RepFeatures[]>([])
  // Technik-Rückmeldung (R12.8): Überlagerung im Bild, Zusammenfassung nach dem Satz.
  const feedback = useRef<FeedbackHandle>(null)
  const [summary, setSummary] = useState<{ s: NonNullable<ReturnType<typeof setSummaryFor>>; n: number; motion: MotionSetSummaryV1 | null } | null>(null)
  // Texte für die Ansage aus der Schleife heraus (ohne die Schleife neu zu starten).
  const sayRef = useRef<(n: number, missed: string | null) => void>(() => {})
  // Die Zahl kommt aus der eingebauten Stimme; «Ziel erreicht» und Tiefenhinweis spricht die Systemstimme (docs/stimmen.md).
  // Belastung der Übung aus der Feedback-Engine (R12.8, `strain.ts`): Bei schweren Übungen (freie Last,
  // Sprünge) schweigt die Kriterienansage im Satz — es bleibt die Zahl; das Urteil steht in der
  // Zusammenfassung nach dem Satz.
  const quietCriteria = setStrain({ ruleId: rule.id, weightKg }) === 'heavy'
  sayRef.current = (n, missed) => {
    if (missed && !quietCriteria) speak(t(`workout.camera.say.criterion.${missed}`, { count: n }), locale)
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
  const telemetryRef = useRef(telemetry)
  telemetryRef.current = telemetry
  useEffect(() => {
    telemetryRef.current?.stage(stage satisfies TelemetryStage, performance.now())
  }, [stage])
  // Kameramodus: Einstellungen dieses Geräts (Kamera, Modell, Auflösung).
  const [config] = useState(() => effectiveConfig(loadCameraSettings()))
  const [facing, setFacing] = useState<Facing>(config.facing)
  const [mirror, setMirror] = useState(config.facing === 'user')
  const mirrorRef = useRef(mirror)
  const [cameras, setCameras] = useState(0)
  const switchedRef = useRef(false)
  const deviceRef = useRef<string | null>(null)
  const [quality, setQuality] = useState<Quality>(NO_QUALITY)
  const [stats, setStats] = useState<LiveStats | null>(null)
  const flip = () => {
    const next: Facing = facing === 'user' ? 'environment' : 'user'
    switchedRef.current = true
    saveCameraSettings({ facing: next })
    setChecks(NO_CHECKS)
    setQuality(NO_QUALITY)
    setStage('loading')
    setFacing(next)
  }

  useEffect(() => {
    let stream: MediaStream | null = null
    let detector: PoseDetector | null = null
    let raf = 0
    // Offener Bild-Rückruf und das Video, an dem er hängt (beim Abbau abmelden, R12.16 Teil 2).
    let vfc: { video: HTMLVideoElement; id: number } | null = null
    let stopped = false
    let readySince: number | null = null
    let lastHip: { x: number; y: number } | null = null
    let lastTime = -Infinity
    let frameTime: 'capture' | 'callback' | null = null
    let animationNoted = false
    let throttleNoted = false
    let errorsInRow = 0
    let switchingToCpu = false
    let lastSample = -Infinity
    let luma: LumaStats | null = null
    let lastStats = -Infinity
    const gate = createRateGate()
    session.current = startSession(rule, { method, parallel: telemetryRef.current != null })
    counter.current = mainCounter(session.current)
    persp.current = startPerspective()
    // Merkmale gehören zum Zähler: neu geöffnet (Kamerawechsel, andere Übung) beginnt beides von vorn —
    // sonst passten alte Merkmale zu neuen Wiederholungsnummern (R12.16 Teil 2).
    bio.current = null
    repFeatures.current = []
    const sampler = document.createElement('canvas')
    sampler.width = 32
    sampler.height = 24

    // Helligkeit des verkleinerten Bildes (32 × 24), getrennt nach Körperkasten.
    const sampleLuma = (v: HTMLVideoElement, lm: Landmark[] | null): LumaStats | null => {
      const ctx = sampler.getContext('2d', { willReadFrequently: true })
      if (!ctx) return null
      ctx.drawImage(v, 0, 0, 32, 24)
      return lumaStats(ctx.getImageData(0, 0, 32, 24).data, 32, 24, personBox(lm))
    }

    const draw = (lm: Landmark[] | null) => {
      const c = canvas.current
      const v = video.current
      if (!c || !v) return
      // Größe nur bei Änderung setzen: jedes Setzen leert und belegt die Fläche neu.
      if (c.width !== v.clientWidth) c.width = v.clientWidth
      if (c.height !== v.clientHeight) c.height = v.clientHeight
      const ctx = c.getContext('2d')
      if (!ctx) return
      ctx.clearRect(0, 0, c.width, c.height)
      if (!lm) return
      // Gleiches Seitenverhältnis wie object-cover; gespiegelt wie das Video (nur Vorderkamera).
      const vw = v.videoWidth || 1
      const vh = v.videoHeight || 1
      const scale = Math.max(c.width / vw, c.height / vh)
      const ox = (c.width - vw * scale) / 2
      const oy = (c.height - vh * scale) / 2
      const px = (p: Landmark) => [mirrorRef.current ? c.width - (ox + p.x * vw * scale) : ox + p.x * vw * scale, oy + p.y * vh * scale] as const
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
    const rvfc = (v: HTMLVideoElement | null) => (v as (HTMLVideoElement & { requestVideoFrameCallback?: (cb: (now: number, meta: { captureTime?: number; presentedFrames?: number }) => void) => number }) | null)?.requestVideoFrameCallback?.bind(v)
    const schedule = () => {
      if (stopped) return
      const v = video.current
      const req = rvfc(v)
      if (v && req) {
        const id = req((now, meta) => {
          vfc = null
          if (frameTime == null) {
            frameTime = typeof meta?.captureTime === 'number' ? 'capture' : 'callback'
            telemetryRef.current?.setPipeline({ timeBase: frameTime })
          }
          const capture = frameTime === 'capture' && typeof meta?.captureTime === 'number'
          loop(capture ? meta.captureTime! : now, capture, typeof meta?.presentedFrames === 'number' ? meta.presentedFrames : null)
        })
        vfc = { video: v, id }
      } else {
        if (!animationNoted) telemetryRef.current?.setPipeline({ timeBase: 'animation' })
        animationNoted = true
        raf = requestAnimationFrame(() => loop(performance.now(), false, null))
      }
    }

    const loop = (stamp: number, isCapture: boolean, presented: number | null) => {
      if (stopped) return
      const v = video.current
      const tel = telemetryRef.current
      if (v && detector && v.readyState >= 2 && !gate.offer(stamp)) {
        // Adaptive Leistung: dieses Bild auslassen (Obergrenze oder überlasteter Hauptfaden).
        tel?.skip()
        if (!throttleNoted && gate.state().loadSkips > 0) {
          throttleNoted = true
          tel?.setPipeline({ throttled: true })
        }
      } else if (v && detector && v.readyState >= 2) {
        // Die Erkennung braucht streng steigende Zeitpunkte.
        const now = stamp > lastTime ? stamp : lastTime + 0.001
        lastTime = now
        let lm: Landmark[] | null = null
        const t0 = performance.now()
        let world: WorldPoint[] | null = null
        let raw: Landmark[] | null = null
        const active = detector
        const aspect = (v.videoWidth || 4) / (v.videoHeight || 3)
        try {
          // Rohdaten mit Tiefe und Weltpunkten; vorverarbeitet und gezählt über den einen Weg (R12.19a).
          const res = active.detectPose(v, now)
          raw = res?.image ?? null
          world = res?.world ?? null
          errorsInRow = 0
        } catch (e) {
          lm = null
          errorsInRow++
          tel?.detectError(e instanceof Error ? e.message : String(e), now)
          // GPU versagt wiederholt (Kontext verloren, Treiber): mit der CPU weiterrechnen. Die GPU-Erkennung
          // wird dabei geschlossen und ihr WebGL-Kontext freigegeben (R12.19e, T2-4) — bis die CPU bereit
          // ist, rechnet niemand mehr auf ihr. Verliert auch eine CPU-Erkennung ihren Kontext (sie reicht
          // Bilder über WebGL hinein), wird sie einmal je Öffnen durch eine neue ersetzt.
          if (!switchingToCpu && (shouldFallBackToCpu(errorsInRow, active.info.delegate) || (errorsInRow >= 3 && e instanceof Error && e.message === GL_LOST))) {
            switchingToCpu = true
            detector = null
            fallBackToCpu(active, e instanceof Error ? e.message : String(e))
              .then((cpu) => {
                if (stopped) return
                detector = cpu
                errorsInRow = 0
                tel?.setPipeline({ pose: cpu.info })
                tel?.error('fallback', 'GPU → CPU', performance.now())
              })
              .catch((err) => {
                telemetryRef.current?.error('load', err instanceof Error ? err.message : String(err), performance.now())
                if (!stopped) setStage('unsupported')
              })
          }
        }
        const counting = stageRef.current === 'counting'
        const before = counter.current.reps.reps.length
        // Vorverarbeitung immer (eingeschwungen beim Start), gezählt erst nach der Aufstellhilfe.
        const stepped = stepSession(session.current, { t: now / 1000, aspect, image: raw, world }, { count: counting })
        session.current = stepped.state
        lm = stepped.landmarks
        counter.current = mainCounter(session.current)
        const view = stepPerspective(persp.current, rule, now / 1000, lm, aspect, { spatial: session.current.method !== '2d' })
        persp.current = view.state
        const done = performance.now()
        gate.report(done - t0)
        if (tel) {
          tel.frame({ t: now, procMs: done - t0, latencyMs: isCapture ? done - stamp : null, presented, landmarks: raw ?? lm, world, counting: stageRef.current === 'counting', aspect: v.videoWidth && v.videoHeight ? v.videoWidth / v.videoHeight : null })
          if (now - lastStats >= 500) {
            lastStats = now
            setStats(tel.live())
          }
        }
        draw(lm)
        if (stageRef.current === 'counting') feedback.current?.frame(lm, v, now / 1000)
        // Aufnahmequalität: Helligkeit und Hinweise in festen Abständen (in der Aufstellhilfe; im Prüfmodus auch beim Zählen).
        if (now - lastSample >= SAMPLE_MS && (stageRef.current === 'setup' || tel)) {
          lastSample = now
          luma = sampleLuma(v, lm) ?? luma
          const q = assessCapture({ luma, lm, world, aspect })
          const nextQuality: Quality = { known: lm != null && q.framing != null, warnings: q.warnings }
          setQuality((cur) => (cur.known === nextQuality.known && cur.warnings.join() === nextQuality.warnings.join() ? cur : nextQuality))
          if (luma) tel?.quality({ brightness: luma.mean, warnings: q.warnings })
        }
        if (stageRef.current === 'setup') {
          const hip = lm?.[23] && lm?.[24] ? { x: (lm[23].x + lm[24].x) / 2, y: (lm[23].y + lm[24].y) / 2 } : null
          const still = hip != null && lastHip != null && Math.hypot(hip.x - lastHip.x, hip.y - lastHip.y) < MAX_JITTER
          lastHip = hip
          const missing = missingPoints(rule, lm)
          // Ansicht: zuverlässig oder schräg (gezählt wird, Zusatzwerte entfallen) besteht; Richtung bei abgeschnittenem Körper.
          const next: Checks = { body: missing.length === 0, view: view.stage === 'zuverlaessig' || view.stage === 'eingeschraenkteZusatzwerte', light: (luma?.mean ?? 255) >= MIN_BRIGHTNESS, still, missing, seen: view.view, stage: view.stage, fix: missing.length > 0 ? setupFix(rule, lm, mirrorRef.current) : null }
          setChecks((c) => (sameChecks(c, next) ? c : next))
          if (next.body && next.view && next.light && next.still) {
            readySince ??= now
            if (now - readySince >= READY_MS) {
              cueCount()
              readyRef.current()
              telemetryRef.current?.setupPassed()
              // Ansichtswechsel und Stufen gelten für den Satz.
              persp.current = startPerspective()
              setSetupPassed(true)
              setStage('counting')
            }
          } else readySince = null
        } else if (counting) {
          const after = counter.current.reps.reps
          // Merkmale: Bild in den Puffer, neu abgeschlossene Wiederholungen auswerten. Scheitert es, zählt der Zähler weiter.
          try {
            bio.current ??= startBiomech(rule, calibRef.current)
            bio.current = pushBiomechFrame(bio.current, now / 1000, lm, null, aspect)
            const got = collectNewReps(bio.current, after)
            bio.current = got.state
            if (got.features.length) repFeatures.current.push(...got.features)
          } catch {
            bio.current = null
          }
          if (after.length !== before) {
            cueCount()
            const last = after[after.length - 1]
            telemetryRef.current?.rep({ n: after.length, t: now, romDeg: last.romDeg, timed: last.timed, durationS: last.timed ? last.phase1S + last.upS : null })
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
      if (!stopped) {
        telemetryRef.current?.error('ended', 'Kameraspur beendet', performance.now())
        setStage((st) => (st === 'setup' || st === 'counting' ? 'lost' : st))
      }
    }
    // Zurück aus dem Hintergrund: manche Browser halten das Video an.
    const onVisible = () => {
      if (document.visibilityState === 'visible' && video.current?.paused && video.current.srcObject) video.current.play().catch(() => {})
    }
    document.addEventListener('visibilitychange', onVisible)

    // Kamera öffnen. Beim Wechsel zuerst genau die gewünschte Richtung; kennt
    // das Gerät keine Richtungen (Rechner, Testkamera), die nächste Kamera.
    const openCamera = async (): Promise<MediaStream> => {
      const md = navigator.mediaDevices
      const size = { width: { ideal: config.width }, height: { ideal: config.height } }
      if (!switchedRef.current) return md.getUserMedia({ video: { ...size, facingMode: facing }, audio: false })
      try {
        return await md.getUserMedia({ video: { ...size, facingMode: { exact: facing } }, audio: false })
      } catch (e) {
        if (e instanceof Error && e.name === 'NotAllowedError') throw e
      }
      const inputs = (await md.enumerateDevices()).filter((d) => d.kind === 'videoinput' && d.deviceId)
      const other = inputs.find((d) => d.deviceId !== deviceRef.current)
      if (other) return md.getUserMedia({ video: { ...size, deviceId: { exact: other.deviceId } }, audio: false })
      return md.getUserMedia({ video: { ...size, facingMode: facing }, audio: false })
    }

    ;(async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStage('unsupported')
        return
      }
      try {
        stream = await openCamera()
      } catch (e) {
        telemetryRef.current?.error('getUserMedia', e instanceof Error ? `${e.name}: ${e.message}` : String(e), performance.now())
        if (!stopped) setStage('denied')
        return
      }
      if (stopped) {
        stream.getTracks().forEach((tr) => tr.stop())
        return
      }
      stream.getVideoTracks().forEach((tr) => tr.addEventListener('ended', onEnded))
      const track = stream.getVideoTracks()[0]
      const settings = track?.getSettings?.() ?? {}
      deviceRef.current = settings.deviceId ?? null
      // Spiegeln nur, was der Mensch als Spiegel erwartet: die Vorderkamera.
      mirrorRef.current = settings.facingMode ? settings.facingMode === 'user' : facing === 'user'
      setMirror(mirrorRef.current)
      navigator.mediaDevices
        .enumerateDevices?.()
        .then((list) => {
          if (!stopped) setCameras(list.filter((d) => d.kind === 'videoinput').length)
        })
        .catch(() => {})
      if (video.current) {
        video.current.srcObject = stream
        await video.current.play().catch(() => {})
      }
      try {
        detector = await loadPoseDetector({ model: config.model, delegate: config.delegate })
        poseModel.current = detector.info.model
      } catch (e) {
        telemetryRef.current?.error('load', e instanceof Error ? e.message : String(e), performance.now())
        if (!stopped) setStage('unsupported')
        return
      }
      if (stopped) return
      telemetryRef.current?.setPipeline({
        track: readTrackInfo(stream.getVideoTracks()[0]),
        pose: detector.info,
        loop: rvfc(video.current) ? 'videoFrameCallback' : 'animationFrame',
      })
      setStage('setup')
      schedule()
    })()

    return () => {
      stopped = true
      cancelAnimationFrame(raf)
      // Der offene Rückruf hielte sonst den ganzen Ablauf fest, bis das (wiederverwendete) Video ein Bild liefert.
      if (vfc) (vfc.video as HTMLVideoElement & { cancelVideoFrameCallback?: (id: number) => void }).cancelVideoFrameCallback?.(vfc.id)
      vfc = null
      document.removeEventListener('visibilitychange', onVisible)
      stream?.getVideoTracks().forEach((tr) => tr.removeEventListener('ended', onEnded))
      stream?.getTracks().forEach((tr) => tr.stop())
    }
    // config ist je Öffnen fest (useState); neu geöffnet wird bei Übung oder Kamerawechsel.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rule, facing])

  /** Ansicht für die Referenz: die der Regel, bei Regeln ohne feste Ansicht die erkannte. */
  const refView = (seen: string | null | undefined) => (rule.view === 'side' || rule.view === 'front' ? rule.view : seen)
  const count = Math.max(0, reps.reps.length + adjust)
  const finish = () => {
    unlockCues(locale)
    // Was noch im Glättungsfenster steckt, zählt mit.
    const finished = finishSession(session.current)
    const done = mainCounter(finished)
    // Wiederholungen aus dem Glättungsfenster bekommen ihre Merkmale noch; am Satzende Beobachtungen gegen den Satzbeginn.
    // Gespeichert wird jedes Merkmal; gezeigt (Hinweise, Beobachtungen) in der
    // Nutzeransicht nur, was die Domänenregel freigibt (R12.19i, `featureStatus`).
    // Mit `telemetry` läuft der Zähler im Prüfmodus und zeigt alles.
    let feats: RepFeatures[] = repFeatures.current
    let shown: RepFeatures[] = []
    let observations: ReturnType<typeof setObservations> = []
    try {
      if (bio.current) feats = [...feats, ...collectNewReps(bio.current, done.reps.reps).features]
      shown = repFeaturesFor(feats, rule.id, telemetryRef.current ? 'pruefmodus' : 'nutzer')
      observations = shown.length ? setObservations(shown, 'setStart') : []
    } catch {
      observations = []
    }
    // Prüfmodus: die reine Kamerazahl (ohne −1/+1) für den Vergleich mit der Referenz.
    // Dazu je Verfahren die Zahl (parallel gezählt), Ansichtswechsel und häufigste Perspektivstufe.
    // R13.22-T: verworfene Teilwiederholungen mit Wert und Schwelle (nur Prüfmodus, nachvollziehbar im Export).
    const partialReps = done.reps.skipped.flatMap((k) => (k.assessment.reason === 'partialRep' && k.assessment.partial ? [{ t: k.endT, romDeg: k.assessment.partial.romDeg, refDeg: k.assessment.partial.refDeg, minDeg: k.assessment.partial.minDeg, refReps: k.assessment.partial.refReps }] : []))
    telemetryRef.current?.finish(done.reps.reps.length, { method: finished.method, methods: methodCounts(finished), viewChanges: persp.current.changes, stage: dominantStage(persp.current), partialReps })
    const n = Math.max(0, done.reps.reps.length + adjust)
    // Bewegungsdaten des Satzes (R12.9) — auf beiden Wegen, mit und ohne
    // Zusammenfassung. Sie dürfen den Satz nie aufhalten: scheitern sie, geht
    // nur die Zahl ins Log. Zeitpunkt ist das Satzende, nicht das Bestätigen.
    let motion: MotionSetSummaryV1 | null = null
    try {
      if (done.reps.reps.length > 0) motion = fromCounterSummary(counterSummary(done), { id: newId(), at: new Date().toISOString(), model: poseModelId(poseModel.current), loss: cameraVelocityLoss(done), adjust, setup: setupPassed, features: feats.length ? feats : null })
    } catch {
      motion = null
    }
    // Verlauf nur, wenn frühere Sätze übergeben wurden; Ansicht und Zeitpunkt aus den Bewegungsdaten dieses Satzes.
    const view = comparableView(motion?.qual?.view)
    const past = pastMotion && motion?.model ? toPastSets(pastMotion, rule.id, { model: motion.model }) : null
    const history = past ? { past, date: motion?.at ?? new Date().toISOString(), unit: isDegreeMeasure(rule.count) ? ('deg' as const) : ('percent' as const), ...(view ? { view } : {}) } : undefined
    // Eigene Referenz (R12.19c): gleiche Übung, die Ansicht dieses Satzes, dasselbe Modell.
    const reference = referenceFor(references, rule.id, refView(view), poseModelId(poseModel.current))
    const s = stage === 'counting' ? setSummaryFor(done, cameraVelocityLoss(done), mode, criteria, history, shown.length ? { repFeatures: shown, observations, families: FEATURE_FAMILIES } : undefined, reference) : null
    if (s) {
      setSummary({ s, n, motion })
      setStage('summary')
    } else onSet(n, motion)
  }
  const startAnyway = () => {
    unlockCues(locale)
    cueCount()
    readyRef.current()
    telemetryRef.current?.startAnyway()
    persp.current = startPerspective()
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
  const skipReason = !lastSkip ? null : cycleReasonText(lastSkip, t, { locale, unit: countUnit(rule) })
  // R13.22-T: Teilwiederholung verworfen — in der Trainingsansicht bleibt die Korrektur von Hand (+1), im Prüfmodus stehen alle mit Wert und Schwelle.
  const partials = skipped.filter((k) => k.assessment.reason === 'partialRep')
  const lastPartial = lastSkip?.reason === 'partialRep'
  const judged = new Set(criteria.map((c) => c.feature))
  const featureLines = rule.conditions
    .filter((c) => !judged.has(c.feature))
    .map((c) => ({ id: c.feature, tally: featureTally(reps.reps, c.feature) }))
    .filter((f) => f.tally.of > 0)
  const criterionLines = criteria.map((c) => ({ id: c.id, unreviewed: c.review.state !== 'reviewed', tally: featureTally(reps.reps, c.feature) })).filter((c) => c.tally.of > 0)
  // Schräg besteht die Ansicht (gezählt wird), der Hinweis sagt, was entfällt und wie alles messbar wird.
  const viewHint = rule.view === 'any' ? null : checks.seen === 'unclear' ? t('workout.camera.viewUnclear') : checks.stage === 'eingeschraenkteZusatzwerte' ? t(`workout.camera.viewOblique.${rule.view}`) : t(`workout.camera.viewWrong.${rule.view}`)
  const missingHint = checks.missing.length > 0 ? [t('workout.camera.missing', { parts: checks.missing.map((p) => t(`workout.camera.part.${p}`)).join(', ') }), checks.fix ? t(`workout.camera.fix.${checks.fix}`) : null].filter(Boolean).join(' — ') : undefined
  const setupHint = rule.id.startsWith('pattern_') ? t(`workout.camera.hint.${rule.id.slice('pattern_'.length)}`, { name }) : t(`workout.camera.setupHint.${rule.view}`, { name })
  // Rechnet eine kleine künstliche Prüfung: nur, wenn sich die Wiederholungen ändern.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const loss = useMemo(() => cameraVelocityLoss(counter.current), [reps.reps.length, reps.reps.at(-1)?.timed])
  // Tempo und Umfang getrennt (R12.19c): eigene künstliche Prüfung für die Messunsicherheit, ebenfalls nur bei neuer Wiederholung.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const tempoBands = useMemo(() => tempoBandsFor(counter.current), [reps.reps.length, reps.reps.at(-1)?.timed])
  // Letzte Wiederholung gegen die eigenen Referenzwiederholungen der Kalibrierung (R12.19c), nur Umfang.
  const liveReference = referenceFor(references, rule.id, refView(checks.seen), poseModelId(poseModel.current))
  const referenceLine = liveReference && last ? referenceLineText(compareToReference([last], liveReference, { rule, noise: counterQuality(counter.current).noiseDeg, bands: null }), t, locale, countUnit(rule)) : null
  const pace = tempoLineText(assessTempo({ rule, reps: reps.reps, bands: tempoBands }), t, locale, countUnit(rule))
  const maxSpeed = Math.max(1, ...reps.reps.filter((r) => r.timed).map((r) => r.speed))
  const bars = Math.max(target ?? 0, reps.reps.length, 1)

  return (
    <div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t('workout.camera.title')} data-testid="camera-counter" className="scope-dark outline-none fixed inset-0 z-[60] flex flex-col text-ink">
      <video ref={video} playsInline muted data-mirrored={mirror ? 'true' : 'false'} className={cn('absolute inset-0 size-full object-cover', mirror && '-scale-x-100', stage === 'counting' ? 'brightness-[.6]' : 'brightness-[.65] saturate-50')} />
      <canvas ref={canvas} className="pointer-events-none absolute inset-0 size-full" aria-hidden />

      <div className="relative flex items-center justify-between gap-2 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <button type="button" onClick={onClose} aria-label={t('workout.camera.close')} className="grid size-11 place-items-center rounded-full border border-glass-border bg-[var(--k-cover)] text-ink"><X size={20} aria-hidden /></button>
        <div className="flex min-w-0 items-center gap-2">
          {/* Nur im Prüfmodus: gemessene Bildraten und Rechenzeit (Telemetrie). */}
          {telemetry && stats && (
            <span data-testid="camera-stats" className="truncate rounded-pill bg-[var(--k-cover)] px-3 py-1.5 text-[12.5px] text-ink-secondary tabular-nums">
              {t('workout.camera.stats', { fps: stats.inferenceFps != null ? formatNumber(stats.inferenceFps, locale, 0) : '–', ms: stats.procMsMedian != null ? formatNumber(stats.procMsMedian, locale, 0) : '–' })}
            </span>
          )}
          {/* Prüfmodus mit experimentellem Hauptverfahren (räumlich/adaptiv): sichtbar gekennzeichnet. */}
          {telemetry && method && isExperimentalMethod(method) && (
            <span data-testid="camera-method" className="truncate rounded-pill bg-[var(--k-cover)] px-3 py-1.5 text-[12.5px] text-[var(--warning)]">{t(`deviceCheck.method.${method}`)}</span>
          )}
          <span className="rounded-pill bg-[var(--k-cover)] px-3 py-1.5 text-[12.5px] text-ink-secondary">{t('workout.camera.onDevice')}</span>
          {stage === 'setup' && cameras > 1 && (
            <button type="button" onClick={flip} data-testid="camera-flip" aria-label={t('workout.camera.flip')} title={t('workout.camera.flip')} className="grid size-11 shrink-0 place-items-center rounded-full border border-glass-border bg-[var(--k-cover)] text-ink"><SwitchCamera size={20} aria-hidden /></button>
          )}
        </div>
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
        <div className="relative mt-auto px-3 pb-[max(1rem,env(safe-area-inset-bottom))] [@media(orientation:landscape)_and_(max-height:540px)]:ml-auto [@media(orientation:landscape)_and_(max-height:540px)]:w-[min(440px,58vw)] [@media(orientation:landscape)_and_(max-height:540px)]:min-h-0 [@media(orientation:landscape)_and_(max-height:540px)]:overflow-y-auto" data-testid="camera-setup">
          <div className="rounded-[var(--radius-card)] border border-glass-border bg-[var(--k-cover)] px-4 pt-4 pb-3 text-ink shadow-[inset_0_1px_0_var(--glass-edge)] [@media(orientation:landscape)_and_(max-height:540px)]:pt-3">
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
                    sub={k === 'view' && checks.view && checks.stage === 'eingeschraenkteZusatzwerte' ? viewHint ?? undefined : checks[k] ? undefined : k === 'body' ? missingHint : k === 'view' ? viewHint : undefined}
                    value={checks[k] ? <Check size={18} className="text-accent-text" aria-label={t('workout.camera.ok')} /> : <span className="text-ink-muted" aria-label={t('workout.camera.waiting')}>…</span>}
                  />
                ))}
              {/* Aufnahmequalität: Hinweise, keine Sperre (lib/camera/quality). */}
              <Row
                testId="camera-quality"
                title={t('workout.camera.quality.title')}
                sub={quality.known && quality.warnings.length > 0 ? quality.warnings.slice(0, 2).map((w) => t(`workout.camera.quality.${w}`)).join(' · ') : undefined}
                value={!quality.known ? <span className="text-ink-muted" aria-label={t('workout.camera.waiting')}>…</span> : quality.warnings.length === 0 ? <Check size={18} className="text-accent-text" aria-label={t('workout.camera.ok')} /> : <span className="text-[13px] font-medium text-[var(--warning)]">{t('workout.camera.quality.hint')}</span>}
              />
            </div>
            <div className="mt-2 flex items-center justify-between gap-3">
              <p className="text-[12px] text-ink-secondary">{t('workout.camera.privacy')}</p>
              <button type="button" onClick={startAnyway} data-testid="camera-start-anyway" className="min-h-11 shrink-0 rounded-pill border border-line px-4 text-[13px]">{t('workout.camera.startAnyway')}</button>
            </div>
          </div>
        </div>
      )}

      {stage === 'summary' && summary && <SetFeedbackSummary summary={summary.s} name={name} count={summary.n} criterionNote={criteria.some((c) => c.id === IPF_SQUAT_DEPTH.id)} onDone={() => onSet(summary.n, summary.motion)} />}
      {stage === 'counting' && (
        <>
          <CameraFeedback ref={feedback} rule={rule} reps={reps} counter={counter} loss={loss} mode={mode} criteria={criteria} weightKg={weightKg} />
          <div className="pointer-events-none absolute top-24 right-5 text-right [@media(orientation:landscape)_and_(max-height:540px)]:top-20 [@media(orientation:landscape)_and_(max-height:540px)]:right-auto [@media(orientation:landscape)_and_(max-height:540px)]:left-5 [@media(orientation:landscape)_and_(max-height:540px)]:text-left">
            <p className="k-value text-[clamp(96px,32vw,150px)] text-[var(--k-image-ink)] [text-shadow:0_4px_24px_color-mix(in_oklab,var(--k-graphite)_70%,transparent)]" data-testid="camera-count" aria-live="polite">{count}</p>
            {target != null && <p className="text-[14px] font-medium text-[var(--k-image-ink)]">{t('workout.camera.ofTarget', { target })}</p>}
          </div>
          <div className="relative mt-auto px-3 pb-[max(1rem,env(safe-area-inset-bottom))] [@media(orientation:landscape)_and_(max-height:540px)]:ml-auto [@media(orientation:landscape)_and_(max-height:540px)]:w-[min(440px,58vw)] [@media(orientation:landscape)_and_(max-height:540px)]:min-h-0 [@media(orientation:landscape)_and_(max-height:540px)]:overflow-y-auto">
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
              <p className="mt-2 text-[13px] text-ink-secondary" data-testid="camera-loss">
                {pace.text}
                {pace.detail && <span className="block text-[12px]" data-testid="camera-pace-detail">{pace.detail}</span>}
              </p>
              {lastLine && <p className="mt-1 text-[13px] text-ink-secondary" data-testid="camera-last">{t('workout.camera.lastRep', { text: lastLine })}</p>}
              {referenceLine && <p className="mt-1 text-[13px] text-ink-secondary" data-testid="camera-reference">{referenceLine}</p>}
              {skipReason && <p className="mt-1 text-[13px] text-[var(--warning)]" data-testid="camera-skipped">{t('motionModel.skipped', { n: skipped.length, reason: skipReason })}</p>}
              {lastPartial && <p className="mt-1 text-[12px] text-ink-secondary" data-testid="camera-partial-hint">{t('motionModel.partialHint')}</p>}
              {telemetry && partials.length > 0 && (
                <p className="mt-1 text-[12px] text-ink-secondary tabular-nums" data-testid="camera-partials">
                  {t('motionModel.partialLog', { n: partials.length, list: partials.map((k) => t('motionModel.partialItem', { time: formatNumber(k.endT, locale, 1), rom: formatNumber(k.romDeg, locale, 0), ref: formatNumber(k.assessment.partial?.refDeg ?? 0, locale, 0), min: formatNumber(k.assessment.partial?.minDeg ?? 0, locale, 1) })).join(' · ') })}
                </p>
              )}
              {featureLines.map((f) => (
                <p key={f.id} className="mt-1 text-[13px] text-ink-secondary" data-testid={`camera-feature-${f.id}`}>{t('workout.camera.tally', { feature: t(`workout.camera.feature.${f.id}`), yes: f.tally.yes, of: f.tally.of })}</p>
              ))}
              {criterionLines.map((c) => (
                <p key={c.id} className="mt-1 text-[13px] text-ink" data-testid={`camera-criterion-${c.id}`}>
                  {t('workout.camera.criterionTally', { criterion: t(`workout.camera.criterion.${c.id}`), yes: c.tally.yes, of: c.tally.of })}
                  {c.unreviewed && <span className="ml-1.5 text-[var(--warning)]">{t('workout.camera.unreviewed')}</span>}
                </p>
              ))}
              {/* Die Näherung über Gelenkpunkte ist von KYDON, kein Regelurteil. */}
              {criterionLines.some((c) => c.id === IPF_SQUAT_DEPTH.id) && (
                <p className="mt-0.5 text-[12px] text-ink-secondary" data-testid="camera-criterion-note">{t('workout.camera.criterionNote')}</p>
              )}
            </div>
            <div className="mt-3 grid grid-cols-[1fr_1.4fr] gap-2.5">
              <div className="grid grid-cols-2 gap-1.5">
                <button type="button" onClick={() => {
                  telemetryRef.current?.adjust(-1)
                  setAdjust((a) => a - 1)
                }} disabled={count === 0} className="min-h-16 rounded-pill border border-glass-border bg-[var(--k-cover)] text-[16px] font-semibold disabled:opacity-40">−1</button>
                <button type="button" onClick={() => {
                  telemetryRef.current?.adjust(1)
                  setAdjust((a) => a + 1)
                }} className="min-h-16 rounded-pill border border-glass-border bg-[var(--k-cover)] text-[16px] font-semibold">+1</button>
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
