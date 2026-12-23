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
import {
  BAR_PATH_ANALYSIS_VERSION,
  barLossLine,
  barPathEntry,
  barPathRelease,
  compareLoads,
  loadSetFrom,
  MAX_REP_GAP_S,
  type BarPathHint,
  type BarPathRelease,
  type LoadSet,
  type PlateFit,
} from '@/domain/barPath'
import { withBarPathDetail } from '@/domain/motionRecord'
import { cameraRecordFrom } from '@/domain/barPathBench'
import { BAR_PATH_VALIDATION } from '@/data/barPathValidation'
import { openVideoFile, type VideoHandle } from '@/lib/videoFrames'
import { downloadFile } from '@/lib/export/csv'
import { useAppData } from '@/lib/store/AppDataProvider'
import { newId } from '@/lib/store/localStore'
import { firstFrame, plateCandidates, runBarPath, runSize, type BarPathRun } from './barPathRun'
import { MotionEntryList, MotionSaveButton } from './MotionEntryList'
import { ScrollRegion } from '@/components/ui/ScrollRegion'

/**
 * Hantelweg aus einem Video (E3, docs/hantelweg-app.md).
 *
 * Aufnehmen oder wählen → optional die Scheibe antippen → Bild für Bild
 * auswerten → Bahn über dem Standbild, Wiederholungen, relatives Tempo.
 * Absolute Werte (m/s, cm), Phasen, Beobachtungen, Lastvergleich und
 * Prüfstand-Datei nach Validierungsstufe (`barPathRelease`): heute nur im
 * Vorschaubau und als «ungeprüft · nicht validiert · Stufe n». Eine
 * Lastempfehlung gibt es nie (keine Stufe ≥ 5, keine geprüfte Regel).
 * Wiederholungen ohne ausreichende Messung erscheinen als «nicht bestimmbar»
 * mit Grund, nie mit einer überbrückten Zahl (R11 O1).
 *
 * Kein Video verlässt das Gerät. Auf Wunsch wird die Zusammenfassung
 * gespeichert (ab Schema 48, `barPathEntry`): Wiederholungen, relatives Tempo,
 * Tempoverlust mit Band, m/s nur wenn gezeigt — fest «nicht validiert», mit
 * der Fassung der Auswertung; nie Bahn oder Bild. Die Liste zeigt Werte mit
 * Datum, ohne Vergleich zwischen Tagen (Regel 7): dafür fehlt der Messfehler.
 */

const plateCmOf = (m: number | null) => (m != null ? Math.round(m * 1000) / 10 : null)

type Phase =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; handle: VideoHandle; still: ImageData; width: number; height: number; candidates: PlateFit[] }
  | { kind: 'running'; handle: VideoHandle; still: ImageData; width: number; height: number; progress: number }
  | { kind: 'done'; handle: VideoHandle; run: BarPathRun }
  | { kind: 'error' }

export function BarPathScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const mode = planMode(import.meta.env?.VITE_TRAINING_PLAN)
  const release = barPathRelease(BAR_PATH_VALIDATION, mode)
  const showAbsolute = release.absolute !== 'hidden'
  const [params] = useSearchParams()
  const exerciseId = params.get('ex')
  const { exercises } = useLibrary()
  const exerciseName = exerciseId ? exercises?.find((e) => e.id === exerciseId)?.name ?? null : null
  const nameOf = (id: string) => exercises?.find((e) => e.id === id)?.name ?? null
  const { motionEntries, saveMotionEntry, deleteMotionEntry } = useAppData()

  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })
  const [tap, setTap] = useState<{ x: number; y: number } | null>(null)
  const [plateCm, setPlateCm] = useState('45')
  // Lastvergleich: nur im Speicher dieser Sitzung, nie gespeichert.
  const [loadSets, setLoadSets] = useState<LoadSet[]>([])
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
    const handle = handleRef.current
    handle?.close()
    // React hält die letzte Zustandsänderung eines verlassenen Bildschirms in seiner
    // internen Warteliste, bis eine andere sie überschreibt. Ohne diese Zeile bliebe
    // darüber auch das Video im Speicher.
    // `close` wird mitgetauscht: auch dessen Rumpf hält das Video fest.
    if (handle) Object.assign(handle, { video: undefined, close: () => {} })
  }, [])

  const plateM = useMemo(() => {
    const v = Number(plateCm.replace(',', '.'))
    return Number.isFinite(v) && v >= 20 && v <= 60 ? v / 100 : null
  }, [plateCm])

  const reset = () => {
    generation.current++
    abort.current?.abort()
    handleRef.current?.close()
    handleRef.current = null
    setTap(null)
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
      const still = await firstFrame(handle)
      if (mine !== generation.current) return
      const { width, height } = runSize(handle)
      setPhase({ kind: 'ready', handle, still, width, height, candidates: plateCandidates(still, width, height) })
    } catch {
      if (mine !== generation.current) return
      handleRef.current?.close()
      handleRef.current = null
      setPhase({ kind: 'error' })
    }
  }

  const analyze = async () => {
    if (phase.kind !== 'ready' || plateM == null) return
    const { handle, still, width, height, candidates } = phase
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
      if (!run) setPhase({ kind: 'ready', handle, still, width, height, candidates })
      else setPhase({ kind: 'done', handle, run })
    } catch {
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
          <Panel data-testid="bar-path-setup">
            <PanelHeader title={t('barPath.setup.title')} />
            <ul className="space-y-2 px-4 pb-4 text-[14px]">
              {(['side', 'axis', 'plate', 'fps'] as const).map((k, i) => (
                <li key={k} className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent-quiet text-[12px] text-accent-text">{i + 1}</span><span>{t(`barPath.setup.${k}`)}</span></li>
              ))}
            </ul>
          </Panel>
          <div className="grid grid-cols-2 gap-3">
            <FilePick testId="bar-path-record" capture icon={<Camera size={18} aria-hidden />} label={t('barPath.record')} onFile={onFile} />
            <FilePick testId="bar-path-choose" icon={<Film size={18} aria-hidden />} label={t('barPath.choose')} onFile={onFile} />
          </div>
          {phase.kind === 'loading' && <p className="text-[14px] text-ink-secondary" aria-live="polite">{t('barPath.loading')}</p>}
          {phase.kind === 'error' && <p className="text-[14px] text-warning" role="alert" data-testid="bar-path-error">{t('barPath.unreadable')}</p>}
          <p className="text-[12px] text-ink-muted" data-testid="bar-path-privacy">{t('barPath.privacy')}</p>
        </div>
      )}

      {(phase.kind === 'ready' || phase.kind === 'running') && (
        <div className="space-y-4">
          <Panel className="overflow-hidden">
            <PanelHeader title={t('barPath.tapTitle')} note={t('barPath.tapHint')} />
            {phase.kind === 'ready' ? (
              <TapFrame still={phase.still} width={phase.width} height={phase.height} tap={tap} onTap={setTap}>
                {phase.candidates.map((c, i) => (
                  <circle key={i} cx={c.cx} cy={c.cy} r={c.major} fill="none" stroke="var(--ink-muted)" strokeWidth={Math.max(1, c.major / 20)} strokeDasharray={`${c.major / 4} ${c.major / 6}`} data-testid="bar-path-candidate" />
                ))}
              </TapFrame>
            ) : (
              <VideoMount video={phase.handle.video} />
            )}
            <div className="flex min-h-11 items-center justify-between gap-3 px-4 py-2 text-[13px] text-ink-secondary">
              <span>{tap ? t('barPath.tapSet') : phase.kind === 'ready' && phase.candidates.length > 0 ? t('barPath.tapCandidates') : t('barPath.tapHint')}</span>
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
                className="block min-h-11 w-28 rounded-md border border-line bg-surface px-3 text-[16px]"
              />
              <span className="text-ink-secondary">cm</span>
            </span>
            <span className="mt-1 block text-[12px] text-ink-muted">{t('barPath.plateNote')} {t('barPath.plateSource')}</span>
          </label>
          {phase.kind === 'ready' ? (
            <div className="flex flex-wrap gap-3">
              <Button variant="primary" size="lg" onClick={analyze} disabled={plateM == null} data-testid="bar-path-analyze">{t('barPath.analyze')}</Button>
              <Button variant="ghost" size="lg" onClick={reset}>{t('barPath.again')}</Button>
            </div>
          ) : (
            <div className="space-y-2" aria-live="polite">
              <div className="h-2 overflow-hidden rounded-pill bg-surface-raised" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={phase.progress}>
                <div className="h-full bg-accent transition-[width]" style={{ width: `${phase.progress}%` }} />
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
          release={release}
          num={num}
          onAgain={reset}
          onSave={(run, loadKg) =>
            saveMotionEntry(
              // Ab Schema 49: je Wiederholung Phasen, Minimum, seitliche Abweichung mit Grund; Last und Stufe (R12.9).
              withBarPathDetail(barPathEntry(run.result, { id: newId(), now: new Date().toISOString(), exerciseId, plateCm: plateCmOf(plateM), withAbsolute: showAbsolute }), run.result, { loadKg, stage: release.stage, withAbsolute: showAbsolute }),
            )
          }
          loadSets={loadSets}
          onAddLoad={(set) => setLoadSets((l) => [...l, set])}
          onClearLoads={() => setLoadSets([])}
          onExport={(run) => {
            const record = cameraRecordFrom(run.result, { herkunft: 'real', analysisVersion: BAR_PATH_ANALYSIS_VERSION, plateCm: plateCmOf(plateM) })
            downloadFile(`kydon-hantel-kamera-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`, JSON.stringify(record), 'application/json')
          }}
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
function VideoMount({ video }: { video: HTMLVideoElement }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = box.current
    if (!el) return
    video.className = 'block h-auto w-full rounded-xl'
    el.appendChild(video)
    return () => {
      if (video.parentElement === el) el.removeChild(video)
    }
  }, [video])
  return <div ref={box} data-testid="bar-path-video" />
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

function Result({
  run,
  release,
  num,
  onAgain,
  onSave,
  loadSets,
  onAddLoad,
  onClearLoads,
  onExport,
}: {
  run: BarPathRun
  release: BarPathRelease
  num: (v: number, d: number) => string
  onAgain: () => void
  onSave: (run: BarPathRun, loadKg: number | null) => void
  loadSets: LoadSet[]
  onAddLoad: (set: LoadSet) => void
  onClearLoads: () => void
  onExport: (run: BarPathRun) => void
}) {
  const { t } = useTranslation()
  const [saved, setSaved] = useState(false)
  const [loadKg, setLoadKg] = useState('')
  const [loadAdded, setLoadAdded] = useState(false)
  const { result } = run
  const showAbsolute = release.absolute !== 'hidden'
  const hints: (BarPathHint | 'tapMissed')[] = [...(run.tapMissed ? (['tapMissed'] as const) : []), ...result.hints]
  const stroke = Math.max(1.5, Math.min(run.width, run.height) / 160)
  // Nur Gemessenes zeichnen: die Bahn ist an langen Lücken geteilt.
  const lines = result.segments.map((seg) => seg.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '))
  const bottoms = result.path.length
    ? result.reps.map((r) => {
        const p = result.path.reduce((m, q) => (Math.abs(q.t - r.startS) < Math.abs(m.t - r.startS) ? q : m), result.path[0])
        return { n: r.index, x: p.x, y: p.y }
      })
    : []
  const loss = result.velocityLoss
  const ll = barLossLine(loss, result.velocityLossOmit)
  const lossText =
    ll.key === 'fastest'
      ? t('barPath.result.lossFastest')
      : ll.key === 'noise'
        ? t('barPath.result.lossNoise', { band: num(ll.band, 0) })
        : ll.key === 'loss'
          ? `${t('barPath.result.loss', { percent: num(ll.percent, 0) })} ${t('barPath.result.lossBand', { band: num(ll.band, 0) })}`
          : ll.key === 'lastUnmeasured'
            ? t('barPath.result.lossLastUnmeasured')
            : ll.key === 'fewReps'
              ? t('barPath.result.lossFewReps')
              : t('barPath.result.lossNone')
  const anyApprox = result.reps.some((r) => r.vsFastest?.withinNoise)
  const kg = Number(loadKg.replace(',', '.'))
  const loadSet = loadSetFrom(result, kg)
  const loads = compareLoads(loadSets)
  const absSubtitle = release.absolute === 'preview' ? `${t('barPath.abs.unreviewed')} · ${t('barPath.abs.stage', { stage: release.stage })}` : undefined
  return (
    <div className="space-y-4" data-testid="bar-path-result">
      <Panel className="overflow-hidden">
        <PanelHeader title={t('barPath.result.path')} />
        <TapFrame still={run.still} width={run.width} height={run.height} tap={null}>
          {lines.length > 0 && (
            <g data-testid="bar-path-line">
              {lines.map((pts, i) => (
                <polyline key={i} points={pts} fill="none" stroke="var(--accent)" strokeWidth={stroke} strokeLinejoin="round" strokeLinecap="round" />
              ))}
            </g>
          )}
          {bottoms.map((b) => (
            <circle key={b.n} cx={b.x} cy={b.y} r={stroke * 2} fill="var(--accent)" />
          ))}
        </TapFrame>
      </Panel>

      <div className="grid grid-cols-2 gap-3">
        <Stat value={result.reps.length} label={t('barPath.result.reps')} testId="bar-path-reps" />
        <Stat value={loss && !loss.withinNoise ? `−${num(loss.percent, 0)} %` : '–'} label={t('barPath.result.lossLabel')} testId="bar-path-loss" />
      </div>

      {result.reps.length > 0 && (
        <Panel data-testid="bar-path-tempo">
          <PanelHeader title={t('barPath.result.tempo')} subtitle={t('barPath.result.estimate')} />
          <ul className="space-y-2 px-4 pb-4">
            {result.reps.map((r) => (
              <li key={r.index} className="flex items-center gap-3 text-[13px]" data-testid={`bar-path-rep-${r.index}`}>
                <span className="w-14 shrink-0 text-ink-secondary">{t('barPath.result.rep', { n: r.index })}</span>
                {r.velocityOk === false ? (
                  <span className="flex-1 text-ink-secondary" data-omit={r.omit ?? undefined}>
                    {t('barPath.result.notDeterminable')} · {t(`barPath.result.omit.${r.omit ?? 'coverage'}`)}
                  </span>
                ) : (
                  <>
                    <span className="h-2 flex-1 overflow-hidden rounded-pill bg-surface-raised"><span className="block h-full rounded-pill bg-accent" style={{ width: `${Math.max(2, Math.min(100, r.relativePct))}%` }} /></span>
                    <span className="w-14 shrink-0 text-right tabular-nums">{r.vsFastest?.withinNoise ? '≈ ' : ''}{num(r.relativePct, 0)} %</span>
                  </>
                )}
              </li>
            ))}
          </ul>
          {anyApprox && <p className="px-4 pb-2 text-[12px] text-ink-muted">{t('barPath.result.approx')}</p>}
          <p className="px-4 pb-4 text-[13px] text-ink-secondary" data-testid="bar-path-loss-text">
            {lossText} {t('barPath.result.noCompare')}
          </p>
        </Panel>
      )}

      {hints.length > 0 && (
        <ul className="space-y-2" data-testid="bar-path-hints">
          {hints.map((h) => <li key={h} data-hint={h} className="rounded-[14px] bg-[var(--k-tone-note)] text-[var(--k-tone-note-ink)] px-3 py-2 text-[13px]">{t(`barPath.hint.${h}`, { gap: num(MAX_REP_GAP_S, 1) })}</li>)}
          {run.dropped > 0 && <li className="rounded-[14px] bg-surface-sunken px-3 py-2 text-[13px] text-ink-secondary">{t('barPath.hint.dropped', { count: run.dropped })}</li>}
        </ul>
      )}

      {showAbsolute && result.reps.length > 0 && (
        <Panel data-testid="bar-path-absolute">
          <PanelHeader title={t('barPath.abs.title')} subtitle={absSubtitle} note={t('barPath.abs.note')} />
          <ScrollRegion label={t('barPath.abs.title')} className="px-4 pb-4">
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
                    {r.velocityOk === false ? (
                      <td className="py-1.5 text-ink-secondary" colSpan={4}>{t('barPath.result.notDeterminable')}</td>
                    ) : (
                      <>
                        <td className="py-1.5 pr-2">{num(r.meanVelocity, 2)} <span className="text-ink-muted">±{num(r.meanVelocity * r.errRel95, 2)}</span></td>
                        <td className="py-1.5 pr-2">{num(r.peakVelocity, 2)}</td>
                        <td className="py-1.5 pr-2">{num(r.travelM * 100, 0)}</td>
                        <td className="py-1.5">{num(r.lateralSpanCm, 1)}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-[12px] text-ink-muted">
              {t('barPath.abs.meta', { fps: num(result.fps, 0), px: num(result.platePx, 0), scale: num(100 * result.scaleRelErr, 1) })}
              {result.perspective.corrected && ` · ${t('barPath.abs.perspective', { deg: num(result.perspective.tiltDeg, 0) })}`}
            </p>
            <p className="mt-1 text-[12px] text-ink-muted" data-testid="bar-path-no-advice">{t('barPath.abs.noAdvice')}</p>
          </ScrollRegion>
        </Panel>
      )}

      {showAbsolute && result.reps.length > 0 && (
        <Panel data-testid="bar-path-phases">
          <PanelHeader title={t('barPath.phase.title')} subtitle={absSubtitle} note={t('barPath.phase.note')} />
          <ScrollRegion label={t('barPath.phase.title')} className="px-4 pb-4">
            <table className="w-full text-[13px] tabular-nums">
              <thead>
                <tr className="text-left text-ink-secondary">
                  <th className="py-1 pr-2 font-normal">{t('barPath.abs.rep')}</th>
                  <th className="py-1 pr-2 font-normal">{t('barPath.phase.ecc')}</th>
                  <th className="py-1 pr-2 font-normal">{t('barPath.phase.pause')}</th>
                  <th className="py-1 pr-2 font-normal">{t('barPath.phase.conc')}</th>
                  <th className="py-1 font-normal">{t('barPath.phase.obs')}</th>
                </tr>
              </thead>
              <tbody>
                {result.reps.map((r) => (
                  <tr key={r.index} className="border-t border-line" data-testid={`bar-path-phase-${r.index}`}>
                    <td className="py-1.5 pr-2">{r.index}</td>
                    {r.velocityOk === false ? (
                      <td className="py-1.5 text-ink-secondary" colSpan={4}>{t('barPath.result.notDeterminable')}</td>
                    ) : (
                      <>
                        <td className="py-1.5 pr-2">{r.eccentricS != null ? num(r.eccentricS, 2) : '–'}</td>
                        <td className="py-1.5 pr-2">{r.bottomPauseS != null ? num(r.bottomPauseS, 2) : '–'}</td>
                        <td className="py-1.5 pr-2">{num(r.concentricS, 2)}</td>
                        <td className="py-1.5" data-testid={r.velocityDip ? `bar-path-dip-${r.index}` : undefined}>
                          {r.velocityDip ? t('barPath.phase.dip', { pos: num(100 * r.velocityDip.relPos, 0), drop: num(r.velocityDip.dropPct, 0) }) : '–'}
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollRegion>
        </Panel>
      )}

      {showAbsolute && (
        <Panel data-testid="bar-path-loads">
          <PanelHeader title={t('barPath.load.title')} subtitle={t('barPath.load.subtitle')} note={t('barPath.load.note')} />
          <div className="space-y-3 px-4 pb-4 text-[13px]">
            <div className="flex flex-wrap items-end gap-2">
              <label className="block">
                <span className="label-tag">{t('barPath.load.label')}</span>
                <span className="mt-1.5 flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={loadKg}
                    onChange={(e) => {
                      setLoadKg(e.target.value)
                      setLoadAdded(false)
                    }}
                    data-testid="bar-path-load-kg"
                    className="block min-h-11 w-24 rounded-md border border-line bg-surface px-3 text-[16px]"
                  />
                  <span className="text-ink-secondary">kg</span>
                </span>
              </label>
              <Button
                variant="outline"
                disabled={!loadSet || loadAdded}
                onClick={() => {
                  if (!loadSet) return
                  onAddLoad(loadSet)
                  setLoadAdded(true)
                }}
                data-testid="bar-path-load-add"
              >
                {t('barPath.load.add')}
              </Button>
            </div>
            {loads.steps.length === 0 ? (
              <p className="text-ink-secondary">{t('barPath.load.empty')}</p>
            ) : (
              <ul className="space-y-1" data-testid="bar-path-load-steps">
                {loads.steps.map((st, i) => (
                  <li key={i} className="tabular-nums">
                    {t('barPath.load.row', { from: num(st.fromKg, 1), to: num(st.toKg, 1), delta: `${st.deltaV >= 0 ? '+' : '−'}${num(Math.abs(st.deltaV), 2)}`, band: num(st.band, 2) })}
                    {' · '}
                    <span className={st.withinNoise ? 'text-ink-secondary' : undefined}>{st.withinNoise ? t('barPath.load.within') : t('barPath.load.beyond')}</span>
                  </li>
                ))}
              </ul>
            )}
            {loadSets.length > 0 && (
              <button type="button" onClick={onClearLoads} className="min-h-11 text-accent-text underline underline-offset-2">{t('barPath.load.clear')}</button>
            )}
          </div>
        </Panel>
      )}

      {result.reps.length > 0 && (
        <MotionSaveButton
          saved={saved}
          testId="bar-path-save"
          onSave={() => {
            onSave(run, Number.isFinite(kg) && kg > 0 ? kg : null)
            setSaved(true)
          }}
        />
      )}
      {showAbsolute && result.reps.length > 0 && (
        <div className="space-y-1">
          <Button variant="ghost" onClick={() => onExport(run)} data-testid="bar-path-export">{t('barPath.bench.export')}</Button>
          <p className="text-[12px] text-ink-muted">{t('barPath.bench.note')}</p>
        </div>
      )}
      <p className="text-[12px] text-ink-muted">{t('barPath.privacy')}</p>
      <Button variant="outline" size="lg" onClick={onAgain} data-testid="bar-path-again">{t('barPath.again')}</Button>
    </div>
  )
}
