import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Disclosure } from '@/components/ui/Row'
import { formatNumber } from '@/lib/format'
import type { AppLocale } from '@/i18n/locales'
import type { DeviceInfo } from '@/lib/camera/device'
import type { DeviceCheckRun } from '@/lib/camera/deviceCheck'
import type { BodyPoint } from '@/data/cameraExercises'
import { EnergyLines } from './EnergyParts'
import { baseFeatureId, featureRelease, featureStatus } from '@/domain/biomech'

/**
 * Bausteine des Echtgeräte-Prüfmodus: Gerätedaten und die technischen
 * Messdaten eines Durchgangs. Nur Anzeige; gerechnet wird in
 * `lib/camera/telemetry.ts`, gespeichert in `lib/camera/deviceCheckStore.ts`.
 */

/** Zeile «Bezeichnung — Wert» in einer Messdatenliste. */
export function MetricLine({ label, value, testId }: { label: string; value: ReactNode; testId?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5 text-[14px]" data-testid={testId}>
      <span className="min-w-0 text-ink-secondary">{label}</span>
      <span className="shrink-0 text-right tabular-nums text-ink">{value}</span>
    </div>
  )
}

export function useMetricFormat(locale: AppLocale) {
  const { t } = useTranslation()
  const none = t('deviceCheck.metric.none')
  const num = (v: number | null | undefined, digits = 0) => (v == null || !Number.isFinite(v) ? none : formatNumber(v, locale, digits))
  return {
    none,
    num,
    fps: (v: number | null | undefined) => (v == null ? none : t('deviceCheck.metric.fpsValue', { v: num(v, 1) })),
    ms: (v: number | null | undefined) => (v == null ? none : t('deviceCheck.metric.msValue', { v: num(v, v < 10 ? 1 : 0) })),
    s: (v: number | null | undefined) => (v == null ? none : t('deviceCheck.metric.sValue', { v: num(v, 1) })),
    pct: (v: number | null | undefined) => (v == null ? none : t('deviceCheck.metric.pctValue', { v: num(v * 100, 0) })),
    yesNo: (v: boolean | null | undefined) => (v == null ? none : v ? t('deviceCheck.device.yes') : t('deviceCheck.device.no')),
  }
}

export function DevicePanelBody({ info, locale }: { info: DeviceInfo | null; locale: AppLocale }) {
  const { t } = useTranslation()
  const f = useMetricFormat(locale)
  if (!info) return <p className="py-2 text-[14px] text-ink-secondary">{t('deviceCheck.device.reading')}</p>
  const platform = t(`deviceCheck.platform.${info.platform}`)
  return (
    <div data-testid="devicecheck-device">
      <MetricLine label={t('deviceCheck.device.model')} value={info.model ?? f.none} testId="devicecheck-model" />
      <MetricLine label={t('deviceCheck.device.system')} value={[platform, info.osVersion].filter(Boolean).join(' ')} testId="devicecheck-system" />
      <MetricLine label={t('deviceCheck.device.browser')} value={[t(`deviceCheck.browser.${info.browser}`), info.browserVersion].filter(Boolean).join(' ')} testId="devicecheck-browser" />
      <MetricLine label={t('deviceCheck.device.source')} value={info.source === 'userAgentData' ? t('deviceCheck.device.sourceUaData') : t('deviceCheck.device.sourceUa')} />
      {info.reduced && <p className="py-1 text-[13px] text-[var(--warning)]">{t('deviceCheck.device.reduced')}</p>}
      <MetricLine label={t('deviceCheck.device.cores')} value={f.num(info.cores)} />
      <MetricLine label={t('deviceCheck.device.memory')} value={info.memoryGb == null ? f.none : t('deviceCheck.device.memoryValue', { v: f.num(info.memoryGb, info.memoryGb < 1 ? 2 : 0) })} />
      <MetricLine label={t('deviceCheck.device.gpu')} value={<span className="inline-block max-w-[55vw] break-words">{info.gpu ?? f.none}</span>} />
      <MetricLine label={t('deviceCheck.device.installed')} value={f.yesNo(info.standalone)} />
      <MetricLine label={t('deviceCheck.device.secure')} value={f.yesNo(info.secureContext)} testId="devicecheck-secure" />
      <MetricLine label={t('deviceCheck.device.camera')} value={f.yesNo(info.features.getUserMedia)} />
      <MetricLine label={t('deviceCheck.device.frameCallback')} value={f.yesNo(info.features.videoFrameCallback)} />
      <MetricLine label={t('deviceCheck.device.webgl2')} value={f.yesNo(info.features.webgl2)} />
      <MetricLine label={t('deviceCheck.device.offscreen')} value={f.yesNo(info.features.offscreenCanvas)} />
    </div>
  )
}

const JOINT_ORDER: BodyPoint[] = ['nose', 'shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle']

/** Technische Messdaten eines Durchgangs (aufklappbar). */
export function RunDetails({ run, locale, onDelete }: { run: DeviceCheckRun; locale: AppLocale; onDelete: () => void }) {
  const { t } = useTranslation()
  const f = useMetricFormat(locale)
  const tm = run.telemetry
  const aborted = run.result.status === 'aborted'
  const e = run.result.countError
  const sub = aborted
    ? t('deviceCheck.runs.aborted', { stage: t(`deviceCheck.stage.${run.result.abortStage ?? 'loading'}`) })
    : t('deviceCheck.runs.line', { done: run.reference.reps ?? '–', auto: run.result.autoReps ?? '–' })
  const errorValue = e == null ? f.none : e === 0 ? '±0' : e > 0 ? `+${e}` : `−${-e}`
  const when = new Date(run.startedAt)
  const time = Number.isNaN(when.getTime()) ? run.startedAt : when.toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
  const camera = run.camera
  return (
    <Disclosure
      testId={`devicecheck-run-${run.id}`}
      title={`${run.exercise.name} · ${time}`}
      sub={sub}
      value={aborted ? undefined : <span className={e === 0 ? 'text-accent-text' : 'text-[var(--warning)]'}>{errorValue}</span>}
    >
      <div className="divide-y divide-line" data-testid="devicecheck-run-details">
        <div className="pb-2">
          <MetricLine label={t('deviceCheck.metric.target')} value={f.num(run.protocol.targetReps)} />
          <MetricLine label={t('deviceCheck.metric.reference')} value={f.num(run.reference.reps)} />
          <MetricLine label={t('deviceCheck.metric.auto')} value={f.num(run.result.autoReps)} />
          <MetricLine label={t('deviceCheck.metric.countError')} value={errorValue} testId="devicecheck-count-error" />
          <MetricLine label={t('deviceCheck.metric.adjust')} value={tm.adjustTaps === 0 ? f.none : `${tm.adjust > 0 ? '+' : tm.adjust < 0 ? '−' : '±'}${Math.abs(tm.adjust)} (${tm.adjustTaps}×)`} />
          <MetricLine label={t('deviceCheck.metric.setup')} value={tm.setupPassed ? t('deviceCheck.metric.setupPassed') : tm.startedAnyway ? t('deviceCheck.metric.setupSkipped') : f.none} />
        </div>
        <div className="py-2">
          <MetricLine label={t('deviceCheck.metric.cameraSetting')} value={camera ? `${camera.width ?? '?'}×${camera.height ?? '?'} · ${f.fps(camera.frameRate)}` : f.none} />
          <MetricLine label={t('deviceCheck.metric.facing')} value={camera?.facingMode ? t(`deviceCheck.facing.${camera.facingMode === 'environment' ? 'environment' : camera.facingMode === 'user' ? 'user' : 'other'}`) : f.none} />
          <MetricLine label={t('deviceCheck.metric.cameraFps')} value={f.fps(tm.cameraFps)} />
          <MetricLine label={t('deviceCheck.metric.inference')} value={f.fps(tm.inferenceFps)} testId="devicecheck-inference" />
          <MetricLine label={t('deviceCheck.metric.dropped')} value={tm.droppedFrames == null ? f.none : `${tm.droppedFrames} (${f.pct(tm.droppedShare)})`} />
          <MetricLine label={t('deviceCheck.metric.proc')} value={tm.procMs ? t('deviceCheck.metric.spread', { median: f.ms(tm.procMs.median), p95: f.ms(tm.procMs.p95) }) : f.none} testId="devicecheck-proc" />
          <MetricLine label={t('deviceCheck.metric.latency')} value={tm.latencyMs ? t('deviceCheck.metric.spread', { median: f.ms(tm.latencyMs.median), p95: f.ms(tm.latencyMs.p95) }) : f.none} />
          <MetricLine label={t('deviceCheck.metric.model')} value={run.pipeline.pose ? `${run.pipeline.pose.model} · ${run.pipeline.pose.delegate}` : f.none} testId="devicecheck-model-delegate" />
          {run.pipeline.pose?.gpuError && <p className="py-1 text-[12px] break-words text-ink-secondary">{t('deviceCheck.metric.gpuError', { message: run.pipeline.pose.gpuError })}</p>}
          <MetricLine label={t('deviceCheck.metric.load')} value={f.ms(run.pipeline.pose?.loadMs)} />
          <MetricLine label={t('deviceCheck.metric.timeBase')} value={run.pipeline.timeBase ? t(`deviceCheck.timeBase.${run.pipeline.timeBase}`) : f.none} />
        </div>
        <div className="py-2">
          <MetricLine label={t('deviceCheck.metric.frames')} value={`${tm.frames} · ${f.s(tm.durationS)}`} />
          <MetricLine label={t('deviceCheck.metric.pose')} value={f.pct(tm.poseShare)} />
          <MetricLine label={t('deviceCheck.metric.tracked')} value={f.pct(tm.trackedShare)} />
          <MetricLine label={t('deviceCheck.metric.losses')} value={t('deviceCheck.metric.lossesValue', { n: tm.trackingLosses, long: tm.longTrackingLosses, s: f.num(tm.lostS, 1) })} testId="devicecheck-losses" />
          <MetricLine label={t('deviceCheck.metric.visibility')} value={f.pct(tm.meanVisibility)} />
          {tm.quality && (
            <>
              <MetricLine label={t('deviceCheck.metric.brightness')} value={f.num(tm.quality.brightnessMedian, 0)} testId="devicecheck-brightness" />
              <MetricLine
                label={t('deviceCheck.metric.warnings')}
                value={Object.keys(tm.quality.warnings).length === 0 ? f.none : Object.entries(tm.quality.warnings).map(([k, v]) => `${t(`workout.camera.quality.${k}`)} ${f.pct(v)}`).join(' · ')}
                testId="devicecheck-warnings"
              />
            </>
          )}
          {tm.skippedFrames != null && tm.skippedFrames > 0 && <MetricLine label={t('deviceCheck.metric.skipped')} value={String(tm.skippedFrames)} />}
          {/* R13.22-T: verworfene Teilwiederholungen mit Umfang, Bezug und Schwelle des Satzes. */}
          {tm.evaluation?.partialReps && tm.evaluation.partialReps.length > 0 && (
            <>
              <MetricLine label={t('deviceCheck.metric.partialReps')} value={String(tm.evaluation.partialReps.length)} testId="devicecheck-partials" />
              {tm.evaluation.partialReps.map((p, i) => (
                <p key={i} className="py-0.5 text-[12px] break-words text-ink-secondary tabular-nums">{t('motionModel.partialItem', { time: f.num(p.t, 1), rom: f.num(p.romDeg, 0), ref: f.num(p.refDeg, 0), min: f.num(p.minDeg, 1) })}</p>
              ))}
            </>
          )}
          {JOINT_ORDER.filter((p) => tm.joints[p]).map((p) => (
            <MetricLine key={p} label={`· ${t(`workout.camera.part.${p}`)}`} value={f.pct(tm.joints[p]!.visibleShare)} />
          ))}
        </div>
        {run.features && run.features.length > 0 && <FeatureLines run={run} locale={locale} />}
        {run.energy && (
          <div className="py-2">
            <p className="label-tag pb-1">{t('deviceCheck.energy.title')}</p>
            <EnergyLines record={run.energy} locale={locale} />
          </div>
        )}
        <div className="py-2">
          <MetricLine label={t('deviceCheck.metric.errors')} value={tm.errors.length === 0 && tm.detectErrors === 0 ? f.none : String(Math.max(tm.errors.length, tm.detectErrors))} />
          {tm.errors.map((er, i) => (
            <p key={i} className="py-0.5 text-[12px] break-words text-ink-secondary">{er.code}: {er.message}</p>
          ))}
          {run.raw && <p className="py-1 text-[12px] text-ink-secondary">{t('deviceCheck.runs.rawKept', { frames: run.raw.frames.length })}</p>}
          {run.protocol.note && <p className="py-1 text-[13px] text-ink-secondary">{run.protocol.note}</p>}
        </div>
        <div className="pt-3">
          <button type="button" onClick={onDelete} data-testid="devicecheck-run-delete" className="min-h-11 rounded-pill border border-line px-4 text-[13px]">{t('deviceCheck.runs.delete')}</button>
        </div>
      </div>
    </Disclosure>
  )
}

/**
 * R12.19i: Bewegungsmerkmale eines Durchgangs mit Freigabestatus. Merkmale,
 * die die Nutzeransicht nicht oder nur eingeschränkt zeigt, stehen hier mit
 * gemessener Abweichung, Bedingungen und Ursachen (`domain/biomech/release.ts`).
 */
function FeatureLines({ run, locale }: { run: DeviceCheckRun; locale: AppLocale }) {
  const { t } = useTranslation()
  const ruleId = run.exercise.ruleId
  const pct = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${formatNumber(Math.abs(v), locale, 0)}`
  return (
    <div className="py-2" data-testid="devicecheck-features">
      <p className="label-tag pb-1">{t('deviceCheck.features.title')}</p>
      <p className="pb-1 text-[12px] text-ink-secondary">{t('deviceCheck.features.intro')}</p>
      {(run.features ?? []).map((f) => {
        const status = featureStatus(f.id, ruleId)
        const rel = status === 'verlaesslich' ? null : featureRelease(baseFeatureId(f.id), ruleId)
        const key = `${f.id}${f.side ? `.${f.side}` : ''}`
        return (
          <div key={key} data-testid={`devicecheck-feature-${key}`} data-status={status}>
            <MetricLine label={`${f.id}${f.side ? ` (${f.side})` : ''}`} value={`${formatNumber(f.m, locale, 2)} ± ${formatNumber(f.u, locale, 2)} ${f.unit}`} />
            {rel && (
              <p className="pb-1 text-[12px] break-words text-[var(--warning)]" data-testid="devicecheck-feature-flag">
                {t(`deviceCheck.features.status.${status}`)} · {t('deviceCheck.features.deviation', { max: pct(rel.maxDeviationPct), at4: pct(rel.deviationAt4mPct), from: formatNumber(rel.conditions.distanceM[0], locale, 1), to: formatNumber(rel.conditions.distanceM[1], locale, 1) })} · {t('deviceCheck.features.causes', { list: rel.causes.map((c) => t(`deviceCheck.features.cause.${c}`)).join(', ') })}
              </p>
            )}
          </div>
        )
      })}
    </div>
  )
}
