import type { CameraView } from '@/data/cameraExercises'
import { escapeField } from '@/lib/export/csv'
import type { DeviceInfo, TrackInfo } from './device'
import type { PoseInfo } from '@/lib/pose'
import type { RawCapture, TelemetryStage, TelemetrySummary } from './telemetry'
import type { NoiseSummary } from './noise'
import type { CameraSettings } from './settings'
import type { BatterySnapshot, EnergyRecord, EnergySession } from './energy'

/**
 * Echtgeräte-Prüfmodus (R12.17): ein Durchgang = eine Übung mit vorgegebener
 * Wiederholungszahl, die Kamera zählt mit, der Mensch nennt danach die
 * tatsächlich gemachte Zahl. Dazu die technischen Messdaten des Geräts.
 *
 * Herkunft jedes Durchgangs ist `real` (echte Bewegung vor echter Kamera),
 * die Referenz ist die manuelle Zählung des Menschen (`reference.method:
 * 'manual'`) — so kann ein Prüfstand (R12.3 Validierungsrahmen) die Datei
 * neben künstlichen Bewegungen einlesen, ohne sie zu verwechseln.
 *
 * Format und Spalten: docs/r12/echtgeraete-pruefmodus.md. Rein (kein DOM,
 * kein Speicher); Speichern in `deviceCheckStore.ts`.
 */

export const DEVICE_CHECK_FORMAT = 'kydon.devicecheck'
export const DEVICE_CHECK_VERSION = 1

export type LightCondition = 'normal' | 'dim' | 'backlight'

/** Kurzfassung des Geräts je Durchgang (ohne User-Agent-Zeichenkette). */
export interface RunDevice {
  platform: DeviceInfo['platform']
  osVersion: string | null
  model: string | null
  browser: DeviceInfo['browser']
  browserVersion: string | null
  standalone: boolean
  cores: number | null
  memoryGb: number | null
  gpu: string | null
}

export interface RunPipeline {
  pose: PoseInfo | null
  /** Takt der Schleife: je Kamerabild (`requestVideoFrameCallback`) oder je Bildwiederholung. */
  loop: 'videoFrameCallback' | 'animationFrame' | null
  /** Zeitbasis der Bilder: Aufnahmezeit der Kamera, Rückrufzeit oder Bildwiederholung. */
  timeBase: 'capture' | 'callback' | 'animation' | null
  /** Erkennung im Hintergrund-Thread (Web Worker)? */
  worker: boolean
  /** Verarbeitung gedrosselt (jedes n-te Bild), falls die adaptive Leistung eingriff. */
  throttled: boolean
}

/** Eine Ruhemessung (Rauschen je Punkt, Glättung im Videomodus) — `lib/camera/noise`. */
export interface StillRun {
  id: string
  startedAt: string
  origin: 'real'
  appVersion: string
  protocol: { light: LightCondition | null; distanceM: number | null; note: string }
  device: RunDevice | null
  camera: TrackInfo | null
  /** Erkennung im Videomodus (wie der Zähler) und im Einzelbildmodus (Vergleich). */
  video: PoseInfo | null
  image: PoseInfo | null
  summary: NoiseSummary
  /** Rohmitschnitt des Videomodus (nur Arbeitsspeicher, nur im Export). */
  raw?: RawCapture | null
}

export interface DeviceCheckRun {
  id: string
  startedAt: string
  origin: 'real'
  appVersion: string
  build: { trainingPlan: string }
  exercise: { ruleId: string; exerciseId: string; name: string; view: CameraView }
  protocol: {
    targetReps: number | null
    light: LightCondition | null
    distanceM: number | null
    note: string
  }
  /** Was der Mensch gezählt hat; null bei abgebrochenem Durchgang. */
  reference: { method: 'manual'; reps: number | null }
  result: {
    status: 'completed' | 'aborted'
    /** Wo abgebrochen wurde (Laden, verweigert, nicht unterstützt, Aufstellhilfe, Zählen, Kamera weg). */
    abortStage: TelemetryStage | null
    /** Zahl der Erkennung beim «Satz fertig», ohne −1/+1. */
    autoReps: number | null
    /** Gezeigte und übernommene Zahl (mit −1/+1). */
    shownReps: number | null
    /** Erkennung minus Referenz (Fehlzählung, Wdh); null ohne beides. */
    countError: number | null
  }
  device: RunDevice | null
  camera: TrackInfo | null
  pipeline: RunPipeline
  telemetry: TelemetrySummary
  /** Rohdatenmitschnitt (nur ausdrücklich eingeschaltet; nicht im Gerätespeicher). */
  raw?: RawCapture | null
  /** R12.16 Teil 2: Akku, CPU-Druck und Bildrate über die Zeit (nur wenn mitgeschrieben; `energy.ts`). */
  energy?: EnergyRecord | null
}

export const runDevice = (d: DeviceInfo | null): RunDevice | null =>
  d ? { platform: d.platform, osVersion: d.osVersion, model: d.model, browser: d.browser, browserVersion: d.browserVersion, standalone: d.standalone, cores: d.cores, memoryGb: d.memoryGb, gpu: d.gpu } : null

/** Fehlzählung: Erkennung minus Referenz. */
export const countError = (autoReps: number | null, referenceReps: number | null): number | null =>
  autoReps != null && referenceReps != null ? autoReps - referenceReps : null

export interface DeviceCheckTotals {
  runs: number
  completed: number
  aborted: number
  /** Abgeschlossene Durchgänge mit Referenz. */
  withReference: number
  /** Davon exakt gezählt (Fehlzählung 0). */
  exact: number
  /** Summe der Wiederholungen laut Referenz und laut Erkennung. */
  referenceReps: number
  detectedReps: number
  /** Summe |Fehlzählung| (zu viel und zu wenig getrennt). */
  overCounted: number
  underCounted: number
  /** Je Übung (Regel). */
  byRule: Record<string, { runs: number; exact: number; overCounted: number; underCounted: number; referenceReps: number }>
}

/** Auszählung über die Durchgänge — nur Summen, keine abgeleitete «Genauigkeit». */
export function totals(runs: readonly DeviceCheckRun[]): DeviceCheckTotals {
  const out: DeviceCheckTotals = { runs: runs.length, completed: 0, aborted: 0, withReference: 0, exact: 0, referenceReps: 0, detectedReps: 0, overCounted: 0, underCounted: 0, byRule: {} }
  for (const r of runs) {
    if (r.result.status === 'aborted') {
      out.aborted++
      continue
    }
    out.completed++
    const e = r.result.countError
    if (e == null || r.reference.reps == null || r.result.autoReps == null) continue
    out.withReference++
    out.referenceReps += r.reference.reps
    out.detectedReps += r.result.autoReps
    if (e === 0) out.exact++
    if (e > 0) out.overCounted += e
    if (e < 0) out.underCounted += -e
    const b = (out.byRule[r.exercise.ruleId] ??= { runs: 0, exact: 0, overCounted: 0, underCounted: 0, referenceReps: 0 })
    b.runs++
    b.referenceReps += r.reference.reps
    if (e === 0) b.exact++
    if (e > 0) b.overCounted += e
    if (e < 0) b.underCounted += -e
  }
  return out
}

export interface DeviceCheckExport {
  format: typeof DEVICE_CHECK_FORMAT
  version: typeof DEVICE_CHECK_VERSION
  exportedAt: string
  appVersion: string
  device: DeviceInfo | null
  totals: DeviceCheckTotals
  runs: DeviceCheckRun[]
  /** R12.5: Kameraeinstellungen dieses Geräts (Kamera, Leistungstest). */
  camera?: CameraSettings | null
  /** R12.17 für R12.4: Ruhemessungen (Rauschen, Glättung). */
  stills?: StillRun[]
  /** R12.16 Teil 2: freie Messungen «Akku und Wärme» (z. B. mehrere Videoanalysen hintereinander). */
  energy?: EnergySession[]
}

export function buildExport(runs: readonly DeviceCheckRun[], device: DeviceInfo | null, exportedAt: string, appVersion: string, extra: { camera?: CameraSettings | null; stills?: readonly StillRun[]; energy?: readonly EnergySession[] } = {}): DeviceCheckExport {
  return {
    format: DEVICE_CHECK_FORMAT,
    version: DEVICE_CHECK_VERSION,
    exportedAt,
    appVersion,
    device,
    totals: totals(runs),
    runs: runs.map((r) => ({ ...r })),
    camera: extra.camera ?? null,
    stills: (extra.stills ?? []).map((r) => ({ ...r })),
    energy: (extra.energy ?? []).map((r) => ({ ...r })),
  }
}

/** Spalten der CSV (eine Zeile je Durchgang), Reihenfolge fest — siehe Doku. */
export const CSV_COLUMNS = [
  'run_id',
  'started_at',
  'origin',
  'status',
  'abort_stage',
  'rule_id',
  'exercise_id',
  'exercise_name',
  'view',
  'target_reps',
  'reference_method',
  'reference_reps',
  'auto_reps',
  'shown_reps',
  'manual_adjust',
  'count_error',
  'setup_passed',
  'started_anyway',
  'light',
  'distance_m',
  'camera_facing',
  'camera_width',
  'camera_height',
  'camera_fps_setting',
  'camera_fps_measured',
  'inference_fps',
  'dropped_frames',
  'dropped_share',
  'proc_ms_median',
  'proc_ms_p95',
  'proc_ms_max',
  'latency_ms_median',
  'latency_ms_p95',
  'model',
  'delegate',
  'load_ms',
  'gpu_error',
  'loop',
  'time_base',
  'worker',
  'throttled',
  'frames',
  'duration_s',
  'pose_share',
  'tracked_share',
  'tracking_losses',
  'long_tracking_losses',
  'lost_s',
  'mean_visibility',
  'setup_s',
  'counting_s',
  'detect_errors',
  'errors',
  'rep_times_s',
  'platform',
  'os_version',
  'device_model',
  'browser',
  'browser_version',
  'standalone',
  'app_version',
  'training_plan',
  'raw_frames',
  'note',
  // R12.5 (angehängt, damit bestehende Spalten ihren Platz behalten):
  'skipped_frames',
  'brightness_median',
  'quality_warnings',
  // R12.16 Teil 2 «Akku und Wärme» (angehängt; leer = nicht mitgeschrieben, «unavailable» = Browser bietet es nicht an):
  'battery_status',
  'battery_start_pct',
  'battery_end_pct',
  'charging_start',
  'charging_end',
  'pressure_status',
  'pressure_states',
  'energy_bin_s',
  'fps_timeline',
  'proc_ms_timeline',
  // R12.19a (angehängt): Hauptverfahren, Zahl je parallel gezähltem Verfahren (leer = nicht gezählt), Ansichtswechsel, häufigste Perspektivstufe.
  'eval_method',
  'reps_2d',
  'reps_raeumlich',
  'reps_adaptiv',
  'view_changes',
  'perspective_stage',
] as const

/**
 * Zahlen bleiben Zahlen: `escapeField` setzt vor ein führendes «-» einen
 * Apostroph (Schutz vor Formeln in Excel) — für eine Fehlzählung von −1 wäre
 * das eine Zeichenkette. Endliche Zahlen sind keine Formel und gehen direkt.
 */
const cell = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? String(v) : escapeField(v))

/** Ladestand in ganzen Prozent; null ohne Messung. */
const batteryPct = (b: BatterySnapshot | null | undefined) => (b?.level != null && Number.isFinite(b.level) ? Math.round(b.level * 100) : null)

const r3 = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? '' : Math.round(v * 1000) / 1000)
const r1 = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? '' : Math.round(v * 10) / 10)

export function runsToCsv(runs: readonly DeviceCheckRun[]): string {
  const rows = runs.map((r) => {
    const tm = r.telemetry
    const firstT = tm.reps[0]?.t
    const repTimes = firstT == null ? '' : tm.reps.map((x) => r3((x.t - firstT) / 1000)).join(' ')
    const en = r.energy ?? null
    const cells: Record<(typeof CSV_COLUMNS)[number], unknown> = {
      run_id: r.id,
      started_at: r.startedAt,
      origin: r.origin,
      status: r.result.status,
      abort_stage: r.result.abortStage ?? '',
      rule_id: r.exercise.ruleId,
      exercise_id: r.exercise.exerciseId,
      exercise_name: r.exercise.name,
      view: r.exercise.view,
      target_reps: r.protocol.targetReps ?? '',
      reference_method: r.reference.method,
      reference_reps: r.reference.reps ?? '',
      auto_reps: r.result.autoReps ?? '',
      shown_reps: r.result.shownReps ?? '',
      manual_adjust: tm.adjust,
      count_error: r.result.countError ?? '',
      setup_passed: tm.setupPassed,
      started_anyway: tm.startedAnyway,
      light: r.protocol.light ?? '',
      distance_m: r.protocol.distanceM ?? '',
      camera_facing: r.camera?.facingMode ?? '',
      camera_width: r.camera?.width ?? '',
      camera_height: r.camera?.height ?? '',
      camera_fps_setting: r1(r.camera?.frameRate),
      camera_fps_measured: r1(tm.cameraFps),
      inference_fps: r1(tm.inferenceFps),
      dropped_frames: tm.droppedFrames ?? '',
      dropped_share: r3(tm.droppedShare),
      proc_ms_median: r1(tm.procMs?.median),
      proc_ms_p95: r1(tm.procMs?.p95),
      proc_ms_max: r1(tm.procMs?.max),
      latency_ms_median: r1(tm.latencyMs?.median),
      latency_ms_p95: r1(tm.latencyMs?.p95),
      model: r.pipeline.pose?.model ?? '',
      delegate: r.pipeline.pose?.delegate ?? '',
      load_ms: r.pipeline.pose?.loadMs ?? '',
      gpu_error: r.pipeline.pose?.gpuError ?? '',
      loop: r.pipeline.loop ?? '',
      time_base: r.pipeline.timeBase ?? '',
      worker: r.pipeline.worker,
      throttled: r.pipeline.throttled,
      frames: tm.frames,
      duration_s: r3(tm.durationS),
      pose_share: r3(tm.poseShare),
      tracked_share: r3(tm.trackedShare),
      tracking_losses: tm.trackingLosses,
      long_tracking_losses: tm.longTrackingLosses,
      lost_s: r3(tm.lostS),
      mean_visibility: r3(tm.meanVisibility),
      setup_s: r3(tm.setupS),
      counting_s: r3(tm.countingS),
      detect_errors: tm.detectErrors,
      errors: tm.errors.map((e) => `${e.code}: ${e.message}`).join(' | '),
      rep_times_s: repTimes,
      platform: r.device?.platform ?? '',
      os_version: r.device?.osVersion ?? '',
      device_model: r.device?.model ?? '',
      browser: r.device?.browser ?? '',
      browser_version: r.device?.browserVersion ?? '',
      standalone: r.device?.standalone ?? '',
      app_version: r.appVersion,
      training_plan: r.build.trainingPlan,
      raw_frames: r.raw?.frames.length ?? '',
      note: r.protocol.note,
      skipped_frames: tm.skippedFrames ?? '',
      brightness_median: r1(tm.quality?.brightnessMedian),
      quality_warnings: tm.quality
        ? Object.entries(tm.quality.warnings)
            .map(([k, v]) => `${k}:${Math.round(v * 100) / 100}`)
            .join(' ')
        : '',
      battery_status: en?.battery.status ?? '',
      battery_start_pct: batteryPct(en?.battery.start) ?? '',
      battery_end_pct: batteryPct(en?.battery.end) ?? '',
      charging_start: en?.battery.start?.charging ?? '',
      charging_end: en?.battery.end?.charging ?? '',
      pressure_status: en?.pressure.status ?? '',
      pressure_states: en ? en.pressure.states.map((x) => `${x.t}:${x.state}`).join(' ') : '',
      energy_bin_s: en?.timeline.binS ?? '',
      fps_timeline: en ? en.timeline.bins.map((b) => (b.fps == null ? 'na' : b.fps)).join(' ') : '',
      proc_ms_timeline: en ? en.timeline.bins.map((b) => (b.procMsMean == null ? 'na' : b.procMsMean)).join(' ') : '',
      eval_method: tm.evaluation?.method ?? '',
      reps_2d: tm.evaluation?.methods['2d'] ?? '',
      reps_raeumlich: tm.evaluation?.methods.raeumlich ?? '',
      reps_adaptiv: tm.evaluation?.methods.adaptiv ?? '',
      view_changes: tm.evaluation?.viewChanges ?? '',
      perspective_stage: tm.evaluation?.stage ?? '',
    }
    return CSV_COLUMNS.map((c) => cell(cells[c])).join(',')
  })
  // CRLF wie der übrige CSV-Export (Excel unter Windows).
  return [CSV_COLUMNS.join(','), ...rows].join('\r\n')
}

/** Dateiname mit Datum und Uhrzeit (Ortszeit wird übergeben, kein Doppelpunkt). */
export const exportFileName = (stamp: string, ext: 'json' | 'csv') => `kydon-pruefmodus-${stamp.replace(/[:.]/g, '-')}.${ext}`
