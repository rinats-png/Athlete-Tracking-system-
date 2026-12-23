import type { GaitPoint } from '@/domain/gait'
import type { VideoPoseDetector } from '@/lib/pose'
import { playVideo } from './videoFrames'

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
 * UNTERBRECHUNG (R11.9 O3): Geht die App in den Hintergrund, liefert der
 * Browser keine Bilder mehr. Das Lesen wartet dann, statt nach 4 s Stillstand
 * still mit einem Teilvideo zu enden, und läuft beim Zurückkehren weiter.
 * Endet es trotzdem vor dem Ende (Stillstand im Vordergrund), steht das in
 * `interrupted` mit der gelesenen Medienzeit — die Auswertung sagt es.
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
  /** Gelesene Bilder ohne erkannte Person (R12.10, Zeitbasis) */
  withoutPerson: number
  /** Vorzeitig beendet (Stillstand), statt bis zum Ende bzw. bis `maxSeconds` gelesen (R11.9 O3) */
  interrupted: boolean
  /** Bis zu dieser Medienzeit wurde gelesen, s */
  readUntil: number
  /** Auszuwertende Länge: Videodauer, höchstens `maxSeconds`, s */
  targetSeconds: number
  /** Wie oft die App beim Lesen im Hintergrund war (das Lesen hat gewartet) */
  hiddenPauses: number
  width: number
  height: number
}

export const VIDEO_MAX_SECONDS = 15
const SEEK_STEP = 1 / 30
const STALL_MS = 4000

/**
 * Zeitachse der Erkennung über alle Videos einer Sitzung (R12.16).
 *
 * Der Detektor ist ein Einzelstück (`loadVideoPoseDetector`) und verlangt im
 * Videomodus streng steigende Zeitstempel — auch über Videos hinweg. Jedes
 * Video beginnt aber bei 0 s: ab der zweiten Auswertung einer Sitzung meldete
 * die Erkennung «Packet timestamp mismatch», blieb im Fehlerzustand, und jede
 * weitere Lauf- oder Sprunganalyse endete bis zum Neuladen mit «Video nicht
 * lesbar». Jede Lesung bekommt deshalb einen Versatz hinter den letzten
 * Zeitstempel (mit einer Sekunde Abstand, wie ein Schnitt); innerhalb eines
 * Videos bleiben die Abstände die echten, und die erste Lesung rechnet wie
 * bisher ab 0.
 */
const lastStamp = new WeakMap<VideoPoseDetector, number>()
const CUT_MS = 1000
export function detectorClock(detector: VideoPoseDetector): (mediaMs: number) => number {
  const before = lastStamp.get(detector)
  const offset = before == null ? 0 : before + CUT_MS
  return (mediaMs) => {
    const t = offset + mediaMs
    lastStamp.set(detector, Math.max(lastStamp.get(detector) ?? -Infinity, t))
    return t
  }
}

/** Die Erkennung ist ausgefallen; das Video selbst ist lesbar. */
export class DetectionFailed extends Error {}

/**
 * Erkennung eines Bildes; scheitert sie, wird der Detektor verworfen (R12.16):
 * sein Graph bleibt sonst im Fehlerzustand, und jede weitere Auswertung der
 * Sitzung scheitert mit. Der nächste Aufruf von `loadVideoPoseDetector` lädt neu.
 */
export function detectOrDiscard(detector: VideoPoseDetector, source: HTMLVideoElement, timeMs: number) {
  try {
    return detector.detect(source, timeMs)
  } catch (e) {
    try {
      detector.close()
    } catch {
      // schon geschlossen
    }
    throw new DetectionFailed(e instanceof Error ? e.message : 'detection failed', { cause: e })
  }
}

type FrameMeta = { mediaTime: number; presentedFrames: number }
type VideoWithFrames = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: (now: number, meta: FrameMeta) => void) => number
  cancelVideoFrameCallback?: (id: number) => void
}

function waitFor(video: HTMLVideoElement, event: string, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    // Alle drei Wege räumen alle drei Hörer ab (R12.16): sonst blieb je gesuchtem
    // Bild ein Abbruch-Hörer am Signal hängen, und nach einem Abbruch hingen
    // `seeked`/`error` weiter am Videoelement.
    const off = () => {
      video.removeEventListener(event, done)
      video.removeEventListener('error', fail)
      signal?.removeEventListener('abort', aborted)
    }
    const done = () => {
      off()
      resolve()
    }
    const fail = () => {
      off()
      reject(new Error('unreadable'))
    }
    const aborted = () => {
      off()
      reject(new DOMException('aborted', 'AbortError'))
    }
    if (signal?.aborted) return aborted()
    video.addEventListener(event, done)
    video.addEventListener('error', fail)
    signal?.addEventListener('abort', aborted, { once: true })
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
  const out: VideoPoses = { t: [], frames: [], timing: 'frame', dropped: 0, withoutPerson: 0, interrupted: false, readUntil: 0, targetSeconds: end, hiddenPauses: 0, width, height }
  const push = (tSec: number, pts: ReturnType<VideoPoseDetector['detect']>) => {
    out.readUntil = Math.max(out.readUntil, tSec)
    if (!pts) {
      out.withoutPerson++
      return
    }
    out.t.push(tSec)
    out.frames.push(pts.map((p) => ({ x: p.x * width, y: p.y * height, v: p.visibility })))
  }
  const v = video as VideoWithFrames
  const clock = detectorClock(detector)
  if (typeof v.requestVideoFrameCallback === 'function') {
    video.currentTime = 0
    await new Promise<void>((resolve, reject) => {
      let lastPresented: number | null = null
      let lastMs = -Infinity
      let stall = 0
      let hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden'
      // Angemeldeter Bild-Rückruf: endet das Lesen über «ended», Stillstand oder Abbruch, bleibt er
      // sonst am Video hängen und hält Ergebnis, Erkennung und Video fest (R12.19e, Belastungstest).
      let frameId: number | null = null
      const requestFrame = () => {
        frameId = v.requestVideoFrameCallback?.(onFrame) ?? null
      }
      const onVisibility = () => {
        hidden = document.visibilityState === 'hidden'
        if (hidden) {
          // Im Hintergrund kommen keine Bilder: nicht als Stillstand werten
          window.clearTimeout(stall)
          out.hiddenPauses++
        } else {
          watch()
          void video.play().catch(() => undefined)
        }
      }
      const cleanup = () => {
        window.clearTimeout(stall)
        if (frameId != null) v.cancelVideoFrameCallback?.(frameId)
        frameId = null
        video.removeEventListener('ended', ended)
        document.removeEventListener('visibilitychange', onVisibility)
        opts.signal?.removeEventListener('abort', onAbort)
      }
      const finish = () => {
        cleanup()
        video.pause()
        resolve()
      }
      const ended = () => finish()
      const stalled = () => {
        // Stillstand vor dem Ende: das Ergebnis beruht auf einem Teilvideo
        if (out.readUntil < end - 0.25) out.interrupted = true
        finish()
      }
      const watch = () => {
        window.clearTimeout(stall)
        if (!hidden) stall = window.setTimeout(stalled, STALL_MS)
      }
      // Abbruch auch, während im Hintergrund kein Bild kommt
      const onAbort = () => {
        cleanup()
        video.pause()
        reject(new DOMException('aborted', 'AbortError'))
      }
      if (opts.signal?.aborted) return onAbort()
      document.addEventListener('visibilitychange', onVisibility)
      opts.signal?.addEventListener('abort', onAbort, { once: true })
      const onFrame = (_now: number, meta: FrameMeta) => {
        frameId = null
        video.pause()
        if (opts.signal?.aborted) {
          cleanup()
          reject(new DOMException('aborted', 'AbortError'))
          return
        }
        if (lastPresented != null && meta.presentedFrames - lastPresented > 1) out.dropped += meta.presentedFrames - lastPresented - 1
        lastPresented = meta.presentedFrames
        const ms = meta.mediaTime * 1000
        // Die Erkennung verlangt streng steigende Zeitstempel; doppelte Bilder fallen weg
        if (ms > lastMs) {
          try {
            push(meta.mediaTime, detectOrDiscard(detector, video, clock(ms)))
          } catch (e) {
            cleanup()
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
        requestFrame()
        // Im Hintergrund verweigert der Browser das Abspielen: dann warten
        playVideo(video, () => (hidden ? undefined : stalled()))
      }
      video.addEventListener('ended', ended)
      watch()
      requestFrame()
      playVideo(video, (e) => {
        cleanup()
        reject(e)
      })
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
    push(video.currentTime, detectOrDiscard(detector, video, clock(video.currentTime * 1000)))
    opts.onProgress?.(ts / limit)
  }
  return out
}
