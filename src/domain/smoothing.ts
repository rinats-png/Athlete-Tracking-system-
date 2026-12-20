/**
 * Glättung von Messreihen über echte Zeitpunkte (Kamera, Sensoren).
 *
 * Nach dem Vorbild der Signalverarbeitung im Analysewerkzeug
 * (`bewegungsanalyse/bewegung/signale.py`): Fensterbreiten in Sekunden, nie
 * in Bildern — die Kamera im Browser liefert keine feste Bildrate.
 *
 * - `hampel`: Ausreißer → null (Abweichung vom gleitenden Median über
 *   k × 1,4826 × MAD, mit Untergrenze aus dem Rauschen der Reihe).
 * - `fillGaps`: kurze Lücken linear überbrücken.
 * - `localPolynomial`: zweiseitiges Polynom (Savitzky-Golay für ungleiche
 *   Zeitpunkte), ohne Phasenverschiebung.
 * - `stepStream`: dasselbe fortlaufend für die Live-Zählung; das Ergebnis
 *   kommt um eine halbe Fensterbreite verzögert (zweiseitig braucht die
 *   Nachbarn danach).
 *
 * Rein: kein React, keine Uhr, kein Speicher.
 */

export type Series = (number | null)[]

const finite = (v: number | null | undefined): v is number => v != null && Number.isFinite(v)

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/** Ausreißer → null. Fenster ±halfWidthS um jeden Punkt; braucht mindestens 3 Nachbarn. */
export function hampel(t: number[], y: Series, halfWidthS: number, k = 4): Series {
  const good = y.map(finite)
  const vals = y.filter(finite)
  if (vals.length < 5) return [...y]
  const jumps: number[] = []
  for (let i = 1; i < vals.length; i++) jumps.push(Math.abs(vals[i] - vals[i - 1]))
  const floor = 1.4826 * median(jumps)
  return y.map((v, i) => {
    if (!good[i]) return v
    const win: number[] = []
    for (let j = 0; j < y.length; j++) if (good[j] && Math.abs(t[j] - t[i]) <= halfWidthS) win.push(y[j] as number)
    if (win.length < 3) return v
    const med = median(win)
    const mad = 1.4826 * median(win.map((w) => Math.abs(w - med)))
    return Math.abs((v as number) - med) > k * Math.max(mad, floor) ? null : v
  })
}

/** Lineare Interpolation über Lücken, die höchstens maxGapS lang sind. */
export function fillGaps(t: number[], y: Series, maxGapS: number): Series {
  const out = [...y]
  let prev = -1
  for (let i = 0; i < y.length; i++) {
    if (!finite(y[i])) continue
    if (prev >= 0 && i - prev > 1 && t[i] - t[prev] <= maxGapS) {
      const a = y[prev] as number
      const b = y[i] as number
      for (let j = prev + 1; j < i; j++) out[j] = a + ((t[j] - t[prev]) / (t[i] - t[prev])) * (b - a)
    }
    prev = i
  }
  return out
}

/** Kleinste Quadrate eines Polynoms (Ordnung ≤ 2) in dt; gibt den Wert bei dt = 0. */
function polyAtZero(dt: number[], ys: number[], order: number): number | null {
  const n = order + 1
  // Normalgleichungen A·c = b, A[r][c] = Σ dt^(r+c)
  const A = Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => dt.reduce((s, d) => s + d ** (r + c), 0)))
  const b = Array.from({ length: n }, (_, r) => dt.reduce((s, d, i) => s + d ** r * ys[i], 0))
  // Gauß mit Pivot
  for (let col = 0; col < n; col++) {
    let p = col
    for (let r = col + 1; r < n; r++) if (Math.abs(A[r][col]) > Math.abs(A[p][col])) p = r
    if (Math.abs(A[p][col]) < 1e-12) return null
    ;[A[col], A[p]] = [A[p], A[col]]
    ;[b[col], b[p]] = [b[p], b[col]]
    for (let r = 0; r < n; r++) {
      if (r === col) continue
      const f = A[r][col] / A[col][col]
      for (let c = col; c < n; c++) A[r][c] -= f * A[col][c]
      b[r] -= f * b[col]
    }
  }
  return b[0] / A[0][0]
}

/**
 * Savitzky-Golay für ungleichmäßige Zeitpunkte: an jedem Zeitpunkt ein
 * Polynom durch die Nachbarn im Fenster ±halfWidthS, ausgewertet genau dort.
 * Fehlende Werte werden übergangen (und so überbrückt, wenn das Fenster
 * reicht); null, wo weniger als `minPoints` Punkte im Fenster liegen.
 */
export function localPolynomial(t: number[], y: Series, halfWidthS: number, order = 2, minPoints = order + 2): Series {
  return t.map((ti) => {
    const dt: number[] = []
    const ys: number[] = []
    for (let j = 0; j < t.length; j++) {
      const v = y[j]
      if (finite(v) && Math.abs(t[j] - ti) <= halfWidthS) {
        dt.push(t[j] - ti)
        ys.push(v)
      }
    }
    if (dt.length < minPoints) return null
    // Einseitige Fenster (Rand) nur mit Ordnung 1, sonst schwingt die Parabel aus.
    const twoSided = dt.some((d) => d < 0) && dt.some((d) => d > 0)
    return polyAtZero(dt, ys, twoSided ? order : Math.min(order, 1))
  })
}

// --- fortlaufend (live) ----------------------------------------------------------

export interface StreamOptions {
  /** Halbe Fensterbreite in Sekunden (= Verzögerung der Ausgabe). */
  halfWidthS: number
  /** Hampel-Faktor. */
  k: number
  order: number
  /** Ausreißerprüfung (Hampel) vor der Glättung; aus nur für künstliche Reihen ohne Ausreißer. */
  hampel?: boolean
}

export const DEFAULT_STREAM: StreamOptions = { halfWidthS: 0.12, k: 3.5, order: 2 }

export interface StreamState<P> {
  t: number[]
  y: Series
  payload: P[]
  /** Wie viele der gepufferten Punkte schon ausgegeben sind. */
  done: number
}

export const startStream = <P>(): StreamState<P> => ({ t: [], y: [], payload: [], done: 0 })

export interface StreamOut<P> {
  t: number
  value: number | null
  payload: P
}

/**
 * Einen Punkt aufnehmen; zurück kommen alle Punkte, deren Fenster jetzt
 * vollständig ist (geglättet, Ausreißer entfernt, kurze Lücken überbrückt).
 */
export function stepStream<P>(state: StreamState<P>, t: number, value: number | null, payload: P, opt: StreamOptions = DEFAULT_STREAM): { state: StreamState<P>; out: StreamOut<P>[] } {
  const ts = [...state.t, t]
  const ys = [...state.y, finite(value) ? value : null]
  const ps = [...state.payload, payload]
  let done = state.done
  const out: StreamOut<P>[] = []
  while (done < ts.length && ts[done] <= t - opt.halfWidthS) {
    out.push(evalAt(ts, ys, ps, done, opt))
    done++
  }
  return { state: trim({ t: ts, y: ys, payload: ps, done }, t, opt), out }
}

/** Den Rest ausgeben (Satzende): einseitige Fenster am Rand. */
export function flushStream<P>(state: StreamState<P>, opt: StreamOptions = DEFAULT_STREAM): StreamOut<P>[] {
  const out: StreamOut<P>[] = []
  for (let i = state.done; i < state.t.length; i++) out.push(evalAt(state.t, state.y, state.payload, i, opt))
  return out
}

/**
 * Dieselbe Rechnung wie `stepStream` + `flushStream`, aber für eine ganze
 * Reihe auf einmal (künstliche Prüfung, ohne die Puffer Bild für Bild neu
 * anzulegen). Für jeden Punkt dasselbe Fenster [t − 2·h, t + h] wie live.
 */
export function smoothSeries(t: number[], y: Series, opt: StreamOptions = DEFAULT_STREAM): Series {
  const out: Series = new Array(t.length)
  let lo = 0
  let hi = 0
  for (let i = 0; i < t.length; i++) {
    while (t[lo] < t[i] - 2 * opt.halfWidthS) lo++
    if (hi < i + 1) hi = i + 1
    while (hi < t.length && t[hi] <= t[i] + opt.halfWidthS) hi++
    out[i] = evalAt(t, y, t, i, opt, lo, hi).value
  }
  return out
}

function evalAt<P>(ts: number[], ys: Series, ps: P[], i: number, opt: StreamOptions, loIn?: number, hiIn?: number): StreamOut<P> {
  // Hampel braucht ein etwas breiteres Fenster als die Glättung; beides lokal um i.
  const lo = loIn ?? ts.findIndex((x) => x >= ts[i] - 2 * opt.halfWidthS)
  let hi = hiIn ?? ts.length
  if (hiIn == null) while (hi > i + 1 && ts[hi - 1] > ts[i] + opt.halfWidthS) hi--
  const wt = ts.slice(lo, hi)
  const wy = opt.hampel === false ? ys.slice(lo, hi) : hampel(wt, ys.slice(lo, hi), opt.halfWidthS, opt.k)
  const local = i - lo
  const dt: number[] = []
  const yy: number[] = []
  for (let j = 0; j < wt.length; j++) {
    const v = wy[j]
    if (finite(v) && Math.abs(wt[j] - wt[local]) <= opt.halfWidthS) {
      dt.push(wt[j] - wt[local])
      yy.push(v)
    }
  }
  const twoSided = dt.some((d) => d < 0) && dt.some((d) => d > 0)
  // Wenige Punkte im Fenster (Erkennung unter ~17 Bildern/s, z. B. wenig
  // Licht oder ein langsames Gerät): eine Ordnung tiefer statt gar keinem
  // Wert. Sonst gab es bei 15 Bildern/s nur drei Punkte je Fenster, kein
  // einziger Wert kam heraus, und der Zähler blieb still bei 0 (R11.9).
  const order = Math.min(twoSided ? opt.order : Math.min(opt.order, 1), Math.max(0, dt.length - 2))
  const value = dt.length >= 3 ? polyAtZero(dt, yy, order) : null
  return { t: ts[i], value, payload: ps[i] }
}

function trim<P>(s: StreamState<P>, now: number, opt: StreamOptions): StreamState<P> {
  // Behalten: alles, was ein noch offenes Fenster braucht (3 halbe Breiten zurück).
  let cut = 0
  while (cut < s.done && s.t[cut] < now - 4 * opt.halfWidthS) cut++
  if (cut === 0) return s
  return { t: s.t.slice(cut), y: s.y.slice(cut), payload: s.payload.slice(cut), done: s.done - cut }
}
