/**
 * Laufanalyse aus einem Video: Messkette von Körperpunkten zu Werten je
 * Bodenkontakt (docs/laufanalyse-app.md).
 *
 * HERKUNFT: übertragen aus `bewegungsanalyse/bewegung/lauf.py` (Prüfstand,
 * Python). Dort rechnet dieselbe Kette auf RTMPose/Halpe26; hier auf den
 * 33 Punkten von MediaPipe Pose (Apache 2.0). Unterschiede:
 *   - kein Hals: Rumpf und Richtung aus der Schultermitte
 *   - keine Kleinzehe: Fußlinie Ferse (29/30) → Fußspitze (31/32)
 *   - keine Hüftmitte: Mitte der beiden Hüftpunkte
 *   - die Höhe über dem Boden wird senkrecht zur Wanderrichtung des stehenden
 *     Fußes bzw. zur Bodenlinie gemessen, wie dort; die Bodenlinie nur aus der
 *     Fußlinie im flachen Stand (die Stativ-Variante ist nicht übertragen)
 *   - nur die Werte, die die App zeigt: Schrittfrequenz, Bodenkontakt,
 *     Kontaktzeit, Fußaufsatzwinkel
 *
 * Grundsätze (wie lauf.py, «WICHTIG 0–6»):
 *   - Richtung aus Nase vor Schultermitte (Ersatz: Fußspitze vor Ferse), nie aus dem Hüftweg
 *   - Fußpunkte links/rechts über Bahn UND Anatomie reparieren; nur Fußpunkte tauschen
 *   - grobe Aufsätze beckenrelativ nach Zeni et al. 2008
 *   - feiner Aufsatz als Knickpunkt «Anflug-Gerade → Höhe 0» zwischen den Bildern
 *   - Fußaufsatzwinkel nach Altman & Davis 2012 (Aufsatz gegen flachen Stand)
 *   - alle Fenster als Anteil der Schrittzeit, alle Zeiten aus den echten Bildzeitpunkten
 *
 * Rein: kein React, kein Netz, kein Speicher. Keine Wertung «gut/schlecht»;
 * ein Vergleich zwischen zwei Messungen ginge nur über `domain/change.ts`.
 */
import { studentT975 } from '@/domain/studentT'
import {
  fillGaps,
  hampel,
  localMaxima,
  localPolynomial,
  lstsqNoIntercept,
  mainFrequency,
  mean,
  median,
  medianStep,
  mode,
  parabolaVertex,
  percentile,
  polyfit,
  searchsorted,
  std,
  valueAt,
} from './gaitSignals'
import type { StoredMotionEntry } from '@/lib/store/localStore'

/** Ein Körperpunkt in Bildpixeln (x nach rechts, y nach unten), Sichtbarkeit 0..1. */
export interface GaitPoint {
  x: number
  y: number
  v: number
}

export type Side = 'L' | 'R'
const SIDES: Side[] = ['L', 'R']

/** Indizes von MediaPipe Pose (33 Punkte); links = aus Sicht der Person. */
export const MP = {
  nose: 0,
  shoulder: { L: 11, R: 12 },
  hip: { L: 23, R: 24 },
  knee: { L: 25, R: 26 },
  ankle: { L: 27, R: 28 },
  heel: { L: 29, R: 30 },
  toe: { L: 31, R: 32 },
} as const
export const MP_POINTS = 33

/** Getauscht werden bei einer Fußverwechslung nur diese (Knöchel, Ferse, Fußspitze). */
const FOOT = { L: [MP.ankle.L, MP.heel.L, MP.toe.L], R: [MP.ankle.R, MP.heel.R, MP.toe.R] }
const LEG = { L: [MP.hip.L, MP.knee.L, MP.ankle.L, MP.heel.L, MP.toe.L], R: [MP.hip.R, MP.knee.R, MP.ankle.R, MP.heel.R, MP.toe.R] }
const USED = [MP.nose, 11, 12, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32]

export interface GaitOptions {
  /** darunter gilt ein Punkt als fehlend */
  minVisibility: number
  /** Kontakte darunter werden nicht gewertet */
  scoreVisibility: number
  hampelShare: number
  gapShare: number
  flatFrom: number
  flatTo: number
  flatWidth: number
  approachShare: number
  repairFeet: boolean
}

export const GAIT_DEFAULTS: GaitOptions = {
  minVisibility: 0.3,
  scoreVisibility: 0.75,
  hampelShare: 0.25,
  gapShare: 0.25,
  flatFrom: 0.15,
  flatTo: 0.55,
  flatWidth: 0.2,
  approachShare: 0.15,
  repairFeet: true,
}

export interface GaitStep {
  side: Side
  tCoarse: number
  tContact: number
  tToeOff: number
  contactPoint: 'heel' | 'toe' | 'both'
  /** Fußaufsatzwinkel (Altman & Davis), Grad; positiv = Ferse zuerst */
  strikeAngle: number
  contactTime: number
  visibility: number
  near: boolean
  scored: boolean
  /**
   * Richtung des Bodens im Bild dieses Schritts (Grad, im normierten Bild:
   * Laufrichtung nach rechts, y nach oben): die Fußlinie im flachen Stand,
   * über die Nachbarschritte geglättet. Bezug für Winkel gegen die Senkrechte
   * (R12.10); NaN, wenn kein flacher Stand gefunden wurde.
   */
  groundAngle: number
}

export interface GaitAnalysis {
  ok: true
  direction: 1 | -1
  directionSource: 'nose' | 'toe' | 'unknown'
  frameRate: number
  /** Gelesene Bilder je Sekunde, Lücken eingerechnet ((N−1)/Dauer, R11.9 O2). */
  effectiveFrameRate: number
  duration: number
  stepTime: number
  legLengthPx: number
  noiseFootPx: number
  nearSide: Side
  cadence: { value: number; contacts: number }
  steps: GaitStep[]
  swappedFrames: number
  /** Hüftabstand / Rumpflänge im Bild: über 0,25 ist die Kamera schräg (lauf.py) */
  obliqueRatio: number
  /** Anteil der Bilder, in denen ein Beinpunkt unsicher ist */
  uncertainLegShare: number
}

export type GaitFailure = { ok: false; reason: 'too_few_frames' | 'no_motion' | 'too_few_contacts' }

// ---------------------------------------------------------------------------
// Punktfolgen
// ---------------------------------------------------------------------------

/** Je Punkt eine Zeitreihe; nur die Punkte, die die Kette braucht. */
interface Tracks {
  x: Float64Array[]
  y: Float64Array[]
}

function emptyTracks(n: number): Tracks {
  return {
    x: Array.from({ length: MP_POINTS }, () => new Float64Array(n).fill(NaN)),
    y: Array.from({ length: MP_POINTS }, () => new Float64Array(n).fill(NaN)),
  }
}

function copyTracks(q: Tracks): Tracks {
  return { x: q.x.map((a) => Float64Array.from(a)), y: q.y.map((a) => Float64Array.from(a)) }
}

const ok2 = (x: number, y: number) => Number.isFinite(x) && Number.isFinite(y)
const deg = (r: number) => (r * 180) / Math.PI
const rad = (d: number) => (d * Math.PI) / 180
const dirOf = (angle: number): [number, number] => [Math.cos(rad(angle)), Math.sin(rad(angle))]
const normalOf = (g: [number, number]): [number, number] => [-g[1], g[0]]
const dot = (q: Tracks, j: number, i: number, n: [number, number]) => q.x[j][i] * n[0] + q.y[j][i] * n[1]
const dist = (q: Tracks, a: number, b: number, i: number) => Math.hypot(q.x[a][i] - q.x[b][i], q.y[a][i] - q.y[b][i])
const pelvisX = (q: Tracks, i: number) => 0.5 * (q.x[MP.hip.L][i] + q.x[MP.hip.R][i])
const range = (a: number, b: number) => Array.from({ length: Math.max(0, b - a) }, (_, k) => a + k)

/** Ableitung über ungleichmäßige Zeitpunkte (wie NumPy `gradient`: innen zweiter Ordnung, am Rand einseitig). */
function gradient(t: Float64Array, y: Float64Array): Float64Array {
  const n = y.length
  const out = new Float64Array(n).fill(NaN)
  if (n < 2) return out
  out[0] = (y[1] - y[0]) / (t[1] - t[0])
  out[n - 1] = (y[n - 1] - y[n - 2]) / (t[n - 1] - t[n - 2])
  for (let i = 1; i < n - 1; i++) {
    const hd = t[i] - t[i - 1]
    const hs = t[i + 1] - t[i]
    out[i] = (hs * hs * y[i + 1] + (hd * hd - hs * hs) * y[i] - hd * hd * y[i - 1]) / (hs * hd * (hd + hs))
  }
  return out
}

/** Winkel der Fußlinie Ferse → Fußspitze gegen die Bildwaagerechte (normiert: vorn/oben), Grad. */
function footAngles(q: Tracks, s: Side): Float64Array {
  const n = q.x[0].length
  const out = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const dx = q.x[MP.toe[s]][i] - q.x[MP.heel[s]][i]
    const dy = q.y[MP.toe[s]][i] - q.y[MP.heel[s]][i]
    out[i] = ok2(dx, dy) ? deg(Math.atan2(dy, dx)) : NaN
  }
  return out
}

/** Oberschenkel (Hüfte → Knie) gegen die Senkrechte, Grad. */
function thighAngle(q: Tracks, s: Side): Float64Array {
  const n = q.x[0].length
  const out = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const vx = q.x[MP.knee[s]][i] - q.x[MP.hip[s]][i]
    const vy = q.y[MP.knee[s]][i] - q.y[MP.hip[s]][i]
    out[i] = ok2(vx, vy) ? deg(Math.atan2(vx, -vy)) : NaN
  }
  return out
}

/** +1 = Bewegung nach rechts im Bild. Nase vor Schultermitte; Ersatz Fußspitze vor Ferse. */
export function gaitDirection(frames: GaitPoint[][]): { direction: 1 | -1; source: GaitAnalysis['directionSource'] } {
  const nose: number[] = []
  for (const f of frames) {
    const a = f[MP.nose]
    const l = f[MP.shoulder.L]
    const r = f[MP.shoulder.R]
    if (a && l && r && a.v > 0.5 && l.v > 0.5 && r.v > 0.5) nose.push(a.x - 0.5 * (l.x + r.x))
  }
  const noseMed = nose.length >= 5 ? median(nose) : NaN
  const feet: number[] = []
  for (const s of SIDES) {
    const d: number[] = []
    for (const f of frames) {
      const h = f[MP.heel[s]]
      const tt = f[MP.toe[s]]
      if (h && tt && h.v > 0.5 && tt.v > 0.5) d.push(tt.x - h.x)
    }
    if (d.length >= 5) feet.push(median(d))
  }
  const footMed = feet.length ? median(feet) : NaN
  if (Number.isFinite(noseMed) && Math.abs(noseMed) > 1e-6) return { direction: noseMed > 0 ? 1 : -1, source: 'nose' }
  if (Number.isFinite(footMed)) return { direction: footMed > 0 ? 1 : -1, source: 'toe' }
  return { direction: 1, source: 'unknown' }
}

// ---------------------------------------------------------------------------
// Fußpunkt-Reparatur (WICHTIG 1)
// ---------------------------------------------------------------------------

/**
 * Fußpunkte je Bild links/rechts zuordnen: Bahn (Lage aus den zwei letzten,
 * schon zugeordneten Bildern über die echten Zeitabstände fortgeschrieben)
 * UND Anatomie (Unterschenkel behält seine Länge). Getauscht werden nur
 * Fußpunkte; Knie und Hüfte bleiben.
 */
export function repairFeet(t: ArrayLike<number>, q0: Tracks): { q: Tracks; swapped: boolean[] } {
  const q = copyTracks(q0)
  const n = t.length
  const lower = (s: Side) => Array.from({ length: n }, (_, i) => dist(q, MP.knee[s], MP.ankle[s], i))
  const lref = { L: median(lower('L')), R: median(lower('R')) }
  const scale = mean([lref.L, lref.R])
  const swapped = new Array<boolean>(n).fill(false)
  const anat = (i: number, ankleL: number, ankleR: number) => {
    const a = Math.abs(dist(q, MP.knee.L, ankleL, i) - lref.L) + Math.abs(dist(q, MP.knee.R, ankleR, i) - lref.R)
    return Number.isFinite(a) ? a : 0
  }
  for (let i = 0; i < n; i++) {
    const aKeep = anat(i, MP.ankle.L, MP.ankle.R)
    const aSwap = anat(i, MP.ankle.R, MP.ankle.L)
    let bKeep = 0
    let bSwap = 0
    if (i >= 2) {
      const dt1 = t[i] - t[i - 1]
      const dt0 = t[i - 1] - t[i - 2]
      const pred = (s: Side) =>
        FOOT[s].map((j) => [q.x[j][i - 1] + (q.x[j][i - 1] - q.x[j][i - 2]) * (dt1 / dt0), q.y[j][i - 1] + (q.y[j][i - 1] - q.y[j][i - 2]) * (dt1 / dt0)])
      const pl = pred('L')
      const pr = pred('R')
      const dev = (s: Side, p: number[][]) => {
        const d = FOOT[s].map((j, k) => Math.hypot(q.x[j][i] - p[k][0], q.y[j][i] - p[k][1])).filter(Number.isFinite)
        return d.length ? d.reduce((a, b) => a + b, 0) / d.length : 0
      }
      bKeep = dev('L', pl) + dev('R', pr)
      bSwap = dev('R', pl) + dev('L', pr)
    }
    const kKeep = bKeep / scale + aKeep / scale
    const kSwap = bSwap / scale + aSwap / scale
    if (kSwap < kKeep) {
      FOOT.L.forEach((jl, k) => {
        const jr = FOOT.R[k]
        ;[q.x[jl][i], q.x[jr][i]] = [q.x[jr][i], q.x[jl][i]]
        ;[q.y[jl][i], q.y[jr][i]] = [q.y[jr][i], q.y[jl][i]]
      })
      swapped[i] = true
    }
  }
  return { q, swapped }
}

// ---------------------------------------------------------------------------
// Bodenkontakt je Schritt
// ---------------------------------------------------------------------------

interface StepWork {
  side: Side
  tCoarse: number
  groundAngle: number
  motionAngle: number | null
  standWindow: number[] | null
  driftLocal?: number
  driftMean?: number
  flatFixed?: boolean
  flatIdx?: number[]
  flatFootLine?: number
  rest?: number[]
  tContact?: number
  contactPoint?: GaitStep['contactPoint']
  tToeOff?: number
  values?: { strikeAngle: number; contactTime: number; visibility: number }
}

/** Gerade nach kleinsten senkrechten Abständen: Richtung (x ≥ 0), Rest-Abstand (RMS). */
function lineTls(px: number[], py: number[]): { dir: [number, number]; rest: number } {
  const n = px.length
  const mx = px.reduce((a, b) => a + b, 0) / n
  const my = py.reduce((a, b) => a + b, 0) / n
  let sxx = 0
  let syy = 0
  let sxy = 0
  for (let k = 0; k < n; k++) {
    sxx += (px[k] - mx) ** 2
    syy += (py[k] - my) ** 2
    sxy += (px[k] - mx) * (py[k] - my)
  }
  sxx /= n
  syy /= n
  sxy /= n
  const tr = sxx + syy
  const det = sxx * syy - sxy * sxy
  const disc = Math.sqrt(Math.max(0, (tr * tr) / 4 - det))
  const l1 = tr / 2 + disc
  const l2 = Math.max(0, tr / 2 - disc)
  let dx = Math.abs(sxy) > 1e-12 ? l1 - syy : sxx >= syy ? 1 : 0
  let dy = Math.abs(sxy) > 1e-12 ? sxy : sxx >= syy ? 0 : 1
  const len = Math.hypot(dx, dy) || 1
  dx /= len
  dy /= len
  if (dx < 0) {
    dx = -dx
    dy = -dy
  }
  return { dir: [dx, dy], rest: Math.sqrt(l2) }
}

/**
 * Wanderrichtung des stehenden Fußes (Grad, oder null bei stehender Kamera)
 * und das Standfenster der Fußspitze: das Fenster (0,3 Schrittzeiten) um den
 * groben Aufsatz, in dem sie am geradesten durchs Bild wandert.
 */
function standMotion(t: Float64Array, q: Tracks, s: Side, tg: number, T: number, stands: boolean[], noise: number) {
  const j = range(0, t.length).filter((i) => t[i] >= tg - 0.1 * T && t[i] <= tg + 0.8 * T && stands[i])
  if (j.length < 3) return { angle: null, window: null }
  const toe = MP.toe[s]
  const dtb = medianStep(t)
  const width = Math.max(0.3 * T, 2.2 * dtb)
  let best: { rest: number; dir: [number, number]; px: number[]; py: number[]; w: number[] } | null = null
  for (const a of j) {
    const w = j.filter((i) => t[i] >= t[a] && t[i] <= t[a] + width)
    if (w.length < 3 || t[w[w.length - 1]] - t[w[0]] < 0.8 * width - dtb) continue
    const ok = w.filter((i) => ok2(q.x[toe][i], q.y[toe][i]))
    if (ok.length < 3) continue
    const px = ok.map((i) => q.x[toe][i])
    const py = ok.map((i) => q.y[toe][i])
    const { dir, rest } = lineTls(px, py)
    if (!best || rest < best.rest) best = { rest, dir, px, py, w }
  }
  if (!best) return { angle: null, window: null }
  const mx = mean(best.px)
  const my = mean(best.py)
  const proj = best.px.map((x, k) => (x - mx) * best.dir[0] + (best.py[k] - my) * best.dir[1])
  const span = Math.max(...proj) - Math.min(...proj)
  if (span < 20 * Math.max(noise, 1)) return { angle: null, window: best.w }
  return { angle: deg(Math.atan2(best.dir[1], best.dir[0])), window: best.w }
}

/** Zusammenhängende Läufe mit h ≤ Schwelle; kurze Unterbrechungen werden überbrückt. */
function groundRuns(h: number[], thr: number, tt: number[], maxGap: number): [number, number][] {
  const on = h.map((v) => Number.isFinite(v) && v <= thr)
  const runs: [number, number][] = []
  let i = 0
  while (i < h.length) {
    if (on[i]) {
      let j = i
      while (j + 1 < h.length && (on[j + 1] || !Number.isFinite(h[j + 1]))) j++
      runs.push([i, j])
      i = j + 1
    } else i++
  }
  if (maxGap > 0 && runs.length) {
    const merged: [number, number][] = [runs[0]]
    for (const [a, b] of runs.slice(1)) {
      const last = merged[merged.length - 1]
      if (tt[a] - tt[last[1]] <= maxGap) last[1] = b
      else merged.push([a, b])
    }
    return merged
  }
  return runs
}

/** Fehlerquadratsumme des Knickmodells für den Knickzeitpunkt tk. */
function kinkCost(tt: number[], h: number[], tk: number, width: number, thr: number, backward: boolean): number | null {
  const air: number[] = []
  const dAir: number[] = []
  let groundSse = 0
  let airAboveThr = 0
  for (let i = 0; i < tt.length; i++) {
    if (!Number.isFinite(h[i])) continue
    const inAir = backward ? tt[i] < tk && tt[i] >= tk - width : tt[i] > tk && tt[i] <= tk + width
    const onGround = backward ? tt[i] >= tk && tt[i] <= tk + width : tt[i] <= tk && tt[i] >= tk - width
    if (inAir) {
      air.push(h[i])
      dAir.push(backward ? tk - tt[i] : tt[i] - tk)
      if (h[i] > thr) airAboveThr++
    } else if (onGround) groundSse += h[i] * h[i]
  }
  // Der Luftteil muss wirklich Luft enthalten (sonst «passt» eine flache Gerade)
  if (air.length < 1 || airAboveThr < 1) return null
  let cols = air.length >= 3 ? [dAir, dAir.map((d) => d * d)] : [dAir]
  let k = lstsqNoIntercept(cols, air)
  if (k && k.length === 2 && (k[1] > 0 || -k[0] / (2 * k[1] - 1e-12) < width)) {
    cols = [dAir]
    k = lstsqNoIntercept(cols, air)
  }
  if (!k || k[0] <= 0) return null
  let sse = groundSse
  for (let i = 0; i < air.length; i++) {
    const pred = cols.reduce((sum, c, j) => sum + c[i] * k[j], 0)
    sse += (air[i] - pred) ** 2
  }
  return sse
}

/** Zeitpunkt der Höhe 0 aus der Geraden durch die Luftbilder (Ersatz für den Knick-Fit). */
function approachZero(tt: number[], h: number[], a: number, thr: number, win: number, backward: boolean): number {
  let air: number[] = []
  let ta: number
  let tb: number
  if (backward) {
    for (let j = a - 1; j >= 0; j--) if (Number.isFinite(h[j]) && h[j] > thr && tt[a - 1] - tt[j] <= win) air.push(j)
    ta = tt[a - 1]
    tb = tt[a]
  } else {
    for (let j = a + 1; j < h.length; j++) if (Number.isFinite(h[j]) && h[j] > thr && tt[j] - tt[a + 1] <= win) air.push(j)
    ta = tt[a]
    tb = tt[a + 1]
  }
  if (air.length < 2) {
    const nb = backward ? a - 2 : a + 2
    if (nb >= 0 && nb < h.length && Number.isFinite(h[nb])) air = [...new Set([...air, nb, backward ? a - 1 : a + 1])]
  }
  air.sort((p, r) => p - r)
  if (air.length >= 2) {
    const c = polyfit(air.map((j) => tt[j] - tt[air[0]]), air.map((j) => h[j]), 1)
    if (c && ((backward && c[1] < 0) || (!backward && c[1] > 0))) {
      const t0 = tt[air[0]] - c[0] / c[1]
      return Math.min(Math.max(t0, ta), tb)
    }
  }
  const ha = backward ? h[a - 1] : h[a + 1]
  const hb = h[a]
  if (Number.isFinite(ha) && Number.isFinite(hb) && ha > hb) {
    const w = ha / (ha - Math.min(hb, 0))
    return backward ? ta + w * (tb - ta) : tb - w * (tb - ta)
  }
  return backward ? tb : ta
}

/**
 * Knickpunkt-Fit: h = 0 am Boden, davor (bzw. danach) eine Anflug-Gerade. Der
 * Knick wird zwischen den Bildern auf 0,25 ms gesucht, über die echten
 * Bildzeitpunkte. Eine Schwelle als Aufsatz läge immer zu früh.
 */
function kinkFit(tt: number[], h: number[], a: number, thr: number, win: number, backward: boolean): number {
  const n = h.length
  const dtb = medianStep(tt)
  const width = Math.max(win, 3.5 * dtb)
  const far = Math.max(1.5 * win, 4 * dtb)
  const lo = backward ? tt[Math.max(a - 2, 0)] : Math.max(tt[a] - far, tt[0])
  const hi = backward ? Math.min(tt[a] + far, tt[n - 1]) : tt[Math.min(a + 2, n - 1)]
  let best: { sse: number; tk: number } | null = null
  const scan = (from: number, to: number, step: number) => {
    for (let tk = from; tk <= to + 1e-9; tk += step) {
      const sse = kinkCost(tt, h, tk, width, thr, backward)
      if (sse != null && (!best || sse < best.sse)) best = { sse, tk }
    }
  }
  scan(lo, hi, 0.002)
  if (!best) return approachZero(tt, h, a, thr, win, backward)
  const coarse = (best as { tk: number }).tk
  scan(coarse - 0.002, coarse + 0.002, 0.00025)
  return (best as { tk: number }).tk
}

interface Ctx {
  t: Float64Array
  q: Tracks
  T: number
  footAngle: Record<Side, Float64Array>
  opt: GaitOptions
}

/**
 * Bodenkontakt eines Schritts bildgenau aus der Höhe von Ferse und Fußspitze
 * über der Standlinie dieses Fußes (Lage der Fußspitze im Stand als Gerade
 * über die Zeit; ihre Steigung über die Nachbarschritte gemittelt).
 */
function measureStand(c: Ctx, st: StepWork, thr: number): boolean {
  const { t, q, T, opt } = c
  const s = st.side
  const nh = normalOf(dirOf(st.motionAngle ?? st.groundAngle))
  const tg = st.tCoarse
  const win = st.standWindow
  if (!win || win.length < 2) return false
  const lo = searchsorted(t, tg - 1.3 * T)
  const hi = searchsorted(t, tg + 1.6 * T)
  const idx = range(lo, hi)
  if (idx.length < 6) return false
  const tt = idx.map((i) => t[i])
  const qf = idx.map((i) => dot(q, MP.heel[s], i, nh))
  const qz = idx.map((i) => dot(q, MP.toe[s], i, nh))
  const wOk = win.filter((i) => Number.isFinite(dot(q, MP.toe[s], i, nh)))
  if (wOk.length < 2) return false
  const tw = wOk.map((i) => t[i])
  const qw = wOk.map((i) => dot(q, MP.toe[s], i, nh))
  const tRef = mean(tw)
  const local = wOk.length >= 3 ? (polyfit(tw.map((x) => x - tRef), qw, 1)?.[1] ?? 0) : 0
  st.driftLocal = local
  const b = st.driftMean ?? local
  const a0 = mean(qw.map((v, k) => v - b * (tw[k] - tRef)))
  const line = tt.map((x) => a0 + b * (x - tRef))
  const hz = qz.map((v, k) => v - line[k])
  let hf = qf.map((v, k) => v - line[k])
  // Ferse: eigenes Standniveau (Median der unteren 30 % um den Aufsatz)
  const around = hf.filter((v, k) => tt[k] >= tg - 0.45 * T && tt[k] <= tg + T && Number.isFinite(v))
  if (around.length < 3) return false
  const p30 = percentile(around, 30)
  const lvl = median(around.filter((v) => v <= p30))
  hf = hf.map((v) => v - lvl)

  const search = tt.map((x) => x >= tg - 0.45 * T && x <= tg + 0.6 * T)
  const cand: { t0: number; name: 'heel' | 'toe'; a: number; b: number }[] = []
  for (const [name, h] of [['heel', hf], ['toe', hz]] as const) {
    const runs = groundRuns(h, thr, tt, 0.12 * T).filter(([a]) => search[a] && a > 0)
    if (!runs.length) continue
    // frühester Lauf, der lang genug für einen Bodenkontakt ist
    const long = runs.filter(([a, bb]) => tt[bb] - tt[a] >= 0.2 * T)
    const [a, bb] = long.length ? long.reduce((m, r) => (r[0] < m[0] ? r : m)) : runs.reduce((m, r) => (tt[r[1]] - tt[r[0]] > tt[m[1]] - tt[m[0]] ? r : m))
    cand.push({ t0: kinkFit(tt, h, a, thr, opt.approachShare * T, true), name, a, b: bb })
  }
  if (!cand.length) return false
  const first = cand.reduce((m, k) => (k.t0 < m.t0 ? k : m))
  let tIc = first.t0
  let point: GaitStep['contactPoint'] = first.name
  if (cand.length === 2 && Math.abs(cand[0].t0 - cand[1].t0) < 1.5 * medianStep(tt)) {
    // Fast gleichzeitig: das Minimum zweier verrauschter Schätzungen wäre zu früh
    tIc = 0.5 * (cand[0].t0 + cand[1].t0)
    point = 'both'
  }
  st.tContact = tIc
  st.contactPoint = point
  const toe = cand.find((k) => k.name === 'toe')
  st.tToeOff = toe && toe.b < tt.length - 1 ? kinkFit(tt, hz, toe.b, thr, opt.approachShare * T, false) : NaN
  if (st.flatFixed) return true

  // flacher Stand: beide Punkte am Boden, 15–55 % der Schrittzeit nach dem
  // Aufsatz, Fenster mit der kleinsten Streuung des Fußwinkels (WICHTIG 3)
  const fw = idx.map((i) => c.footAngle[s][i])
  const inRange = tt.map((x) => x >= tIc + opt.flatFrom * T && x <= tIc + opt.flatTo * T)
  let cands = range(0, tt.length).filter((k) => inRange[k] && Number.isFinite(hf[k]) && Number.isFinite(hz[k]) && hf[k] <= thr && hz[k] <= thr && Number.isFinite(fw[k]))
  if (cands.length < 2) cands = range(0, tt.length).filter((k) => inRange[k] && Number.isFinite(fw[k]))
  if (cands.length < 2) return false
  const dtb = medianStep(tt)
  let best: { sd: number; w: number[] } | null = null
  for (const a of cands) {
    const w = cands.filter((k) => tt[k] >= tt[a] && tt[k] <= tt[a] + opt.flatWidth * T)
    // nur volle Fenster: sonst gewinnt bei hoher Bildrate ein zufällig ruhiges Paar
    if (w.length < 2 || tt[w[w.length - 1]] - tt[w[0]] < opt.flatWidth * T - 1.5 * dtb) continue
    const sd = std(w.map((k) => fw[k]))
    if (!best || sd < best.sd) best = { sd, w }
  }
  const w = best ? best.w : cands.slice(0, 2)
  st.flatIdx = w.map((k) => idx[k])
  st.flatFootLine = mean(w.map((k) => fw[k]))
  if (w.length >= 2) {
    const mf = mean(w.map((k) => hf[k]))
    const mz = mean(w.map((k) => hz[k]))
    const f = Math.sqrt(w.length / (w.length - 1))
    st.rest = [...w.map((k) => (hf[k] - mf) * f), ...w.map((k) => (hz[k] - mz) * f)].filter(Number.isFinite)
  } else st.rest = []
  return true
}

function averageDrift(steps: StepWork[]) {
  const b = steps.map((x) => x.driftLocal ?? NaN)
  steps.forEach((st, k) => {
    const nb = b.slice(Math.max(0, k - 3), k + 4).filter(Number.isFinite)
    if (nb.length) st.driftMean = median(nb)
  })
}

/**
 * Bodenrichtung je Schritt: Fußlinie im flachen Stand, als Gerade über die
 * Zeit durch die Nachbarschritte ±3 (robust: Ausreißer > 3 MAD weglassen).
 */
function groundLine(steps: StepWork[]) {
  const ts = steps.map((x) => x.tCoarse)
  const next = steps.map((st, k) => {
    const nb = steps.slice(Math.max(0, k - 3), k + 4)
    const tt = ts.slice(Math.max(0, k - 3), k + 4)
    const ww = nb.map((x) => x.flatFootLine ?? NaN)
    if (ww.length >= 4) {
      const med = median(ww)
      const mad = 1.4826 * median(ww.map((v) => Math.abs(v - med))) + 1e-6
      const keep = ww.map((v) => Math.abs(v - med) <= 3 * mad)
      const xs = tt.filter((_, i) => keep[i]).map((x) => x - st.tCoarse)
      const ys = ww.filter((_, i) => keep[i])
      if (xs.length >= 3) return polyfit(xs, ys, 1)?.[0] ?? med
      return med
    }
    return median(ww)
  })
  steps.forEach((st, k) => (st.groundAngle = next[k]))
}

/** Wert im Aufsatz aus der Anflug-Geraden der Bilder davor (der Fuß klappt danach ab). */
function approachValue(t: Float64Array, y: Float64Array, tq: number, T: number, share: number): number {
  if (!Number.isFinite(tq)) return NaN
  let j = range(0, t.length).filter((i) => t[i] <= tq && t[i] >= tq - share * T && Number.isFinite(y[i]))
  if (j.length < 2) j = range(0, t.length).filter((i) => t[i] <= tq && Number.isFinite(y[i])).slice(-2)
  if (j.length < 2) return valueAt(t, y, tq)
  const c = polyfit(j.map((i) => t[i] - tq), j.map((i) => y[i]), 1)
  return c ? c[0] : NaN
}

/**
 * Doppelschrittzeit eines Beins: Gerade durch die Aufsatzzeiten über der
 * laufenden Doppelschritt-Nummer. Die Nummern kommen aus einem Raster
 * (Abstand `guess`); gewählt wird der Anker, auf dessen Raster die meisten
 * Aufsätze liegen (±¼ Doppelschritt). Was nicht darauf liegt – ein doppelt
 * oder falsch erkannter Aufsatz –, fällt heraus, statt die Nummerierung zu
 * verderben. (Abweichung von lauf.py: dort bricht ein doppelt nummerierter
 * Aufsatz die Rechnung für das ganze Bein ab.)
 */
function strideOfLeg(ts: number[], guess: number): { stride: number; n: number } | null {
  if (ts.length < 3 || !(guess > 0)) return null
  let d = guess
  let best: { k: number[]; t: number[] } | null = null
  for (let round = 0; round < 2; round++) {
    best = null
    let bestCost = Infinity
    for (const anchor of ts) {
      const byK = new Map<number, number>()
      for (const x of ts) {
        const k = Math.round((x - anchor) / d)
        const r = Math.abs(x - anchor - k * d)
        if (r >= 0.25 * d) continue
        const prev = byK.get(k)
        if (prev == null || r < Math.abs(prev - anchor - k * d)) byK.set(k, x)
      }
      const k = [...byK.keys()]
      const cost = -k.length + 1e-3 * k.reduce((sum, kk) => sum + Math.abs((byK.get(kk) as number) - anchor - kk * d), 0) / d
      if (cost < bestCost) {
        bestCost = cost
        best = { k, t: k.map((kk) => byK.get(kk) as number) }
      }
    }
    if (!best || best.k.length < 3) return null
    const km = mean(best.k)
    const c = polyfit(best.k.map((x) => x - km), best.t, 1)
    if (!c || !(c[1] > 0)) return null
    d = c[1]
  }
  return best ? { stride: d, n: best.k.length } : null
}

/**
 * Schritte je Minute aus den groben (beckenrelativen) Aufsätzen beider Füße:
 * je Bein die Doppelschrittzeit (siehe `strideOfLeg`), beide Beine nach
 * Anzahl gewichtet. Robust auch bei 30 Bildern/s, weil die groben Zeitpunkte
 * auf einer geglätteten Kurve liegen. `strideGuess`: erwartete
 * Doppelschrittzeit (aus der Hauptfrequenz), sonst der Median der Abstände.
 */
export function cadenceFromContacts(coarse: { t: number; side: Side }[], strideGuess?: number): { value: number; contacts: number } {
  const perLeg = SIDES.map((side) => {
    const ts = coarse.filter((c) => c.side === side).map((c) => c.t).sort((a, b) => a - b)
    const guess = strideGuess ?? median(ts.slice(1).map((x, i) => x - ts[i]))
    return strideOfLeg(ts, guess)
  }).filter((x): x is { stride: number; n: number } => x != null)
  if (!perLeg.length) return { value: NaN, contacts: 0 }
  const n = perLeg.reduce((a, b) => a + b.n, 0)
  const stride = perLeg.reduce((a, b) => a + b.stride * b.n, 0) / n
  return { value: 120 / stride, contacts: n }
}

// ---------------------------------------------------------------------------
// Hauptablauf
// ---------------------------------------------------------------------------

/**
 * Misst jeden Bodenkontakt. `t` in Sekunden (echte Bildzeitpunkte, streng
 * steigend), `frames` je Bild die 33 Punkte in Pixeln. `trueContacts` ersetzt
 * nur in der Prüfung die grobe Ereigniserkennung.
 */
export function analyzeGait(
  tIn: ArrayLike<number>,
  frames: GaitPoint[][],
  options: Partial<GaitOptions> = {},
  trueContacts?: { t: number; side: Side }[],
): GaitAnalysis | GaitFailure {
  const opt = { ...GAIT_DEFAULTS, ...options }
  const N = Math.min(tIn.length, frames.length)
  if (N < 24) return { ok: false, reason: 'too_few_frames' }
  const t = Float64Array.from({ length: N }, (_, i) => tIn[i])
  const { direction, source } = gaitDirection(frames.slice(0, N))
  const vis: Float64Array[] = Array.from({ length: MP_POINTS }, () => new Float64Array(N))
  const q0 = emptyTracks(N)
  for (let i = 0; i < N; i++) {
    for (const j of USED) {
      const p = frames[i][j]
      if (!p) continue
      vis[j][i] = p.v
      if (p.v < opt.minVisibility) continue
      q0.x[j][i] = direction * p.x
      q0.y[j][i] = -p.y
    }
  }

  // vorläufige Schrittzeit aus dem Oberschenkel (von Fußtausch unberührt)
  const fThigh = median(SIDES.map((s) => mainFrequency(t, thighAngle(q0, s))))
  if (!Number.isFinite(fThigh) || fThigh <= 0) return { ok: false, reason: 'no_motion' }
  let T = 1 / (2 * fThigh)

  const { q: qr, swapped } = opt.repairFeet ? repairFeet(t, q0) : { q: copyTracks(q0), swapped: new Array<boolean>(N).fill(false) }
  const q = copyTracks(qr)
  for (const j of USED) {
    q.x[j] = fillGaps(t, hampel(t, qr.x[j], opt.hampelShare * T), opt.gapShare * T)
    q.y[j] = fillGaps(t, hampel(t, qr.y[j], opt.hampelShare * T), opt.gapShare * T)
  }
  const heelRel = (s: Side) => Float64Array.from({ length: N }, (_, i) => q.x[MP.heel[s]][i] - pelvisX(q, i))
  const fHeel = median(SIDES.map((s) => mainFrequency(t, heelRel(s))))
  if (Number.isFinite(fHeel) && Math.abs(fHeel / fThigh - 1) < 0.25) T = 1 / (2 * fHeel)

  const legs: number[] = []
  for (const s of SIDES) for (let i = 0; i < N; i++) legs.push(dist(q, MP.hip[s], MP.knee[s], i) + dist(q, MP.knee[s], MP.ankle[s], i))
  const legLength = median(legs)

  // ---- grobe Aufsätze (Zeni et al. 2008, beckenrelativ) ----
  let coarse: { t: number; side: Side }[] = []
  for (const s of SIDES) {
    const smooth = localPolynomial(t, heelRel(s), 0.08 * T)
    if (!trueContacts) {
      for (const i of localMaxima(t, smooth, 1.4 * T)) {
        if (i > 0 && i < N - 1) coarse.push({ t: parabolaVertex([t[i - 1], t[i], t[i + 1]], [smooth[i - 1], smooth[i], smooth[i + 1]])[0], side: s })
      }
    }
  }
  if (trueContacts) coarse = trueContacts.map((c) => ({ ...c }))
  coarse.sort((a, b) => a.t - b.t)

  const footAngle = { L: footAngles(q, 'L'), R: footAngles(q, 'R') }
  // Welcher Fuß steht? Der schwingende ist im Bild immer schneller vorn.
  const vx = Object.fromEntries(
    SIDES.map((s) => {
      const x = localPolynomial(t, q.x[MP.toe[s]], 0.05 * T)
      return [s, gradient(t, x)]
    }),
  ) as Record<Side, Float64Array>
  const stands = { L: range(0, N).map((i) => vx.L[i] < vx.R[i]), R: range(0, N).map((i) => !(vx.L[i] < vx.R[i])) }
  const d2: number[] = []
  const toeY = q.y[MP.toe.L]
  for (let i = 2; i < N; i++) d2.push(Math.abs(toeY[i] - 2 * toeY[i - 1] + toeY[i - 2]))
  const roughNoise = median(d2) / 2

  // Startwert der Bodenlinie: häufigster Fußwinkel (beide Füße, ±1,5 s) – nie die Bildkante
  const startAngle = (tq: number) => {
    const w: number[] = []
    for (let i = 0; i < N; i++) if (Math.abs(t[i] - tq) <= 1.5) for (const s of SIDES) w.push(footAngle[s][i])
    return mode(w)
  }

  const ctx: Ctx = { t, q, T, footAngle, opt }
  let thr = 0.04 * legLength
  let steps: StepWork[] = []
  for (const c of coarse) {
    const m = standMotion(t, q, c.side, c.t, T, stands[c.side], roughNoise)
    const st: StepWork = { side: c.side, tCoarse: c.t, groundAngle: startAngle(c.t), motionAngle: m.angle, standWindow: m.window }
    if (measureStand(ctx, st, thr)) steps.push(st)
  }
  if (steps.length < 2) return { ok: false, reason: 'too_few_contacts' }
  // Wanderrichtung über die Nachbarschritte (±3) mitteln
  const motion = steps.map((x) => x.motionAngle)
  steps.forEach((st, k) => {
    const all = motion.slice(Math.max(0, k - 3), k + 4)
    const nb = all.filter((v): v is number => v != null)
    st.motionAngle = nb.length >= Math.max(2, Math.floor(all.length / 2)) ? median(nb) : null
  })
  averageDrift(steps)
  // Rauschen und Schwelle aus Durchgang 1, dann den flachen Stand neu suchen
  const rest = steps.flatMap((x) => x.rest ?? [])
  const sigmaFoot = rest.length ? Math.sqrt(rest.reduce((a, b) => a + b * b, 0) / rest.length) : NaN
  thr = Math.max(Number.isFinite(sigmaFoot) ? 3 * sigmaFoot : 0, 0.01 * legLength)
  steps = steps.filter((st) => measureStand(ctx, st, thr))
  if (steps.length < 2) return { ok: false, reason: 'too_few_contacts' }
  // Bodenlinie aus den flachen Ständen; danach Aufsatz und Abdruck mit fest
  // gehaltenen flachen Fenstern neu (sonst schaukelt sich ein Fehler auf)
  averageDrift(steps)
  groundLine(steps)
  for (const st of steps) st.flatFixed = true
  steps = steps.filter((st) => measureStand(ctx, st, thr))
  if (steps.length < 2) return { ok: false, reason: 'too_few_contacts' }

  for (const st of steps) {
    const s = st.side
    const tc = st.tContact ?? NaN
    const theta = approachValue(t, footAngle[s], tc, T, opt.approachShare)
    const j = Math.min(Math.max(searchsorted(t, tc), 1), N - 1)
    const visibility = Math.min(...LEG[s].map((p) => 0.5 * (vis[p][j - 1] + vis[p][j])))
    st.values = {
      strikeAngle: theta - (st.flatFootLine ?? NaN),
      contactTime: Number.isFinite(st.tToeOff ?? NaN) ? (st.tToeOff as number) - tc : NaN,
      visibility,
    }
  }

  // doppelte Treffer (zwei grobe Maxima auf demselben Kontakt) zusammenlegen
  const key = (x: StepWork) => (Number.isFinite(x.tContact ?? NaN) ? (x.tContact as number) : 1e9)
  const dedup: StepWork[] = []
  for (const st of [...steps].sort((a, b) => (a.side === b.side ? key(a) - key(b) : a.side < b.side ? -1 : 1))) {
    const last = dedup[dedup.length - 1]
    if (last && last.side === st.side && Number.isFinite(st.tContact ?? NaN) && Math.abs(key(last) - key(st)) < 0.5 * T) continue
    dedup.push(st)
  }
  dedup.sort((a, b) => key(a) - key(b))

  const cadence = cadenceFromContacts(coarse, 2 * T)
  const legVis = Object.fromEntries(SIDES.map((s) => [s, mean(LEG[s].flatMap((p) => Array.from(vis[p])))])) as Record<Side, number>
  const nearSide: Side = legVis.L >= legVis.R ? 'L' : 'R'
  const out: GaitStep[] = dedup.map((st) => {
    const v = st.values ?? { strikeAngle: NaN, contactTime: NaN, visibility: 0 }
    const near = st.side === nearSide
    return {
      side: st.side,
      tCoarse: st.tCoarse,
      tContact: st.tContact ?? NaN,
      tToeOff: st.tToeOff ?? NaN,
      contactPoint: st.contactPoint ?? 'heel',
      strikeAngle: v.strikeAngle,
      contactTime: v.contactTime,
      visibility: v.visibility,
      near,
      scored: near && v.visibility >= opt.scoreVisibility && Number.isFinite(v.strikeAngle),
      groundAngle: Number.isFinite(st.flatFootLine ?? NaN) ? st.groundAngle : NaN,
    }
  })

  // Prüfung der Aufnahme: schräge Kamera, unsichere Beinpunkte
  const hipGap: number[] = []
  const trunk: number[] = []
  let uncertain = 0
  for (let i = 0; i < N; i++) {
    const f = frames[i]
    const hl = f[MP.hip.L]
    const hr = f[MP.hip.R]
    const sl = f[MP.shoulder.L]
    const sr = f[MP.shoulder.R]
    if (hl && hr && sl && sr) {
      hipGap.push(Math.hypot(hl.x - hr.x, hl.y - hr.y))
      trunk.push(Math.hypot(0.5 * (sl.x + sr.x - hl.x - hr.x), 0.5 * (sl.y + sr.y - hl.y - hr.y)))
    }
    if (LEG[nearSide].some((p) => (f[p]?.v ?? 0) < 0.5)) uncertain++
  }

  return {
    ok: true,
    direction,
    directionSource: source,
    frameRate: 1 / medianStep(t),
    effectiveFrameRate: t[N - 1] > t[0] ? (N - 1) / (t[N - 1] - t[0]) : 1 / medianStep(t),
    duration: t[N - 1] - t[0],
    stepTime: T,
    legLengthPx: legLength,
    noiseFootPx: sigmaFoot,
    nearSide,
    cadence,
    steps: out,
    swappedFrames: swapped.filter(Boolean).length,
    obliqueRatio: median(hipGap) / median(trunk),
    uncertainLegShare: uncertain / N,
  }
}

// ---------------------------------------------------------------------------
// Was gezeigt wird, und was nicht
// ---------------------------------------------------------------------------

/**
 * Fußaufsatz-Klassen nach Altman & Davis 2012 (Gait Posture 35:298–300):
 * unter −1,6° Vorfuß, bis 8,0° Mittelfuß, darüber Ferse. Eine Einordnung
 * der Technik, keine Wertung.
 */
export const STRIKE_LIMITS = { forefootMidfoot: -1.6, midfootRearfoot: 8.0 } as const
export type StrikeClass = 'forefoot' | 'midfoot' | 'rearfoot'

export function strikeClass(angle: number): StrikeClass | null {
  if (!Number.isFinite(angle)) return null
  if (angle < STRIKE_LIMITS.forefootMidfoot) return 'forefoot'
  if (angle <= STRIKE_LIMITS.midfootRearfoot) return 'midfoot'
  return 'rearfoot'
}

/**
 * Kontaktzeit erst ab 100 Bildern/s (lauf.py, `min_bildrate_kontaktzeit`):
 * darunter ist ein Bild länger als 10 ms, die Kontaktzeit liegt bei 200–300 ms.
 * Fußaufsatz ebenfalls erst ab 100 Bildern/s: bei 30/60 Bildern/s liegt der
 * Fehler je Schritt in der künstlichen Prüfung bei ±13,5° / ±10,6° (95 %) –
 * größer als der Abstand der Klassengrenzen (9,6°).
 */
export const GAIT_MIN_FPS = { contact: 100, strike: 100 } as const
/** Unter 5 s Lauf (Aufnahmehinweis) wird nur gewarnt; unter 3 Aufsätzen je Bein gibt es keine Frequenz. */
export const GAIT_MIN_DURATION_S = 5
/** Hüftabstand / Rumpflänge über 0,25: Kamera steht schräg (lauf.py, Prüfung der Aufnahme). */
export const GAIT_MAX_OBLIQUE = 0.25

/** Fehlerband aus der künstlichen Prüfung bei Bildrate und Rauschen des Videos (siehe gaitSynthetic.ts). */
export interface GaitErrorBand {
  frameRate: number
  noisePx: number
  runs: number
  found: number
  expected: number
  /** Schrittfrequenz je Durchlauf, 95 % der Abweichung, Schritte/min */
  cadence95: number
  /** Fußaufsatzwinkel je Schritt, 95 % der Abweichung, Grad */
  strikeStep95: number
  /** Mittel eines Beins je Durchlauf, 95 % der Abweichung, Grad */
  strikeMean95: number
  /** Kontaktzeit, Mittel je Durchlauf, 95 % der Abweichung, ms */
  contactMean95Ms: number
  /** Nachgebildete Störungen des Videos (R11.9 O2); fehlt bei älteren Bändern. */
  conditions?: { dropShare: number; jitter: number; lowVisShare: number }
  /** Kinematik (R12.10): 95 % der Abweichung des Mittels je Durchlauf, je Kennzahl (`CycleMetric`) */
  kin?: Record<string, number>
  /** Durchläufe mit Kinematik (die wenigsten je Kennzahl) */
  kinRuns?: number
  /** Seitenunterschied der Schrittzeit, 95 % der Abweichung, Prozentpunkte */
  stepAsym95?: number
  /** Streuung der Schrittzeit eines streng gleichmäßigen Läufers (Messrauschen), 95 %, ms */
  stepSd95Ms?: number
  /** Abdruck in Prozent des Zyklus, 95 % der Abweichung */
  toeOff95Pct?: number
  /** Unterschied zweite − erste Hälfte des Videos, 95 % der Abweichung, je Abschnitt-Kennzahl (`SectionMetric`) */
  section95?: Record<string, number>
}

export type GaitWarning = 'short' | 'oblique' | 'uncertain_legs' | 'feet_swapped' | 'seek_timing' | 'dropped_frames' | 'interrupted'

export type Shown<T> = ({ shown: true } & T) | { shown: false; reason: string }

export interface GaitReport {
  frameRate: number
  /** Gelesene Bilder je Sekunde, Lücken eingerechnet: daran hängen die Schwellen (R11.9 O2). Fehlt nur bei Berichten vor 1.1.0. */
  effectiveFrameRate?: number
  duration: number
  cadence: Shown<{ value: number; band: number; contacts: number }>
  contactTime: Shown<{ valueMs: number; bandMs: number; n: number }>
  footStrike: Shown<{ angle: number; band: number; stepBand: number; n: number; cls: StrikeClass | null; between: [StrikeClass, StrikeClass] | null }>
  stepLength: Shown<{ value: number; band: number }>
  warnings: GaitWarning[]
  nearSide: Side
}

/**
 * Bündelt Messung und Fehlerband zu dem, was gezeigt wird. Was die Bildrate
 * nicht trägt, wird nicht gezeigt, sondern mit Grund ausgelassen (der Grund
 * ist ein Schlüssel für die Oberfläche).
 */
export function gaitReport(
  a: GaitAnalysis,
  band: GaitErrorBand,
  opts: { speedMs?: number | null; seekTiming?: boolean; droppedShare?: number; interrupted?: boolean } = {},
): GaitReport {
  const warnings: GaitReport['warnings'] = []
  if (a.duration < GAIT_MIN_DURATION_S) warnings.push('short')
  if (a.obliqueRatio > GAIT_MAX_OBLIQUE) warnings.push('oblique')
  if (a.uncertainLegShare > 0.2) warnings.push('uncertain_legs')
  if (a.swappedFrames > 0.2 * a.duration * a.frameRate) warnings.push('feet_swapped')
  if (opts.seekTiming) warnings.push('seek_timing')
  if ((opts.droppedShare ?? 0) > 0.05) warnings.push('dropped_frames')
  // R11.9 O3: Lesen vorzeitig beendet (App im Hintergrund, Stillstand)
  if (opts.interrupted) warnings.push('interrupted')

  // R11.9 O2: Schwellen an der wirksamen Bildrate, nicht am Median der
  // Abstände — fehlen Bilder, liegen Ereignisse öfter in einer Lücke.
  const fps = Number.isFinite(a.effectiveFrameRate) ? Math.min(a.effectiveFrameRate, a.frameRate) : a.frameRate
  const fpsReason = (min: number) => (opts.seekTiming ? 'seek_timing' : a.frameRate >= min ? 'missing_frames' : 'frame_rate')

  // Ohne endliches Fehlerband kein Wert: das Band fehlt, wenn das Video
  // außerhalb des nachgebildeten Bereichs liegt (`gaitSynthetic.ts`).
  const cadence: GaitReport['cadence'] = !Number.isFinite(a.cadence.value)
    ? { shown: false, reason: 'too_few_contacts' }
    : !Number.isFinite(band.cadence95)
      ? { shown: false, reason: 'no_band' }
      : { shown: true, value: a.cadence.value, band: band.cadence95, contacts: a.cadence.contacts }

  const scored = a.steps.filter((s) => s.scored)
  let contactTime: GaitReport['contactTime']
  // Zeitpunkte aus Suchschritten sind nicht die Bildzeitpunkte: keine Kontaktzeit
  if (opts.seekTiming || fps < GAIT_MIN_FPS.contact) contactTime = { shown: false, reason: fpsReason(GAIT_MIN_FPS.contact) }
  else {
    const ct = scored.map((s) => s.contactTime).filter(Number.isFinite)
    if (ct.length < 3) contactTime = { shown: false, reason: 'too_few_contacts' }
    else if (!Number.isFinite(band.contactMean95Ms)) contactTime = { shown: false, reason: 'no_band' }
    else {
      const sd = std(ct, 1)
      const stat = (studentT975(ct.length - 1) * sd) / Math.sqrt(ct.length)
      // Untergrenze: ein Bildintervall (wirksam). Was zwischen zwei Bildern
      // geschah, hat keine Kamera gesehen (R12.10).
      contactTime = { shown: true, valueMs: 1000 * mean(ct), bandMs: Math.max(Math.hypot(band.contactMean95Ms, 1000 * stat), 1000 / fps), n: ct.length }
    }
  }

  let footStrike: GaitReport['footStrike']
  if (opts.seekTiming || fps < GAIT_MIN_FPS.strike) footStrike = { shown: false, reason: fpsReason(GAIT_MIN_FPS.strike) }
  // Schräge Kamera: der Winkel fällt um einen unbekannten Betrag zu klein aus;
  // das Fehlerband aus der künstlichen Prüfung (Seitenansicht) deckt das nicht.
  // Ein Winkel ± Band und gar eine Klasse wären dann erfundene Genauigkeit (R11.9).
  else if (a.obliqueRatio > GAIT_MAX_OBLIQUE) footStrike = { shown: false, reason: 'oblique' }
  else {
    const ang = scored.map((s) => s.strikeAngle).filter(Number.isFinite)
    if (ang.length < 3) footStrike = { shown: false, reason: 'too_few_contacts' }
    else if (!Number.isFinite(band.strikeMean95) || !Number.isFinite(band.strikeStep95)) footStrike = { shown: false, reason: 'no_band' }
    else {
      const m = mean(ang)
      const sd = std(ang, 1)
      const b = Math.hypot(band.strikeMean95, Number.isFinite(sd) ? (studentT975(ang.length - 1) * sd) / Math.sqrt(ang.length) : 0)
      const lo = strikeClass(m - b) as StrikeClass
      const hi = strikeClass(m + b) as StrikeClass
      footStrike = { shown: true, angle: m, band: b, stepBand: band.strikeStep95, n: ang.length, cls: lo === hi ? lo : null, between: lo === hi ? null : [lo, hi] }
    }
  }

  let stepLength: GaitReport['stepLength']
  const v = opts.speedMs
  if (v == null || !(v > 0)) stepLength = { shown: false, reason: 'no_speed' }
  else if (!cadence.shown) stepLength = { shown: false, reason: cadence.reason }
  else {
    // Schrittlänge = Geschwindigkeit / Schritte je Sekunde; Fehler nur aus der
    // Frequenz – der Fehler der Geschwindigkeitsangabe kommt hinzu.
    const value = v / (cadence.value / 60)
    stepLength = { shown: true, value, band: (value * cadence.band) / cadence.value }
  }

  return { frameRate: a.frameRate, effectiveFrameRate: fps, duration: a.duration, cadence, contactTime, footStrike, stepLength, warnings, nearSide: a.nearSide }
}

// ---------------------------------------------------------------------------
// Speichern der Zusammenfassung (ab Schema 48)
// ---------------------------------------------------------------------------

/**
 * Fassung dieser Auswertung. Jeder gespeicherte Eintrag trägt sie, damit ein
 * Wert später seiner Rechnung zugeordnet werden kann. Erhöhen, wenn sich an
 * der Messkette oder am Fehlerband etwas ändert, das Werte verschiebt.
 */
export const GAIT_ANALYSIS_VERSION = '1.2.1'
// 1.1.0 (R12.10): Schwellen an der wirksamen Bildrate, Kontaktzeit-Band nie
// unter einem Bildintervall, Fehlerband mit nachgebildeten Bildausfällen,
// Band je Durchlauf als Rangschranke aus 24 Durchläufen statt Perzentil aus 8
// (`bound95` in gaitSynthetic.ts) — Bänder werden dadurch breiter.
// 1.2.0: Außerhalb des nachgebildeten Bereichs (Rauschen über 25 px, ohne
// Rauschwert, zu viele Störungen) kein Band und damit kein Wert; Band der
// Beckenbewegung von vorn breiter (Anteil 0,9/0,65 − 1 statt 1/cos 33° − 1),
// bei schmalem Schulterbild kein Beckenwert.
// 1.2.1: Bildrate und Bildausfall stimmen auch, wenn mehr als die Hälfte der
// Bilder fehlt; das Band rechnet mit derselben Bildrate. Über 50 % Ausfall
// kein Wert.

export type GaitEntry = Extract<StoredMotionEntry, { kind: 'gait' }>

const r1 = (v: number) => Math.round(v * 10) / 10
const r2 = (v: number) => Math.round(v * 100) / 100

/**
 * Was von einer Laufanalyse gespeichert wird: nur die gezeigten Kennzahlen
 * mit ihrem Fehlerband — kein Video, kein Bild, keine Körperpunkte. Was nicht
 * gezeigt wurde, bleibt leer (null), nie 0. Fest «nicht validiert».
 */
export function gaitEntry(report: GaitReport, ctx: { id: string; now: string; speedKmh: number | null }): GaitEntry {
  const { cadence, contactTime, footStrike, stepLength } = report
  return {
    id: ctx.id,
    kind: 'gait',
    measuredAt: ctx.now,
    unvalidated: true,
    analysisVersion: GAIT_ANALYSIS_VERSION,
    createdAt: ctx.now,
    gait: {
      frameRate: r1(report.frameRate),
      durationS: r1(report.duration),
      speedKmh: ctx.speedKmh != null && ctx.speedKmh > 0 ? r1(ctx.speedKmh) : null,
      cadence: cadence.shown ? { value: r1(cadence.value), band: r1(cadence.band), contacts: cadence.contacts } : null,
      contactTimeMs: contactTime.shown ? { value: Math.round(contactTime.valueMs), band: Math.round(contactTime.bandMs), n: contactTime.n } : null,
      footStrike: footStrike.shown ? { value: r1(footStrike.angle), band: r1(footStrike.band), n: footStrike.n, cls: footStrike.cls, between: footStrike.between } : null,
      stepLengthM: stepLength.shown ? { value: r2(stepLength.value), band: r2(stepLength.band) } : null,
      warnings: [...report.warnings],
    },
  }
}
