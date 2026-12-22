/**
 * Biomechanik (R12.6): Messwerte aus einer Bildfolge mit Unsicherheit.
 *
 * UNSICHERHEIT `u` (± in der Einheit des Merkmals, etwa 95 %) setzt sich aus
 * unabhängigen Teilen zusammen, quadratisch addiert:
 * - Rauschen: Streuung des Signals von Bild zu Bild, robust aus zweiten
 *   Differenzen geschätzt (σ = 1,4826 · MAD / √6), nach der Glättung
 *   (Savitzky-Golay, 5 Bilder, quadratisch: hält Spitzen ohne Verzerrung,
 *   Rauschfaktor 0,70). u_Rauschen = 2,5 · σ_geglättet (1,96 plus Zuschlag
 *   für die Auswahl des Extremwerts aus mehreren verrauschten Bildern).
 * - Bildrate: Der wahre Extremwert kann zwischen zwei Bildern liegen; die
 *   Abweichung ist höchstens |zweite Differenz| / 8 (Parabel durch drei Bilder),
 *   an einer scharfen Umkehr |zweite Differenz der Rohwerte| / 4.
 * - Ansicht: Liegt die Bewegungsebene schräg zur Bildebene (Gierwinkel ψ),
 *   sind waagerechte Bildstrecken um cos ψ verkürzt. Der Wert wird zusätzlich
 *   mit um 1/cos ψ gestreckten waagerechten Anteilen gerechnet; der Unterschied
 *   geht als Ansichtsfehler ein. ψ kommt aus dem Verhältnis Schulterbreite/Rumpf
 *   (s. `yawFromSide`, `yawFromFront`).
 * - Zeiten: Bildabstand (s. `timeU`).
 *
 * NICHT enthalten: systematische Abweichungen der Posenerkennung selbst
 * (Gelenkmitten, Ota 2020, Washabaugh 2022, Needham 2021). Sie sind bei
 * gleicher Aufstellung in allen Wiederholungen ähnlich und heben sich beim
 * Vergleich im Satz weitgehend auf; Absolutwerte sind darum nicht mit
 * Laborwerten vergleichbar (Katalog: `errors`).
 *
 * Rein: kein React, kein DOM.
 */
import { mad, median, quantile } from '@/domain/skeleton'
import type { BiomechSample } from './frame'

/** Mindestzahl Bilder mit Wert in einer Wiederholung. */
export const MIN_FRAMES = 6
/** Mindestanteil der Bilder einer Wiederholung mit Wert. */
export const MIN_COVERAGE = 0.6
/** Faktor auf die geglättete Rauschstreuung (s. Kopf). */
export const NOISE_K = 2.5
/** Savitzky-Golay, 5 Punkte, quadratisch. */
const SG5 = [-3, 12, 17, 12, -3].map((c) => c / 35)
const SG5_NOISE = Math.sqrt(SG5.reduce((s, c) => s + c * c, 0))
export const COMPETE_Z = 1.96 * Math.SQRT2
/**
 * Integrierte Autokorrelationszeit der SG5-Glättung bei weißem Rauschen:
 * τ = 1 + 2 Σ ρ(L), ρ(L) = Σ c_i c_{i+L} / Σ c_i² → ρ = 0,565; 0,071; −0,121; 0,015 → τ ≈ 2,06.
 */
const SG5_TAU = 1 + 2 * [1, 2, 3, 4].reduce((acc, L) => acc + SG5.slice(0, 5 - L).reduce((x, c, i) => x + c * SG5[i + L], 0) / SG5.reduce((x, c) => x + c * c, 0), 0)

/** Standardnormal-Quantil (Acklam), für p in (0, 1). */
function probit(p: number): number {
  const q0 = Math.min(1 - 1e-12, Math.max(1e-12, p))
  const a = [-39.6968302866538, 220.946098424521, -275.928510446969, 138.357751867269, -30.6647980661472, 2.50662827745924]
  const b = [-54.4760987982241, 161.585836858041, -155.698979859887, 66.8013118877197, -13.2806815528857]
  const c = [-0.00778489400243029, -0.322396458041136, -2.40075827716184, -2.54973253934373, 4.37466414146497, 2.93816398269878]
  const d = [0.00778469570904146, 0.32246712907004, 2.445134137143, 3.75440866190742]
  const tail = (q: number) => (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  if (q0 < 0.02425) return tail(Math.sqrt(-2 * Math.log(q0)))
  if (q0 > 1 - 0.02425) return -tail(Math.sqrt(-2 * Math.log(1 - q0)))
  const q = q0 - 0.5
  const r = q * q
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
}

/** 95-%-Quantile des Maximums von m unabhängigen Standardnormalwerten: Φ⁻¹(0,95^(1/m)). */
export const maxQuantile95 = (m: number): number => probit(0.95 ** (1 / Math.max(1, m)))

/**
 * Annahmen für die Abschätzung des Gierwinkels ohne Kalibrierung (keine
 * Referenzwerte, keine Körpernorm): Verhältnis Schulterbreite/Rumpflänge in
 * reiner Frontansicht. Für die Seitenansicht wird ein KLEINES Verhältnis
 * angenommen (ψ eher überschätzt, u eher zu groß), für die Frontansicht ein
 * GROSSES: 1,06, eigene Setzung — oberes Ende der Spanne der eigenen
 * künstlichen Körper (0,73–1,06). Ohne Frontkalibrierung wird die Drehung
 * eher überschätzt, u eher zu groß. Echte Aufnahmen können außerhalb der
 * Spanne liegen. Mit Kalibrierung in der Frontansicht ersetzt der eigene Wert
 * beide. Der Seitenvergleich am Ellbogen ist bei Klimmzug und Latzug
 * gesperrt (`release.ts`): liegen die Arme nicht in der Bildebene, deckt u
 * die Drehung nicht ab, auch nicht mit Frontkalibrierung.
 */
export const FRONT_RATIO_LOW = 0.6
export const FRONT_RATIO_HIGH = 1.06
/**
 * Annahme: größte Vor-/Rückverlagerung der Hüfte in einer Wiederholung
 * (Rumpflängen), die in der Frontansicht bei Gierwinkel ψ als Seitenweg
 * erscheinen kann (sin ψ · Weg). Konservativ, ungeprüft.
 */
export const SAGITTAL_TRAVEL = 0.3

export interface Series {
  t: number[]
  y: (number | null)[]
}

export function seriesOf(frames: readonly BiomechSample[], f: (s: BiomechSample) => number | null): Series {
  return { t: frames.map((s) => s.t), y: frames.map((s) => f(s)) }
}

export const coverage = (s: Series): number => (s.y.length ? s.y.filter((v) => v != null).length / s.y.length : 0)

/** Bildabstand: Median der Abstände; null unter zwei Bildern. */
export function frameInterval(t: readonly number[]): number | null {
  const d: number[] = []
  for (let i = 1; i < t.length; i++) if (t[i] > t[i - 1]) d.push(t[i] - t[i - 1])
  return d.length ? median(d) : null
}

interface Valid {
  t: number[]
  y: number[]
}

function valid(s: Series): Valid {
  const t: number[] = []
  const y: number[] = []
  s.y.forEach((v, i) => {
    if (v != null && Number.isFinite(v)) {
      t.push(s.t[i])
      y.push(v)
    }
  })
  return { t, y }
}

/** Rauschstreuung je Bild (robust, zweite Differenzen); null unter fünf Differenzen. */
export function noiseSd(s: Series): number | null {
  const { y } = valid(s)
  const d2: number[] = []
  for (let i = 1; i + 1 < y.length; i++) d2.push(y[i - 1] - 2 * y[i] + y[i + 1])
  if (d2.length < 5) return null
  return (1.4826 * mad(d2)) / Math.sqrt(6)
}

/** Geglättete Werte (SG5; am Rand Mittel der vorhandenen Nachbarn). */
export function smoothValues(y: readonly number[]): number[] {
  return y.map((_, i) => {
    if (i >= 2 && i + 2 < y.length) return SG5.reduce((s, c, k) => s + c * y[i - 2 + k], 0)
    const w = y.slice(Math.max(0, i - 1), Math.min(y.length, i + 2))
    return w.reduce((s, v) => s + v, 0) / w.length
  })
}

export interface Extreme {
  value: number
  /** Index in der Bildfolge (Series), nicht in den gültigen Werten. */
  index: number
  t: number
  uNoise: number
  uRate: number
  sigma: number
}

export type Shortfall = 'fewFrames' | 'occluded'

/** Prüft Bildzahl und Abdeckung; gibt den Grund zurück oder null. */
export function shortfall(s: Series): Shortfall | null {
  const n = s.y.filter((v) => v != null).length
  if (n < MIN_FRAMES) return s.y.length < MIN_FRAMES ? 'fewFrames' : 'occluded'
  if (coverage(s) < MIN_COVERAGE) return 'occluded'
  return null
}

/** Rauschfaktor des geglätteten Werts an Stelle i (SG5 innen, am Rand Mittel der vorhandenen Nachbarn). */
function smoothNoiseFactor(i: number, n: number): number {
  if (i >= 2 && i + 2 < n) return SG5_NOISE
  return 1 / Math.sqrt(Math.min(n, i + 2) - Math.max(0, i - 1))
}

/**
 * Extremwert (geglättet) mit Rausch- und Bildratenanteil der Unsicherheit.
 *
 * Flache Extreme (R12.19i): Liegt das Extrem in einem flachen Abschnitt (Arm
 * gestreckt, Rumpf ruhig), konkurrieren viele Bilder darum, und das Maximum
 * ihres Rauschens wächst mit ihrer Zahl — das 95-%-Quantil des Maximums von m
 * unabhängigen Werten ist Φ⁻¹(0,95^(1/m)) · σ und übersteigt ab m ≈ 8 den
 * festen Faktor `NOISE_K` (2,5) in u. Gezählt werden die Bilder, deren
 * geglätteter Wert vom Extrem nicht unterscheidbar ist (Abstand ≤ 1,96 · √2 · σ
 * des geglätteten Werts); unabhängig sind davon m / τ, τ = integrierte
 * Autokorrelationszeit der Glättung (`SG5_TAU`, 2,06). Übersteigt das Quantil
 * `NOISE_K`, gilt statt des Rohmaximums das Mittel dieser Bilder (keine
 * Auswahlverzerrung); u bleibt unverändert, also keine Erweiterung. An einer
 * Spitze konkurrieren nur wenige Bilder: dort bleibt es beim Extrem selbst.
 */
export function extremeOf(s: Series, kind: 'max' | 'min' | 'absMax'): Extreme | null {
  if (shortfall(s)) return null
  const sigma = noiseSd(s)
  if (sigma == null) return null
  const idx: number[] = []
  s.y.forEach((v, i) => {
    if (v != null && Number.isFinite(v)) idx.push(i)
  })
  const ys = idx.map((i) => s.y[i] as number)
  const sm = smoothValues(ys)
  let k = 0
  for (let i = 1; i < sm.length; i++) {
    const better = kind === 'max' ? sm[i] > sm[k] : kind === 'min' ? sm[i] < sm[k] : Math.abs(sm[i]) > Math.abs(sm[k])
    if (better) k = i
  }
  // Bildrate: geglättet höchstens |d2|/8 (Parabel); an einer scharfen Umkehr
  // (Knick, z. B. Sprung) glättet SG5 die Spitze ab — dafür die zweite
  // Differenz der Rohwerte, |d2_roh|/4 (Knick zwischen zwei Bildern).
  const d2 = k >= 1 && k + 1 < sm.length ? sm[k - 1] - 2 * sm[k] + sm[k + 1] : 0
  const d2raw = k >= 1 && k + 1 < ys.length ? ys[k - 1] - 2 * ys[k] + ys[k + 1] : 0
  const inner = k >= 2 && k + 2 < ys.length
  // Rauschen des geglätteten Werts: innen SG5, am Rand das Mittel der tatsächlich
  // vorhandenen Nachbarn (am ersten und letzten Bild zwei Werte: σ/√2, nicht σ/√3).
  const sigmaS = sigma * smoothNoiseFactor(k, ys.length)
  // Am Rand der Wiederholung mittelt die Glättung mit dem Nachbarn: liegt das
  // Extrem dort (Bewegung beginnt im Extrem, z. B. Kreuzheben unten), ist der
  // geglättete Wert um bis zu einen Bildschritt verschoben.
  const edge = inner ? 0 : Math.abs(sm[k] - ys[k]) + (k + 1 < ys.length ? Math.abs(ys[k + 1] - ys[k]) / 2 : 0) + (k >= 1 ? Math.abs(ys[k] - ys[k - 1]) / 2 : 0)
  // Konkurrenz um das Extrem (R12.19i): Bilder, deren geglätteter Wert vom Extrem
  // nicht unterscheidbar ist (Abstand ≤ 1,96 · √2 · σ des geglätteten Werts).
  const mag = (v: number) => (kind === 'max' ? v : kind === 'min' ? -v : Math.abs(v))
  let m = 0
  let sum = 0
  for (let i = 0; i < sm.length; i++)
    if (mag(sm[k]) - mag(sm[i]) <= COMPETE_Z * sigma * smoothNoiseFactor(i, ys.length)) {
      m++
      sum += kind === 'absMax' ? Math.sign(sm[k]) * Math.abs(sm[i]) : sm[i]
    }
  const mEff = Math.max(1, m / SG5_TAU)
  const zMax = maxQuantile95(mEff)
  const flat = zMax > NOISE_K
  const value = flat ? sum / m : sm[k]
  return { value, index: idx[k], t: s.t[idx[k]], uNoise: NOISE_K * sigmaS, uRate: Math.max(Math.abs(d2) / 8, Math.abs(d2raw) / 4, edge), sigma }
}

/** Geglätteter Wert zum Zeitpunkt t (nächstes gültiges Bild) mit Rauschanteil. */
export function valueAt(s: Series, t: number): { value: number; index: number; uNoise: number; sigma: number } | null {
  if (shortfall(s)) return null
  const sigma = noiseSd(s)
  if (sigma == null) return null
  const idx: number[] = []
  s.y.forEach((v, i) => {
    if (v != null && Number.isFinite(v)) idx.push(i)
  })
  const ys = idx.map((i) => s.y[i] as number)
  const sm = smoothValues(ys)
  let k = 0
  for (let i = 1; i < idx.length; i++) if (Math.abs(s.t[idx[i]] - t) < Math.abs(s.t[idx[k]] - t)) k = i
  const inner = k >= 2 && k + 2 < ys.length
  return { value: sm[k], index: idx[k], uNoise: NOISE_K * sigma * (inner ? SG5_NOISE : 1), sigma }
}

/** Geglättete Folge (gleiche Länge, null wo kein Wert). */
export function smoothSeries(s: Series): Series {
  const { y } = valid(s)
  const sm = smoothValues(y)
  let k = 0
  return { t: s.t, y: s.y.map((v) => (v != null && Number.isFinite(v) ? sm[k++] : null)) }
}

/** Unsicherheiten quadratisch addieren. */
export const combine = (...u: number[]): number => Math.sqrt(u.reduce((s, x) => s + x * x, 0))

/** Unsicherheit einer Zeitdauer aus zwei Zeitpunkten der Bildfolge (je ± ein Bildabstand). */
export const timeU = (dt: number): number => 2 * dt

/** Gierwinkel gegen die reine Seitenansicht (Grad) aus Schulterbreite/Rumpf. */
export function yawFromSide(ratio: number | null, frontRatio: number | null): number {
  if (ratio == null) return 90
  const w = frontRatio != null && frontRatio > 0.2 ? frontRatio : FRONT_RATIO_LOW
  return (Math.asin(Math.min(1, Math.max(0, ratio) / w)) * 180) / Math.PI
}

/** Abweichung von der reinen Frontansicht (Grad) aus Schulterbreite/Rumpf. */
export function yawFromFront(ratio: number | null, frontRatio: number | null): number {
  if (ratio == null) return 90
  const w = frontRatio != null && frontRatio > 0.2 ? frontRatio : FRONT_RATIO_HIGH
  return (Math.acos(Math.min(1, Math.max(0, ratio) / w)) * 180) / Math.PI
}

/** Streckfaktor 1/cos ψ für waagerechte Bildanteile; Infinity ab 89°. */
export const stretchOf = (yawDeg: number): number => (yawDeg >= 89 ? Infinity : 1 / Math.cos((yawDeg * Math.PI) / 180))

export const q90 = (xs: readonly number[]): number => quantile(xs, 0.9)
