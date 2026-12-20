/**
 * Skelettmodul: Körpersegmente, ihre Längen und individuelle Proportionen.
 *
 * GRUNDSATZ: keine pauschalen Körpernormen. Es gibt keine «übliche»
 * Oberschenkellänge in diesem Modul; jede Länge wird an DERSELBEN Person
 * gemessen und auf ihre eigene Bezugslänge bezogen (Vorgabe: Rumpf =
 * Hüftmitte → Schultermitte). So lassen sich Wege im Bild in «Rumpflängen
 * dieser Person» ausdrücken (Abstand zur Kamera fällt heraus), und
 * Segmentlängen dienen als Plausibilitätsprüfung (eine Person wächst nicht
 * von Bild zu Bild).
 *
 * 2D UND 3D VERHALTEN SICH VERSCHIEDEN
 * - Im Bild (2D) sieht man die PROJEKTION eines Segments: zeigt es zur Kamera,
 *   wird es kürzer (Verkürzung). Länger als in Wirklichkeit erscheint es nur
 *   durch Perspektive (näher an der Kamera als der Rest des Körpers). Die
 *   Bezugslänge eines Segments im Bild ist darum ein OBERES Quantil über die
 *   Zeit (Vorgabe 0,9): die Länge, wenn das Segment quer zur Blickrichtung
 *   liegt. Das ist eine Bildlänge, keine Körperlänge.
 * - In Weltkoordinaten (3D, geschätzt) sollte die Länge konstant sein; die
 *   Bezugslänge ist der Median. Ob die geschätzten Längen der Person stimmen,
 *   ist nicht geprüft — das Modell schätzt Tiefe und Maßstab aus einem Bild
 *   und kann zu «mittleren» Proportionen neigen.
 *
 * Rein: kein React, kein DOM.
 */
import { dist2, dist3, mid2, mid3, sub2, sub3, toIso2, toIso3, worldVec, type Vec2, type Vec3 } from './geometry'
import { LM, type SkeletonFrame } from './landmarks'
import { DEFAULT_QUALITY, isUsable, type QualityParams } from './quality'
import { mad, median, quantile } from './stats'

export type SegmentEnd = number | 'shoulderMid' | 'hipMid'

export type SegmentId =
  | 'upperArmL'
  | 'upperArmR'
  | 'forearmL'
  | 'forearmR'
  | 'thighL'
  | 'thighR'
  | 'shankL'
  | 'shankR'
  | 'footL'
  | 'footR'
  | 'flankL'
  | 'flankR'
  | 'shoulderWidth'
  | 'hipWidth'
  | 'trunk'

export interface SegmentSpec {
  from: SegmentEnd
  to: SegmentEnd
  /** Gegenstück der anderen Seite (Mittelsegmente: sich selbst). */
  mirror: SegmentId
}

export const SEGMENTS: Record<SegmentId, SegmentSpec> = {
  upperArmL: { from: LM.leftShoulder, to: LM.leftElbow, mirror: 'upperArmR' },
  upperArmR: { from: LM.rightShoulder, to: LM.rightElbow, mirror: 'upperArmL' },
  forearmL: { from: LM.leftElbow, to: LM.leftWrist, mirror: 'forearmR' },
  forearmR: { from: LM.rightElbow, to: LM.rightWrist, mirror: 'forearmL' },
  thighL: { from: LM.leftHip, to: LM.leftKnee, mirror: 'thighR' },
  thighR: { from: LM.rightHip, to: LM.rightKnee, mirror: 'thighL' },
  shankL: { from: LM.leftKnee, to: LM.leftAnkle, mirror: 'shankR' },
  shankR: { from: LM.rightKnee, to: LM.rightAnkle, mirror: 'shankL' },
  footL: { from: LM.leftHeel, to: LM.leftFootIndex, mirror: 'footR' },
  footR: { from: LM.rightHeel, to: LM.rightFootIndex, mirror: 'footL' },
  flankL: { from: LM.leftHip, to: LM.leftShoulder, mirror: 'flankR' },
  flankR: { from: LM.rightHip, to: LM.rightShoulder, mirror: 'flankL' },
  shoulderWidth: { from: LM.rightShoulder, to: LM.leftShoulder, mirror: 'shoulderWidth' },
  hipWidth: { from: LM.rightHip, to: LM.leftHip, mirror: 'hipWidth' },
  trunk: { from: 'hipMid', to: 'shoulderMid', mirror: 'trunk' },
}

export const SEGMENT_IDS = Object.keys(SEGMENTS) as SegmentId[]

/** Bezugssegment der Normalisierung. */
export const REFERENCE_SEGMENT: SegmentId = 'trunk'

/** Indizes, die ein Segmentende braucht (Mittelpunkte: zwei). */
export function endIndices(end: SegmentEnd): number[] {
  if (end === 'shoulderMid') return [LM.leftShoulder, LM.rightShoulder]
  if (end === 'hipMid') return [LM.leftHip, LM.rightHip]
  return [end]
}

export function segmentIndices(id: SegmentId): number[] {
  const s = SEGMENTS[id]
  return [...endIndices(s.from), ...endIndices(s.to)]
}

/** Ende eines Segments in isotropen Bildeinheiten; null, wenn ein benötigter Punkt nicht messbar ist. */
export function endpoint2(frame: SkeletonFrame, end: SegmentEnd, params: QualityParams = DEFAULT_QUALITY): Vec2 | null {
  const pts = endIndices(end).map((i) => frame.image[i])
  if (!pts.every((p) => isUsable(p, params))) return null
  const v = pts.map((p) => toIso2(p!, frame.aspect))
  return v.length === 2 ? mid2(v[0], v[1]) : v[0]
}

/**
 * Ende eines Segments in 3D: `image3d` = Bild-x, -y mit geschätzter Tiefe z
 * (isotrope Bildeinheiten), `world` = Weltkoordinaten (Meter). Messbar nur,
 * wenn der Bildpunkt messbar ist und die Tiefe geliefert wurde.
 */
export function endpoint3(frame: SkeletonFrame, end: SegmentEnd, space: 'image3d' | 'world', params: QualityParams = DEFAULT_QUALITY): Vec3 | null {
  const idx = endIndices(end)
  const out: Vec3[] = []
  for (const i of idx) {
    const p = frame.image[i]
    if (!isUsable(p, params)) return null
    if (space === 'image3d') {
      const v = toIso3(p, frame.aspect)
      if (!v) return null
      out.push(v)
    } else {
      const w = frame.world?.[i]
      if (!w) return null
      out.push(worldVec(w))
    }
  }
  return out.length === 2 ? mid3(out[0], out[1]) : out[0]
}

export function segmentVector2(frame: SkeletonFrame, id: SegmentId, params: QualityParams = DEFAULT_QUALITY): Vec2 | null {
  const s = SEGMENTS[id]
  const a = endpoint2(frame, s.from, params)
  const b = endpoint2(frame, s.to, params)
  return a && b ? sub2(b, a) : null
}

export function segmentVector3(frame: SkeletonFrame, id: SegmentId, space: 'image3d' | 'world', params: QualityParams = DEFAULT_QUALITY): Vec3 | null {
  const s = SEGMENTS[id]
  const a = endpoint3(frame, s.from, space, params)
  const b = endpoint3(frame, s.to, space, params)
  return a && b ? sub3(b, a) : null
}

export type ProfileSpace = 'image2d' | 'world'

/** Länge eines Segments: im Bild in Bildhöhen (isotrop), in der Welt in Metern (geschätzt). */
export function segmentLength(frame: SkeletonFrame, id: SegmentId, space: ProfileSpace, params: QualityParams = DEFAULT_QUALITY): number | null {
  const s = SEGMENTS[id]
  if (space === 'image2d') {
    const a = endpoint2(frame, s.from, params)
    const b = endpoint2(frame, s.to, params)
    return a && b ? dist2(a, b) : null
  }
  const a = endpoint3(frame, s.from, 'world', params)
  const b = endpoint3(frame, s.to, 'world', params)
  return a && b ? dist3(a, b) : null
}

/** Alle messbaren Segmentlängen eines Rahmens. */
export function segmentLengths(frame: SkeletonFrame, space: ProfileSpace, params: QualityParams = DEFAULT_QUALITY): Partial<Record<SegmentId, number>> {
  const out: Partial<Record<SegmentId, number>> = {}
  for (const id of SEGMENT_IDS) {
    const l = segmentLength(frame, id, space, params)
    if (l != null && l > 0) out[id] = l
  }
  return out
}

// --- Individuelles Proportionsprofil -------------------------------------------------------

export interface ProportionProfile {
  space: ProfileSpace
  /** Bezugslänge (Rumpf) im Raum des Profils; null, solange zu wenige Messungen. */
  reference: number | null
  /** Bezugslänge je Segment (2D: oberes Quantil, Welt: Median). */
  lengths: Partial<Record<SegmentId, number>>
  /** Länge ÷ eigene Rumpflänge — die Proportion dieser Person (nicht vermessen, s. Kopf). */
  relative: Partial<Record<SegmentId, number>>
  /** Anzahl Messungen je Segment. */
  samples: Partial<Record<SegmentId, number>>
  /** Relative Streuung je Segment (MAD ÷ Median): in 2D vor allem Verkürzung, in der Welt Schätzunruhe. */
  spread: Partial<Record<SegmentId, number>>
}

export interface ProfileParams {
  /** Quantil der Bildlängen als Bezug (2D). Erkennungsparameter. */
  quantile2d: number
  /** Mindestzahl Messungen je Segment, bevor es im Profil steht. */
  minSamples: number
}

export const DEFAULT_PROFILE: ProfileParams = { quantile2d: 0.9, minSamples: 8 }

/** Zeitgestempelte Längen je Segment (gleitendes Fenster, s. `addProfileSamples`). */
export type ProfileSamples = Partial<Record<SegmentId, readonly { t: number; v: number }[]>>

/**
 * Längen eines Rahmens anhängen; ältere als `windowS` vor t und mehr als
 * `cap` je Segment fallen heraus. Liefert ein neues Objekt.
 */
export function addProfileSamples(buf: ProfileSamples, t: number, lengths: Partial<Record<SegmentId, number>>, windowS = Infinity, cap = 240): ProfileSamples {
  const out: ProfileSamples = { ...buf }
  for (const id of Object.keys(lengths) as SegmentId[]) {
    const v = lengths[id]
    if (v == null) continue
    const old = (buf[id] ?? []).filter((s) => s.t >= t - windowS)
    const next = [...old, { t, v }]
    out[id] = next.length > cap ? next.slice(next.length - cap) : next
  }
  return out
}

export function profileFromSamples(buf: ProfileSamples, space: ProfileSpace, params: ProfileParams = DEFAULT_PROFILE): ProportionProfile {
  const lengths: ProportionProfile['lengths'] = {}
  const samples: ProportionProfile['samples'] = {}
  const spread: ProportionProfile['spread'] = {}
  for (const id of Object.keys(buf) as SegmentId[]) {
    const vs = (buf[id] ?? []).map((s) => s.v)
    samples[id] = vs.length
    if (vs.length < params.minSamples) continue
    const m = median(vs)
    lengths[id] = space === 'image2d' ? quantile(vs, params.quantile2d) : m
    spread[id] = m > 0 ? mad(vs) / m : NaN
  }
  const reference = lengths[REFERENCE_SEGMENT] ?? null
  const relative: ProportionProfile['relative'] = {}
  if (reference != null && reference > 0) for (const id of Object.keys(lengths) as SegmentId[]) relative[id] = (lengths[id] as number) / reference
  return { space, reference, lengths, relative, samples, spread }
}

/** Profil aus einer Folge von Rahmen (z. B. die ersten Sekunden einer Aufnahme). */
export function buildProfile(frames: readonly SkeletonFrame[], space: ProfileSpace, params: ProfileParams = DEFAULT_PROFILE, quality: QualityParams = DEFAULT_QUALITY): ProportionProfile {
  let buf: ProfileSamples = {}
  for (const f of frames) buf = addProfileSamples(buf, f.t, segmentLengths(f, space, quality), Infinity, Infinity)
  return profileFromSamples(buf, space, params)
}

/** Ein Maß (gleicher Raum wie das Profil) in Rumpflängen dieser Person; null ohne Bezug. */
export function bodyUnits(value: number, profile: ProportionProfile): number | null {
  return profile.reference != null && profile.reference > 0 && Number.isFinite(value) ? value / profile.reference : null
}

/** Aktuelle Segmentlängen eines Rahmens in Rumpflängen der Person (Profil). */
export function relativeLengths(frame: SkeletonFrame, profile: ProportionProfile, params: QualityParams = DEFAULT_QUALITY): Partial<Record<SegmentId, number>> {
  const out: Partial<Record<SegmentId, number>> = {}
  if (profile.reference == null || profile.reference <= 0) return out
  const lengths = segmentLengths(frame, profile.space, params)
  for (const id of Object.keys(lengths) as SegmentId[]) out[id] = (lengths[id] as number) / profile.reference
  return out
}
