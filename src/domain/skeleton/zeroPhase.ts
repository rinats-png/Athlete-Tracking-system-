/**
 * Skelettmodul: nullphasige Tiefpassglättung für die DATEIANALYSE
 * (Butterworth 2. Ordnung, vorwärts und rückwärts = 4. Ordnung ohne
 * Phasenverschiebung).
 *
 * Wozu neben One-Euro (`filter.ts`)? One-Euro ist kausal und für die
 * Live-Anzeige gedacht: es verzögert bei schneller Bewegung. Liegt die ganze
 * Aufnahme vor, kann man vorwärts UND rückwärts filtern; dann heben sich die
 * Verzögerungen auf — Umkehrpunkte bleiben, wo sie waren. Das ist die übliche
 * Glättung in Biomechanik-Werkzeugen; Sports2D/Pose2Sim verwenden laut
 * docs/r12/technologievergleich.md (§7.1, [RD-S2D]) 6 Hz und 4. Ordnung als
 * Voreinstellung. Eine Primärquelle für die Wahl der Grenzfrequenz in der
 * Biomechanik ist dort ausdrücklich NICHT abgerufen — die Grenzfrequenz ist
 * hier ein Parameter des Aufrufers, keine Norm.
 *
 * Entwurf: analoger Butterworth-Tiefpass 2. Ordnung H(s) = 1/(s² + √2·s + 1),
 * bilineare Transformation mit Vorverzerrung K = tan(π·fc/fs) — ein
 * Lehrbuchverfahren der digitalen Signalverarbeitung, keine Fachannahme.
 * Die Grenzfrequenz gilt für EINEN Durchgang (−3 dB); nach beiden
 * Durchgängen liegt dort −6 dB. Keine Korrektur der Grenzfrequenz für den
 * Doppeldurchgang (so verhält sich auch `scipy.signal.filtfilt`).
 *
 * Voraussetzung: gleichmäßige Abtastung. Die Kamera im Browser liefert keine
 * feste Bildrate; `zeroPhaseSeries` prüft das und tastet sonst linear auf
 * ein gleichmäßiges Raster um (Lücken über `maxGapS` bleiben Lücken).
 *
 * Entwicklungsstufe 3 (synthetisch geprüft, Vergleich mit One-Euro und
 * `smoothing.ts` in tests/skeletonGlaettung.spec.ts).
 *
 * Rein: kein React, kein DOM.
 */
import type { ImagePoint, SkeletonFrame, WorldPoint } from './landmarks'
import { DEFAULT_QUALITY, isUsable, type QualityParams } from './quality'
import { median } from './stats'

export interface Biquad {
  b0: number
  b1: number
  b2: number
  a1: number
  a2: number
}

/** Butterworth-Tiefpass 2. Ordnung (s. Kopf). null bei fc ≤ 0 oder fc ≥ fs/2. */
export function butterworthLowpass2(cutoffHz: number, sampleHz: number): Biquad | null {
  if (!(cutoffHz > 0) || !(sampleHz > 0) || cutoffHz >= sampleHz / 2) return null
  const k = Math.tan((Math.PI * cutoffHz) / sampleHz)
  const n = 1 / (1 + Math.SQRT2 * k + k * k)
  const b0 = k * k * n
  return { b0, b1: 2 * b0, b2: b0, a1: 2 * (k * k - 1) * n, a2: (1 - Math.SQRT2 * k + k * k) * n }
}

/** Ein Durchgang, Zustand eingeschwungen auf den ersten Wert (Gleichanteil-Verstärkung 1). */
function pass(x: readonly number[], c: Biquad): number[] {
  const y = new Array<number>(x.length)
  let x1 = x[0]
  let x2 = x[0]
  let y1 = x[0]
  let y2 = x[0]
  for (let i = 0; i < x.length; i++) {
    const v = c.b0 * x[i] + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2
    x2 = x1
    x1 = x[i]
    y2 = y1
    y1 = v
    y[i] = v
  }
  return y
}

/**
 * Vorwärts und rückwärts filtern. Ränder: ungerade Spiegelung um den
 * Randwert (setzt einen linearen Verlauf fort, wie `filtfilt` mit
 * padtype «odd»), Länge `padLen` (höchstens Länge − 1).
 */
export function filtfilt(x: readonly number[], c: Biquad, padLen = 9): number[] {
  const n = x.length
  if (n < 3) return [...x]
  const p = Math.min(padLen, n - 1)
  const head = Array.from({ length: p }, (_, i) => 2 * x[0] - x[p - i])
  const tail = Array.from({ length: p }, (_, i) => 2 * x[n - 1] - x[n - 2 - i])
  const ext = [...head, ...x, ...tail]
  const fwd = pass(ext, c)
  const bwd = pass(fwd.reverse(), c).reverse()
  return bwd.slice(p, p + n)
}

export interface UniformParams {
  /** Zulässige Abweichung einzelner Abstände vom Median-Abstand (Anteil), damit die Reihe als gleichmäßig gilt. */
  maxJitter: number
}

export const DEFAULT_UNIFORM: UniformParams = { maxJitter: 0.05 }

/** Abtastrate, wenn die Zeitpunkte gleichmäßig sind; sonst null. */
export function uniformRate(t: readonly number[], params: UniformParams = DEFAULT_UNIFORM): number | null {
  if (t.length < 2) return null
  const d: number[] = []
  for (let i = 1; i < t.length; i++) d.push(t[i] - t[i - 1])
  const m = median(d)
  if (!(m > 0)) return null
  return d.every((x) => Math.abs(x - m) <= params.maxJitter * m) ? 1 / m : null
}

/** Lineare Interpolation einer Reihe (null = Lücke) an neuen Zeitpunkten; Lücken über `maxGapS` bleiben null. */
export function interpolateAt(t: readonly number[], y: readonly (number | null)[], at: readonly number[], maxGapS: number): (number | null)[] {
  const idx = t.map((_, i) => i).filter((i) => y[i] != null && Number.isFinite(y[i] as number))
  const out: (number | null)[] = []
  let k = 0
  for (const s of at) {
    while (k + 1 < idx.length && t[idx[k + 1]] <= s) k++
    if (idx.length === 0) {
      out.push(null)
      continue
    }
    const a = idx[k]
    if (t[a] === s) {
      out.push(y[a] as number)
      continue
    }
    const b = idx[k + 1]
    if (t[a] > s || b == null || t[b] - t[a] > maxGapS) {
      out.push(null)
      continue
    }
    const w = (s - t[a]) / (t[b] - t[a])
    out.push((y[a] as number) * (1 - w) + (y[b] as number) * w)
  }
  return out
}

export interface ZeroPhaseParams {
  cutoffHz: number
  /** Abtastrate des Rasters, falls umgetastet werden muss; ohne Angabe 1 ÷ Median-Abstand. */
  resampleHz?: number
  /** Längere Lücken werden nicht überbrückt (Sekunden). */
  maxGapS: number
  uniform: UniformParams
  padLen: number
}

/**
 * Voreinstellung: Grenzfrequenz 6 Hz = Sports2D/Pose2Sim-Voreinstellung laut
 * technologievergleich.md [RD-S2D] — Startwert, keine Norm. Für schnelle
 * Bewegungen (Sprung, Sprint) vor der Nutzung an echten Aufnahmen prüfen.
 */
export const DEFAULT_ZERO_PHASE: ZeroPhaseParams = { cutoffHz: 6, maxGapS: 0.24, uniform: DEFAULT_UNIFORM, padLen: 9 }

/**
 * Nullphasig glätten über echte Zeitpunkte. Gleichmäßige Reihe → direkt;
 * sonst umtasten, filtern, an den Originalzeitpunkten zurücklesen. Jeder
 * zusammenhängende Abschnitt (ohne Lücke) wird für sich gefiltert. Ist die
 * Grenzfrequenz für die Abtastrate zu hoch (≥ fs/2), bleibt die Reihe
 * unverändert.
 */
export function zeroPhaseSeries(t: readonly number[], y: readonly (number | null)[], params: Partial<ZeroPhaseParams> = {}): (number | null)[] {
  const P = { ...DEFAULT_ZERO_PHASE, ...params }
  if (t.length !== y.length || t.length < 3) return [...y]
  const rate = uniformRate(t, P.uniform)
  if (rate != null && P.resampleHz == null) return filterRuns(y, butterworthLowpass2(P.cutoffHz, rate), P.padLen)
  const d: number[] = []
  for (let i = 1; i < t.length; i++) d.push(t[i] - t[i - 1])
  const fs = P.resampleHz ?? 1 / median(d)
  if (!(fs > 0) || !Number.isFinite(fs)) return [...y]
  const grid: number[] = []
  for (let s = t[0]; s <= t[t.length - 1] + 1e-9; s += 1 / fs) grid.push(s)
  const g = interpolateAt(t, y, grid, P.maxGapS)
  const f = filterRuns(g, butterworthLowpass2(P.cutoffHz, fs), P.padLen)
  const back = interpolateAt(grid, f, t, 2 / fs)
  // Originallücken bleiben Lücken
  return back.map((v, i) => (y[i] == null ? null : v))
}

function filterRuns(y: readonly (number | null)[], c: Biquad | null, padLen: number): (number | null)[] {
  if (!c) return [...y]
  const out: (number | null)[] = [...y]
  let i = 0
  while (i < y.length) {
    if (y[i] == null || !Number.isFinite(y[i] as number)) {
      i++
      continue
    }
    let j = i
    while (j < y.length && y[j] != null && Number.isFinite(y[j] as number)) j++
    const f = filtfilt(y.slice(i, j) as number[], c, padLen)
    for (let k = i; k < j; k++) out[k] = f[k - i]
    i = j
  }
  return out
}

/**
 * Eine ganze Aufnahme (Dateianalyse) nullphasig glätten: je Punkt und
 * Koordinate (Bild x, y, z; Welt x, y, z) eine Reihe über die echten
 * Zeitpunkte. Nicht nutzbare Punkte (`isUsable`) sind Lücken und bleiben
 * unverändert stehen, damit ihre Güte sichtbar bleibt. Abschnitte mit
 * anderem Seitenverhältnis werden getrennt behandelt.
 *
 * Eingang sollten UNGEGLÄTTETE Messwerte sein (`TrackedFrame.measured` bzw.
 * `measuredWorld` aus dem Tracker, oder die Rohrahmen) — nicht die bereits
 * One-Euro-geglättete Anzeige. Hält nichts fest: die Rahmen leben nur so
 * lange wie die Analyse (keine Speicherung vollständiger Skelettdaten).
 */
export function zeroPhaseFrames(frames: readonly SkeletonFrame[], params: Partial<ZeroPhaseParams> = {}, quality: QualityParams = DEFAULT_QUALITY): SkeletonFrame[] {
  const out: SkeletonFrame[] = []
  let i = 0
  while (i < frames.length) {
    let j = i
    while (j < frames.length && frames[j].aspect === frames[i].aspect) j++
    out.push(...smoothBlock(frames.slice(i, j), params, quality))
    i = j
  }
  return out
}

function smoothBlock(frames: readonly SkeletonFrame[], params: Partial<ZeroPhaseParams>, quality: QualityParams): SkeletonFrame[] {
  const t = frames.map((f) => f.t)
  const n = frames[0]?.image.length ?? 0
  const image: (ImagePoint | null)[][] = frames.map((f) => [...f.image])
  const world: ((WorldPoint | null)[] | null)[] = frames.map((f) => (f.world ? [...f.world] : null))
  for (let k = 0; k < n; k++) {
    const ok = frames.map((f) => isUsable(f.image[k], quality))
    const series = (get: (f: SkeletonFrame) => number | null | undefined) => zeroPhaseSeries(t, frames.map((f, m) => (ok[m] ? (get(f) ?? null) : null)), params)
    const x = series((f) => f.image[k]?.x)
    const y = series((f) => f.image[k]?.y)
    const z = series((f) => f.image[k]?.z)
    const wx = series((f) => f.world?.[k]?.x)
    const wy = series((f) => f.world?.[k]?.y)
    const wz = series((f) => f.world?.[k]?.z)
    frames.forEach((f, m) => {
      const p = f.image[k]
      if (p && ok[m] && x[m] != null && y[m] != null) image[m][k] = { ...p, x: x[m] as number, y: y[m] as number, z: p.z == null ? null : (z[m] ?? p.z) }
      const w = f.world?.[k]
      const row = world[m]
      if (w && row && ok[m] && wx[m] != null && wy[m] != null && wz[m] != null) row[k] = { ...w, x: wx[m] as number, y: wy[m] as number, z: wz[m] as number }
    })
  }
  return frames.map((f, m) => ({ ...f, image: image[m], world: world[m] }))
}
