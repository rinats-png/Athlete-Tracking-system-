/**
 * Skelettmodul: Sichtbarkeit, Verdeckung und Güte je Punkt und Punktset.
 *
 * Die Erkennung liefert für JEDEN der 33 Punkte Koordinaten — auch für
 * verdeckte oder außerhalb des Bildes liegende; das sind dann Vermutungen
 * des Modells. Ob ein Punkt gemessen werden darf, entscheidet allein seine
 * Konfidenz:
 *
 * - `visibility` (Modell): Wahrscheinlichkeit, dass der Punkt sichtbar und
 *   nicht verdeckt ist.
 * - `presence` (Modell): Wahrscheinlichkeit, dass er im Bild liegt. Nicht
 *   jede Modellversion liefert sie (MediaPipe: «unset when the model does not
 *   output a presence score»).
 * - Konfidenz eines Punkts = das Kleinere von beiden (fehlt ein Wert, zählt
 *   er nicht; fehlen beide: 1, wie bisher in `repCounter`). Das ist eine
 *   vorsichtige Zusammenfassung zweier Modellausgaben, keine geprüfte
 *   Wahrscheinlichkeit.
 *
 * Zustände: `visible` (messbar), `occluded` (im Bild, aber verdeckt bzw.
 * unsicher), `outOfFrame` (außerhalb des Bildes oder laut presence nicht im
 * Bild), `missing` (kein Punkt).
 *
 * Die Schwellen sind ERKENNUNGSPARAMETER — sie entscheiden, ab wann ein Punkt
 * als erkannt gilt; sie sind keine Körpernorm und nicht vermessen. 0,5 ist
 * die Schwelle, mit der `repCounter` (`MIN_VISIBILITY`) und das Zeichnen
 * des Skeletts schon arbeiten.
 *
 * Rein: kein React, kein DOM.
 */
import { indexOf, LANDMARK_NAMES, type ImagePoint, type LandmarkName, type SkeletonFrame, type WorldPoint } from './landmarks'

export type PointState = 'visible' | 'occluded' | 'outOfFrame' | 'missing'
export type QualityLevel = 'good' | 'limited' | 'insufficient'

export interface QualityParams {
  /** Darunter gilt ein Punkt als nicht erkannt (Erkennungsparameter). */
  minConfidence: number
  /** Ab hier heißt ein vollständiges Set «gut» statt «eingeschränkt» (Erkennungsparameter). */
  goodConfidence: number
  /** Spielraum am Bildrand in Bildanteilen; 0 = Punkt muss im Bild liegen. */
  frameMargin: number
}

export const DEFAULT_QUALITY: QualityParams = { minConfidence: 0.5, goodConfidence: 0.8, frameMargin: 0 }

/** Konfidenz eines Punkts 0..1 (s. Kopf der Datei); 0 ohne Punkt. */
export function pointConfidence(p: ImagePoint | WorldPoint | null | undefined): number {
  if (!p) return 0
  const v = p.visibility
  const q = p.presence
  if (v == null && q == null) return 1
  if (v == null) return q as number
  if (q == null) return v
  return Math.min(v, q)
}

export function pointState(p: ImagePoint | null | undefined, params: QualityParams = DEFAULT_QUALITY): PointState {
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return 'missing'
  const m = params.frameMargin
  if (p.x < -m || p.x > 1 + m || p.y < -m || p.y > 1 + m) return 'outOfFrame'
  if (p.presence != null && p.presence < params.minConfidence) return 'outOfFrame'
  if (p.visibility != null && p.visibility < params.minConfidence) return 'occluded'
  return 'visible'
}

/** Messbar: sichtbar, im Bild, Konfidenz über der Schwelle. */
export const isUsable = (p: ImagePoint | null | undefined, params: QualityParams = DEFAULT_QUALITY): p is ImagePoint => pointState(p, params) === 'visible'

/** Zustand und Konfidenz aller 33 Punkte eines Rahmens. */
export function frameStates(frame: SkeletonFrame | null, params: QualityParams = DEFAULT_QUALITY): { state: PointState; confidence: number }[] {
  return LANDMARK_NAMES.map((_, i) => {
    const p = frame?.image[i] ?? null
    return { state: pointState(p, params), confidence: pointConfidence(p) }
  })
}

export interface SetQuality {
  /** Anzahl benötigter Punkte. */
  required: number
  /** Davon messbar. */
  usable: number
  fraction: number
  /** Kleinste/mittlere Konfidenz über die messbaren Punkte; null, wenn keiner messbar ist. */
  minConfidence: number | null
  meanConfidence: number | null
  /** Schwächster messbarer Punkt. */
  weakest: LandmarkName | null
  /** Nicht messbare Punkte mit Grund. */
  missing: { point: LandmarkName; state: PointState }[]
  /**
   * good: alle Punkte messbar und keiner unter `goodConfidence`;
   * limited: alle messbar, aber mindestens einer unsicher;
   * insufficient: mindestens ein Punkt fehlt — wer alle braucht, misst nicht.
   */
  level: QualityLevel
}

/** Güte eines benötigten Punktsets (z. B. Hüfte, Knie, Knöchel einer Seite). */
export function setQuality(frame: SkeletonFrame | null, points: readonly (number | LandmarkName)[], params: QualityParams = DEFAULT_QUALITY): SetQuality {
  const idx = [...new Set(points.map(indexOf))]
  const conf: number[] = []
  const missing: SetQuality['missing'] = []
  let weakest: LandmarkName | null = null
  let weakestConf = Infinity
  for (const i of idx) {
    const p = frame?.image[i] ?? null
    const state = pointState(p, params)
    if (state !== 'visible') {
      missing.push({ point: LANDMARK_NAMES[i], state })
      continue
    }
    const c = pointConfidence(p)
    conf.push(c)
    if (c < weakestConf) {
      weakestConf = c
      weakest = LANDMARK_NAMES[i]
    }
  }
  const usable = conf.length
  const minConfidence = usable ? Math.min(...conf) : null
  const meanConfidence = usable ? conf.reduce((s, c) => s + c, 0) / usable : null
  const level: QualityLevel = missing.length > 0 || usable === 0 ? 'insufficient' : (minConfidence as number) >= params.goodConfidence ? 'good' : 'limited'
  return { required: idx.length, usable, fraction: idx.length ? usable / idx.length : 0, minConfidence, meanConfidence, weakest, missing, level }
}

const LEVEL_RANK: Record<QualityLevel, number> = { insufficient: 0, limited: 1, good: 2 }

/**
 * Die besser erkannte Körperseite für ein Punktset, das es links und rechts
 * gibt: höhere Stufe, bei Gleichstand höhere kleinste Konfidenz. `side` null,
 * wenn keine Seite vollständig ist.
 */
export function bestSideQuality(frame: SkeletonFrame | null, left: readonly (number | LandmarkName)[], right: readonly (number | LandmarkName)[], params: QualityParams = DEFAULT_QUALITY): { side: 'left' | 'right' | null; quality: SetQuality } {
  const l = setQuality(frame, left, params)
  const r = setQuality(frame, right, params)
  const lr = LEVEL_RANK[l.level]
  const rr = LEVEL_RANK[r.level]
  const pickLeft = lr > rr || (lr === rr && (l.minConfidence ?? -1) >= (r.minConfidence ?? -1))
  const q = pickLeft ? l : r
  return { side: q.level === 'insufficient' ? null : pickLeft ? 'left' : 'right', quality: q }
}

export interface WindowQuality {
  frames: number
  /** Bilder, in denen das ganze Set messbar war. */
  complete: number
  fraction: number
  /**
   * Längster Abstand zwischen zwei Bildern mit vollständigem Set (s), dazu
   * Anfang und Ende der Folge ohne Set. Bei lückenloser Erkennung = ein Bildabstand.
   */
  longestGapS: number
}

/** Güte eines Punktsets über eine Folge von Bildern (fehlendes Bild = null). */
export function windowQuality(frames: readonly { t: number; frame: SkeletonFrame | null }[], points: readonly (number | LandmarkName)[], params: QualityParams = DEFAULT_QUALITY): WindowQuality {
  let complete = 0
  let lastGood: number | null = null
  let longest = 0
  for (const { t, frame } of frames) {
    const ok = setQuality(frame, points, params).level !== 'insufficient'
    if (ok) {
      complete++
      if (lastGood != null) longest = Math.max(longest, t - lastGood)
      lastGood = t
    }
  }
  if (frames.length) {
    const first = frames[0].t
    const last = frames[frames.length - 1].t
    if (lastGood == null) longest = last - first
    else {
      const firstGood = frames.find(({ frame }) => setQuality(frame, points, params).level !== 'insufficient')?.t ?? first
      longest = Math.max(longest, firstGood - first, last - lastGood)
    }
  }
  return { frames: frames.length, complete, fraction: frames.length ? complete / frames.length : 0, longestGapS: longest }
}
