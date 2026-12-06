import type { GaitPoint } from '@/domain/gait'
import type { VideoPoseDetector } from '@/lib/pose'
import { readFrames, type VideoHandle } from '@/lib/videoFrames'

export interface VideoPoses {
  t: number[]
  frames: GaitPoint[][]
  timing: 'frame' | 'seek'
  /** Alle ausgewerteten Bilder, auch wenn keine Person erkannt wurde. */
  processed: number
  /** Übersprungene Präsentationen laut Browser. Bei der Suchabtastung unbekannt. */
  dropped: number
}

export const VIDEO_MAX_SECONDS = 15

/** Nutzt den Decoder-Takt wie Hantelweg. Körperpunkte bleiben im Arbeitsspeicher. */
export async function readVideoPoses(
  handle: VideoHandle,
  detector: VideoPoseDetector,
  opts: { maxSeconds?: number; onProgress?: (share: number) => void; signal?: AbortSignal } = {},
): Promise<VideoPoses> {
  const { video, width, height } = handle
  const t: number[] = []
  const frames: GaitPoint[][] = []
  const read = await readFrames(handle, (seconds) => {
    const points = detector.detect(video, seconds * 1000)
    if (!points) return
    t.push(seconds)
    frames.push(points.map((p) => ({ x: p.x * width, y: p.y * height, v: p.visibility })))
  }, { ...opts, maxSeconds: opts.maxSeconds ?? VIDEO_MAX_SECONDS })
  opts.signal?.throwIfAborted()
  return { t, frames, timing: read.method === 'seek' ? 'seek' : 'frame', processed: read.frames, dropped: read.dropped }
}
