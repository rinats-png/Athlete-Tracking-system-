import type { Landmark } from '@/domain/repCounter'

/**
 * Pose-Erkennung auf dem Gerät (MediaPipe Pose Landmarker, Modelle «lite»
 * und «full»).
 *
 * DATENSCHUTZ: das Kamerabild bleibt im Speicher des Browsers und wird Bild
 * für Bild nur an die Erkennung gegeben. Nichts wird gespeichert, nichts
 * verlässt das Gerät; heraus kommen 33 Körperpunkte je Bild, und auch die
 * werden nur gezählt, nicht aufbewahrt.
 *
 * AUSLIEFERUNG: Bibliothek, WebAssembly und Modell kommen von der eigenen
 * Herkunft (public/mediapipe, public/models). Der Code wird erst geladen,
 * wenn jemand die Kamera öffnet — nicht im Startpaket. Ein Modell wird erst
 * geladen, wenn es gebraucht wird (lite für den Zähler, full für die
 * Laufanalyse oder nach einem Leistungstest, der es messbar besser fand).
 *
 * ERGEBNIS JE BILD (R12.5, für das Skelettmodul R12.4):
 * - Bildpunkte: x, y in Bildanteilen (0..1, ausserhalb geschätzt < 0 / > 1),
 *   z relative Tiefe (gleicher Maßstab wie x, Hüftmitte ≈ 0), Sichtbarkeit
 *   und — wo das Modell sie liefert — `presence` (Punkt liegt im Bild).
 * - Weltpunkte: Meter, Ursprung Hüftmitte, Achsen wie die Kamera (nicht
 *   lotrecht!). Liefert MediaPipe sie nicht, ist `world` null.
 * `detect` bleibt unverändert (x, y, Sichtbarkeit) für bestehende Nutzer.
 *
 * BESCHLEUNIGUNG: zuerst GPU (WebGL); scheitert das Anlegen, rechnet die
 * CPU (`info.delegate`, Grund in `info.gpuError`). Ausdrücklich gewählt
 * (`delegate: 'CPU'`) gibt es keinen Versuch mit GPU.
 *
 * Lizenz: @mediapipe/tasks-vision Apache-2.0; Modell siehe docs/kamera-zaehler.md.
 */

export type PoseModel = 'lite' | 'full'
export type PoseDelegate = 'GPU' | 'CPU'

export interface PoseInfo {
  model: PoseModel
  /** Tatsächlich rechnende Beschleunigung. */
  delegate: PoseDelegate
  /** Zeit zum Anlegen der Erkennung (Laden von Modell und WebAssembly eingeschlossen), ms. */
  loadMs: number
  /** Warum die GPU nicht ging (null: nicht versucht oder ging). */
  gpuError: string | null
}

export interface PosePoint {
  x: number
  y: number
  visibility: number
}

/** Bildpunkt mit relativer Tiefe und (falls vorhanden) Anwesenheit im Bild. */
export interface PosePoint3 extends PosePoint {
  z: number
  presence?: number
}

/** Weltpunkt in Metern (Ursprung Hüftmitte, Achsen der Kamera). */
export interface WorldPoint {
  x: number
  y: number
  z: number
  visibility: number
  presence?: number
}

export interface PoseResult {
  image: PosePoint3[]
  world: WorldPoint[] | null
}

type Source = HTMLVideoElement | HTMLCanvasElement | ImageBitmap

export interface PoseDetector {
  detect(video: HTMLVideoElement, timeMs: number): Landmark[] | null
  /** Bild- und Weltpunkte der ersten Person; null ohne Person. */
  detectPose(source: Source, timeMs: number): PoseResult | null
  info: PoseInfo
  close(): void
}

export interface VideoPoseDetector {
  model: PoseModel
  detect(source: Source, timeMs: number): PosePoint[] | null
  detectPose(source: Source, timeMs: number): PoseResult | null
  info: PoseInfo
  close(): void
}

type RawPoint = { x: number; y: number; z?: number; visibility?: number; presence?: number }
type Landmarker = {
  detectForVideo(source: Source, timeMs: number): { landmarks?: RawPoint[][]; worldLandmarks?: RawPoint[][] }
  close(): void
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 300)

/** Weltpunkte gibt es nur, wenn sie zur ersten Person gehören (gleiche Länge). */
function toResult(r: { landmarks?: RawPoint[][]; worldLandmarks?: RawPoint[][] }): PoseResult | null {
  const first = r.landmarks?.[0]
  if (!first) return null
  const w = r.worldLandmarks?.[0]
  return {
    image: first.map((p) => (p.presence != null ? { x: p.x, y: p.y, z: p.z ?? 0, visibility: p.visibility ?? 0, presence: p.presence } : { x: p.x, y: p.y, z: p.z ?? 0, visibility: p.visibility ?? 0 })),
    world: w && w.length === first.length ? w.map((p) => (p.presence != null ? { x: p.x, y: p.y, z: p.z ?? 0, visibility: p.visibility ?? 0, presence: p.presence } : { x: p.x, y: p.y, z: p.z ?? 0, visibility: p.visibility ?? 0 })) : null,
  }
}

async function createLandmarker(model: PoseModel, want: PoseDelegate | 'auto'): Promise<{ landmarker: Landmarker; info: PoseInfo }> {
  const started = performance.now()
  const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision')
  const fileset = await FilesetResolver.forVisionTasks('/mediapipe')
  const options = (delegate: PoseDelegate) => ({
    baseOptions: { modelAssetPath: `/models/pose_landmarker_${model}.task`, delegate },
    runningMode: 'VIDEO' as const,
    numPoses: 1,
  })
  let delegate: PoseDelegate = want === 'CPU' ? 'CPU' : 'GPU'
  let gpuError: string | null = null
  let landmarker: Landmarker
  try {
    landmarker = (await PoseLandmarker.createFromOptions(fileset, options(delegate))) as unknown as Landmarker
  } catch (e) {
    // GPU ist schneller; wo WebGL fehlt oder versagt, rechnet die CPU.
    if (want !== 'auto') throw e
    gpuError = errorText(e)
    delegate = 'CPU'
    landmarker = (await PoseLandmarker.createFromOptions(fileset, options('CPU'))) as unknown as Landmarker
  }
  return { landmarker, info: { model, delegate, loadMs: Math.round(performance.now() - started), gpuError } }
}

export interface PoseLoadOptions {
  model?: PoseModel
  /** 'auto' = GPU, bei Fehler CPU (Standard). */
  delegate?: PoseDelegate | 'auto'
}

const loadingLive = new Map<string, Promise<PoseDetector>>()

/** Erkennung für die Live-Kamera (Zähler). Ohne Angabe: «lite», GPU mit CPU-Rückfall — wie bisher. */
export function loadPoseDetector(opts: PoseLoadOptions = {}): Promise<PoseDetector> {
  const model = opts.model ?? 'lite'
  const delegate = opts.delegate ?? 'auto'
  const key = `${model}:${delegate}`
  const existing = loadingLive.get(key)
  if (existing) return existing
  const p = (async () => {
    const { landmarker, info } = await createLandmarker(model, delegate)
    return {
      info,
      detect(video, timeMs) {
        const r = landmarker.detectForVideo(video, timeMs)
        const first = r.landmarks?.[0]
        return first ? first.map((q) => ({ x: q.x, y: q.y, visibility: q.visibility })) : null
      },
      detectPose(source, timeMs) {
        return toResult(landmarker.detectForVideo(source, timeMs))
      },
      close() {
        landmarker.close()
        loadingLive.delete(key)
      },
    } satisfies PoseDetector
  })()
  loadingLive.set(key, p)
  p.catch(() => {
    loadingLive.delete(key)
  })
  return p
}

/**
 * Laufanalyse (docs/laufanalyse-app.md): dieselbe Erkennung mit Modellwahl,
 * für die Auswertung einer Videodatei Bild für Bild (runningMode VIDEO, die
 * Zeitstempel sind die echten Bildzeitpunkte des Videos). Heraus kommen die
 * 33 Punkte in Bildanteilen (0..1) mit Sichtbarkeit.
 *
 * Modell «full» (pose_landmarker_full.task, rund 9 MB, Apache 2.0) liegt wie
 * «lite» in public/models, nicht im Vorab-Zwischenspeicher und nicht im
 * Startpaket: geladen erst, wenn jemand die Laufanalyse öffnet.
 */
const loadingModel: Partial<Record<PoseModel, Promise<VideoPoseDetector>>> = {}

export function loadVideoPoseDetector(model: PoseModel): Promise<VideoPoseDetector> {
  const existing = loadingModel[model]
  if (existing) return existing
  const p = (async () => {
    const { landmarker, info } = await createLandmarker(model, 'auto')
    return {
      model,
      info,
      detect(source, timeMs) {
        const r = landmarker.detectForVideo(source, timeMs)
        const first = r.landmarks?.[0]
        return first ? first.map((q) => ({ x: q.x, y: q.y, visibility: q.visibility ?? 0 })) : null
      },
      detectPose(source, timeMs) {
        return toResult(landmarker.detectForVideo(source, timeMs))
      },
      close() {
        landmarker.close()
        delete loadingModel[model]
      },
    } satisfies VideoPoseDetector
  })()
  loadingModel[model] = p
  p.catch(() => {
    delete loadingModel[model]
  })
  return p
}
