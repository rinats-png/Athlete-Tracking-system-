/**
 * Kleine Vektor- und Zufallsrechnung für den Bewegungsgenerator (R12.3).
 *
 * Weltkoordinaten in Metern, rechtshändig: x = links des Athleten (bei
 * Gierwinkel 0), y = oben, z = vorn (Blickrichtung des Athleten). Drehungen
 * in Grad. Eine positive Drehung um x führt y nach z («oben → vorn»).
 *
 * Zufall nur mit festem Keim: jeder Lauf erzeugt dieselben Daten.
 */

export interface V3 {
  x: number
  y: number
  z: number
}

export const v3 = (x: number, y: number, z: number): V3 => ({ x, y, z })
export const NULL3: V3 = { x: 0, y: 0, z: 0 }
export const add = (a: V3, b: V3): V3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z })
export const sub = (a: V3, b: V3): V3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })
export const mul = (a: V3, s: number): V3 => ({ x: a.x * s, y: a.y * s, z: a.z * s })
export const dot = (a: V3, b: V3): number => a.x * b.x + a.y * b.y + a.z * b.z
export const cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x })
export const len = (a: V3): number => Math.hypot(a.x, a.y, a.z)
export const dist = (a: V3, b: V3): number => len(sub(a, b))
export const lerp = (a: number, b: number, s: number): number => a + (b - a) * s
export const lerp3 = (a: V3, b: V3, s: number): V3 => ({ x: lerp(a.x, b.x, s), y: lerp(a.y, b.y, s), z: lerp(a.z, b.z, s) })
export const norm = (a: V3): V3 => {
  const l = len(a)
  return l < 1e-12 ? { x: 0, y: 0, z: 0 } : mul(a, 1 / l)
}
export const RAD = Math.PI / 180
export const DEG = 180 / Math.PI
export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))

/** Winkel zwischen zwei Vektoren in Grad (0..180). */
export const angleBetween = (a: V3, b: V3): number => {
  const n = len(a) * len(b)
  if (n < 1e-12) return 0
  return Math.acos(clamp(dot(a, b) / n, -1, 1)) * DEG
}

/** Gelenkwinkel am Punkt b zwischen a und c (3D, 180 = gestreckt). */
export const joint3 = (a: V3, b: V3, c: V3): number => angleBetween(sub(a, b), sub(c, b))

/** 3×3-Matrix, zeilenweise. */
export type M3 = readonly [number, number, number, number, number, number, number, number, number]
export const I3: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1]

export const apply = (m: M3, v: V3): V3 => ({
  x: m[0] * v.x + m[1] * v.y + m[2] * v.z,
  y: m[3] * v.x + m[4] * v.y + m[5] * v.z,
  z: m[6] * v.x + m[7] * v.y + m[8] * v.z,
})

export const mmul = (a: M3, b: M3): M3 => [
  a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
  a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
  a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
]

export const transpose = (m: M3): M3 => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]

/** Drehung um x (oben → vorn bei positivem Winkel). */
export const rotX = (deg: number): M3 => {
  const c = Math.cos(deg * RAD)
  const s = Math.sin(deg * RAD)
  return [1, 0, 0, 0, c, -s, 0, s, c]
}
/** Drehung um y (vorn → links bei positivem Winkel). */
export const rotY = (deg: number): M3 => {
  const c = Math.cos(deg * RAD)
  const s = Math.sin(deg * RAD)
  return [c, 0, s, 0, 1, 0, -s, 0, c]
}
/** Drehung um z (links → oben bei positivem Winkel). */
export const rotZ = (deg: number): M3 => {
  const c = Math.cos(deg * RAD)
  const s = Math.sin(deg * RAD)
  return [c, -s, 0, s, c, 0, 0, 0, 1]
}

/** Drehung um eine beliebige Achse (Rodrigues). */
export const rotAxis = (axis: V3, deg: number): M3 => {
  const u = norm(axis)
  const c = Math.cos(deg * RAD)
  const s = Math.sin(deg * RAD)
  const t = 1 - c
  return [
    c + u.x * u.x * t, u.x * u.y * t - u.z * s, u.x * u.z * t + u.y * s,
    u.y * u.x * t + u.z * s, c + u.y * u.y * t, u.y * u.z * t - u.x * s,
    u.z * u.x * t - u.y * s, u.z * u.y * t + u.x * s, c + u.z * u.z * t,
  ]
}

/** Gleichverteilter Zufall mit festem Keim (mulberry32). */
export interface Zufall {
  /** 0 ≤ x < 1 */
  next: () => number
  /** Gleichverteilt in [a, b). */
  range: (a: number, b: number) => number
  /** Standardnormalverteilt (Box-Muller). */
  gauss: () => number
  /** true mit Wahrscheinlichkeit p. */
  chance: (p: number) => boolean
  pick: <T>(xs: readonly T[]) => T
}

export function zufall(seed: number): Zufall {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  let spare: number | null = null
  const gauss = () => {
    if (spare != null) {
      const s = spare
      spare = null
      return s
    }
    let u = 0
    while (u <= 1e-12) u = next()
    const v = next()
    const r = Math.sqrt(-2 * Math.log(u))
    spare = r * Math.sin(2 * Math.PI * v)
    return r * Math.cos(2 * Math.PI * v)
  }
  return {
    next,
    range: (lo, hi) => lo + (hi - lo) * next(),
    gauss,
    chance: (p) => next() < p,
    pick: (xs) => xs[Math.floor(next() * xs.length) % xs.length],
  }
}

/** Keim aus Text und Zahlen (stabil, unabhängig von der Reihenfolge der Läufe). */
export function keim(...teile: (string | number)[]): number {
  let h = 2166136261
  for (const t of teile.join('|')) {
    h ^= t.charCodeAt(0)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Glatter Übergang 0 → 1 mit verschwindender Geschwindigkeit und Beschleunigung an den Enden (minimaler Ruck). */
export const minRuck = (s: number): number => {
  const u = clamp(s, 0, 1)
  return u * u * u * (10 - 15 * u + 6 * u * u)
}

/** Glockenförmiger Verlauf 0 → 1 → 0 über [0, 1], Umkehr bei `peak`, Halten `hold` (Anteil) am Umkehrpunkt. */
export function hinUndZurueck(phase: number, peak = 0.5, hold = 0): number {
  const p = clamp(phase, 0, 1)
  const a = Math.max(0.01, peak - hold / 2)
  const b = Math.min(0.99, peak + hold / 2)
  if (p <= a) return minRuck(p / a)
  if (p < b) return 1
  return 1 - minRuck((p - b) / (1 - b))
}
