/**
 * Skelettmodul: Vektoren, Gelenkwinkel, Winkel zu Achsen (2D und 3D).
 *
 * BILDEINHEITEN: Bildkoordinaten sind je Achse auf 0..1 normiert (x auf die
 * Breite, y auf die Höhe). Ein Winkel daraus wäre in einem 16:9-Bild schief.
 * Gerechnet wird darum in «isotropen» Bildeinheiten: Bildhöhe = 1,
 * x · Seitenverhältnis (Breite/Höhe), y unverändert, z · Seitenverhältnis
 * (MediaPipe: z etwa im Maßstab der Bildbreite).
 *
 * ACHSEN: Im Bild zeigt y nach unten; «senkrecht» heißt hier Bildsenkrechte.
 * Die ist nur dann die Lotrechte, wenn das Telefon aufrecht und nicht
 * geneigt steht — das Modul kennt die Schwerkraft nicht (Lagesensoren sind
 * per Permissions-Policy gesperrt, docs/r11/bewegungsanalyse.md). Für
 * Weltkoordinaten gilt dasselbe: die Achsen folgen laut MediaPipe der Kamera.
 *
 * Winkel in Grad. Entartete Fälle (Segment der Länge 0) geben null zurück:
 * nicht messbar, statt eines erfundenen Werts.
 *
 * Rein: kein React, kein DOM.
 */
import type { ImagePoint, WorldPoint } from './landmarks'

export interface Vec2 {
  x: number
  y: number
}

export interface Vec3 {
  x: number
  y: number
  z: number
}

const DEG = 180 / Math.PI
/** Unterhalb dieser Länge gilt ein Vektor als entartet (Bildhöhe bzw. Meter). */
const EPS = 1e-9

export const sub2 = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y })
export const add2 = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, y: a.y + b.y })
export const scale2 = (a: Vec2, k: number): Vec2 => ({ x: a.x * k, y: a.y * k })
export const dot2 = (a: Vec2, b: Vec2): number => a.x * b.x + a.y * b.y
export const cross2 = (a: Vec2, b: Vec2): number => a.x * b.y - a.y * b.x
export const norm2 = (a: Vec2): number => Math.hypot(a.x, a.y)
export const mid2 = (a: Vec2, b: Vec2): Vec2 => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
export const dist2 = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.y - b.y)

export const sub3 = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })
export const add3 = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z })
export const scale3 = (a: Vec3, k: number): Vec3 => ({ x: a.x * k, y: a.y * k, z: a.z * k })
export const dot3 = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z
export const cross3 = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x })
export const norm3 = (a: Vec3): number => Math.hypot(a.x, a.y, a.z)
export const mid3 = (a: Vec3, b: Vec3): Vec3 => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 })
export const dist3 = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)

/** Bildpunkt → isotrope Bildeinheiten (Bildhöhe = 1). */
export const toIso2 = (p: { x: number; y: number }, aspect: number): Vec2 => ({ x: p.x * aspect, y: p.y })

/** Bildpunkt mit geschätzter Tiefe → isotrope Bildeinheiten; null ohne z. */
export const toIso3 = (p: ImagePoint, aspect: number): Vec3 | null => (p.z == null ? null : { x: p.x * aspect, y: p.y, z: p.z * aspect })

/** Isotrope Bildeinheiten → normierte Bildkoordinaten (Umkehrung von `toIso2`). */
export const fromIso2 = (v: Vec2, aspect: number): Vec2 => ({ x: v.x / aspect, y: v.y })

export const worldVec = (p: WorldPoint): Vec3 => ({ x: p.x, y: p.y, z: p.z })

function angleFromCos(cos: number): number {
  return Math.acos(Math.min(1, Math.max(-1, cos))) * DEG
}

/** Winkel zwischen zwei Vektoren (0..180°); null, wenn einer entartet ist. */
export function angleBetween2(u: Vec2, v: Vec2): number | null {
  const n = norm2(u) * norm2(v)
  return n < EPS ? null : angleFromCos(dot2(u, v) / n)
}

export function angleBetween3(u: Vec3, v: Vec3): number | null {
  const n = norm3(u) * norm3(v)
  return n < EPS ? null : angleFromCos(dot3(u, v) / n)
}

/** Gelenkwinkel am Punkt b zwischen a und c (0..180°, 180 = gestreckt), in isotropen Einheiten. */
export function jointAngle2(a: Vec2, b: Vec2, c: Vec2): number | null {
  return angleBetween2(sub2(a, b), sub2(c, b))
}

export function jointAngle3(a: Vec3, b: Vec3, c: Vec3): number | null {
  return angleBetween3(sub3(a, b), sub3(c, b))
}

/**
 * Gerichteter Winkel von u nach v in (−180, 180]. Positiv = im Uhrzeigersinn
 * auf dem Bildschirm (y zeigt nach unten).
 */
export function signedAngle2(u: Vec2, v: Vec2): number | null {
  if (norm2(u) * norm2(v) < EPS) return null
  return Math.atan2(cross2(u, v), dot2(u, v)) * DEG
}

/** Bildsenkrechte nach oben (y wächst nach unten). */
export const IMAGE_UP: Vec2 = { x: 0, y: -1 }
/** Senkrechte nach oben in Weltkoordinaten nach MediaPipe-Achsen (y nach unten), an der Kamera ausgerichtet. */
export const WORLD_UP: Vec3 = { x: 0, y: -1, z: 0 }

/**
 * Neigung eines Segments gegen die Bildsenkrechte: 0 = senkrecht nach oben,
 * 90 = waagerecht, 180 = senkrecht nach unten. Bildsenkrechte ≠ Lotrechte,
 * wenn das Telefon geneigt ist (s. Kopf der Datei).
 */
export function inclinationFromVertical2(v: Vec2, up: Vec2 = IMAGE_UP): number | null {
  return angleBetween2(v, up)
}

/** Dasselbe in 3D gegen eine gegebene Achse (Vorgabe: Welt-«oben» der Kamera). */
export function inclinationFromVertical3(v: Vec3, up: Vec3 = WORLD_UP): number | null {
  return angleBetween3(v, up)
}

/** Kleinster Winkel zwischen Segment und Achse ohne Richtung (0..90°), z. B. gegen die Waagerechte. */
export function lineAngle2(v: Vec2, axis: Vec2): number | null {
  const a = angleBetween2(v, axis)
  return a == null ? null : Math.min(a, 180 - a)
}

export function lineAngle3(v: Vec3, axis: Vec3): number | null {
  const a = angleBetween3(v, axis)
  return a == null ? null : Math.min(a, 180 - a)
}

/** Vektor auf eine Ebene (gegeben durch ihre Normale) projizieren; null bei entarteter Normale. */
export function projectOnPlane3(v: Vec3, normal: Vec3): Vec3 | null {
  const nn = dot3(normal, normal)
  if (nn < EPS) return null
  return sub3(v, scale3(normal, dot3(v, normal) / nn))
}

/**
 * Gelenkwinkel in einer Ebene (z. B. Sagittalebene): beide Segmente werden
 * auf die Ebene projiziert, dann gemessen. Null, wenn ein projiziertes
 * Segment entartet (liegt senkrecht zur Ebene).
 */
export function planeJointAngle3(a: Vec3, b: Vec3, c: Vec3, normal: Vec3): number | null {
  const u = projectOnPlane3(sub3(a, b), normal)
  const v = projectOnPlane3(sub3(c, b), normal)
  return u && v ? angleBetween3(u, v) : null
}
