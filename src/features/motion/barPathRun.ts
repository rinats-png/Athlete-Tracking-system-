import {
  analysisSize,
  analyzeBarPath,
  anchorFromTap,
  chooseAnchor,
  defaultRadiusRange,
  findPlates,
  PlateTracker,
  toGray,
  type Anchor,
  type BarPathResult,
  type PlateFit,
} from '@/domain/barPath'
import { eachFrame, frameAt, type VideoHandle } from '@/lib/videoFrames'

/**
 * Ablauf der Hantelweg-Auswertung: Bilder lesen (lib/videoFrames), rechnen
 * (domain/barPath). Zwischen den Bildern gibt der Leser die Hand ab, damit
 * die Oberfläche flüssig bleibt; die Rechnung je Bild ist klein (Suche nur im
 * Fenster um die Vorhersage).
 */

export interface BarPathRun {
  result: BarPathResult
  /** Standbild (erstes Bild) in Analysegröße für die Bahn darüber. */
  still: ImageData
  width: number
  height: number
  /** Die Scheibe wurde aus dem Tipp gewählt (sonst automatisch). */
  fromTap: boolean
  /** Ein Tipp war gesetzt, traf aber keine Scheibe. */
  tapMissed: boolean
  dropped: number
}

/** Analysegröße eines Videos (längere Seite 640 px). */
export const runSize = (h: VideoHandle) => analysisSize(h.width, h.height, 640)

/** Erstes Bild für die Vorschau und das Antippen. */
export async function firstFrame(h: VideoHandle): Promise<ImageData> {
  const { width, height } = runSize(h)
  return frameAt(h, 0, width, height)
}

/**
 * Kreise im ersten Bild, die als Scheibe in Frage kommen — zum Antippen
 * eingezeichnet (manuelle Zielwahl). Dieselbe Schwelle wie `anchorFromTap`.
 */
export function plateCandidates(still: ImageData, width: number, height: number): PlateFit[] {
  const [rMin, rMax] = defaultRadiusRange(width, height)
  return findPlates(toGray(still.data, width, height), rMin, rMax, null, 8).filter((f) => f.coverage >= 0.4)
}

const yieldToUi = () => new Promise<void>((r) => setTimeout(r, 0))

export async function runBarPath(
  h: VideoHandle,
  opts: { plateM: number; tap: { x: number; y: number } | null; signal?: AbortSignal; onProgress?: (fraction: number) => void },
): Promise<BarPathRun | null> {
  const { width, height } = runSize(h)
  const still = await frameAt(h, 0, width, height)
  let anchor: Anchor | null = null
  let tapMissed = false
  if (opts.tap) {
    anchor = anchorFromTap(toGray(still.data, width, height), opts.tap.x, opts.tap.y, 0)
    tapMissed = anchor == null
  }
  if (!anchor) {
    // Ohne (getroffenen) Tipp: Stichproben über das Video, gewählt wird der Kreis, der sich bewegt.
    const [rMin, rMax] = defaultRadiusRange(width, height)
    const samples: { t: number; fits: ReturnType<typeof findPlates> }[] = []
    const n = 10
    for (let k = 0; k < n; k++) {
      if (opts.signal?.aborted) return null
      const t = (k / (n - 1)) * Math.max(0, h.duration - 0.05)
      const img = await frameAt(h, t, width, height)
      samples.push({ t, fits: findPlates(toGray(img.data, width, height), rMin, rMax) })
      opts.onProgress?.(0.1 * ((k + 1) / n))
      await yieldToUi()
    }
    anchor = chooseAnchor(samples)
  }
  const tracker = new PlateTracker({ plateM: opts.plateM, anchor })
  const read = await eachFrame(
    h,
    width,
    height,
    async (t, img) => {
      tracker.step(t, toGray(img.data, width, height))
    },
    { signal: opts.signal, onProgress: (f) => opts.onProgress?.(0.1 + 0.9 * f) },
  )
  if (read.aborted) return null
  // Mit der Dauer des Videos: endet das Lesen vorher (Hintergrund, Decoder), gibt es einen Hinweis (R11 O3).
  const result = analyzeBarPath(tracker.finish(), { videoDurationS: h.duration })
  return { result, still, width, height, fromTap: !!opts.tap && !tapMissed, tapMissed, dropped: read.dropped }
}
