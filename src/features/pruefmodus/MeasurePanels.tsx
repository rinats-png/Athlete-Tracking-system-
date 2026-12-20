import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Loader2, X } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { NumberField } from '@/components/ui/NumberField'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { runCameraBenchmark, runStillCheck, type BenchProgress, type BenchRun } from '@/lib/camera/benchmark'
import { effectiveConfig, loadCameraSettings, saveCameraSettings, RESOLUTION, type CameraSettings, type Facing } from '@/lib/camera/settings'
import type { BenchResult } from '@/lib/camera/adaptive'
import { SMOOTHING_HINT } from '@/lib/camera/noise'
import { readTrackInfo, type DeviceInfo } from '@/lib/camera/device'
import { runDevice, type LightCondition, type StillRun } from '@/lib/camera/deviceCheck'
import { formatNumber } from '@/lib/format'
import type { AppLocale } from '@/i18n/locales'
import { MetricLine } from './DeviceCheckParts'

/**
 * Messungen des Prüfmodus neben den Durchgängen:
 * - Kameraleistung (R12.5): Erkennung in mehreren Einstellungen messen
 *   (lib/camera/benchmark), Vorschlag übernehmen (lib/camera/settings).
 * - Ruhemessung (R12.17 für das Skelettmodul R12.4): 10 s still stehen;
 *   Rauschen je Punkt und ob die Erkennung im Videomodus glättet
 *   (lib/camera/noise).
 * Beide öffnen die Kamera im Vollbild, wie der Zähler.
 */

type Phase<T> = { kind: 'idle' } | { kind: 'running'; progress: string | null } | { kind: 'done'; value: T } | { kind: 'failed'; message: string }

const resLabel = (r: { model: string; delegate: string; resolution: 480 | 720 }) => `${r.model} · ${r.delegate} · ${RESOLUTION[r.resolution].width} × ${RESOLUTION[r.resolution].height}`

export function CameraBenchmarkPanel({ locale, onMeasured }: { locale: AppLocale; /** R12.19d: Messwerte an den geführten Ablauf (Schritt 13). */ onMeasured?: (run: BenchRun) => void }) {
  const { t } = useTranslation()
  const [settings, setSettings] = useState<CameraSettings>(() => loadCameraSettings())
  const [phase, setPhase] = useState<Phase<BenchRun>>({ kind: 'idle' })
  const date = settings.tuning ? new Date(settings.tuning.measuredAt).toLocaleDateString(locale) : ''
  const progressText = (p: BenchProgress) => t('deviceCheck.bench.progress', { i: p.index + 1, n: p.total, label: resLabel(p.candidate) })

  return (
    <Panel data-testid="devicecheck-bench">
      <PanelHeader title={t('deviceCheck.bench.title')} subtitle={t('deviceCheck.bench.intro')} />
      <div className="px-4 pb-4">
        <p className="text-[14px] text-ink-secondary" data-testid="devicecheck-bench-current">
          {settings.tuning ? t('deviceCheck.bench.current', { label: resLabel(settings.tuning), date }) : t('deviceCheck.bench.default')}
        </p>
        {phase.kind === 'done' && (
          <div className="mt-3" data-testid="devicecheck-bench-result">
            <p className="text-[15px] font-semibold">{t('deviceCheck.bench.choice', { label: resLabel(phase.value.choice) })}</p>
            <p className="mt-1 text-[13px] text-ink-secondary">{phase.value.choice.reasons.map((r) => t(`deviceCheck.bench.reason.${r}`)).join(' ')}</p>
            <div className="mt-2 divide-y divide-line">
              {phase.value.results.map((r, i) => (
                <MetricLine key={`${r.id}-${i}`} label={resLabel(r)} value={<BenchValue r={r} locale={locale} />} testId={`devicecheck-bench-${r.id}`} />
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                variant="primary"
                data-testid="devicecheck-bench-apply"
                onClick={() => {
                  const c = phase.value.choice
                  setSettings(saveCameraSettings({ tuning: { model: c.model, delegate: c.delegate, resolution: c.resolution, reasons: c.reasons, measuredAt: new Date().toISOString(), agent: navigator.userAgent, results: phase.value.results } }))
                  setPhase({ kind: 'idle' })
                }}
              >
                {t('deviceCheck.bench.apply')}
              </Button>
              <Button data-testid="devicecheck-bench-discard" onClick={() => setPhase({ kind: 'idle' })}>{t('deviceCheck.bench.discard')}</Button>
            </div>
          </div>
        )}
        {phase.kind === 'failed' && <p className="mt-2 text-[13px] text-[var(--warning)]" data-testid="devicecheck-bench-failed">{t('deviceCheck.measure.failed', { message: phase.message })}</p>}
        {phase.kind !== 'done' && (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="primary" data-testid="devicecheck-bench-run" disabled={phase.kind === 'running'} onClick={() => setPhase({ kind: 'running', progress: null })}>{t('deviceCheck.bench.run')}</Button>
            {settings.tuning && <Button data-testid="devicecheck-bench-reset" onClick={() => setSettings(saveCameraSettings({ tuning: null }))}>{t('deviceCheck.bench.reset')}</Button>}
          </div>
        )}
      </div>
      {phase.kind === 'running' && (
        <MeasureOverlay
          testId="devicecheck-bench-running"
          title={t('deviceCheck.bench.title')}
          instruction={t('deviceCheck.bench.instruction')}
          progress={phase.progress}
          facing={settings.facing}
          onCancel={() => setPhase({ kind: 'idle' })}
          onFail={(message) => setPhase({ kind: 'failed', message })}
          measure={async (video, track, cancelled) => {
            const run = await runCameraBenchmark(video, track, { onProgress: (p) => !cancelled() && setPhase({ kind: 'running', progress: progressText(p) }), cancelled })
            if (!cancelled()) {
              setPhase({ kind: 'done', value: run })
              onMeasured?.(run)
            }
          }}
        />
      )}
    </Panel>
  )
}

function BenchValue({ r, locale }: { r: BenchResult; locale: AppLocale }) {
  const { t } = useTranslation()
  if (r.error) return <span className="text-ink-secondary">{t('deviceCheck.bench.unavailable')}</span>
  const n = (v: number | null | undefined, d = 0) => (v == null ? '–' : formatNumber(v, locale, d))
  return <span className="tabular-nums">{t('deviceCheck.bench.value', { median: n(r.procMs?.median, 1), p95: n(r.procMs?.p95, 1), fps: n(r.inferenceFps, 0), jitter: r.jitter == null ? '–' : n(r.jitter * 1000, 1) })}</span>
}

const newId = () => `still-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

export function StillCheckPanel({ locale, device, stills, onAdd }: { locale: AppLocale; device: DeviceInfo | null; stills: StillRun[]; onAdd: (run: StillRun) => void }) {
  const { t } = useTranslation()
  const [phase, setPhase] = useState<Phase<StillRun>>({ kind: 'idle' })
  const [light, setLight] = useState<LightCondition>('normal')
  const [distance, setDistance] = useState<number | null>(null)
  const n = (v: number | null | undefined, d = 1) => (v == null ? '–' : formatNumber(v, locale, d))
  const last = stills.at(-1) ?? null
  const ratio = last?.summary.smoothingRatio ?? null

  return (
    <Panel data-testid="devicecheck-still">
      <PanelHeader title={t('deviceCheck.still.title')} subtitle={t('deviceCheck.still.intro')} />
      <div className="px-4 pb-4">
        <p className="label-tag">{t('deviceCheck.run.light')}</p>
        <SegmentedControl className="mt-1.5" label={t('deviceCheck.run.light')} value={light} onChange={setLight} options={(['normal', 'dim', 'backlight'] as const).map((v) => ({ value: v, label: t(`deviceCheck.light.${v}`) }))} />
        <NumberField className="mt-3" label={t('deviceCheck.run.distance')} unit="m" value={distance} onChange={setDistance} min={0.5} max={15} step={0.5} />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="primary" data-testid="devicecheck-still-run" disabled={phase.kind === 'running'} onClick={() => setPhase({ kind: 'running', progress: null })}>{t('deviceCheck.still.run')}</Button>
        </div>
        {phase.kind === 'failed' && <p className="mt-2 text-[13px] text-[var(--warning)]" data-testid="devicecheck-still-failed">{t('deviceCheck.measure.failed', { message: phase.message })}</p>}
        {last && (
          <div className="mt-3 divide-y divide-line" data-testid="devicecheck-still-result">
            <MetricLine label={t('deviceCheck.still.count')} value={String(stills.length)} />
            <MetricLine label={t('deviceCheck.metric.frames')} value={`${last.summary.frames} · ${n(last.summary.durationS)} s`} />
            <MetricLine label={t('deviceCheck.metric.pose')} value={last.summary.poseShare == null ? '–' : `${n(last.summary.poseShare * 100, 0)} %`} />
            <MetricLine label={t('deviceCheck.still.noiseVideo')} value={last.summary.videoNoise == null ? '–' : t('deviceCheck.still.noiseValue', { v: n(last.summary.videoNoise * 1000, 2) })} testId="devicecheck-still-noise" />
            <MetricLine label={t('deviceCheck.still.noiseImage')} value={last.summary.imageNoise == null ? '–' : t('deviceCheck.still.noiseValue', { v: n(last.summary.imageNoise * 1000, 2) })} />
            <MetricLine
              label={t('deviceCheck.still.smoothing')}
              value={ratio == null ? t('deviceCheck.still.smoothingUnknown') : `${n(ratio, 2)} · ${t(ratio < SMOOTHING_HINT ? 'deviceCheck.still.smoothingYes' : 'deviceCheck.still.smoothingNo')}`}
              testId="devicecheck-still-smoothing"
            />
          </div>
        )}
      </div>
      {phase.kind === 'running' && (
        <MeasureOverlay
          testId="devicecheck-still-running"
          title={t('deviceCheck.still.title')}
          instruction={t('deviceCheck.still.instruction')}
          progress={phase.progress}
          facing={loadCameraSettings().facing}
          onCancel={() => setPhase({ kind: 'idle' })}
          onFail={(message) => setPhase({ kind: 'failed', message })}
          measure={async (video, track, cancelled) => {
            const startedAt = new Date().toISOString()
            const cfg = effectiveConfig(loadCameraSettings())
            const res = await runStillCheck(video, { model: cfg.model, delegate: cfg.delegate }, { cancelled, onProgress: (share) => !cancelled() && setPhase({ kind: 'running', progress: t('deviceCheck.still.progress', { p: formatNumber(share * 100, locale, 0) }) }) })
            if (cancelled()) return
            const run: StillRun = {
              id: newId(),
              startedAt,
              origin: 'real',
              appVersion: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '',
              protocol: { light, distanceM: distance, note: '' },
              device: runDevice(device),
              camera: track ? readTrackInfo(track) : null,
              video: res.video,
              image: res.image,
              summary: res.summary,
              raw: res.raw,
            }
            onAdd(run)
            setPhase({ kind: 'idle' })
          }}
        />
      )}
    </Panel>
  )
}

/** Vollbild mit Kamera während einer Messung (gleiche Fläche wie der Zähler). */
function MeasureOverlay({ testId, title, instruction, progress, facing, measure, onFail, onCancel }: {
  testId: string
  title: string
  instruction: ReactNode
  progress: string | null
  facing: Facing
  measure: (video: HTMLVideoElement, track: MediaStreamTrack | null, cancelled: () => boolean) => Promise<void>
  onFail: (message: string) => void
  onCancel: () => void
}) {
  const { t } = useTranslation()
  const video = useRef<HTMLVideoElement>(null)
  const cbs = useRef({ measure, onFail })
  cbs.current = { measure, onFail }
  const [mirror, setMirror] = useState(facing === 'user')
  useEffect(() => {
    let stream: MediaStream | null = null
    let cancelled = false
    ;(async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false })
        if (cancelled || !video.current) return
        const track = stream.getVideoTracks()[0] ?? null
        const reported = track?.getSettings?.().facingMode
        setMirror(reported ? reported === 'user' : facing === 'user')
        video.current.srcObject = stream
        await video.current.play().catch(() => {})
        await cbs.current.measure(video.current, track, () => cancelled)
      } catch (e) {
        if (!cancelled) cbs.current.onFail(e instanceof Error ? `${e.name}: ${e.message}` : String(e))
      } finally {
        stream?.getTracks().forEach((tr) => tr.stop())
      }
    })()
    return () => {
      cancelled = true
      stream?.getTracks().forEach((tr) => tr.stop())
    }
  }, [facing])
  return (
    <div role="dialog" aria-modal="true" aria-label={title} data-testid={testId} className="scope-dark fixed inset-0 z-[60] flex flex-col text-ink">
      <video ref={video} playsInline muted className={`absolute inset-0 size-full object-cover brightness-[.65] ${mirror ? '-scale-x-100' : ''}`} />
      <div className="relative flex items-center justify-between gap-2 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <button type="button" onClick={onCancel} aria-label={t('deviceCheck.measure.cancel')} data-testid={`${testId}-cancel`} className="grid size-11 place-items-center rounded-full border border-glass-border bg-[var(--k-cover)] text-ink"><X size={20} aria-hidden /></button>
      </div>
      <div className="relative mt-auto px-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="rounded-[var(--radius-card)] border border-glass-border bg-[var(--k-cover)] px-4 py-4 shadow-[inset_0_1px_0_var(--glass-edge)]">
          <p className="text-[18px] font-semibold">{instruction}</p>
          <p className="mt-2 flex items-center gap-2 text-[14px] text-ink-secondary" data-testid={`${testId}-progress`} aria-live="polite">
            <Loader2 size={16} className="animate-spin" aria-hidden />
            {progress ?? t('deviceCheck.measure.starting')}
          </p>
        </div>
      </div>
    </div>
  )
}
