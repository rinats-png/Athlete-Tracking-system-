import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Camera, Film, FlaskConical, RotateCcw } from 'lucide-react'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { Button } from '@/components/ui/Button'
import { Row, RowGroup } from '@/components/ui/Row'
import { NumberField } from '@/components/ui/NumberField'
import { Sheet, SheetText } from '@/components/ui/Sheet'
import { AREA_IMAGES } from '@/data/visuals'
import { loadVideoPoseDetector } from '@/lib/pose'
import { DetectionFailed, openVideo, readVideoPoses, VIDEO_MAX_SECONDS, type VideoPoses } from '@/lib/videoPose'
import { readVideoTiming } from '@/lib/videoMeta'
import { analyzeGait, GAIT_MIN_FPS, gaitEntry, gaitReport, type GaitReport } from '@/domain/gait'
import { withGaitProfile } from '@/domain/motionRecord'
import { analyzeFrontal } from '@/domain/gaitFrontal'
import { gaitKinematics, kinematicsInput } from '@/domain/gaitKinematics'
import { frontalReport, gaitProfile, type GaitProfile } from '@/domain/gaitProfile'
import { BAND_RUNS, syntheticRunner } from '@/domain/gaitSynthetic'
import { computeBand } from '@/lib/gaitBandJob'
import { gaitTimebase, slowMotionSuspect } from '@/domain/gaitTimebase'
import { gaitView, legFrequencyHz, type CameraView } from '@/domain/gaitView'
import { framesUpTo, type Mp4Timing } from '@/domain/mp4Timing'
import { useAppData } from '@/lib/store/AppDataProvider'
import { newId } from '@/lib/store/localStore'
import { MotionEntryList } from './MotionEntryList'
import { GaitResult, type Evaluated, type RunSetting } from './GaitResult'

/**
 * Laufanalyse aus einem Video (docs/laufanalyse-app.md, docs/r12/laufanalyse.md).
 *
 * Ablauf: Video aufnehmen oder wählen → Zeitangaben aus dem Dateikopf
 * (Bildrate, Bildzahl, Aufnahmerate einer Zeitlupe; `lib/videoMeta`) →
 * Posenerkennung Bild für Bild auf dem Gerät (Modell «full», erst hier
 * geladen) → Zeitbasis in Echtzeit (`domain/gaitTimebase`) → Perspektive
 * (`domain/gaitView`, vom Nutzer korrigierbar) → Messkette von der Seite
 * (`domain/gait`, `domain/gaitKinematics`) oder von vorn/hinten
 * (`domain/gaitFrontal`) → Fehlerband aus der künstlichen Prüfung mit
 * Bildrate, Rauschen und Bildausfällen dieses Videos → was je Kennzahl
 * gezeigt wird (`domain/gaitProfile`).
 *
 * GESPEICHERT WIRD NUR AUF WUNSCH UND NUR DIE ZUSAMMENFASSUNG (ab Schema 48):
 * die gezeigten Kennzahlen mit Fehlerband, fest «nicht validiert», mit der
 * Fassung der Auswertung (`gaitEntry`). Video, Bilder und Körperpunkte nie.
 * Ab Schema 49 (R12.9) kommen verdichtete Zahlen dazu (`withGaitProfile`):
 * Perspektive und Untergrund, je Winkelkennzahl Wert und Band oder «nicht
 * bestimmbar» mit Grund, Seitenunterschied der Schrittzeit, erste/zweite
 * Hälfte. Kurven und Zeitreihen nie. Der Vergleich mit dem vorigen Video lebt
 * nur im Speicher dieser Sitzung.
 *
 * DEMO: Im Demo-Modus gibt es einen künstlichen Läufer statt eines Videos —
 * dieselbe Kette, sichtbar als «künstlich» markiert, ohne Speichern.
 */
type ErrorReason = 'unreadable' | 'model' | 'no_person' | 'too_few_frames' | 'no_motion' | 'too_few_contacts' | 'slow_motion'

interface Source {
  kind: 'video' | 'synthetic'
  poses: VideoPoses
  meta: Mp4Timing | null
}

type Phase =
  | { step: 'idle' }
  | { step: 'model' }
  | { step: 'reading'; share: number }
  | { step: 'band'; share: number }
  | { step: 'done'; ev: Evaluated }
  | { step: 'error'; reason: ErrorReason; source?: Source }

/** Gibt dem Browser zwischen zwei Rechenschritten Zeit zum Zeichnen. */
const breathe = () => new Promise<void>((r) => window.setTimeout(r, 0))

/** Variationskoeffizient der Bildabstände → Schwankung der Prüffigur (gleichverteilt ±j Bildintervalle: VK = j·√(2/3)). */
const jitterParam = (cv: number) => cv / Math.sqrt(2 / 3)

export function RunAnalysisScreen() {
  const { t } = useTranslation()
  const [phase, setPhase] = useState<Phase>({ step: 'idle' })
  const [speedKmh, setSpeedKmh] = useState<number | null>(null)
  const [setting, setSetting] = useState<RunSetting | null>(null)
  const [captureFps, setCaptureFps] = useState<number | null>(null)
  const [previous, setPrevious] = useState<GaitProfile | null>(null)
  const [howOpen, setHowOpen] = useState(false)
  const { motionEntries, saveMotionEntry, deleteMotionEntry, mode } = useAppData()
  const videoRef = useRef<HTMLVideoElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const releaseRef = useRef<(() => void) | null>(null)

  useEffect(
    () => () => {
      abortRef.current?.abort()
      releaseRef.current?.()
    },
    [],
  )

  const newController = () => {
    abortRef.current?.abort()
    releaseRef.current?.()
    releaseRef.current = null
    const ctrl = new AbortController()
    abortRef.current = ctrl
    return ctrl
  }

  /** Zeitbasis, Perspektive, Messkette und Fehlerband — auch erneut, ohne das Video neu zu lesen. */
  const evaluate = async (source: Source, opts: { view: CameraView | null; captureFps: number | null }, ctrl: AbortController) => {
    const { poses, meta } = source
    setPhase({ step: 'band', share: 0 })
    await breathe()
    const tb = gaitTimebase({
      t: poses.t,
      timing: poses.timing,
      droppedWhileReading: poses.dropped,
      withoutPerson: poses.withoutPerson,
      containerFps: meta?.video?.fps ?? null,
      containerFrames: meta?.video ? framesUpTo(meta.video, poses.readUntil) : null,
      captureFpsMeta: meta?.captureFps ?? null,
      captureFpsUser: opts.captureFps,
    })
    if (!tb) {
      setPhase({ step: 'error', reason: 'no_person' })
      return
    }
    const frames = tb.kept.map((i) => poses.frames[i])
    const detected = gaitView(frames)
    const view: CameraView = opts.view ?? (detected.view === 'unknown' ? 'side' : detected.view)
    // Das Band rechnet ein Worker (R12.19e, V1): der Hauptfaden bleibt frei, «Abbrechen» beendet ihn.
    const onProgress = (share: number) => {
      if (!ctrl.signal.aborted) setPhase({ step: 'band', share })
    }
    const failed = (reason: ErrorReason) => {
      // Bewegung zu langsam für Laufen und keine Aufnahmerate bekannt: Zeitlupe?
      const slow = tb.slowSource === 'none' && slowMotionSuspect(legFrequencyHz(tb.t, frames), tb.fileFps).suspect
      setPhase({ step: 'error', reason: slow ? 'slow_motion' : reason, source })
    }
    // Bildrate und Ausfall aus derselben Zeitbasis: das Band bildet die Datei mit ihren Lücken nach.
    const conditions = { dropShare: tb.missingShare, jitter: jitterParam(tb.jitter) }
    const base = { source: source.kind, poses, meta, timebase: tb, detected, view }
    if (view === 'front' || view === 'back') {
      const fa = analyzeFrontal(tb.t, frames)
      if (!fa.ok) return failed(fa.reason)
      const fband = await computeBand({ kind: 'front', frameRate: tb.nominalFps, noiseRel: fa.noiseRel, opts: { conditions, runs: BAND_RUNS } }, onProgress, ctrl.signal)
      if (!ctrl.signal.aborted) setPhase({ step: 'done', ev: { ...base, side: null, frontal: { analysis: fa, band: fband } } })
      return
    }
    const analysis = analyzeGait(tb.t, frames)
    if (!analysis.ok) return failed(analysis.reason)
    const band = await computeBand(
      { kind: 'side', frameRate: tb.nominalFps, noiseRel: analysis.noiseFootPx / analysis.legLengthPx, opts: { conditions: { ...conditions, lowVisShare: analysis.uncertainLegShare }, kinematics: true, runs: BAND_RUNS } },
      onProgress,
      ctrl.signal,
    )
    const kin = gaitKinematics(tb.t, frames, kinematicsInput(analysis))
    if (!ctrl.signal.aborted) setPhase({ step: 'done', ev: { ...base, side: { analysis, band, kin }, frontal: null } })
  }

  const guarded = async (ctrl: AbortController, work: () => Promise<void>) => {
    try {
      await work()
    } catch (e) {
      if (ctrl.signal.aborted || (e instanceof DOMException && e.name === 'AbortError')) return
      setPhase({ step: 'error', reason: e instanceof DetectionFailed ? 'model' : 'unreadable' })
    }
  }

  const run = async (file: File) => {
    const ctrl = newController()
    const video = videoRef.current
    if (!video) return
    setPhase({ step: 'model' })
    // Zeitangaben aus dem Dateikopf; scheitert das, geht es ohne weiter
    const metaPromise = readVideoTiming(file).catch(() => null)
    let detector
    try {
      detector = await loadVideoPoseDetector('full')
    } catch {
      if (!ctrl.signal.aborted) setPhase({ step: 'error', reason: 'model' })
      return
    }
    // Abgebrochen, während das Modell lud (R12.16): sonst sprang die Anzeige nach
    // «Abbrechen» wieder auf «Video wird gelesen» und blieb dort stehen.
    if (ctrl.signal.aborted) return
    await guarded(ctrl, async () => {
      // Das Video ist während des Lesens sichtbar: manche Browser liefern
      // Bildrückrufe nur für ein gezeigtes Video.
      setPhase({ step: 'reading', share: 0 })
      releaseRef.current = await openVideo(video, file, ctrl.signal)
      let last = 0
      const poses = await readVideoPoses(video, detector, {
        signal: ctrl.signal,
        onProgress: (share) => {
          if (share - last >= 0.02) {
            last = share
            setPhase({ step: 'reading', share })
          }
        },
      })
      releaseRef.current?.()
      releaseRef.current = null
      if (ctrl.signal.aborted) return
      if (poses.t.length < 24) {
        setPhase({ step: 'error', reason: 'no_person' })
        return
      }
      const meta = await metaPromise
      await evaluate({ kind: 'video', poses, meta }, { view: null, captureFps }, ctrl)
    })
  }

  /** Demo: künstlicher Läufer statt Video, 120 Bilder/s, von der Seite. */
  const runSynthetic = async () => {
    const ctrl = newController()
    const d = syntheticRunner({ frameRate: 120, noisePx: 3, seed: 7, trunkLeanDrift: 0.6 })
    const poses: VideoPoses = {
      t: Array.from(d.t),
      frames: d.frames,
      timing: 'frame',
      dropped: 0,
      withoutPerson: 0,
      interrupted: false,
      readUntil: d.t[d.t.length - 1],
      targetSeconds: d.t[d.t.length - 1],
      hiddenPauses: 0,
      width: 1920,
      height: 1080,
    }
    await guarded(ctrl, () => evaluate({ kind: 'synthetic', poses, meta: null }, { view: null, captureFps: null }, ctrl))
  }

  const again = (source: Source, opts: { view: CameraView | null; captureFps: number | null }) => {
    const ctrl = newController()
    void guarded(ctrl, () => evaluate(source, opts, ctrl))
  }

  const ev = phase.step === 'done' ? phase.ev : null
  const speedMs = speedKmh != null ? speedKmh / 3.6 : null
  const computed = useMemo(() => {
    if (!ev) return null
    const seekTiming = ev.timebase.timing === 'seek'
    const warnings: GaitReport['warnings'] = []
    if (ev.side) {
      const report = gaitReport(ev.side.analysis, ev.side.band, { speedMs, seekTiming, droppedShare: ev.timebase.missingShare, interrupted: ev.poses.interrupted })
      const profile = gaitProfile({ view: ev.view, fps: ev.timebase.effectiveFps, seekTiming, speedMs, hipRatio: ev.detected.hipRatio, shoulderRatio: ev.detected.shoulderRatio, side: { ...ev.side, report } })
      return { report, profile }
    }
    if (ev.frontal) {
      if (ev.poses.interrupted) warnings.push('interrupted')
      if (seekTiming) warnings.push('seek_timing')
      if (ev.timebase.missingShare > 0.05) warnings.push('dropped_frames')
      const profile = gaitProfile({ view: ev.view, fps: ev.timebase.effectiveFps, seekTiming, speedMs, hipRatio: ev.detected.hipRatio, shoulderRatio: ev.detected.shoulderRatio, frontal: ev.frontal })
      return { report: frontalReport(ev.frontal.analysis, profile, warnings), profile }
    }
    return null
  }, [ev, speedMs])

  const reset = () => {
    // Für den Vergleich mit dem nächsten Video im Speicher behalten (nicht gespeichert)
    if (computed && ev?.source === 'video') setPrevious(computed.profile)
    newController()
    setCaptureFps(null)
    setPhase({ step: 'idle' })
  }

  const busy = phase.step === 'model' || phase.step === 'reading' || phase.step === 'band'
  const runSetting: RunSetting | null = setting ?? (ev ? (ev.detected.motion === 'stays' ? 'treadmill' : ev.detected.motion === 'unknown' ? null : 'outdoor') : null)

  return (
    <div data-testid="run-analysis" className="space-y-5">
      <ScreenHeader eyebrow={t('gait.eyebrow')} title={t('gait.title')} intro={t('gait.intro')} image={AREA_IMAGES.runs} />

      {/* Vorschau des Videos während der Auswertung; das Bild bleibt auf dem Gerät. */}
      <video ref={videoRef} muted playsInline aria-hidden className={phase.step === 'reading' ? 'mx-auto max-h-56 rounded-2xl bg-black' : 'hidden'} />

      {phase.step === 'idle' && <Start onFile={run} speedKmh={speedKmh} onSpeed={setSpeedKmh} demo={mode === 'demo'} onDemo={runSynthetic} />}

      {busy && <Progress phase={phase} onCancel={reset} />}

      {phase.step === 'error' && (
        <RowGroup testId="gait-error">
          <Row title={t(`gait.error.${phase.reason}`)} sub={phase.reason === 'model' ? undefined : t(phase.reason === 'slow_motion' ? 'gait.error.slowHint' : 'gait.error.hint')} />
          {phase.reason === 'slow_motion' && phase.source && (
            <div className="space-y-3 py-3" data-testid="gait-slow">
              <NumberField label={t('gait.time.captureLabel')} unit={t('gait.time.fpsUnit')} value={captureFps} onChange={setCaptureFps} min={30} max={1000} step={30} />
              <Button size="md" disabled={!(captureFps && captureFps > 0)} onClick={() => phase.source && again(phase.source, { view: null, captureFps })}>
                {t('gait.time.apply')}
              </Button>
            </div>
          )}
          <div className="py-3">
            <Button variant="outline" size="md" onClick={reset} data-testid="gait-retry">
              <RotateCcw size={14} aria-hidden />
              {t('gait.again')}
            </Button>
          </div>
        </RowGroup>
      )}

      {ev && computed && (
        <GaitResult
          ev={ev}
          report={computed.report}
          profile={computed.profile}
          previous={previous}
          speedKmh={speedKmh}
          onSpeed={setSpeedKmh}
          setting={runSetting}
          onSetting={setSetting}
          captureFps={captureFps}
          onCaptureFps={setCaptureFps}
          onView={(view) => again({ kind: ev.source, poses: ev.poses, meta: ev.meta }, { view, captureFps })}
          onApplyCapture={() => again({ kind: ev.source, poses: ev.poses, meta: ev.meta }, { view: ev.view, captureFps })}
          onAgain={reset}
          onHow={() => setHowOpen(true)}
          onSave={ev.source === 'video' ? (report) => saveMotionEntry(withGaitProfile(gaitEntry(report, { id: newId(), now: new Date().toISOString(), speedKmh }), computed.profile, runSetting)) : null}
        />
      )}

      {!busy && <MotionEntryList entries={motionEntries} kind="gait" onDelete={deleteMotionEntry} />}

      <p className="text-[12px] text-ink-muted" data-testid="gait-privacy">{t('gait.privacy')}</p>

      <Sheet open={howOpen} onClose={() => setHowOpen(false)} title={t('gait.how.title')} testId="gait-how">
        <SheetText>
          <p>{t('gait.how.chain')}</p>
          <p>{t('gait.how.kin')}</p>
          <p>{t('gait.how.time')}</p>
          <p>{t('gait.how.band')}</p>
          <p>{t('gait.how.compare')}</p>
          <p>{t('gait.how.limits')}</p>
          <p>{t('gait.how.sources')}</p>
        </SheetText>
      </Sheet>
    </div>
  )
}

function Start({ onFile, speedKmh, onSpeed, demo, onDemo }: { onFile: (f: File) => void; speedKmh: number | null; onSpeed: (v: number | null) => void; demo: boolean; onDemo: () => void }) {
  const { t } = useTranslation()
  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (f) onFile(f)
  }
  return (
    <>
      <RowGroup title={t('gait.record.title')} testId="gait-hints">
        <Row title={t('gait.record.side')} />
        <Row title={t('gait.record.front')} />
        <Row title={t('gait.record.hip')} />
        <Row title={t('gait.record.tripod')} />
        {/* Einsatzgrenze laut Model Card BlazePose GHUM 3D (docs/laufanalyse-app.md). */}
        <Row title={t('gait.record.distance')} />
        <Row title={t('gait.record.length', { seconds: 5, max: VIDEO_MAX_SECONDS })} />
        <Row title={t('gait.record.fps')} sub={t('gait.record.fpsWhy', { fps: GAIT_MIN_FPS.contact })} />
      </RowGroup>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex min-h-[76px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl bg-surface px-2 py-2.5 text-center text-[13px] font-semibold" data-testid="gait-record">
          <Camera size={20} aria-hidden className="text-accent-text" />
          {t('gait.recordButton')}
          <input type="file" accept="video/*" capture="environment" className="sr-only" onChange={pick} />
        </label>
        <label className="flex min-h-[76px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl bg-surface px-2 py-2.5 text-center text-[13px] font-semibold" data-testid="gait-choose">
          <Film size={20} aria-hidden className="text-accent-text" />
          {t('gait.chooseButton')}
          <input type="file" accept="video/*" className="sr-only" onChange={pick} data-testid="gait-file" />
        </label>
      </div>
      {demo && (
        <Button variant="outline" size="md" onClick={onDemo} data-testid="gait-demo">
          <FlaskConical size={14} aria-hidden />
          {t('gait.demo.button')}
        </Button>
      )}
      <NumberField label={t('gait.speed.label')} unit="km/h" value={speedKmh} onChange={onSpeed} min={3} max={40} step={0.1} />
      <p className="-mt-3 text-[12px] text-ink-muted">{t('gait.speed.why')}</p>
    </>
  )
}

function Progress({ phase, onCancel }: { phase: Phase; onCancel: () => void }) {
  const { t } = useTranslation()
  const share = phase.step === 'reading' || phase.step === 'band' ? phase.share : 0
  const label = phase.step === 'model' ? t('gait.progress.model') : phase.step === 'reading' ? t('gait.progress.reading') : t('gait.progress.band')
  return (
    <section className="panel px-4 py-4" data-testid="gait-progress" aria-live="polite">
      <p className="text-[15px] text-ink">{label}</p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-pill bg-surface-sunken" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)} aria-label={label}>
        <div className="h-full bg-accent transition-[width]" style={{ width: `${Math.round(share * 100)}%` }} />
      </div>
      <p className="mt-2 text-[12px] text-ink-muted">{t('gait.progress.onDevice')}</p>
      <div className="mt-3">
        <Button variant="ghost" size="sm" onClick={onCancel}>{t('gait.cancel')}</Button>
      </div>
    </section>
  )
}

export default RunAnalysisScreen
