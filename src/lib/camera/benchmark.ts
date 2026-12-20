import { loadPoseDetector, type PoseDelegate, type PoseDetector, type PoseInfo, type PoseModel } from '@/lib/pose'
import { createTelemetry, spread, type RawCapture } from '@/lib/camera/telemetry'
import { summarizeNoise, type NoiseFrame, type NoiseSummary } from '@/lib/camera/noise'
import { BENCH_CANDIDATES, chooseConfig, torsoJitter, type BenchCandidate, type BenchResult, type ConfigChoice } from '@/lib/camera/adaptive'
import { RESOLUTION } from '@/lib/camera/settings'

/**
 * Kamera-Leistungstest (R12.5, Prüfmodus): misst auf der laufenden Kamera
 * nacheinander die Kandidaten aus `BENCH_CANDIDATES` (lite/full × GPU/CPU)
 * und für die Wahl zusätzlich 1280 × 720 — je `measureMs` nach einigen
 * Bildern Anlauf. Gemessen wird wie im Zähler: je Kamerabild eine Erkennung
 * auf dem Hauptfaden.
 *
 * Das Modell «full» (rund 9 MB) wird erst hier geladen, nicht vorher. Nicht
 * gewählte Erkennungen werden geschlossen (Speicher der Grafikkarte).
 *
 * Grenzen: Die Kandidaten laufen nacheinander, nicht verschränkt — bewegt
 * sich der Mensch in einem Abschnitt mehr als im anderen, verfälscht das die
 * Unruhe. Darum: still stehen; im Zweifel zweimal messen.
 */

export interface BenchProgress {
  index: number
  total: number
  candidate: BenchCandidate
}

export interface BenchRun {
  results: BenchResult[]
  choice: ConfigChoice
}

type VideoWithFrames = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: (now: number, meta: { captureTime?: number; presentedFrames?: number }) => void) => number
}

const nextFrame = (v: VideoWithFrames): Promise<{ t: number; presented: number | null }> =>
  new Promise((resolve) => {
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback((now, meta) => resolve({ t: typeof meta?.captureTime === 'number' ? meta.captureTime : now, presented: typeof meta?.presentedFrames === 'number' ? meta.presentedFrames : null }))
    else requestAnimationFrame((now) => resolve({ t: now, presented: null }))
  })

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

const errorText = (e: unknown) => (e instanceof Error ? `${e.name}: ${e.message}` : String(e)).slice(0, 200)

export async function runCameraBenchmark(
  video: HTMLVideoElement,
  track: MediaStreamTrack | null,
  opts: { measureMs?: number; warmupFrames?: number; onProgress?: (p: BenchProgress) => void; cancelled?: () => boolean } = {},
): Promise<BenchRun> {
  const measureMs = opts.measureMs ?? 2500
  const warmup = opts.warmupFrames ?? 8
  const v = video as VideoWithFrames
  let lastTime = -Infinity
  const results: BenchResult[] = []

  const measure = async (c: BenchCandidate): Promise<BenchResult> => {
    const base: BenchResult = { ...c, width: null, height: null, frames: 0, inferenceFps: null, cameraFps: null, procMs: null, loadMs: null, poseShare: null, jitter: null, meanVisibility: null, error: null }
    let detector: PoseDetector
    try {
      detector = await loadPoseDetector({ model: c.model, delegate: c.delegate })
    } catch (e) {
      return { ...base, error: errorText(e) }
    }
    const proc: number[] = []
    const poses: ({ x: number; y: number; visibility?: number }[] | null)[] = []
    let visSum = 0
    let visN = 0
    let firstT: number | null = null
    let lastT: number | null = null
    let firstPresented: number | null = null
    let lastPresented: number | null = null
    let error: string | null = null
    let seen = 0
    for (;;) {
      if (opts.cancelled?.()) break
      const f = await nextFrame(v)
      if (v.readyState < 2) continue
      const now = f.t > lastTime ? f.t : lastTime + 0.001
      lastTime = now
      const t0 = performance.now()
      let res = null
      try {
        res = detector.detectPose(v, now)
      } catch (e) {
        error = errorText(e)
        break
      }
      const ms = performance.now() - t0
      seen++
      if (seen <= warmup) continue
      firstT ??= now
      lastT = now
      if (f.presented != null) {
        firstPresented ??= f.presented
        lastPresented = f.presented
      }
      proc.push(ms)
      poses.push(res?.image ?? null)
      if (res) {
        for (const i of [11, 12, 23, 24]) {
          visSum += res.image[i]?.visibility ?? 0
          visN++
        }
      }
      if (now - firstT >= measureMs) break
    }
    detector.close()
    const span = firstT != null && lastT != null && lastT > firstT ? (lastT - firstT) / 1000 : null
    const aspect = (v.videoWidth || 4) / (v.videoHeight || 3)
    const withPose = poses.filter(Boolean).length
    return {
      ...base,
      width: v.videoWidth || null,
      height: v.videoHeight || null,
      frames: proc.length,
      inferenceFps: span ? (proc.length - 1) / span : null,
      cameraFps: span && firstPresented != null && lastPresented != null ? (lastPresented - firstPresented) / span : null,
      procMs: spread(proc),
      loadMs: detector.info.loadMs,
      poseShare: proc.length > 0 ? withPose / proc.length : null,
      jitter: torsoJitter(poses, aspect),
      meanVisibility: visN > 0 ? visSum / visN : null,
      error,
      // Tatsächliche Beschleunigung (bei ausdrücklicher Wahl gleich der gewünschten).
      delegate: detector.info.delegate,
    }
  }

  const applyResolution = async (r: 480 | 720) => {
    if (!track?.applyConstraints) return
    try {
      await track.applyConstraints({ width: { ideal: RESOLUTION[r].width }, height: { ideal: RESOLUTION[r].height } })
      await wait(300)
    } catch {
      // Kamera kann es nicht: dann misst der Kandidat die Auflösung, die sie hat.
    }
  }

  const total = BENCH_CANDIDATES.length + 1
  for (const [i, c] of BENCH_CANDIDATES.entries()) {
    if (opts.cancelled?.()) break
    opts.onProgress?.({ index: i, total, candidate: c })
    results.push(await measure(c))
  }
  let choice = chooseConfig(results)
  if (!opts.cancelled?.()) {
    const hd: BenchCandidate = { id: `${choice.model}-${choice.delegate.toLowerCase()}-720`, model: choice.model, delegate: choice.delegate, resolution: 720 }
    opts.onProgress?.({ index: total - 1, total, candidate: hd })
    await applyResolution(720)
    results.push(await measure(hd))
    await applyResolution(480)
    choice = chooseConfig(results)
  }
  return { results, choice }
}

// ---------------------------------------------------------------------------
// Ruhemessung (R12.17 für R12.4): Rauschen je Punkt und Glättungsprobe.

export interface StillCheckResult {
  summary: NoiseSummary
  raw: RawCapture | null
  video: PoseInfo
  image: PoseInfo | null
}

/**
 * Misst `durationMs` lang (nach `warmupMs` Anlauf) jedes Kamerabild zweimal:
 * im Videomodus (Einstellung des Zählers) und im Einzelbildmodus. Der
 * Videomodus wird zusätzlich roh mitgeschnitten (Format `kydon.pose.raw` v2,
 * nur Arbeitsspeicher). Fehlt der Einzelbildmodus (Laden scheitert), misst
 * die Ruhemessung nur das Rauschen.
 */
export async function runStillCheck(
  video: HTMLVideoElement,
  config: { model: PoseModel; delegate: PoseDelegate | 'auto' },
  opts: { durationMs?: number; warmupMs?: number; onProgress?: (share: number) => void; cancelled?: () => boolean } = {},
): Promise<StillCheckResult> {
  const durationMs = opts.durationMs ?? 10_000
  const warmupMs = opts.warmupMs ?? 1000
  const v = video as VideoWithFrames
  const videoDet = await loadPoseDetector({ model: config.model, delegate: config.delegate })
  let imageDet: PoseDetector | null = null
  try {
    imageDet = await loadPoseDetector({ model: config.model, delegate: config.delegate, mode: 'IMAGE' })
  } catch {
    imageDet = null
  }
  const tel = createTelemetry({ points: [], raw: { maxFrames: Math.ceil((durationMs / 1000) * 60) } })
  const frames: NoiseFrame[] = []
  let lastTime = -Infinity
  let start: number | null = null
  try {
    for (;;) {
      if (opts.cancelled?.()) break
      const f = await nextFrame(v)
      if (v.readyState < 2) continue
      const now = f.t > lastTime ? f.t : lastTime + 0.001
      lastTime = now
      start ??= now
      const res = videoDet.detectPose(v, now)
      const img = imageDet ? imageDet.detectPose(v, now) : null
      const elapsed = now - start
      if (elapsed < warmupMs) continue
      const aspect = (v.videoWidth || 4) / (v.videoHeight || 3)
      frames.push({ t: now, aspect, video: res?.image ?? null, world: res?.world ?? null, image: img?.image ?? null })
      tel.frame({ t: now, procMs: 0, landmarks: res?.image ?? null, world: res?.world ?? null, counting: false, aspect })
      opts.onProgress?.(Math.min(1, (elapsed - warmupMs) / durationMs))
      if (elapsed - warmupMs >= durationMs) break
    }
  } finally {
    // Der Videomodus mit Standardeinstellung bleibt für den Zähler im Zwischenspeicher.
    if (!(config.model === 'lite' && config.delegate === 'auto')) videoDet.close()
    imageDet?.close()
  }
  return { summary: summarizeNoise(frames), raw: tel.raw(), video: videoDet.info, image: imageDet?.info ?? null }
}
