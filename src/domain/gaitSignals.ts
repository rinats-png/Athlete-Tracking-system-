/**
 * Signalverarbeitung über echte Bildzeitpunkte (Laufanalyse, docs/laufanalyse-app.md).
 *
 * Übertragen aus `bewegungsanalyse/bewegung/signale.py`. Alle Funktionen nehmen
 * die Zeitpunkte `t` (Sekunden, aus dem Video) mit und setzen keine feste
 * Bildrate voraus. Fensterbreiten übergibt der Aufrufer als Anteil der
 * Schrittzeit, nie als Bildzahl. Fehlende Werte sind `NaN`.
 *
 * Rein: kein React, kein Netz, kein Speicher.
 */

export type Series = Float64Array | number[]

const finite = Number.isFinite

/** Kleinste Quadrate für ein Polynom (Ordnung ≤ 2) in `x`, Rückgabe [c0, c1, c2…]. */
export function polyfit(x: ArrayLike<number>, y: ArrayLike<number>, order: number): number[] | null {
  const m = order + 1
  const n = x.length
  if (n < m) return null
  // Normalgleichungen (x ist beim Aufrufer zentriert, Ordnung klein: stabil genug)
  const a: number[][] = Array.from({ length: m }, () => new Array(m + 1).fill(0))
  for (let k = 0; k < n; k++) {
    const pw = [1]
    for (let j = 1; j < 2 * m; j++) pw.push(pw[j - 1] * x[k])
    for (let r = 0; r < m; r++) {
      for (let c = 0; c < m; c++) a[r][c] += pw[r + c]
      a[r][m] += pw[r] * y[k]
    }
  }
  return solve(a, m)
}

/** Gauß-Elimination mit Pivotsuche für eine erweiterte Matrix m×(m+1). */
function solve(a: number[][], m: number): number[] | null {
  for (let i = 0; i < m; i++) {
    let p = i
    for (let r = i + 1; r < m; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r
    if (Math.abs(a[p][i]) < 1e-14) return null
    ;[a[i], a[p]] = [a[p], a[i]]
    for (let r = i + 1; r < m; r++) {
      const f = a[r][i] / a[i][i]
      for (let c = i; c <= m; c++) a[r][c] -= f * a[i][c]
    }
  }
  const out = new Array(m).fill(0)
  for (let i = m - 1; i >= 0; i--) {
    let s = a[i][m]
    for (let c = i + 1; c < m; c++) s -= a[i][c] * out[c]
    out[i] = s / a[i][i]
  }
  return out
}

/** Kleinste Quadrate ohne Achsenabschnitt: y ≈ Σ k_j · cols_j (1 oder 2 Spalten). */
export function lstsqNoIntercept(cols: number[][], y: number[]): number[] | null {
  const m = cols.length
  const a: number[][] = Array.from({ length: m }, () => new Array(m + 1).fill(0))
  for (let k = 0; k < y.length; k++) {
    for (let r = 0; r < m; r++) {
      for (let c = 0; c < m; c++) a[r][c] += cols[r][k] * cols[c][k]
      a[r][m] += cols[r][k] * y[k]
    }
  }
  return solve(a, m)
}

/** Median eines schon sortierten Felds ohne NaN. */
function sortedMedian(v: Float64Array): number {
  const h = v.length >> 1
  return v.length % 2 ? v[h] : 0.5 * (v[h - 1] + v[h])
}

export function median(values: ArrayLike<number>): number {
  const v = Array.from(values).filter(finite).sort((p, q) => p - q)
  if (v.length === 0) return NaN
  const h = v.length >> 1
  return v.length % 2 ? v[h] : 0.5 * (v[h - 1] + v[h])
}

export function mean(values: ArrayLike<number>): number {
  let s = 0
  let n = 0
  for (let i = 0; i < values.length; i++) if (finite(values[i])) {
    s += values[i]
    n++
  }
  return n ? s / n : NaN
}

/** Perzentil (lineare Interpolation wie NumPy). */
export function percentile(values: ArrayLike<number>, q: number): number {
  const v = Array.from(values).filter(finite).sort((p, r) => p - r)
  if (v.length === 0) return NaN
  const pos = (q / 100) * (v.length - 1)
  const lo = Math.floor(pos)
  const hi = Math.ceil(pos)
  return v[lo] + (v[hi] - v[lo]) * (pos - lo)
}

/** Standardabweichung (ddof wählbar). */
export function std(values: ArrayLike<number>, ddof = 0): number {
  const v = Array.from(values).filter(finite)
  if (v.length - ddof <= 0) return NaN
  const m = v.reduce((a, b) => a + b, 0) / v.length
  return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - ddof))
}

/** Erster Index mit t[i] >= x (side 'left') bzw. t[i] > x (side 'right'). */
export function searchsorted(t: ArrayLike<number>, x: number, side: 'left' | 'right' = 'left'): number {
  let lo = 0
  let hi = t.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (side === 'left' ? t[mid] < x : t[mid] <= x) lo = mid + 1
    else hi = mid
  }
  return lo
}

export function medianStep(t: ArrayLike<number>): number {
  const d: number[] = []
  for (let i = 1; i < t.length; i++) d.push(t[i] - t[i - 1])
  return median(d)
}

/**
 * Savitzky-Golay für ungleichmäßige Zeitpunkte, ohne Phasenverschiebung:
 * an jedem Zeitpunkt ein Polynom durch die Nachbarn im Fenster ±halbbreite,
 * ausgewertet an genau diesem Zeitpunkt (zweiseitig). Reicht das Fenster
 * nicht, werden die nächstgelegenen Punkte genommen.
 */
export function localPolynomial(t: ArrayLike<number>, y: ArrayLike<number>, half: number, order = 2, minPoints = order + 2): Float64Array {
  const tg: number[] = []
  const yg: number[] = []
  for (let i = 0; i < y.length; i++) if (finite(y[i])) {
    tg.push(t[i])
    yg.push(y[i])
  }
  const out = new Float64Array(y.length).fill(NaN)
  if (tg.length < minPoints) return out
  for (let i = 0; i < t.length; i++) {
    const ti = t[i]
    let lo = searchsorted(tg, ti - half, 'left')
    let hi = searchsorted(tg, ti + half, 'right')
    if (hi - lo < minPoints) {
      // symmetrisch auf die nächsten Punkte erweitern
      let a = searchsorted(tg, ti, 'left')
      let b = a
      while (b - a < minPoints) {
        const left = a > 0 ? Math.abs(tg[a - 1] - ti) : Infinity
        const right = b < tg.length ? Math.abs(tg[b] - ti) : Infinity
        if (left === Infinity && right === Infinity) break
        if (right < left) b++
        else a--
      }
      lo = a
      hi = b
    }
    if (hi - lo < order + 1) continue
    const dt: number[] = []
    const yy: number[] = []
    for (let k = lo; k < hi; k++) {
      dt.push(tg[k] - ti)
      yy.push(yg[k])
    }
    const c = polyfit(dt, yy, order)
    if (c) out[i] = c[0]
  }
  return out
}

/** Lineare Interpolation über NaN-Lücken, die kürzer als maxGap (s) sind. */
export function fillGaps(t: ArrayLike<number>, y: ArrayLike<number>, maxGap: number): Float64Array {
  const out = Float64Array.from(y as ArrayLike<number>)
  const gi: number[] = []
  for (let i = 0; i < out.length; i++) if (finite(out[i])) gi.push(i)
  if (gi.length < 2) return out
  for (let k = 1; k < gi.length; k++) {
    const a = gi[k - 1]
    const b = gi[k]
    if (b - a < 2 || t[b] - t[a] > maxGap) continue
    for (let i = a + 1; i < b; i++) out[i] = out[a] + ((t[i] - t[a]) / (t[b] - t[a])) * (out[b] - out[a])
  }
  return out
}

/**
 * Ausreißer → NaN: Abweichung vom gleitenden Median > k · MAD (Hampel). Die
 * Schwelle hat eine Untergrenze aus dem Rauschen des ganzen Signals (Median
 * der Bild-zu-Bild-Sprünge), damit ruhige Stellen nicht jeden Punkt verlieren.
 */
export function hampel(t: ArrayLike<number>, y: ArrayLike<number>, half: number, k = 4): Float64Array {
  const out = Float64Array.from(y as ArrayLike<number>)
  const good: number[] = []
  for (let i = 0; i < out.length; i++) if (finite(out[i])) good.push(out[i])
  if (good.length < 5) return out
  const jumps: number[] = []
  for (let i = 1; i < good.length; i++) jumps.push(Math.abs(good[i] - good[i - 1]))
  const floor = jumps.length ? 1.4826 * median(jumps) : 0
  const h = Math.max(1, Math.round(half / medianStep(t)))
  const src = Float64Array.from(out)
  const buf = new Float64Array(2 * h + 1)
  const dev = new Float64Array(2 * h + 1)
  for (let i = 0; i < src.length; i++) {
    if (!finite(src[i])) continue
    let n = 0
    for (let j = Math.max(0, i - h); j <= Math.min(src.length - 1, i + h); j++) if (finite(src[j])) buf[n++] = src[j]
    if (n < 3) continue
    const med = sortedMedian(buf.subarray(0, n).sort())
    for (let j = 0; j < n; j++) dev[j] = Math.abs(buf[j] - med)
    const mad = 1.4826 * sortedMedian(dev.subarray(0, n).sort())
    if (Math.abs(src[i] - med) > k * Math.max(mad, floor)) out[i] = NaN
  }
  return out
}

/**
 * Stärkste Frequenz im Band [fmin, fmax] in Hz: auf ein gleichmäßiges Gitter
 * umrechnen, linearen Trend abziehen, Hann-Fenster, Spektrum auf feinem
 * Raster (wie Zero-Padding ×16), Parabel-Verfeinerung des Maximums.
 */
export function mainFrequency(t: ArrayLike<number>, y: ArrayLike<number>, fmin = 0.5, fmax = 6): number {
  const tg: number[] = []
  const yg: number[] = []
  for (let i = 0; i < y.length; i++) if (finite(y[i])) {
    tg.push(t[i])
    yg.push(y[i])
  }
  if (tg.length < 16) return NaN
  const dt = medianStep(t)
  if (!(dt > 0)) return NaN
  const yu: number[] = []
  let j = 0
  for (let tu = tg[0]; tu < tg[tg.length - 1]; tu += dt) {
    while (j < tg.length - 2 && tg[j + 1] < tu) j++
    const w = tg[j + 1] === tg[j] ? 0 : (tu - tg[j]) / (tg[j + 1] - tg[j])
    yu.push(yg[j] + Math.min(1, Math.max(0, w)) * (yg[j + 1] - yg[j]))
  }
  const n = yu.length
  if (n < 16) return NaN
  const x = yu.map((_, i) => i * dt)
  const xm = mean(x)
  const c = polyfit(x.map((v) => v - xm), yu, 1)
  const sig = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const hann = n > 1 ? 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)) : 1
    sig[i] = (yu[i] - (c ? c[0] + c[1] * (x[i] - xm) : 0)) * hann
  }
  const nfft = 1 << Math.ceil(Math.log2(n * 16))
  const df = 1 / (nfft * dt)
  const k0 = Math.max(1, Math.ceil(fmin / df) - 1)
  const k1 = Math.floor(fmax / df) + 1
  if (k1 <= k0 + 1) return NaN
  const spec = new Float64Array(k1 - k0 + 1)
  for (let k = k0; k <= k1; k++) {
    const w = 2 * Math.PI * k * df * dt
    const cw = Math.cos(w)
    const sw = Math.sin(w)
    let re = 0
    let im = 0
    let cr = 1
    let ci = 0
    for (let i = 0; i < n; i++) {
      re += sig[i] * cr
      im -= sig[i] * ci
      const nr = cr * cw - ci * sw
      ci = cr * sw + ci * cw
      cr = nr
    }
    spec[k - k0] = Math.hypot(re, im)
  }
  let best = -1
  for (let k = k0; k <= k1; k++) {
    const f = k * df
    if (f < fmin || f > fmax) continue
    if (best < 0 || spec[k - k0] > spec[best - k0]) best = k
  }
  if (best < 0) return NaN
  if (best > k0 && best < k1) {
    const a = spec[best - 1 - k0]
    const b = spec[best - k0]
    const cc = spec[best + 1 - k0]
    const d = (0.5 * (a - cc)) / (a - 2 * b + cc + 1e-12)
    return (best + d) * df
  }
  return best * df
}

/** Scheitel einer Parabel durch drei Punkte mit beliebigen Zeitpunkten. */
export function parabolaVertex(t3: number[], y3: number[]): [number, number] {
  const t0 = t3[1]
  const c = polyfit(t3.map((v) => v - t0), y3, 2)
  if (!c || Math.abs(c[2]) < 1e-12) return [t3[1], y3[1]]
  let ts = -c[1] / (2 * c[2])
  ts = Math.min(Math.max(ts, t3[0] - t0), t3[2] - t0)
  return [t0 + ts, c[0] + c[1] * ts + c[2] * ts * ts]
}

/** Indizes lokaler Maxima, mindestens minGap Sekunden auseinander (größere zuerst). */
export function localMaxima(t: ArrayLike<number>, y: ArrayLike<number>, minGap: number): number[] {
  const cand: number[] = []
  for (let i = 1; i < y.length - 1; i++) {
    if (finite(y[i]) && finite(y[i - 1]) && finite(y[i + 1]) && y[i] >= y[i - 1] && y[i] > y[i + 1]) cand.push(i)
  }
  cand.sort((a, b) => y[b] - y[a])
  const chosen: number[] = []
  for (const i of cand) if (chosen.every((j) => Math.abs(t[i] - t[j]) >= minGap)) chosen.push(i)
  return chosen.sort((a, b) => a - b)
}

/** Linearer Wert von y zum Zeitpunkt tq (zwischen zwei Bildern). */
export function valueAt(t: ArrayLike<number>, y: ArrayLike<number>, tq: number): number {
  // Genau auf dem ersten Bild gibt es kein Bild davor, wohl aber den Wert.
  if (t.length && tq === t[0]) return finite(y[0]) ? y[0] : NaN
  const j = searchsorted(t, tq)
  if (j <= 0 || j >= t.length) return NaN
  const a = y[j - 1]
  const b = y[j]
  if (!finite(a) || !finite(b)) return NaN
  return a + ((tq - t[j - 1]) / (t[j] - t[j - 1])) * (b - a)
}

/** Gipfel einer Winkelverteilung (Histogramm 0,25°, Gauß-Glättung `width` Grad). */
export function mode(values: ArrayLike<number>, width = 2): number {
  const w = Array.from(values).filter((v) => finite(v) && Math.abs(v) <= 45)
  if (w.length < 5) return 0
  const bins = 360
  const hist = new Float64Array(bins)
  for (const v of w) hist[Math.min(bins - 1, Math.floor((v + 45) / 0.25))]++
  const kr = Math.round((4 * width) / 0.25)
  const kern: number[] = []
  for (let i = -kr; i <= kr; i++) kern.push(Math.exp(-0.5 * ((i * 0.25) / width) ** 2))
  let best = 0
  let bestV = -1
  for (let i = 0; i < bins; i++) {
    let s = 0
    for (let k = -kr; k <= kr; k++) if (i + k >= 0 && i + k < bins) s += hist[i + k] * kern[k + kr]
    if (s > bestV) {
      bestV = s
      best = i
    }
  }
  return -45 + (best + 0.5) * 0.25
}
