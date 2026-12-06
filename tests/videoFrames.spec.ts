import { expect, test } from '@playwright/test'
import { readFrames, type VideoHandle } from '../src/lib/videoFrames'

class VideoFixture extends EventTarget {
  readyState = 2
  seeking = false
  ended = false
  playbackRate = 1
  private time = 0

  get currentTime() { return this.time }
  set currentTime(time: number) {
    if (this.time === time) return
    this.time = time
    queueMicrotask(() => this.dispatchEvent(new Event('seeked')))
  }
  pause() {}
  async play() {}

  handle(duration: number): VideoHandle {
    return { video: this as unknown as HTMLVideoElement, url: '', width: 640, height: 360, duration, close: () => {} }
  }
}

class CallbackVideo extends VideoFixture {
  private nextId = 0
  private frame: VideoFrameRequestCallback | undefined
  cancellations: number[] = []

  requestVideoFrameCallback(callback: VideoFrameRequestCallback) {
    this.frame = callback
    return this.nextId++
  }
  cancelVideoFrameCallback(id: number) {
    this.frame = undefined
    this.cancellations.push(id)
  }
  async show(mediaTime: number, presentedFrames: number) {
    expect(this.frame).toBeDefined()
    const fn = this.frame
    this.frame = undefined
    fn?.(0, { mediaTime, presentedFrames } as VideoFrameCallbackMetadata)
    await Promise.resolve()
  }
}

test('Seek-Fallback verarbeitet auch Bild Null und markiert die Zeitbasis', async () => {
  const video = new VideoFixture()
  const times: number[] = []
  const read = await readFrames(video.handle(0.08), (t) => { times.push(t) })
  expect(times).toEqual([0, 1 / 30, 2 / 30])
  expect(read).toEqual({ method: 'seek', frames: 3, dropped: 0, aborted: false })
})

test('Bildrückruf nutzt Medienzeit und zählt übersprungene Präsentationen separat', async () => {
  const video = new CallbackVideo()
  const times: number[] = []
  const pending = readFrames(video.handle(1), (t) => { times.push(t) })
  await Promise.resolve()
  await video.show(0, 1)
  await video.show(0.041, 4)
  await video.show(0.088, 5)
  video.ended = true
  video.dispatchEvent(new Event('ended'))
  expect(times).toEqual([0, 0.041, 0.088])
  expect(await pending).toEqual({ method: 'frameCallback', frames: 3, dropped: 2, aborted: false })
})

test('Decoderfehler liefert keine erfolgreiche Teilauswertung', async () => {
  const video = new CallbackVideo()
  const pending = readFrames(video.handle(1), () => {})
  await Promise.resolve()
  await video.show(0.1, 1)
  video.dispatchEvent(new Event('error'))
  await expect(pending).rejects.toThrow('unreadable')
  expect(video.cancellations).toEqual([1])
})

test('Abbruch wartet nicht auf ein Bild und meldet das Ergebnis als abgebrochen', async () => {
  const video = new CallbackVideo()
  const control = new AbortController()
  const pending = readFrames(video.handle(1), () => {}, { signal: control.signal })
  await Promise.resolve()
  control.abort()
  expect(await pending).toEqual({ method: 'frameCallback', frames: 0, dropped: 0, aborted: true })
  expect(video.cancellations).toEqual([0])
})

test('Stillstehender Decoder beendet die Auswertung mit Fehler statt mit Teilergebnis', async () => {
  const video = new CallbackVideo()
  const pending = readFrames(video.handle(1), () => {})
  await Promise.resolve()
  await video.show(0.1, 1)
  await video.show(0.1, 1)
  await expect(pending).rejects.toThrow('decoder stalled')
  expect(video.cancellations).toEqual([2])
})
