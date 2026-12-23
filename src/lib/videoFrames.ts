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
 *    nach jedem Bild an, bis die Rechnung fertig ist; so gehen keine Bilder
 *    verloren und die Oberfläche bleibt flüssig. Fehlen trotzdem Bilder
 *    (`presentedFrames` springt), wird langsamer abgespielt.
 *  - sonst Suchen in festen Schritten (`seek`), 30 Bilder je Sekunde.
 *
 * Für den Bild-Rückruf sollte das `<video>` sichtbar im Dokument hängen:
 * Browser stellen Bilder eines losgelösten oder unsichtbaren Videos teils
 * nicht dar (dann kommt kein Rückruf, und der Wächter beendet das Lesen).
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
  /** Vor dem Ende des Videos war Schluss (Stillstand, App im Hintergrund): gelesen ist nur der Teil davor. */
  early: boolean
}

type FrameMeta = { mediaTime: number; presentedFrames: number }

/** Ältere Browser kennen den Bild-Rückruf nicht (die DOM-Typen setzen ihn voraus). */
const hasFrameCallback = (v: HTMLVideoElement): boolean => typeof (v as { requestVideoFrameCallback?: unknown }).requestVideoFrameCallback === 'function'

/**
 * Abspielen; `failed` nur, wenn der Browser es wirklich verweigert.
 *
 * DER FEHLER, DEN DAS BEHEBT: Kommt ein Bild, bevor `play()` bestätigt ist,
 * hält das Lesen an, und der Browser lehnt das schwebende `play()` mit
 * AbortError ab. Das galt als Lesefehler oder als Ende des Videos: «nicht
 * lesbar», oder ein fertiges Ergebnis aus den ersten paar Bildern.
 */
export function playVideo(video: HTMLVideoElement, failed: (e: unknown) => void): void {
  video.play().catch((e: unknown) => {
    if ((e as { name?: string } | null)?.name !== 'AbortError') failed(e)
  })
}

function once(target: EventTarget, ok: string, timeoutMs: number, fail = 'error'): Promise<void> {
  return new Promise((resolve, reject) => {
    const done = () => {
      clearTimeout(timer)
      target.removeEventListener(ok, onOk)
      target.removeEventListener(fail, onFail)
    }
    const onOk = () => {
      done()
      resolve()
    }
    const onFail = () => {
      done()
      reject(new Error(fail))
    }
    const timer = setTimeout(() => {
      done()
      reject(new Error('timeout'))
    }, timeoutMs)
    target.addEventListener(ok, onOk)
    target.addEventListener(fail, onFail)
  })
}

/** Datei öffnen (nur lokal). Wirft, wenn der Browser das Format nicht abspielen kann. */
export async function openVideoFile(file: Blob): Promise<VideoHandle> {
  const url = URL.createObjectURL(file)
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  video.setAttribute('playsinline', '')
  video.src = url
  try {
    await once(video, 'loadeddata', 15000)
    if (!Number.isFinite(video.duration)) {
      // WebM aus MediaRecorder trägt oft keine Dauer: ans Ende springen, dann ist sie bekannt.
      const known = once(video, 'durationchange', 5000).catch(() => undefined)
      video.currentTime = 1e101
      await known
      const back = once(video, 'seeked', 5000).catch(() => undefined)
      video.currentTime = 0
      await back
    }
    if (!video.videoWidth || !video.videoHeight) throw new Error('no video track')
  } catch (e) {
    // Decoder gleich freigeben, nicht erst bei der Speicherbereinigung (R12.16)
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
    throw e
  }
  return {
    video,
    url,
    width: video.videoWidth,
    height: video.videoHeight,
    duration: Number.isFinite(video.duration) ? video.duration : 0,
    close: () => {
      video.pause()
      video.remove()
      video.removeAttribute('src')
      video.load()
      URL.revokeObjectURL(url)
    },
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
export async function frameAt(handle: VideoHandle, t: number, width: number, height: number): Promise<ImageData> {
  const { video } = handle
  video.pause()
  const target = Math.max(0, Math.min(t, Math.max(0, handle.duration - 0.001)))
  if (Math.abs(video.currentTime - target) > 1e-4 || video.readyState < 2) {
    const seeked = once(video, 'seeked', 8000)
    video.currentTime = target
    await seeked
  }
  return frameGrabber(video, width, height)()
}

/**
 * Jedes Bild des Videos der Reihe nach. `onFrame` darf asynchron sein; das
 * Video wartet. Abbruch über `signal`.
 */
export async function eachFrame(
  handle: VideoHandle,
  width: number,
  height: number,
  onFrame: (t: number, image: ImageData, index: number) => void | Promise<void>,
  opts: { signal?: AbortSignal; onProgress?: (fraction: number) => void } = {},
): Promise<ReadResult> {
  const { video } = handle
  const grab = frameGrabber(video, width, height)
  const duration = handle.duration
  if (!hasFrameCallback(video)) {
    // Ausweg ohne Bild-Rückruf: feste Schritte.
    const step = 1 / 30
    let n = 0
    for (let t = 0; t < duration; t += step) {
      if (opts.signal?.aborted) return { frames: n, dropped: 0, method: 'seek', aborted: true, early: false }
      const seeked = once(video, 'seeked', 8000)
      video.currentTime = t
      await seeked
      await onFrame(video.currentTime, grab(), n++)
      opts.onProgress?.(duration ? t / duration : 0)
    }
    return { frames: n, dropped: 0, method: 'seek', aborted: false, early: false }
  }

  video.pause()
  if (video.currentTime !== 0) {
    const seeked = once(video, 'seeked', 8000)
    video.currentTime = 0
    await seeked
  }
  let rate = 1
  video.playbackRate = rate
  return new Promise<ReadResult>((resolve, reject) => {
    let frames = 0
    let dropped = 0
    let lastPresented = -1
    let lastTime = -Infinity
    let busy = false
    let ended = false
    let finished = false
    let watchdog: ReturnType<typeof setTimeout> | null = null
    // Angemeldeten Bild-Rückruf beim Ende abmelden: sonst hält das Video ihn
    // und mit ihm das Canvas fest, obwohl kein Bild mehr kommt (R12.16).
    let pending: number | null = null
    const next = () => {
      pending = video.requestVideoFrameCallback(onVideoFrame)
    }
    const cleanup = () => {
      finished = true
      if (pending != null) video.cancelVideoFrameCallback?.(pending)
      pending = null
      if (watchdog) clearTimeout(watchdog)
      video.removeEventListener('ended', onEnded)
      opts.signal?.removeEventListener('abort', onAbort)
    }
    const finish = (aborted = false) => {
      if (finished) return
      cleanup()
      video.pause()
      resolve({ frames, dropped, method: 'frameCallback', aborted, early: !aborted && lastTime < duration - 0.25 })
    }
    const fail = (e: unknown) => {
      if (finished) return
      cleanup()
      reject(e)
    }
    // Abbruch sofort, nicht erst beim nächsten Bild (R12.16): wird der Bildschirm
    // verlassen, schliesst er das Video, und es kommt kein Bild mehr. Ohne das
    // lief das Lesen bis zum Wächter weiter (4 s), hielt Video, Canvas und Bilder
    // fest und meldete danach ein «fertiges» Teilergebnis statt eines Abbruchs.
    const onAbort = () => finish(true)
    const arm = () => {
      if (watchdog) clearTimeout(watchdog)
      // Kommt mehrere Sekunden kein Bild mehr (Ende ohne «ended», Decoder hängt), ist Schluss.
      watchdog = setTimeout(() => finish(), 4000)
    }
    const onEnded = () => {
      ended = true
      if (!busy) finish()
    }
    const onVideoFrame = async (_now: number, meta: FrameMeta) => {
      pending = null
      if (finished) return
      video.pause()
      if (watchdog) clearTimeout(watchdog)
      busy = true
      try {
        if (meta.mediaTime > lastTime) {
          if (lastPresented >= 0 && meta.presentedFrames > lastPresented + 1) {
            dropped += meta.presentedFrames - lastPresented - 1
            if (rate > 0.125) {
              rate /= 2
              video.playbackRate = rate
            }
          }
          lastPresented = meta.presentedFrames
          lastTime = meta.mediaTime
          await onFrame(meta.mediaTime, grab(), frames++)
          opts.onProgress?.(duration ? meta.mediaTime / duration : 0)
        }
      } catch (e) {
        fail(e)
        return
      } finally {
        busy = false
      }
      if (opts.signal?.aborted) return finish(true)
      if (ended || video.ended || (duration && meta.mediaTime >= duration - 1e-3)) return finish()
      next()
      arm()
      playVideo(video, () => finish())
    }
    if (opts.signal?.aborted) return finish(true)
    opts.signal?.addEventListener('abort', onAbort, { once: true })
    video.addEventListener('ended', onEnded)
    next()
    arm()
    playVideo(video, fail)
  })
}
