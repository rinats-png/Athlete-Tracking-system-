import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Camera, Film, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { EmptyState } from '@/components/ui/EmptyState'
import { Stat } from '@/components/ui/Row'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { useLibrary } from '@/features/library/useLibrary'
import { planMode } from '@/domain/planMode'
import { absoluteVisible, barPathEntry, type BarPathHint } from '@/domain/barPath'
import { BAR_PATH_VALIDATION } from '@/data/barPathValidation'
import { openVideoFile, type VideoHandle } from '@/lib/videoFrames'
import { useAppData } from '@/lib/store/AppDataProvider'
import { newId } from '@/lib/store/localStore'
import { firstFrame, runBarPath, runSize, type BarPathRun } from './barPathRun'
import { MotionEntryList, MotionSaveButton } from './MotionEntryList'

/**
 * Hantelweg aus einem Video (E3, docs/hantelweg-app.md).
 *
 * Aufnehmen oder wählen → optional die Scheibe antippen → Bild für Bild
 * auswerten → Bahn über dem Standbild, Wiederholungen, relatives Tempo.
 * Absolute Werte (m/s, cm) nur im Vorschaubau und als «ungeprüft», bis das
 * Verfahren gegen ein Messgerät geprüft ist (`data/barPathValidation.ts`).
 *
 * Kein Video verlässt das Gerät. Auf Wunsch wird die Zusammenfassung
 * gespeichert (ab Schema 48, `barPathEntry`): Wiederholungen, relatives Tempo,
 * Tempoverlust mit Band, m/s nur wenn gezeigt — fest «nicht validiert», mit
 * der Fassung der Auswertung; nie Bahn oder Bild. Die Liste zeigt Werte mit
 * Datum, ohne Vergleich zwischen Tagen (Regel 7): dafür fehlt der Messfehler.
 */

type Phase =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; handle: VideoHandle; still: ImageData; width: number; height: number }
  | { kind: 'running'; handle: VideoHandle; still: ImageData; width: number; height: number; progress: number }
  | { kind: 'done'; handle: VideoHandle; run: BarPathRun }
  | { kind: 'error' }

export function BarPathScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const mode = planMode(import.meta.env?.VITE_TRAINING_PLAN)
  const showAbsolute = absoluteVisible(BAR_PATH_VALIDATION.review, mode)
  const [params] = useSearchParams()
  const exerciseId = params.get('ex')
  const { exercises } = useLibrary()
  const exerciseName = exerciseId ? exercises?.find((e) => e.id === exerciseId)?.name ?? null : null
  const nameOf = (id: string) => exercises?.find((e) => e.id === id)?.name ?? null
  const { motionEntries, saveMotionEntry, deleteMotionEntry } = useAppData()

  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })
  const [tap, setTap] = useState<{ x: number; y: number } | null>(null)
  const [plateCm, setPlateCm] = useState('45')
  const abort = useRef<AbortController | null>(null)
  const handleRef = useRef<VideoHandle | null>(null)

  // Video schließen, wenn der Bildschirm verlassen wird (blob:-Adresse freigeben).
  useEffect(() => () => {
    abort.current?.abort()
    handleRef.current?.close()
  }, [])

  const plateM = useMemo(() => {
    const v = Number(plateCm.replace(',', '.'))
    return Number.isFinite(v) && v >= 20 && v <= 60 ? v / 100 : null
  }, [plateCm])

  const reset = () => {
    abort.current?.abort()
    handleRef.current?.close()
    handleRef.current = null
    setTap(null)
    setPhase({ kind: 'idle' })
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    reset()
    const ctrl = new AbortController()
    abort.current = ctrl
    setPhase({ kind: 'loading' })
    let handle: VideoHandle | null = null
    try {
      handle = await openVideoFile(file, { signal: ctrl.signal })
      ctrl.signal.throwIfAborted()
      handleRef.current = handle
      const still = await firstFrame(handle, ctrl.signal)
      const { width, height } = runSize(handle)
      setPhase({ kind: 'ready', handle, still, width, height })
    } catch {
      handle?.close()
      if (handleRef.current === handle) handleRef.current = null
      if (!ctrl.signal.aborted) setPhase({ kind: 'error' })
    }
  }

  const analyze = async () => {
    if (phase.kind !== 'ready' || plateM == null) return
    const { handle, still, width, height } = phase
    const ctrl = new AbortController()
    abort.current = ctrl
    setPhase({ kind: 'running', handle, still, width, height, progress: 0 })
    let last = 0
    try {
      const run = await runBarPath(handle, {
        plateM,
        tap,
        signal: ctrl.signal,
        onProgress: (f) => {
          const p = Math.round(f * 100)
          if (p !== last) {
            last = p
            setPhase((s) => (s.kind === 'running' ? { ...s, progress: p } : s))
          }
        },
      })
      if (abort.current !== ctrl) return
      if (!run) setPhase({ kind: 'ready', handle, still, width, height })
      else setPhase({ kind: 'done', handle, run })
    } catch {
      if (abort.current !== ctrl) return
      if (ctrl.signal.aborted) {
        setPhase({ kind: 'ready', handle, still, width, height })
        return
      }
      handle.close()
      handleRef.current = null
      setPhase({ kind: 'error' })
    }
  }

  const cancel = () => abort.current?.abort()

  if (mode === 'off') return <EmptyState title={t('plan.title')} body={t('plan.off')} />

  const num = (v: number, digits: number) => (Number.isFinite(v) ? v.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }) : '–')

  return (
    <div data-testid="bar-path">
      <Link to="/plan" className="mb-2 inline-flex min-h-11 items-center gap-1 text-[13px] text-accent-text"><X size={16} aria-hidden />{t('workout.close')}</Link>
      <ScreenHeader eyebrow={t('barPath.eyebrow')} title={t('barPath.title')} intro={t('barPath.intro')} />
      {exerciseName && <p className="-mt-3 mb-4 text-[14px] text-ink-secondary" data-testid="bar-path-exercise">{t('barPath.exercise', { name: exerciseName })}</p>}

      {(phase.kind === 'idle' || phase.kind === 'loading' || phase.kind === 'error') && (
        <div className="space-y-4">
          <Panel className="mineral-surface kydon-data" data-testid="bar-path-setup">
            <PanelHeader title={t('barPath.setup.title')} />
            <ul className="space-y-2 px-4 pb-4 text-[14px]">
              {(['side', 'axis', 'plate', 'fps'] as const).map((k, i) => (
                <li key={k} className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent-quiet text-[12px] text-accent-text">{i + 1}</span><span>{t(`barPath.setup.${k}`)}</span></li>
              ))}
            </ul>
          </Panel>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FilePick testId="bar-path-record" capture icon={<Camera size={18} aria-hidden />} label={t('barPath.record')} onFile={onFile} />
            <FilePick testId="bar-path-choose" icon={<Film size={18} aria-hidden />} label={t('barPath.choose')} onFile={onFile} />
          </div>
          {phase.kind === 'loading' && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[14px] text-ink-secondary" role="status">{t('barPath.loading')}</p>
              <Button variant="ghost" onClick={reset}>{t('barPath.cancel')}</Button>
            </div>
          )}
          {phase.kind === 'error' && <p className="text-[14px] text-warning" role="alert" data-testid="bar-path-error">{t('barPath.unreadable')}</p>}
          <p className="text-[12px] text-ink-muted" data-testid="bar-path-privacy">{t('barPath.privacy')}</p>
          {phase.kind !== 'loading' && <Button asChild variant="ghost" size="md"><Link to="/plan/frei/neu" data-testid="bar-path-manual">{t('motionAtmosphere.trainingLog')}</Link></Button>}
        </div>
      )}

      {(phase.kind === 'ready' || phase.kind === 'running') && (
        <div className="space-y-4">
          <Panel className="scope-dark kydon-stage overflow-hidden">
            <PanelHeader title={t('barPath.tapTitle')} note={t('barPath.tapHint')} />
            {phase.kind === 'ready' ? <TapFrame still={phase.still} width={phase.width} height={phase.height} tap={tap} onTap={setTap} /> : <VideoMount video={phase.handle.video} />}
            <div className="flex min-h-11 items-center justify-between gap-3 px-4 py-2 text-[13px] text-ink-secondary">
              <span>{tap ? t('barPath.tapSet') : t('barPath.tapHint')}</span>
              {tap && phase.kind === 'ready' && <button type="button" onClick={() => setTap(null)} className="min-h-11 shrink-0 text-accent-text underline underline-offset-2">{t('barPath.tapClear')}</button>}
            </div>
          </Panel>
          <label className="block text-[13px]">
            <span className="label-tag">{t('barPath.plate')}</span>
            <span className="mt-1.5 flex items-center gap-2">
              <input
                type="text"
                inputMode="decimal"
                value={plateCm}
                onChange={(e) => setPlateCm(e.target.value)}
                disabled={phase.kind !== 'ready'}
                aria-invalid={plateM == null}
                data-testid="bar-path-plate"
                className="block min-h-11 w-28 rounded-md border border-line-strong bg-surface px-3 text-[16px]"
              />
              <span className="text-ink-secondary">cm</span>
            </span>
            <span className="mt-1 block text-[12px] text-ink-muted">{t('barPath.plateNote')}</span>
          </label>
          {phase.kind === 'ready' ? (
            <div className="flex flex-wrap gap-3">
              <Button variant="primary" size="lg" onClick={analyze} disabled={plateM == null} data-testid="bar-path-analyze">{t('barPath.analyze')}</Button>
              <Button variant="ghost" size="lg" onClick={reset}>{t('barPath.again')}</Button>
            </div>
          ) : (
            <div className="space-y-2" aria-live="polite">
              <div className="h-2 overflow-hidden rounded-pill bg-surface-raised" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={phase.progress}>
                <div className="h-full bg-accent" style={{ width: `${phase.progress}%` }} />
              </div>
              <div className="flex items-center justify-between text-[13px] text-ink-secondary">
                <span data-testid="bar-path-progress">{t('barPath.analyzing', { percent: phase.progress })}</span>
                <Button variant="ghost" onClick={cancel}>{t('barPath.cancel')}</Button>
              </div>
            </div>
          )}
        </div>
      )}

      {phase.kind === 'done' && (
        <Result
          run={phase.run}
          video={phase.handle.video}
          showAbsolute={showAbsolute}
          num={num}
          onAgain={reset}
          onSave={(run) => saveMotionEntry(barPathEntry(run.result, { id: newId(), now: new Date().toISOString(), exerciseId, plateCm: plateM != null ? Math.round(plateM * 1000) / 10 : null, withAbsolute: showAbsolute }))}
        />
      )}

      {(phase.kind === 'idle' || phase.kind === 'done' || phase.kind === 'error') && (
        <div className="mt-6">
          <MotionEntryList entries={motionEntries} kind="bar_path" onDelete={deleteMotionEntry} exerciseName={nameOf} />
        </div>
      )}
    </div>
  )
}

/**
 * Das Video läuft während der Auswertung sichtbar (verlangsamt): Browser
 * liefern Bild-Rückrufe nur für dargestellte Videos, und man sieht, was
 * gerade gerechnet wird.
 */
function VideoMount({ video, controls = false }: { video: HTMLVideoElement; controls?: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = box.current
    if (!el) return
    video.className = 'block h-auto w-full rounded-xl'
    video.controls = controls
    if (controls) {
      video.playbackRate = 1
      video.currentTime = 0
    }
    el.appendChild(video)
    return () => {
      if (video.parentElement === el) el.removeChild(video)
    }
  }, [video, controls])
  return <div ref={box} data-testid={controls ? 'bar-path-playback' : 'bar-path-video'} />
}

function FilePick({ label, icon, capture, onFile, testId }: { label: string; icon: React.ReactNode; capture?: boolean; onFile: (f: File | undefined) => void; testId: string }) {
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

/** Standbild auf einem Canvas; ein Tipp setzt die Scheibe (Pixel des Analysebildes). */
function TapFrame({ still, width, height, tap, onTap, children }: { still: ImageData; width: number; height: number; tap: { x: number; y: number } | null; onTap?: (p: { x: number; y: number }) => void; children?: React.ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (ctx) ctx.putImageData(still, 0, 0)
  }, [still])
  const onPointer = (e: PointerEvent<HTMLDivElement>) => {
    if (!onTap) return
    const box = e.currentTarget.getBoundingClientRect()
    onTap({ x: ((e.clientX - box.left) / box.width) * width, y: ((e.clientY - box.top) / box.height) * height })
  }
  const r = Math.min(width, height) / 30
  return (
    <div className={onTap ? 'relative cursor-crosshair touch-manipulation' : 'relative'} onPointerUp={onPointer} data-testid="bar-path-frame">
      <canvas ref={canvas} width={width} height={height} className="block h-auto w-full" />
      <svg viewBox={`0 0 ${width} ${height}`} className="pointer-events-none absolute inset-0 size-full" aria-hidden>
        {tap && <circle cx={tap.x} cy={tap.y} r={r} fill="none" stroke="var(--accent)" strokeWidth={Math.max(1.5, r / 4)} />}
        {children}
      </svg>
    </div>
  )
}

function Result({ run, video, showAbsolute, num, onAgain, onSave }: { run: BarPathRun; video: HTMLVideoElement; showAbsolute: boolean; num: (v: number, d: number) => string; onAgain: () => void; onSave: (run: BarPathRun) => void }) {
  const { t } = useTranslation()
  const [saved, setSaved] = useState(false)
  const playback = useRef<HTMLDetailsElement>(null)
  const { result } = run
  const hints: (BarPathHint | 'tapMissed')[] = [...(run.tapMissed ? (['tapMissed'] as const) : []), ...result.hints]
  const points = result.path.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const stroke = Math.max(1.5, Math.min(run.width, run.height) / 160)
  const bottoms = result.reps.map((r) => {
    const p = result.path.reduce((m, q) => (Math.abs(q.t - r.startS) < Math.abs(m.t - r.startS) ? q : m), result.path[0])
    return { n: r.index, x: p.x, y: p.y }
  })
  const loss = result.velocityLoss
  const seek = (time: number) => {
    const detail = playback.current
    if (!detail) return
    detail.open = true
    video.pause()
    video.playbackRate = 1
    video.currentTime = time
    detail.querySelector('summary')?.focus()
  }
  return (
    <div className="space-y-4" data-testid="bar-path-result">
      <Panel className="scope-dark kydon-stage overflow-hidden">
        <PanelHeader title={t('barPath.result.path')} />
        <TapFrame still={run.still} width={run.width} height={run.height} tap={null}>
          {points && <polyline points={points} fill="none" stroke="var(--accent)" strokeWidth={stroke} strokeLinejoin="round" strokeLinecap="round" data-testid="bar-path-line" />}
          {bottoms.map((b) => (
            <circle key={b.n} cx={b.x} cy={b.y} r={stroke * 2} fill="var(--accent)" />
          ))}
        </TapFrame>
        <details ref={playback} className="border-t border-line" id="bar-path-local-video">
          <summary className="min-h-11 cursor-pointer px-4 py-3 text-[14px] font-medium">{t('motionAtmosphere.localVideo')}</summary>
          <VideoMount video={video} controls />
        </details>
      </Panel>

      <div className="mineral-surface kydon-data grid grid-cols-2 gap-3 p-3">
        <Stat value={result.reps.length} label={t('barPath.result.reps')} testId="bar-path-reps" />
        <Stat value={loss && !loss.withinNoise ? `−${num(loss.percent, 0)} %` : '–'} label={t('barPath.result.lossLabel')} testId="bar-path-loss" />
      </div>

      {result.reps.length > 0 && (
        <Panel className="mineral-surface kydon-data" data-testid="bar-path-tempo">
          <PanelHeader title={t('barPath.result.tempo')} subtitle={t('barPath.result.estimate')} />
          <ul className="space-y-2 px-4 pb-4">
            {result.reps.map((r) => (
              <li key={r.index} className="flex items-center gap-3 text-[13px]">
                <button type="button" className="min-h-11 shrink-0 text-left text-accent-text underline underline-offset-2" aria-controls="bar-path-local-video" aria-label={t('motionAtmosphere.seekRep', { n: r.index })} onClick={() => seek(r.startS)} data-testid={`bar-path-seek-${r.index}`}>
                  {t('barPath.result.rep', { n: r.index })}
                </button>
                <span className="h-2 flex-1 overflow-hidden rounded-pill bg-surface-raised"><span className="block h-full rounded-pill bg-accent" style={{ width: `${Math.max(2, Math.min(100, r.relativePct))}%` }} /></span>
                <span className="w-12 shrink-0 text-right tabular-nums">{num(r.relativePct, 0)} %</span>
              </li>
            ))}
          </ul>
          <p className="px-4 pb-4 text-[13px] text-ink-secondary" data-testid="bar-path-loss-text">
            {!loss ? t('barPath.result.lossNone') : loss.withinNoise ? t('barPath.result.lossNoise', { band: num(loss.bandPct, 0) }) : `${t('barPath.result.loss', { percent: num(loss.percent, 0) })} ${t('barPath.result.lossBand', { band: num(loss.bandPct, 0) })}`}
            {' '}{t('barPath.result.noCompare')}
          </p>
        </Panel>
      )}

      {(hints.length > 0 || run.read.dropped > 0) && (
        <ul className="space-y-2" data-testid="bar-path-hints">
          {hints.map((h) => <li key={h} data-hint={h} className="border-l-2 border-warning bg-warning/10 px-3 py-2 text-[13px]">{t(`barPath.hint.${h}`)}</li>)}
          {run.read.dropped > 0 && <li className="border-l-2 border-line px-3 py-2 text-[13px] text-ink-secondary">{t('barPath.hint.dropped', { count: run.read.dropped })}</li>}
        </ul>
      )}

      <Panel data-testid="bar-path-video-quality">
        <PanelHeader title={t('gait.video.title')} subtitle={t(run.read.method === 'seek' ? 'gait.video.timingSeek' : 'gait.video.timingFrame')} />
        <dl className="space-y-2 px-4 pb-4 text-[14px]">
          <div className="flex justify-between gap-3"><dt>{t('motionAtmosphere.processedFrames')}</dt><dd className="readout">{num(run.read.frames, 0)}</dd></div>
          <div className="flex justify-between gap-3"><dt>{t('motionAtmosphere.skippedFrames')}</dt><dd className="readout">{run.read.method === 'seek' ? '—' : num(run.read.dropped, 0)}</dd></div>
        </dl>
        <p className="px-4 pb-4 text-[13px] text-ink-secondary">{t('motionAtmosphere.timeline')}</p>
      </Panel>

      {showAbsolute && result.reps.length > 0 && (
        <Panel data-testid="bar-path-absolute">
          <PanelHeader title={t('barPath.abs.title')} subtitle={BAR_PATH_VALIDATION.review.state === 'reviewed' ? undefined : t('barPath.abs.unreviewed')} note={t('barPath.abs.note')} />
          <div className="overflow-x-auto px-4 pb-4">
            <table className="w-full text-[13px] tabular-nums">
              <thead>
                <tr className="text-left text-ink-secondary">
                  <th className="py-1 pr-2 font-normal">{t('barPath.abs.rep')}</th>
                  <th className="py-1 pr-2 font-normal">{t('barPath.abs.mean')}</th>
                  <th className="py-1 pr-2 font-normal">{t('barPath.abs.peak')}</th>
                  <th className="py-1 pr-2 font-normal">{t('barPath.abs.travel')}</th>
                  <th className="py-1 font-normal">{t('barPath.abs.lateral')}</th>
                </tr>
              </thead>
              <tbody>
                {result.reps.map((r) => (
                  <tr key={r.index} className="border-t border-line" data-testid={`bar-path-abs-${r.index}`}>
                    <td className="py-1.5 pr-2">{r.index}</td>
                    <td className="py-1.5 pr-2">{num(r.meanVelocity, 2)} <span className="text-ink-muted">±{num(r.meanVelocity * r.errRel95, 2)}</span></td>
                    <td className="py-1.5 pr-2">{num(r.peakVelocity, 2)}</td>
                    <td className="py-1.5 pr-2">{num(r.travelM * 100, 0)}</td>
                    <td className="py-1.5">{num(r.lateralSpanCm, 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-[12px] text-ink-muted">{t('barPath.abs.meta', { fps: num(result.fps, 0), px: num(result.platePx, 0), scale: num(100 * result.scaleRelErr, 1) })}</p>
          </div>
        </Panel>
      )}

      {result.reps.length > 0 && (
        <MotionSaveButton
          saved={saved}
          testId="bar-path-save"
          onSave={() => {
            onSave(run)
            setSaved(true)
          }}
        />
      )}
      <p className="text-[12px] text-ink-muted">{t('barPath.privacy')}</p>
      <Button variant="outline" size="lg" onClick={onAgain} data-testid="bar-path-again">{t('barPath.again')}</Button>
    </div>
  )
}
