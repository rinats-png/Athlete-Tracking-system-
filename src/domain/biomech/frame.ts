/**
 * Biomechanik (R12.6): ein Bild der Erkennung in eine kleine, feste Form
 * bringen — nur die Punkte, die Merkmale brauchen, in isotropen Bildeinheiten
 * (x · Seitenverhältnis, y; 1 = Bildhöhe), dazu Ansicht und Rumpflänge.
 *
 * Diese Proben leben nur im Speicher des Sammlers (`collector.ts`), höchstens
 * ein kurzes Zeitfenster lang, und werden nach der Wiederholung verworfen.
 * Gespeichert wird nur das Verdichtete (`RepFeatures`).
 *
 * Rein: kein React, kein DOM.
 */
import type { Landmark } from '@/domain/repCounter'
import { VIEW_FRONT_MIN, VIEW_SIDE_MAX } from '@/domain/repCounter'
import { inclinationFromVertical2, jointAngle2, type Vec2 } from '@/domain/skeleton'
import type { BiomechView, BodySide } from './types'

/** Unter dieser Sichtbarkeit gilt ein Punkt als nicht erkannt (wie Zähler und Skelettmodul). */
export const MIN_POINT_VISIBILITY = 0.5

/** Körperpunkte, die Merkmale verwenden. */
export type BioPoint = 'nose' | 'shoulder' | 'elbow' | 'wrist' | 'hip' | 'knee' | 'ankle' | 'heel' | 'footIndex'

/** MediaPipe-Index je Punkt und Seite (L, R); Nase einmal. */
export const BIO_INDEX: Record<BioPoint, readonly [number, number]> = {
  nose: [0, 0],
  shoulder: [11, 12],
  elbow: [13, 14],
  wrist: [15, 16],
  hip: [23, 24],
  knee: [25, 26],
  ankle: [27, 28],
  heel: [29, 30],
  footIndex: [31, 32],
}

const POINTS = Object.keys(BIO_INDEX) as BioPoint[]

/** Ein Punkt: isotrope Bildkoordinaten und Sichtbarkeit. */
export interface P {
  x: number
  y: number
  v: number
}

export interface BiomechSample {
  t: number
  /** Punkte je Name und Seite (Index 0 = links, 1 = rechts); null = nicht geliefert. */
  p: Record<BioPoint, [P | null, P | null]>
  /** Schulterbreite / Rumpflänge im Bild; null = nicht messbar. */
  ratio: number | null
  /** Ansicht dieses Bildes: vom Aufrufer vorgegeben oder aus `ratio` geschätzt. */
  view: BiomechView | null
  /** Rumpflänge (Hüftmitte → Schultermitte) in Bildhöhen; null = nicht messbar. */
  trunk: number | null
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** Ansicht aus dem Verhältnis Schulterbreite/Rumpf, mit den Schwellen des Zählers (`estimateView`). */
export function viewFromRatio(ratio: number | null): BiomechView | null {
  if (ratio == null) return null
  if (ratio >= VIEW_FRONT_MIN) return 'front'
  if (ratio <= VIEW_SIDE_MAX) return 'side'
  return 'oblique'
}

/** Ansicht der Oberfläche (`estimateView`: 'unclear') in die Ansicht der Biomechanik übersetzen. */
export function toBiomechView(v: BiomechView | 'unclear' | null | undefined): BiomechView | null {
  if (v === 'side' || v === 'front' || v === 'oblique') return v
  return null
}

export const usable = (p: P | null | undefined): p is P => p != null && p.v >= MIN_POINT_VISIBILITY

export const sideIndex = (s: BodySide): 0 | 1 => (s === 'L' ? 0 : 1)

export function pt(s: BiomechSample, name: BioPoint, side: BodySide): P | null {
  const q = s.p[name][sideIndex(side)]
  return usable(q) ? q : null
}

export const mid = (a: P | null, b: P | null): Vec2 | null => (a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : null)

/** Ein Bild der Erkennung → Probe. null ohne gültige Punkte. */
export function sampleFrame(t: number, landmarks: readonly Landmark[] | null | undefined, view: BiomechView | 'unclear' | null | undefined, aspect = 1): BiomechSample | null {
  if (!finite(t) || !landmarks || landmarks.length === 0) return null
  const a = finite(aspect) && aspect > 0 ? aspect : 1
  const p = {} as Record<BioPoint, [P | null, P | null]>
  let any = false
  for (const name of POINTS) {
    const pair: [P | null, P | null] = [null, null]
    for (const i of [0, 1] as const) {
      const l = landmarks[BIO_INDEX[name][i]]
      if (l && finite(l.x) && finite(l.y)) {
        pair[i] = { x: l.x * a, y: l.y, v: finite(l.visibility) ? Math.min(1, Math.max(0, l.visibility)) : 1 }
        any = true
      }
    }
    p[name] = pair
  }
  if (!any) return null
  const s: BiomechSample = { t, p, ratio: null, view: null, trunk: null }
  const sm = mid(pt(s, 'shoulder', 'L'), pt(s, 'shoulder', 'R'))
  const hm = mid(pt(s, 'hip', 'L'), pt(s, 'hip', 'R'))
  if (sm && hm) {
    const trunk = Math.hypot(sm.x - hm.x, sm.y - hm.y)
    if (trunk > 0) {
      s.trunk = trunk
      const ls = pt(s, 'shoulder', 'L') as P
      const rs = pt(s, 'shoulder', 'R') as P
      s.ratio = Math.hypot(ls.x - rs.x, ls.y - rs.y) / trunk
    }
  }
  s.view = toBiomechView(view) ?? viewFromRatio(s.ratio)
  return s
}

// --- Größen je Bild --------------------------------------------------------------------------

const v2 = (a: { x: number; y: number }, b: { x: number; y: number }): Vec2 => ({ x: b.x - a.x, y: b.y - a.y })

/** Gelenkwinkel am mittleren Punkt (0..180°, 180 = gestreckt), Bildebene. */
export function angleAt(s: BiomechSample, a: BioPoint, b: BioPoint, c: BioPoint, side: BodySide): number | null {
  const A = pt(s, a, side)
  const B = pt(s, b, side)
  const C = pt(s, c, side)
  return A && B && C ? jointAngle2(A, B, C) : null
}

/** Beugung = 180° − Gelenkwinkel (0 = gestreckt). */
export const flexion = (angle: number | null): number | null => (angle == null ? null : 180 - angle)

/** Neigung des Segments von → nach gegen die Bildsenkrechte (0 = senkrecht, unabhängig von der Richtung bis 180). */
export function inclination(from: Vec2 | null, to: Vec2 | null): number | null {
  if (!from || !to) return null
  return inclinationFromVertical2(v2(from, to))
}

/** Rumpfneigung gegen die Bildsenkrechte (0 = aufrecht). */
export function trunkIncl(s: BiomechSample): number | null {
  return inclination(mid(pt(s, 'hip', 'L'), pt(s, 'hip', 'R')), mid(pt(s, 'shoulder', 'L'), pt(s, 'shoulder', 'R')))
}

/** Rumpfneigung aus den Punkten einer Seite (Seitenansicht, wenn die abgewandte Seite verdeckt ist). */
export function trunkInclSide(s: BiomechSample, side: BodySide): number | null {
  const h = pt(s, 'hip', side)
  const sh = pt(s, 'shoulder', side)
  return h && sh ? inclination(h, sh) : null
}

/** Unterschenkelneigung (Knie → Knöchel) gegen die Senkrechte. */
export function shankIncl(s: BiomechSample, side: BodySide): number | null {
  return inclination(pt(s, 'ankle', side), pt(s, 'knee', side))
}

/**
 * Frontaler Projektionswinkel des Knies (FPPA nach Munro 2012): Abweichung von
 * der Geraden Hüfte–Knie–Knöchel in der Bildebene, Grad. Positiv: Knie liegt
 * zur Körpermitte hin (zur anderen Hüfte), negativ: nach außen. Nur Beschreibung.
 */
export function kneeFppa(s: BiomechSample, side: BodySide): number | null {
  const H = pt(s, 'hip', side)
  const K = pt(s, 'knee', side)
  const A = pt(s, 'ankle', side)
  const other = pt(s, 'hip', side === 'L' ? 'R' : 'L')
  if (!H || !K || !A || !other) return null
  const ang = jointAngle2(H, K, A)
  if (ang == null) return null
  const dev = 180 - ang
  // Lage des Knies zur Linie Hüfte → Knöchel; Vorzeichen zur anderen Hüfte hin = medial.
  const line = v2(H, A)
  const cross = (u: Vec2, w: Vec2) => u.x * w.y - u.y * w.x
  const kneeSide = cross(line, v2(H, K))
  const medialSide = cross(line, v2(H, other))
  if (kneeSide === 0 || medialSide === 0) return 0
  return Math.sign(kneeSide) === Math.sign(medialSide) ? dev : -dev
}

/** Neigung einer Querlinie (links → rechts) gegen die Bildwaagerechte, Grad; positiv: rechte Seite höher im Bild. */
export function lineTilt(s: BiomechSample, name: BioPoint): number | null {
  const L = pt(s, name, 'L')
  const R = pt(s, name, 'R')
  if (!L || !R) return null
  const dx = Math.abs(R.x - L.x)
  if (dx === 0) return null
  return (Math.atan2(L.y - R.y, dx) * 180) / Math.PI
}

/**
 * Seitliche Lage der Hüftmitte über der Knöchelmitte in Rumpflängen,
 * positiv zur rechten Körperseite (Richtung linke → rechte Hüfte; damit
 * unabhängig von Spiegelung). Frontansicht.
 */
export function hipLateral(s: BiomechSample, scale: number): number | null {
  const lh = pt(s, 'hip', 'L')
  const rh = pt(s, 'hip', 'R')
  const am = mid(pt(s, 'ankle', 'L'), pt(s, 'ankle', 'R'))
  if (!lh || !rh || !am || !(scale > 0)) return null
  const dir = v2(lh, rh)
  const n = Math.hypot(dir.x, dir.y)
  if (n === 0) return null
  const hm = { x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2 }
  return ((hm.x - am.x) * dir.x + (hm.y - am.y) * dir.y) / n / scale
}
