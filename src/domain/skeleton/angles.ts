/**
 * Skelettmodul: Gelenkwinkel und Segmentneigungen aus einem Skelettrahmen,
 * wahlweise 2D oder 3D — und immer mit der Angabe, woraus sie stammen.
 *
 * DREI WEGE
 * - `image2d`: Bildwinkel aus x, y (isotrop). Keine Tiefe, keine Schätzung
 *   über das Bild hinaus — aber eine PROJEKTION: Liegt die Bewegung nicht in
 *   der Bildebene, ist der Bildwinkel nicht der Gelenkwinkel. In der
 *   Seitenansicht für Beugung/Streckung (Sagittalebene) brauchbar, in Front-
 *   und Schrägansicht nicht (Zahlen: docs/r12/kamera-architektur.md,
 *   Abschnitt «Skelettmodul», Vergleich 2D/3D).
 * - `image3d`: x, y plus geschätzte Tiefe z. `depthEstimated: true`.
 * - `world3d`: Weltkoordinaten (Meter, geschätzt). `depthEstimated: true`.
 *
 * Ein 3D-Winkel ist nur so gut wie die Tiefenschätzung des Modells, und die
 * ist ungeprüft (keine Referenzmessung, Entwicklungsstufe 3). Darum wählt
 * dieses Modul nicht selbst «den besseren» Weg — der Aufrufer entscheidet
 * mit `recommendedMethod` und muss die Herkunft weitergeben.
 *
 * Ein berechneter Winkel ist keine Technikbewertung.
 *
 * Rein: kein React, kein DOM.
 */
import { inclinationFromVertical2, inclinationFromVertical3, jointAngle2, jointAngle3, type Vec2, type Vec3 } from './geometry'
import { LM, type BodySide, type SkeletonFrame } from './landmarks'
import { DEFAULT_QUALITY, pointConfidence, type QualityParams } from './quality'
import { endpoint2, endpoint3, endIndices, SEGMENTS, type SegmentId } from './segments'
import { cameraNearSide, DEFAULT_NEAR_SIDE, type NearSide, type NearSideParams } from './sides'

export type JointId = 'knee' | 'hip' | 'elbow' | 'shoulder' | 'ankle'
export type AngleMethod = 'image2d' | 'image3d' | 'world3d'

/**
 * Gelenkwinkel als Winkel am mittleren Punkt (0..180°, 180 = gestreckt).
 * Knöchel: Unterschenkel gegen Fußlinie Ferse → Fußspitze ist nicht
 * dasselbe wie die anatomische Dorsalflexion; hier Knie–Knöchel–Fußspitze.
 */
export const JOINTS: Record<JointId, Record<BodySide, readonly [number, number, number]>> = {
  knee: { left: [LM.leftHip, LM.leftKnee, LM.leftAnkle], right: [LM.rightHip, LM.rightKnee, LM.rightAnkle] },
  hip: { left: [LM.leftShoulder, LM.leftHip, LM.leftKnee], right: [LM.rightShoulder, LM.rightHip, LM.rightKnee] },
  elbow: { left: [LM.leftShoulder, LM.leftElbow, LM.leftWrist], right: [LM.rightShoulder, LM.rightElbow, LM.rightWrist] },
  shoulder: { left: [LM.leftHip, LM.leftShoulder, LM.leftElbow], right: [LM.rightHip, LM.rightShoulder, LM.rightElbow] },
  ankle: { left: [LM.leftKnee, LM.leftAnkle, LM.leftFootIndex], right: [LM.rightKnee, LM.rightAnkle, LM.rightFootIndex] },
}

/**
 * Ob ein Gelenkwinkel aus EINER Kamera für eine Bewertung taugt (Hinweis
 * für die Technikbewertung R12.8; dieses Modul bewertet nicht).
 * Knöchel: nein — bei Wade 2023 (PLoS One 18:e0293917,
 * doi:10.1371/journal.pone.0293917; Zusammenfassung in
 * docs/r12/technologievergleich.md, R12.13) lagen die
 * Übereinstimmungsgrenzen am Knöchel bei etwa ± 12°, von den Autoren als
 * zu hoch für die Praxis bezeichnet. Gemessen wird er trotzdem (Verlauf,
 * Zählung), nur nicht als Urteil.
 */
export const RATING_SUITABLE: Record<JointId, boolean> = { knee: true, hip: true, elbow: true, shoulder: true, ankle: false }

export interface AngleMeasurement {
  deg: number
  method: AngleMethod
  /** true, sobald Tiefe eingeht (image3d, world3d): Schätzung des Modells, keine Vermessung. */
  depthEstimated: boolean
  /** Schwächste Konfidenz der beteiligten Punkte. */
  confidence: number
  /** Mindestens ein Punkt war gehalten statt gemessen (nur bei verfolgten Rahmen). */
  held: boolean
}

const isHeld = (p: unknown): boolean => typeof p === 'object' && p != null && (p as { status?: string }).status === 'held'

function meta(frame: SkeletonFrame, idx: readonly number[], method: AngleMethod): Omit<AngleMeasurement, 'deg'> {
  return {
    method,
    depthEstimated: method !== 'image2d',
    confidence: Math.min(...idx.map((i) => pointConfidence(frame.image[i]))),
    held: idx.some((i) => isHeld(frame.image[i]) || isHeld(frame.world?.[i])),
  }
}

function pts2(frame: SkeletonFrame, idx: readonly number[], q: QualityParams): Vec2[] | null {
  const out: Vec2[] = []
  for (const i of idx) {
    const v = endpoint2(frame, i, q)
    if (!v) return null
    out.push(v)
  }
  return out
}

function pts3(frame: SkeletonFrame, idx: readonly number[], space: 'image3d' | 'world', q: QualityParams): Vec3[] | null {
  const out: Vec3[] = []
  for (const i of idx) {
    const v = endpoint3(frame, i, space, q)
    if (!v) return null
    out.push(v)
  }
  return out
}

/** Gelenkwinkel einer Seite; null, wenn ein Punkt nicht messbar ist oder die Tiefe fehlt. */
export function measureJointAngle(frame: SkeletonFrame, joint: JointId, side: BodySide, method: AngleMethod, quality: QualityParams = DEFAULT_QUALITY): AngleMeasurement | null {
  const idx = JOINTS[joint][side]
  let deg: number | null = null
  if (method === 'image2d') {
    const p = pts2(frame, idx, quality)
    deg = p ? jointAngle2(p[0], p[1], p[2]) : null
  } else {
    const p = pts3(frame, idx, method === 'image3d' ? 'image3d' : 'world', quality)
    deg = p ? jointAngle3(p[0], p[1], p[2]) : null
  }
  return deg == null ? null : { deg, ...meta(frame, idx, method) }
}

export interface SideChoice {
  side: BodySide
  /** Warum diese Seite: kameranah (s. `cameraNearSide`) oder — wenn die nicht entscheidbar oder nicht messbar ist — höhere Konfidenz. */
  sideBy: 'nearSide' | 'confidence'
  nearSide: NearSide
}

/**
 * Winkel einer Seite: bevorzugt die KAMERANAHE Seite (Aufnahmeregel nach
 * Wade 2023, s. `cameraNearSide`); ist sie nicht entscheidbar oder ihr
 * Winkel nicht messbar, die Seite mit der höheren schwächsten Konfidenz.
 * `sideBy` sagt, welche Regel gegriffen hat. null, wenn keine Seite messbar ist.
 */
export function bestSideJointAngle(frame: SkeletonFrame, joint: JointId, method: AngleMethod, quality: QualityParams = DEFAULT_QUALITY, nearParams: NearSideParams = DEFAULT_NEAR_SIDE): (AngleMeasurement & SideChoice) | null {
  const nearSide = cameraNearSide(frame, quality, nearParams)
  const l = measureJointAngle(frame, joint, 'left', method, quality)
  const r = measureJointAngle(frame, joint, 'right', method, quality)
  const near = nearSide.side === 'left' ? l : nearSide.side === 'right' ? r : null
  if (near && nearSide.side) return { ...near, side: nearSide.side, sideBy: 'nearSide', nearSide }
  if (l && (!r || l.confidence >= r.confidence)) return { ...l, side: 'left', sideBy: 'confidence', nearSide }
  return r ? { ...r, side: 'right', sideBy: 'confidence', nearSide } : null
}

/**
 * Neigung eines Segments gegen die Senkrechte (0 = aufrecht, 90 = waagerecht).
 * 2D: Bildsenkrechte; 3D: y-Achse der Kamera laut MediaPipe. Beides ist nur
 * bei aufrecht stehendem Telefon die Lotrechte.
 */
export function segmentInclination(frame: SkeletonFrame, segment: SegmentId, method: AngleMethod, quality: QualityParams = DEFAULT_QUALITY): AngleMeasurement | null {
  const s = SEGMENTS[segment]
  const idx = [...endIndices(s.from), ...endIndices(s.to)]
  let deg: number | null = null
  if (method === 'image2d') {
    const a = endpoint2(frame, s.from, quality)
    const b = endpoint2(frame, s.to, quality)
    deg = a && b ? inclinationFromVertical2({ x: b.x - a.x, y: b.y - a.y }) : null
  } else {
    const space = method === 'image3d' ? 'image3d' : 'world'
    const a = endpoint3(frame, s.from, space, quality)
    const b = endpoint3(frame, s.to, space, quality)
    deg = a && b ? inclinationFromVertical3({ x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }) : null
  }
  return deg == null ? null : { deg, ...meta(frame, idx, method) }
}

/** Rumpfneigung: Hüftmitte → Schultermitte gegen die Senkrechte. */
export const trunkInclination = (frame: SkeletonFrame, method: AngleMethod, quality: QualityParams = DEFAULT_QUALITY) => segmentInclination(frame, 'trunk', method, quality)

export type ViewKind = 'side' | 'front' | 'oblique'

/**
 * Empfehlung aus dem synthetischen Vergleich 2D/3D (Stufe 3, nicht real
 * geprüft): Seitenansicht → Bildwinkel für Beugen/Strecken; Front- und
 * Schrägansicht → der Bildwinkel taugt für Beugewinkel nicht, ein 3D-Winkel
 * nur als gekennzeichnete Schätzung, und nur wenn Weltkoordinaten vorliegen.
 * `null` = in dieser Ansicht kein Beugewinkel messbar (lieber keiner).
 */
export function recommendedMethod(view: ViewKind, hasWorld: boolean): AngleMethod | null {
  if (view === 'side') return 'image2d'
  return hasWorld ? 'world3d' : null
}
