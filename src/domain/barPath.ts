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
  /** Anteil des Umfangs (36 Abschnitte) mit Kantenpunkten auf der Ellipse, 0..1. */
  coverage: number
}

interface Ellipse {
  cx: number
  cy: number
  major: number
  minor: number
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
  return { cx: mx + u0 * s, cy: my + v0 * s, major: Math.max(ax1, ax2), minor: Math.min(ax1, ax2), conic: p, mx, my, s }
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
    if (xs.length < 12) return null
    const next = fitEllipse(xs, ys)
    if (!next) return null
    el = next
  }
  if (!(el.major > 0.6 * r && el.major < 1.4 * r) || el.minor < 0.5 * el.major) return null
  const covered = new Set(bin.map((k) => Math.floor(k / 2)))
  return { cx: el.cx, cy: el.cy, major: el.major, minor: el.minor, coverage: covered.size / 36 }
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
  out.sort((p, q) => q.coverage - p.coverage)
  return out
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
  let best: Group | null = null
  let bestScore = -1
  for (const g of groups) {
    const frames = new Set(g.items.map((x) => x.t)).size
    const ys = g.items.map((x) => x.f.cy)
    const r = median(g.items.map((x) => x.f.major))
    const spanR = (Math.max(...ys) - Math.min(...ys)) / r
    const cov = g.items.reduce((s, x) => s + x.f.coverage, 0) / g.items.length
    // Bewegung zählt am meisten; ohne Bewegung entscheidet, wie oft und wie sauber.
    const score = (frames / samples.length) * cov * (0.25 + Math.min(spanR, 4))
    if (frames >= Math.min(3, samples.length) && score > bestScore) {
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

/** Ergebnis der Verfolgung, alles in Pixeln des Analysebildes. */
export interface PlateTrack {
  t: number[]
  raw: (PlateFit | null)[]
  x: number[]
  y: number[]
  vx: number[]
  vy: number[]
  width: number
  height: number
  /** Pixel je Meter in der Ebene der Scheibe; NaN, wenn nichts gefunden. */
  pxPerM: number
  /** Relativer Fehler des Maßstabs (Streuung des Durchmessers und 1 px Kantenlage). */
  scaleRelErr: number
  /** Median des Scheibendurchmessers in Pixeln (ruhige Bilder). */
  platePx: number
  /** Median kleine/große Halbachse: 1 = Kreis, kleiner = Hantelachse schräg zur Kamera. */
  axisRatio: number
  detectedShare: number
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
  private lastT: number | null = null
  private readonly times: number[] = []
  private readonly raw: (PlateFit | null)[] = []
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
      const q = this.accel * ((2 * rb[1]) / this.plateM)
      this.kx = new AxisKalman(q, this.measNoise)
      this.ky = new AxisKalman(q, this.measNoise)
    }
    const dt = this.lastT == null ? 0 : Math.max(1e-4, t - this.lastT)
    this.lastT = t
    this.times.push(t)

    const px = this.kx.predict(dt)
    const py = this.ky.predict(dt)
    let roi: Roi | null = null
    let sig = Infinity
    if (px && py) {
      sig = Math.sqrt(Math.max(px.P[0], py.P[0]))
      const spiel = 3 * sig + 1.6 * rb[1]
      roi = { x0: px.x[0] - spiel, y0: py.x[0] - spiel, x1: px.x[0] + spiel, y1: py.x[0] + spiel }
    } else if (this.anchor) {
      // Noch keine Spur: nur das senkrechte Band um die gewählte Scheibe.
      const half = 2 * this.anchor.r
      roi = { x0: this.anchor.x - half, y0: 0, x1: this.anchor.x + half, y1: frame.height }
    }
    let fits = findPlates(frame, rb[0], rb[1], roi)
    if (!fits.length && px && this.anchor) {
      const half = 2.5 * this.anchor.r
      fits = findPlates(frame, rb[0], rb[1], { x0: this.anchor.x - half, y0: 0, x1: this.anchor.x + half, y1: frame.height })
    }
    let best: PlateFit | null = null
    let bestW = 0
    for (const f of fits) {
      if (f.coverage < this.minCov) continue
      let w = f.coverage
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
        best = f
        bestW = w
      }
    }
    this.kx.step(dt, best ? best.cx : null)
    this.ky.step(dt, best ? best.cy : null)
    if (best && !this.rRange) this.rRange = [0.75 * best.major, 1.35 * best.major]
    this.raw.push(best)
    return best
  }

  finish(): PlateTrack {
    const n = this.times.length
    const sx = this.kx ? this.kx.smooth() : { p: new Array(n).fill(NaN), v: new Array(n).fill(NaN) }
    const sy = this.ky ? this.ky.smooth() : { p: new Array(n).fill(NaN), v: new Array(n).fill(NaN) }
    const found = this.raw.map((f) => f != null)
    const detected = found.filter(Boolean).length
    // Maßstab nur aus ruhigen Bildern (Bewegungsunschärfe streckt die Scheibe).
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
    const ratios = this.raw.filter((f): f is PlateFit => f != null).map((f) => f.minor / f.major)
    const resid: number[] = []
    this.raw.forEach((f, i) => {
      if (f && Number.isFinite(sx.p[i])) resid.push((f.cx - sx.p[i]) ** 2 + (f.cy - sy.p[i]) ** 2)
    })
    const dts: number[] = []
    for (let i = 1; i < n; i++) dts.push(this.times[i] - this.times[i - 1])
    const { w, h } = this.size
    const edge = this.raw.filter((f) => f && (f.cx - f.major < 1 || f.cy - f.major < 1 || f.cx + f.major > w - 1 || f.cy + f.major > h - 1)).length
    return {
      t: [...this.times],
      raw: [...this.raw],
      x: sx.p,
      y: sy.p,
      vx: sx.v,
      vy: sy.v,
      width: w,
      height: h,
      pxPerM,
      scaleRelErr,
      platePx,
      axisRatio: ratios.length ? median(ratios) : NaN,
      detectedShare: n ? detected / n : 0,
      noisePx: resid.length ? Math.sqrt(resid.reduce((s, v) => s + v, 0) / resid.length / 2) : NaN,
      fps: dts.length ? 1 / median(dts.filter((d) => d > 0)) : NaN,
      edgeShare: detected ? edge / detected : 0,
    }
  }
}

// ---------------------------------------------------------------------------
// 5./6. Auswertung
// ---------------------------------------------------------------------------

export interface BarRep {
  index: number
  /** Beginn und Ende der konzentrischen Phase, Sekunden im Video. */
  startS: number
  endS: number
  /** Senkrechter Weg der konzentrischen Phase in Metern. */
  travelM: number
  /** Mittlere konzentrische Geschwindigkeit in m/s (Weg / Dauer). */
  meanVelocity: number
  /** Höchste Aufwärtsgeschwindigkeit in m/s. */
  peakVelocity: number
  /** Waagrechte Spanne über die ganze Wiederholung (oben → unten → oben), cm. */
  lateralSpanCm: number
  /** Größte waagrechte Abweichung in der konzentrischen Phase vom unteren Umkehrpunkt, cm. */
  lateralMaxCm: number
  /** Tempo relativ zur schnellsten Wiederholung, Prozent (skalenfrei). */
  relativePct: number
  /** 95-%-Fehlerband der mittleren Geschwindigkeit, relativ (0,05 = ±5 %). */
  errRel95: number
}

export type BarPathHint =
  | 'notFound'
  | 'fewDetections'
  | 'tilted'
  | 'lowFps'
  | 'smallPlate'
  | 'edge'
  | 'noReps'

export interface BarPathResult {
  reps: BarRep[]
  /** Bahn in Pixeln des Analysebildes (geglättet), nur erkannte Abschnitte. */
  path: { t: number; x: number; y: number }[]
  /**
   * Tempoverlust im Satz: von der schnellsten zur letzten Wiederholung (mittlere
   * konzentrische Geschwindigkeit, Sánchez-Medina & González-Badillo 2011).
   * `bandPct` ist das 95-%-Band in Prozentpunkten; liegt der Verlust darin,
   * ist er nicht vom Messfehler zu unterscheiden (Regel 7).
   */
  velocityLoss: { percent: number; bandPct: number; withinNoise: boolean } | null
  pxPerM: number
  platePx: number
  fps: number
  axisRatio: number
  detectedShare: number
  scaleRelErr: number
  noisePx: number
  hints: BarPathHint[]
}

export interface AnalyzeOptions {
  /** Kleinster senkrechter Hub, der als Wiederholung zählt (m). */
  minTravelM?: number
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

/** Wiederholungen, Geschwindigkeit, seitliche Abweichung, Tempoverlust, Hinweise. */
export function analyzeBarPath(track: PlateTrack, opts: AnalyzeOptions = {}): BarPathResult {
  const minTravel = opts.minTravelM ?? 0.15
  const hints: BarPathHint[] = []
  const base: Omit<BarPathResult, 'reps' | 'path' | 'velocityLoss' | 'hints'> = {
    pxPerM: track.pxPerM,
    platePx: track.platePx,
    fps: track.fps,
    axisRatio: track.axisRatio,
    detectedShare: track.detectedShare,
    scaleRelErr: track.scaleRelErr,
    noisePx: track.noisePx,
  }
  if (Number.isFinite(track.fps) && track.fps < 50) hints.push('lowFps')
  const valid = track.x.map((x, i) => Number.isFinite(x) && Number.isFinite(track.y[i]))
  if (!Number.isFinite(track.pxPerM) || valid.filter(Boolean).length < 10) {
    return { ...base, reps: [], path: [], velocityLoss: null, hints: ['notFound', ...hints] }
  }
  if (track.detectedShare < 0.7) hints.push('fewDetections')
  if (track.axisRatio < 0.92) hints.push('tilted')
  if (track.platePx < 50) hints.push('smallPlate')
  if (track.edgeShare > 0.05) hints.push('edge')

  // Nur der zusammenhängende Teil zwischen erster und letzter Spur.
  const idx = track.t.map((_, i) => i).filter((i) => valid[i])
  const i0 = idx[0]
  const i1 = idx[idx.length - 1]
  const t = track.t.slice(i0, i1 + 1)
  const s = track.pxPerM
  const xM = track.x.slice(i0, i1 + 1).map((v) => v / s)
  const yM = track.y.slice(i0, i1 + 1).map((v) => -v / s) // oben positiv
  const vy = track.vy.slice(i0, i1 + 1).map((v) => -v / s)
  const path = t.map((tt, k) => ({ t: tt, x: track.x[i0 + k], y: track.y[i0 + k] }))

  const ext = zigzag(yM, minTravel)
  const reps: Omit<BarRep, 'relativePct'>[] = []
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
    // fände in einer Pause oben einen Rausch-Nulldurchgang). Beginn und Ende
    // NICHT am Nulldurchgang selbst: dort ist die Geschwindigkeit flach, und
    // schon kleines Rauschen oder das Nachlaufen der Glättung beim abrupten
    // Halt oben verschiebt ihn um mehrere Bilder (gemessen: Ende ~15 ms zu
    // spät, Bias −3 %). Stattdessen die Flanke zwischen 5 % und 25 % der
    // Spitze linear bis null verlängert — dort ist sie steil und gut bestimmt.
    let ip = u
    for (let i = u; i <= o; i++) if (vy[i] > vy[ip]) ip = i
    const peak = vy[ip]
    if (!(peak > 0)) continue
    const lo = 0.05 * peak
    const hi = 0.25 * peak
    let a = ip
    while (a - 1 >= u && vy[a - 1] > lo) a--
    let b = ip
    while (b + 1 < vy.length && vy[b + 1] > lo) b++
    let aHi = ip
    while (aHi - 1 >= a && vy[aHi - 1] > hi) aHi--
    let bHi = ip
    while (bHi + 1 <= b && vy[bHi + 1] > hi) bHi++
    const tsLo = crossing(t, vy, a, lo)
    const tsHi = crossing(t, vy, aHi, hi)
    const teLo = crossing(t, vy, b + 1, lo)
    const teHi = crossing(t, vy, bHi + 1, hi)
    let ts = tsLo - ((tsHi - tsLo) * lo) / (hi - lo)
    let te = teLo + ((teLo - teHi) * lo) / (hi - lo)
    if (!(te > ts) || !Number.isFinite(ts) || !Number.isFinite(te)) {
      ts = t[u]
      te = t[o]
    }
    const travel = interpAt(t, yM, te) - interpAt(t, yM, ts)
    const prevTop = ext.slice(0, k).reverse().find((x) => x.top)
    const from = prevTop ? prevTop.i : 0
    let xmin = Infinity, xmax = -Infinity, dev = 0
    for (let i = from; i <= o; i++) {
      xmin = Math.min(xmin, xM[i])
      xmax = Math.max(xmax, xM[i])
    }
    for (let i = u; i <= o; i++) dev = Math.max(dev, Math.abs(xM[i] - xM[u]))
    const duration = te - ts
    reps.push({
      index: reps.length + 1,
      startS: ts,
      endS: te,
      travelM: travel,
      meanVelocity: travel / duration,
      peakVelocity: peak,
      lateralSpanCm: 100 * (xmax - xmin),
      lateralMaxCm: 100 * dev,
      errRel95: velocityErrRel95({ fps: track.fps, scaleRelErr: track.scaleRelErr, noisePx: track.noisePx, durationS: duration, travelPx: travel * s, platePx: track.platePx }),
    })
  }
  if (!reps.length) hints.push('noReps')
  const fastest = reps.reduce((m, r) => Math.max(m, r.meanVelocity), 0)
  const withRel: BarRep[] = reps.map((r) => ({ ...r, relativePct: fastest > 0 ? (100 * r.meanVelocity) / fastest : NaN }))

  let velocityLoss: BarPathResult['velocityLoss'] = null
  if (withRel.length >= 2) {
    const best = withRel.reduce((m, r) => (r.meanVelocity > m.meanVelocity ? r : m), withRel[0])
    const last = withRel[withRel.length - 1]
    const percent = 100 * (1 - last.meanVelocity / best.meanVelocity)
    // Der Maßstab kürzt sich im Verhältnis heraus; es bleiben Zeit und Lage beider Wiederholungen.
    const relOnly = (r: BarRep) => {
      const scale = Number.isFinite(track.scaleRelErr) ? track.scaleRelErr : 0
      const full = (r.errRel95 - 0.02) / 1.96
      return Math.sqrt(Math.max(0, full * full - scale * scale))
    }
    const bandPct = best === last ? 0 : 100 * 1.96 * Math.hypot(relOnly(best), relOnly(last)) * (last.meanVelocity / best.meanVelocity)
    velocityLoss = { percent, bandPct, withinNoise: percent <= bandPct }
  }
  return { ...base, reps: withRel, path, velocityLoss, hints }
}

// ---------------------------------------------------------------------------
// Freigabe und Einstieg
// ---------------------------------------------------------------------------

/**
 * Absolute Werte (m/s, cm, m) erst nach der Prüfung gegen ein Messgerät;
 * bis dahin nur im Vorschaubau und dort als ungeprüft gekennzeichnet
 * (CLAUDE.md Regel 7 und 11, Doktrin Nachtrag 1 Punkt 4).
 */
export const absoluteVisible = (review: ReviewState, mode: PlanMode): boolean => review.state === 'reviewed' || mode === 'preview'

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
export const BAR_PATH_ANALYSIS_VERSION = '1.0.0'

export type BarPathEntry = Extract<StoredMotionEntry, { kind: 'bar_path' }>

/**
 * Was von einer Hantelweg-Auswertung gespeichert wird: Wiederholungen,
 * relatives Tempo je Wiederholung und Tempoverlust im Satz mit Band — keine
 * Bahn, kein Bild. m/s nur, wenn absolute Werte gezeigt werden durften
 * (`absoluteVisible`), sonst leer. Fest «nicht validiert».
 */
export function barPathEntry(
  result: BarPathResult,
  ctx: { id: string; now: string; exerciseId: string | null; plateCm: number | null; withAbsolute: boolean },
): BarPathEntry {
  const r1 = (v: number) => Math.round(v * 10) / 10
  const loss = result.velocityLoss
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
      relativePct: result.reps.slice(0, 100).map((r) => r1(Math.max(0, r.relativePct))),
      velocityLoss:
        loss && Number.isFinite(loss.percent) && Number.isFinite(loss.bandPct)
          ? { percent: r1(loss.percent), bandPct: r1(Math.max(0, loss.bandPct)), withinNoise: loss.withinNoise }
          : null,
      meanVelocity: ctx.withAbsolute ? result.reps.slice(0, 100).map((r) => Math.round(Math.max(0, r.meanVelocity) * 100) / 100) : [],
      plateCm: ctx.plateCm,
    },
  }
}
