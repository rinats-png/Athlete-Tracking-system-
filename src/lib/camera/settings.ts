import type { PoseDelegate, PoseModel } from '@/lib/pose'
import type { BenchResolution, BenchResult, ChoiceReason } from '@/lib/camera/adaptive'

/**
 * Kameraeinstellungen dieses Geräts (R12.5): welche Kamera (vorn/hinten) und
 * — nach einem Leistungstest im Prüfmodus — Modell, Beschleunigung und
 * Auflösung der Erkennung.
 *
 * Eigener Schlüssel `kydon.camera.v1`, nicht im Datenbestand: gehört zum
 * Gerät, nicht zum Konto (kein Abgleich, keine Sicherung, keine
 * Schemaänderung). Fehlt oder scheitert der Speicher, gilt der Standard —
 * die Kamera geht immer.
 *
 * Ein Testergebnis gilt nur für das Gerät und den Browser, auf dem gemessen
 * wurde: Ändert sich die Kennung (anderes Gerät, Browser-Update), gilt wieder
 * der Standard, bis neu gemessen wird.
 */

export type Facing = 'user' | 'environment'

export interface CameraTuning {
  model: PoseModel
  delegate: PoseDelegate
  resolution: BenchResolution
  reasons: ChoiceReason[]
  measuredAt: string
  /** Kennung des Browsers bei der Messung. */
  agent: string
  /** Messwerte des Tests, gekürzt (für den Export im Prüfmodus). */
  results: BenchResult[]
}

export interface CameraSettings {
  facing: Facing
  tuning: CameraTuning | null
}

export const CAMERA_SETTINGS_KEY = 'kydon.camera.v1'
export const DEFAULT_CAMERA_SETTINGS: CameraSettings = { facing: 'user', tuning: null }

/** Was die Erkennung tatsächlich lädt: Standard lite, GPU mit CPU-Rückfall, 640 × 480. */
export interface EffectiveCameraConfig {
  facing: Facing
  model: PoseModel
  delegate: PoseDelegate | 'auto'
  width: number
  height: number
  tuned: boolean
}

export const RESOLUTION: Record<BenchResolution, { width: number; height: number }> = {
  480: { width: 640, height: 480 },
  720: { width: 1280, height: 720 },
}

const storage = (): Storage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

const currentAgent = () => (typeof navigator === 'undefined' ? '' : navigator.userAgent)

export function loadCameraSettings(): CameraSettings {
  try {
    const raw = storage()?.getItem(CAMERA_SETTINGS_KEY)
    if (!raw) return { ...DEFAULT_CAMERA_SETTINGS }
    const v = JSON.parse(raw) as Partial<CameraSettings>
    const facing: Facing = v.facing === 'environment' ? 'environment' : 'user'
    const t = v.tuning
    const tuning = t && (t.model === 'lite' || t.model === 'full') && (t.delegate === 'GPU' || t.delegate === 'CPU') && (t.resolution === 480 || t.resolution === 720) ? t : null
    return { facing, tuning }
  } catch {
    return { ...DEFAULT_CAMERA_SETTINGS }
  }
}

export function saveCameraSettings(patch: Partial<CameraSettings>): CameraSettings {
  const next = { ...loadCameraSettings(), ...patch }
  try {
    storage()?.setItem(CAMERA_SETTINGS_KEY, JSON.stringify(next))
  } catch {
    // Speicher voll oder gesperrt: dann eben nur für diese Sitzung.
  }
  return next
}

export function effectiveConfig(s: CameraSettings, agent: string = currentAgent()): EffectiveCameraConfig {
  const t = s.tuning && s.tuning.agent === agent ? s.tuning : null
  const res = RESOLUTION[t?.resolution ?? 480]
  // GPU bleibt mit CPU-Rückfall: ein Treiber-Update soll die Kamera nicht lahmlegen.
  return { facing: s.facing, model: t?.model ?? 'lite', delegate: t?.delegate === 'CPU' ? 'CPU' : 'auto', width: res.width, height: res.height, tuned: t != null }
}
