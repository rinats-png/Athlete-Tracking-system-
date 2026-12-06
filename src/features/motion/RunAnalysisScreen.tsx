import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Camera, Film, RotateCcw } from 'lucide-react'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { Button } from '@/components/ui/Button'
import { Disclosure, Row, RowGroup, Stat } from '@/components/ui/Row'
import { NumberField } from '@/components/ui/NumberField'
import { Sheet, SheetText } from '@/components/ui/Sheet'
import { AREA_IMAGES } from '@/data/visuals'
import { formatNumber } from '@/lib/format'
import { loadVideoPoseDetector, type VideoPoseDetector } from '@/lib/pose'
import { openVideoFile } from '@/lib/videoFrames'
import { readVideoPoses, VIDEO_MAX_SECONDS, type VideoPoses } from '@/lib/videoPose'
import { analyzeGait, GAIT_MIN_FPS, gaitEntry, gaitReport, type GaitAnalysis, type GaitErrorBand, type GaitReport } from '@/domain/gait'
import { errorBandForVideo } from '@/domain/gaitSynthetic'
import { useAppData } from '@/lib/store/AppDataProvider'
import { newId } from '@/lib/store/localStore'
import { MotionEntryList, MotionSaveButton } from './MotionEntryList'

/**
 * Laufanalyse aus einem Video (docs/laufanalyse-app.md).
 *
 * Ablauf: Video aufnehmen oder wählen → Posenerkennung Bild für Bild auf dem
 * Gerät (Modell «full», erst hier geladen) → Messkette `domain/gait.ts` →
 * Fehlerband aus der künstlichen Prüfung bei Bildrate und Rauschen dieses
 * Videos (`domain/gaitSynthetic.ts`) → Ergebnis.
 *
 * GESPEICHERT WIRD NUR AUF WUNSCH UND NUR DIE ZUSAMMENFASSUNG (ab Schema 48):
 * die gezeigten Kennzahlen mit Fehlerband, fest «nicht validiert», mit der
 * Fassung der Auswertung (`gaitEntry`). Video, Bilder und Körperpunkte nie.
 * Die Liste darunter zeigt Werte mit Datum, ohne Vergleich (Regel 7) — der
 * Messfehler aus echten Videos fehlt noch.
 */
type Phase =
  | { step: 'idle' }
  | { step: 'opening' }
  | { step: 'model' }
  | { step: 'reading'; share: number }
  | { step: 'band'; share: number }
  | { step: 'done'; poses: VideoPoses; analysis: GaitAnalysis; band: GaitErrorBand }
  | { step: 'error'; reason: 'unreadable' | 'model' | 'no_person' | 'too_few_frames' | 'no_motion' | 'too_few_contacts' }

/** Gibt dem Browser zwischen zwei Rechenschritten Zeit zum Zeichnen. */
const breathe = () => new Promise<void>((r) => window.setTimeout(r, 0))

export function RunAnalysisScreen() {
  const { t } = useTranslation()
  const [phase, setPhase] = useState<Phase>({ step: 'idle' })
  const [speedKmh, setSpeedKmh] = useState<number | null>(null)
  const [howOpen, setHowOpen] = useState(false)
  const { motionEntries, saveMotionEntry, deleteMotionEntry } = useAppData()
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

  const run = async (file: File) => {
    abortRef.current?.abort()
    releaseRef.current?.()
    releaseRef.current = null
    const ctrl = new AbortController()
    abortRef.current = ctrl
    const video = videoRef.current
    if (!video) return
    setPhase({ step: 'opening' })
    let release: (() => void) | null = null
    let detector: VideoPoseDetector | null = null
    try {
      const handle = await openVideoFile(file, { video, signal: ctrl.signal })
      release = handle.close
      ctrl.signal.throwIfAborted()
      releaseRef.current = release
      setPhase({ step: 'model' })
      detector = await loadVideoPoseDetector('full').catch(() => null)
      ctrl.signal.throwIfAborted()
      if (!detector) {
        setPhase({ step: 'error', reason: 'model' })
        return
      }
      // Das Video ist während des Lesens sichtbar: manche Browser liefern
      // Bildrückrufe nur für ein gezeigtes Video.
      setPhase({ step: 'reading', share: 0 })
      let last = 0
      const poses = await readVideoPoses(handle, detector, {
        signal: ctrl.signal,
        onProgress: (share) => {
          if (share - last >= 0.02) {
            last = share
            setPhase({ step: 'reading', share })
          }
        },
      })
      release()
      releaseRef.current = null
      release = null
      detector.close()
      detector = null
      if (ctrl.signal.aborted) return
      if (poses.t.length < 24) {
        setPhase({ step: 'error', reason: poses.t.length === 0 ? 'no_person' : 'too_few_frames' })
        return
      }
      setPhase({ step: 'band', share: 0 })
      await breathe()
      const analysis = analyzeGait(poses.t, poses.frames)
      if (!analysis.ok) {
        setPhase({ step: 'error', reason: analysis.reason })
        return
      }
      const band = await errorBandForVideo(analysis.frameRate, analysis.noiseFootPx / analysis.legLengthPx, {
        onProgress: async (share) => {
          if (ctrl.signal.aborted) throw new DOMException('aborted', 'AbortError')
          setPhase({ step: 'band', share })
          await breathe()
        },
      })
      if (!ctrl.signal.aborted) setPhase({ step: 'done', poses, analysis, band })
    } catch (e) {
      if (ctrl.signal.aborted || (e instanceof DOMException && e.name === 'AbortError')) return
      setPhase({ step: 'error', reason: 'unreadable' })
    } finally {
      release?.()
      if (releaseRef.current === release) releaseRef.current = null
      detector?.close()
    }
  }

  const reset = () => {
    abortRef.current?.abort()
    releaseRef.current?.()
    releaseRef.current = null
    setPhase({ step: 'idle' })
  }

  const busy = phase.step === 'opening' || phase.step === 'model' || phase.step === 'reading' || phase.step === 'band'

  return (
    <div data-testid="run-analysis" className="space-y-5">
      <ScreenHeader eyebrow={t('gait.eyebrow')} title={t('gait.title')} intro={t('gait.intro')} image={AREA_IMAGES.runs} />

      {/* Vorschau des Videos während der Auswertung; das Bild bleibt auf dem Gerät. */}
      <video ref={videoRef} muted playsInline aria-hidden className={phase.step === 'reading' ? 'scope-dark mx-auto max-h-56 max-w-full rounded-lg bg-surface-sunken' : 'hidden'} />

      {phase.step === 'idle' && <Start onFile={run} speedKmh={speedKmh} onSpeed={setSpeedKmh} />}

      {busy && <Progress phase={phase} onCancel={reset} />}

      {phase.step === 'error' && (
        <RowGroup testId="gait-error">
          <div role="alert">
            <Row title={t(`gait.error.${phase.reason}`)} sub={t('gait.error.hint')} />
          </div>
          <div className="py-3">
            <Button variant="outline" size="md" onClick={reset} data-testid="gait-retry">
              <RotateCcw size={14} aria-hidden />
              {t('gait.again')}
            </Button>
          </div>
        </RowGroup>
      )}

      {phase.step === 'done' && (
        <Result
          phase={phase}
          speedKmh={speedKmh}
          onSpeed={setSpeedKmh}
          onAgain={reset}
          onHow={() => setHowOpen(true)}
          onSave={(report) => saveMotionEntry(gaitEntry(report, { id: newId(), now: new Date().toISOString(), speedKmh }))}
        />
      )}

      {!busy && <MotionEntryList entries={motionEntries} kind="gait" onDelete={deleteMotionEntry} />}

      <p className="text-[12px] text-ink-muted" data-testid="gait-privacy">{t('gait.privacy')}</p>
      {!busy && <Button asChild variant="ghost" size="md"><Link to="/plan/lauf" data-testid="gait-manual">{t('motionAtmosphere.trainingLog')}</Link></Button>}

      <Sheet open={howOpen} onClose={() => setHowOpen(false)} title={t('gait.how.title')} testId="gait-how">
        <SheetText>
          <p>{t('gait.how.chain')}</p>
          <p>{t('gait.how.band')}</p>
          <p>{t('gait.how.limits')}</p>
          <p>{t('gait.how.sources')}</p>
        </SheetText>
      </Sheet>
    </div>
  )
}

function Start({ onFile, speedKmh, onSpeed }: { onFile: (f: File) => void; speedKmh: number | null; onSpeed: (v: number | null) => void }) {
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
        <Row title={t('gait.record.hip')} />
        <Row title={t('gait.record.tripod')} />
        {/* Einsatzgrenze laut Model Card BlazePose GHUM 3D (docs/laufanalyse-app.md). */}
        <Row title={t('gait.record.distance')} />
        <Row title={t('gait.record.length', { seconds: 5, max: VIDEO_MAX_SECONDS })} />
        <Row title={t('motionAtmosphere.captureRate')} sub={t('gait.record.fpsWhy', { fps: GAIT_MIN_FPS.contact })} />
      </RowGroup>
      <div className="scope-dark kydon-stage grid grid-cols-1 gap-3 p-3 sm:grid-cols-2">
        <label className="flex min-h-[76px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 py-3 text-center text-[14px] font-semibold focus-within:outline-2 focus-within:outline-focus" data-testid="gait-record">
          <Camera size={20} aria-hidden className="text-accent-text" />
          {t('gait.recordButton')}
          <input type="file" accept="video/*" capture="environment" className="sr-only" onChange={pick} />
        </label>
        <label className="flex min-h-[76px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 py-3 text-center text-[14px] font-semibold focus-within:outline-2 focus-within:outline-focus" data-testid="gait-choose">
          <Film size={20} aria-hidden className="text-accent-text" />
          {t('gait.chooseButton')}
          <input type="file" accept="video/*" className="sr-only" onChange={pick} data-testid="gait-file" />
        </label>
      </div>
      <NumberField label={t('gait.speed.label')} unit="km/h" value={speedKmh} onChange={onSpeed} min={3} max={40} step={0.1} />
      <p className="-mt-3 text-[12px] text-ink-muted">{t('gait.speed.why')}</p>
    </>
  )
}

function Progress({ phase, onCancel }: { phase: Phase; onCancel: () => void }) {
  const { t } = useTranslation()
  const share = phase.step === 'reading' || phase.step === 'band' ? phase.share : 0
  const label = phase.step === 'opening' ? t('barPath.loading') : phase.step === 'model' ? t('gait.progress.model') : phase.step === 'reading' ? t('gait.progress.reading') : t('gait.progress.band')
  const indeterminate = phase.step === 'opening' || phase.step === 'model'
  return (
    <section className="scope-dark kydon-stage panel px-4 py-4" data-testid="gait-progress" aria-live="polite">
      <p className="text-[15px] text-ink">{label}</p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-pill bg-surface-sunken" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={indeterminate ? undefined : Math.round(share * 100)} aria-label={label}>
        <div className="h-full bg-accent" style={{ width: `${Math.round(share * 100)}%` }} />
      </div>
      <p className="mt-2 text-[12px] text-ink-muted">{t('gait.progress.onDevice')}</p>
      <div className="mt-3">
        <Button variant="ghost" size="sm" onClick={onCancel}>{t('gait.cancel')}</Button>
      </div>
    </section>
  )
}

function Result({ phase, speedKmh, onSpeed, onAgain, onHow, onSave }: {
  phase: Extract<Phase, { step: 'done' }>
  speedKmh: number | null
  onSpeed: (v: number | null) => void
  onAgain: () => void
  onHow: () => void
  onSave: (report: GaitReport) => void
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { poses, analysis, band } = phase
  const dropped = poses.dropped / Math.max(1, poses.dropped + poses.processed)
  const report: GaitReport = useMemo(
    () => gaitReport(analysis, band, { speedMs: speedKmh != null ? speedKmh / 3.6 : null, seekTiming: poses.timing === 'seek', droppedShare: dropped }),
    [analysis, band, speedKmh, poses.timing, dropped],
  )
  const n0 = (v: number) => formatNumber(v, locale, 0)
  const n1 = (v: number) => formatNumber(v, locale, 1)
  const pm = (v: number, b: number, f: (x: number) => string) => `${f(v)} ± ${f(b)}`
  const omitted = (reason: string) => t(`gait.omit.${reason}`, { fps: n0(report.frameRate), min: GAIT_MIN_FPS.contact })
  const scored = analysis.steps.filter((s) => s.scored).length
  // Gespeichert gilt für genau diesen Stand; eine neue Geschwindigkeit ergibt einen neuen.
  const [savedFor, setSavedFor] = useState<GaitReport | null>(null)

  return (
    <>
      <div className="mineral-surface kydon-data grid grid-cols-2 gap-2 p-3" data-testid="gait-stats">
        <Stat value={report.cadence.shown ? n0(report.cadence.value) : '—'} label={t('gait.cadence.unit')} testId="gait-cadence" />
        <Stat value={n0(report.frameRate)} label={t('motionAtmosphere.analysedRate')} testId="gait-fps" />
      </div>

      <RowGroup title={t('gait.result.title')} testId="gait-result" action={<button type="button" onClick={onHow} className="min-h-11 text-[13px] text-accent-text" data-testid="gait-how-open">{t('gait.how.open')}</button>}>
        <Row
          testId="gait-row-cadence"
          title={t('gait.cadence.title')}
          sub={report.cadence.shown ? t('gait.cadence.sub', { band: n1(report.cadence.band), n: report.cadence.contacts }) : omitted(report.cadence.reason)}
          value={report.cadence.shown ? pm(report.cadence.value, report.cadence.band, n0) : '—'}
        />
        <Row
          testId="gait-row-contact"
          title={t('gait.contact.title')}
          sub={report.contactTime.shown ? t('gait.contact.sub', { n: report.contactTime.n }) : omitted(report.contactTime.reason)}
          value={report.contactTime.shown ? `${pm(report.contactTime.valueMs, report.contactTime.bandMs, n0)} ms` : '—'}
        />
        <Row
          testId="gait-row-strike"
          title={t('gait.strike.title')}
          sub={
            report.footStrike.shown
              ? `${report.footStrike.cls ? t(`gait.strike.class.${report.footStrike.cls}`) : t('gait.strike.between', { a: t(`gait.strike.class.${report.footStrike.between?.[0]}`), b: t(`gait.strike.class.${report.footStrike.between?.[1]}`) })} · ${t('gait.strike.sub', { step: n0(report.footStrike.stepBand), n: report.footStrike.n })}`
              : omitted(report.footStrike.reason)
          }
          value={report.footStrike.shown ? `${pm(report.footStrike.angle, report.footStrike.band, n1)}°` : '—'}
        />
        <Row
          testId="gait-row-step"
          title={t('gait.step.title')}
          sub={report.stepLength.shown ? t('gait.step.sub') : omitted(report.stepLength.reason)}
          value={report.stepLength.shown ? `${pm(report.stepLength.value, report.stepLength.band, (x) => formatNumber(x, locale, 2))} m` : '—'}
        />
      </RowGroup>

      <NumberField label={t('gait.speed.label')} unit="km/h" value={speedKmh} onChange={onSpeed} min={3} max={40} step={0.1} />

      {report.warnings.length > 0 && (
        <RowGroup title={t('gait.warn.title')} testId="gait-warnings">
          {report.warnings.map((w) => (
            <Row key={w} title={t(`gait.warn.${w}`)} />
          ))}
        </RowGroup>
      )}

      <RowGroup title={t('gait.video.title')} testId="gait-video">
        <Row title={t('motionAtmosphere.analysedRate')} value={`${n1(report.frameRate)} fps`} sub={t(poses.timing === 'frame' ? 'gait.video.timingFrame' : 'gait.video.timingSeek')} />
        <Row title={t('motionAtmosphere.recognizedFrames')} value={`${n0(poses.t.length)} / ${n0(poses.processed)}`} />
        <Row title={t('motionAtmosphere.skippedFrames')} value={poses.timing === 'frame' ? n0(poses.dropped) : '—'} sub={t('motionAtmosphere.skippedFramesNote')} />
        <Row title={t('motionAtmosphere.timeline')} />
        <Row title={t('gait.video.duration')} value={`${n1(report.duration)} s`} />
        <Row title={t('gait.video.contacts')} value={`${analysis.steps.length} / ${scored}`} sub={t('gait.video.contactsSub')} />
        <Row title={t('gait.video.near')} value={t(`gait.video.side.${analysis.nearSide}`)} />
        <Disclosure title={t('gait.video.band')} testId="gait-band">
          <p className="text-[13px] leading-relaxed text-ink-secondary">
            {t('gait.video.bandText', { runs: band.runs, found: band.found, expected: band.expected, noise: n1(band.noisePx), fps: n0(band.frameRate) })}
          </p>
        </Disclosure>
      </RowGroup>

      <MotionSaveButton
        saved={savedFor === report}
        testId="gait-save"
        onSave={() => {
          onSave(report)
          setSavedFor(report)
        }}
      />

      <Button variant="outline" size="md" onClick={onAgain} data-testid="gait-again">
        <RotateCcw size={14} aria-hidden />
        {t('gait.again')}
      </Button>
    </>
  )
}

export default RunAnalysisScreen
