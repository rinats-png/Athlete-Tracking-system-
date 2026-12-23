/**
 * Hantelweg und -geschwindigkeit aus einem Video (E3, docs/hantelweg-app.md).
 *
 * Reine Rechnung auf verkleinerten Graustufenbildern — kein React, kein
 * Netz, kein Speicher. Das Lesen der Videobilder liegt in
 * `src/lib/videoFrames.ts`, die Oberfläche in
 * `src/features/motion/BarPathScreen.tsx`.
 *
 * Dieselbe Messkette wie das Prüfwerkzeug `bewegungsanalyse/bewegung/hantel.py`,
 * in TypeScript nachgebaut (ohne OpenCV, ohne neue Bibliothek):
 *
 *  1. Kanten: Gauß-Glättung, Sobel, Unterdrückung der Nicht-Maxima.
 *  2. Kandidaten: Kreis-Hough über die Gradientenrichtung, nur im erwarteten
 *     Radiusbereich und — sobald verfolgt wird — nur im Fenster um die
 *     Vorhersage des Kalman-Filters.
 *  3. Verfeinerung: Ellipse durch die stärksten Kantenpunkte im Ring um den
 *     Kandidaten (je Winkelabschnitt einer, subpixelgenau). Die große
 *     Halbachse ist auch bei leicht gedrehter Hantelachse der Scheibenradius.
 *  4. Verfolgung: Kalman-Filter mit konstanter Geschwindigkeit über die echten
 *     Bildzeitpunkte, danach Rauch-Tung-Striebel-Glättung (zweiseitig, ohne
 *     Phasenverschiebung). Die geglättete Geschwindigkeit kommt aus dem Filter.
 *  5. Maßstab: Pixel je Meter aus dem Scheibendurchmesser (Standard 0,45 m),
 *     nur aus ruhigen Bildern (Bewegungsunschärfe streckt die Scheibe).
 *  6. Auswertung: Wiederholungen aus der senkrechten Bahn, mittlere und
 *     höchste konzentrische Geschwindigkeit, seitliche Abweichung, Tempoverlust
 *     im Satz, Fehlerband aus Bildrate und Scheibengröße in Pixeln.
 *
 * Warum Hough mit Radiusbereich UND optionalem Antippen statt reiner
 * Verfolgung aus einem angetippten Kreis: Eine reine Vorlagenverfolgung
 * driftet, sobald sich die Scheibe im Licht dreht oder verwischt, und sie
 * misst den Radius nicht in jedem Bild — der Maßstab hinge an einem einzigen
 * Tipp. Die Kreissuche findet die Scheibe in jedem Bild neu (kein Driften)
 * und misst ihren Durchmesser jedes Mal mit. Das Antippen dient nur dazu, die
 * richtige Scheibe zu wählen (Hintergrundscheiben, Ständer); ohne Tipp wählt
 * die App den Kreis, der sich senkrecht bewegt (`chooseAnchor`).
 *
 * Grenzen: nur an gerenderten Scheiben geprüft (tests/barPath.spec.ts). Bunte,
 * teilverdeckte oder gegen das Licht stehende Scheiben können täuschen; der
 * Maßstab gilt in der Ebene der Scheibe. Die Werte in m/s sind deshalb bis zur
 * Prüfung gegen ein Messgerät NICHT freigegeben (`src/data/barPathValidation.ts`).
 */

import { bestOfZ975 } from './studentT'
import type { ReviewState } from '@/domain/trainingTypes'
import type { PlanMode } from '@/domain/planMode'
import type { StoredMotionEntry } from '@/lib/store/localStore'

// ---------------------------------------------------------------------------
// Bilder
// ---------------------------------------------------------------------------

/** Ein Graustufenbild, ein Byte je Pixel, zeilenweise. */
export interface GrayFrame {
  width: number
  height: number
  data: Uint8Array | Uint8ClampedArray
}

/** RGBA (wie `ImageData.data`) → Graustufen nach BT.601. */
export function toGray(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number): GrayFrame {
  const n = width * height
  const out = new Uint8Array(n)
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    out[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8
  }
  return { width, height, data: out }
}

/** Analysegröße: die längere Bildseite höchstens `maxSide` Pixel. */
export function analysisSize(width: number, height: number, maxSide = 640): { width: number; height: number; scale: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)), scale }
}

export interface Roi {
  x0: number
  y0: number
  x1: number
  y1: number
}

// ---------------------------------------------------------------------------
// 1. Kanten
// ---------------------------------------------------------------------------

interface EdgeMap {
  /** Linke obere Ecke des Ausschnitts im Bild. */
  ox: number
  oy: number
  w: number
  h: number
  gx: Float32Array
  gy: Float32Array
  mag: Float32Array
  /** Kantenpixel (Index im Ausschnitt) nach Nicht-Maxima-Unterdrückung, nur innerhalb der Suchfläche. */
  edges: Int32Array
}

const BLUR_SIGMA = 1.2
const BLUR_KERNEL = (() => {
  const r = 3
  const k: number[] = []
  let s = 0
  for (let i = -r; i <= r; i++) {
    const v = Math.exp(-(i * i) / (2 * BLUR_SIGMA * BLUR_SIGMA))
    k.push(v)
    s += v
  }
  return k.map((v) => v / s)
})()

function clampRoi(frame: GrayFrame, roi?: Roi | null): Roi {
  if (!roi) return { x0: 0, y0: 0, x1: frame.width, y1: frame.height }
  return {
    x0: Math.max(0, Math.floor(roi.x0)),
    y0: Math.max(0, Math.floor(roi.y0)),
    x1: Math.min(frame.width, Math.ceil(roi.x1)),
    y1: Math.min(frame.height, Math.ceil(roi.y1)),
  }
}

function edgeMap(frame: GrayFrame, roi: Roi): EdgeMap | null {
  const m = 5
  const ox = Math.max(0, roi.x0 - m)
  const oy = Math.max(0, roi.y0 - m)
  const ex = Math.min(frame.width, roi.x1 + m)
  const ey = Math.min(frame.height, roi.y1 + m)
  const w = ex - ox
  const h = ey - oy
  if (w < 8 || h < 8) return null
  const src = frame.data
  const fw = frame.width
  const r = (BLUR_KERNEL.length - 1) / 2
  // Gauß getrennt: erst waagrecht, dann senkrecht, Rand wiederholt.
  const tmp = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    const row = (oy + y) * fw
    for (let x = 0; x < w; x++) {
      let s = 0
      for (let k = -r; k <= r; k++) {
        let xx = ox + x + k
        if (xx < 0) xx = 0
        else if (xx >= fw) xx = fw - 1
        s += BLUR_KERNEL[k + r] * src[row + xx]
      }
      tmp[y * w + x] = s
    }
  }
  const blur = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0
      for (let k = -r; k <= r; k++) {
        let yy = y + k
        if (yy < 0) yy = 0
        else if (yy >= h) yy = h - 1
        s += BLUR_KERNEL[k + r] * tmp[yy * w + x]
      }
      blur[y * w + x] = s
    }
  }
  const gx = new Float32Array(w * h)
  const gy = new Float32Array(w * h)
  const mag = new Float32Array(w * h)
  const hist = new Uint32Array(1100)
  let count = 0
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      const a = blur[i - w - 1], b = blur[i - w], c = blur[i - w + 1]
      const d = blur[i - 1], f = blur[i + 1]
      const g = blur[i + w - 1], hh = blur[i + w], k = blur[i + w + 1]
      const sx = c + 2 * f + k - a - 2 * d - g
      const sy = g + 2 * hh + k - a - 2 * b - c
      const mm = Math.sqrt(sx * sx + sy * sy)
      gx[i] = sx
      gy[i] = sy
      mag[i] = mm
      hist[Math.min(1099, mm | 0)]++
      count++
    }
  }
  // Schwelle: Anteil des 99. Perzentils, mit Untergrenze gegen Bildrauschen.
  let acc = 0
  let p99 = 0
  for (let i = hist.length - 1; i >= 0; i--) {
    acc += hist[i]
    if (acc >= count * 0.01) {
      p99 = i
      break
    }
  }
  const thr = Math.max(20, 0.18 * p99)
  const list: number[] = []
  const rx0 = roi.x0 - ox, ry0 = roi.y0 - oy, rx1 = roi.x1 - ox, ry1 = roi.y1 - oy
  for (let y = Math.max(1, ry0); y < Math.min(h - 1, ry1); y++) {
    for (let x = Math.max(1, rx0); x < Math.min(w - 1, rx1); x++) {
      const i = y * w + x
      const mm = mag[i]
      if (mm < thr) continue
      // Nicht-Maxima-Unterdrückung entlang der Gradientenrichtung (vier Richtungen).
      const ax = Math.abs(gx[i]), ay = Math.abs(gy[i])
      let n1: number, n2: number
      if (ay <= 0.4142 * ax) {
        n1 = mag[i - 1]
        n2 = mag[i + 1]
      } else if (ax <= 0.4142 * ay) {
        n1 = mag[i - w]
        n2 = mag[i + w]
      } else if (gx[i] * gy[i] > 0) {
        n1 = mag[i - w - 1]
        n2 = mag[i + w + 1]
      } else {
        n1 = mag[i - w + 1]
        n2 = mag[i + w - 1]
      }
      if (mm >= n1 && mm > n2) list.push(i)
    }
  }
  return { ox, oy, w, h, gx, gy, mag, edges: Int32Array.from(list) }
}

// ---------------------------------------------------------------------------
// 2. Kandidaten (Kreis-Hough über die Gradientenrichtung)
// ---------------------------------------------------------------------------

export interface CircleCandidate {
  cx: number
  cy: number
  r: number
  /** Anteil des Umfangs mit passenden Kanten, 0..1. */
  support: number
}

function houghCircles(em: EdgeMap, rMin: number, rMax: number, maxCandidates: number): CircleCandidate[] {
  const { w, h, gx, gy, mag, edges } = em
  if (edges.length < 12) return []
  const accum = new Float32Array(w * h)
  const span = Math.max(1, rMax - rMin)
  const step = Math.max(1, span / 48)
  for (let e = 0; e < edges.length; e++) {
    const i = edges[e]
    const x = i % w
    const y = (i - x) / w
    const m = mag[i]
    const ux = gx[i] / m
    const uy = gy[i] / m
    for (let r = rMin; r <= rMax; r += step) {
      // Beide Richtungen: die Scheibe kann dunkler oder heller als der Grund sein.
      let cx = Math.round(x + r * ux), cy = Math.round(y + r * uy)
      if (cx >= 0 && cy >= 0 && cx < w && cy < h) accum[cy * w + cx] += 1
      cx = Math.round(x - r * ux)
      cy = Math.round(y - r * uy)
      if (cx >= 0 && cy >= 0 && cx < w && cy < h) accum[cy * w + cx] += 1
    }
  }
  // Glätten (3×3 zweimal): Ellipsen streuen ihre Stimmen um die Mitte.
  let a = accum
  for (let pass = 0; pass < 2; pass++) {
    const b = new Float32Array(w * h)
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x
        b[i] = a[i - w - 1] + a[i - w] + a[i - w + 1] + a[i - 1] + a[i] + a[i + 1] + a[i + w - 1] + a[i + w] + a[i + w + 1]
      }
    }
    a = b
  }
  let max = 0
  for (let i = 0; i < a.length; i++) if (a[i] > max) max = a[i]
  if (max <= 0) return []
  const peaks: { i: number; v: number }[] = []
  const floor = 0.2 * max
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      const v = a[i]
      if (v < floor) continue
      if (v >= a[i - 1] && v > a[i + 1] && v >= a[i - w] && v > a[i + w] && v >= a[i - w - 1] && v > a[i + w + 1] && v >= a[i - w + 1] && v > a[i + w - 1]) {
        peaks.push({ i, v })
      }
    }
  }
  peaks.sort((p, q) => q.v - p.v)
  const chosen: { x: number; y: number }[] = []
  const minDist = Math.max(4, 0.8 * rMin)
  for (const p of peaks) {
    const x = p.i % w
    const y = (p.i - x) / w
    if (chosen.some((c) => Math.hypot(c.x - x, c.y - y) < minDist)) continue
    chosen.push({ x, y })
    if (chosen.length >= maxCandidates * 2) break
  }
  // Radius je Mitte: Abstandshistogramm der Kantenpunkte mit radialem Gradienten.
  const out: CircleCandidate[] = []
  const dLo = 0.8 * rMin
  const dHi = 1.2 * rMax
  const bins = Math.ceil(dHi) + 3
  for (const c of chosen) {
    const hist = new Float32Array(bins)
    for (let e = 0; e < edges.length; e++) {
      const i = edges[e]
      const x = i % w
      const y = (i - x) / w
      const dx = x - c.x
      const dy = y - c.y
      const d = Math.hypot(dx, dy)
      if (d < dLo || d > dHi) continue
      const align = Math.abs(gx[i] * dx + gy[i] * dy) / (mag[i] * d)
      if (align < 0.85) continue
      hist[Math.round(d)] += 1
    }
    let best = -1
    let bestV = 0
    for (let r = Math.max(1, Math.floor(rMin)); r <= Math.min(bins - 2, Math.ceil(rMax)); r++) {
      const v = hist[r - 1] + hist[r] + hist[r + 1]
      if (v > bestV) {
        bestV = v
        best = r
      }
    }
    if (best < 0) continue
    out.push({ cx: c.x + em.ox, cy: c.y + em.oy, r: best, support: Math.min(1, bestV / (2 * Math.PI * best)) })
  }
  out.sort((p, q) => q.support - p.support)
  return out.slice(0, maxCandidates)
}

// ---------------------------------------------------------------------------
// 3. Verfeinerung: Ellipse durch die Kantenpunkte
// ---------------------------------------------------------------------------

/** Eine gefundene Scheibe in Pixeln des Analysebildes. */
export interface PlateFit {
  cx: number
  cy: number
  /** Große Halbachse = Scheibenradius in Pixeln. */
  major: number
  minor: number
  /**
   * Richtung der großen Halbachse im Bild (Bogenmaß, −π/2 … π/2, y nach
   * unten). Bei einem Kreis (minor ≈ major) ohne Bedeutung.
   */
  angle: number
  /** Anteil des Umfangs (36 Abschnitte) mit Kantenpunkten auf der Ellipse, 0..1. */
  coverage: number
  /**
   * Anteil der Kantenpunkte mit derselben Helligkeitsrichtung (innen dunkler
   * als außen oder umgekehrt), 0,5..1. Eine Scheibe vor einem Hintergrund
   * hat überall dieselbe; ein aus Bildrauschen oder Kanten verschiedener
   * Dinge zusammengesetzter «Kreis» nicht.
   */
  polarity: number
  /** Median des Abstands der Kantenpunkte zur Ellipse, Pixel. */
  residPx: number
}

interface Ellipse {
  cx: number
  cy: number
  major: number
  minor: number
  /** Richtung der großen Halbachse (Bogenmaß, −π/2 … π/2). */
  angle: number
  conic: number[]
  mx: number
  my: number
  s: number
}

function solve(A: number[][], b: number[]): number[] | null {
  const n = b.length
  const M = A.map((row, i) => [...row, b[i]])
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r
    if (Math.abs(M[p][c]) < 1e-12) return null
    ;[M[c], M[p]] = [M[p], M[c]]
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c]
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]
    }
  }
  const x = new Array<number>(n).fill(0)
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n]
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k]
    x[r] = s / M[r][r]
  }
  return x
}

/** Kegelschnitt a·u² + b·uv + c·v² + d·u + e·v = 1 durch die Punkte (normiert), daraus Ellipse. */
export function fitEllipse(xs: number[], ys: number[]): Ellipse | null {
  const n = xs.length
  if (n < 6) return null
  let mx = 0, my = 0
  for (let i = 0; i < n; i++) {
    mx += xs[i]
    my += ys[i]
  }
  mx /= n
  my /= n
  let s = 0
  for (let i = 0; i < n; i++) s += (xs[i] - mx) ** 2 + (ys[i] - my) ** 2
  s = Math.sqrt(s / n) || 1
  const A = Array.from({ length: 5 }, () => new Array<number>(5).fill(0))
  const B = new Array<number>(5).fill(0)
  for (let i = 0; i < n; i++) {
    const u = (xs[i] - mx) / s
    const v = (ys[i] - my) / s
    const row = [u * u, u * v, v * v, u, v]
    for (let j = 0; j < 5; j++) {
      B[j] += row[j]
      for (let k = 0; k < 5; k++) A[j][k] += row[j] * row[k]
    }
  }
  const p = solve(A, B)
  if (!p) return null
  const [a, b, c, d, e] = p
  const det = 4 * a * c - b * b
  if (det <= 0) return null // keine Ellipse
  const u0 = (b * e - 2 * c * d) / det
  const v0 = (b * d - 2 * a * e) / det
  const F0 = a * u0 * u0 + b * u0 * v0 + c * v0 * v0 + d * u0 + e * v0 - 1
  const tr = (a + c) / 2
  const disc = Math.sqrt(((a - c) / 2) ** 2 + (b / 2) ** 2)
  const l1 = tr + disc
  const l2 = tr - disc
  const q1 = -F0 / l1
  const q2 = -F0 / l2
  if (!(q1 > 0 && q2 > 0)) return null
  const ax1 = Math.sqrt(q1) * s
  const ax2 = Math.sqrt(q2) * s
  // Die quadratische Form ist in Richtung ½·atan2(b, a − c) am größten: dort
  // liegt die KLEINE Halbachse; die große steht senkrecht dazu.
  let angle = 0.5 * Math.atan2(b, a - c) + Math.PI / 2
  if (angle > Math.PI / 2) angle -= Math.PI
  return { cx: mx + u0 * s, cy: my + v0 * s, major: Math.max(ax1, ax2), minor: Math.min(ax1, ax2), angle, conic: p, mx, my, s }
}

/** Näherung des geometrischen Abstands eines Punktes zur Ellipse (Sampson, erste Ordnung). */
function ellipseResidual(el: Ellipse, x: number, y: number): number {
  const [a, b, c, d, e] = el.conic
  const u = (x - el.mx) / el.s
  const v = (y - el.my) / el.s
  const q = a * u * u + b * u * v + c * v * v + d * u + e * v - 1
  const gu = 2 * a * u + b * v + d
  const gv = b * u + 2 * c * v + e
  const g = Math.hypot(gu, gv) || 1e-9
  return (q / g) * el.s
}

function bilinear(arr: Float32Array, w: number, h: number, x: number, y: number): number {
  if (x < 0 || y < 0 || x >= w - 1 || y >= h - 1) return 0
  const x0 = Math.floor(x), y0 = Math.floor(y)
  const fx = x - x0, fy = y - y0
  const i = y0 * w + x0
  return arr[i] * (1 - fx) * (1 - fy) + arr[i + 1] * fx * (1 - fy) + arr[i + w] * (1 - fx) * fy + arr[i + w + 1] * fx * fy
}

function refineOnEdges(em: EdgeMap, cand: CircleCandidate): PlateFit | null {
  const { w, h, gx, gy, mag, edges } = em
  const cx = cand.cx - em.ox
  const cy = cand.cy - em.oy
  const r = cand.r
  const BINS = 72
  const bestI = new Int32Array(BINS).fill(-1)
  const bestM = new Float32Array(BINS)
  for (let e = 0; e < edges.length; e++) {
    const i = edges[e]
    const x = i % w
    const y = (i - x) / w
    const dx = x - cx
    const dy = y - cy
    const d = Math.hypot(dx, dy)
    if (d < 0.75 * r || d > 1.3 * r) continue
    const align = Math.abs(gx[i] * dx + gy[i] * dy) / (mag[i] * d)
    if (align < 0.7) continue
    const bin = Math.min(BINS - 1, Math.floor(((Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI)) * BINS))
    if (mag[i] > bestM[bin]) {
      bestM[bin] = mag[i]
      bestI[bin] = i
    }
  }
  let xs: number[] = []
  let ys: number[] = []
  let bin: number[] = []
  let ids: number[] = []
  for (let k = 0; k < BINS; k++) {
    const i = bestI[k]
    if (i < 0) continue
    const x = i % w
    const y = (i - x) / w
    const m0 = mag[i]
    const ux = gx[i] / m0
    const uy = gy[i] / m0
    // Subpixel: Parabel durch den Betrag eine Stelle vor und nach der Kante.
    const mm = bilinear(mag, w, h, x - ux, y - uy)
    const mp = bilinear(mag, w, h, x + ux, y + uy)
    const den = mm - 2 * m0 + mp
    let off = den < 0 ? (0.5 * (mm - mp)) / den : 0
    if (off > 0.5) off = 0.5
    else if (off < -0.5) off = -0.5
    xs.push(x + off * ux + em.ox)
    ys.push(y + off * uy + em.oy)
    bin.push(k)
    ids.push(i)
  }
  if (xs.length < 12) return null
  let el = fitEllipse(xs, ys)
  if (!el) return null
  // Ein Durchgang ohne Ausreißer (Stange, Hände, innerer Ring).
  for (let pass = 0; pass < 2; pass++) {
    const res = xs.map((x, i) => Math.abs(ellipseResidual(el!, x, ys[i])))
    const sorted = [...res].sort((p, q) => p - q)
    const med = sorted[Math.floor(sorted.length / 2)]
    const lim = Math.max(1.2, 2.5 * med)
    const keep = res.map((v) => v <= lim)
    if (keep.every(Boolean)) break
    xs = xs.filter((_, i) => keep[i])
    ys = ys.filter((_, i) => keep[i])
    bin = bin.filter((_, i) => keep[i])
    ids = ids.filter((_, i) => keep[i])
    if (xs.length < 12) return null
    const next = fitEllipse(xs, ys)
    if (!next) return null
    el = next
  }
  if (!(el.major > 0.6 * r && el.major < 1.4 * r) || el.minor < 0.5 * el.major) return null
  const covered = new Set(bin.map((k) => Math.floor(k / 2)))
  let outward = 0
  for (const i of ids) {
    const x = (i % w) + em.ox
    const y = Math.floor(i / w) + em.oy
    if (gx[i] * (x - el.cx) + gy[i] * (y - el.cy) > 0) outward++
  }
  const share = ids.length ? outward / ids.length : 0.5
  const resid = xs.map((x, i) => Math.abs(ellipseResidual(el!, x, ys[i]))).sort((p, q) => p - q)
  return {
    cx: el.cx,
    cy: el.cy,
    major: el.major,
    minor: el.minor,
    angle: el.angle,
    coverage: covered.size / 36,
    polarity: Math.max(share, 1 - share),
    residPx: resid[Math.floor(resid.length / 2)],
  }
}

/**
 * Scheiben in einem Bild: Kreis-Hough im Radiusbereich, dann Ellipse.
 * Ergebnis nach Abdeckung des Umfangs sortiert.
 */
export function findPlates(frame: GrayFrame, rMin: number, rMax: number, roi?: Roi | null, maxCandidates = 6): PlateFit[] {
  const area = clampRoi(frame, roi)
  if (area.x1 - area.x0 < 8 || area.y1 - area.y0 < 8) return []
  const em = edgeMap(frame, area)
  if (!em) return []
  const lo = Math.max(3, rMin)
  const hi = Math.max(lo + 1, rMax)
  const out: PlateFit[] = []
  for (const c of houghCircles(em, lo, hi, maxCandidates)) {
    const f = refineOnEdges(em, c)
    if (!f) continue
    if (f.major < 0.85 * lo || f.major > 1.15 * hi) continue
    if (out.some((o) => Math.hypot(o.cx - f.cx, o.cy - f.cy) < 0.5 * f.major)) continue
    out.push(f)
  }
  out.sort((p, q) => plateQuality(q) - plateQuality(p))
  return out
}

/**
 * Güte eines gefundenen Kreises, 0..1: Abdeckung des Umfangs × gleiche
 * Helligkeitsrichtung × Sitz der Kanten (Abstand zur Ellipse gegen 1 px,
 * die Kantenlage wie `measNoisePx`). Nur zum Vergleichen von Kandidaten im
 * selben Bild, keine Schwelle. Gemessen (künstlich, Bildrauschen σ 14, R12.11):
 * Scheibe ≈ 1,0 · 1,0 · 0,9; «Kreise» aus Rauschen und Personenkanten
 * ≤ 0,86 · 0,5–0,89 · 0,2–0,45 — ohne den Sitz der Kanten wären sie fast so
 * gut wie die Scheibe und würden als zweite Scheibe gelten.
 */
export function plateQuality(f: PlateFit): number {
  return (f.coverage * f.polarity) / (1 + f.residPx)
}

// ---------------------------------------------------------------------------
// Startwahl: welche Scheibe?
// ---------------------------------------------------------------------------

/** Die gewählte Scheibe: senkrechte Lage `x`, Radius `r`; mit Tipp auch `y` und Zeitpunkt. */
export interface Anchor {
  x: number
  r: number
  y?: number
  t?: number
}

/** Standard-Suchbereich des Radius ohne Tipp: 1/30 bis 1/4 der kürzeren Bildseite. */
export function defaultRadiusRange(width: number, height: number): [number, number] {
  const s = Math.min(width, height)
  return [Math.max(5, s / 30), s / 4]
}

/** Antippen: die Scheibe, deren Mitte dem Tipp am nächsten liegt (höchstens ein Radius daneben). */
export function anchorFromTap(frame: GrayFrame, x: number, y: number, t = 0): Anchor | null {
  const [rMin, rMax] = defaultRadiusRange(frame.width, frame.height)
  const roi = { x0: x - 1.6 * rMax, y0: y - 1.6 * rMax, x1: x + 1.6 * rMax, y1: y + 1.6 * rMax }
  const fits = findPlates(frame, rMin, rMax, roi, 8).filter((f) => f.coverage >= 0.4)
  let best: PlateFit | null = null
  let bestD = Infinity
  for (const f of fits) {
    const d = Math.hypot(f.cx - x, f.cy - y)
    if (d <= Math.max(f.major, 8) && d < bestD) {
      best = f
      bestD = d
    }
  }
  return best ? { x: best.cx, y: best.cy, r: best.major, t } : null
}

/**
 * Ohne Tipp: aus Stichproben über das Video den Kreis wählen, der sich
 * senkrecht bewegt. Gruppiert werden Kandidaten mit ähnlichem Radius und
 * ähnlicher waagrechter Lage (die Hantel läuft fast senkrecht); gewählt wird
 * die Gruppe mit der größten senkrechten Spanne. Eine ruhende Scheibe im
 * Hintergrund hat keine Spanne.
 *
 * Verwechslungsschutz (R12.11): Die Spanne wird in EINEM gemeinsamen Maß
 * gemessen (Radius des größten Kreises), nicht im eigenen Radius jeder
 * Gruppe — sonst gewänne ein kleiner Kreis, der sich mitbewegt (der Kopf bei
 * der Kniebeuge), allein weil sein eigener Radius klein ist. Bei gleicher
 * Bewegung entscheidet dann die Größe (Faktor √(r / größter r)): die
 * Hantelscheibe ist bei seitlicher Aufnahme der größte bewegte Kreis. Wer
 * kleine Scheiben benutzt, tippt die Scheibe an.
 */
export function chooseAnchor(samples: { t: number; fits: PlateFit[] }[]): Anchor | null {
  const all: { t: number; f: PlateFit }[] = []
  for (const s of samples) for (const f of s.fits) if (f.coverage >= 0.5) all.push({ t: s.t, f })
  if (!all.length) return null
  type Group = { items: { t: number; f: PlateFit }[] }
  const groups: Group[] = []
  for (const it of all) {
    const g = groups.find((gr) => {
      const r = median(gr.items.map((x) => x.f.major))
      const x = median(gr.items.map((x) => x.f.cx))
      return Math.abs(it.f.major - r) < 0.2 * r && Math.abs(it.f.cx - x) < 1.2 * r
    })
    if (g) g.items.push(it)
    else groups.push({ items: [it] })
  }
  const minFrames = Math.min(3, samples.length)
  const eligible = groups.filter((g) => new Set(g.items.map((x) => x.t)).size >= minFrames)
  if (!eligible.length) return null
  const rRef = Math.max(...eligible.map((g) => median(g.items.map((x) => x.f.major))))
  let best: Group | null = null
  let bestScore = -1
  for (const g of eligible) {
    const frames = new Set(g.items.map((x) => x.t)).size
    const ys = g.items.map((x) => x.f.cy)
    const r = median(g.items.map((x) => x.f.major))
    const span = (Math.max(...ys) - Math.min(...ys)) / rRef
    const cov = g.items.reduce((s, x) => s + plateQuality(x.f), 0) / g.items.length
    // Bewegung zählt am meisten; ohne Bewegung entscheidet, wie oft und wie sauber; bei gleicher Bewegung die Größe.
    const score = (frames / samples.length) * cov * (0.25 + Math.min(span, 4)) * Math.sqrt(r / rRef)
    if (score > bestScore) {
      best = g
      bestScore = score
    }
  }
  if (!best) return null
  return { x: median(best.items.map((x) => x.f.cx)), r: median(best.items.map((x) => x.f.major)) }
}

// ---------------------------------------------------------------------------
// 4. Verfolgung: Kalman + Rauch-Tung-Striebel (je Achse, konstante Geschwindigkeit)
// ---------------------------------------------------------------------------

interface AxisStep {
  dt: number
  /** Vorhersage (vor der Messung) und Filterstand (nach der Messung): [p, v] und P = [p00, p01, p11]. */
  xp: [number, number]
  Pp: [number, number, number]
  xf: [number, number]
  Pf: [number, number, number]
}

class AxisKalman {
  steps: (AxisStep | null)[] = []
  private x: [number, number] | null = null
  private P: [number, number, number] = [0, 0, 0]
  constructor(private q: number, private r: number) {}

  get ready(): boolean {
    return this.x != null
  }

  predict(dt: number): { x: [number, number]; P: [number, number, number] } | null {
    if (!this.x) return null
    const [p, v] = this.x
    const [a, b, c] = this.P
    const q2 = this.q * this.q
    const x: [number, number] = [p + dt * v, v]
    // F P Fᵀ + Q, F = [[1, dt], [0, 1]], Q = q² · G Gᵀ mit G = [dt²/2, dt]
    const P: [number, number, number] = [
      a + 2 * dt * b + dt * dt * c + (q2 * dt ** 4) / 4,
      b + dt * c + (q2 * dt ** 3) / 2,
      c + q2 * dt * dt,
    ]
    return { x, P }
  }

  step(dt: number, z: number | null): void {
    if (!this.x) {
      if (z == null) {
        this.steps.push(null)
        return
      }
      this.x = [z, 0]
      this.P = [this.r * this.r, 0, 1e8]
      this.steps.push({ dt, xp: [...this.x], Pp: [...this.P], xf: [...this.x], Pf: [...this.P] })
      return
    }
    const pr = this.predict(dt)!
    let x = pr.x
    let P = pr.P
    if (z != null) {
      const S = P[0] + this.r * this.r
      const k0 = P[0] / S
      const k1 = P[1] / S
      const inn = z - x[0]
      x = [x[0] + k0 * inn, x[1] + k1 * inn]
      P = [(1 - k0) * P[0], (1 - k0) * P[1], P[2] - k1 * P[1]]
    }
    this.x = x
    this.P = P
    this.steps.push({ dt, xp: pr.x, Pp: pr.P, xf: x, Pf: P })
  }

  /** Rauch-Tung-Striebel: zweiseitig, ohne Phasenverschiebung. → [p, v] je Bild (NaN vor dem Start). */
  smooth(): { p: number[]; v: number[] } {
    const n = this.steps.length
    const p = new Array<number>(n).fill(NaN)
    const v = new Array<number>(n).fill(NaN)
    let last = n - 1
    while (last >= 0 && !this.steps[last]) last--
    if (last < 0) return { p, v }
    let xs: [number, number] = [...this.steps[last]!.xf]
    let Ps: [number, number, number] = [...this.steps[last]!.Pf]
    p[last] = xs[0]
    v[last] = xs[1]
    for (let k = last - 1; k >= 0; k--) {
      const cur = this.steps[k]
      const nxt = this.steps[k + 1]
      if (!cur || !nxt) break
      const dt = nxt.dt
      const [a, b, c] = cur.Pf
      // Pf Fᵀ
      const m00 = a + dt * b, m01 = b
      const m10 = b + dt * c, m11 = c
      // Pp⁻¹
      const [pa, pb, pc] = nxt.Pp
      const det = pa * pc - pb * pb
      if (Math.abs(det) < 1e-12) break
      const i00 = pc / det, i01 = -pb / det, i11 = pa / det
      const C00 = m00 * i00 + m01 * i01, C01 = m00 * i01 + m01 * i11
      const C10 = m10 * i00 + m11 * i01, C11 = m10 * i01 + m11 * i11
      const d0 = xs[0] - nxt.xp[0], d1 = xs[1] - nxt.xp[1]
      xs = [cur.xf[0] + C00 * d0 + C01 * d1, cur.xf[1] + C10 * d0 + C11 * d1]
      // Ps = Pf + C (Ps − Pp) Cᵀ
      const e00 = Ps[0] - pa, e01 = Ps[1] - pb, e11 = Ps[2] - pc
      const t00 = C00 * e00 + C01 * e01, t01 = C00 * e01 + C01 * e11
      const t10 = C10 * e00 + C11 * e01, t11 = C10 * e01 + C11 * e11
      Ps = [a + t00 * C00 + t01 * C01, b + t00 * C10 + t01 * C11, c + t10 * C10 + t11 * C11]
      p[k] = xs[0]
      v[k] = xs[1]
    }
    return { p, v }
  }
}

/**
 * Wie stark weißes Messrauschen von 1 px die geglättete Reihe bewegt —
 * Impulsantwort des Glätters in der Mitte einer langen, gleichmäßigen Reihe
 * (dort ist er zeitinvariant, also gilt Σh² = Rauschverstärkung):
 * `vel` Streuung der Geschwindigkeit (px/s je px), `resid` Streuung von
 * Messung − Glättung (je px). Damit wird aus der gemessenen Reststreuung
 * (`noisePx`) die Streuung der Geschwindigkeit, die allein vom Rauschen kommt.
 */
function smootherGains(q: number, r: number, dt: number): { vel: number; resid: number } {
  const N = 241
  const c = 120
  const k = new AxisKalman(q, r)
  for (let i = 0; i < N; i++) k.step(i === 0 ? 0 : dt, i === c ? 1 : 0)
  const { p, v } = k.smooth()
  const vel = Math.sqrt(v.reduce((s, x) => s + x * x, 0))
  const pp = p.reduce((s, x) => s + x * x, 0)
  return { vel, resid: Math.sqrt(Math.max(1e-9, 1 - 2 * p[c] + pp)) }
}

export interface TrackerOptions {
  /** Scheibendurchmesser in Metern (Standard 0,45 m, Wettkampfscheibe). */
  plateM?: number
  /** Gewählte Scheibe (Tipp oder `chooseAnchor`). Ohne sie: größter Kreis mit guter Abdeckung. */
  anchor?: Anchor | null
  /** Radiusbereich in Pixeln; ohne Angabe aus dem Anker bzw. der Bildgröße. */
  radiusRange?: [number, number]
  /** Messrauschen der Scheibenmitte in Pixeln. */
  measNoisePx?: number
  /** Prozessrauschen: Beschleunigung in m/s². */
  accelMs2?: number
  /** Mindestanteil des Umfangs, damit ein Bild als erkannt zählt. */
  minCoverage?: number
}

/**
 * Was in einem Bild mit der Scheibe geschah:
 * `ok` gemessen · `none` keine Scheibe · `ambiguous` zwei ähnliche Kreise im
 * Suchfenster, keiner gewertet · `size` nur Kreise anderer Größe (Kopf,
 * andere Scheibe), keiner gewertet.
 */
export type FrameStatus = 'ok' | 'none' | 'ambiguous' | 'size'

/**
 * Verwechslungsschutz (R12.11), zwei Regeln nach dem Einrasten:
 *
 *  - Größe: Ein Kreis zählt nur, wenn sein Radius höchstens
 *    {@link RADIUS_TOLERANCE} vom Median der bisher gewerteten Radien abweicht.
 *    Abschätzung statt Norm: Bewegungsunschärfe streckt die Scheibe bei
 *    2 m/s, 30 B/s und 150 px/m um etwa 5 px (halbe Belichtung), die große
 *    Halbachse damit um höchstens ~7 %; ein Kopf (0,2 m) ist neben einer
 *    45-cm-Scheibe um mehr als die Hälfte kleiner, eine 25-cm-Scheibe um
 *    ~45 %. 15 % lässt Unschärfe durch und hält beides fern.
 *  - Mehrdeutigkeit: Liegen zwei verschiedene, gleich große Kreise im
 *    Suchfenster und erreicht der zweite mindestens {@link AMBIGUITY_RATIO} des Gewichts des
 *    ersten, wird KEINER gewertet (lieber eine Lücke als ein Sprung auf die
 *    falsche Scheibe). Die Lücke fällt später unter die Abdeckungsregel.
 *    Gewicht = Güte ({@link plateQuality}) × Nähe zur Vorhersage; ohne die
 *    Güte galten bei starkem Bildrauschen Zufallskreise als zweite Scheibe und
 *    die Verfolgung rastete nie ein (Messreihe R12.11, Rauschen σ 14).
 */
export const RADIUS_TOLERANCE = 0.15
export const AMBIGUITY_RATIO = 0.7

/** Ergebnis der Verfolgung, alles in Pixeln des Analysebildes. */
export interface PlateTrack {
  t: number[]
  raw: (PlateFit | null)[]
  /** Je Bild, was mit der Scheibe geschah (siehe {@link FrameStatus}). */
  status: FrameStatus[]
  x: number[]
  y: number[]
  vx: number[]
  vy: number[]
  /**
   * Streuung der geglätteten Geschwindigkeit je Achse, die allein aus dem
   * gemessenen Lagerauschen folgt (px/s); NaN ohne Schätzung. Grundlage für
   * die Erkennung eines Geschwindigkeitsminimums (nicht für das Fehlerband).
   */
  velNoisePx: number
  width: number
  height: number
  /** Pixel je Meter in der Ebene der Scheibe; NaN, wenn nichts gefunden. */
  pxPerM: number
  /** Relativer Fehler des Maßstabs (Streuung des Durchmessers und 1 px Kantenlage). */
  scaleRelErr: number
  /** Median des Scheibendurchmessers in Pixeln (ruhige Bilder). */
  platePx: number
  /** Median kleine/große Halbachse (ruhige Bilder): 1 = Kreis, kleiner = Hantelachse schräg zur Kamera. */
  axisRatio: number
  /** Richtung der großen Halbachse (ruhige Bilder, nach Ovalität gewichtet), Bogenmaß. */
  axisAngle: number
  detectedShare: number
  /** Anteil der Bilder, die wegen Mehrdeutigkeit oder falscher Größe nicht gewertet wurden. */
  confusionShare: number
  /** Streuung der gemessenen Mitte um die geglättete Bahn, Pixel. */
  noisePx: number
  /** Bildrate aus den Zeitstempeln (Median der Abstände). */
  fps: number
  /** Bilder, in denen die Scheibe den Bildrand berührt. */
  edgeShare: number
}

/**
 * Verfolgt die Scheibe Bild für Bild. `step` je Bild aufrufen (die Oberfläche
 * wartet dazwischen, damit sie flüssig bleibt), am Ende `finish`.
 */
export class PlateTracker {
  private readonly plateM: number
  private readonly anchor: Anchor | null
  private rRange: [number, number] | null
  private readonly measNoise: number
  private readonly accel: number
  private readonly minCov: number
  private kx: AxisKalman | null = null
  private ky: AxisKalman | null = null
  /** Prozessrauschen des Filters, px/s². */
  private q = NaN
  private lastT: number | null = null
  private readonly times: number[] = []
  private readonly raw: (PlateFit | null)[] = []
  private readonly status: FrameStatus[] = []
  /** Die letzten gewerteten Radien (für den Größenvergleich). */
  private readonly majors: number[] = []
  private size: { w: number; h: number } = { w: 0, h: 0 }

  constructor(opts: TrackerOptions = {}) {
    this.plateM = opts.plateM ?? 0.45
    this.anchor = opts.anchor ?? null
    this.rRange = opts.radiusRange ?? (this.anchor ? [0.75 * this.anchor.r, 1.35 * this.anchor.r] : null)
    this.measNoise = opts.measNoisePx ?? 1
    this.accel = opts.accelMs2 ?? 25
    this.minCov = opts.minCoverage ?? 0.5
  }

  /** Ein Bild. Gibt die akzeptierte Messung zurück (oder null). */
  step(t: number, frame: GrayFrame): PlateFit | null {
    this.size = { w: frame.width, h: frame.height }
    const rb = this.rRange ?? defaultRadiusRange(frame.width, frame.height)
    if (!this.kx || !this.ky) {
      // Prozessrauschen in px/s²: Beschleunigung × Pixel je Meter (aus dem größten erwarteten Radius).
      this.q = this.accel * ((2 * rb[1]) / this.plateM)
      this.kx = new AxisKalman(this.q, this.measNoise)
      this.ky = new AxisKalman(this.q, this.measNoise)
    }
    const dt = this.lastT == null ? 0 : Math.max(1e-4, t - this.lastT)
    this.lastT = t
    this.times.push(t)

    const px = this.kx.predict(dt)
    const py = this.ky.predict(dt)
    let roi: Roi | null = null
    let near: Roi | null = null
    let sig = Infinity
    if (px && py) {
      sig = Math.sqrt(Math.max(px.P[0], py.P[0]))
      const spiel = 3 * sig + 1.6 * rb[1]
      roi = { x0: px.x[0] - spiel, y0: py.x[0] - spiel, x1: px.x[0] + spiel, y1: py.x[0] + spiel }
      // Ist die Vorhersage unsicher (zweites Bild, nach einer Lücke), zuerst nahe der
      // Vorhersage suchen: ein großes Fenster voller Bildrauschen liefert mehr
      // Zufallskreise, als die Kreissuche Kandidaten prüft (Messreihe R12.11, 30 B/s, σ 14).
      const tight = 1.6 * rb[1] + Math.min(3 * sig, 2 * rb[1])
      if (tight < spiel) near = { x0: px.x[0] - tight, y0: py.x[0] - tight, x1: px.x[0] + tight, y1: py.x[0] + tight }
    } else if (this.anchor) {
      // Noch keine Spur: nur das senkrechte Band um die gewählte Scheibe.
      const half = 2 * this.anchor.r
      roi = { x0: this.anchor.x - half, y0: 0, x1: this.anchor.x + half, y1: frame.height }
    }
    const refR = this.majors.length >= 3 ? median(this.majors) : null
    const usable = (f: PlateFit) => f.coverage >= this.minCov && (refR == null || Math.abs(f.major / refR - 1) <= RADIUS_TOLERANCE)
    let fits = near ? findPlates(frame, rb[0], rb[1], near) : []
    if (!fits.some(usable)) fits = findPlates(frame, rb[0], rb[1], roi)
    if (!fits.length && px && this.anchor) {
      const half = 2.5 * this.anchor.r
      fits = findPlates(frame, rb[0], rb[1], { x0: this.anchor.x - half, y0: 0, x1: this.anchor.x + half, y1: frame.height })
    }
    let best: PlateFit | null = null
    let bestW = 0
    let second: PlateFit | null = null
    let secondW = 0
    let wrongSize = false
    for (const f of fits) {
      if (f.coverage < this.minCov) continue
      if (refR != null && Math.abs(f.major / refR - 1) > RADIUS_TOLERANCE) {
        wrongSize = true
        continue
      }
      let w = plateQuality(f)
      if (px && py) {
        const dm = Math.hypot(f.cx - px.x[0], f.cy - py.x[0])
        const s = sig + 0.3 * f.major
        const g = Math.exp(-0.5 * (dm / s) ** 2)
        if (g < 0.01) continue
        w *= g
      } else if (this.anchor) {
        w *= Math.exp(-0.5 * ((f.cx - this.anchor.x) / this.anchor.r) ** 2)
        if (this.anchor.y != null && this.anchor.t != null && Math.abs(t - this.anchor.t) < 0.25) {
          w *= Math.exp(-0.5 * ((f.cy - this.anchor.y) / this.anchor.r) ** 2)
        }
      } else {
        w *= f.major // ohne Anker: die größte saubere Scheibe
      }
      if (w > bestW) {
        second = best
        secondW = bestW
        best = f
        bestW = w
      } else if (w > secondW) {
        second = f
        secondW = w
      }
    }
    let status: FrameStatus = best ? 'ok' : wrongSize ? 'size' : 'none'
    // Zwei ÄHNLICHE Kreise: an anderer Stelle, gleich groß (innerhalb RADIUS_TOLERANCE) und fast so gut.
    if (
      best &&
      second &&
      secondW >= AMBIGUITY_RATIO * bestW &&
      Math.abs(second.major / best.major - 1) <= RADIUS_TOLERANCE &&
      Math.hypot(second.cx - best.cx, second.cy - best.cy) > 0.5 * best.major
    ) {
      best = null
      status = 'ambiguous'
    }
    this.kx.step(dt, best ? best.cx : null)
    this.ky.step(dt, best ? best.cy : null)
    if (best) {
      if (!this.rRange) this.rRange = [0.75 * best.major, 1.35 * best.major]
      this.majors.push(best.major)
      if (this.majors.length > 31) this.majors.shift()
    }
    this.raw.push(best)
    this.status.push(status)
    return best
  }

  finish(): PlateTrack {
    const n = this.times.length
    const empty = () => ({ p: new Array<number>(n).fill(NaN), v: new Array<number>(n).fill(NaN) })
    const sx = this.kx ? this.kx.smooth() : empty()
    const sy = this.ky ? this.ky.smooth() : empty()
    const found = this.raw.map((f) => f != null)
    const detected = found.filter(Boolean).length
    // Maßstab und Ovalität nur aus ruhigen Bildern (Bewegungsunschärfe streckt die Scheibe).
    const speed = sx.v.map((v, i) => Math.hypot(v, sy.v[i]))
    let use = this.raw.map((f, i) => (f && Number.isFinite(speed[i]) ? i : -1)).filter((i) => i >= 0)
    if (use.length >= 10) {
      const lim = quantile(use.map((i) => speed[i]), 0.25)
      const calm = use.filter((i) => speed[i] <= lim)
      if (calm.length >= 5) use = calm
    }
    const diam = use.map((i) => 2 * this.raw[i]!.major)
    const platePx = diam.length ? median(diam) : NaN
    const pxPerM = diam.length ? platePx / this.plateM : NaN
    let scaleRelErr = NaN
    if (diam.length > 1) {
      const sd = std(diam)
      scaleRelErr = Math.hypot(sd / platePx / Math.sqrt(diam.length), 1 / platePx)
    }
    const calmFits = use.map((i) => this.raw[i]!)
    const ratios = calmFits.map((f) => f.minor / f.major)
    // Richtung als gewichtetes Mittel der doppelten Winkel (Achsen sind π-periodisch), Gewicht = Ovalität.
    let sc = 0
    let ss = 0
    for (const f of calmFits) {
      const w = 1 - f.minor / f.major
      sc += w * Math.cos(2 * f.angle)
      ss += w * Math.sin(2 * f.angle)
    }
    const axisAngle = calmFits.length && (sc !== 0 || ss !== 0) ? 0.5 * Math.atan2(ss, sc) : NaN
    const resid: number[] = []
    this.raw.forEach((f, i) => {
      if (f && Number.isFinite(sx.p[i])) resid.push((f.cx - sx.p[i]) ** 2 + (f.cy - sy.p[i]) ** 2)
    })
    const dts: number[] = []
    for (let i = 1; i < n; i++) dts.push(this.times[i] - this.times[i - 1])
    const { w, h } = this.size
    const edge = this.raw.filter((f) => f && (f.cx - f.major < 1 || f.cy - f.major < 1 || f.cx + f.major > w - 1 || f.cy + f.major > h - 1)).length
    const confused = this.status.filter((st) => st === 'ambiguous' || st === 'size').length
    const noisePx = resid.length ? Math.sqrt(resid.reduce((s, v) => s + v, 0) / resid.length / 2) : NaN
    const dtMed = dts.length ? median(dts.filter((d) => d > 0)) : NaN
    let velNoisePx = NaN
    if (Number.isFinite(noisePx) && dtMed > 0 && Number.isFinite(this.q)) {
      // Reststreuung (Messung − Glättung) → Messrauschen → Streuung der geglätteten Geschwindigkeit.
      const g = smootherGains(this.q, this.measNoise, dtMed)
      velNoisePx = (g.vel * noisePx) / g.resid
    }
    return {
      t: [...this.times],
      raw: [...this.raw],
      status: [...this.status],
      x: sx.p,
      y: sy.p,
      vx: sx.v,
      vy: sy.v,
      velNoisePx,
      width: w,
      height: h,
      pxPerM,
      scaleRelErr,
      platePx,
      axisRatio: ratios.length ? median(ratios) : NaN,
      axisAngle,
      detectedShare: n ? detected / n : 0,
      confusionShare: n ? confused / n : 0,
      noisePx,
      fps: dtMed > 0 ? 1 / dtMed : NaN,
      edgeShare: detected ? edge / detected : 0,
    }
  }
}

// ---------------------------------------------------------------------------
// 5./6. Auswertung
// ---------------------------------------------------------------------------

/**
 * Warum eine Wiederholung keine Geschwindigkeit bekommt (R11 O1, R12.11):
 * `gap` — in der konzentrischen Phase fehlte die Scheibe länger als
 * {@link MAX_REP_GAP_S}; `coverage` — zu wenige Bilder der Phase mit Scheibe
 * ({@link MIN_REP_COVERAGE}); `truncated` — das Video (oder die Auswertung)
 * endet, bevor die Phase zu Ende ist.
 */
export type RepOmitReason = 'gap' | 'coverage' | 'truncated'

/**
 * Längste Zeit ohne Messung, die in einer Phase noch überbrückt wird.
 * Über diese Zeit ist die Geschwindigkeit eine Interpolation des Filters
 * (konstante Geschwindigkeit), keine Messung.
 *
 * KONSTRUKTIONSGRENZE, NICHT AUS EINER FEHLERGRENZE ABGELEITET: In der
 * künstlichen Messreihe (`tests/barPathMessung.spec.ts`,
 * docs/r12/hantelanalyse.md §4) blieb die mittlere Geschwindigkeit bei
 * Lücken bis 0,3 s an Anfang, Spitze und Ende der Phase im Fehlerband, und
 * ein Geschwindigkeitsminimum wurde bis 0,2 s Lücke noch gefunden. Die künstliche
 * Bewegung ist aber glatt (Kosinus); echte Bewegungen haben Rucke, die in
 * einer Lücke verschwinden. 0,1 s (3 Bilder bei 30 B/s, 6 bei 60 B/s) liegt
 * mit Abstand unter allem, was künstlich noch hielt — bis echte Messreihen
 * (Stufe 4/5) eine begründete Grenze liefern.
 */
export const MAX_REP_GAP_S = 0.1

/**
 * Mindestanteil der Bilder einer Phase mit gewerteter Scheibe. Ebenfalls
 * Konstruktionsgrenze: künstlich blieb das Mittel auch bei zufällig
 * fehlenden Bildern bis zu einer Abdeckung von 0,33 im Band. Gefordert wird,
 * dass deutlich mehr als die Hälfte der Phase gemessen und nicht vom Filter
 * ergänzt ist.
 */
export const MIN_REP_COVERAGE = 0.6

/**
 * Geschwindigkeitsminimum in der konzentrischen Phase — eine BEOBACHTUNG,
 * keine Bewertung. In der Literatur heißt der Abschnitt vom ersten
 * Geschwindigkeitshöchstwert bis zum folgenden Minimum «sticking region»
 * (Elliott, Wilson & Kerr 1989; Definition nach der Sekundärliteratur,
 * Volltext nicht geprüft). KYDON sagt nur, dass und wo die Geschwindigkeit
 * nach einem ersten Höchstwert wieder fiel und erneut stieg.
 *
 * Erkannt wird mit Hysterese: Abfall und Wiederanstieg müssen je größer sein
 * als {@link DIP_MIN_REL} der Spitze UND als {@link DIP_Z} gemeinsame
 * Streuungen der geglätteten Geschwindigkeit (aus dem gemessenen
 * Lagerauschen, `velNoisePx`). DIP_Z = 3: Unterschied zweier Werte gegen
 * drei Standardabweichungen ihrer Differenz — eine übliche
 * Signifikanzschwelle, keine Norm. DIP_MIN_REL = 6 %: unter dem kleinsten
 * geprüften echten Einbruch (10 %, in allen 24 Wiederholungen gefunden) und
 * über allem, was ohne Einbruch auftrat (0 Funde in 24 Wiederholungen,
 * 30/60 B/s, Bildrauschen σ 6 und 14). Künstliche Messreihe, Stand R12.11 —
 * echte Videos rauschen stärker; die Schwellen sind dort ungeprüft.
 */
export const DIP_MIN_REL = 0.06
export const DIP_Z = 3

export interface VelocityDip {
  /** Zeitpunkt des Minimums, s im Video. */
  atS: number
  /** Lage des Minimums im konzentrischen Weg, Anteil 0..1 von unten (skalenfrei). */
  relPos: number
  /** Erster Höchstwert und Minimum der Geschwindigkeit in m/s (absolut: nur nach Freigabe zeigen). */
  firstPeak: number
  min: number
  /** Einbruch gegen den ersten Höchstwert in Prozent (skalenfrei). */
  dropPct: number
}

/** Vergleich einer Wiederholung mit der schnellsten: Verlust in Prozent und 95-%-Band in Prozentpunkten. */
export interface RepCompare {
  percent: number
  bandPct: number
  withinNoise: boolean
}

export interface BarRep {
  index: number
  /** Beginn und Ende der konzentrischen Phase, Sekunden im Video. */
  startS: number
  endS: number
  /** Geschwindigkeit gemessen (genug Bilder mit Scheibe, Phase vollständig); sonst Grund in `omit`. */
  velocityOk: boolean
  omit: RepOmitReason | null
  /** Anteil der Bilder der konzentrischen Phase mit gewerteter Scheibe. */
  coverage: number
  /** Längste Zeit ohne Messung in der konzentrischen Phase, s. */
  maxGapS: number
  /** Senkrechter Weg der konzentrischen Phase in Metern (NaN ohne Messung). */
  travelM: number
  /** Mittlere konzentrische Geschwindigkeit in m/s (Weg / Dauer); NaN ohne Messung. */
  meanVelocity: number
  /** Höchste Aufwärtsgeschwindigkeit in m/s; NaN ohne Messung. */
  peakVelocity: number
  /** Waagrechte Spanne über die ganze Wiederholung (oben → unten → oben), cm. */
  lateralSpanCm: number
  /** Größte waagrechte Abweichung in der konzentrischen Phase vom unteren Umkehrpunkt, cm. */
  lateralMaxCm: number
  /** Waagrechte Spanne relativ zum senkrechten Weg, Prozent (skalenfrei). */
  lateralRelPct: number
  /** Tempo relativ zur schnellsten gemessenen Wiederholung, Prozent (skalenfrei); NaN ohne Messung. */
  relativePct: number
  /** Vergleich mit der schnellsten (null für die schnellste selbst und ohne Messung). */
  vsFastest: RepCompare | null
  /** 95-%-Fehlerband der mittleren Geschwindigkeit, relativ (0,05 = ±5 %). */
  errRel95: number
  /** Dauer der konzentrischen Phase, s. */
  concentricS: number
  /** Dauer der Exzentrik (Abwärtsbewegung), s; null ohne vorherige Abwärtsbewegung oder ohne Messung. */
  eccentricS: number | null
  /** Zeit zwischen Ende der Exzentrik und Beginn der Konzentrik (Umkehr unten), s; null wie oben. */
  bottomPauseS: number | null
  /** Beginn der Abwärtsbewegung bis Ende der Konzentrik, s; null wie oben. */
  repDurationS: number | null
  /** Tiefster Punkt der Bahn (Umkehr), s im Video. */
  bottomS: number
  /** Geschwindigkeitsminimum in der Konzentrik (Beobachtung), sonst null. */
  velocityDip: VelocityDip | null
}

export type BarPathHint =
  | 'notFound'
  | 'fewDetections'
  | 'tilted'
  | 'lowFps'
  | 'smallPlate'
  | 'edge'
  | 'noReps'
  | 'longGap'
  | 'confusion'
  | 'interrupted'

/**
 * Perspektive aus der Ovalität der Scheibe (affine Kamera, Hartley &
 * Zisserman 2004): Ein Kreis in einer zur Bildebene um φ gedrehten Ebene
 * erscheint als Ellipse mit kleiner/großer Halbachse = cos φ; die große
 * Halbachse liegt in der Schnittlinie beider Ebenen und ist unverkürzt.
 * Jede Bewegung IN der Scheibenebene ist in Richtung der kleinen Halbachse
 * um denselben Faktor verkürzt — sie lässt sich durch Strecken in dieser
 * Richtung zurückrechnen. Annahmen: Bewegung in der Scheibenebene (die
 * Hantel läuft in der Sagittalebene), Kamera weit genug weg (schwache
 * Perspektive), keine Linsenverzeichnung.
 */
export interface Perspective {
  /** kleine/große Halbachse (ruhige Bilder). */
  ratio: number
  /** Richtung der großen Halbachse, Bogenmaß. */
  angle: number
  /** Drehung der Scheibenebene gegen die Bildebene, Grad (acos ratio). */
  tiltDeg: number
  /** Bewegung wurde zurückgerechnet. */
  corrected: boolean
}

/** Ab dieser Ovalität wird zurückgerechnet; darüber (fast rund) ist die Richtung unbestimmt und der Fehler < 3 %. */
export const PERSPECTIVE_CORRECT_BELOW = 0.97

export function perspectiveOf(track: Pick<PlateTrack, 'axisRatio' | 'axisAngle'>): Perspective {
  const ratio = track.axisRatio
  const tiltDeg = Number.isFinite(ratio) ? (Math.acos(Math.min(1, Math.max(0, ratio))) * 180) / Math.PI : NaN
  const corrected = Number.isFinite(ratio) && ratio < PERSPECTIVE_CORRECT_BELOW && ratio > 0 && Number.isFinite(track.axisAngle)
  return { ratio, angle: track.axisAngle, tiltDeg, corrected }
}

/** Matrix Bild → Scheibenebene (in Pixeln der großen Halbachse): R(θ)·diag(1, 1/ρ)·R(−θ). */
export function unprojectMatrix(p: Perspective): [number, number, number, number] {
  if (!p.corrected) return [1, 0, 0, 1]
  const c = Math.cos(p.angle)
  const s = Math.sin(p.angle)
  const k = 1 / p.ratio
  return [c * c + k * s * s, c * s - k * c * s, c * s - k * c * s, s * s + k * c * c]
}

export interface BarPathResult {
  reps: BarRep[]
  /** Bahn in Pixeln des Analysebildes (geglättet), vom ersten bis zum letzten erkannten Bild. */
  path: { t: number; x: number; y: number }[]
  /** Dieselbe Bahn, an Lücken über {@link MAX_REP_GAP_S} geteilt: nur Gemessenes wird gezeichnet. */
  segments: { t: number; x: number; y: number }[][]
  /**
   * Tempoverlust im Satz: von der schnellsten zur letzten Wiederholung (mittlere
   * konzentrische Geschwindigkeit, Sánchez-Medina & González-Badillo 2011).
   * `bandPct` ist das 95-%-Band in Prozentpunkten; liegt der Verlust darin,
   * ist er nicht vom Messfehler zu unterscheiden (Regel 7).
   */
  velocityLoss: RepCompare | null
  /** Warum kein Tempoverlust: weniger als zwei gemessene Wiederholungen oder die letzte ohne Messung. */
  velocityLossOmit: 'fewReps' | 'lastUnmeasured' | null
  perspective: Perspective
  /**
   * Zeitreihe in der Scheibenebene (m, oben positiv), vom ersten bis zum
   * letzten erkannten Bild — nur im Speicher, für Prüfstand und Körperpunkte.
   */
  series: { t: number[]; x: number[]; y: number[]; vy: number[]; vyStd: number[]; measured: boolean[] }
  pxPerM: number
  platePx: number
  fps: number
  axisRatio: number
  detectedShare: number
  confusionShare: number
  scaleRelErr: number
  noisePx: number
  hints: BarPathHint[]
}

export interface AnalyzeOptions {
  /** Kleinster senkrechter Hub, der als Wiederholung zählt (m). */
  minTravelM?: number
  /** Dauer des Videos (s): endet die Auswertung deutlich früher, gibt es den Hinweis `interrupted` (R11 O3). */
  videoDurationS?: number
  /**
   * Nur für die Messreihe, aus der die Grenzen stammen
   * (`tests/barPathMessung.spec.ts`): andere Lücken- und Abdeckungsgrenzen.
   * Die App setzt sie nie.
   */
  maxGapS?: number
  minCoverage?: number
}

/**
 * Fehlerband der mittleren konzentrischen Geschwindigkeit einer
 * Wiederholung, relativ, 95 %. Drei Anteile wie in der künstlichen Prüfung
 * (`bewegungsanalyse/bewegung/pruefung.py`), hier als Formel statt Simulation:
 *
 *  - Maßstab: Streuung des gemessenen Durchmessers und 1 px Kantenlage
 *    (`scaleRelErr`, hängt an der Scheibengröße in Pixeln);
 *  - Zeit: Beginn und Ende der Phase liegen je auf etwa einem halben
 *    Bildabstand genau → 0,5/fps über die Phasendauer;
 *  - Lage: Rauschen der Mitte an beiden Enden über den Weg in Pixeln.
 *
 * Dazu ein fester Sockel von 2 % für den systematischen Rest der Kette
 * (Bias der künstlichen Prüfung in Python: −2,4 %). Geprüft in
 * tests/barPath.spec.ts: die wahren Fehler liegen innerhalb des Bandes.
 * Es ist eine UNTERGRENZE für echte Videos.
 */
export function velocityErrRel95(p: { fps: number; scaleRelErr: number; noisePx: number; durationS: number; travelPx: number; platePx?: number }): number {
  const scale = Number.isFinite(p.scaleRelErr) ? p.scaleRelErr : 1 / Math.max(1, p.platePx ?? 50)
  const timing = 0.5 / Math.max(1, p.fps) / Math.max(0.05, p.durationS)
  const noise = (Math.SQRT2 * (Number.isFinite(p.noisePx) ? p.noisePx : 1)) / Math.max(1, p.travelPx)
  return 0.02 + 1.96 * Math.sqrt(scale * scale + timing * timing + noise * noise)
}

/** Wechselnde Extreme mit mindestens `minSwing` Hub (wie `find_peaks` mit Prominenz). */
function zigzag(y: number[], minSwing: number): { i: number; top: boolean }[] {
  const out: { i: number; top: boolean }[] = []
  let trend = 0 // 1 = steigt, −1 = fällt, 0 = noch offen
  let hi = 0
  let lo = 0
  let cand = 0
  for (let i = 1; i < y.length; i++) {
    if (trend === 0) {
      if (y[i] > y[hi]) hi = i
      if (y[i] < y[lo]) lo = i
      if (y[hi] - y[lo] >= minSwing) {
        if (hi > lo) {
          out.push({ i: lo, top: false })
          trend = 1
          cand = hi
        } else {
          out.push({ i: hi, top: true })
          trend = -1
          cand = lo
        }
      }
    } else if (trend === 1) {
      if (y[i] > y[cand]) cand = i
      else if (y[cand] - y[i] >= minSwing) {
        out.push({ i: cand, top: true })
        trend = -1
        cand = i
      }
    } else {
      if (y[i] < y[cand]) cand = i
      else if (y[i] - y[cand] >= minSwing) {
        out.push({ i: cand, top: false })
        trend = 1
        cand = i
      }
    }
  }
  // Das letzte offene Extrem zählt, wenn der Hub reicht (Satz endet oben).
  const last = out[out.length - 1]
  if (trend !== 0 && last && Math.abs(y[cand] - y[last.i]) >= minSwing) out.push({ i: cand, top: trend === 1 })
  return out
}

function crossing(t: number[], v: number[], i: number, level: number): number {
  // Zeitpunkt, an dem v zwischen i−1 und i die Schwelle kreuzt (linear).
  if (i <= 0 || i >= v.length) return t[Math.min(Math.max(i, 0), t.length - 1)]
  const a = v[i - 1] - level
  const b = v[i] - level
  if (!(Number.isFinite(a) && Number.isFinite(b)) || a === b) return t[i]
  return t[i - 1] + ((t[i] - t[i - 1]) * a) / (a - b)
}

function interpAt(t: number[], y: number[], tq: number): number {
  let j = 0
  while (j < t.length && t[j] < tq) j++
  if (j <= 0) return y[0]
  if (j >= t.length) return y[t.length - 1]
  const w = (tq - t[j - 1]) / (t[j] - t[j - 1])
  return y[j - 1] + w * (y[j] - y[j - 1])
}

/**
 * Beginn und Ende einer Phase um die höchste Geschwindigkeit `ip` (`w` ist
 * die Geschwindigkeit in Richtung der Phase, positiv). Nicht am
 * Nulldurchgang selbst: dort ist die Kurve flach, und schon kleines Rauschen
 * oder das Nachlaufen der Glättung beim abrupten Halt verschiebt ihn um
 * mehrere Bilder (gemessen: Ende ~15 ms zu spät, Bias −3 %). Stattdessen die
 * Flanke zwischen 5 % und 25 % der Spitze linear bis null verlängert — dort
 * ist sie steil und gut bestimmt. `truncated`: die Phase reicht über das
 * Ende der Reihe hinaus.
 */
function phaseBounds(t: number[], w: number[], from: number, to: number, ip: number): { ts: number; te: number; truncated: boolean } {
  const peak = w[ip]
  const lo = 0.05 * peak
  const hi = 0.25 * peak
  let a = ip
  while (a - 1 >= from && w[a - 1] > lo) a--
  let b = ip
  while (b + 1 <= to && w[b + 1] > lo) b++
  const truncated = (b === to && w[to] > lo && to === w.length - 1) || (a === 0 && w[0] > lo)
  let aHi = ip
  while (aHi - 1 >= a && w[aHi - 1] > hi) aHi--
  let bHi = ip
  while (bHi + 1 <= b && w[bHi + 1] > hi) bHi++
  const tsLo = crossing(t, w, a, lo)
  const tsHi = crossing(t, w, aHi, hi)
  const teLo = crossing(t, w, b + 1, lo)
  const teHi = crossing(t, w, bHi + 1, hi)
  let ts = tsLo - ((tsHi - tsLo) * lo) / (hi - lo)
  let te = teLo + ((teLo - teHi) * lo) / (hi - lo)
  if (!(te > ts) || !Number.isFinite(ts) || !Number.isFinite(te)) {
    ts = t[from]
    te = t[Math.min(to, t.length - 1)]
  }
  return { ts, te, truncated }
}

/**
 * Abdeckung und längste Zeit ohne Messung im Zeitabschnitt [ts, te]: Anteil
 * der Bilder im Abschnitt mit gewerteter Scheibe und der größte Abstand
 * zweier aufeinanderfolgender Messungen, der den Abschnitt berührt (ohne
 * Lücke = ein Bildabstand).
 */
function coverageIn(t: number[], measured: boolean[], ts: number, te: number): { coverage: number; maxGapS: number } {
  let n = 0
  let m = 0
  let maxGap = 0
  let prev = NaN
  for (let i = 0; i < t.length; i++) {
    if (t[i] >= ts && t[i] <= te) {
      n++
      if (measured[i]) m++
    }
    if (!measured[i]) continue
    if (Number.isNaN(prev)) {
      if (t[i] > ts) maxGap = Math.max(maxGap, t[i] - ts)
    } else if (t[i] >= ts && prev <= te) maxGap = Math.max(maxGap, t[i] - prev)
    prev = t[i]
    if (t[i] > te) break
  }
  if (Number.isNaN(prev)) maxGap = te - ts
  else if (prev < te) maxGap = Math.max(maxGap, te - prev)
  return { coverage: n ? m / n : 0, maxGapS: maxGap }
}

/** Geschwindigkeitsminimum mit Hysterese (siehe {@link DIP_MIN_REL}). */
function findDip(t: number[], vy: number[], sd: number[], yM: number[], ts: number, te: number, ia: number, ib: number, peak: number): VelocityDip | null {
  // Ohne Schätzung des Rauschens keine Beobachtung.
  if (!sd.slice(ia, ib + 1).every(Number.isFinite)) return null
  const thr = (i: number, j: number) => Math.max(DIP_MIN_REL * peak, DIP_Z * Math.hypot(sd[i], sd[j]))
  let i1 = ia
  let i2 = -1
  let falling = false
  for (let i = ia; i <= ib; i++) {
    if (!falling) {
      if (vy[i] > vy[i1]) i1 = i
      else if (vy[i1] >= 0.25 * peak && vy[i1] - vy[i] > thr(i1, i)) {
        falling = true
        i2 = i
      }
    } else {
      if (vy[i] < vy[i2]) i2 = i
      else if (vy[i] - vy[i2] > thr(i2, i)) {
        const y0 = interpAt(t, yM, ts)
        const y1 = interpAt(t, yM, te)
        const relPos = y1 > y0 ? Math.min(1, Math.max(0, (yM[i2] - y0) / (y1 - y0))) : NaN
        return { atS: t[i2], relPos, firstPeak: vy[i1], min: vy[i2], dropPct: (100 * (vy[i1] - vy[i2])) / vy[i1] }
      }
    }
  }
  return null
}

/** Wiederholungen, Geschwindigkeit, Phasen, seitliche Abweichung, Tempoverlust, Hinweise. */
export function analyzeBarPath(track: PlateTrack, opts: AnalyzeOptions = {}): BarPathResult {
  const minTravel = opts.minTravelM ?? 0.15
  const maxGap = opts.maxGapS ?? MAX_REP_GAP_S
  const minCoverage = opts.minCoverage ?? MIN_REP_COVERAGE
  const hints: BarPathHint[] = []
  const perspective = perspectiveOf(track)
  const base = {
    pxPerM: track.pxPerM,
    platePx: track.platePx,
    fps: track.fps,
    axisRatio: track.axisRatio,
    detectedShare: track.detectedShare,
    confusionShare: track.confusionShare ?? 0,
    scaleRelErr: track.scaleRelErr,
    noisePx: track.noisePx,
    perspective,
  }
  const emptySeries = { t: [], x: [], y: [], vy: [], vyStd: [], measured: [] }
  if (Number.isFinite(track.fps) && track.fps < 50) hints.push('lowFps')
  const lastT = track.t[track.t.length - 1]
  if (opts.videoDurationS && opts.videoDurationS > 0 && Number.isFinite(lastT)) {
    // Normal endet das Lesen ein Bild vor dem Ende; deutlich früher heißt: unterbrochen (Hintergrund, Decoder).
    const tol = Math.max(0.25, 5 / (Number.isFinite(track.fps) ? track.fps : 30))
    if (lastT < opts.videoDurationS - tol) hints.push('interrupted')
  }
  const valid = track.x.map((x, i) => Number.isFinite(x) && Number.isFinite(track.y[i]))
  if (!Number.isFinite(track.pxPerM) || valid.filter(Boolean).length < 10) {
    return { ...base, reps: [], path: [], segments: [], velocityLoss: null, velocityLossOmit: null, series: emptySeries, hints: ['notFound', ...hints] }
  }
  if (track.detectedShare < 0.7) hints.push('fewDetections')
  if (track.axisRatio < 0.92) hints.push('tilted')
  if (track.platePx < 50) hints.push('smallPlate')
  if (track.edgeShare > 0.05) hints.push('edge')
  if ((track.confusionShare ?? 0) > 0.05) hints.push('confusion')

  // Nur der zusammenhängende Teil zwischen erster und letzter Spur.
  const idx = track.t.map((_, i) => i).filter((i) => valid[i])
  const i0 = idx[0]
  const i1 = idx[idx.length - 1]
  const t = track.t.slice(i0, i1 + 1)
  const s = track.pxPerM
  const measured = track.raw.slice(i0, i1 + 1).map((f) => f != null)
  const [m00, m01, m10, m11] = unprojectMatrix(perspective)
  const xM: number[] = []
  const yM: number[] = [] // oben positiv
  const vy: number[] = []
  const vyStd: number[] = []
  // Streuung der senkrechten Geschwindigkeit aus dem Lagerauschen, in der Scheibenebene (m/s).
  const vNoise = Number.isFinite(track.velNoisePx) ? (Math.hypot(m10, m11) * track.velNoisePx) / s : NaN
  for (let i = i0; i <= i1; i++) {
    const x = track.x[i], y = track.y[i], vx = track.vx[i], v = track.vy[i]
    xM.push((m00 * x + m01 * y) / s)
    yM.push(-(m10 * x + m11 * y) / s)
    vy.push(-(m10 * vx + m11 * v) / s)
    vyStd.push(vNoise)
  }
  const path = t.map((tt, k) => ({ t: tt, x: track.x[i0 + k], y: track.y[i0 + k] }))
  // Bahn zum Zeichnen: an Lücken über MAX_REP_GAP_S geteilt.
  const segments: { t: number; x: number; y: number }[][] = []
  let cur: { t: number; x: number; y: number }[] = []
  let lastMeasured = -1
  let longGap = false
  for (let k = 0; k < t.length; k++) {
    if (!measured[k]) continue
    if (lastMeasured >= 0 && t[k] - t[lastMeasured] > maxGap + 1e-9) {
      longGap = true
      if (cur.length > 1) segments.push(cur)
      cur = []
    }
    for (let j = lastMeasured >= 0 && cur.length ? lastMeasured + 1 : k; j <= k; j++) cur.push(path[j])
    lastMeasured = k
  }
  if (cur.length > 1) segments.push(cur)
  if (longGap) hints.push('longGap')

  const ext = zigzag(yM, minTravel)
  type Draft = Omit<BarRep, 'relativePct' | 'vsFastest'>
  const drafts: Draft[] = []
  for (let k = 0; k < ext.length; k++) {
    const e = ext[k]
    if (e.top) continue
    const nextTop = ext.slice(k + 1).find((x) => x.top)
    if (!nextTop) continue
    const u = e.i
    const o = nextTop.i
    if (yM[o] - yM[u] < minTravel) continue
    // Konzentrische Phase: um die höchste Aufwärtsgeschwindigkeit herum
    // (wie hantel.py werte_hantel; vom oberen Umkehrpunkt rückwärts zu suchen
    // fände in einer Pause oben einen Rausch-Nulldurchgang).
    let ip = u
    for (let i = u; i <= o; i++) if (vy[i] > vy[ip]) ip = i
    const peak = vy[ip]
    if (!(peak > 0)) continue
    const conc = phaseBounds(t, vy, u, vy.length - 1, ip)
    const { ts, te } = conc
    const cov = coverageIn(t, measured, ts, te)
    const omit: RepOmitReason | null = conc.truncated ? 'truncated' : cov.maxGapS > maxGap + 1e-9 ? 'gap' : cov.coverage < minCoverage ? 'coverage' : null
    const ok = omit == null
    const prevTop = ext.slice(0, k).reverse().find((x) => x.top)
    const from = prevTop ? prevTop.i : 0
    // Exzentrik: um die schnellste Abwärtsbewegung zwischen oberem und unterem Umkehrpunkt.
    let eccentricS: number | null = null
    let bottomPauseS: number | null = null
    let repDurationS: number | null = null
    if (prevTop && ok) {
      const down = vy.map((v) => -v)
      let ie = prevTop.i
      for (let i = prevTop.i; i <= u; i++) if (down[i] > down[ie]) ie = i
      if (down[ie] > 0) {
        const ecc = phaseBounds(t, down, prevTop.i, ip, ie)
        const ecov = coverageIn(t, measured, ecc.ts, ecc.te)
        if (!ecc.truncated && ecov.maxGapS <= maxGap + 1e-9 && ecov.coverage >= minCoverage) {
          eccentricS = ecc.te - ecc.ts
          bottomPauseS = Math.max(0, ts - ecc.te)
          repDurationS = te - ecc.ts
        }
      }
    }
    let lateralSpanCm = NaN
    let lateralMaxCm = NaN
    let travel = NaN
    let velocityDip: VelocityDip | null = null
    if (ok) {
      travel = interpAt(t, yM, te) - interpAt(t, yM, ts)
      let xmin = Infinity, xmax = -Infinity, dev = 0
      for (let i = from; i <= o; i++) {
        xmin = Math.min(xmin, xM[i])
        xmax = Math.max(xmax, xM[i])
      }
      for (let i = u; i <= o; i++) dev = Math.max(dev, Math.abs(xM[i] - xM[u]))
      lateralSpanCm = 100 * (xmax - xmin)
      lateralMaxCm = 100 * dev
      let ia = u
      while (ia < vy.length - 1 && t[ia] < ts) ia++
      let ib = ia
      while (ib + 1 < vy.length && t[ib + 1] <= te) ib++
      velocityDip = findDip(t, vy, vyStd, yM, ts, te, ia, ib, peak)
    }
    const duration = te - ts
    drafts.push({
      index: drafts.length + 1,
      startS: ts,
      endS: te,
      velocityOk: ok,
      omit,
      coverage: cov.coverage,
      maxGapS: cov.maxGapS,
      travelM: travel,
      meanVelocity: ok ? travel / duration : NaN,
      peakVelocity: ok ? peak : NaN,
      lateralSpanCm,
      lateralMaxCm,
      lateralRelPct: ok && travel > 0 ? lateralSpanCm / travel : NaN,
      errRel95: ok ? velocityErrRel95({ fps: track.fps, scaleRelErr: track.scaleRelErr, noisePx: track.noisePx, durationS: duration, travelPx: travel * s, platePx: track.platePx }) : NaN,
      concentricS: ok ? duration : NaN,
      eccentricS,
      bottomPauseS,
      repDurationS,
      bottomS: t[u],
      velocityDip,
    })
  }
  if (!drafts.length) hints.push('noReps')
  const measuredReps = drafts.filter((r) => r.velocityOk)
  const best = measuredReps.reduce<Draft | null>((m, r) => (!m || r.meanVelocity > m.meanVelocity ? r : m), null)
  // Der Maßstab kürzt sich im Verhältnis heraus; es bleiben Zeit und Lage beider Wiederholungen.
  const relOnly = (r: Draft) => {
    const scale = Number.isFinite(track.scaleRelErr) ? track.scaleRelErr : 0
    const full = (r.errRel95 - 0.02) / 1.96
    return Math.sqrt(Math.max(0, full * full - scale * scale))
  }
  // Bezug ist die schnellste von allen: das Band wächst mit der Zahl der Wiederholungen (`bestOfZ975`).
  const compare = (r: Draft): RepCompare | null => {
    if (!best || !r.velocityOk) return null
    const percent = 100 * (1 - r.meanVelocity / best.meanVelocity)
    const bandPct = best === r ? 0 : 100 * bestOfZ975(measuredReps.length) * Math.hypot(relOnly(best), relOnly(r)) * (r.meanVelocity / best.meanVelocity)
    return { percent, bandPct, withinNoise: percent <= bandPct }
  }
  const reps: BarRep[] = drafts.map((r) => ({
    ...r,
    relativePct: best && r.velocityOk ? (100 * r.meanVelocity) / best.meanVelocity : NaN,
    vsFastest: r === best ? null : compare(r),
  }))

  let velocityLoss: RepCompare | null = null
  let velocityLossOmit: BarPathResult['velocityLossOmit'] = null
  if (reps.length >= 2) {
    const last = drafts[drafts.length - 1]
    if (!last.velocityOk) velocityLossOmit = 'lastUnmeasured'
    else if (measuredReps.length < 2) velocityLossOmit = 'fewReps'
    else velocityLoss = compare(last)
  }
  return {
    ...base,
    reps,
    path,
    segments,
    velocityLoss,
    velocityLossOmit,
    series: { t, x: xM, y: yM, vy, vyStd, measured },
    hints,
  }
}

/**
 * Zeile zum Tempoverlust der Hantel (Auswertung und gespeicherter Eintrag,
 * R12.19c). Bezug ist die schnellste Wiederholung, der Verlust also ≥ 0.
 * War die letzte selbst die schnellste (Verlust 0, Band 0), stand vorher
 * «Tempoverlust im Messfehler (±0)» — jetzt `fastest`. Ein negativer Wert
 * (nur aus fremden Daten möglich) gilt ebenso: die letzte war nicht langsamer.
 */
export type BarLossLine =
  | { key: 'fastest' }
  | { key: 'noise'; band: number }
  | { key: 'loss'; percent: number; band: number }
  | { key: 'lastUnmeasured' | 'fewReps' | 'none' }

export function barLossLine(loss: RepCompare | null, omit: BarPathResult['velocityLossOmit'] = null): BarLossLine {
  if (!loss) return { key: omit ?? 'none' }
  if (loss.percent <= 0) return { key: 'fastest' }
  if (loss.withinNoise) return { key: 'noise', band: loss.bandPct }
  return { key: 'loss', percent: loss.percent, band: loss.bandPct }
}

/**
 * Vergleich von Wiederholungen eines Satzes: je gemessener Wiederholung der
 * Verlust gegen die schnellste mit Band (Regel 7). Ohne Messung `null`.
 */
export function compareReps(result: Pick<BarPathResult, 'reps'>): { index: number; compare: RepCompare | null; fastest: boolean }[] {
  const measured = result.reps.filter((r) => r.velocityOk !== false && Number.isFinite(r.meanVelocity))
  const fastest = measured.reduce<BarRep | null>((m, r) => (!m || r.meanVelocity > m.meanVelocity ? r : m), null)
  return result.reps.map((r) => ({ index: r.index, compare: r.vsFastest ?? null, fastest: r === fastest }))
}

/** Ein ausgewerteter Satz für den Lastvergleich (nur im Speicher). */
export interface LoadSet {
  loadKg: number
  /** Mittlere konzentrische Geschwindigkeit der schnellsten gemessenen Wiederholung, m/s. */
  meanVelocity: number
  /** Ihr 95-%-Band, relativ (wie `errRel95`). */
  errRel95: number
}

/** Die schnellste gemessene Wiederholung eines Ergebnisses als Satz für den Lastvergleich, sonst null. */
export function loadSetFrom(result: Pick<BarPathResult, 'reps'>, loadKg: number): LoadSet | null {
  if (!(loadKg > 0 && loadKg < 1000)) return null
  const measured = result.reps.filter((r) => r.velocityOk !== false && Number.isFinite(r.meanVelocity))
  if (!measured.length) return null
  const best = measured.reduce((m, r) => (r.meanVelocity > m.meanVelocity ? r : m), measured[0])
  return { loadKg, meanVelocity: best.meanVelocity, errRel95: best.errRel95 }
}

/**
 * Vergleich von Lasten: Sätze nach Last, je benachbartem Paar der
 * Unterschied der Geschwindigkeit und ob er größer ist als das gemeinsame
 * 95-%-Band beider Werte (Regel 7; je Video ein eigener Maßstab, deshalb das
 * VOLLE Band jedes Wertes, nicht nur der Zeitanteil). Keine Ausgleichsgerade,
 * kein geschätztes Maximum, keine Lastempfehlung: dafür fehlen geprüfte
 * Werte (Freigabe nach Stufe, {@link barPathRelease}).
 */
export function compareLoads(sets: LoadSet[]): { sets: LoadSet[]; steps: { fromKg: number; toKg: number; deltaV: number; band: number; withinNoise: boolean }[] } {
  const sorted = sets.filter((x) => x.loadKg > 0 && Number.isFinite(x.meanVelocity) && Number.isFinite(x.errRel95)).sort((a, b) => a.loadKg - b.loadKg)
  const steps = []
  for (let k = 1; k < sorted.length; k++) {
    const a = sorted[k - 1]
    const b = sorted[k]
    const deltaV = b.meanVelocity - a.meanVelocity
    const band = Math.hypot(a.meanVelocity * a.errRel95, b.meanVelocity * b.errRel95)
    steps.push({ fromKg: a.loadKg, toKg: b.loadKg, deltaV, band, withinNoise: Math.abs(deltaV) <= band })
  }
  return { sets: sorted, steps }
}

// ---------------------------------------------------------------------------
// Freigabe und Einstieg
// ---------------------------------------------------------------------------

/**
 * Absolute Werte (m/s, cm, m) erst nach der Prüfung gegen ein Messgerät;
 * bis dahin nur im Vorschaubau und dort als ungeprüft gekennzeichnet
 * (CLAUDE.md Regel 7 und 11, Doktrin Nachtrag 1 Punkt 4).
 *
 * Seit R12.11 entscheidet die Oberfläche über {@link barPathRelease}, das
 * zusätzlich die Entwicklungsstufe verlangt; diese Funktion bleibt für den
 * Prüfstatus allein.
 */
export const absoluteVisible = (review: ReviewState, mode: PlanMode): boolean => review.state === 'reviewed' || mode === 'preview'

/** Entwicklungsstufe (docs/r12/agenten-briefing.md): 0 Konzept … 3 synthetisch geprüft … 6 Echtgerät unter Zielbedingungen. */
export type BarPathStage = 0 | 1 | 2 | 3 | 4 | 5 | 6

/** Ab dieser Stufe (gegen unabhängige Referenzmessungen validiert) dürfen absolute Werte nach Prüfung überall erscheinen. */
export const RELEASE_MIN_STAGE: BarPathStage = 5

export interface BarPathRelease {
  /** Absolute Werte (m/s, cm): nicht zeigen · nur Vorschau, «nicht validiert» · freigegeben. */
  absolute: 'hidden' | 'preview' | 'released'
  stage: BarPathStage
  /**
   * Belastungsempfehlungen aus Geschwindigkeiten (Last, Satzende, Maximum):
   * IMMER aus. Sie bräuchten Stufe ≥ 5 mit Prüfung UND eine geprüfte
   * Trainingsregel mit Quelle (Regel 11) — keine von beiden liegt vor.
   */
  loadAdvice: { allowed: false; reason: 'notValidated' | 'noRule' }
}

/**
 * Freigabe nach Validierungsstand (R12.11): Stufe ≥ {@link RELEASE_MIN_STAGE}
 * und geprüft → absolute Werte überall; sonst nur im Vorschaubau und dort
 * mit Stufe und «nicht validiert». Lastempfehlungen nie (siehe oben).
 */
export function barPathRelease(v: { stage: BarPathStage; review: ReviewState }, mode: PlanMode): BarPathRelease {
  const validated = v.stage >= RELEASE_MIN_STAGE && v.review.state === 'reviewed'
  const absolute: BarPathRelease['absolute'] = mode === 'off' ? 'hidden' : validated ? 'released' : mode === 'preview' ? 'preview' : 'hidden'
  return { absolute, stage: v.stage, loadAdvice: { allowed: false, reason: validated ? 'noRule' : 'notValidated' } }
}

const BAR_PATH_PATTERNS = new Set([
  'SQUAT_KNEE_DOMINANT',
  'HINGE_HIP_EXTENSION',
  'HORIZONTAL_PUSH',
  'VERTICAL_PUSH',
  'HORIZONTAL_PULL',
  'WEIGHTLIFTING_TECHNIQUE',
])

/** Passt die Hantelweg-Messung zu dieser Übung? Langhantel und ein Muster mit senkrechtem Hantelweg; keine Halteübung. */
export function barPathSuits(ex: { equipment: readonly string[]; patterns: readonly string[] }): boolean {
  if (!ex.equipment.includes('eq_barbell')) return false
  if (ex.patterns.includes('ISOMETRIC_FORCE')) return false
  return ex.patterns.some((p) => BAR_PATH_PATTERNS.has(p))
}

// ---------------------------------------------------------------------------
// Kleine Statistik
// ---------------------------------------------------------------------------

function median(v: number[]): number {
  return quantile(v, 0.5)
}

function quantile(v: number[], q: number): number {
  const s = v.filter(Number.isFinite).sort((a, b) => a - b)
  if (!s.length) return NaN
  const pos = (s.length - 1) * q
  const lo = Math.floor(pos)
  const hi = Math.ceil(pos)
  return s[lo] + (s[hi] - s[lo]) * (pos - lo)
}

function std(v: number[]): number {
  const m = v.reduce((a, b) => a + b, 0) / v.length
  return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length)
}

// ---------------------------------------------------------------------------
// Speichern der Zusammenfassung (ab Schema 48)
// ---------------------------------------------------------------------------

/**
 * Fassung dieser Auswertung. Jeder gespeicherte Eintrag trägt sie. Erhöhen,
 * wenn sich an Erkennung, Glättung oder Fehlerband etwas ändert, das Werte
 * verschiebt.
 */
export const BAR_PATH_ANALYSIS_VERSION = '1.2.0'

export type BarPathEntry = Extract<StoredMotionEntry, { kind: 'bar_path' }>

/**
 * Was von einer Hantelweg-Auswertung gespeichert wird: Wiederholungen,
 * relatives Tempo je Wiederholung und Tempoverlust im Satz mit Band — keine
 * Bahn, kein Bild. m/s nur, wenn absolute Werte gezeigt werden durften
 * (`barPathRelease`), sonst leer. Fest «nicht validiert».
 *
 * Hat eine Wiederholung keine Geschwindigkeit (`velocityOk: false`), bleiben
 * relatives Tempo und m/s LEER: das gespeicherte Format (Schema 48) kennt
 * kein «nicht bestimmbar» je Wiederholung, und eine Liste ohne die fehlende
 * Wiederholung würde die Zuordnung verschieben. Der Tempoverlust steht nur,
 * wenn er bestimmbar war.
 */
export function barPathEntry(
  result: BarPathResult,
  ctx: { id: string; now: string; exerciseId: string | null; plateCm: number | null; withAbsolute: boolean },
): BarPathEntry {
  const r1 = (v: number) => Math.round(v * 10) / 10
  const loss = result.velocityLoss
  const reps = result.reps.slice(0, 100)
  // Ältere Ergebnisse ohne Feld gelten als gemessen.
  const complete = reps.every((r) => r.velocityOk !== false && Number.isFinite(r.relativePct) && Number.isFinite(r.meanVelocity))
  return {
    id: ctx.id,
    kind: 'bar_path',
    measuredAt: ctx.now,
    unvalidated: true,
    analysisVersion: BAR_PATH_ANALYSIS_VERSION,
    createdAt: ctx.now,
    barPath: {
      exerciseId: ctx.exerciseId ? ctx.exerciseId.slice(0, 60) : null,
      fps: Number.isFinite(result.fps) ? r1(result.fps) : 0,
      reps: Math.min(100, result.reps.length),
      relativePct: complete ? reps.map((r) => r1(Math.max(0, r.relativePct))) : [],
      velocityLoss:
        loss && Number.isFinite(loss.percent) && Number.isFinite(loss.bandPct)
          ? { percent: r1(loss.percent), bandPct: r1(Math.max(0, loss.bandPct)), withinNoise: loss.withinNoise }
          : null,
      meanVelocity: ctx.withAbsolute && complete ? reps.map((r) => Math.round(Math.max(0, r.meanVelocity) * 100) / 100) : [],
      plateCm: ctx.plateCm,
    },
  }
}
