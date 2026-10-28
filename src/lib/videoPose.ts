import type { GaitPoint } from '@/domain/gait'
import type { VideoPoseDetector } from '@/lib/pose'

/**
 * Ein Video Bild für Bild durch die Posenerkennung (Laufanalyse,
 * docs/laufanalyse-app.md).
 *
 * ZEITSTEMPEL: Wo der Browser `requestVideoFrameCallback` kennt, kommt jeder
 * Zeitpunkt aus `mediaTime` des tatsächlich gezeigten Bildes – das ist der
 * Zeitstempel in der Datei, auch bei variabler Bildrate. Das Video wird dafür
 * nach jedem Bild angehalten, ausgewertet und weitergespielt; übersprungene
 * Bilder zählt `presentedFrames` mit. Ohne diese Schnittstelle wird in festen
 * Schritten gesucht (1/30 s); die Zeitpunkte sind dann die gesuchten, nicht die
 * der Bilder – die Auswertung sagt das und lässt Kontaktzeit und Fußaufsatz weg.
 *
 * DATENSCHUTZ: Das Video ist eine lokale Datei (Objekt-URL). Nichts davon wird
 * hochgeladen oder gespeichert; heraus kommen nur Punktfolgen im Speicher.
 */
export interface VideoPoses {
  t: number[]
  frames: GaitPoint[][]
  timing: 'frame' | 'seek'
  /** Bilder, die beim Abspielen übersprungen wurden */
  dropped: number
  width: number
  height: number
}

export const VIDEO_MAX_SECONDS = 15
const SEEK_STEP = 1 / 30
const STALL_MS = 4000

type FrameMeta = { mediaTime: number; presentedFrames: number }
type VideoWithFrames = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: (now: number, meta: FrameMeta) => void) => number
}

function waitFor(video: HTMLVideoElement, event: string, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const done = () => {
      video.removeEventListener(event, done)
      video.removeEventListener('error', fail)
      resolve()
    }
    const fail = () => {
      video.removeEventListener(event, done)
      video.removeEventListener('error', fail)
      reject(new Error('unreadable'))
    }
    video.addEventListener(event, done)
    video.addEventListener('error', fail)
    signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')), { once: true })
  })
}

/** Bereitet ein Videoelement mit der Datei vor; die Objekt-URL gibt `release` frei. */
export async function openVideo(video: HTMLVideoElement, file: File, signal?: AbortSignal): Promise<() => void> {
  const url = URL.createObjectURL(file)
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  const ready = waitFor(video, 'loadeddata', signal)
  video.src = url
  try {
    await ready
  } catch (e) {
    URL.revokeObjectURL(url)
    throw e
  }
  return () => {
    video.pause()
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
}

export async function readVideoPoses(
  video: HTMLVideoElement,
  detector: VideoPoseDetector,
  opts: { maxSeconds?: number; onProgress?: (share: number) => void; signal?: AbortSignal } = {},
): Promise<VideoPoses> {
  const end = Math.min(Number.isFinite(video.duration) ? video.duration : Infinity, opts.maxSeconds ?? VIDEO_MAX_SECONDS)
  const width = video.videoWidth
  const height = video.videoHeight
  const out: VideoPoses = { t: [], frames: [], timing: 'frame', dropped: 0, width, height }
  const push = (tSec: number, pts: ReturnType<VideoPoseDetector['detect']>) => {
    if (!pts) return
    out.t.push(tSec)
    out.frames.push(pts.map((p) => ({ x: p.x * width, y: p.y * height, v: p.visibility })))
  }
  const v = video as VideoWithFrames
  if (typeof v.requestVideoFrameCallback === 'function') {
    video.currentTime = 0
    await new Promise<void>((resolve, reject) => {
      let lastPresented: number | null = null
      let lastMs = -Infinity
      let stall = 0
      const finish = () => {
        window.clearTimeout(stall)
        video.removeEventListener('ended', finish)
        video.pause()
        resolve()
      }
      const watch = () => {
        window.clearTimeout(stall)
        stall = window.setTimeout(finish, STALL_MS)
      }
      const onFrame = (_now: number, meta: FrameMeta) => {
        video.pause()
        if (opts.signal?.aborted) {
          window.clearTimeout(stall)
          reject(new DOMException('aborted', 'AbortError'))
          return
        }
        if (lastPresented != null && meta.presentedFrames - lastPresented > 1) out.dropped += meta.presentedFrames - lastPresented - 1
        lastPresented = meta.presentedFrames
        const ms = meta.mediaTime * 1000
        // Die Erkennung verlangt streng steigende Zeitstempel; doppelte Bilder fallen weg
        if (ms > lastMs) {
          try {
            push(meta.mediaTime, detector.detect(video, ms))
          } catch (e) {
            window.clearTimeout(stall)
            reject(e)
            return
          }
          lastMs = ms
        }
        opts.onProgress?.(Math.min(1, meta.mediaTime / end))
        if (meta.mediaTime >= end || video.ended) {
          finish()
          return
        }
        watch()
        v.requestVideoFrameCallback?.(onFrame)
        void video.play().catch(finish)
      }
      video.addEventListener('ended', finish)
      watch()
      v.requestVideoFrameCallback?.(onFrame)
      video.play().catch(reject)
    })
    return out
  }
  out.timing = 'seek'
  const limit = Number.isFinite(end) ? end : VIDEO_MAX_SECONDS
  for (let ts = 0; ts < limit; ts += SEEK_STEP) {
    if (opts.signal?.aborted) throw new DOMException('aborted', 'AbortError')
    const seeked = waitFor(video, 'seeked', opts.signal)
    video.currentTime = ts
    await seeked
    push(video.currentTime, detector.detect(video, video.currentTime * 1000))
    opts.onProgress?.(ts / limit)
  }
  return out
}
