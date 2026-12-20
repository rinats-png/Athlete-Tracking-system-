/**
 * Skelettmodul (R12.4): die 33 Körperpunkte und ihre Datentypen.
 *
 * TOPOLOGIE: Reihenfolge und Namen wie MediaPipe Pose Landmarker
 * (BlazePose-Topologie, 33 Punkte; Bazarevsky et al. 2020, «BlazePose:
 * On-device Real-time Body Pose tracking», arXiv:2006.10204). «Links» und
 * «rechts» meinen die Seite der PERSON, nicht die Bildseite: Steht die Person
 * der Kamera zugewandt, liegt ihr linker Arm im (ungespiegelten) Bild rechts.
 * Darum darf die Erkennung nie ein gespiegeltes Bild bekommen — gespiegelt
 * wird nur die Anzeige (so schon `CameraCounter`).
 *
 * KOORDINATEN
 * - Bildkoordinaten: x, y als Anteil der Bildbreite bzw. -höhe (0..1; Werte
 *   außerhalb kommen vor, die Erkennung schätzt Punkte jenseits des Rands).
 *   z ist die Tiefe relativ zur Hüftmitte, laut MediaPipe ungefähr im Maßstab
 *   von x (Bildbreite); kleiner = näher an der Kamera.
 * - Weltkoordinaten: Meter, Ursprung Hüftmitte, Achsen laut MediaPipe an der
 *   Kamera ausgerichtet (nicht an der Schwerkraft).
 *
 * **Monokulare Tiefe ist eine Modellschätzung, keine Vermessung.** Das Modell
 * sieht ein einziges Bild; es kennt weder Abstand noch Körpergröße noch die
 * Optik. Die Model Card «BlazePose GHUM 3D» (Google 2021, gelesen am
 * 28.10.2026, s. docs/laufanalyse-app.md) nennt z «up to scale», gelernt aus
 * synthetischen GHUM-Daten, und schließt Anwendungen mit metrisch genauer
 * Tiefe aus. Darum trägt jeder Skelettrahmen `depthEstimated: true`, und
 * jede Winkelmessung sagt, ob Tiefe eingegangen ist.
 *
 * Rein: kein React, kein DOM, keine MediaPipe-Abhängigkeit — nur Typen und Rechnung.
 */

/** Die 33 Punkte in der Reihenfolge der Erkennung (Index = Position). */
export const LANDMARK_NAMES = [
  'nose',
  'leftEyeInner',
  'leftEye',
  'leftEyeOuter',
  'rightEyeInner',
  'rightEye',
  'rightEyeOuter',
  'leftEar',
  'rightEar',
  'mouthLeft',
  'mouthRight',
  'leftShoulder',
  'rightShoulder',
  'leftElbow',
  'rightElbow',
  'leftWrist',
  'rightWrist',
  'leftPinky',
  'rightPinky',
  'leftIndex',
  'rightIndex',
  'leftThumb',
  'rightThumb',
  'leftHip',
  'rightHip',
  'leftKnee',
  'rightKnee',
  'leftAnkle',
  'rightAnkle',
  'leftHeel',
  'rightHeel',
  'leftFootIndex',
  'rightFootIndex',
] as const

export type LandmarkName = (typeof LANDMARK_NAMES)[number]

export const LANDMARK_COUNT = LANDMARK_NAMES.length

/** Index je Name, z. B. `LM.leftKnee` = 25. */
export const LM = Object.fromEntries(LANDMARK_NAMES.map((n, i) => [n, i])) as Record<LandmarkName, number>

export type BodySide = 'left' | 'right'

/** Seite je Punkt; die Nase liegt in der Mitte. */
export const SIDE_OF: readonly (BodySide | 'center')[] = LANDMARK_NAMES.map((n) => (n.startsWith('left') ? 'left' : n.startsWith('right') ? 'right' : n === 'mouthLeft' ? 'left' : n === 'mouthRight' ? 'right' : 'center'))

/** Gegenstück auf der anderen Körperseite (Nase → Nase). */
export const MIRROR: readonly number[] = LANDMARK_NAMES.map((n, i) => {
  if (n === 'mouthLeft') return LM.mouthRight
  if (n === 'mouthRight') return LM.mouthLeft
  if (n.startsWith('left')) return LM[('right' + n.slice(4)) as LandmarkName]
  if (n.startsWith('right')) return LM[('left' + n.slice(5)) as LandmarkName]
  return i
})

/**
 * Gruppen für die Seitenzuordnung. Die Erkennung vertauscht links/rechts
 * entweder ganz (alle Gruppen, typisch beim Umdrehen oder in der
 * Seitenansicht) oder nur einzelne Gliedmaßen (Beine beim Kreuzen im Lauf,
 * Arme). Je Paar: [links, rechts].
 */
export type SideGroup = 'face' | 'torso' | 'arms' | 'legs'
export const SIDE_GROUPS: Record<SideGroup, readonly (readonly [number, number])[]> = {
  face: [
    [LM.leftEyeInner, LM.rightEyeInner],
    [LM.leftEye, LM.rightEye],
    [LM.leftEyeOuter, LM.rightEyeOuter],
    [LM.leftEar, LM.rightEar],
    [LM.mouthLeft, LM.mouthRight],
  ],
  torso: [
    [LM.leftShoulder, LM.rightShoulder],
    [LM.leftHip, LM.rightHip],
  ],
  arms: [
    [LM.leftElbow, LM.rightElbow],
    [LM.leftWrist, LM.rightWrist],
    [LM.leftPinky, LM.rightPinky],
    [LM.leftIndex, LM.rightIndex],
    [LM.leftThumb, LM.rightThumb],
  ],
  legs: [
    [LM.leftKnee, LM.rightKnee],
    [LM.leftAnkle, LM.rightAnkle],
    [LM.leftHeel, LM.rightHeel],
    [LM.leftFootIndex, LM.rightFootIndex],
  ],
}
export const SIDE_GROUP_IDS = Object.keys(SIDE_GROUPS) as SideGroup[]

/** Rumpfpunkte: Schultern und Hüften. Daran hängt, ob überhaupt eine Person verfolgt wird. */
export const CORE_POINTS: readonly number[] = [LM.leftShoulder, LM.rightShoulder, LM.leftHip, LM.rightHip]

// --- Datentypen -------------------------------------------------------------------------

/**
 * Ein Punkt in Bildkoordinaten. `z` (relative Tiefe) ist eine Schätzung des
 * Modells und fehlt (null), wenn die Pipeline sie nicht liefert.
 * `visibility`: Wahrscheinlichkeit «sichtbar, nicht verdeckt»;
 * `presence`: Wahrscheinlichkeit «im Bild vorhanden» — beides Ausgaben des
 * Modells, null = nicht geliefert.
 */
export interface ImagePoint {
  x: number
  y: number
  z: number | null
  visibility: number | null
  presence: number | null
}

/** Ein Punkt in Weltkoordinaten (Meter, Ursprung Hüftmitte) — geschätzt, nicht vermessen. */
export interface WorldPoint {
  x: number
  y: number
  z: number
  visibility: number | null
  presence: number | null
}

/**
 * Ein Bild der Erkennung: Zeit in Sekunden (Aufnahmezeit des Kamerabilds),
 * Seitenverhältnis Breite/Höhe des ERKANNTEN Bildes (nicht des angezeigten
 * Ausschnitts), 33 Bildpunkte, optional 33 Weltpunkte.
 */
export interface SkeletonFrame {
  t: number
  aspect: number
  image: readonly (ImagePoint | null)[]
  world: readonly (WorldPoint | null)[] | null
  /** Immer true: Tiefe (Bild-z, Weltkoordinaten) ist eine Modellschätzung aus einem Bild. */
  readonly depthEstimated: true
}

/** Was eine Erkennung je Punkt liefern kann (MediaPipe `NormalizedLandmark`/`Landmark`, `pose.ts`, Prüfdaten). */
export interface RawPoint {
  x: number
  y: number
  z?: number | null
  visibility?: number | null
  presence?: number | null
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const prob = (v: number | null | undefined): number | null => (finite(v) ? Math.min(1, Math.max(0, v)) : null)

function imagePoint(p: RawPoint | null | undefined): ImagePoint | null {
  if (!p || !finite(p.x) || !finite(p.y)) return null
  return { x: p.x, y: p.y, z: finite(p.z) ? p.z : null, visibility: prob(p.visibility), presence: prob(p.presence) }
}

function worldPoint(p: RawPoint | null | undefined): WorldPoint | null {
  if (!p || !finite(p.x) || !finite(p.y) || !finite(p.z)) return null
  return { x: p.x, y: p.y, z: p.z, visibility: prob(p.visibility), presence: prob(p.presence) }
}

/**
 * Ausgabe einer Erkennung in einen Skelettrahmen übersetzen. Ungültige Punkte
 * (fehlend, NaN) werden null; kürzere Listen werden mit null aufgefüllt,
 * längere abgeschnitten. Ohne gültige Zeit, gültiges Seitenverhältnis oder
 * ohne Bildpunkte: null (kein Bild). Weltpunkte ohne z zählen als fehlend.
 */
export function toSkeletonFrame(input: { t: number; aspect: number; landmarks: readonly (RawPoint | null)[] | null | undefined; worldLandmarks?: readonly (RawPoint | null)[] | null }): SkeletonFrame | null {
  const { t, aspect, landmarks, worldLandmarks } = input
  if (!finite(t) || !finite(aspect) || aspect <= 0 || !landmarks || landmarks.length === 0) return null
  const image = Array.from({ length: LANDMARK_COUNT }, (_, i) => imagePoint(landmarks[i]))
  if (image.every((p) => p == null)) return null
  const world = worldLandmarks && worldLandmarks.length > 0 ? Array.from({ length: LANDMARK_COUNT }, (_, i) => worldPoint(worldLandmarks[i])) : null
  return { t, aspect, image, world: world && world.some((p) => p != null) ? world : null, depthEstimated: true }
}

/** Index aus Name oder Index (für Funktionen, die beides annehmen). */
export const indexOf = (p: number | LandmarkName): number => (typeof p === 'number' ? p : LM[p])
