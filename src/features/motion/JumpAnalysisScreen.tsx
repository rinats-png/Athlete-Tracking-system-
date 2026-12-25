import { useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Camera, Film, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { EmptyState } from '@/components/ui/EmptyState'
import { NumberField } from '@/components/ui/NumberField'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { planMode } from '@/domain/planMode'
import { absoluteVisible } from '@/domain/barPath'
import { detectJumpEvents, eventPattern, jumpClip, jumpEntry, jumpReport, JUMP_SLOW_FACTORS, JUMP_TESTS, manualEvent, type Banded, type JumpCalibration, type JumpEvent, type JumpReport, type JumpTest } from '@/domain/jump'
import type { Side } from '@/domain/gait'
import { JUMP_VALIDATION } from '@/data/jumpValidation'
import { loadVideoPoseDetector } from '@/lib/pose'
import { frameAt, openVideoFile, type VideoHandle } from '@/lib/videoFrames'
import { useAppData } from '@/lib/store/AppDataProvider'
import { newId } from '@/lib/store/localStore'
import { readJump, type JumpRead } from './jumpRun'
import { JumpResult } from './JumpResult'
import { JumpFrameEditor } from './JumpFrameEditor'
import { MotionEntryList, MotionSaveButton } from './MotionEntryList'

/**
 * Sprungdiagnostik per Kamera (R12.12, M25, docs/r12/sprungdiagnostik.md) —
 * EXPERIMENTELLER BEREICH.
 *
 * Video aufnehmen oder wählen (Zeitlupe bevorzugt) → Test und
 * Zeitlupenfaktor wählen → Körperpunkte Bild für Bild auf dem Gerät → Absprung
 * und Landung als überschreibbare Vorschläge → Flugzeit, Höhe, Kontaktzeit,
 * RSI mit Band → Bild-für-Bild-Korrektur → Abgleich mit einem Messgerät und
 * Prüfprotokoll zum Herunterladen.
 *
 * Sichtbar nur im Vorschaubau oder nach fachlicher Prüfung
 * (`data/jumpValidation.ts`). Video und Körperpunkte werden nie gespeichert.
 * Auf Tipp wird die Zusammenfassung gespeichert (R12.12b, Art `jump` ab
 * Schema 49, `jumpEntry`): nur die Kennzahlen mit Band, zurückgehaltene als
 * leer mit Grund, fest «nicht validiert», mit der Fassung der Auswertung. Die
 * Liste darunter zeigt die Einträge mit Datum, ohne Vergleich zwischen Tagen
 * (Regel 7: dafür fehlt der Messfehler). Das Prüfprotokoll lädt nur, wer es
 * ausdrücklich herunterlädt (docs/r12/sprungdiagnostik.md §8).
 */

type Phase =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'error'; reason: 'unreadable' | 'empty' }
  | { kind: 'ready'; handle: VideoHandle; still: ImageData; sw: number; sh: number }
  | { kind: 'running'; handle: VideoHandle; still: ImageData; sw: number; sh: number; step: 'model' | 'reading'; progress: number }
  | { kind: 'done'; handle: VideoHandle; read: JumpRead; still: ImageData; sw: number; sh: number; modelFailed: boolean }

/** Standbild in Anzeigegröße (längere Seite 480 px). */
const stillSize = (w: number, h: number) => {
  const s = Math.min(1, 480 / Math.max(w, h))
  return { sw: Math.max(1, Math.round(w * s)), sh: Math.max(1, Math.round(h * s)) }
}

export function JumpAnalysisScreen() {
  const { t } = useTranslation()
  const mode = planMode(import.meta.env?.VITE_TRAINING_PLAN)
  const visible = absoluteVisible(JUMP_VALIDATION.review, mode)
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })
  const [test, setTest] = useState<JumpTest>('cmj')
  const [slowFactor, setSlowFactor] = useState<number>(1)
  const [dropHeightCm, setDropHeightCm] = useState<number | null>(null)
  const [calibTaps, setCalibTaps] = useState<{ x: number; y: number }[]>([])
  const [calibMeters, setCalibMeters] = useState<number | null>(null)
  // Einbeinig: je Seite der zuletzt gemerkte Wert (nur im Speicher dieses Bildschirms).
  const [sides, setSides] = useState<Partial<Record<Side, Banded>>>({})
  const { motionEntries, saveMotionEntry, deleteMotionEntry } = useAppData()
  const abort = useRef<AbortController | null>(null)
  const handleRef = useRef<VideoHandle | null>(null)
  // Zählt jedes Zurücksetzen und das Verlassen (R12.16): ein Video, das erst
  // danach fertig geöffnet ist, gehört zu keinem Bildschirm mehr und wird gleich
  // wieder geschlossen — sonst blieb seine blob:-Adresse offen.
  const generation = useRef(0)

  // Video schließen, wenn der Bildschirm verlassen wird (blob:-Adresse freigeben).
  useEffect(() => () => {
    generation.current++
    abort.current?.abort()
    handleRef.current?.close()
  }, [])

  const reset = () => {
    generation.current++
    abort.current?.abort()
    handleRef.current?.close()
    handleRef.current = null
    setCalibTaps([])
    setPhase({ kind: 'idle' })
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    reset()
    const mine = generation.current
    setPhase({ kind: 'loading' })
    try {
      const handle = await openVideoFile(file)
      if (mine !== generation.current) return handle.close()
      handleRef.current = handle
      const { sw, sh } = stillSize(handle.width, handle.height)
      const still = await frameAt(handle, 0, sw, sh)
      if (mine !== generation.current) return
      setPhase({ kind: 'ready', handle, still, sw, sh })
    } catch {
      if (mine !== generation.current) return
      handleRef.current?.close()
      handleRef.current = null
      setPhase({ kind: 'error', reason: 'unreadable' })
    }
  }

  const analyze = async () => {
    if (phase.kind !== 'ready') return
    const { handle, still, sw, sh } = phase
    const ctrl = new AbortController()
    abort.current = ctrl
    setPhase({ kind: 'running', handle, still, sw, sh, step: 'model', progress: 0 })
    let detector = null
    let modelFailed = false
    try {
      detector = await loadVideoPoseDetector('full')
    } catch {
      // Ohne Modell bleibt die Handmarkierung: nur Zeitstempel lesen.
      modelFailed = true
    }
    if (ctrl.signal.aborted) return
    setPhase({ kind: 'running', handle, still, sw, sh, step: 'reading', progress: 0 })
    let last = 0
    try {
      const read = await readJump(handle, detector, {
        signal: ctrl.signal,
        onProgress: (f) => {
          const p = Math.round(f * 100)
          if (p !== last) {
            last = p
            setPhase((s) => (s.kind === 'running' ? { ...s, progress: p } : s))
          }
        },
      })
      if (!read) setPhase({ kind: 'ready', handle, still, sw, sh })
      else if (read.t.length < 2) setPhase({ kind: 'error', reason: 'empty' })
      else setPhase({ kind: 'done', handle, read, still, sw, sh, modelFailed: modelFailed || read.poseFailed })
    } catch {
      setPhase({ kind: 'error', reason: 'unreadable' })
    }
  }

  const cancel = () => {
    abort.current?.abort()
    // Während das Modell lädt, kommt von readJump keine Antwort zurück (R12.16):
    // gleich zum Standbild, statt dauerhaft «Modell wird geladen» zu zeigen.
    setPhase((s) => (s.kind === 'running' && s.step === 'model' ? { kind: 'ready', handle: s.handle, still: s.still, sw: s.sw, sh: s.sh } : s))
  }

  if (mode === 'off') return <EmptyState title={t('plan.title')} body={t('plan.off')} />
  if (!visible) return <EmptyState title={t('jump.previewOnly.title')} body={t('jump.previewOnly.body')} />

  const calibration: JumpCalibration | null =
    test === 'slj' && calibTaps.length === 2 && calibMeters != null && calibMeters > 0 && phase.kind !== 'idle' && 'sw' in phase
      ? {
          // Tipps sind in Anzeigepixeln; die Rechnung braucht Videopixel.
          a: { x: (calibTaps[0].x * phase.handle.width) / phase.sw, y: (calibTaps[0].y * phase.handle.height) / phase.sh },
          b: { x: (calibTaps[1].x * phase.handle.width) / phase.sw, y: (calibTaps[1].y * phase.handle.height) / phase.sh },
          meters: calibMeters,
        }
      : null

  const testOptions = JUMP_TESTS.map((k) => ({ value: k, label: t(`jump.test.${k}`), hint: t(`jump.testName.${k}`) }))
  const factorOptions = JUMP_SLOW_FACTORS.map((f) => ({ value: String(f), label: t('jump.slow.x', { n: f }) }))

  const settings = (
    <div className="space-y-4" data-testid="jump-settings">
      <div>
        <span className="label-tag">{t('jump.test.label')}</span>
        <SegmentedControl label={t('jump.test.label')} options={testOptions} value={test} onChange={setTest} className="mt-1.5" />
        <p className="mt-2 text-[13px] text-ink-secondary" data-testid="jump-test-hint">{t(`jump.testHint.${test}`)}</p>
      </div>
      <div>
        <span className="label-tag">{t('jump.slow.label')}</span>
        <SegmentedControl label={t('jump.slow.label')} options={factorOptions} value={String(slowFactor)} onChange={(v) => setSlowFactor(Number(v))} className="mt-1.5" />
        <p className="mt-1 text-[12px] text-ink-muted">{t('jump.slow.note')}</p>
      </div>
      {test === 'dj' && (
        <div>
          <NumberField label={t('jump.drop.label')} unit="cm" value={dropHeightCm} onChange={setDropHeightCm} min={5} max={120} step={5} />
          <p className="mt-1 text-[12px] text-ink-muted">{t('jump.drop.note')}</p>
        </div>
      )}
    </div>
  )

  return (
    <div data-testid="jump-analysis">
      <Link to="/plan" className="mb-2 inline-flex min-h-11 items-center gap-1 text-[13px] text-accent-text"><X size={16} aria-hidden />{t('workout.close')}</Link>
      <ScreenHeader eyebrow={t('jump.eyebrow')} title={t('jump.title')} intro={t('jump.intro')} />
      <p className="-mt-2 mb-4 inline-flex rounded-pill bg-[var(--k-tone-note)] px-3 py-1 text-[12px] font-medium text-[var(--k-tone-note-ink)]" data-testid="jump-unvalidated">{t('jump.unvalidated')}</p>

      {(phase.kind === 'idle' || phase.kind === 'loading' || phase.kind === 'error') && (
        <div className="space-y-4">
          <Panel data-testid="jump-setup">
            <PanelHeader title={t('jump.setup.title')} />
            <ul className="space-y-2 px-4 pb-4 text-[14px]">
              {(['side', 'slow', 'still', 'light'] as const).map((k, i) => (
                <li key={k} className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent-quiet text-[12px] text-accent-text">{i + 1}</span><span>{t(`jump.setup.${k}`)}</span></li>
              ))}
            </ul>
          </Panel>
          {settings}
          <div className="grid grid-cols-2 gap-3">
            <FilePick testId="jump-record" capture icon={<Camera size={18} aria-hidden />} label={t('jump.record')} onFile={onFile} />
            <FilePick testId="jump-choose" icon={<Film size={18} aria-hidden />} label={t('jump.choose')} onFile={onFile} />
          </div>
          {phase.kind === 'loading' && <p className="text-[14px] text-ink-secondary" aria-live="polite">{t('jump.loading')}</p>}
          {phase.kind === 'error' && <p className="text-[14px] text-warning" role="alert" data-testid="jump-error">{t(phase.reason === 'empty' ? 'jump.empty' : 'jump.unreadable')}</p>}
          <p className="text-[12px] text-ink-muted" data-testid="jump-privacy">{t('jump.privacy')}</p>
        </div>
      )}

      {phase.kind === 'ready' && (
        <div className="space-y-4">
          {test === 'slj' ? (
            <Calibration still={phase.still} sw={phase.sw} sh={phase.sh} taps={calibTaps} onTaps={setCalibTaps} meters={calibMeters} onMeters={setCalibMeters} />
          ) : (
            <Panel className="overflow-hidden">
              <StillFrame still={phase.still} sw={phase.sw} sh={phase.sh} />
            </Panel>
          )}
          {settings}
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" size="lg" onClick={analyze} data-testid="jump-analyze">{t('jump.analyze')}</Button>
            <Button variant="ghost" size="lg" onClick={reset}>{t('jump.again')}</Button>
          </div>
        </div>
      )}

      {phase.kind === 'running' && (
        <div className="space-y-4">
          <Panel className="overflow-hidden"><VideoMount video={phase.handle.video} /></Panel>
          <div className="space-y-2" aria-live="polite">
            <div className="h-2 overflow-hidden rounded-pill bg-surface-raised" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={phase.progress}>
              <div className="h-full bg-accent transition-[width]" style={{ width: `${phase.progress}%` }} />
            </div>
            <div className="flex items-center justify-between text-[13px] text-ink-secondary">
              <span data-testid="jump-progress">{phase.step === 'model' ? t('jump.progress.model') : t('jump.progress.reading', { percent: phase.progress })}</span>
              <Button variant="ghost" onClick={cancel}>{t('jump.cancel')}</Button>
            </div>
          </div>
        </div>
      )}

      {phase.kind === 'done' && (
        <Analysis
          key={`${test}-${slowFactor}`}
          phase={phase}
          test={test}
          slowFactor={slowFactor}
          onSlowFactor={setSlowFactor}
          settings={settings}
          calibration={calibration}
          calibrationUi={test === 'slj' ? <Calibration still={phase.still} sw={phase.sw} sh={phase.sh} taps={calibTaps} onTaps={setCalibTaps} meters={calibMeters} onMeters={setCalibMeters} /> : null}
          dropHeightCm={test === 'dj' ? dropHeightCm : null}
          sides={sides}
          onKeepSide={(side, v) => setSides((m) => ({ ...m, [side]: v }))}
          onSave={(report, drop) => {
            const entry = jumpEntry(report, { id: newId(), now: new Date().toISOString(), dropHeightCm: drop })
            return entry != null && saveMotionEntry(entry)
          }}
          onAgain={reset}
        />
      )}

      {(phase.kind === 'idle' || phase.kind === 'done' || phase.kind === 'error') && (
        <div className="mt-6">
          <MotionEntryList entries={motionEntries} kind="jump" onDelete={deleteMotionEntry} />
        </div>
      )}
    </div>
  )
}

/** Auswertung eines gelesenen Videos: rechnet bei jeder Änderung von Test, Faktor oder Korrektur neu (nur Fachlogik, kein erneutes Lesen). */
function Analysis({
  phase,
  test,
  slowFactor,
  onSlowFactor,
  settings,
  calibration,
  calibrationUi,
  dropHeightCm,
  sides,
  onKeepSide,
  onSave,
  onAgain,
}: {
  phase: Extract<Phase, { kind: 'done' }>
  test: JumpTest
  slowFactor: number
  onSlowFactor: (f: number) => void
  settings: ReactNode
  calibration: JumpCalibration | null
  calibrationUi: ReactNode
  dropHeightCm: number | null
  sides: Partial<Record<Side, Banded>>
  onKeepSide: (side: Side, v: Banded) => void
  onSave: (report: JumpReport, dropHeightCm: number | null) => boolean
  onAgain: () => void
}) {
  const { t } = useTranslation()
  const { read, handle } = phase
  const clip = useMemo(() => jumpClip({ test, t: read.t, frames: read.frames, timing: read.timing, slowFactor }), [read, test, slowFactor])
  const detection = useMemo(() => detectJumpEvents(clip), [clip])
  // Neu gemischt wird über den `key` des Elternteils (Test, Faktor); hier nur die Korrektur.
  const [events, setEvents] = useState<JumpEvent[] | null>(detection.ok ? detection.events : null)
  const report = useMemo(
    () => (events ? jumpReport(clip, events, { calibration, imageSize: { width: read.width, height: read.height }, extraFlights: detection.ok ? detection.extraFlights : 0 }) : null),
    [clip, events, calibration, read.width, read.height, detection],
  )

  // Gespeichert gilt für genau diesen Stand; eine Korrektur, Kalibrierung oder Boxhöhe ergibt einen neuen Eintrag.
  const [savedFor, setSavedFor] = useState<{ report: JumpReport; drop: number | null } | null>(null)

  const startManual = () => {
    const pattern = eventPattern(test)
    const n = clip.t.length
    setEvents(pattern.map((kind, k) => manualEvent(clip, kind, Math.round(((k + 1) / (pattern.length + 1)) * (n - 1)))))
  }

  return (
    <div className="space-y-4" data-testid="jump-done">
      {phase.modelFailed && <p className="rounded-[14px] bg-[var(--k-tone-note)] text-[var(--k-tone-note-ink)] px-3 py-2 text-[13px]" role="alert" data-testid="jump-model-failed">{t('jump.modelError')}</p>}
      {read.early && <p className="rounded-[14px] bg-[var(--k-tone-note)] text-[var(--k-tone-note-ink)] px-3 py-2 text-[13px]" role="alert" data-testid="jump-early">{t('gait.warn.interrupted')}</p>}
      {clip.signalsIssue && <p className="rounded-[14px] bg-[var(--k-tone-note)] text-[var(--k-tone-note-ink)] px-3 py-2 text-[13px]" data-testid="jump-signals-issue" data-issue={clip.signalsIssue}>{t(`jump.signals.${clip.signalsIssue}`)}</p>}
      {!events && (
        <Panel data-testid="jump-no-events">
          <PanelHeader title={t('jump.result.title')} />
          <p className="px-4 text-[14px]" data-reason={detection.ok ? '' : detection.reason}>{detection.ok ? '' : t(`jump.fail.${detection.reason}`)}</p>
          <div className="px-4 py-4"><Button variant="primary" onClick={startManual} data-testid="jump-manual">{t('jump.editor.manualMode')}</Button></div>
        </Panel>
      )}
      {events && report && (
        <JumpResult
          clip={clip}
          events={events}
          report={report}
          read={read}
          dropHeightCm={dropHeightCm}
          onSlowFactor={onSlowFactor}
          slowFactor={slowFactor}
          sides={sides}
          onKeepSide={onKeepSide}
        />
      )}
      {events && (
        <JumpFrameEditor
          handle={handle}
          read={read}
          clip={clip}
          events={events}
          autoEvents={detection.ok ? detection.events : null}
          onChange={setEvents}
        />
      )}
      {calibrationUi}
      {events && report?.complete && (
        <div className="space-y-1.5" data-testid="jump-save-block">
          <MotionSaveButton
            saved={savedFor?.report === report && savedFor.drop === dropHeightCm}
            testId="jump-save"
            onSave={() => {
              if (onSave(report, dropHeightCm)) setSavedFor({ report, drop: dropHeightCm })
            }}
          />
          <p className="text-[12px] text-ink-muted">{t('jump.saveScope')}</p>
        </div>
      )}
      <Panel>
        <PanelHeader title={t('jump.settingsTitle')} note={t('jump.settingsNote')} />
        <div className="px-4 pb-4">{settings}</div>
      </Panel>
      <p className="text-[12px] text-ink-muted">{t('jump.privacy')}</p>
      <Button variant="outline" size="lg" onClick={onAgain} data-testid="jump-again">{t('jump.again')}</Button>
    </div>
  )
}

/**
 * Das Video läuft während des Lesens sichtbar (verlangsamt): Browser liefern
 * Bild-Rückrufe nur für dargestellte Videos.
 */
function VideoMount({ video }: { video: HTMLVideoElement }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = box.current
    if (!el) return
    video.className = 'block h-auto max-h-[60vh] w-full object-contain'
    el.appendChild(video)
    return () => {
      if (video.parentElement === el) el.removeChild(video)
    }
  }, [video])
  return <div ref={box} data-testid="jump-video" />
}

function FilePick({ label, icon, capture, onFile, testId }: { label: string; icon: ReactNode; capture?: boolean; onFile: (f: File | undefined) => void; testId: string }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <Button variant={capture ? 'primary' : 'outline'} size="lg" className="w-full" onClick={() => ref.current?.click()} data-testid={testId}>{icon}{label}</Button>
      <input
        ref={ref}
        type="file"
        accept="video/*"
        {...(capture ? { capture: 'environment' as const } : {})}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        data-testid={`${testId}-input`}
        onChange={(e) => {
          onFile(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </>
  )
}

/** Standbild auf einem Canvas; `onTap` liefert Anzeigepixel. */
function StillFrame({ still, sw, sh, onTap, children }: { still: ImageData; sw: number; sh: number; onTap?: (p: { x: number; y: number }) => void; children?: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (ctx) ctx.putImageData(still, 0, 0)
  }, [still])
  const onPointer = (e: PointerEvent<HTMLDivElement>) => {
    if (!onTap) return
    const box = e.currentTarget.getBoundingClientRect()
    onTap({ x: ((e.clientX - box.left) / box.width) * sw, y: ((e.clientY - box.top) / box.height) * sh })
  }
  return (
    <div className={onTap ? 'relative mx-auto max-h-[60vh] w-fit max-w-full cursor-crosshair touch-manipulation' : 'relative mx-auto w-fit max-w-full'} onPointerUp={onPointer} data-testid="jump-frame">
      <canvas ref={canvas} width={sw} height={sh} className="block h-auto max-h-[60vh] w-auto max-w-full" />
      <svg viewBox={`0 0 ${sw} ${sh}`} className="pointer-events-none absolute inset-0 size-full" aria-hidden>
        {children}
      </svg>
    </div>
  )
}

/** Zwei Bodenpunkte mit bekanntem Abstand (Standweitsprung). */
function Calibration({ still, sw, sh, taps, onTaps, meters, onMeters }: { still: ImageData; sw: number; sh: number; taps: { x: number; y: number }[]; onTaps: (p: { x: number; y: number }[]) => void; meters: number | null; onMeters: (m: number | null) => void }) {
  const { t } = useTranslation()
  const r = Math.max(3, Math.min(sw, sh) / 60)
  return (
    <Panel className="overflow-hidden" data-testid="jump-calibration">
      <PanelHeader title={t('jump.calib.title')} note={t('jump.calib.note')} />
      <StillFrame still={still} sw={sw} sh={sh} onTap={(p) => onTaps(taps.length >= 2 ? [p] : [...taps, p])}>
        {taps.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={r} fill="none" stroke="var(--accent)" strokeWidth={r / 2.5} />)}
        {taps.length === 2 && <line x1={taps[0].x} y1={taps[0].y} x2={taps[1].x} y2={taps[1].y} stroke="var(--accent)" strokeWidth={r / 3} />}
      </StillFrame>
      <div className="space-y-2 px-4 py-3">
        <p className="text-[13px] text-ink-secondary" data-testid="jump-calib-state">{taps.length === 2 ? t('jump.calib.set') : t('jump.calib.hint', { n: taps.length + 1 })}</p>
        <NumberField label={t('jump.calib.meters')} unit="m" value={meters} onChange={onMeters} min={0.2} max={5} step={0.1} />
        {taps.length > 0 && <button type="button" onClick={() => onTaps([])} className="min-h-11 text-[13px] text-accent-text underline underline-offset-2">{t('jump.calib.clear')}</button>}
      </div>
    </Panel>
  )
}

