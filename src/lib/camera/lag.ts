/**
 * Glättungsprobe (R12.5, Frage aus R12.12): Verschiebt die Verfolgung im
 * Videomodus der Erkennung Absprung und Landung — auch bei Zeitlupe?
 *
 * PRINZIP: Ein Standbild mit einer Person wird Bild für Bild starr nach oben
 * verschoben, nach einer Wurfparabel (Stand → Flug → Stand). Jedes Bild geht
 * an zwei Erkennungen: Videomodus (Verfolgung über die Bilder, wie Zähler,
 * Lauf- und Sprunganalyse) und Einzelbildmodus (jedes Bild für sich). Die
 * Wahrheit ist bekannt, weil wir sie selbst erzeugen.
 *
 * AUSWERTUNG: Getrennt um Absprung und Landung wird die Zeitverschiebung δ
 * gesucht, mit der die erkannte Auslenkung am besten zur Wahrheit passt
 * (y ≈ c − a·Wahrheit(t − δ), kleinste Quadrate, ein Ausreißer-Durchgang).
 * Die Verstärkung a ist frei: Die Erkennung gibt eine starre Verschiebung
 * nicht 1:1 wieder (gemessen bis +30 % an den Füßen), und ein solcher
 * Maßstabsfehler darf nicht als Verzögerung erscheinen. δ > 0 heißt: Die
 * Erkennung folgt später. Der Einzelbildmodus hat kein Gedächtnis; sein δ
 * zeigt die Unsicherheit des Verfahrens.
 *
 * ZEITLUPE: Die Erkennung bekommt — wie in der Sprunganalyse — die
 * Dateizeit. Bei Faktor k (Dateizeit = k × Echtzeit) sieht sie die Bewegung
 * k-mal langsamer. Ausgewiesen wird die Verzögerung in Echtzeit-ms.
 *
 * GRENZEN (auch in docs/r12/kamera-architektur.md):
 * - Starre Verschiebung, kein echter Sprung: Gelenkwinkel ändern sich nicht,
 *   der Hintergrund wandert mit. Geprüft wird das Zeitverhalten der
 *   Erkennung, nicht die Genauigkeit der Fußpunkte.
 * - Die Sprunganalyse erkennt Kontakte mit eigenem Verfahren. Die Zahlen
 *   zeigen die Größenordnung der Verzögerung, nicht den Fehler dieses
 *   Verfahrens.
 * - Sprunghöhe, Flugzeit und Körpergröße des Prüfsignals sind gesetzte
 *   Prüfparameter (keine Norm, keine Referenz): Sie bestimmen nur die Größe
 *   der Auslenkung.
 *
 * Rein: ohne Kamera, DOM und Netz prüfbar (tests/cameraMode.spec.ts).
 */

/** Normfallbeschleunigung, m/s² (Physik). */
export const GRAVITY = 9.80665

export interface ProbePath {
  /** Stand vor dem Absprung, s Echtzeit. */
  beforeS: number
  /** Flugzeit, s. */
  flightS: number
  /** Stand nach der Landung, s. */
  afterS: number
}

/** Prüfsignal: 0,5 s Flug (≈ 31 cm Steighöhe) — gesetzter Prüfparameter. */
export const PROBE_PATH: ProbePath = { beforeS: 0.8, flightS: 0.5, afterS: 0.6 }

/** Höhe über dem Stand (m) zur Echtzeit t (s): Wurfparabel mit v0 = g·T/2. */
export function jumpHeightM(t: number, path: ProbePath = PROBE_PATH): number {
  const tau = t - path.beforeS
  if (!(tau > 0) || tau >= path.flightS) return 0
  const v0 = (GRAVITY * path.flightS) / 2
  return v0 * tau - (GRAVITY * tau * tau) / 2
}

export interface ProbeScenario {
  id: string
  /** Aufnahmerate in Bildern je Sekunde Echtzeit. */
  fps: number
  /** Zeitlupenfaktor: Dateizeit = Faktor × Echtzeit (1 = Echtzeit). */
  slowFactor: number
}

/** Übliche Aufnahmeraten am Telefon; Zeitlupe als Datei mit 30 B/s Dateizeit. */
export const PROBE_SCENARIOS: readonly ProbeScenario[] = [
  { id: 'rt30', fps: 30, slowFactor: 1 },
  { id: 'rt60', fps: 60, slowFactor: 1 },
  { id: 'rt240', fps: 240, slowFactor: 1 },
  { id: 'slow4', fps: 120, slowFactor: 4 },
  { id: 'slow8', fps: 240, slowFactor: 8 },
]

/** Bildzeiten des Prüfsignals: Echtzeit (s), Dateizeit (ms, an die Erkennung) und Höhe (m). */
export function probeFrames(s: ProbeScenario, path: ProbePath = PROBE_PATH): { real: number[]; fileMs: number[]; heightM: number[] } {
  const n = Math.round((path.beforeS + path.flightS + path.afterS) * s.fps) + 1
  const real: number[] = []
  const fileMs: number[] = []
  const heightM: number[] = []
  for (let i = 0; i < n; i++) {
    const t = i / s.fps
    real.push(t)
    fileMs.push(t * s.slowFactor * 1000)
    heightM.push(jumpHeightM(t, path))
  }
  return { real, fileMs, heightM }
}

const median = (v: readonly number[]): number | null => {
  if (!v.length) return null
  const s = [...v].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export interface ShiftFit {
  /** Zeitverschiebung, ms Echtzeit (> 0: die Erkennung folgt später). */
  shiftMs: number
  /** Verstärkung: erkannte / wahre Auslenkung. */
  gain: number
  /** Rest nach der Anpassung (Wurzel des mittleren Quadrats), Anteil der Höchstauslenkung. */
  residual: number
  /** Bilder in der Anpassung (nach dem Ausreißer-Durchgang). */
  points: number
}

export interface ModeLag {
  takeoff: ShiftFit | null
  landing: ShiftFit | null
  /**
   * Spannweite im Stand vor dem Absprung — gleiche Bilder! — ohne das erste Viertel (Einschwingen der
   * Verfolgung), Anteil der Höchstauslenkung. Im Einzelbildmodus 0.
   */
  restSpread: number | null
  /** Anteil der Bilder mit Person. */
  found: number
}

export interface SignalLag {
  /** Wahre Höchstauslenkung in Bildhöhen. */
  peak: number
  video: ModeLag
  image: ModeLag
}

export interface LagSeries {
  /** Echtzeit je Bild, s. */
  real: readonly number[]
  /** Bildhöhen je Meter (Umrechnung der wahren Höhe ins Bild). */
  scale: number
  /** Erkannte Bild-y (nach unten wachsend), Videomodus; null ohne Person. */
  video: readonly (number | null)[]
  /** Dasselbe im Einzelbildmodus. */
  image: readonly (number | null)[]
}

/** Suchbereich der Verschiebung (s) und Schritt; Fenster um Absprung und Landung (s). */
export const SHIFT_SEARCH = { from: -0.1, to: 0.2, step: 0.0005, before: 0.15, after: 0.2 } as const
/**
 * Kleinste Verstärkung, bei der eine Verschiebung als gemessen gilt. In der Glättungsprobe
 * (`tests/poseLag.spec.ts`, 60 Anpassungen) liegt sie zwischen 0,93 und 1,14. Liegt die wahre
 * Verschiebung ausserhalb des Suchbereichs, passt die Anpassung nur Rauschen an: höchstens 0,11 bei
 * 0,2 % und 0,28 bei 0,5 % der Bildhöhe (nachgerechnet, je 80 Fälle). 0,5 liegt dazwischen.
 */
export const MIN_GAIN = 0.5

type Pt = { t: number; y: number }

/** Kleinste Quadrate y = c − a·x; gibt a, c und die Summe der Restquadrate. */
function linFit(x: readonly number[], y: readonly number[]): { a: number; c: number; rss: number } | null {
  const n = x.length
  if (n < 3) return null
  let sx = 0
  let sy = 0
  for (let i = 0; i < n; i++) {
    sx += x[i]
    sy += y[i]
  }
  const mx = sx / n
  const my = sy / n
  let sxx = 0
  let sxy = 0
  for (let i = 0; i < n; i++) {
    sxx += (x[i] - mx) ** 2
    sxy += (x[i] - mx) * (y[i] - my)
  }
  if (!(sxx > 0)) return null
  const slope = sxy / sxx
  const c = my - slope * mx
  let rss = 0
  for (let i = 0; i < n; i++) rss += (y[i] - (c + slope * x[i])) ** 2
  return { a: -slope, c, rss }
}

function bestShift(pts: readonly Pt[], truth: (t: number) => number): { d: number; a: number; c: number; rss: number } | null {
  let best: { d: number; a: number; c: number; rss: number } | null = null
  const y = pts.map((p) => p.y)
  for (let d = SHIFT_SEARCH.from; d <= SHIFT_SEARCH.to + 1e-9; d += SHIFT_SEARCH.step) {
    const f = linFit(
      pts.map((p) => truth(p.t - d)),
      y,
    )
    if (f && f.a > 0 && (!best || f.rss < best.rss)) best = { d, ...f }
  }
  return best
}

/**
 * Verschiebung, Verstärkung und Rest in einem Zeitfenster; ein Durchgang ohne grobe Ausreißer.
 * `null` auch dann, wenn das beste δ am Rand des Suchbereichs liegt oder der Ausschlag
 * fehlt oder viel zu klein ist (`MIN_GAIN`): Dann ist die wahre Verschiebung unbekannt, nicht gleich dem Rand.
 */
export function fitShift(real: readonly number[], y: readonly (number | null)[], truth: (t: number) => number, from: number, to: number, peak: number): ShiftFit | null {
  let pts: Pt[] = []
  real.forEach((t, i) => {
    const v = y[i]
    if (v != null && t >= from && t <= to) pts.push({ t, y: v })
  })
  let fit = bestShift(pts, truth)
  if (!fit) return null
  const res = pts.map((p) => p.y - (fit!.c - fit!.a * truth(p.t - fit!.d)))
  const mad = median(res.map((r) => Math.abs(r))) ?? 0
  const keep = pts.filter((_, i) => Math.abs(res[i]) <= Math.max(4 * 1.4826 * mad, peak * 0.01))
  if (keep.length < pts.length && keep.length >= 3) {
    pts = keep
    fit = bestShift(pts, truth) ?? fit
  }
  const margin = SHIFT_SEARCH.step / 2
  if (fit.d < SHIFT_SEARCH.from + margin || fit.d > SHIFT_SEARCH.to - margin || fit.a < MIN_GAIN) return null
  return {
    shiftMs: Math.round(fit.d * 10000) / 10,
    gain: Math.round(fit.a * 1000) / 1000,
    residual: Math.round((Math.sqrt(fit.rss / pts.length) / peak) * 1000) / 1000,
    points: pts.length,
  }
}

function modeLag(s: LagSeries, y: readonly (number | null)[], path: ProbePath, peak: number): ModeLag {
  const found = y.length ? Math.round((y.filter((v) => v != null).length / y.length) * 1000) / 1000 : 0
  const truth = (t: number) => s.scale * jumpHeightM(t, path)
  const rest = y.flatMap((v, i) => (v != null && s.real[i] >= path.beforeS / 4 && s.real[i] < path.beforeS ? [v] : []))
  const mid = path.beforeS + path.flightS / 2
  const end = path.beforeS + path.flightS
  return {
    takeoff: fitShift(s.real, y, truth, path.beforeS - SHIFT_SEARCH.before, mid, peak),
    landing: fitShift(s.real, y, truth, mid, end + SHIFT_SEARCH.after, peak),
    restSpread: rest.length && peak > 0 ? Math.round(((Math.max(...rest) - Math.min(...rest)) / peak) * 1000) / 1000 : null,
    found,
  }
}

/** Verzögerung von Video- und Einzelbildmodus gegenüber der Wahrheit für ein Signal (z. B. Hüft-y). */
export function analyzeLag(s: LagSeries, path: ProbePath = PROBE_PATH): SignalLag {
  const peak = s.scale * jumpHeightM(path.beforeS + path.flightS / 2, path)
  return { peak: Math.round(peak * 10000) / 10000, video: modeLag(s, s.video, path, peak), image: modeLag(s, s.image, path, peak) }
}
