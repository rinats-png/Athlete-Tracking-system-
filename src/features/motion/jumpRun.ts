import type { GaitPoint } from '@/domain/gait'
import { JUMP_MAX_FRAMES } from '@/domain/jump'
import type { VideoPoseDetector } from '@/lib/pose'
import { eachFrame, frameAt, type VideoHandle } from '@/lib/videoFrames'
import { DetectionFailed, detectOrDiscard, detectorClock } from '@/lib/videoPose'

/**
 * Ablauf der Sprungauswertung (R12.12): jedes Bild des Videos lesen
 * (lib/videoFrames, Zeitstempel aus dem Bild selbst), Körperpunkte schätzen
 * (lib/pose), rechnen in domain/jump.
 *
 * Anders als die Laufanalyse behält der Leser JEDES gelesene Bild mit seinem
 * Zeitstempel, auch ohne erkannte Person: die Zeitbasis (echte Bildrate,
 * Lücken) und die Handkorrektur brauchen alle Bilder.
 *
 * DATENSCHUTZ: Das Video bleibt eine lokale Datei; nichts wird hochgeladen
 * oder gespeichert. Die Punktfolgen leben nur im Speicher dieses Bildschirms.
 */

export interface JumpRead {
  /** Dateizeiten (s), streng steigend. */
  t: number[]
  /** Körperpunkte je Bild in Videopixeln; null = keine Person erkannt. */
  frames: (GaitPoint[] | null)[]
  timing: 'frame' | 'seek'
  /** Beim Abspielen übersprungene Bilder. */
  dropped: number
  /** Nach `JUMP_MAX_FRAMES` Bildern abgebrochen. */
  truncated: boolean
  /** Das Lesen endete vor dem Ende des Videos. */
  early: boolean
  /** Die Erkennung fiel unterwegs aus: alle Körperpunkte sind verworfen, die Bilder bleiben für die Handmarkierung. */
  poseFailed: boolean
  width: number
  height: number
}

export async function readJump(
  h: VideoHandle,
  /** Ohne Posenmodell: nur Zeitstempel (Handmarkierung). */
  detector: VideoPoseDetector | null,
  opts: { signal?: AbortSignal; onProgress?: (fraction: number) => void } = {},
): Promise<JumpRead | null> {
  const out: JumpRead = { t: [], frames: [], timing: 'frame', dropped: 0, truncated: false, early: false, poseFailed: false, width: h.width, height: h.height }
  const stop = new AbortController()
  // Abbruch von außen weiterreichen — und den Horcher danach wieder abmelden: das Signal
  // lebt länger als dieses Lesen und hielte sonst Video und Ergebnis fest (R12.16 V7).
  const forward = () => stop.abort()
  opts.signal?.addEventListener('abort', forward, { once: true })
  try {
    let lastMs = -Infinity
    // Fortlaufende Zeitachse des Detektors über alle Videos der Sitzung (R12.16, lib/videoPose.ts)
    const clock = detector ? detectorClock(detector) : null
    // Das Bild selbst braucht die Rechnung nicht (die Erkennung liest das Video);
    // die Analysegröße ist deshalb winzig.
    const read = await eachFrame(
      h,
      8,
      8,
      (t) => {
        const ms = t * 1000
        if (!(ms > lastMs)) return
        lastMs = ms
        let pts: ReturnType<VideoPoseDetector['detect']> = null
        if (detector && clock && !out.poseFailed) {
          try {
            pts = detectOrDiscard(detector, h.video, clock(ms))
          } catch (e) {
            if (!(e instanceof DetectionFailed)) throw e
            // Ein Sprung bis zur Hälfte erkannt wäre ein falscher: ganz oder gar nicht.
            out.poseFailed = true
            out.frames.fill(null)
          }
        }
        out.t.push(t)
        out.frames.push(pts ? pts.map((p) => ({ x: p.x * h.width, y: p.y * h.height, v: p.visibility })) : null)
        if (out.t.length >= JUMP_MAX_FRAMES) {
          out.truncated = true
          stop.abort()
        }
      },
      { signal: stop.signal, onProgress: opts.onProgress },
    )
    if (opts.signal?.aborted) return null
    out.timing = read.method === 'seek' ? 'seek' : 'frame'
    out.dropped = read.dropped
    out.early = read.early
    return out
  } finally {
    opts.signal?.removeEventListener('abort', forward)
  }
}

/** Ein Bild zur Dateizeit `t` für die Bildkorrektur (knapp hinter dem Zeitstempel, damit genau dieses Bild kommt). */
export function jumpFrame(h: VideoHandle, t: number, fileStep: number, width: number, height: number): Promise<ImageData> {
  return frameAt(h, t + 0.25 * (Number.isFinite(fileStep) && fileStep > 0 ? fileStep : 0.001), width, height)
}
