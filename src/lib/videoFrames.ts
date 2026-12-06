/**
 * Videobilder auf dem Gerät lesen — gemeinsamer Leser für Auswertungen aus
 * einem aufgenommenen oder gewählten Video (zuerst der Hantelweg, E3).
 *
 * Nichts verlässt das Gerät: die Datei wird als `blob:`-Adresse in ein
 * unsichtbares `<video>` geladen, jedes Bild auf ein Canvas in Analysegröße
 * gezeichnet und als `ImageData` weitergereicht. Gespeichert wird nichts.
 *
 * Zeitstempel kommen aus dem Video selbst:
 *  - `requestVideoFrameCallback` (Chrome, Safari ab 15.4, Firefox ab 132):
 *    `mediaTime` je dargestelltem Bild. Das Video läuft verlangsamt und hält
 *    nach jedem Rückruf an, bis die Rechnung fertig ist. Übersprungene
 *    Präsentationen bleiben über `presentedFrames` sichtbar, und das Video
 *    wird bei solchen Lücken langsamer abgespielt.
 *  - sonst Suchen in festen Schritten (`seek`), 30 Bilder je Sekunde.
 *
 * Für den Bild-Rückruf sollte das `<video>` sichtbar im Dokument hängen:
 * Browser stellen Bilder eines losgelösten oder unsichtbaren Videos teils
 * nicht dar (dann wird die Auswertung mit einem Fehler beendet).
 */

export interface VideoHandle {
  video: HTMLVideoElement
  url: string
  width: number
  height: number
  duration: number
  close: () => void
}

export interface ReadResult {
  frames: number
  dropped: number
  method: 'frameCallback' | 'seek'
  aborted: boolean
}

type FrameMeta = { mediaTime: number; presentedFrames: number }

/** Ältere Browser kennen den Bild-Rückruf nicht (die DOM-Typen setzen ihn voraus). */
const hasFrameCallback = (v: HTMLVideoElement): boolean => typeof (v as { requestVideoFrameCallback?: unknown }).requestVideoFrameCallback === 'function'

function once(target: EventTarget, ok: string, timeoutMs: number, signal?: AbortSignal): Promise<void> {
  signal?.throwIfAborted()
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer)
      target.removeEventListener(ok, onOk)
      target.removeEventListener('error', onError)
      signal?.removeEventListener('abort', onAbort)
    }
    const onOk = () => { cleanup(); resolve() }
    const onError = () => { cleanup(); reject(new Error('unreadable')) }
    const onAbort = () => { cleanup(); reject(signal?.reason) }
    const timer = setTimeout(onError, timeoutMs)
    target.addEventListener(ok, onOk)
    target.addEventListener('error', onError)
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

async function seek(video: HTMLVideoElement, time: number, signal?: AbortSignal): Promise<void> {
  signal?.throwIfAborted()
  if (!video.seeking && video.readyState >= 2 && Math.abs(video.currentTime - time) <= 1e-4) return
  const seeking = once(video, 'seeked', 8000, signal)
  video.currentTime = time
  await seeking
}

/** Öffnet eine lokale Datei in einem vorhandenen oder freien Videoelement. */
export async function openVideoFile(file: Blob, { video = document.createElement('video'), signal }: { video?: HTMLVideoElement; signal?: AbortSignal } = {}): Promise<VideoHandle> {
  signal?.throwIfAborted()
  const url = URL.createObjectURL(file)
  const close = () => {
    if (video.getAttribute('src') === url) {
      video.pause()
      video.removeAttribute('src')
      video.load()
    }
    URL.revokeObjectURL(url)
  }
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  try {
    const ready = once(video, 'loadeddata', 15000, signal)
    video.src = url
    await ready
    if (!video.videoWidth || !video.videoHeight) throw new Error('no video track')
    if (!Number.isFinite(video.duration)) {
      // WebM aus MediaRecorder trägt teils erst nach dem Sprung ans Ende eine Dauer.
      const known = once(video, 'durationchange', 5000, signal).catch(() => undefined)
      video.currentTime = 1e101
      await known
      await seek(video, 0, signal)
    }
    return { video, url, width: video.videoWidth, height: video.videoHeight, duration: Number.isFinite(video.duration) ? video.duration : 0, close }
  } catch (error) {
    close()
    throw error
  }
}

/** Canvas in Analysegröße; liefert das aktuelle Videobild als ImageData. */
export function frameGrabber(video: HTMLVideoElement, width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('canvas')
  return () => {
    ctx.drawImage(video, 0, 0, width, height)
    return ctx.getImageData(0, 0, width, height)
  }
}

/** Ein Bild zu einem Zeitpunkt (Suchen). */
export async function frameAt(handle: VideoHandle, t: number, width: number, height: number, signal?: AbortSignal): Promise<ImageData> {
  const { video } = handle
  video.pause()
  const target = Math.max(0, Math.min(t, Math.max(0, handle.duration - 0.001)))
  await seek(video, target, signal)
  return frameGrabber(video, width, height)()
}

type FrameReadOptions = { signal?: AbortSignal; onProgress?: (fraction: number) => void; maxSeconds?: number }

export function eachFrame(
  handle: VideoHandle,
  width: number,
  height: number,
  onFrame: (t: number, image: ImageData, index: number) => void | Promise<void>,
  opts: FrameReadOptions = {},
): Promise<ReadResult> {
  const grab = frameGrabber(handle.video, width, height)
  return readFrames(handle, (t, index) => onFrame(t, grab(), index), opts)
}

/** Gemeinsamer Decoder-Takt für Bild- und Pose-Auswertung. Zeit in Sekunden der Datei. */
export async function readFrames(
  { video, duration }: VideoHandle,
  onFrame: (mediaSeconds: number, index: number) => void | Promise<void>,
  { signal, onProgress, maxSeconds }: FrameReadOptions = {},
): Promise<ReadResult> {
  const method = hasFrameCallback(video) ? 'frameCallback' : 'seek'
  const end = Math.min(duration || Infinity, maxSeconds ?? Infinity)
  let frames = 0
  let dropped = 0
  const result = (aborted: boolean): ReadResult => ({ frames, dropped, method, aborted })
  const progress = (time: number) => {
    if (Number.isFinite(end) && end > 0) onProgress?.(Math.min(1, time / end))
  }
  try {
    video.pause()
    await seek(video, 0, signal)
    if (method === 'seek') {
      if (!Number.isFinite(end)) throw new Error('unknown duration')
      for (let time = 0; time < end; time += 1 / 30) {
        await seek(video, time, signal)
        await onFrame(time, frames++)
        progress(time)
      }
      return result(Boolean(signal?.aborted))
    }
  } catch (error) {
    if (signal?.aborted) return result(true)
    throw error
  }
  let rate = 1
  let canSlow = true
  video.playbackRate = rate
  return new Promise<ReadResult>((resolve, reject) => {
    let lastPresented: number | null = null
    let lastTime = -Infinity
    let busy = false
    let ended = false
    let finished = false
    let frameId: number | undefined
    let watchdog: ReturnType<typeof setTimeout> | undefined
    const cleanup = () => {
      finished = true
      clearTimeout(watchdog)
      if (frameId != null) video.cancelVideoFrameCallback?.(frameId)
      video.removeEventListener('ended', onEnded)
      video.removeEventListener('error', onError)
      signal?.removeEventListener('abort', onAbort)
      video.pause()
    }
    const finish = (aborted = false) => {
      if (finished) return
      cleanup()
      resolve(result(aborted))
    }
    const fail = (error: unknown) => {
      if (finished) return
      cleanup()
      reject(error)
    }
    const onEnded = () => {
      ended = true
      if (!busy) finish()
    }
    const onError = () => fail(new Error('unreadable'))
    const onAbort = () => finish(true)
    const schedule = () => {
      frameId = video.requestVideoFrameCallback(onVideoFrame)
      watchdog = setTimeout(() => fail(new Error('decoder stalled')), 4000)
      void video.play().catch(fail)
    }
    const onVideoFrame = async (_now: number, meta: FrameMeta) => {
      if (finished) return
      frameId = undefined
      // Ein erneut präsentiertes Bild darf weder den Takt anhalten noch den
      // Wächter verlängern. Manche Decoder liefern es nach jeder Spielpause.
      if (meta.mediaTime <= lastTime) {
        if (ended || video.ended) finish()
        else frameId = video.requestVideoFrameCallback(onVideoFrame)
        return
      }
      video.pause()
      clearTimeout(watchdog)
      if (meta.mediaTime > end) return finish()
      busy = true
      try {
        if (lastPresented != null && meta.presentedFrames > lastPresented + 1) {
          dropped += meta.presentedFrames - lastPresented - 1
          if (canSlow && rate > 0.125) {
            try {
              video.playbackRate = rate / 2
              rate = video.playbackRate
            } catch {
              // Einige Decoder unterstützen niedrige Raten nicht. Die Lücken bleiben gezählt.
              canSlow = false
            }
          }
        }
        lastPresented = meta.presentedFrames
        lastTime = meta.mediaTime
        await onFrame(meta.mediaTime, frames++)
        progress(meta.mediaTime)
      } catch (error) {
        fail(error)
        return
      } finally {
        busy = false
      }
      if (finished) return
      if (ended || video.ended || meta.mediaTime >= end) finish()
      else schedule()
    }
    if (signal?.aborted) return finish(true)
    video.addEventListener('ended', onEnded)
    video.addEventListener('error', onError)
    signal?.addEventListener('abort', onAbort, { once: true })
    schedule()
  })
}
